# TOPBXB

Manage customer relationships and team projects in a conversation, in English or Vietnamese. A team lead can start an event or social campaign, assign the work and ask for a private progress report. Everyone can see what they need to do today.

**Pilot.** [Sign in](https://topbxb.digitop.vn/login) with an invited email address. Connect a remote MCP client at [the MCP endpoint](https://topbxb.digitop.vn/mcp). Use the [Vietnamese quick start](docs/getting-started.vi.md) or [English agent guide](docs/specs/agents.md).

For a two-company rollout, use the [Vietnamese setup and acceptance checklist](docs/acceptance.vi.md) and [Dewee configuration guide](docs/configuration.vi.md).

## Start a workday

1. Choose your organization after sign-in. Under **Team**, create a team, invite members and add them after they sign in.
2. Create a customer, open a project with the event or social template and give a task an owner and a deadline.
3. Ask “What needs my attention today?” or “Dự án nào đang bị kẹt?”. Use **Settings** to start a private daily briefing or pause a feature. Switch languages below your account name; the choice is remembered in this browser.

## Continue in the workspace

Switch **Today** between list, board and timeline. On a project, use **List**, **Kanban** or **Timeline / Gantt**; the project keeps its URL filters and only shows work allowed by the active organization and role. Read-only work has no move or scheduling controls. The navigation adapts to the active organization, role, permissions and enabled features. On a wide screen, specialist work appears in **Operations**. On a small screen, open **More** for [customer care, calendar, content and goals](docs/specs/operations.md), [sales and service](docs/specs/sales.md), [finance and purchasing](docs/specs/finance.md) or [attendance and pay review](docs/specs/attendance.md). Use **Quick find** or `Ctrl/Cmd+K` to open a permitted page, action or record by name. Choose Light, Dark or System from the account menu. The theme choice stays in the current browser. Open [Profile, notes and documents](docs/specs/personal.md) from the account menu for private personal content. Ask a private assistant “Which customers need a follow-up this week?” or “Điều gì đang làm chậm dự án?”. The assistant can use `guide_find` to locate the next permitted action.

In a browser that supports WebMCP, the signed-in `/app` can expose the same
currently permitted `/v1/tools` operations in the active tab, plus small
dashboard helpers. Availability follows the browser, organization, role, grant
and enabled features; manual navigation and Quick find remain the fallback. See
the [agent guide](docs/specs/agents.md#native-webmcp-in-the-workspace) and
[browser-tools decision](docs/adr/0005-browser-tools.md).

## Use the CLI

Use Node 24 and pnpm 10.27.0. The CLI is included in the repository.

```sh
pnpm install --frozen-lockfile
export TOPBXB_URL=https://topbxb.digitop.vn
node scripts/topbxb.mjs login
node scripts/topbxb.mjs whoami
node scripts/topbxb.mjs my_day --json
node scripts/topbxb.mjs tasks_create --help
```

## Run your own installation

[Deployment and recovery](docs/deployment.md) covers the Cloudflare Worker, D1, R2, Email Service and the standalone Docker image with SQLite and SMTP. Set up a verified sender before inviting people. Use one installation as the source of truth.

## Contracts and decisions

- [Product scope and release criteria](docs/specs/product.md) and [roadmap](docs/roadmap.md)
- [Identity, consent and CLI](docs/specs/auth.md) and [operations, MCP, Events and Tasks](docs/specs/agents.md)
- [Personal space and workspace interaction](docs/specs/personal.md)
- [Work, projects and visibility](docs/specs/work.md) and [reminders, transfers and attachments](docs/specs/automation.md)
- [Design](docs/DESIGN.md), [review checklist](docs/REVIEW.md) and [private operations decisions](docs/adr/0004-private-operations.md)
- [Agent skill](docs/agents/topbxb/SKILL.md) and [development rules](AGENTS.md)
- Architecture decisions for [the runtime](docs/adr/0001-agent-first-runtime.md), [Dewee and chat](docs/adr/0002-dewee.md) and [delivery guarantees](docs/adr/0003-consistency.md)

Licensed under [Apache 2.0](LICENSE).
