# 0001 · One service and two runtimes

Accepted on 2026-12-14. Small teams need the same answers from chat, browser and scripts.

Use a typed tool catalog backed by one authorization layer and domain services. Deploy a Worker, D1 and a private R2 bucket. For one VPS use a Node process, SQLite on a persistent volume, local private files and SMTP. Run one scheduler in either deployment. The stores are independent. Changing deployment requires a planned migration and reconciliation.

Keep organization and membership separate from identity. A user can own one business and work in another. Relational constraints carry organization keys. Apply access checks to both endpoints of a relationship and to rows before aggregating. One database reduces setup overhead and requires explicit tenant isolation on every query. Revisit partitioning on sustained contention or data residency requirements.

Prefer typed project templates, custom fields later, and reports generated from authorized results. Keep approvals, access checks and writes deterministic. A renderer can present a filtered result without receiving credentials. Use text when a host lacks an interactive presentation surface.
