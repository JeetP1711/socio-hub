-- SocioHub: helper functions, triggers, RPCs, row-level security, realtime, storage.

-- ───────────────────────── Helpers ─────────────────────────
create or replace function public.is_member(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships m
                 where m.society_id = sid and m.user_id = auth.uid() and m.status = 'active');
$$;

create or replace function public.has_role(sid uuid, roles public.member_role[])
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from memberships m
                 where m.society_id = sid and m.user_id = auth.uid()
                   and m.status = 'active' and m.role = any(roles));
$$;

create or replace function public.is_manager(sid uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select public.has_role(sid, array['admin','committee']::public.member_role[]);
$$;

-- flats the current user lives in (for a given society)
create or replace function public.my_flat_ids(sid uuid)
returns uuid[] language sql stable security definer set search_path = public as $$
  select coalesce(array_agg(m.flat_id) filter (where m.flat_id is not null), '{}')
  from memberships m
  where m.society_id = sid and m.user_id = auth.uid() and m.status = 'active';
$$;

create or replace function public.shares_society(other uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from memberships a
    join memberships b on a.society_id = b.society_id
    where a.user_id = auth.uid() and a.status = 'active' and b.user_id = other
  );
$$;

-- ───────────────────────── Triggers ─────────────────────────
create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, full_name, phone)
  values (new.id,
          coalesce(new.raw_user_meta_data->>'full_name', split_part(coalesce(new.email, ''), '@', 1)),
          coalesce(new.raw_user_meta_data->>'phone', new.phone))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.bill_set_status()
returns trigger language plpgsql as $$
begin
  if new.status = 'waived' then return new; end if;
  if new.paid_amount >= new.amount + new.late_fee then
    new.status := 'paid';
  elsif new.paid_amount > 0 then
    new.status := 'partial';
  elsif new.due_date < current_date then
    new.status := 'overdue';
  else
    new.status := 'pending';
  end if;
  return new;
end $$;

create trigger bills_status before insert or update on public.maintenance_bills
  for each row execute function public.bill_set_status();

create or replace function public.payment_apply()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' and new.bill_id is not null then
    update maintenance_bills set paid_amount = paid_amount + new.amount where id = new.bill_id;
    if new.flat_id is null then
      select flat_id into new.flat_id from maintenance_bills where id = new.bill_id;
    end if;
  elsif tg_op = 'DELETE' and old.bill_id is not null then
    update maintenance_bills set paid_amount = greatest(paid_amount - old.amount, 0) where id = old.bill_id;
    return old;
  end if;
  return new;
end $$;

-- BEFORE so flat_id can be filled in; the bill update happens in the same transaction.
create trigger payments_apply_ins before insert on public.payments
  for each row execute function public.payment_apply();
create trigger payments_apply_del after delete on public.payments
  for each row execute function public.payment_apply();

create or replace function public.complaint_touch()
returns trigger language plpgsql as $$
begin
  new.updated_at := now();
  if new.status in ('resolved','closed') and old.status not in ('resolved','closed') then
    new.resolved_at := now();
  end if;
  -- residents can only rate / close their own complaint; status workflow belongs to managers & staff
  if not public.has_role(new.society_id, array['admin','committee','staff']::public.member_role[]) then
    if new.status not in (old.status, 'closed') or new.assigned_to is distinct from old.assigned_to
       or new.priority is distinct from old.priority then
      raise exception 'Only the society team can change status, priority or assignment';
    end if;
  end if;
  return new;
end $$;

create trigger complaints_touch before update on public.complaints
  for each row execute function public.complaint_touch();

-- keep at least one admin in every society
create or replace function public.keep_one_admin()
returns trigger language plpgsql security definer set search_path = public as $$
declare sid uuid := coalesce(old.society_id, new.society_id);
begin
  if old.role = 'admin' and old.status = 'active'
     and (tg_op = 'DELETE' or new.role <> 'admin' or new.status <> 'active') then
    if not exists (select 1 from memberships where society_id = sid and role = 'admin'
                   and status = 'active' and id <> old.id) then
      -- society itself being deleted cascades: allow that
      if exists (select 1 from societies where id = sid) then
        raise exception 'A society needs at least one active admin';
      end if;
    end if;
  end if;
  return coalesce(new, old);
end $$;

create trigger memberships_keep_admin before update or delete on public.memberships
  for each row execute function public.keep_one_admin();

