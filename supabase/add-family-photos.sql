-- ==========================================
-- FAMILY HERO BANNER PHOTOS (PRIVATE STORAGE)
-- Run this once in the Supabase SQL Editor
-- ==========================================

-- 0. Ensure household membership helper exists (self-contained)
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

-- 1. Create a PRIVATE storage bucket for household photos
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
    'household-photos',
    'household-photos',
    false,
    10485760, -- 10 MB max per file
    array['image/jpeg', 'image/png', 'image/webp', 'image/heic', 'image/heif']
)
on conflict (id) do nothing;

-- 2. Metadata table for shared household photos
create table if not exists public.household_photos (
    id uuid primary key default gen_random_uuid(),

    household_id uuid not null
        references public.households(id)
        on delete cascade,

    storage_path text not null unique,

    caption text,

    created_by uuid references auth.users(id)
        on delete set null,

    created_at timestamptz not null default now()
);

create index if not exists idx_household_photos_household
on public.household_photos(household_id, created_at desc);

-- Prevent household_id reassignment on updates
drop trigger if exists household_photos_prevent_household_change on public.household_photos;
create trigger household_photos_prevent_household_change
before update on public.household_photos
for each row
execute function public.prevent_household_id_change();

-- 3. Row Level Security & role grants for household_photos
grant select, insert, update, delete on public.household_photos to authenticated;

alter table public.household_photos
enable row level security;

drop policy if exists "Members can view shared photos" on public.household_photos;
create policy "Members can view shared photos"
on public.household_photos
for select
to authenticated
using (public.is_household_member(household_id));

drop policy if exists "Members can upload shared photos" on public.household_photos;
create policy "Members can upload shared photos"
on public.household_photos
for insert
to authenticated
with check (
    public.is_household_member(household_id)
    and created_by = (select auth.uid())
);

drop policy if exists "Members can update shared photos" on public.household_photos;
create policy "Members can update shared photos"
on public.household_photos
for update
to authenticated
using (public.is_household_member(household_id))
with check (public.is_household_member(household_id));

drop policy if exists "Members can delete shared photos" on public.household_photos;
create policy "Members can delete shared photos"
on public.household_photos
for delete
to authenticated
using (public.is_household_member(household_id));

-- 4. Private Storage RLS policies (folder name = household_id)
create or replace function public.is_household_folder(object_name text)
returns boolean
language plpgsql
security definer
stable
set search_path = public, storage
as $$
declare
    folder_id uuid;
begin
    folder_id := ((storage.foldername(object_name))[1])::uuid;
    return public.is_household_member(folder_id);
exception when others then
    return false;
end;
$$;

drop policy if exists "Household members can view private photos" on storage.objects;
create policy "Household members can view private photos"
on storage.objects
for select
to authenticated
using (
    bucket_id = 'household-photos'
    and public.is_household_folder(name)
);

drop policy if exists "Household members can upload private photos" on storage.objects;
create policy "Household members can upload private photos"
on storage.objects
for insert
to authenticated
with check (
    bucket_id = 'household-photos'
    and public.is_household_folder(name)
);

drop policy if exists "Household members can delete private photos" on storage.objects;
create policy "Household members can delete private photos"
on storage.objects
for delete
to authenticated
using (
    bucket_id = 'household-photos'
    and public.is_household_folder(name)
);

-- 5. Enable Realtime for household_photos
alter table public.household_photos replica identity full;

do $$
begin
    if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'household_photos'
    ) then
        alter publication supabase_realtime
        add table public.household_photos;
    end if;
end $$;
