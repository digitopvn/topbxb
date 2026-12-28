# Changelog

User-visible changes, newest first. Entries follow the conventional commit that introduced them.

## Unreleased

## 0.14.1 - 2026-12-28

- Customer history shows the completed follow-up label and date in the current dashboard language. The saved reason and original notes stay intact (#88).

## 0.14.0 - 2026-12-28

- Open a customer’s deal directly, check potential duplicates while entering a customer and see how each discount changes a quote. Sales now offers the next eligible step through the recorded signature. Invalid entries keep their draft and explain how to fix it (#88).
- Open List, Kanban and Timeline / Gantt inside Projects. The selected view survives a reload. Language choices persist in the browser and clicking outside a dialog respects pending changes (#88).
- Open Profile, notes and documents from the account menu. A personal photo, display name, notes and private files belong to the signed-in member in the selected company. Existing installations need migration 0028 (#88).

## 0.13.1 - 2026-12-28

- Private reports explain how open checklists count toward the workload, show local dates and prompt the owner to review a checklist at 100% before closing it (#83).

## 0.13.0 - 2026-12-28

- Drag the edge of Ask Dewee or use the arrow keys to resize it. The dashboard stays usable and remembers separate side and bottom sizes (#83).
- Chat actions now have readable labels. Cancelling a review shows “Đã hủy” in Vietnamese and stops the request. When a previous reply is finishing, Dewee can deliver the result without repeating a saved change (#83).
- Workload summaries distinguish checklist leads from the people assigned to individual steps, even when the steps are still unassigned (#83).
- Dewee can find the right steps for a quote, including looking up an existing price and an open deal, and shows readable sales details before a change (#83).

## 0.12.4 - 2026-12-28

- On phones, the create button moves into the top bar when Ask Dewee opens so project progress and controls stay visible (#70).

## 0.12.3 - 2026-12-28

- Task reviews show progress as a percentage and label optional dates, blockers, collaborators and related work in the language of the dashboard (#70).

## 0.12.2 - 2026-12-28

- Ask Dewee reviews show who will receive a task, its status and the action to confirm in the dashboard language. Project reviews describe the selected starter template (#70).

## 0.12.1 - 2026-12-28

- Project task titles and actions stay readable with Ask Dewee open on a laptop. Project details show the team name once and distinguish created, updated and completed tasks in recent activity (#70).

## 0.12.0 - 2026-12-28

- A lead without a team can confirm their first project, a new team containing only themselves and an optional first task in one step. Other team permissions stay unchanged (#70).
- Ask Dewee checks live team access during tool discovery. A combined request to create a project and task finds both operations, leaving more turns for the work itself (#70).

## 0.11.1 - 2026-12-28

- Ask Dewee stays open while you use the dashboard and follows your workspace theme. Drafts survive navigation. The agent finds tasks and projects in Vietnamese or English, distinguishes team access from admin rights and reports refused changes as failures (#70).

## 0.11.0 - 2026-12-25

- Ask Dewee opens in free chat when it is configured, and the agent can read and change your work with your own access. Changes ask for your approval first. The set commands stay one click away.
- A content plan can carry its photos, videos and motion videos. The reviewer approves those exact files and the handoff returns them for publishing.
- Record who contributed what in a project or task, from chat through your agent or from the project and member pages, and see a summary for any period. People are listed by name, never ranked (#56).
- Files on customers, projects and tasks can be Word, Excel or PowerPoint documents.
- Chosen projects can post a daily task digest to an approved group chat, once the operator configures the group.
- An agent that can receive files now gets the stored file or CSV export itself, so it can send it to you in chat.

## 0.10.0 - 2026-12-25

- Google and GitHub sign-in now join your existing account when the provider verified the same email address.
- Free chat with Dewee inside the Ask Dewee panel for signed-in members, once the Dewee website chat integration is configured.

## 0.9.0 - 2026-12-24

### Features

- **onboarding:** Today opens with a short list of first steps for each role, which tick themselves as the work gets done and can be hidden at any time (#48)
- **onboarding:** a one-minute tour points at the real buttons on the screen, and the question mark on every page shows how that page works (#48)
- **guide:** a Guide page with pictures for each job, a button that opens the real form, and answers to whole questions there and in Quick find (#48)
- **agents:** `whoami` returns `newcomer`, a `getting-started` prompt and a `guide_find` path suggest the first step for the person’s role (#48)
- **workspace:** a dropped connection keeps the loaded page and refreshes by itself, signing in again returns to the page that was open, and unknown addresses offer a way back (#46)
- **forms:** each invalid field explains itself in the page language, and an expired session keeps the text and links to sign-in (#46)
- **ui:** one short way to write dates, wide tables become cards on tablets, shorter phone headers and filters, and very long names stay inside their card (#46)
- **phones:** an icon and a manifest for the home screen, and a description when the sign-in link is shared (#46)
- **agents:** refusals include `next_step`, `guide_find` covers every operation and returns `available` for an unknown phrase, MCP tools and prompts have Vietnamese and English titles, and the skill opens with the first call for each request (#46)
- **mcp:** an invalid argument returns the same structured error as HTTP (#46)

### Fixes

- **tasks:** choosing someone who cannot work in a project names that person beside the field, in new and existing tasks, instead of saying you lack permission (#48)
- **workspace:** the top bar keeps every button whole between tablet and desktop widths, and only the search box gives way (#48)
- **workspace:** a saved change stays reported as saved, with its Undo, when the connection drops before the list reloads, and unsent feedback on a post survives any reload (#46)
- **team:** the invite form describes the selected role (#46)
- **tables:** buttons, amounts and team names no longer break or get cut off on small laptops and tablets (#46)
- **agents:** a reused `idempotency_key` points to the record already saved instead of suggesting a new key (#46)

### Performance

- **workspace:** pages open complete without moving, and a return visit downloads about 12 KB instead of 730 KB before compression (#46)

## 0.8.0 - 2026-12-23

### Features

- **workspace:** a new visual foundation with Be Vietnam Pro served from the workspace origin, refreshed light and dark colours, a top bar for quick find and the page’s main action, a private reminder card and a floating create button on phones (#40)
- **forms:** a warning before unsaved changes are discarded, and Ctrl or Cmd + Enter to save (#40)
- **today:** a greeting, the next deadline, the day’s schedule and the tasks that need attention; a board with drag, keyboard and menu moves; a two-week timeline; undo after completing, archiving or rescheduling (#40)
- **tasks:** a side panel with collaborators, subtasks, dependencies, files and history (#40)
- **directory:** separate pages for a project, customer and member, reviewed duplicate customers, pending invitations and an offboarding handoff that needs a receiver for every open item (#40)
- **sales:** a deal board, a linkable deal panel and a clearer monthly outlook (#40)
- **finance:** a “Needs action” tab, statement comparison and month close or reopen (#40)
- **operations:** a week calendar, a content review queue, a four-step CSV import that recovers after a lost connection, and new attendance, pay and goal pages (#40)
- **dewee:** Ask Dewee looks up work, customers, calendar and invoices, or proposes one change that is saved only after confirmation (#40)
- **auth:** sign-in, company choice, consent and connected apps share the workspace design, with a six-digit code that accepts paste (#40)
- **settings:** sections for reminders, connections, company features and assistants, with delivery history (#40)
- **tools:** `members_invites` and `projects_activity`; `activity_list` filters by `entity`; `imports_preview` returns `skipped_rows` (#40)

### Fixes

- **finance:** the monthly report works on Node versions that bundle SQLite 3.54 (#40)
- **files:** closing Files always returns to the open draft (#40)
- **forms:** Escape and Back ask before dropping a changed form, and customer and project forms keep your draft when someone else saves first (#40)
- **people:** approving a shift, pay statement, goal, post or purchase never moves the keyboard to the next record’s approve button (#40)
- **errors:** a closed month or a repeated number now says so instead of asking for a refresh (#40)
- **access:** a link to a paused or restricted page explains why it is unavailable (#40)
