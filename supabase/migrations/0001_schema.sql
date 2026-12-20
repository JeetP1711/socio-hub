-- SocioHub database schema (Supabase / Postgres 15+)
-- Run this whole file once in Supabase → SQL Editor, or `supabase db push`.

create extension if not exists pgcrypto;
create extension if not exists btree_gist;

-- ───────────────────────── Enums ─────────────────────────
create type public.member_role   as enum ('admin', 'committee', 'resident', 'guard', 'staff');
create type public.member_status as enum ('pending', 'active', 'rejected');
create type public.resident_type as enum ('owner', 'tenant', 'family');
create type public.occupancy     as enum ('owner_occupied', 'rented', 'vacant');
create type public.bill_status   as enum ('pending', 'partial', 'paid', 'overdue', 'waived');
create type public.pay_method    as enum ('upi', 'cash', 'cheque', 'bank_transfer', 'card', 'other');
create type public.complaint_status as enum ('open', 'assigned', 'in_progress', 'resolved', 'closed', 'rejected');
create type public.priority      as enum ('low', 'medium', 'high', 'critical');
create type public.visitor_status as enum ('expected', 'waiting', 'inside', 'left', 'denied', 'cancelled');
create type public.visitor_type  as enum ('guest', 'delivery', 'cab', 'service', 'other');
create type public.booking_status as enum ('confirmed', 'cancelled');

-- ───────────────────────── Core ─────────────────────────
create table public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  full_name   text not null default '',
  phone       text,
  avatar_url  text,
  created_at  timestamptz not null default now()
);

create table public.societies (
  id                 uuid primary key default gen_random_uuid(),
  name               text not null check (length(trim(name)) > 1),
  address            text,
  city               text,
  state              text,
  pincode            text,
  logo_url           text,
  invite_code        text not null unique default upper(substr(encode(gen_random_bytes(6), 'hex'), 1, 8)),
  default_maintenance numeric(12,2) not null default 0 check (default_maintenance >= 0),
  due_day            int not null default 10 check (due_day between 1 and 28),
  late_fee           numeric(12,2) not null default 0 check (late_fee >= 0),
  currency           text not null default 'INR',
  upi_id             text, -- shown to residents as a "Pay with UPI" link
  created_by         uuid references auth.users(id) on delete set null default auth.uid(),
  created_at         timestamptz not null default now()
);

create table public.blocks (
  id          uuid primary key default gen_random_uuid(),
  society_id  uuid not null references public.societies(id) on delete cascade,
  name        text not null,
  floors      int not null default 1 check (floors > 0),
  created_at  timestamptz not null default now(),
  unique (society_id, name)
);

create table public.flats (
  id            uuid primary key default gen_random_uuid(),
  society_id    uuid not null references public.societies(id) on delete cascade,
  block_id      uuid references public.blocks(id) on delete set null,
  number        text not null,
  floor         int not null default 0,
  type          text default '2BHK',
  area_sqft     numeric(10,2),
  occupancy     public.occupancy not null default 'vacant',
  owner_name    text,
  owner_phone   text,
  maintenance_override numeric(12,2) check (maintenance_override >= 0),
  created_at    timestamptz not null default now(),
  unique (society_id, block_id, number)
);

create table public.memberships (
  id             uuid primary key default gen_random_uuid(),
  society_id     uuid not null references public.societies(id) on delete cascade,
  user_id        uuid not null references auth.users(id) on delete cascade,
  role           public.member_role not null default 'resident',
  status         public.member_status not null default 'pending',
  flat_id        uuid references public.flats(id) on delete set null,
  resident_type  public.resident_type default 'owner',
  created_at     timestamptz not null default now(),
  unique (society_id, user_id)
);

create table public.family_members (
  id         uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies(id) on delete cascade,
  flat_id    uuid not null references public.flats(id) on delete cascade,
  name       text not null,
  relation   text,
  phone      text,
  age        int,
  created_at timestamptz not null default now()
);

create table public.vehicles (
  id         uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies(id) on delete cascade,
  flat_id    uuid not null references public.flats(id) on delete cascade,
  number     text not null,
  kind       text not null default 'car' check (kind in ('car', 'bike', 'ev', 'other')),
  model      text,
  color      text,
  created_at timestamptz not null default now(),
  unique (society_id, number)
);

create table public.parking_slots (
  id         uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies(id) on delete cascade,
  code       text not null,
  kind       text not null default 'car' check (kind in ('car', 'bike', 'ev', 'visitor')),
  flat_id    uuid references public.flats(id) on delete set null,
  vehicle_id uuid references public.vehicles(id) on delete set null,
  created_at timestamptz not null default now(),
  unique (society_id, code)
);

-- ───────────────────────── Money ─────────────────────────
create table public.maintenance_bills (
  id          uuid primary key default gen_random_uuid(),
  society_id  uuid not null references public.societies(id) on delete cascade,
  flat_id     uuid not null references public.flats(id) on delete cascade,
  period      date not null, -- first day of the billed month
  amount      numeric(12,2) not null check (amount >= 0),
  late_fee    numeric(12,2) not null default 0 check (late_fee >= 0),
  paid_amount numeric(12,2) not null default 0 check (paid_amount >= 0),
  due_date    date not null,
  status      public.bill_status not null default 'pending',
  invoice_no  text not null,
  notes       text,
  created_at  timestamptz not null default now(),
  unique (flat_id, period)
);

create table public.payments (
  id          uuid primary key default gen_random_uuid(),
  society_id  uuid not null references public.societies(id) on delete cascade,
  bill_id     uuid references public.maintenance_bills(id) on delete set null,
  flat_id     uuid references public.flats(id) on delete set null,
  amount      numeric(12,2) not null check (amount > 0),
  method      public.pay_method not null default 'upi',
  reference   text,
  receipt_no  text not null default ('RCPT-' || upper(substr(encode(gen_random_bytes(5), 'hex'), 1, 10))),
  paid_at     timestamptz not null default now(),
  recorded_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);

