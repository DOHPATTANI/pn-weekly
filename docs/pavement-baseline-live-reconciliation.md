# Pavement baseline: live reconciliation (review only)

Compared Noona's schema plus the portable candidate on disposable PGlite with normalized function-body fingerprints from a read-only production catalog query. No production records, complete function bodies, or secrets were collected for this note.

- **7/11 match:** dedicated pavement baseline read and save; legacy directional read; pavement list; pavement distance; import staging; and highway history field mapping.
- **4/11 differ:** private highway registry read, import commit, active toggle, and pavement upsert. A different fingerprint does not by itself prove a behavior change. Review semantic deltas with synthetic fixtures before using any Noona replacement.

The live schema already lacks the pavement survey year and control-section effective-date columns. Noona's local versions 20261221235000, 20261222003000, and 20261222003100 are not recorded under those versions in the live ledger. Other recorded version names differ from Git, including ROW decimal (20261221042953), directional pavement (20261221073655), history (20261221081250), and registry repair (20261221171144). The dedicated baseline's live receipts are 20261221203850 and 20261221204005. Matching names or absent columns are not evidence that applied SQL is identical.

**Hold this draft:** before any release, map historical versions to immutable receipts; compare final definitions, grants, constraints and behavior; and verify a supported deployment path that does not replay a live seed or replace live behavior. Do not deploy, rerun old migrations, or change ledger entries to silence a mismatch.
