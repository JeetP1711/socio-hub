-- Optional: fill a society with realistic demo data (blocks, flats, bills, payments, etc.)
-- Called from the app's "Load demo data" button (admins only). Safe to run on an empty society.

create or replace function public.seed_demo(p_society uuid)
returns void language plpgsql security definer set search_path = public as $$
declare
  b text; f record; m int; per date; amen uuid; poll uuid;
  cats text[] := array['plumbing','electrical','lift','cleaning','security','water','parking'];
begin
  if not public.has_role(p_society, array['admin']::member_role[]) then raise exception 'Not allowed'; end if;
  if exists (select 1 from flats where society_id = p_society) then
    raise exception 'Demo data can only be loaded into a society with no flats yet';
  end if;

  update societies set default_maintenance = case when default_maintenance = 0 then 2500 else default_maintenance end,
                       late_fee = case when late_fee = 0 then 100 else late_fee end
  where id = p_society;

  foreach b in array array['A','B','C'] loop
    perform public.bulk_create_flats(p_society, b, 6, 4, '2BHK');
  end loop;

  update flats set occupancy = (array['owner_occupied','owner_occupied','rented','vacant']::occupancy[])[1 + (abs(hashtext(id::text)) % 4)],
                   owner_name = (array['Patel','Shah','Mehta','Desai','Joshi','Trivedi','Parikh','Modi','Iyer','Nair','Rao','Gupta'])[1 + (abs(hashtext(number)) % 12)]
                                || ' family',
                   type = case when floor >= 5 then '3BHK' else '2BHK' end,
                   area_sqft = case when floor >= 5 then 1450 else 1050 end
  where society_id = p_society;

  -- six months of bills, older ones mostly paid
  for m in reverse 5..0 loop
    per := (date_trunc('month', current_date) - make_interval(months => m))::date;
    perform public.generate_bills(p_society, per);
    for f in select id, flat_id, amount from maintenance_bills where society_id = p_society and period = per loop
      if (m > 0 and abs(hashtext(f.id::text)) % 10 < 9) or (m = 0 and abs(hashtext(f.id::text)) % 10 < 5) then
        insert into payments (society_id, bill_id, flat_id, amount, method, reference, paid_at)
        values (p_society, f.id, f.flat_id, f.amount,
                (array['upi','upi','bank_transfer','cash','cheque']::pay_method[])[1 + abs(hashtext(f.id::text)) % 5],
                'TXN' || substr(md5(f.id::text), 1, 10),
                per + make_interval(days => 2 + abs(hashtext(f.id::text)) % 12));
      end if;
    end loop;
    insert into expenses (society_id, category, title, amount, vendor, spent_on) values
      (p_society, 'electricity', 'Common area electricity', 18000 + (m * 731) % 4000, 'Torrent Power', per + 5),
      (p_society, 'security', 'Security agency', 42000, 'SafeGuard Services', per + 1),
      (p_society, 'cleaning', 'Housekeeping', 24000, 'CleanPro', per + 1),
      (p_society, 'lift_maintenance', 'Lift AMC', 6500, 'Otis', per + 8),
      (p_society, 'gardening', 'Garden upkeep', 5000 + (m * 313) % 2000, 'GreenLeaf', per + 12);
  end loop;
  update maintenance_bills set late_fee = 100 where society_id = p_society and status = 'overdue';

  insert into notices (society_id, title, body, category, pinned, created_at) values
    (p_society, 'Water tank cleaning on Sunday', 'Water supply will be off from 10 AM to 2 PM on Sunday for tank cleaning. Please store water in advance.', 'maintenance', true, now() - interval '1 day'),
    (p_society, 'Annual General Meeting', 'The AGM is scheduled for the last Sunday of this month at 6 PM in the clubhouse. Agenda: budget, repairs, elections.', 'meeting', false, now() - interval '3 days'),
    (p_society, 'Navratri celebrations', 'Garba nights in the central garden from 8 PM. Volunteers please contact the cultural committee.', 'event', false, now() - interval '6 days');

  for m in 1..9 loop
    insert into complaints (society_id, flat_id, raised_by, category, title, description, priority, status, assigned_to, created_at)
    select p_society, (select id from flats where society_id = p_society order by random() limit 1), auth.uid(),
           cats[1 + m % array_length(cats, 1)],
           (array['Leaking pipe in bathroom','Corridor light not working','Lift stuck on 3rd floor','Garbage not collected',
                  'Unknown person at gate at night','Low water pressure','Car parked in my slot','Seepage in bedroom wall','Gym AC not cooling'])[m],
           'Reported by resident. Please check at the earliest.',
           (array['low','medium','high','critical']::priority[])[1 + m % 4],
           (array['open','assigned','in_progress','resolved','closed']::complaint_status[])[1 + m % 5],
           case when m % 5 > 0 then (array['Ramesh (plumber)','Suresh (electrician)','Otis technician','Housekeeping'])[1 + m % 4] end,
           now() - make_interval(days => m * 2);
  end loop;

  insert into visitors (society_id, flat_id, name, phone, purpose, kind, status, checked_in_at, checked_out_at, created_at)
  select p_society, id, (array['Amazon delivery','Swiggy','Uber driver','Rahul Verma','Electrician','Priya Shah'])[1 + (abs(hashtext(id::text)) % 6)],
         '98' || lpad((abs(hashtext(id::text)) % 100000000)::text, 8, '0'), 'Visit',
         (array['delivery','delivery','cab','guest','service','guest']::visitor_type[])[1 + (abs(hashtext(id::text)) % 6)],
         (array['left','inside','expected']::visitor_status[])[1 + (abs(hashtext(number)) % 3)],
         now() - interval '3 hours', null, now() - interval '3 hours'
  from flats where society_id = p_society and occupancy <> 'vacant' limit 10;
  update visitors set checked_out_at = now() - interval '1 hour' where society_id = p_society and status = 'left';
  update visitors set checked_in_at = null where society_id = p_society and status = 'expected';

  insert into amenities (society_id, name, description, capacity, open_time, close_time, fee_per_hour) values
    (p_society, 'Clubhouse', 'Party hall with kitchen and sound system', 80, '09:00', '23:00', 500),
    (p_society, 'Gym', 'Cardio and weights', 15, '05:30', '22:00', 0),
    (p_society, 'Swimming pool', 'Lifeguard on duty 6–9 AM and 5–8 PM', 25, '06:00', '20:00', 0),
    (p_society, 'Badminton court', 'Indoor synthetic court', 4, '06:00', '22:00', 100);
  select id into amen from amenities where society_id = p_society and name = 'Badminton court';
  insert into amenity_bookings (society_id, amenity_id, booked_by, starts_at, ends_at, note)
  values (p_society, amen, auth.uid(), date_trunc('day', now()) + interval '1 day 18 hours', date_trunc('day', now()) + interval '1 day 20 hours', 'Weekly game');

  insert into polls (society_id, question, description, closes_at)
  values (p_society, 'Should we install solar panels on the terrace?', 'Estimated cost ₹6.5L, payback ~5 years.', now() + interval '7 days')
  returning id into poll;
  insert into poll_options (poll_id, label, position) values (poll, 'Yes, go ahead', 0), (poll, 'No', 1), (poll, 'Need more details', 2);

  insert into staff (society_id, name, role, phone, salary, shift) values
    (p_society, 'Ramesh Kumar', 'plumber', '9876500011', 18000, 'Day'),
    (p_society, 'Suresh Yadav', 'electrician', '9876500012', 19000, 'Day'),
    (p_society, 'Bahadur Singh', 'security', '9876500013', 16000, 'Night'),
    (p_society, 'Kamla Ben', 'housekeeping', '9876500014', 12000, 'Morning');

  insert into parking_slots (society_id, code, kind, flat_id)
  select p_society, 'P-' || lpad(row_number() over (order by number)::text, 3, '0'), 'car', id
  from flats where society_id = p_society and occupancy <> 'vacant';
end $$;

revoke execute on function public.seed_demo(uuid) from anon;
