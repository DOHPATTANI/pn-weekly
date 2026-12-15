# ROW CSV: attributes only, reviewed snapshot (#252)

The existing Roadnet import panel remains. The ROW CSV path stages an allowlisted batch with a scope snapshot; confirmation rechecks active rows, section and route and refuses drift before writes. A geometrically adjacent new record is valid. Existing exact-range records keep their geometry and blank attributes. The map remains presentation-only. Previously staged ROW studio batches must be reviewed again. Existing single-entry and non-ROW imports retain their legacy paths.

Deployment: verify the preexisting legacy function identities/ACLs and the installed active-range guard; deploy only this migration before enabling the new browser caller. Verify current compiled assets, synthetic reviewed import, stale refusal and cancel, with no real writes.

Rollback: first restore a compatible frontend. In one controlled transaction, take the same registry then phase-2 advisory locks as this migration, and mark **only uncommitted v1 staged batches** discarded before restoring the legacy endpoints. Drop the v1 endpoints and their snapshot helper and the two legacy compatibility wrappers; rename the private original stage and commit functions back, restoring their verified original grants. Refresh PostgREST's schema cache. Never delete any already committed ledger row, audit record, or historical import.
