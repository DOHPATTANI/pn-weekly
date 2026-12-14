-- Disposable only: models the interlock, not a replacement for production save RPCs.
create table scope_write_revision (id int primary key check (id=1), rev bigint not null);
create table scope_write_entries (
  report_id text not null, contract_id text not null, locked boolean not null default false,
  data jsonb not null, primary key(report_id,contract_id)
);
create function scope_write_review(p_report text, p_rev bigint, p_mode text, p_patch jsonb, p_confirm boolean default false)
returns bigint language plpgsql as $$
declare cur bigint; item record; old scope_write_entries%rowtype; next jsonb; paid boolean; changed boolean := false;
begin
  select rev into strict cur from scope_write_revision where id=1 for update;
  if p_rev is distinct from cur then raise exception 'stale_revision'; end if;
  if p_mode is null or p_mode not in ('ordinary','manual') or jsonb_typeof(p_patch) is distinct from 'object' then
    raise exception 'invalid_write_shape';
  end if;
  for item in select key,value from jsonb_each(p_patch) order by key loop
    select report_id,contract_id,locked,data into old from scope_write_entries where report_id=p_report and contract_id=item.key for update;
    if not found or old.locked then raise exception 'entry_not_editable'; end if;
    if jsonb_typeof(item.value) is distinct from 'object' then raise exception 'invalid_write_shape'; end if;
    if exists(select from jsonb_object_keys(item.value) k where k not in ('plan','weekly','actual','note','confirmed','payment','paymentDate'))
      then raise exception 'invalid_write_shape'; end if;
    next := old.data || item.value;
    if next = old.data then continue; end if;
    paid := coalesce(old.data->>'payment'='เบิกจ่ายแล้ว',false) or nullif(old.data->>'paymentDate','') is not null;
    if p_mode='ordinary' then
      if paid then raise exception 'paid_entry_requires_manual_correction'; end if;
      if next->'payment' is distinct from old.data->'payment' or next->'paymentDate' is distinct from old.data->'paymentDate'
        then raise exception 'payment_lifecycle_uses_existing_path'; end if;
    elsif not paid or p_confirm is distinct from true or (select count(*) from jsonb_object_keys(p_patch))<>1 then
      raise exception 'manual_correction_requires_one_confirmed_paid_entry';
    end if;
    update scope_write_entries set data=next where report_id=p_report and contract_id=item.key;
    changed:=true;
  end loop;
  if changed then update scope_write_revision set rev=rev+1 where id=1 returning rev into cur; end if;
  return cur;
end $$;
