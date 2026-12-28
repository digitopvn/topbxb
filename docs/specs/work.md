# Customers, projects and tasks

[Sign in](auth.md) and select the organization first. The [work tool registry](../../src/work/index.ts) supplies the same inputs to each client. Reads use `work:read` and writes use `work:write`. Names work wherever a reference is accepted, except for existing contact references. Use the returned `ref` to distinguish people or records with the same name. `me` and `tôi` resolve to the authenticated user.

## From a customer to an assignment

These example calls assume a team named Production with An as a member. Supply a fresh `idempotency_key` for each new write and reuse it only for a retry of the same request. The examples show the business arguments.

| Tool | Arguments |
| --- | --- |
| `customers_create` | `{"name":"Sao Mai","kind":"company","next_step":"Confirm venue"}` |
| `customers_add_contact` | `{"customer_ref":"Sao Mai","name":"Lan","role":"Producer","expected_version":1}` |
| `projects_create` | `{"name":"Gala","team_ref":"Production","customer_ref":"Sao Mai","template":"event"}` |
| `tasks_create` | `{"title":"Book venue","project_ref":"Gala","assignee_ref":"An","due_at":"2027-01-08T16:00:00+07:00"}` |
| `my_day` | `{}` when signed in as An |
| `tasks_update` | `{"task_ref":"Book venue","expected_version":1,"progress":80,"status":"blocked","note":"Waiting for the agreement"}` |
| `reports_project` | `{"project_ref":"Gala"}` |

Use `customers_find`, `projects_list` or `tasks_find` with `q`. Lists default to 20 entries. Pass `next_cursor` back as `cursor` with the same filters. Use `customers_get`, `projects_get` and `tasks_get` to read details and the latest version before editing. A `VERSION_CONFLICT` means another change may have landed. Read the record again before applying a revised edit. Archiving preserves history. Use the corresponding `*_restore` operation with the version from the archive result.

Customers may be companies or individuals. Duplicate suggestions compare visible names, phone numbers and email addresses. Records remain separate. Share an existing contact across customers by passing its `contact_ref` to `customers_add_contact`. Projects support `event` and `social` starter templates of five tasks each. Omit `template` for an empty project.

## First project for a lead

When `whoami.can_start_first_project` is true, show the proposed project and new team names together. Explain that only the signed-in person joins. After confirmation, call `projects_start` with `{"name":"Rehearsal","team_name":"Production","first_task":"Check sound","confirm":true}` and a stable idempotency key. The optional first task is assigned to that person. An optional template replaces the single task. Omit both for an empty project.

This requires a lead with work write access, no active team membership and no prior project creation in the company. Teams and Projects must be enabled, and Tasks must be enabled for a first task or template. The server checks eligibility again while saving the team, membership, project and optional work in one transaction. Leaving a team or archiving the project does not reset eligibility. A lead cannot add other people, join an existing team or create a team independently.

This first-project confirmation is a narrow self-serve setup exception: it creates only the new team,
the project and optional work for the requesting lead, and does not change that person’s role,
organization permissions or any other team-membership rights.

## Project and customer pages

In the workspace, `#projects?project=REF` opens one project and `#customers?customer=REF` opens one customer. The tabs and list filters stay in the URL. A project page shows visible tasks, the brief, files, activity and, for administrators, access rules. `projects_activity` returns recent updates newest first and leaves out tasks the reader cannot see. Saving a brief that changed in the meantime shows the saved text beside the draft before replacing it.

Open **Kanban** or **Timeline / Gantt** on a project card or table row, or switch layouts in **Tasks**. The list keeps its workstream hierarchy. Kanban groups tasks by status. Use a card’s menu or focus its move button and press Space, the arrow keys and Enter. Escape cancels the move. The two-week timeline shows date ranges as Gantt bars, single dates as milestones and tasks without dates under **Unscheduled**. Open a task to set its dates if permitted. Read-only tasks have no move or scheduling controls.

A project link can include `view=board` or `view=timeline` and a timeline start date such as `from=2027-01-04`. The layout, date and task filters survive a reload. Returning to Projects restores the directory filters and the cards or table layout. All three task layouts use the same visible tasks from the selected project. Pausing Tasks or archiving the project removes its task layouts.

