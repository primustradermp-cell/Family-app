-- ==========================================
-- ADD MEMBER DISPLAY NAMES ("Added by ...")
-- Run this once in the Supabase SQL Editor
-- ==========================================

-- 1. Store each member's friendly display name
alter table public.household_members
add column if not exists display_name text;

-- 2. Zero-recursion helper to check household membership safely inside RLS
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

-- 3. Allow household members to view all members of their own household
drop policy if exists "Members can view their household memberships"
on public.household_members;

create policy "Members can view their household memberships"
on public.household_members
for select
to authenticated
using (public.is_household_member(household_id));

-- 4. Allow each member to update ONLY their own display_name
drop policy if exists "Members can update their own display name"
on public.household_members;

create policy "Members can update their own display name"
on public.household_members
for update
to authenticated
using (user_id = (select auth.uid()))
with check (user_id = (select auth.uid()));

-- Column-level grant: members can only edit display_name, never role/household_id/user_id
grant update (display_name) on public.household_members to authenticated;

-- Enable Realtime on household_members so name updates sync immediately
do $$
begin
    if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'household_members'
    ) then
        alter publication supabase_realtime
        add table public.household_members;
    end if;
end $$;
