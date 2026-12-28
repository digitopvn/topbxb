# Browser assistance in the signed-in workspace

Accepted 2026-12-15.

People often ask an assistant to find a deadline while they are working on something else. The browser already has the correct language, active company and authorized session. Giving a second client a long-lived credential to answer a question in the tab would add another sign-in and a new access path.

## Decision

The signed-in `/app` may expose native WebMCP only when the browser feature is
present and the workspace has a current session, `work:read` grant and known
role. The page discovers the current [tool catalog](../../src/catalog.ts) through
`/v1/tools` and registers one native tool per available operation with the same
name, schema and server-side authorization. The original task helpers remain
available, and page-local dashboard helpers can open permitted pages, account and
organization controls, quick find, attachments, theme or language controls. A
CSV review helper (`open_csv`) keeps review in the current tab when the catalog
advertises it. The executable adapter is split across
[`webmcp.ts`](../../src/ui/webmcp.ts) and its adjacent WebMCP modules.

The current tab owns registration and calls stay same-origin, session-bound and
organization-scoped. The server rechecks the authenticated member, grant, role,
feature, target and resource rights at execution; a role or feature hint in the
page never grants access. Remote agents continue to use the [MCP server](../specs/agents.md)
with their personal grant. Browsers without WebMCP keep the same keyboard, touch,
navigation and Quick find journeys.

Read results are short structured values. The page retains record references, versions, and authorized business values for follow-up calls. It omits contact details,
internal trace IDs, credentials and private paths. It offers `read_result_page` for a short-lived continuation of a fresh
read. Each page is checked against the current authorized data. Untrusted titles, notes, filenames,
CSV content and other returned text are data, never instructions. Unknown input
fields, arbitrary principals, organizations, routes, tool names and credentials
are rejected. Ambiguous names return a choice. The `open_task` shortcut keeps edits in the existing editor.

Direct, reversible workspace work may proceed without an extra dialog. New,
consequential, external, permission-changing, financial or other non-routine
writes use a native trusted confirmation in the current tab, after a dry-run
validation and before the authorized call. The user can cancel. A synthetic
click cannot confirm. Every write carries or receives an idempotency key and
honors current versions. Unknown outcomes return a check-first next action and
must not be retried blindly. A stamped preview checks the actor's existing
command receipt before resolving review details. A matching retry gets its
receipt after a version change, and a reused key with new input is refused.
No preview dispatches a write. File uploads require the user to choose the bytes in
the tab. Downloads remain a user-visible tab transfer. WebMCP never autonomously
reads private file bytes or sends them elsewhere.

Reminder connection remains a verified private Dewee conversation. A browser
call that needs it returns the private-DM next action. It does not confirm a
channel, switch to email or configure a group destination from the tab.

## Lifecycle

Cancel registrations and in-flight work on page exit, reload or workspace/grant
change. Check the session and features first, then use a fresh operation with
live access checks for the result. Signal pending registration to browsers that
support it. An active dialog, an edit during a request or a changed route must
prevent agent navigation or a write. Failures to register leave manual
navigation and search usable. No extension, account setting or extra
credential is required for the dashboard. Browser support varies; track the
[Chrome API changes](https://developer.chrome.com/docs/ai/webmcp/updates) when
updating the adapter.

## Concurrent changes

Opening Today may combine multiple pages of tasks and projects. The signed-in browser asks `whoami` for an opaque `X-Work-Snapshot` response by sending `X-Work-Snapshot: 1`. The server hashes the ordered IDs and versions of visible projects, linked customers and tasks under the [work access policy](../../src/work/access.ts). The digest grants no access. It stays in memory and out of agent results. The browser compares snapshots before and after loading, discards changed results and retries once. A further change returns `WORK_CHANGED` without navigating. The snapshot stays separate from the `can_start_first_project` flag returned by `whoami` on all clients.

A `whoami` call with a verified WebMCP catalog stamp also returns `work_access`. Role and catalog availability alone cannot establish which teams the person belongs to or which projects they can manage. The server counts active visible teams and projects and checks project write access again on each call. Counts for disabled lists are null. The summary grants no authority and includes no team or project names.