-- ───────────────────────── RPCs ─────────────────────────
create or replace function public.create_society(
  p_name text, p_address text default null, p_city text default null, p_state text default null,
  p_pincode text default null, p_default_maintenance numeric default 0, p_due_day int default 10,
  p_late_fee numeric default 0)
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  insert into societies (name, address, city, state, pincode, default_maintenance, due_day, late_fee, created_by)
  values (p_name, p_address, p_city, p_state, p_pincode, p_default_maintenance, p_due_day, p_late_fee, auth.uid())
  returning id into sid;
  insert into memberships (society_id, user_id, role, status) values (sid, auth.uid(), 'admin', 'active');
  return sid;
end $$;

-- What a person sees before joining: society name and its flats, so they can pick theirs.
create or replace function public.preview_society(p_code text)
returns json language sql stable security definer set search_path = public as $$
  select json_build_object(
    'id', s.id, 'name', s.name, 'city', s.city,
    'flats', coalesce((select json_agg(json_build_object('id', f.id, 'label', coalesce(b.name || '-', '') || f.number)
                                       order by b.name, f.number)
                       from flats f left join blocks b on b.id = f.block_id where f.society_id = s.id), '[]'::json))
  from societies s where s.invite_code = upper(trim(p_code));
$$;

create or replace function public.join_society(p_code text, p_flat_id uuid default null,
                                               p_resident_type public.resident_type default 'owner')
returns uuid language plpgsql security definer set search_path = public as $$
declare sid uuid;
begin
  if auth.uid() is null then raise exception 'Sign in first'; end if;
  select id into sid from societies where invite_code = upper(trim(p_code));
  if sid is null then raise exception 'Invalid invite code'; end if;
  if p_flat_id is not null and not exists (select 1 from flats where id = p_flat_id and society_id = sid) then
    raise exception 'That flat does not belong to this society';
  end if;
  insert into memberships (society_id, user_id, role, status, flat_id, resident_type)
  values (sid, auth.uid(), 'resident', 'pending', p_flat_id, p_resident_type)
  on conflict (society_id, user_id) do update
    set flat_id = excluded.flat_id, resident_type = excluded.resident_type,
        status = case when memberships.status = 'rejected' then 'pending' else memberships.status end;
  return sid;
end $$;

-- Bulk-create flats: blocks × floors × flats per floor (e.g. A-101 … A-404)
create or replace function public.bulk_create_flats(p_society uuid, p_block text, p_floors int,
                                                    p_per_floor int, p_type text default '2BHK')
returns int language plpgsql security definer set search_path = public as $$
declare bid uuid; n int := 0; f int; u int;
begin
  if not public.is_manager(p_society) then raise exception 'Not allowed'; end if;
  insert into blocks (society_id, name, floors) values (p_society, p_block, p_floors)
  on conflict (society_id, name) do update set floors = greatest(blocks.floors, excluded.floors)
  returning id into bid;
  for f in 1..p_floors loop
    for u in 1..p_per_floor loop
      insert into flats (society_id, block_id, number, floor, type)
      values (p_society, bid, (f * 100 + u)::text, f, p_type)
      on conflict do nothing;
      if found then n := n + 1; end if;
    end loop;
  end loop;
  return n;
end $$;

create or replace function public.generate_bills(p_society uuid, p_period date default date_trunc('month', current_date)::date,
                                                 p_include_vacant boolean default false)
returns int language plpgsql security definer set search_path = public as $$
declare s societies; v_period date := date_trunc('month', p_period)::date; n int;
begin
  if not public.is_manager(p_society) then raise exception 'Not allowed'; end if;
  select * into s from societies where id = p_society;
  insert into maintenance_bills (society_id, flat_id, period, amount, due_date, invoice_no)
  select p_society, f.id, v_period, coalesce(f.maintenance_override, s.default_maintenance),
         (v_period + (s.due_day - 1))::date,
         'INV-' || to_char(v_period, 'YYYYMM') || '-' || coalesce(b.name, 'X') || f.number
  from flats f left join blocks b on b.id = f.block_id
  where f.society_id = p_society and (p_include_vacant or f.occupancy <> 'vacant')
  on conflict (flat_id, period) do nothing;
  get diagnostics n = row_count;
  return n;
end $$;

