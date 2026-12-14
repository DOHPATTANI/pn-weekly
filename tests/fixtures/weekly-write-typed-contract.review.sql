-- Disposable typed contract; never install as an application RPC.
create function scope_write_typed(p_report text,p_rev bigint,p_intent text,p_patch jsonb,p_review jsonb default null)
returns bigint language plpgsql as $$
declare cur bigint; target text; old scope_write_entries%rowtype; delta jsonb; previous_fingerprint text; expected_review jsonb;
begin
  select rev into strict cur from scope_write_revision where id=1 for update;
  if p_rev is distinct from cur then raise exception 'stale_revision'; end if;
  if jsonb_typeof(p_patch) is distinct from 'object' or p_patch='{}' then raise exception 'invalid_write_shape'; end if;
  if p_intent in ('ordinary_single','ordinary_bulk') then
    if p_review is not null or (p_intent='ordinary_single' and (select count(*) from jsonb_object_keys(p_patch))<>1)
      then raise exception 'invalid_write_shape'; end if;
    return scope_write_review(p_report,p_rev,'ordinary',p_patch);
  end if;
  if (select count(*) from jsonb_object_keys(p_patch))<>1 then raise exception 'invalid_write_shape'; end if;
  select key,value into target,delta from jsonb_each(p_patch);
  select * into old from scope_write_entries where report_id=p_report and contract_id=target for update;
  if not found or old.locked then raise exception 'entry_not_editable'; end if;
  if jsonb_typeof(delta) is distinct from 'object' then raise exception 'invalid_write_shape'; end if;
  if p_intent='mark_paid' then
    if p_review is not null or (select count(*) from jsonb_object_keys(delta))<>1
       or coalesce(old.data->>'payment','')<>'รอเบิกจ่าย' or nullif(old.data->>'paymentDate','') is not null
       or (old.data->>'actual')::numeric is distinct from 100::numeric
       or nullif(old.data->>'deliveryDate','') is null or nullif(old.data->>'acceptanceDate','') is null
       or (old.data->>'deliveryDate')::date > (old.data->>'acceptanceDate')::date
       or nullif(delta->>'paymentDate','') is null or (delta->>'paymentDate')::date < (old.data->>'acceptanceDate')::date
      then raise exception 'lifecycle_invalid'; end if;
    update scope_write_entries set data=old.data || delta || jsonb_build_object('payment','เบิกจ่ายแล้ว')
      where report_id=p_report and contract_id=target;
    update scope_write_revision set rev=rev+1 where id=1 returning rev into cur;
    return cur;
  end if;
  if p_intent is distinct from 'paid_note_correction' then raise exception 'invalid_write_shape'; end if;
  if (select count(*) from jsonb_object_keys(delta))<>1 or jsonb_typeof(delta->'note') is distinct from 'string'
    then raise exception 'invalid_write_shape'; end if;
  if old.data || delta = old.data then raise exception 'empty_correction'; end if;
  previous_fingerprint := encode(sha256(convert_to(old.data::text,'UTF8')),'hex');
  expected_review:=jsonb_build_object('reportId',p_report,'contractId',target,'revision',p_rev,
    'previousFingerprint',previous_fingerprint,'diff',delta,'confirmed',true);
  if p_review is distinct from expected_review then raise exception 'review_mismatch'; end if;
  return scope_write_review(p_report,p_rev,'manual',p_patch,true);
end $$;
