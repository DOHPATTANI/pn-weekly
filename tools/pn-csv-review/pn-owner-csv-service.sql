-- Service facade. Install together with phase2-confirm, registry-confirm and plan-store,
-- through the exact separately approved deployment, never normal schema sync.
CREATE TABLE pn_csv_review_draft.invite (
 digest text PRIMARY KEY CHECK(digest ~ '^[0-9a-f]{64}$'),
 id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid(),
 expires_at timestamptz NOT NULL,
 revoked boolean NOT NULL DEFAULT false
);
REVOKE ALL ON TABLE pn_csv_review_draft.invite FROM PUBLIC;

CREATE FUNCTION public.pn2_owner_csv_authorize(p_digest text) RETURNS jsonb
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT jsonb_build_object('id',i.id,'expiresMs',floor(extract(epoch FROM i.expires_at)*1000),
  'projectRef','iiuearxdsbilcpsfzhyp','permission','roadnet:import')
 FROM pn_csv_review_draft.invite i WHERE i.digest=p_digest AND NOT i.revoked AND i.expires_at>now()
$$;

CREATE FUNCTION public.pn2_owner_csv_snapshot(p_digest text,p_part text,p_section text DEFAULT NULL) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE w constant uuid:='00000000-0000-0000-0000-000000000001'; out_doc jsonb;
BEGIN
 IF public.pn2_owner_csv_authorize(p_digest) IS NULL THEN RAISE EXCEPTION 'not_authorized'; END IF;
 CASE p_part
 WHEN 'routes' THEN SELECT jsonb_agg(to_jsonb(r)) INTO out_doc FROM public.doh_highway_routes r WHERE r.workspace_id=w;
 WHEN 'sections' THEN SELECT jsonb_agg(to_jsonb(s)) INTO out_doc FROM public.doh_highway_control_sections s WHERE s.workspace_id=w;
 WHEN 'chosen_section' THEN SELECT jsonb_agg(to_jsonb(s)||jsonb_build_object('route_code',r.route_code)) INTO out_doc
  FROM public.doh_highway_control_sections s JOIN public.doh_highway_routes r ON r.id=s.route_id AND r.workspace_id=s.workspace_id
  WHERE s.workspace_id=w AND s.id=p_section AND s.is_active AND r.is_active AND r.network_owner_code='DOH';
 WHEN 'row' THEN SELECT jsonb_agg(to_jsonb(t)) INTO out_doc FROM public.doh_highway_row_segments t WHERE t.workspace_id=w AND t.section_id=p_section;
 WHEN 'pavement' THEN SELECT jsonb_agg(to_jsonb(t)) INTO out_doc FROM public.doh_highway_pavement_segments t WHERE t.workspace_id=w AND t.section_id=p_section;
 ELSE RAISE EXCEPTION 'invalid_part'; END CASE;
 RETURN coalesce(out_doc,'[]'::jsonb);
END $$;

CREATE FUNCTION public.pn2_owner_csv_issue_review(p_digest text,p_review_digest text,p_kind text,p_section text,
 p_file_name text,p_file_hash text,p_payload jsonb) RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a pn_csv_review_draft.invite%ROWTYPE;
BEGIN
 SELECT * INTO a FROM pn_csv_review_draft.invite i WHERE i.digest=p_digest AND NOT i.revoked AND i.expires_at>clock_timestamp() FOR SHARE;
 IF NOT FOUND THEN RAISE EXCEPTION 'not_authorized'; END IF;
 IF p_kind IS NULL OR p_kind NOT IN ('pavement','row') OR p_section IS NULL OR btrim(p_section)=''
 OR jsonb_typeof(p_payload) IS DISTINCT FROM 'array' OR jsonb_array_length(p_payload) NOT BETWEEN 1 AND 500
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(p_payload) x WHERE x#>>'{normalized,section_id}' IS DISTINCT FROM p_section)
 THEN RAISE EXCEPTION 'invalid_plan'; END IF;
 INSERT INTO pn_csv_review_draft.review_plan(digest,actor,kind,section_id,file_name,file_hash,payload,expires_at)
 VALUES(p_review_digest,a.id::text,p_kind,p_section,p_file_name,p_file_hash,p_payload,least(a.expires_at,clock_timestamp()+interval '10 minutes'));
END $$;

CREATE FUNCTION public.pn2_owner_csv_apply_review(p_digest text,p_review_digest text) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE a pn_csv_review_draft.invite%ROWTYPE;
BEGIN
 SELECT * INTO a FROM pn_csv_review_draft.invite i WHERE i.digest=p_digest AND NOT i.revoked AND i.expires_at>clock_timestamp() FOR SHARE;
 IF NOT FOUND THEN RETURN jsonb_build_object('status','review_not_available'); END IF;
 -- Recheck the stored scope under lock, including plans created before this narrowed release.
 IF NOT EXISTS(SELECT 1 FROM pn_csv_review_draft.review_plan p WHERE p.digest=p_review_digest
  AND p.actor=a.id::text AND p.kind IN ('pavement','row') AND p.section_id IS NOT NULL
  AND p.used_at IS NULL AND p.expires_at>clock_timestamp() FOR UPDATE)
 THEN RETURN jsonb_build_object('status','review_not_available'); END IF;
 RETURN pn_csv_review_draft.confirm(p_review_digest,a.id::text);
END $$;
REVOKE ALL ON FUNCTION public.pn2_owner_csv_authorize(text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pn2_owner_csv_snapshot(text,text,text) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pn2_owner_csv_issue_review(text,text,text,text,text,text,jsonb) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION public.pn2_owner_csv_apply_review(text,text) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.pn2_owner_csv_authorize(text) TO service_role;
GRANT EXECUTE ON FUNCTION public.pn2_owner_csv_snapshot(text,text,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.pn2_owner_csv_issue_review(text,text,text,text,text,text,jsonb) TO service_role;
GRANT EXECUTE ON FUNCTION public.pn2_owner_csv_apply_review(text,text) TO service_role;
