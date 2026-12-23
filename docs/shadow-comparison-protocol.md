# Shadow test selection: measurement and activation gate

Shadow reads synthetic browser fixtures and produces recommendations. Required PR/release tests remain unchanged. No rollout or set of skipped required checks is authorized by a Shadow result.

## 1. Establish the baseline

- PR and the default manual mode run the two bounded shard startup jobs only. The first full run requires an explicit `mode=full` on the audited branch after both shard startup jobs pass. Use `mode=diagnostic` only to reproduce the loopback versus internal network contrast.

- Use the same pinned Chromium image and a separate `docker network create --internal` network per shard. Verify Docker reports that network internal before running the normal and instrumented archive canary. A failing startup gate stops that shard before the full suite.
- The first complete workflow on an exact SHA records spec/test/project outcome, coverage hit, and running time, with both shard statuses and comparison metadata. Canary events stay in job logs; their rows must not appear in the baseline. Archive lockfile hash, image digest, commit, scope-policy revision, sandbox mode and declared browser projects.
- The cancelled run 50821147844 is diagnostic evidence, not a baseline. A positive canary verifies one route, not the entire suite. If baseline is partial, has unreadable results, or references stale configuration, do not use it to justify skipping.

## 2. Pair full and predicted for 10–20 representative PRs

1. Pin exact base and tested synthetic merge SHA; retain the GitHub run link plus relevant file/owner categories. Keep historical failure cases and a current holdout (for example #397) separate from calibration.
2. Predict the candidate selection using a successful predecessor baseline **before** reading that revision's full results. Never use current coverage to compute predictions for the same current results. Record the reasons for each selection and for full fallback (shared/auth/migration/offline/unknown changes, or missing/ambiguous coverage).
3. On the same immutable SHA, fixture set, lockfile, browser image, projects, runner class and isolation, compare the prediction with full outcomes keyed by spec, test and browser project. Reuse full results/evidence when these identities agree; otherwise run only the authorized comparison. Separately record aborted, skipped, flaky and unmeasured cases; don't count them as passes.
4. Count failed specs/tests the predictor would miss, and investigate changed functions without coverage, test additions/renames, dynamic calls, shared dependencies and parser errors. Keep supported fallback groups in the sample; do not include them as speedup wins.
5. Record per-PR predicted active effort, measured full wall time, and queue delay separately. If actual selected time is measured later, match the environment and report it separately from the estimate (including median and slow tail).

## 3. Activation decision

No activation while baseline is partial, any real failing test is silently excluded, or evidence is missing for the proposed class. Candidate activation requires all required gates green, zero missed failures across the paired set including a known failing revision, an explicit fail-closed full fallback for uncertainty, reviewed holdout and useful repeatable latency benefit. Propose any activation and rollback as a separate decision; never relax required GitHub checks from this draft.

A full branch dispatch also requires `expected_sha`. A valid comparison receipt binds both shards to the exact checkout, tree, lockfile, image and planned spec list, and requires a unique timing outcome for every enumerated test ID. Unknown or mismatched evidence retains the full-testing fallback; baseline cache is saved only when structural evidence is complete.

Diagnostic custody: timing rows and coverage rows require unique case IDs; missing, incomplete, duplicate or unrelated coverage receipts prevent baseline promotion. Zero measured JS hits (CSS-only cases) remain always-run and cannot justify narrowing. Cache schema 3 invalidates prior evidence. Local-mocked focused runs are diagnostic only and not hosted isolation proof. Cross-revision predecessor lineage and file-policy coverage (CSS, HTML, configuration, top-level statements and dynamic dispatch) are still activation blockers.
