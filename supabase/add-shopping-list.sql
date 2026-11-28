-- ==========================================
-- SHARED FAMILY SHOPPING LIST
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

create table if not exists public.shopping_items (
    id uuid primary key default gen_random_uuid(),

    household_id uuid not null
        references public.households(id)
        on delete cascade,

    name text not null,

    is_collected boolean not null default false,

    collected_at timestamptz,

    added_by uuid references auth.users(id)
        on delete set null,

    created_at timestamptz not null default now(),

    updated_at timestamptz not null default now()
);

create index if not exists idx_shopping_items_household
on public.shopping_items (household_id, is_collected, created_at desc);

drop trigger if exists shopping_items_updated_at on public.shopping_items;
create trigger shopping_items_updated_at
before update on public.shopping_items
for each row
execute function public.set_updated_at();

drop trigger if exists shopping_items_prevent_household_change on public.shopping_items;
create trigger shopping_items_prevent_household_change
before update on public.shopping_items
for each row
execute function public.prevent_household_id_change();

grant select, insert, update, delete on public.shopping_items to authenticated;

alter table public.shopping_items
enable row level security;

drop policy if exists "Members can view shopping items" on public.shopping_items;
create policy "Members can view shopping items"
on public.shopping_items
for select
to authenticated
using (public.is_household_member(household_id));

drop policy if exists "Members can add shopping items" on public.shopping_items;
create policy "Members can add shopping items"
on public.shopping_items
for insert
to authenticated
with check (
    public.is_household_member(household_id)
    and added_by = (select auth.uid())
);

drop policy if exists "Members can update shopping items" on public.shopping_items;
create policy "Members can update shopping items"
on public.shopping_items
for update
to authenticated
using (public.is_household_member(household_id))
with check (public.is_household_member(household_id));

drop policy if exists "Members can delete shopping items" on public.shopping_items;
create policy "Members can delete shopping items"
on public.shopping_items
for delete
to authenticated
using (public.is_household_member(household_id));

alter table public.shopping_items replica identity full;

do $$
begin
    if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'shopping_items'
    ) then
        alter publication supabase_realtime
        add table public.shopping_items;
    end if;
end $$;
