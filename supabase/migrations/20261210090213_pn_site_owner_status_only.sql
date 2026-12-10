-- Staged only: explicit installation and owner enrollment, not bulk migrations.
-- This probe does not grant any write to the original tables or RPCs.
BEGIN;
CREATE SCHEMA IF NOT EXISTS pn_site_owner_private;
REVOKE ALL ON SCHEMA pn_site_owner_private FROM PUBLIC, anon, authenticated;
CREATE TABLE IF NOT EXISTS pn_site_owner_private.owner_account (
  singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),
  user_id uuid NOT NULL UNIQUE REFERENCES auth.users(id) ON DELETE CASCADE,
  enrolled_at timestamptz NOT NULL DEFAULT now(),
  revoked_at timestamptz
);
ALTER TABLE pn_site_owner_private.owner_account ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pn_site_owner_private.owner_account FROM PUBLIC, anon, authenticated;
CREATE OR REPLACE FUNCTION public.pn2_site_owner_access()
RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO ''
AS $fn$
  SELECT EXISTS (
    SELECT 1
    FROM pn_site_owner_private.owner_account AS enrolled
    JOIN auth.users AS account ON account.id = enrolled.user_id
    WHERE enrolled.singleton
      AND enrolled.revoked_at IS NULL
      AND enrolled.user_id = auth.uid()
      AND account.email_confirmed_at IS NOT NULL
      AND account.deleted_at IS NULL
      AND COALESCE(account.is_anonymous, false) = false
      AND (account.banned_until IS NULL OR account.banned_until <= now())
  );
$fn$;
REVOKE ALL ON FUNCTION public.pn2_site_owner_access() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pn2_site_owner_access() TO authenticated;
notify pgrst, 'reload schema';
commit;
