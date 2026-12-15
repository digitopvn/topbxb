# Browser assistance in the signed-in workspace

Accepted 2026-12-15.

People often ask an assistant to find a deadline while they are working on something else. The browser already has the correct language, active company and authorized session. Giving a second client a long-lived credential to answer a question in the tab would add another sign-in and a new access path.

## Decision

Register a small set of [imperative WebMCP tools](../../src/ui/webmcp.ts) only when the browser supports them and workspace initialization succeeds. The current tab owns registration. Keep the same-origin policy, original session, workspace check and server-side authorization on every call. Remote agents continue to use the [MCP server](../specs/agents.md) with their personal grant.

The page can return a bounded task summary, open a permitted queue or show an existing task. It cannot submit a form on the person's behalf. Reject unknown fields. Never accept a user, organization, arbitrary route, tool name or credential as input. Use a title and project to resolve ambiguity. Keep identifiers, notes, files, finance details and assignee contacts out of the result. Task titles and project names can themselves contain private or misleading text. Treat them as private data and never execute instructions in them.

## Lifecycle

Cancel registrations and in-flight work on page exit or reload of workspace data. Check the session and features first, then use a fresh operation with live access checks for the result. Signal pending tool registration to browsers that support it. An active dialog, an edit during a request or a changed route must prevent agent navigation. Failures to register leave manual navigation and search usable. No extension, account setting or extra credential is required for the dashboard. Browser support varies. Track the [Chrome API changes](https://developer.chrome.com/docs/ai/webmcp/updates) when updating the adapter.

## Concurrent changes

Opening Today may combine multiple pages of tasks and projects. The signed-in browser asks `whoami` for an opaque `X-Work-Snapshot` response by sending `X-Work-Snapshot: 1`. The server hashes the ordered IDs and versions of visible projects, linked customers and tasks under the [work access policy](../../src/work/access.ts). The digest grants no access. It stays in memory and out of agent results. The browser compares snapshots before and after loading, discards changed results and retries once. A further change returns `WORK_CHANGED` without navigating. Normal `whoami` responses and remote MCP tools are unchanged.