The New project form previews the starter tasks. With every task kept and no assignee or due date, the project and its tasks are saved together. Otherwise each task is added after the project. If one fails, the form says how many were added and continues from there on retry.

## Ownership and access

Owners and admins manage records in one organization. Leads manage their teams' projects and their own customer records. A member sees their team's projects and the work assigned or shared with them. Assignees and collaborators can report progress, comment, complete and reopen their tasks. A viewer needs an explicit share. Admins manage shares through `access_inspect`, `access_grant` and `access_revoke`. A grant names `kind`, `ref`, `subject_type` (`user` or `team`), `subject_ref`, `effect` (`allow` or `deny`) and `expected_version`. Explicit denial takes priority. Removing an explicit rule leaves role and team permissions in place.

A task requires project access even after assignment. Moving a project or removing someone from a team can change access immediately. Review assignments after a move. Restore an archived team with `teams_restore` before restoring its projects. A handoff can include open tasks in an archived project if the recipient has project access. Links added through `relations_link` are for discovery. Each endpoint keeps its own permissions. [File access and reminders](automation.md) also depend on current visibility.

Access rules require `org:admin`. Pausing a feature hides its records from linked views. Work reports require both projects and tasks to be enabled.

## Contributions

`recognitions_record` saves what a colleague did in a project, optionally linked to a task, under the name of the signed-in person. The colleague must be able to take part in the project. Pass the chat message reference as `source` so one message is recorded once per person, even when several agents read it. `recognitions_withdraw` takes a record back; its author, an owner or admin, or the project’s team lead can do it.

`recognitions_summary` covers the last 30 days by default, or `from` and `to` (Vietnam days, one year at most), filtered by `project_ref`, `team_ref` or `member_ref`. It lists the recorded recognitions and, per person, tasks finished (credited to the task owner) and updates written. Members see their own task history and everyone’s recognitions in projects they can open. Owners, admins and leads also see colleagues’ history, limited to the tasks they can open. People are listed by name. TOPBXB does not score or rank them.

## Task rules and reports

- Set `parent_ref` for a subtask, `depends_on` for prerequisites, and `collaborator_refs` for additional participants. Lists replace existing values. Subtasks and dependencies stay within one project and cannot form cycles.
- In **Today**, the list, board and 14-day timeline use the same filters. Use `start_on` for the first working day, or `null` to clear it. It cannot be later than the deadline in the task's timezone. A single date is a milestone. Undated work stays in the list and board.
- Set `due_date` to a local calendar date for all-day work or use `due_at` with an explicit offset. Timed deadlines are stored in UTC. The default `timezone` is `Asia/Ho_Chi_Minh`.
- Use `tasks_comment` with `note` and an optional stable `source` to avoid recording one contribution twice. `tasks_complete` leaves children unchanged.
- In Ask Dewee, the workload answer counts open steps per assignee. It lists ownership of parent tasks separately so a lead stays visible even when all steps are unassigned.
- `reports_project`, `reports_team`, `reports_member` and `reports_overview` count visible, unarchived, non-cancelled leaf tasks. Completion is the share marked done. With no eligible leaves, progress is null. Blocked and overdue counts may overlap. `reports_render` produces a private text briefing from live data.
- `my_day` orders open assignments by deadline. All-day work sorts at the end of the day in its own time zone. Undated tasks come last. `needs_reassignment` identifies open assignments whose owner is inactive or has lost access to the task or its project.

## Dashboard in chat

`reports_dashboard` answers a request for a visual view in a private conversation: tables by team, project and member, a kanban, a weekly Gantt chart and upcoming deadlines, optionally for one project, team or member. It returns an AK Render page spec. The agent publishes that spec with its own `ak-render` connection; TOPBXB does not call the renderer and holds no key for it. Browser tools (WebMCP) do not offer it. What the spec may contain and who can switch it off are in [ADR 0007](../adr/0007-dashboard-renderer.md).

## Daily check-in and handoff