-- Add the society's late fee to overdue bills that don't have one yet; refresh statuses.
create or replace function public.apply_late_fees(p_society uuid)
returns int language plpgsql security definer set search_path = public as $$
declare n int;
begin
  if not public.is_manager(p_society) then raise exception 'Not allowed'; end if;
  update maintenance_bills b set late_fee = s.late_fee
  from societies s
  where s.id = b.society_id and b.society_id = p_society and b.late_fee = 0 and s.late_fee > 0
    and b.due_date < current_date and b.status in ('pending','overdue','partial');
  get diagnostics n = row_count;
  return n;
end $$;

create or replace function public.refresh_overdue(p_society uuid)
returns void language sql security definer set search_path = public as $$
  update maintenance_bills set status = 'overdue'
  where society_id = p_society and status = 'pending' and due_date < current_date;
$$;

create or replace function public.dashboard_stats(p_society uuid)
returns json language plpgsql security definer set search_path = public as $$
declare result json; mgr boolean; flats_mine uuid[];
begin
  if not public.is_member(p_society) then raise exception 'Not allowed'; end if;
  perform public.refresh_overdue(p_society);
  mgr := public.is_manager(p_society);
  flats_mine := public.my_flat_ids(p_society);
  select json_build_object(
    'is_manager', mgr,
    'flats_total', (select count(*) from flats where society_id = p_society),
    'flats_occupied', (select count(*) from flats where society_id = p_society and occupancy <> 'vacant'),
    'members', (select count(*) from memberships where society_id = p_society and status = 'active'),
    'pending_members', (select count(*) from memberships where society_id = p_society and status = 'pending'),
    'billed_this_month', (select coalesce(sum(amount + late_fee), 0) from maintenance_bills
                          where society_id = p_society and period = date_trunc('month', current_date)::date
                            and (mgr or flat_id = any(flats_mine))),
    'collected_this_month', (select coalesce(sum(amount), 0) from payments
                             where society_id = p_society and paid_at >= date_trunc('month', now())
                               and (mgr or flat_id = any(flats_mine))),
    'outstanding', (select coalesce(sum(amount + late_fee - paid_amount), 0) from maintenance_bills
                    where society_id = p_society and status in ('pending','partial','overdue')
                      and (mgr or flat_id = any(flats_mine))),
    'overdue_bills', (select count(*) from maintenance_bills where society_id = p_society and status = 'overdue'
                      and (mgr or flat_id = any(flats_mine))),
    'expenses_this_month', (select coalesce(sum(amount), 0) from expenses
                            where society_id = p_society and spent_on >= date_trunc('month', current_date)),
    'open_complaints', (select count(*) from complaints where society_id = p_society
                        and status in ('open','assigned','in_progress')
                        and (mgr or raised_by = auth.uid() or flat_id = any(flats_mine))),
    'visitors_today', (select count(*) from visitors where society_id = p_society
                       and coalesce(checked_in_at, created_at) >= date_trunc('day', now())
                       and (mgr or public.has_role(p_society, array['guard']::member_role[]) or flat_id = any(flats_mine))),
    'visitors_inside', (select count(*) from visitors where society_id = p_society and status = 'inside'
                        and (mgr or public.has_role(p_society, array['guard']::member_role[]) or flat_id = any(flats_mine))),
    'bookings_upcoming', (select count(*) from amenity_bookings where society_id = p_society
                          and status = 'confirmed' and starts_at >= now()),
    'monthly', (select coalesce(json_agg(row_to_json(t) order by t.month), '[]'::json) from (
        select to_char(m, 'Mon') as label, m as month,
          (select coalesce(sum(amount), 0) from payments p where p.society_id = p_society
              and p.paid_at >= m and p.paid_at < m + interval '1 month'
              and (mgr or p.flat_id = any(flats_mine))) as collected,
          (select coalesce(sum(amount), 0) from expenses e where e.society_id = p_society
              and e.spent_on >= m and e.spent_on < m + interval '1 month') as spent
        from generate_series(date_trunc('month', now()) - interval '5 months', date_trunc('month', now()), interval '1 month') m
      ) t)
  ) into result;
  return result;
end $$;

