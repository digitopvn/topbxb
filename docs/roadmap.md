# Product roadmap

The [pilot epic](https://github.com/digitopvn/topbxb/issues/1) targets **21 December 2026, 08:30 ICT**. Release gates and estimates are planning assumptions. Record measured effort and customer outcomes before expanding each area.

| Window | Outcome | Estimated coding-agent hours |
| --- | --- | ---: |
| 14–16 Dec | Identity, teams, customers, project templates, task hierarchy and client access | 68–98 |
| 17–18 Dec | MCP, CLI, private reporting, reminders, file and import workflows | 42–64 |
| 19–21 Dec | Restore, two-company channel acceptance, onboarding and controlled cutover | 26–38 |
| [Customer care and integrations](https://github.com/digitopvn/topbxb/issues/12) | Leads, lifecycle, custom fields, segments, deduplication, explainable scores and conversion gaps. Calendar, meetings, Google Workspace, AK Render timeline/Gantt, specialist coordination, Zernio, Studix and Multix. | 160–260 |
| [Sales](https://github.com/digitopvn/topbxb/issues/13) | Products, deals, quotations, contracts, orders, revenue, discounts, vouchers, loyalty tiers, documents, support tickets and surveys. | 200–340 |
| [Operations](https://github.com/digitopvn/topbxb/issues/14) | Cash, invoices, expenses, budgets, cost centers, financial planning, reporting, purchasing and vendors or partners. | 320–540 |
| [People and insight](https://github.com/digitopvn/topbxb/issues/15) | Attendance, payroll, KPIs, OKRs, signals, classifications and forecasts. | 200–340 |

## Agent review in 0.3.0

[Reminder events](specs/automation.md#agent-review-via-mcp-events) wake a dedicated Dewee agent to check current work before a personal reminder. A live acceptance run needs a correlated event, a completed run, a progress read and a single observed private message. [Track the rollout](https://github.com/digitopvn/topbxb/issues/29) separately from the earlier delivery-only pilot.

## Private reminders in 0.2.7

The [Discord pilot](https://github.com/digitopvn/topbxb/issues/11) matched four scheduled deliveries to four gateway receipts and four messages in the same private conversation. Each organization received one reminder before the gateway restarted and one afterwards. Both destinations survived the restart. When one schedule resumed, the other stayed silent until its own schedule resumed. The [schedule response](specs/automation.md#reminders) includes the effective channel, time zone, quiet hours and weekend setting.

This confirms delivery for one person in two organizations. A second person must sign in independently before testing shared work. Record group actions, personal Zalo and external content delivery separately in the [acceptance checklist](acceptance.vi.md). A private handoff from a group only verifies that the conversation moved to a private channel.

## Operations release 0.2.0

[PR #19](https://github.com/digitopvn/topbxb/pull/19) groups the following changes behind the same tenant and feature checks. The estimates above are the original planning ranges. Release evidence, deployment and customer acceptance are recorded separately on the PR and issues.

| Area | Available workflow | Remaining acceptance |
| --- | --- | --- |
| [Customer care and planning](specs/operations.md) | Import prospects, explain conversion and missing follow-ups, group records, plan on a board or timeline, block out meetings and approve a content brief. | Observe channel handoffs with two organizations and verify a provider receipt after an interrupted delivery. |
| [Sales](specs/sales.md) | Price a quote, record a signed agreement and order, track delivery, discounts, service tickets and feedback. | Reconcile actual fulfillment, refunds and spending tiers against operator records. |
| [Finance](specs/finance.md) | Compare budgets and actual spending, purchase from vendors, match invoices with collections or expenses, and close a reconciled month. | Reconcile an anonymized month to source documents and verify recovery before switching the business ledger. |
| [People](specs/attendance.md) and [goals](specs/operations.md#goals-and-progress) | Correct and approve time, prepare private pay calculations, track objectives, review progress and estimate sales with explicit assumptions. | Compare to an approved pay period, review policy with the employer and backtest the forecast against real outcomes. |

## Rollout sequence

1. Verify sign-in, invitations, isolation and a write from a real member of each company. Exercise consent revocation and a private reply on each channel in the [pilot checklist](acceptance.vi.md).
2. Let teams try Today, Customer care and Calendar with a small batch. Check task ownership, duplicate detection, files and alert delivery before moving larger lists.
3. Reconcile a real order, a closed month and a payroll sample in parallel with existing records. Keep statutory invoicing, tax, payments, signatures and external publishing with their authorized providers.

Use the [agent guide](specs/agents.md) to generate views from authorized records. Keep calculations, state transitions and repeat-delivery protection in the service. Track decisions in [the operations ADR](adr/0004-private-operations.md).