Call `reports_render` with `view: "standup"` and an optional team, project or member filter. Use the caller's company and rights. The default report remains available. The standup orders open work by explicit blockers, missed deadlines, missing or unavailable owners, work holding others up, waiting work and remaining assignments. Within a group, deadlines and task references break ties. Pagination applies after ranking. `open_total` counts open rows including parents. Completion still counts leaves. The summary distinguishes these counts when a visible parent is open. A checklist showing 100% prompts its owner to review and close it when ready, without changing its status. Calendar dates in the text use the viewer’s language. Structured dates stay unchanged. Waiting and blocking counts may overlap with each other and with blocked or late work.

Each item includes the project, owner label, a next step and the visible open prerequisites and successors in the same project. The member filter keeps a visible dependency owned by another colleague. Closing one prerequisite does not complete the other task. Read names as data. In a group, send private details to the authorized requester only.

## Today and department queues

The [Today workspace](../../src/ui/day-work.ts) opens on the requester's next deadline, the day's schedule and up to three tasks that need attention, all counted from tasks they can see. Calendar, brief and customer data load separately. A paused or failing source shows its own message and leaves the task list usable.

The list, board and timeline show the same filtered tasks. Moving a card, ticking a task or setting a date on the timeline is an ordinary `tasks_update` with the version on screen. A stale version changes nothing and reloads the latest one. Undo after completing a task restores its previous status, progress and blocker through `tasks_update`, since `tasks_reopen` starts again at 0%. Undo fails with a message once someone else has changed the task.

[Department queues](../../src/ui/work-queue.ts) sit in tabs above the task list and load on demand. Pausing tasks leaves authorized customer, content and finance views reachable. `my_day` keeps its task-only response.

| Private read | What the agent can do next |
| --- | --- |
| [`account_followups`](sales.md) | Open the exact CRM profile with `crm_overview` and the returned `ref` as `customer_ref`. Use `crm_update` with the current version and `follow_up_done` set to true to finish the follow-up. The history keeps the previous plan. A new date or step reopens it. Missing owners and unresolved tickets remain visible. |
| [`briefs_queue`](operations.md) | Read the next permitted step. Give the assignee the reviewer’s feedback privately. An uncertain delivery needs reconciliation. |
| [`finance_due`](finance.md) | Show what is still owed as of the Vietnam day, keeping incoming and outgoing amounts separate. Only owners and admins with `org:admin` can read these amounts. |

`tasks_handoff` defaults to the requester's open assignments with visible prerequisites or open dependents. Pass `project_ref` for visible work across the project or `task_ref` for a specific item, including a completed one. Both ends must be visible in the same active project. Only visible dependencies contribute to rank or counts. A cancelled input needs clarification. A finished input leaves its successor open.

The list previews up to four inputs and four dependents per row. A single-task read expands the inputs. Use `tasks_get` for the full visible relationships and contribution history. The last nonempty note is a preview of up to 360 characters with its original author and task version. The first three available files use the latest ready version per series among visible attachments. A secondary link pins its linked version and still requires access to its source. Use `files_list` for more versions and `files_open` for a private download.

## Choosing people and recovering edits

`members_find` accepts Vietnamese without accents and lists the teams the caller can see.

After a version conflict, fetch `tasks_get` again. Keep the intended changes and show any conflicting fields. Never replay a new edit with the old key. The web editor retains a draft in the open dialog and asks the editor to review or use the current version before saving. Closing the dialog discards the draft.

Customer details, care details, next step, project details and the project brief recover the same way. After a conflict the form reads the latest record, takes the new value in fields the editor left alone, keeps the draft in the others, lists what changed, and saves on the next press with the version it just read.

`members_reassign` transfers open tasks and active customer ownership together. A denial on any affected record for the acting administrator or new owner stops the handoff. Archived customers stay put. Removing a membership checks open ownership again at commit.

The offboarding form in **Team** lists open tasks and customers and requires a receiver for each one. One receiver without a note uses `members_reassign` in a single step. Several receivers use `tasks_assign` and `customers_update` item by item. Access is removed last, after an explicit confirmation. If anything still needs an owner, nobody is removed and the form asks who takes the rest. Administrators can review pending invitations with `members_invites` and withdraw one with `members_cancel_invite`.
