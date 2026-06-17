-- MurriPay CRM v2 - Full Schema
-- Run this in Supabase SQL Editor

create extension if not exists "uuid-ossp";

-- CONTACTS
create table if not exists contacts (
  id text primary key,
  name text not null,
  suburb text,
  state text,
  postcode text,
  sector text,
  type text,
  year_range text,
  email text,
  website text,
  geolocation text,
  enrolments integer default 0,
  icsea integer default 0,
  pipeline_stage text default 'Lead',
  assigned_to text default '',
  notes text default '',
  tags text[] default '{}',
  is_duplicate boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- DEALS
create table if not exists deals (
  id uuid primary key default uuid_generate_v4(),
  contact_id text references contacts(id) on delete cascade,
  title text not null,
  value numeric default 0,
  stage text default 'Lead',
  probability integer default 10,
  expected_close date,
  notes text default '',
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- TASKS
create table if not exists tasks (
  id uuid primary key default uuid_generate_v4(),
  contact_id text references contacts(id) on delete cascade,
  title text not null,
  description text default '',
  due_date date,
  priority text default 'Medium',
  status text default 'Pending',
  assigned_to text default '',
  auto_created boolean default false,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- EMAILS
create table if not exists emails (
  id uuid primary key default uuid_generate_v4(),
  contact_id text references contacts(id) on delete cascade,
  subject text not null,
  body text not null,
  status text default 'Sent',
  scheduled_at timestamptz,
  sent_at timestamptz default now()
);

-- TICKETS
create table if not exists tickets (
  id uuid primary key default uuid_generate_v4(),
  contact_id text references contacts(id) on delete cascade,
  title text not null,
  description text default '',
  priority text default 'Medium',
  status text default 'Open',
  assigned_to text default '',
  resolved_at timestamptz,
  response_time_hours numeric,
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

-- ACTIVITIES
create table if not exists activities (
  id uuid primary key default uuid_generate_v4(),
  contact_id text references contacts(id) on delete cascade,
  type text not null,
  description text not null,
  created_by text default '',
  created_at timestamptz default now()
);

-- SALES TARGETS
create table if not exists sales_targets (
  id uuid primary key default uuid_generate_v4(),
  title text not null,
  target_value numeric not null,
  current_value numeric default 0,
  period text default 'Monthly',
  start_date date,
  end_date date,
  created_at timestamptz default now()
);

-- USER PROFILES (roles)
create table if not exists user_profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text,
  full_name text default '',
  role text default 'staff',
  created_at timestamptz default now()
);

-- RLS
alter table contacts enable row level security;
alter table deals enable row level security;
alter table tasks enable row level security;
alter table emails enable row level security;
alter table tickets enable row level security;
alter table activities enable row level security;
alter table sales_targets enable row level security;
alter table user_profiles enable row level security;

create policy "Allow authenticated" on contacts for all to authenticated using (true) with check (true);
create policy "Allow authenticated" on deals for all to authenticated using (true) with check (true);
create policy "Allow authenticated" on tasks for all to authenticated using (true) with check (true);
create policy "Allow authenticated" on emails for all to authenticated using (true) with check (true);
create policy "Allow authenticated" on tickets for all to authenticated using (true) with check (true);
create policy "Allow authenticated" on activities for all to authenticated using (true) with check (true);
create policy "Allow authenticated" on sales_targets for all to authenticated using (true) with check (true);
create policy "Allow authenticated" on user_profiles for all to authenticated using (true) with check (true);

-- Auto-create user profile on signup
create or replace function public.handle_new_user()
returns trigger as $$
begin
  insert into public.user_profiles (id, email, role)
  values (new.id, new.email, 'staff');
  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Indexes
create index if not exists contacts_state_idx on contacts(state);
create index if not exists contacts_sector_idx on contacts(sector);
create index if not exists contacts_pipeline_idx on contacts(pipeline_stage);
create index if not exists contacts_tags_idx on contacts using gin(tags);
create index if not exists tasks_due_idx on tasks(due_date);
create index if not exists tasks_status_idx on tasks(status);
create index if not exists tickets_status_idx on tickets(status);
