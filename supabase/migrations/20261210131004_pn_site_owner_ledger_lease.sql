-- PN Weekly owner ledger lease. A trusted Edge worker may lease the existing private intake
-- for one verified Auth session. Never pass the internal bearer to the browser.
BEGIN;
CREATE TABLE IF NOT EXISTS pn_site_owner_private.ledger_session (
 session_id uuid PRIMARY KEY REFERENCES auth.sessions(id) ON DELETE CASCADE,
 owner_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
 invite_digest text NOT NULL UNIQUE REFERENCES pn_csv_review_draft.invite(digest) ON DELETE CASCADE
);
ALTER TABLE pn_site_owner_private.ledger_session ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON pn_site_owner_private.ledger_session FROM PUBLIC,anon,authenticated;
CREATE OR REPLACE FUNCTION public.pn2_site_owner_ledger_lease(p_owner uuid,p_session uuid,p_digest text)
RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER
SET search_path TO ''
AS $fn$
DECLARE cutoff timestamptz; seen text;
BEGIN
 IF p_digest IS NULL OR p_digest !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
 SELECT LEAST(clock_timestamp()+interval '5 minutes',COALESCE(auth_session.not_after,'infinity'::timestamptz))
 INTO cutoff
 FROM pn_site_owner_private.owner_account AS binding
 JOIN auth.users AS account ON account.id=binding.user_id
 JOIN auth.sessions AS auth_session ON auth_session.user_id=account.id
 WHERE binding.singleton AND binding.revoked_at IS NULL AND binding.user_id=p_owner
   AND auth_session.id=p_session
   AND (auth_session.not_after IS NULL OR auth_session.not_after>clock_timestamp())
   AND account.email_confirmed_at IS NOT NULL AND account.deleted_at IS NULL
   AND NOT COALESCE(account.is_anonymous,false)
   AND (account.banned_until IS NULL OR account.banned_until<=clock_timestamp())
 FOR SHARE OF binding,account
 FOR UPDATE OF auth_session;
 IF cutoff IS NULL OR cutoff<=clock_timestamp() THEN RETURN false; END IF;
 SELECT m.invite_digest INTO seen FROM pn_site_owner_private.ledger_session AS m
 WHERE m.session_id=p_session AND m.owner_id=p_owner FOR UPDATE;
 IF seen IS NULL THEN
  -- Never adopt an already-issued invite from a different access mechanism.
  INSERT INTO pn_csv_review_draft.invite(digest,expires_at)
   VALUES(p_digest,cutoff) ON CONFLICT(digest) DO NOTHING;
  IF NOT FOUND THEN RETURN false; END IF;
  INSERT INTO pn_site_owner_private.ledger_session(session_id,owner_id,invite_digest)
   VALUES(p_session,p_owner,p_digest);
 ELSE
  IF seen IS DISTINCT FROM p_digest THEN RETURN false; END IF;
  UPDATE pn_csv_review_draft.invite SET expires_at=cutoff WHERE digest=seen AND NOT revoked;
  IF NOT FOUND THEN RETURN false; END IF;
 END IF;
 RETURN true;
END;
$fn$;
REVOKE ALL ON FUNCTION public.pn2_site_owner_ledger_lease(uuid,uuid,text) FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION public.pn2_site_owner_ledger_lease(uuid,uuid,text) TO service_role;
notify pgrst, 'reload schema';
COMMIT;
