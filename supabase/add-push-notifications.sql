-- ==========================================
-- PUSH NOTIFICATIONS (iOS Home Screen PWA + Desktop)
-- Paste into Supabase -> SQL Editor and click Run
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

create table if not exists public.push_subscriptions (
    id uuid primary key default gen_random_uuid(),

    household_id uuid not null
        references public.households(id)
        on delete cascade,

    user_id uuid not null
        references auth.users(id)
        on delete cascade,

    endpoint text not null,

    p256dh text not null,

    auth text not null,

    user_agent text,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    unique (user_id, endpoint)
);

create index if not exists idx_push_subscriptions_household
on public.push_subscriptions (household_id, user_id);

drop trigger if exists push_subscriptions_updated_at on public.push_subscriptions;
create trigger push_subscriptions_updated_at
before update on public.push_subscriptions
for each row
execute function public.set_updated_at();

grant select, insert, update, delete on public.push_subscriptions to authenticated;

alter table public.push_subscriptions
enable row level security;

drop policy if exists "Users can view their own push subscriptions" on public.push_subscriptions;
drop policy if exists "Household members can view push subscriptions" on public.push_subscriptions;
create policy "Household members can view push subscriptions"
on public.push_subscriptions
for select
to authenticated
using (
    public.is_household_member(household_id)
);

drop policy if exists "Users can save their own push subscriptions" on public.push_subscriptions;
create policy "Users can save their own push subscriptions"
on public.push_subscriptions
for insert
to authenticated
with check (
    user_id = (select auth.uid())
    and public.is_household_member(household_id)
);

drop policy if exists "Users can update their own push subscriptions" on public.push_subscriptions;
create policy "Users can update their own push subscriptions"
on public.push_subscriptions
for update
to authenticated
using (
    user_id = (select auth.uid())
    and public.is_household_member(household_id)
)
with check (
    user_id = (select auth.uid())
    and public.is_household_member(household_id)
);

drop policy if exists "Users can delete their own push subscriptions" on public.push_subscriptions;
create policy "Users can delete their own push subscriptions"
on public.push_subscriptions
for delete
to authenticated
using (
    user_id = (select auth.uid())
    and public.is_household_member(household_id)
);
