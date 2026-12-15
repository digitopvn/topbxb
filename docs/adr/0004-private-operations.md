# 0004 · Keep the next action private and verifiable

Accepted 2026-12-14 for the [operations release](https://github.com/digitopvn/topbxb/pull/19).

People work from a private conversation, a phone or a spreadsheet. A second interface must not create another version of an approval or a balance.

## Decisions

- The [catalog](../../src/catalog.ts) supplies one operation per intent across the web, HTTP, CLI and MCP. A bilingual suggestion filters this catalog using the active membership, grant and feature state. Check record access at execution. A guide is a list of options, never permission to run a chain.
- Keep the lead, converted customer and account history on one customer identity. A source and external reference survive conversion. Archive duplicates reversibly and preserve references to their original records. Protect links to historical financial records.
- Record an approved version, destination, reviewer and assignee for an external handoff. Approval is a hosted action. A claimed handoff stays claimed when reassigned. On an interrupted delivery the assignee must reconcile the original key with the provider before retrying. A recorded receipt is evidence supplied by the caller.
- Keep fulfillment, invoicing, settlement and pay review separate. Use integer VND and versioned records. Preserve snapshots of prices, terms and reviewed pay. A closed month keeps its history. Require a delivery reference even for partial purchases.
- Keep background exports tied to their original grant. Compare revisions on paginated customer exports, check access again on download and refuse changed pages. A downloaded copy stays with its recipient.

- Keep quiet periods separate from an explicit request to remind once. The new occurrence has its own receipt, stays with the selected destination and covers an overlapping deadline. Resolve replies from current assignment and access in the personal conversation. See [reminder replies](../specs/automation.md).

## Consequences

An agent can propose an action or present a filtered report. It cannot infer authority, publish on behalf of an organization, issue a statutory invoice or initiate a payment through these tools. Real integrations need their own verified credentials, approval and provider evidence. See [operations](../specs/operations.md), [finance](../specs/finance.md) and [delivery guarantees](0003-consistency.md).
