-- ==========================================
-- INITIAL HOUSEHOLD SETUP
-- 1. Sign in once with your Google account and your wife's Google account.
-- 2. Copy both User UUIDs from Supabase -> Authentication -> Users
--    (or from the friendly setup screen shown after signing in).
-- 3. Replace the two placeholders below and run in the Supabase SQL Editor.
-- ==========================================

do $$
declare
    new_household_id uuid;
begin

    insert into public.households (name)
    values ('Our Family')
    returning id into new_household_id;

    insert into public.household_members
        (household_id, user_id, role)
    values
        (
            new_household_id,
            'REPLACE_WITH_MY_GOOGLE_USER_UUID',
            'owner'
        ),
        (
            new_household_id,
            'REPLACE_WITH_WIFES_GOOGLE_USER_UUID',
            'member'
        );

end $$;
