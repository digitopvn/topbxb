# 0003 · Make retries and timed work observable

Accepted on 2026-12-14. Browsers can change organizations, assistants retry calls and storage writes can finish after access changes.

- Browser calls carry a workspace fingerprint compared with the authenticated session. A mismatch returns an actionable conflict. The fingerprint confers no permissions. OAuth grants are scoped to one audience and one organization. Replacing the grant retires previous access.
- For a keyed mutation, the unique claim, membership and grant check, domain write, audit row and event share one SQL batch. A failed guard rolls back the batch. A small receipt is enriched after commit. Replays can recover a reference without caching private result bodies. External email may have an unknown outcome after a crash. Reconcile before resending.
- Store blobs privately. Recheck source permissions when publishing and downloading. Materialize source IDs per kind to bound SQL expression depth on both runtimes.
- Use a monotonic tenant-filtered outbox. A polling client saves its cursor after applying effects and deduplicates by event ID. Event consumers re-read authorized state.
- Background exports persist the grant reference and validated export options. Workers check current authority before committing an export. A minute tick handles queued jobs. Cancellation is cooperative. Reminder jobs resolve a separate delivery target and keep distinct receipts. They do not use an employee's OAuth token.
- A download path always checks access again. A revoked or stale export requires a new request. A file already downloaded is outside the service's control.
