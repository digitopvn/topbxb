# Team operations quick reference

This guide is the internal, English-language map for the business workspace added in the
operations rollout. The executable owners are the catalog in [`src/catalog.ts`](../../src/catalog.ts),
the CRM/calendar/goals modules, and the bilingual views in [`src/ui/business.ts`](../../src/ui/business.ts).
Use names in the UI or tool responses; keep returned references and versions inside the
authenticated request flow.

## Customer care (CRM)

Open **Customer care** or use the `crm_*` tools. A manager can add a prospect once with
`leads_create`, then keep the same customer record while moving it through **New → Contacted
→ Qualified → Customer → Returning** (or **Lost**, with a reason). Always leave a next step
and follow-up date when there is one. `crm_overview` shows the visible records, follow-up
signals, conversion summary, readiness score and the reasons behind that score.

Use saved segments and organization-defined typed fields to narrow a list. Check
`customers_duplicates` before consolidating; consolidation archives the duplicate and keeps
its original history, and `customers_restore` can undo that archive. It does not move linked
projects, sales or vendor history. `customers_tree` reads visible company relationships;
subsidiary links cannot form a cycle. The server rechecks customer visibility and feature
state for every operation.

The **Customer care** tabs separate the follow-up queue, funnel, saved segments, possible
duplicates and custom fields. The last two are for administrators. Every customer opens the
same profile at `#customers?customer=REF`; older `#crm?customer=REF` links lead there. The
90-day and yearly funnels count leads by the date they were added. Phone screens hide the
middle digits of a number until someone chooses to show it. A lead sees sales amounts and
support cases only for customers they manage.

## Content briefs and handoffs

In a private conversation, ask “What needs my review, and which posts have no receipt?” or
“Bài nào cần tôi duyệt, bài nào chưa có biên nhận?”. Call `briefs_queue` with no arguments or
narrow it by `project_ref` using a project name. The queue ranks your unconfirmed handoffs,
access problems and decisions you can make ahead of ordinary drafts. Times are compared as
instants, including their UTC offsets. Use the returned `next_cursor` with the same filters to
continue. Recorded and cancelled plans leave the queue.

Each row names the project and assignee. Only a person who can manage that project with an
edit grant gets a link to review the current version. A returned draft goes back to its author
and assignee for edits. If access changes, resolve the assignment or approval before continuing.
A claim without a receipt means delivery is uncertain. Only the assignee can use
`briefs_resume` to check the handoff privately. The queue omits copy, destinations, receipts
and handoff payloads. Read the full plan before making a decision.

When returning a draft through `briefs_advance`, a project manager can add an optional
`feedback` note of 1–1,000 characters after trimming. Omit it to return without a note.
Only the author, assignee and current project managers with read access can see the note in
`briefs_list` and `briefs_queue`. It stays with the draft through edits and clears when the
draft is resubmitted, cancelled or reassigned. The next version needs fresh approval.
Keep feedback private and separate from the copy that goes to a provider.

Open **Calendar → Content calendar** or use `briefs_create` and `briefs_list`. A brief names
the project, provider, destination, accountable person and content to review. Its safe path is
**draft → review → approved → claimed → recorded**. The manager approves the exact version in
a private hosted review; the assignee confirms before claiming it. Record only the provider's
receipt after completion. Use **Copy review link** to share a specific version privately with an authorized reviewer. An assignee can reopen a claimed plan and use **Check handoff** (`briefs_resume`) to recover the original delivery key. A lost claim is **unknown delivery**: check the provider using the
delivery key before retrying, then record an existing receipt if it was delivered.

The page lists the riskiest plan first and shows one plan with its five steps. Its address keeps
the plan, so a manager can approve one exact version or return it with feedback there.

### Photos and videos

A brief has a `format` (`text`, `photo`, `video` or `motion_video`) and up to ten `media`
items. An item is a ready project file (`file_ref`) or an https link with the `sha256` of its
bytes. Submission needs an image for `photo` and a video for both video formats; a `text` brief
carries no media. Media belongs to the version under review and travels with the handoff.
Omitting `media` or `format` in `briefs_update` keeps the current value; `media: []` removes
the files.

TOPBXB never fetches a link, so its digest is the attaching person's or agent's statement. The
publisher downloads the file, compares the digest and publishes those bytes, or stops. Project
files download through the signed-in workspace or the `/v1` API, which an MCP-only agent cannot
call, so agents attach links. The [media rules](../../src/calendar/media.ts) own the limits.

Review opens the link as it is at that moment and does not compare it with the digest, so
prefer a version-pinned link or a project file. Only the author or assignee attaches media.

An older worker cannot submit, approve or claim a brief with media: the database refuses it.
It can still resume a claimed one without showing the files, so during a rolling upgrade or
after a rollback do not publish such a brief from the older version.

[Browser tools](../adr/0005-browser-tools.md) withhold links and download paths, so they can
review and track a media brief but cannot publish it. Use MCP, `/v1` or the workspace.

Editing destination, media or release copy requires returning the brief to draft and reviewing it
again. Reassignment returns open unclaimed work to draft; a claimed handoff stays claimed.
This feature records a plan and receipt. It does not post, publish, contact a provider or send
an external message.

## Calendar

Open **Calendar → Week** or call `calendar_list`. The week combines visible project deadlines
with appointments. Personal appointments remain private; a project appointment is visible to
people who can see that project. Create a one-off or weekly recurring meeting with a local
timezone, then move, complete or cancel it using the current version. A conflicting meeting is
refused rather than duplicated. The UI can export the shown week as an `.ics` file for a personal
calendar.

The week grid starts at 08:00–18:00 and grows to include any earlier or later appointment.
Deadlines without a time sit in an all-day row. Two overlapping items share a column; more open
from a count. Arrow keys move between half hours and Enter opens an item or starts an appointment
there. Narrow screens show a list by day. The filter offers your own items, one team or all you can
see. The address keeps the week and the filter.

The calendar is a record and planning surface. It does not send invitations or external
notifications. The UI labels dates and entry forms in Vietnam time by default; retain the
explicit timezone when a meeting is created elsewhere.

## Goals and progress

Open **People → Goals** or use `goals_create` and `goals_list`. Create a monthly KPI or
objective, then add a key result under an objective. A goal can be measured manually or by
visible completed tasks due in that Vietnam month. Choose a target, unit and weekly/monthly
check-in cadence.

Manual check-ins submit an absolute value plus a short reason or evidence note. The previous
approved value remains visible while the new value waits for an administrator's approval or
rejection. Re-read the goal and send its current version on each change. Members see their own
goals; administrators can review an allowed member or the organization. Automatic task counts
use only tasks the requester is allowed to see and are not a payroll or compliance measure.
**On pace** means the approved share is at least the share of the month that has passed.

## Boundaries and release status

- These features do not post externally, move money, issue official invoices, calculate or
  submit statutory employment records, or make employment/compliance claims. See the finance
  and attendance specifications for their internal-record boundaries.
- A successful local source/test check is implementation evidence, not a production release or
  live channel sign-off. Provider authorization, receipts, deployment, restore rehearsal and
  two-company acceptance remain separate evidence states.
- Every write still goes through the authenticated catalog and its feature, role, visibility,
  version and idempotency checks. If the current state changed, refresh instead of replaying a
  stale write.
