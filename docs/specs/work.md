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

## Ownership and access

Owners and admins manage records in one organization. Leads manage their teams' projects and their own customer records. A member sees their team's projects and the work assigned or shared with them. Assignees and collaborators can report progress, comment, complete and reopen their tasks. A viewer needs an explicit share. Admins manage shares through `access_inspect`, `access_grant` and `access_revoke`. A grant names `kind`, `ref`, `subject_type` (`user` or `team`), `subject_ref`, `effect` (`allow` or `deny`) and `expected_version`. Explicit denial takes priority. Removing an explicit rule leaves role and team permissions in place.

A task requires project access even after assignment. Moving a project or removing someone from a team can change access immediately. Review assignments after a move. Restore an archived team with `teams_restore` before restoring its projects. A handoff can include open tasks in an archived project if the recipient has project access. Links added through `relations_link` are for discovery. Each endpoint keeps its own permissions. [File access and reminders](automation.md) also depend on current visibility.

Access rules require `org:admin`. Pausing a feature hides its records from linked views. Work reports require both projects and tasks to be enabled.

## Task rules and reports

- Set `parent_ref` for a subtask, `depends_on` for prerequisites, and `collaborator_refs` for additional participants. Lists replace existing values. Subtasks and dependencies stay within one project and cannot form cycles.
- In **Today**, the list, board and 14-day timeline use the same filters. Use `start_on` for the first working day, or `null` to clear it. It cannot be later than the deadline in the task's timezone. A single date is a milestone. Undated work stays in the list and board.
- Set `due_date` to a local calendar date for all-day work or use `due_at` with an explicit offset. Timed deadlines are stored in UTC. The default `timezone` is `Asia/Ho_Chi_Minh`.
- Use `tasks_comment` with `note` and an optional stable `source` to avoid recording one contribution twice. `tasks_complete` leaves children unchanged.
- `reports_project`, `reports_team`, `reports_member` and `reports_overview` count visible, unarchived, non-cancelled leaf tasks. Completion is the share marked done. With no eligible leaves, progress is null. Blocked and overdue counts may overlap. `reports_render` produces a private text briefing from live data.
- `my_day` orders open assignments by deadline. All-day work sorts at the end of the day in its own time zone. Undated tasks come last. `needs_reassignment` identifies open assignments whose owner is inactive or has lost access to the task or its project.

## Daily check-in and handoff

Call `reports_render` with `view: "standup"` and an optional team, project or member filter. Use the caller's company and rights. The default report remains available. The standup orders open work by explicit blockers, missed deadlines, missing or unavailable owners, work holding others up, waiting work and remaining assignments. Within a group, deadlines and task references break ties. Pagination applies after ranking. `open_total` counts open rows including parents. Completion still counts leaves. Waiting and blocking counts may overlap with each other and with blocked or late work.

Each item includes the project, owner label, a next step and the visible open prerequisites and successors in the same project. The member filter keeps a visible dependency owned by another colleague. Closing one prerequisite does not complete the other task. Read names as data. In a group, send private details to the authorized requester only.

A nonempty `blocker` in `tasks_update` implies blocked unless an explicit incompatible state is supplied. Send `blocker: null` to resume and keep partial progress. Use `tasks_reopen` to restart completed work at zero. Partial progress cannot silently override a closed task. For duplicate titles, use the visible project, owner and deadline to ask for the intended work. For people, `members_find` accepts Vietnamese without accents and lists the teams the caller can see.

After a version conflict, fetch `tasks_get` again. Keep the intended changes and show any conflicting fields. Never replay a new edit with the old key. The web editor retains a draft in the open dialog and asks the editor to review or use the current version before saving. Closing the dialog discards the draft.

`members_reassign` transfers open tasks and active customer ownership together. A denial on any affected record for the acting administrator or new owner stops the handoff. Archived customers stay put. Removing a membership checks open ownership again at commit.
