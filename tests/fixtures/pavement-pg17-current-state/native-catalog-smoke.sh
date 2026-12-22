#!/usr/bin/env bash
set -euo pipefail
cd -- "$(dirname -- "$0")"
cid="${PN_QA_POSTGRES_CONTAINER:?dedicated PG17 container ID required}"
[[ "$cid" =~ ^[a-f0-9]{64}$ ]]
[[ "$(docker inspect --format '{{index .Config.Labels "org.pn-weekly.fixture"}}' "$cid")" = "pn402394-cloud-review" ]]
pg() { docker exec -i "$cid" psql -X -U postgres -d pn_cloud_402394_fixture -qAt -v ON_ERROR_STOP=1 "$@"; }
[[ "$(printf 'show server_version_num;' | pg)" =~ ^17[0-9]{4}$ ]]
node build-fixture.mjs | docker exec -i -e PGOPTIONS='-c pn.qa_fixture=review-only' "$cid" psql -X -U postgres -d pn_cloud_402394_fixture -qAt -v ON_ERROR_STOP=1
node check.mjs --query | pg | node check.mjs
[[ "$(printf 'select count(*) from public.doh_pavement_row_baseline_versions_v1;' | pg)" = 0 ]]
printf '%s\n' 'PASS native empty-bootstrap/catalog only; not proof of independent-session concurrency.'
