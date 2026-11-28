-- ==========================================
-- AUTO-EMPTY RECENTLY REMOVED MEMORIES AFTER 5 DAYS
-- Safely purges ONLY memories soft-deleted more than 5 days ago
-- for the authenticated household member.
-- Paste into Supabase -> SQL Editor and click Run.
-- ==========================================

create or replace function public.purge_expired_memories(target_household_id uuid)
returns table (
    id uuid,
    storage_path text,
    thumbnail_path text
)
language plpgsql
security definer
set search_path = public
as $$
begin
    if not public.is_household_member(target_household_id) then
        raise exception 'Access denied: not a member of this household.';
    end if;

    return query
    delete from public.memories m
    where m.household_id = target_household_id
      and m.deleted_at is not null
      and m.deleted_at <= now() - interval '5 days'
    returning m.id, m.storage_path, m.thumbnail_path;
end;
$$;

grant execute on function public.purge_expired_memories(uuid) to authenticated;
