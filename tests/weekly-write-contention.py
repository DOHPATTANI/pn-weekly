"""QA only: exercise the disposable local CI service; never load a DATABASE_URL."""
import json
import os
from pathlib import Path
import subprocess
import time

PORT = int(os.environ["WEEKLY_QA_PORT"])
if not 1 <= PORT <= 65535:
    raise SystemExit("Invalid local QA port")
# Explicit connection and no inherited PG* parameters, ~/.psqlrc, or credentials.
ENV = {k: v for k, v in os.environ.items() if not k.upper().startswith("PG")}
ENV.update(PGPASSWORD="disposable-weekly-qa", PGCONNECT_TIMEOUT="4",
           PGCLIENTENCODING="UTF8", PGOPTIONS="-c statement_timeout=15000")
PSQL = ["psql", "-X", "-qAtw", "-h", "127.0.0.1", "-p", str(PORT),
        "-U", "weekly_qa", "-d", "weekly_qa", "-v", "ON_ERROR_STOP=1"]


def invoke(sql, name="qa_observer", error=None):
    r = subprocess.run(PSQL + ["-c", sql], env=dict(ENV, PGAPPNAME=name),
                       text=True, encoding="utf-8", capture_output=True, timeout=20)
    if error:
        assert r.returncode and error in r.stderr, r
    else:
        assert not r.returncode, r.stderr
    return r.stdout.strip()


def poll(sql):
    deadline = time.monotonic() + 6
    while time.monotonic() < deadline:
        if invoke(sql) == "t":
            return
        time.sleep(0.08)
    raise AssertionError("Expected transaction lock state was not observed")


def race(holder_sql, waiter_sql, error=None):
    assert invoke("select count(*) from pg_stat_activity where application_name in ('qa_holder','qa_waiter')") == "0"
    with subprocess.Popen(PSQL, env=dict(ENV, PGAPPNAME="qa_holder"), stdin=subprocess.PIPE,
                          stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                          text=True, encoding="utf-8") as holder:
        try:
            holder.stdin.write(f"begin;\n{holder_sql};\n")
            holder.stdin.flush()
            poll("select exists (select from pg_stat_activity where application_name='qa_holder' and state='idle in transaction')")
            with subprocess.Popen(PSQL + ["-c", waiter_sql], env=dict(ENV, PGAPPNAME="qa_waiter"),
                                  stdout=subprocess.PIPE, stderr=subprocess.PIPE,
                                  text=True, encoding="utf-8") as waiter:
                try:
                    poll("""select exists (
                      select from pg_stat_activity w join pg_stat_activity h
                        on h.pid=any(pg_blocking_pids(w.pid))
                      where w.application_name='qa_waiter' and h.application_name='qa_holder'
                      and w.wait_event_type='Lock')""")
                    out, err = holder.communicate("commit;\n", timeout=6)
                    assert not holder.returncode, (out, err)
                    out, err = waiter.communicate(timeout=6)
                    if error:
                        assert waiter.returncode and error in err, (out, err)
                    else:
                        assert not waiter.returncode, (out, err)
                finally:
                    if waiter.poll() is None:
                        waiter.kill()
        finally:
            if holder.poll() is None:
                holder.kill()


def state():
    return json.loads(invoke("""select jsonb_build_object('rev',(select rev from scope_write_revision),
      'entries',(select jsonb_object_agg(contract_id,data) from scope_write_entries))"""))


def save(rev, mode, entries, confirmed=False):
    payload = json.dumps(entries).replace("'", "''")
    return f"select scope_write_review('r',{rev},'{mode}','{payload}'::jsonb,{str(confirmed).lower()})"


def seed():
    invoke("""truncate scope_write_revision,scope_write_entries;
      insert into scope_write_revision values (1,7);
      insert into scope_write_entries(report_id,contract_id,data)
      select 'r',contract_id,jsonb_build_object('payment','รอเบิกจ่าย','paymentDate','','note','original')
      from unnest(array['a_active','z_target','untouched']) as ids(contract_id)""")


def pay(rev):
    return f"""do $qa$ begin
      perform rev from scope_write_revision where id=1 and rev={rev} for update;
      if not found then raise exception 'payment_stale'; end if;
      update scope_write_entries set data=data || jsonb_build_object('payment','เบิกจ่ายแล้ว','paymentDate','2026-12-14')
        where report_id='r' and contract_id='z_target';
      update scope_write_revision set rev=rev+1 where id=1;
    end $qa$"""


def main():
    version = int(invoke("show server_version_num"))
    assert 170000 <= version < 180000, version
    invoke((Path(__file__).parent / "fixtures/weekly-write-interlock.review.sql").read_text(encoding="utf-8"))
    mixed = {"a_active":{"note":"must roll back"}, "z_target":{"note":"must not change"}}
    for expected, error in [(7,"stale_revision"), (8,"paid_entry_requires_manual")]:
        seed()
        before = state()
        race(pay(7), save(expected, "ordinary", mixed), error)
        before["rev"] = 8
        before["entries"]["z_target"].update(payment="เบิกจ่ายแล้ว", paymentDate="2026-12-14")
        assert state() == before

    seed()
    # Reverse lock order: weekly write wins; stale payment can't silently proceed.
    race(save(7,"ordinary",{"z_target":{"note":"saved before paid"}}), pay(7), "payment_stale")
    after = state()
    assert after["rev"] == 8 and after["entries"]["z_target"]["paymentDate"] == ""
    assert after["entries"]["z_target"]["note"] == "saved before paid"

    invoke(pay(8))
    paid = state()
    patch = {"z_target":{"note":"deliberate correction"}}
    invoke(save(9,"manual",patch),"qa_review",error="manual_correction_requires")
    assert state() == paid
    # Independent writer changes the revision after review; old confirmation cannot be replayed.
    invoke(save(9,"ordinary",{"a_active":{"note":"separate write"}}),"qa_other_writer")
    fresh = state()
    invoke(save(9,"manual",patch,True),"qa_reviewer",error="stale_revision")
    invoke(save(10,"manual",patch),"qa_reviewer",error="manual_correction_requires")
    assert state() == fresh
    invoke(save(10,"manual",patch,True),"qa_reviewer")
    fresh["rev"] = 11
    fresh["entries"]["z_target"]["note"] = "deliberate correction"
    assert state() == fresh
    assert invoke(save(11,"manual",patch,True),"qa_reviewer") == "11" and state() == fresh
    print(f"PostgreSQL {version}: lock ordering, stale/fresh veto, atomic rollback and reconfirmation passed")


if __name__ == "__main__":
    main()