-- Guard enters a visitor's 6-digit pass code at the gate
create or replace function public.visitor_check_in(p_society uuid, p_code text)
returns public.visitors language plpgsql security definer set search_path = public as $$
declare v visitors;
begin
  if not public.has_role(p_society, array['admin','committee','guard']::member_role[]) then
    raise exception 'Only gate staff can check visitors in';
  end if;
  update visitors set status = 'inside', checked_in_at = now()
  where id = (select id from visitors where society_id = p_society and pass_code = trim(p_code)
              and status in ('expected','waiting') order by created_at desc limit 1)
  returning * into v;
  if v.id is null then raise exception 'No expected visitor with that code'; end if;
  return v;
end $$;

-- ───────────────────────── Views ─────────────────────────
create or replace view public.member_directory with (security_invoker = true) as
  select m.id, m.society_id, m.user_id, m.role, m.status, m.flat_id, m.resident_type, m.created_at,
         p.full_name, p.phone, p.avatar_url,
         f.number as flat_number, b.name as block_name
  from memberships m
  join profiles p on p.id = m.user_id
  left join flats f on f.id = m.flat_id
  left join blocks b on b.id = f.block_id;

create or replace view public.poll_results with (security_invoker = true) as
  select o.id as option_id, o.poll_id, o.label, o.position,
         (select count(*) from poll_votes v where v.option_id = o.id) as votes
  from poll_options o;

-- ───────────────────────── Row-level security ─────────────────────────
alter table public.profiles           enable row level security;
alter table public.societies          enable row level security;
alter table public.blocks             enable row level security;
alter table public.flats              enable row level security;
alter table public.memberships        enable row level security;
alter table public.family_members     enable row level security;
alter table public.vehicles           enable row level security;
alter table public.parking_slots      enable row level security;
alter table public.maintenance_bills  enable row level security;
alter table public.payments           enable row level security;
alter table public.expenses           enable row level security;
alter table public.complaints         enable row level security;
alter table public.complaint_comments enable row level security;
alter table public.notices            enable row level security;
alter table public.visitors           enable row level security;
alter table public.amenities          enable row level security;
alter table public.amenity_bookings   enable row level security;
alter table public.polls              enable row level security;
alter table public.poll_options       enable row level security;
alter table public.poll_votes         enable row level security;
alter table public.staff              enable row level security;
alter table public.documents          enable row level security;

-- profiles
create policy "profiles read"   on public.profiles for select using (id = auth.uid() or public.shares_society(id));
create policy "profiles update" on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles insert" on public.profiles for insert with check (id = auth.uid());

-- societies (creation goes through create_society)
create policy "society read"   on public.societies for select using (public.is_member(id));
create policy "society update" on public.societies for update using (public.has_role(id, array['admin']::member_role[]));
create policy "society delete" on public.societies for delete using (public.has_role(id, array['admin']::member_role[]));

-- memberships: see your own rows (even pending) and everyone in societies you belong to
create policy "membership read" on public.memberships for select
  using (user_id = auth.uid() or public.is_member(society_id));
create policy "membership admin update" on public.memberships for update
  using (public.has_role(society_id, array['admin']::member_role[]));
create policy "membership committee approve" on public.memberships for update
  using (public.is_manager(society_id) and role in ('resident','guard','staff'))
  with check (role in ('resident','guard','staff'));
create policy "membership delete" on public.memberships for delete
  using (user_id = auth.uid() or public.has_role(society_id, array['admin']::member_role[]));

-- Generic pattern: members read, managers write
do $$
declare t text;
begin
  foreach t in array array['blocks','flats','parking_slots','expenses','notices','amenities','polls','staff','documents']
  loop
    execute format('create policy "%1$s read" on public.%1$I for select using (public.is_member(society_id))', t);
    execute format('create policy "%1$s write" on public.%1$I for all using (public.is_manager(society_id)) with check (public.is_manager(society_id))', t);
  end loop;
end $$;

