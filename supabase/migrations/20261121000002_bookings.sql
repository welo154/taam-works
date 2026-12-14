-- Consultation bookings: available slots set in the dashboard, one booking per
-- slot, and the Google Meet meeting each booking creates.
-- Run once in the Supabase SQL Editor. Safe to re-run.

-- What the booking dialog stores. (These were in 20261113000001 too; that
-- update stopped early on some databases, so they are repeated here.)
alter table public.inquiries
  add column if not exists phone text,
  add column if not exists preferred_date date,
  add column if not exists preferred_time text,
  add column if not exists slot_start timestamptz,
  add column if not exists meet_link text,
  add column if not exists calendar_event_id text,
  add column if not exists notified_at timestamptz;
alter table public.inquiries alter column email drop not null;

-- A slot can only be booked once while its booking is open. Closing a
-- request in the dashboard frees the slot again.
create unique index if not exists inquiries_one_booking_per_slot
  on public.inquiries (slot_start)
  where slot_start is not null and status <> 'closed';

-- One row of booking settings, edited on the dashboard's Availability page.
create table if not exists public.booking_settings (
  id smallint primary key default 1 check (id = 1),
  timezone text not null default 'Africa/Cairo',
  slot_minutes integer not null default 30
    check (slot_minutes between 15 and 240),
  -- Weekday (0 = Sunday) -> start times, e.g. {"1": ["10:00", "11:00"]}.
  weekly jsonb not null default '{}'::jsonb,
  blocked_dates date[] not null default '{}',
  min_notice_hours integer not null default 12
    check (min_notice_hours between 0 and 720),
  max_days_ahead integer not null default 45
    check (max_days_ahead between 1 and 365),
  consultant_name text not null default '',
  consultant_email text not null default '',
  updated_at timestamptz not null default now()
);

insert into public.booking_settings (id, weekly)
values (
  1,
  '{"0": ["11:00", "12:00", "13:00", "14:00", "15:00", "16:00"],
    "1": ["11:00", "12:00", "13:00", "14:00", "15:00", "16:00"],
    "2": ["11:00", "12:00", "13:00", "14:00", "15:00", "16:00"],
    "3": ["11:00", "12:00", "13:00", "14:00", "15:00", "16:00"],
    "4": ["11:00", "12:00", "13:00", "14:00", "15:00", "16:00"]}'::jsonb
)
on conflict (id) do nothing;

-- Only the server (secret key) reads or writes it.
alter table public.booking_settings enable row level security;