create table public.expenses (
  id          uuid primary key default gen_random_uuid(),
  society_id  uuid not null references public.societies(id) on delete cascade,
  category    text not null default 'other',
  title       text not null,
  amount      numeric(12,2) not null check (amount > 0),
  vendor      text,
  spent_on    date not null default current_date,
  notes       text,
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);

-- ───────────────────────── Community ─────────────────────────
create table public.complaints (
  id          uuid primary key default gen_random_uuid(),
  society_id  uuid not null references public.societies(id) on delete cascade,
  flat_id     uuid references public.flats(id) on delete set null,
  raised_by   uuid references public.profiles(id) on delete set null default auth.uid(),
  category    text not null default 'other',
  title       text not null,
  description text,
  priority    public.priority not null default 'medium',
  status      public.complaint_status not null default 'open',
  assigned_to text,
  rating      int check (rating between 1 and 5),
  resolved_at timestamptz,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create table public.complaint_comments (
  id           uuid primary key default gen_random_uuid(),
  society_id   uuid not null references public.societies(id) on delete cascade,
  complaint_id uuid not null references public.complaints(id) on delete cascade,
  author_id    uuid references public.profiles(id) on delete set null default auth.uid(),
  body         text not null,
  created_at   timestamptz not null default now()
);

create table public.notices (
  id          uuid primary key default gen_random_uuid(),
  society_id  uuid not null references public.societies(id) on delete cascade,
  title       text not null,
  body        text not null default '',
  category    text not null default 'general',
  pinned      boolean not null default false,
  expires_on  date,
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);

create table public.visitors (
  id             uuid primary key default gen_random_uuid(),
  society_id     uuid not null references public.societies(id) on delete cascade,
  flat_id        uuid references public.flats(id) on delete set null,
  name           text not null,
  phone          text,
  purpose        text,
  kind           public.visitor_type not null default 'guest',
  vehicle_no     text,
  status         public.visitor_status not null default 'expected',
  pass_code      text not null default lpad((floor(random() * 1000000))::int::text, 6, '0'),
  expected_at    timestamptz,
  checked_in_at  timestamptz,
  checked_out_at timestamptz,
  created_by     uuid references auth.users(id) on delete set null default auth.uid(),
  created_at     timestamptz not null default now()
);

create table public.amenities (
  id           uuid primary key default gen_random_uuid(),
  society_id   uuid not null references public.societies(id) on delete cascade,
  name         text not null,
  description  text,
  capacity     int,
  open_time    time not null default '06:00',
  close_time   time not null default '22:00',
  fee_per_hour numeric(12,2) not null default 0,
  active       boolean not null default true,
  created_at   timestamptz not null default now()
);

create table public.amenity_bookings (
  id          uuid primary key default gen_random_uuid(),
  society_id  uuid not null references public.societies(id) on delete cascade,
  amenity_id  uuid not null references public.amenities(id) on delete cascade,
  flat_id     uuid references public.flats(id) on delete set null,
  booked_by   uuid references public.profiles(id) on delete set null default auth.uid(),
  starts_at   timestamptz not null,
  ends_at     timestamptz not null,
  status      public.booking_status not null default 'confirmed',
  note        text,
  created_at  timestamptz not null default now(),
  check (ends_at > starts_at),
  -- no two confirmed bookings of the same amenity may overlap
  exclude using gist (amenity_id with =, tstzrange(starts_at, ends_at) with &&) where (status = 'confirmed')
);

create table public.polls (
  id          uuid primary key default gen_random_uuid(),
  society_id  uuid not null references public.societies(id) on delete cascade,
  question    text not null,
  description text,
  closes_at   timestamptz,
  created_by  uuid references auth.users(id) on delete set null default auth.uid(),
  created_at  timestamptz not null default now()
);

create table public.poll_options (
  id       uuid primary key default gen_random_uuid(),
  poll_id  uuid not null references public.polls(id) on delete cascade,
  label    text not null,
  position int not null default 0
);

create table public.poll_votes (
  poll_id    uuid not null references public.polls(id) on delete cascade,
  option_id  uuid not null references public.poll_options(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade default auth.uid(),
  created_at timestamptz not null default now(),
  primary key (poll_id, user_id)
);

create table public.staff (
  id         uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies(id) on delete cascade,
  name       text not null,
  role       text not null default 'housekeeping',
  phone      text,
  salary     numeric(12,2),
  shift      text,
  joined_on  date default current_date,
  active     boolean not null default true,
  created_at timestamptz not null default now()
);

create table public.documents (
  id         uuid primary key default gen_random_uuid(),
  society_id uuid not null references public.societies(id) on delete cascade,
  title      text not null,
  category   text not null default 'general',
  file_path  text not null, -- path inside the "documents" storage bucket: <society_id>/<file>
  created_by uuid references auth.users(id) on delete set null default auth.uid(),
  created_at timestamptz not null default now()
);

-- ───────────────────────── Indexes ─────────────────────────
create index on public.memberships (user_id);
create index on public.flats (society_id);
create index on public.maintenance_bills (society_id, period);
create index on public.maintenance_bills (flat_id);
create index on public.payments (society_id, paid_at desc);
create index on public.expenses (society_id, spent_on desc);
create index on public.complaints (society_id, status);
create index on public.notices (society_id, created_at desc);
create index on public.visitors (society_id, created_at desc);
create index on public.visitors (pass_code);
create index on public.amenity_bookings (amenity_id, starts_at);