-- family & vehicles: members read; managers or the flat's residents write
do $$
declare t text;
begin
  foreach t in array array['family_members','vehicles']
  loop
    execute format('create policy "%1$s read" on public.%1$I for select using (public.is_member(society_id))', t);
    execute format('create policy "%1$s write" on public.%1$I for all
      using (public.is_manager(society_id) or flat_id = any(public.my_flat_ids(society_id)))
      with check (public.is_manager(society_id) or flat_id = any(public.my_flat_ids(society_id)))', t);
  end loop;
end $$;

-- bills & payments: managers see all; residents see their own flat
create policy "bills read" on public.maintenance_bills for select
  using (public.is_manager(society_id) or flat_id = any(public.my_flat_ids(society_id)));
create policy "bills write" on public.maintenance_bills for all
  using (public.is_manager(society_id)) with check (public.is_manager(society_id));
create policy "payments read" on public.payments for select
  using (public.is_manager(society_id) or flat_id = any(public.my_flat_ids(society_id)));
create policy "payments write" on public.payments for all
  using (public.is_manager(society_id)) with check (public.is_manager(society_id));

-- complaints
create policy "complaints read" on public.complaints for select
  using (public.has_role(society_id, array['admin','committee','staff']::member_role[])
         or raised_by = auth.uid() or flat_id = any(public.my_flat_ids(society_id)));
create policy "complaints insert" on public.complaints for insert
  with check (public.is_member(society_id) and raised_by = auth.uid());
create policy "complaints update" on public.complaints for update
  using (public.has_role(society_id, array['admin','committee','staff']::member_role[]) or raised_by = auth.uid());
create policy "complaints delete" on public.complaints for delete using (public.is_manager(society_id));

create policy "comments read" on public.complaint_comments for select
  using (exists (select 1 from complaints c where c.id = complaint_id)); -- inherits complaint visibility
create policy "comments insert" on public.complaint_comments for insert
  with check (author_id = auth.uid() and exists (select 1 from complaints c where c.id = complaint_id));

-- visitors: gate team sees all; residents see and pre-approve for their flat
create policy "visitors read" on public.visitors for select
  using (public.has_role(society_id, array['admin','committee','guard']::member_role[])
         or flat_id = any(public.my_flat_ids(society_id)));
create policy "visitors insert" on public.visitors for insert
  with check (public.has_role(society_id, array['admin','committee','guard']::member_role[])
              or (public.is_member(society_id) and flat_id = any(public.my_flat_ids(society_id))));
create policy "visitors update" on public.visitors for update
  using (public.has_role(society_id, array['admin','committee','guard']::member_role[])
         or flat_id = any(public.my_flat_ids(society_id)));

-- amenity bookings
create policy "bookings read" on public.amenity_bookings for select using (public.is_member(society_id));
create policy "bookings insert" on public.amenity_bookings for insert
  with check (public.is_member(society_id) and booked_by = auth.uid());
create policy "bookings update" on public.amenity_bookings for update
  using (booked_by = auth.uid() or public.is_manager(society_id));

-- polls
create policy "poll options read" on public.poll_options for select
  using (exists (select 1 from polls p where p.id = poll_id));
create policy "poll options write" on public.poll_options for all
  using (exists (select 1 from polls p where p.id = poll_id and public.is_manager(p.society_id)))
  with check (exists (select 1 from polls p where p.id = poll_id and public.is_manager(p.society_id)));
create policy "votes read" on public.poll_votes for select
  using (exists (select 1 from polls p where p.id = poll_id));
create policy "votes insert" on public.poll_votes for insert
  with check (user_id = auth.uid() and exists (
    select 1 from polls p join poll_options o on o.poll_id = p.id
    where p.id = poll_id and o.id = option_id and (p.closes_at is null or p.closes_at > now())));

-- ───────────────────────── Grants ─────────────────────────
grant select on public.member_directory, public.poll_results to authenticated;
revoke execute on function public.dashboard_stats(uuid) from anon;
revoke execute on function public.create_society(text,text,text,text,text,numeric,int,numeric) from anon;

-- ───────────────────────── Realtime ─────────────────────────
alter publication supabase_realtime add table
  public.memberships, public.flats, public.maintenance_bills, public.payments, public.expenses,
  public.complaints, public.complaint_comments, public.notices, public.visitors,
  public.amenity_bookings, public.poll_votes;

-- ───────────────────────── Storage ─────────────────────────
insert into storage.buckets (id, name, public) values ('documents', 'documents', false)
  on conflict (id) do nothing;

create policy "docs read" on storage.objects for select
  using (bucket_id = 'documents' and public.is_member(((storage.foldername(name))[1])::uuid));
create policy "docs write" on storage.objects for insert
  with check (bucket_id = 'documents' and public.is_manager(((storage.foldername(name))[1])::uuid));
create policy "docs delete" on storage.objects for delete
  using (bucket_id = 'documents' and public.is_manager(((storage.foldername(name))[1])::uuid));
