-- ==========================================
-- FAMILY HUB DATABASE SETUP
-- Paste directly into the Supabase SQL Editor
-- ==========================================

create extension if not exists pgcrypto;

-- ==========================================
-- 1. HOUSEHOLDS
-- ==========================================

create table public.households (
    id uuid primary key default gen_random_uuid(),
    name text not null default 'Our Family',
    created_at timestamptz not null default now()
);

-- ==========================================
-- 2. HOUSEHOLD MEMBERS
-- ==========================================

create table public.household_members (
    id uuid primary key default gen_random_uuid(),

    household_id uuid not null
        references public.households(id)
        on delete cascade,

    user_id uuid not null
        references auth.users(id)
        on delete cascade,

    role text not null default 'member'
        check (role in ('owner', 'member')),

    display_name text,

    created_at timestamptz not null default now(),

    unique (household_id, user_id)
);

create index idx_household_members_user
on public.household_members(user_id);

create index idx_household_members_household
on public.household_members(household_id);

-- ==========================================
-- 3. EVENTS
-- ==========================================

create table public.events (
    id uuid primary key default gen_random_uuid(),

    household_id uuid not null
        references public.households(id)
        on delete cascade,

    title text not null,

    event_date date not null,

    event_time time,

    category text,

    notes text,

    created_by uuid references auth.users(id)
        on delete set null,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now()
);

create index idx_events_household_date
on public.events(household_id, event_date);

-- ==========================================
-- 4. REMINDERS
-- ==========================================

create table public.reminders (
    id uuid primary key default gen_random_uuid(),

    household_id uuid not null
        references public.households(id)
        on delete cascade,

    title text not null,

    category text,

    due_date date,

    is_completed boolean not null default false,

    is_pinned boolean not null default false,

    created_by uuid references auth.users(id)
        on delete set null,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now()
);

create index idx_reminders_household
on public.reminders(household_id);

-- ==========================================
-- 5. UPDATED_AT & IMMUTABLE HOUSEHOLD_ID TRIGGERS
-- ==========================================

create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create or replace function public.prevent_household_id_change()
returns trigger
language plpgsql
as $$
begin
    if new.household_id is distinct from old.household_id then
        raise exception 'Changing household_id on existing records is not allowed.';
    end if;
    return new;
end;
$$;

create trigger events_updated_at
before update on public.events
for each row
execute function public.set_updated_at();

create trigger reminders_updated_at
before update on public.reminders
for each row
execute function public.set_updated_at();

create trigger events_prevent_household_change
before update on public.events
for each row
execute function public.prevent_household_id_change();

create trigger reminders_prevent_household_change
before update on public.reminders
for each row
execute function public.prevent_household_id_change();

-- ==========================================
-- 6. ENABLE ROW LEVEL SECURITY & ROLE GRANTS
-- ==========================================

-- Grant minimum table privileges to authenticated users;
-- RLS policies below restrict every query strictly to the user's shared household.
grant usage on schema public to authenticated;
grant select on public.households, public.household_members to authenticated;
grant update (display_name) on public.household_members to authenticated;
grant select, insert, update, delete on public.events, public.reminders to authenticated;

alter table public.households
enable row level security;

alter table public.household_members
enable row level security;

alter table public.events
enable row level security;

alter table public.reminders
enable row level security;

-- ==========================================
-- 7. HOUSEHOLD MEMBERSHIP POLICY
-- ==========================================

create or replace function public.is_household_member(target_household_id uuid)
returns boolean
language sql
security definer
stable
set search_path = public
as $$
    select exists (
        select 1
        from public.household_members
        where household_id = target_household_id
          and user_id = (select auth.uid())
    );
$$;

create policy "Members can view their household memberships"
on public.household_members
for select
to authenticated
using (public.is_household_member(household_id));

create policy "Members can update their own display name"
on public.household_members
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- ==========================================
-- 8. HOUSEHOLD ACCESS POLICY
-- ==========================================

create policy "Members can view their household"
on public.households
for select
to authenticated
using (
    exists (
        select 1
        from public.household_members hm
        where hm.household_id = households.id
        and hm.user_id = (select auth.uid())
    )
);

-- ==========================================
-- 9. EVENTS ACCESS POLICIES
-- ==========================================

create policy "Members can view shared events"
on public.events
for select
to authenticated
using (
    exists (
        select 1
        from public.household_members hm
        where hm.household_id = events.household_id
        and hm.user_id = (select auth.uid())
    )
);

create policy "Members can create shared events"
on public.events
for insert
to authenticated
with check (
    exists (
        select 1
        from public.household_members hm
        where hm.household_id = events.household_id
        and hm.user_id = (select auth.uid())
    )
    and created_by = (select auth.uid())
);

create policy "Members can update shared events"
on public.events
for update
to authenticated
using (
    exists (
        select 1
        from public.household_members hm
        where hm.household_id = events.household_id
        and hm.user_id = (select auth.uid())
    )
)
with check (
    exists (
        select 1
        from public.household_members hm
        where hm.household_id = events.household_id
        and hm.user_id = (select auth.uid())
    )
);

create policy "Members can delete shared events"
on public.events
for delete
to authenticated
using (
    exists (
        select 1
        from public.household_members hm
        where hm.household_id = events.household_id
        and hm.user_id = (select auth.uid())
    )
);

-- ==========================================
-- 10. REMINDERS ACCESS POLICIES
-- ==========================================

create policy "Members can view shared reminders"
on public.reminders
for select
to authenticated
using (
    exists (
        select 1
        from public.household_members hm
        where hm.household_id = reminders.household_id
        and hm.user_id = (select auth.uid())
    )
);

create policy "Members can create shared reminders"
on public.reminders
for insert
to authenticated
with check (
    exists (
        select 1
        from public.household_members hm
        where hm.household_id = reminders.household_id
        and hm.user_id = (select auth.uid())
    )
    and created_by = (select auth.uid())
);

create policy "Members can update shared reminders"
on public.reminders
for update
to authenticated
using (
    exists (
        select 1
        from public.household_members hm
        where hm.household_id = reminders.household_id
        and hm.user_id = (select auth.uid())
    )
)
with check (
    exists (
        select 1
        from public.household_members hm
        where hm.household_id = reminders.household_id
        and hm.user_id = (select auth.uid())
    )
);

create policy "Members can delete shared reminders"
on public.reminders
for delete
to authenticated
using (
    exists (
        select 1
        from public.household_members hm
        where hm.household_id = reminders.household_id
        and hm.user_id = (select auth.uid())
    )
);

-- ==========================================
-- 11. REALTIME CONFIGURATION
-- ==========================================

-- REPLICA IDENTITY FULL ensures DELETE events include household_id
-- so filtered Supabase Realtime subscriptions sync deletions immediately.
alter table public.events replica identity full;
alter table public.reminders replica identity full;

do $$
begin
    if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'events'
    ) then
        alter publication supabase_realtime
        add table public.events;
    end if;

    if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'reminders'
    ) then
        alter publication supabase_realtime
        add table public.reminders;
    end if;
end $$;
