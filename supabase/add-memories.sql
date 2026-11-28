-- ==========================================
-- FAMILY HUB MEMORIES GALLERY SETUP
-- Original-quality private media storage & soft-delete safety gate
-- Paste directly into the Supabase SQL Editor and click Run
-- ==========================================

-- 1. Ensure zero-recursion household membership helpers exist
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

create or replace function public.is_household_folder(object_name text)
returns boolean
language plpgsql
security definer
stable
set search_path = public, storage
as $$
declare
    first_segment text;
    folder_id uuid;
begin
    first_segment := split_part(object_name, '/', 1);
    if first_segment is null or first_segment !~ '^[0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12}$' then
        return false;
    end if;
    folder_id := first_segment::uuid;
    return public.is_household_member(folder_id);
exception when others then
    return false;
end;
$$;

-- 2. Private storage bucket: family-memories
-- No restrictive MIME filter so iPhone HEIC/HEIF/MOV/MP4 upload untouched.
-- File size limit inherits your Supabase project's configured Storage limit.
insert into storage.buckets (
    id,
    name,
    public
)
values (
    'family-memories',
    'family-memories',
    false
)
on conflict (id)
do update set public = false;

-- 3. Memories metadata table (actual media stays in private Storage)
create table if not exists public.memories (
    id uuid primary key default gen_random_uuid(),

    household_id uuid not null
        references public.households(id)
        on delete cascade,

    storage_path text not null unique,

    thumbnail_path text,

    original_filename text not null,

    caption text,

    memory_date date not null default current_date,

    album text,

    media_type text not null
        check (media_type in ('image', 'video')),

    mime_type text not null,

    file_size bigint not null
        check (file_size > 0),

    width integer,

    height integer,

    duration_seconds numeric,

    uploaded_by uuid
        references auth.users(id)
        on delete set null,

    uploaded_at timestamptz not null default now(),

    updated_at timestamptz not null default now(),

    deleted_at timestamptz,

    unique (household_id, id)
);

-- Indexes for fast chronological gallery & album filtering at scale
create index if not exists idx_memories_household_date
on public.memories (
    household_id,
    memory_date desc
);

create index if not exists idx_memories_album
on public.memories (
    household_id,
    album
);

create index if not exists idx_memories_uploader
on public.memories (
    uploaded_by
);

create index if not exists idx_memories_active
on public.memories (
    household_id,
    memory_date desc
)
where deleted_at is null;

-- 4. Updated_at & strict immutability triggers
create or replace function public.set_memory_updated_at()
returns trigger
language plpgsql
as $$
begin
    new.updated_at = now();
    return new;
end;
$$;

create or replace function public.prevent_memory_immutable_changes()
returns trigger
language plpgsql
as $$
begin
    if new.household_id is distinct from old.household_id then
        raise exception 'Changing household_id on existing memories is not allowed.';
    end if;
    if new.storage_path is distinct from old.storage_path then
        raise exception 'Changing storage_path on existing memories is not allowed.';
    end if;
    if new.uploaded_by is distinct from old.uploaded_by then
        raise exception 'Changing uploaded_by on existing memories is not allowed.';
    end if;
    return new;
end;
$$;

drop trigger if exists memories_updated_at on public.memories;
create trigger memories_updated_at
before update on public.memories
for each row
execute function public.set_memory_updated_at();

drop trigger if exists memories_prevent_immutable_changes on public.memories;
create trigger memories_prevent_immutable_changes
before update on public.memories
for each row
execute function public.prevent_memory_immutable_changes();

-- 5. Row Level Security & role grants on public.memories (SOFT DELETE ONLY)
-- Deliberately NO DELETE grant and NO DELETE policy so normal app usage
-- can never permanently erase family memories.
revoke all on public.memories from anon, authenticated;
grant select, insert, update on public.memories to authenticated;

alter table public.memories
enable row level security;

drop policy if exists "Household members can view memories" on public.memories;
create policy "Household members can view memories"
on public.memories
for select
to authenticated
using (public.is_household_member(household_id));

drop policy if exists "Household members can upload memories" on public.memories;
create policy "Household members can upload memories"
on public.memories
for insert
to authenticated
with check (
    public.is_household_member(household_id)
    and uploaded_by = (select auth.uid())
);

drop policy if exists "Household members can update memories" on public.memories;
create policy "Household members can update memories"
on public.memories
for update
to authenticated
using (public.is_household_member(household_id))
with check (public.is_household_member(household_id));

-- 6. Storage RLS policies for private bucket: family-memories
-- Path format: HOUSEHOLD_UUID/MEMORY_UUID/FILENAME
-- Deliberately NO authenticated DELETE policy on family-memories so
-- original files remain protected even after soft deletion.
drop policy if exists "Household members can view family memories" on storage.objects;
create policy "Household members can view family memories"
on storage.objects
for select
to authenticated
using (
    bucket_id = 'family-memories'
    and public.is_household_folder(name)
);

drop policy if exists "Household members can upload family memories" on storage.objects;
create policy "Household members can upload family memories"
on storage.objects
for insert
to authenticated
with check (
    bucket_id = 'family-memories'
    and public.is_household_folder(name)
);

drop policy if exists "Household members can update family memories" on storage.objects;
create policy "Household members can update family memories"
on storage.objects
for update
to authenticated
using (
    bucket_id = 'family-memories'
    and public.is_household_folder(name)
)
with check (
    bucket_id = 'family-memories'
    and public.is_household_folder(name)
);

-- 7. Realtime configuration for shared gallery sync
alter table public.memories replica identity full;

do $$
begin
    if not exists (
        select 1
        from pg_publication_tables
        where pubname = 'supabase_realtime'
        and schemaname = 'public'
        and tablename = 'memories'
    ) then
        alter publication supabase_realtime
        add table public.memories;
    end if;
end $$;
