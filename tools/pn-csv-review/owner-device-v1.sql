-- Install separately with the matching PN owner Edge implementation, never through bulk sync.
-- Administrative pairing is INSERT into the private device table after the owner sends the public code.
CREATE SCHEMA pn_owner_device_private;
REVOKE ALL ON SCHEMA pn_owner_device_private FROM PUBLIC, anon, authenticated, service_role;
CREATE TABLE pn_owner_device_private.device (
 key_digest text PRIMARY KEY CHECK (key_digest ~ '^[a-f0-9]{64}$'),
 public_key text NOT NULL CHECK (public_key ~ '^[A-Za-z0-9_-]{87}$'),
 approved_at timestamptz NOT NULL DEFAULT clock_timestamp(),
 revoked_at timestamptz
);
CREATE TABLE pn_owner_device_private.challenge (
 digest text PRIMARY KEY CHECK (digest ~ '^[a-f0-9]{64}$'),
 key_digest text NOT NULL REFERENCES pn_owner_device_private.device(key_digest),
 expires_at timestamptz NOT NULL
);
CREATE INDEX pn_owner_device_challenge_device ON pn_owner_device_private.challenge(key_digest,expires_at);
CREATE TABLE pn_owner_device_private.session (
 digest text PRIMARY KEY REFERENCES pn_csv_review_draft.invite(digest) ON DELETE CASCADE,
 key_digest text NOT NULL REFERENCES pn_owner_device_private.device(key_digest),
 expires_at timestamptz NOT NULL
);
REVOKE ALL ON ALL TABLES IN SCHEMA pn_owner_device_private FROM PUBLIC, anon, authenticated, service_role;
CREATE FUNCTION public.pn2_owner_device_begin(p_key text,p_nonce text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='2s' AS $$
BEGIN
 IF p_key IS NULL OR p_nonce IS NULL OR p_nonce !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
 PERFORM 1 FROM pn_owner_device_private.device WHERE key_digest=p_key AND revoked_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 DELETE FROM pn_owner_device_private.challenge WHERE key_digest=p_key AND expires_at<=clock_timestamp();
 IF (SELECT count(*) FROM pn_owner_device_private.challenge WHERE key_digest=p_key)>=4 THEN RETURN false; END IF;
 INSERT INTO pn_owner_device_private.challenge(digest,key_digest,expires_at) VALUES(p_nonce,p_key,clock_timestamp()+interval '45 seconds');
 RETURN true;
END $$;
CREATE FUNCTION public.pn2_owner_device_challenge_key(p_key text,p_nonce text) RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT d.public_key FROM pn_owner_device_private.device d JOIN pn_owner_device_private.challenge c
  ON c.key_digest=d.key_digest
 WHERE d.key_digest=p_key AND d.revoked_at IS NULL AND c.digest=p_nonce AND c.expires_at>now()
$$;
CREATE FUNCTION public.pn2_owner_device_exchange(p_key text,p_nonce text,p_session text) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='2s' AS $$
DECLARE deadline timestamptz:=clock_timestamp()+interval '10 minutes';
BEGIN
 IF p_session IS NULL OR p_session !~ '^[a-f0-9]{64}$' THEN RETURN false; END IF;
 PERFORM 1 FROM pn_owner_device_private.device WHERE key_digest=p_key AND revoked_at IS NULL FOR UPDATE;
 IF NOT FOUND THEN RETURN false; END IF;
 DELETE FROM pn_owner_device_private.challenge WHERE digest=p_nonce AND key_digest=p_key AND expires_at>clock_timestamp();
 IF NOT FOUND THEN RETURN false; END IF;
 DELETE FROM pn_csv_review_draft.invite i USING pn_owner_device_private.session s
  WHERE i.digest=s.digest AND s.key_digest=p_key AND s.expires_at<=clock_timestamp();
 IF (SELECT count(*) FROM pn_owner_device_private.session WHERE key_digest=p_key)>=8 THEN RETURN false; END IF;
 INSERT INTO pn_csv_review_draft.invite(digest,expires_at) VALUES(p_session,deadline);
 INSERT INTO pn_owner_device_private.session(digest,key_digest,expires_at) VALUES(p_session,p_key,deadline);
 RETURN true;
END $$;

-- Existing ledger RPC and device session check in one database transaction.
CREATE FUNCTION public.pn2_owner_device_registry(p_session text,p_kind text,p_value jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' SET lock_timeout='2s' AS $$
BEGIN
 PERFORM 1 FROM pn_owner_device_private.device d JOIN pn_owner_device_private.session s ON s.key_digest=d.key_digest
 JOIN pn_csv_review_draft.invite i ON i.digest=s.digest
 WHERE s.digest=p_session AND s.expires_at>clock_timestamp() AND i.expires_at>clock_timestamp()
  AND NOT i.revoked AND d.revoked_at IS NULL FOR SHARE OF d,s,i;
 IF NOT FOUND THEN RETURN jsonb_build_object('code','not_authorized'); END IF;
 IF jsonb_typeof(p_value) IS DISTINCT FROM 'object' OR p_value ?| ARRAY['workspace_id','workspaceId','role','__proto__','prototype','constructor'] THEN
  RETURN jsonb_build_object('code','invalid_request');
 END IF;
 CASE p_kind
 WHEN 'route' THEN RETURN public.pn2_highway_upsert_route(p_value);
 WHEN 'section' THEN RETURN public.pn2_highway_upsert_control_section(p_value);
 WHEN 'active' THEN
  IF (SELECT count(*) FROM jsonb_object_keys(p_value))<>3 OR NOT(p_value ?& ARRAY['entity_kind','target_id','next_active'])
   OR p_value->>'entity_kind' NOT IN ('route','section') OR jsonb_typeof(p_value->'target_id') IS DISTINCT FROM 'string'
   OR length(p_value->>'target_id') NOT BETWEEN 1 AND 200 OR jsonb_typeof(p_value->'next_active') IS DISTINCT FROM 'boolean'
  THEN RETURN jsonb_build_object('code','invalid_request'); END IF;
  RETURN public.pn2_highway_toggle_active(p_value->>'entity_kind',p_value->>'target_id',(p_value->>'next_active')::boolean);
 ELSE RETURN jsonb_build_object('code','invalid_request');
 END CASE;
END $$;
-- Explicit test for device revocation includes the short sessions used by the CSV/forms API.
CREATE FUNCTION pn_owner_device_private.revoke(p_key text) RETURNS void
LANGUAGE plpgsql SET search_path='' AS $$
BEGIN
 UPDATE pn_owner_device_private.device SET revoked_at=clock_timestamp() WHERE key_digest=p_key AND revoked_at IS NULL;
 UPDATE pn_csv_review_draft.invite i SET revoked=true FROM pn_owner_device_private.session s
  WHERE i.digest=s.digest AND s.key_digest=p_key;
 DELETE FROM pn_owner_device_private.challenge WHERE key_digest=p_key;
END $$;
REVOKE ALL ON FUNCTION pn_owner_device_private.revoke(text) FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.pn2_owner_device_begin(text,text),public.pn2_owner_device_challenge_key(text,text),public.pn2_owner_device_exchange(text,text,text),public.pn2_owner_device_registry(text,text,jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.pn2_owner_device_begin(text,text),public.pn2_owner_device_challenge_key(text,text),public.pn2_owner_device_exchange(text,text,text),public.pn2_owner_device_registry(text,text,jsonb) TO service_role;

CREATE FUNCTION public.pn2_owner_device_can_use(p_session text) RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT EXISTS (SELECT 1 FROM pn_owner_device_private.device d JOIN pn_owner_device_private.session s ON s.key_digest=d.key_digest
  JOIN pn_csv_review_draft.invite i ON i.digest=s.digest WHERE s.digest=p_session AND s.expires_at>now() AND i.expires_at>now()
  AND NOT i.revoked AND d.revoked_at IS NULL)
$$;
REVOKE ALL ON FUNCTION public.pn2_owner_device_can_use(text) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.pn2_owner_device_can_use(text) TO service_role;
