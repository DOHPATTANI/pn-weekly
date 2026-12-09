import assert from "node:assert/strict";
import {readFile} from "node:fs/promises";
import test from "node:test";
import {PGlite} from "@electric-sql/pglite";

const source = async (relative) => readFile(new URL(relative, import.meta.url), "utf8");
const baseline = [
  "../../supabase/migrations/20261208112158_highway_registry.sql",
  "../../supabase/migrations/20261208130338_highway_phase2.sql"
];
const sentinel = "PRIVATE_SENTINEL_DO_NOT_DISPLAY";

test("shared read summaries retain canonical rows but no raw data, full audit, private references or staged writers", async () => {
  const db = new PGlite();
  try {
    await db.exec("create role anon; create role authenticated;");
    for (const migration of baseline) await db.exec(await source(migration));
    await db.exec(`
      insert into public.doh_highway_routes(id,route_code,official_name) values ('route','0042','Fixture');
      insert into public.doh_highway_control_sections(id,route_id,section_code,section_name,km_start_m,km_end_m)
        values ('section','route','0201','Fixture section',100,200);
      insert into public.doh_highway_import_batches(id,kind,file_name,file_sha256,row_count)
        values ('batch','row_csv','${sentinel}.csv',repeat('a',64),1);
      insert into public.doh_highway_import_rows(batch_id,row_no,raw,normalized,errors,warnings)
        values ('batch',1,'{"officer":"${sentinel}"}',
          '{"km_start_m":100,"km_end_m":150,"side":"both","legal_reference":"${sentinel}","unapproved":"${sentinel}"}',
          '["${sentinel}"]','["${sentinel}"]');
      insert into public.doh_highway_row_segments(id,section_id,km_start_m,km_end_m,legal_reference,
        row_width_left_m,row_width_right_m,source_batch_id)
        values('row','section',100,150,'${sentinel}',8,9,'batch');
      insert into public.doh_highway_audit_log(entity_kind,entity_id,action,before_doc,after_doc)
        values('section','section','update','{"old_note":"${sentinel}"}','{"new_note":"${sentinel}"}');
    `);
    const candidate = await source("./read-only.candidate.sql");
    await db.exec(candidate);
    const query = async (sql) => (await db.query(sql)).rows[0].doc;
    for (const role of ["anon", "authenticated"]) {
      await db.exec(`set role ${role};`);
      const registry = await query("select public.pn2_highway_list_registry() as doc");
      const batches = await query("select public.pn2_highway_list_import_batch() as doc");
      const detail = await query("select public.pn2_highway_list_import_batch('batch') as doc");
      const segments = await query("select public.pn2_highway_list_segments('section','row') as doc");
      assert.equal(registry.routes[0].route_code, "0042");
      assert.equal(registry.sections[0].section_code, "0201");
      assert.equal(registry.audit[0].action, "update");
      assert.ok(!Object.hasOwn(registry.audit[0], "before_doc"));
      assert.ok(!Object.hasOwn(registry.audit[0], "after_doc"));
      assert.equal(batches.batches[0].row_count,1);
      assert.deepEqual(detail.rows[0].normalized,{km_start_m:100,km_end_m:150,side:"both"});
      assert.equal(detail.rows[0].errors.length,1);
      assert.equal(detail.rows[0].warnings.length,1);
      assert.equal(segments.segments[0].row_width_left_m,8);
      assert.ok(!Object.hasOwn(segments.segments[0], "legal_reference"));
      assert.ok(!Object.hasOwn(segments.segments[0], "source_batch_id"));
      const shared = JSON.stringify([registry,batches,detail,segments]);
      assert.ok(!shared.includes(sentinel));
      assert.ok(!shared.includes("file_sha256"));
      assert.ok(!shared.includes('"raw"'));
      assert.equal(await query("select has_schema_privilege(current_user,'pn_roadnet_private','USAGE') as doc"),false);
      assert.equal(await query(`select bool_or(has_function_privilege(current_user,p.oid,'EXECUTE')) as doc
        from pg_proc p join pg_namespace n on n.oid=p.pronamespace where n.nspname='pn_roadnet_private'`),false);
      assert.equal(await query(`select bool_or(has_any_column_privilege(current_user,'public.'||tbl,'SELECT')) as doc
        from unnest(array['doh_highway_import_batches','doh_highway_import_rows','doh_highway_audit_log','doh_highway_row_segments']) tbl`),false);
      assert.equal(await query(`select bool_or(has_function_privilege(current_user,'public.'||fn,'EXECUTE')) as doc
        from unnest(array['pn2_highway_stage_import(jsonb)','pn2_highway_commit_import(text)','pn2_highway_discard_import(text)']) fn`),false);
      await db.exec("reset role;");
    }
    assert.equal(await query("select raw->>'officer' as doc from public.doh_highway_import_rows"),sentinel);
    assert.equal(await query("select before_doc->>'old_note' as doc from public.doh_highway_audit_log"),sentinel);
    assert.equal(await query("select legal_reference as doc from public.doh_highway_row_segments"),sentinel);
  } finally {
    await db.close();
  }
});

test("an inherited column-level grant aborts without partial changes", async () => {
  const db=new PGlite();
  try {
    await db.exec("create role anon; create role authenticated;");
    for (const migration of baseline) await db.exec(await source(migration));
    await db.exec("create role roadnet_fixture_shadow; grant roadnet_fixture_shadow to anon; grant select(raw) on public.doh_highway_import_rows to roadnet_fixture_shadow");
    await assert.rejects(db.exec(await source("./read-only.candidate.sql")), /unexpected Roadnet direct SELECT/);
    await db.exec("rollback;");
    const result=await db.query(`select to_regnamespace('pn_roadnet_private') is null as no_private_schema,
      has_function_privilege('anon','public.pn2_highway_stage_import(jsonb)','EXECUTE') as restored_writer`);
    assert.deepEqual(result.rows[0],{no_private_schema:true,restored_writer:true});
  } finally {
    await db.close();
  }
});
