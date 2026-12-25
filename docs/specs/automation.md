# Private reminders, attachments and CSV

[Sign in](auth.md) to the right organization first. The [tool registry](../../src/automation/index.ts) owns input schemas. Metadata operations use the same tools as the CLI and MCP. Binary transfers need an authenticated session or a token for the REST resource, even if an assistant obtained the path.

## Reminders

Run [the scheduler](../../src/automation/scheduler.ts) every minute and keep one active installation when moving data between machines. Email reminders need the configured [mail transport](../../src/email.ts); private chat reminders additionally need a verified, approved route. Reminders are off until the member starts them with `schedules_set` using `work:write`. In a private conversation, the agent should read `schedules_list` and `delivery_targets_list`, let the member choose a destination, then set the schedule. Empty arguments select the Vietnam workweek with a morning brief at 08:30 and quiet hours from 18:30 to 08:00. Use `schedules_workday` to include a weekend event. Timed tasks qualify in the two hours before the deadline and once overdue. An all-day task becomes overdue on the next calendar day in its own time zone.

The member chooses email or one currently approved private chat route with `delivery_targets_choose`. Use `reminders_snooze` for one task and `schedules_pause` to opt out for one person; an administrator can use the organization's `schedules` feature switch for everyone. Inspect your own `deliveries_status` with `work:read`, or the recent list in **Settings**. An accepted message has a gateway or email transport receipt; it does not prove that the recipient read it. Reconcile unknown outcomes with the provider before sending again.

### Reply to a reminder

In the same private conversation, check the active company with `whoami`. Request `deliveries_status` with `include_task: true` using personal authorization. Only accepted, single-task deliveries can include current task information. The task must still be open, visible and assigned to the caller in this company. A brief has no single reply target. Match the company, quoted message, project and title. Ask which task the member means if the context is ambiguous. Use `tasks_get` and the latest version before a change. A delivery receipt never authorizes a write.

For silence, use `reminders_snooze` with a task and a future `until` including the time offset. To request a single repeat, also set `remind: true`. The member needs an active schedule and a working destination. The next eligible scheduler run follows quiet hours, weekend rules and the current assignment. A new request replaces the old one. Closing, archiving or handing off the task retires the request. Deadline changes respect the mute period. An explicit repeat inside an upcoming or overdue window also satisfies the matching deadline reminder. A late receipt from a previous attempt cannot cancel the repeat. The daily digest remains a separate summary. A dedicated repeat stays tied to the chosen destination. No one needs to re-enable existing schedules.

A repeat requested after a failed or uncertain attempt is a separate occurrence. Preserve the older receipt for reconciliation. A timeout on the new request still requires checking the delivery status before retry. The [migration](../../migrations/0020-reminder-followups.sql) leaves old mute-only settings intact. Background agents still get only progress and state. The actual project name and task title appear in the member's private message.

### Connect your own Dewee chat

Set `DEWEE_CCP_URL` on the **Dewee Gateway** to the public HTTPS origin of the customer app. The runtime tenant must have one active customer workspace binding. Wait for Discord to come online after restart. A successful personal `whoami` proves access to the service. The member still verifies the destination from the original direct conversation. No manual contact merge or shared key is needed.

When registration fails, `CONNECT_REQUIRED` means the caller lacks a personal offer. Check the deployed settings for `REMINDER_NOT_CONFIGURED`. For `REMINDER_GATEWAY_UNREACHABLE`, `REMINDER_GATEWAY_REFUSED` or `REMINDER_INVALID_RESPONSE`, inspect the current route before retrying. A refusal may include the HTTP status. Both delivery paths reject redirects without forwarding credentials. Provider text and credentials stay private.

1. Sign in to the intended company through personal OAuth with `work:read work:write`. In a verified Discord, Telegram or Zalo Personal direct message, ask “Connect TOPBXB reminders here.” The assistant calls `reminders_connect` with no arguments. A shared key, browser session or ordinary CLI request cannot enroll a chat.
2. Check the company and channel. Type the exact confirmation shown in that same conversation, such as `reminders confirm <code>`, or confirm in Dewee. Only the member should do this. If you lost the confirmation message, type `reminders list` or `nhắc việc danh sách` in that same private chat to recover the current offer. An offer leaves existing delivery unchanged.
3. Ask “Start reminders on my confirmed Discord chat.” This uses the current confirmed destination for that company and platform, even if you ask from a different conversation. After confirmation, use `schedules_set` with `private_channel` set to `discord`, `telegram` or `zalo_personal`. This saves the schedule and the confirmed personal destination together. Use the member’s existing hours or the defaults. A pending replacement, a paused or missing connection, and a same-named webhook cannot activate this option. Omitting the field preserves the destination. To change only the destination, use **Settings** or `delivery_targets_choose`. Use the returned time zone, brief time, quiet hours, weekend choice and effective channel to confirm the saved schedule in one reply. After a lost response, retry with the same idempotency key. If you receive a replay receipt, use `schedules_list` to read the current settings. A paused chat cannot receive reminders even when the schedule is on. Each alert names its company.
4. Pause the schedule to stop all reminders for this company. To remove a personal channel and its pending offer, choose **Disconnect** or use `reminders_unlink` with `channel`. If Dewee cannot confirm removal, TOPBXB stops sending locally and you can retry the disconnect. Deactivating a membership clears that member’s local routes.

When you resume a paused channel in Dewee, the next scheduled reminder checks its status automatically. A selected personal route never falls back to email or another chat. A refusal stops that attempt. The scheduler retries with the same delivery ID only when the Gateway confirms it did not attempt a send, either due to a rate limit or because another worker owns the channel. A lost response, other server error or mismatched receipt leaves the delivery `unknown`. To change destinations, select another confirmed channel or email explicitly.

**Deployment.** Back up the database and apply [the private route migration](../../migrations/0017-private-reminder-routes.sql). Configure `DEWEE_REMINDER_ORIGIN` as the trusted Gateway HTTPS origin only. Store a dedicated random `DEWEE_REMINDER_KEY` of at least 32 characters in the deployment secret store. Keep it stable and separate from the database backup. Changing the origin, installation URL or key makes saved credentials unusable. Restore the original settings or reconnect affected channels. No per-person webhook configuration is required.

The [Gateway client](../../src/automation/private-gateway.ts) accepts the service credential only in the authenticated MCP request metadata under `sh.dewee/privateReminder`. It posts to the fixed `/v1/private-reminders/` routes without redirects. The binding is the SHA-256 digest of the JSON array of installation URL, company ID and member ID. AES-GCM binds stored credentials to the origin, binding, channel and route reference. Tool results and audit events omit the credential. Company labels keep up to 80 Unicode characters, with unsupported symbols replaced by spaces. A name consisting only of unsupported symbols displays as TOPBXB. The label never determines the company binding. Messages allow 1,800 characters.

When the origin has multiple replicas, route requests to the channel worker. A replica without the channel lease may explicitly decline a request before touching a delivery by returning HTTP 503 with `Dewee-Delivery-State: not-attempted`. Control requests have up to three attempts within one ten-second deadline. A declined delivery returns to the scheduler. Before sending with the same delivery ID, the scheduler rechecks membership, task visibility, pause state and destination. A plain 503 after a send is still an unknown outcome. Do not replay it.

### Agent review via MCP Events

Starting in 0.3.0, a member who has already chosen a verified Dewee DM can receive a progress question with a deadline reminder or morning brief. Ask in that DM to inspect `schedules_list` (`agent_review`), pause reminders or snooze one task. Personal OAuth grants and the normal `/mcp` tools stay unchanged.

**Operator setup for each verified destination**

1. Back up the database, apply [migration 0018](../../migrations/0018-reminder-wake.sql) and [migration 0019](../../migrations/0019-reminder-check-version.sql) and deploy the service. Confirm the member is active and the selected destination is the exact active private route. Never look up a destination by display name alone.
2. Create a separate Streamable HTTP connection at `/mcp/reminders`. Generate a service bearer with prefix `tbw_` followed by 32 cryptographically random bytes encoded as lowercase hex. Store it only in the encrypted MCP credential store. Insert the SHA-256 hex digest of the entire bearer, the verified `route_ref` and UTC `created_at` in `reminder_wake_connections`. Leave `armed_at` null during setup. Keep secrets out of chat, arguments, logs and source control.
3. Grant only `reminder_check` and `reminder_notify` to a dedicated agent for this connection. Subscribe to `reminder.due` using [MCP Events](https://modelcontextprotocol.io/extensions/events/overview) polling, with `reminder_id` as the subject. Create an enabled agent-run rule with a separate session per occurrence and no automatic reply destination. Confirm the initial poll persisted a cursor. The first poll starts at the current end of the feed.
4. Set `armed_at` to the current UTC timestamp for this connection and confirm the row is in `active_reminder_wakes`. Verify one eligible task through the event, run, progress check, provider receipt and the original private conversation. Repeat independently for each company.

The event carries an opaque reminder ID. Have the agent call `reminder_check` with that ID. For `ready`, use the returned revision in `reminder_notify`. Since 0.3.1 this is a short version such as `v1` scoped to the event. The full fingerprint stays server-side to avoid client secret redaction. Choose `unblock` for blocked work, `reschedule` for overdue work, `finish` when nearly done, or `progress` otherwise. Recheck once for `stale` and stop for other outcomes. The model sees counts, state and progress. TOPBXB checks live eligibility again, supplies the text and selects the original verified private destination.

**Recovery and rollback**

Inspect `deliveries_status` for the agent check time, action and transport result. If the agent does not claim the reminder within five minutes, the scheduler can send a basic reminder after rechecking the same destination. An uncertain send stays unknown pending reconciliation. The scheduler prunes finished event records seven days after expiry. Delivery history still prevents replay.

Clear `armed_at` to return new occurrences to ordinary delivery. Disable the associated rule and source, then remove the connection and revoke its credential to retire it. Pause the schedule first to stop all reminders. A replacement chat requires a new connection.

### Existing administrator-managed webhooks

Use a dedicated Standard message webhook in the correct Dewee workspace. The operator must verify the channel instance and private conversation for each person, including after restart. Leave ambiguous destinations and group conversations unconfigured. The [dispatcher](../../src/automation/dispatch.ts) expects a secret named `DEWEE_DESTINATIONS` keyed first by organization and then by member. The current shape may name `dewee`, `zalo_personal` and `discord` routes under that member; each route has `kind` set to `dm`, an HTTPS `url` ending in `/v1/webhooks/message`, `channel`, `chatId` and a bearer `token`. A bare route object remains the legacy alias for `dewee` during upgrade. Configure the secret in the deployment secret store. Keep credentials out of tool arguments, URLs and logs.

An organization administrator with `org:admin` must approve each named route with `delivery_targets_set` using `member_email`, `channel` and `enabled`. Omitting `channel` keeps the legacy `dewee` approval behavior. Reapprove after any endpoint or peer change. A missing or unapproved route uses connected email when available. The same fallback applies to a definitive webhook refusal; a timeout or interrupted request stays `unknown` and never triggers a second channel. A route configuration and a transport receipt are not proof of external acceptance, so check the intended private conversation before relying on it.

## Group reminders

An owner or admin can let one Zalo group or Discord channel receive a daily digest of chosen projects ([ADR 0008](../adr/0008-group-audience.md)). The scheduler reads with that company grant. No member's permission or personal link is used.

1. **Operator.** Create a message webhook in the Dewee workspace for the channel instance, verify the group's chat ID, and add it to the deployment secret `DEWEE_GROUPS`, keyed by organization ID and then by a short name people recognize: `{"<org>":{"production":{"url":"https://…/v1/webhooks/message","token":"…","channel":"…","chatId":"…","kind":"group"}}}`. Keep it out of tool arguments, logs and source control. A Dewee gateway must accept `peer_kind` on that webhook; an older one can address a quiet Zalo group as a direct chat.
2. **Admin.** In a private conversation, call `group_reminders_list`, check `group_reminders_preview` with the chosen projects, then `group_reminders_set`. Everyone in that chat can read the digest.
3. **Delivery.** One digest per group and local day, within four hours of `brief_at` (08:30 Vietnam time by default), weekdays unless `weekends` is on. It lists project and task names, assignee names, deadlines, blocked state and counts. A group with nothing open gets nothing. A timeout is recorded `unknown` and never replayed; there is no email fallback.
4. **Stop.** `group_reminders_remove` withdraws the grant. Pausing `schedules`, `projects` or `tasks` also stops it. Changing the chat or gateway URL in the secret requires a new approval.

Back up the database and apply [migration 0026](../../migrations/0026-group-reminders.sql) before deploying.

## Files

Keep the `FILES` bucket private. Use `work:write` and call `files_prepare_upload` with the source `kind`, its `ref`, file `name`, `mime`, byte `size` and hexadecimal `sha256`. PUT the raw bytes to the returned `upload_path` with the matching Content-Type, then call `files_finalize` with `file_ref` before expiry. Uploads have a 25 MiB limit. Use `version_of` to keep a previous version. Word, Excel and PowerPoint files need the matching extension and are checked for the main part of that format. A VBA project under its usual name is refused; this is not a malware scan. See [allowed content types](../../src/automation/files.ts).

With `work:read`, use `files_list`, then `files_open` and GET the returned `download_path`. A second link helps discovery for people who already have source access. Losing that access also blocks old paths. A downloaded copy remains outside TOPBXB's control.

### Files for chat agents

An MCP token cannot call `/v1`. Back up the database and apply [migration 0027](../../migrations/0027-download-grants.sql) before deploying. A client that declares `download` under the [`io.modelcontextprotocol/files` extension](https://github.com/modelcontextprotocol/experimental-ext-file-uploads/blob/main/specification/draft/file-uploads.md) on a call also gets a download target in the result `_meta` of `files_open` and `exports_create`. The link is the credential: it lives ten minutes, only its hash is stored, and fetching it rechecks the connection that asked, membership, the feature and record access. Do not log it. Platform request logs can record full URLs, so check them after a deploy and turn off invocation logs if the link shows. See [the implementation](../../src/automation/downloads.ts). The extension is a draft, so expect its shape to change.

Open **Files** on a customer, project or task. `files_list` returns `can_upload` and `can_version` for this caller. Only the original uploader with current write rights can create a version from the original record. A secondary link grants no extra rights. Close Files to return to an unfinished task form.

## Import and reconcile

Use **Import / export CSV** in Customers or Customer care. The dialog has four steps, and nothing is written before the last one.

1. **Choose a file.** Keep the same source name when continuing an import. Commas, semicolons and tabs are accepted. Customers, leads and members take up to 100 rows, which the dialog sends in batches of 25. Other kinds take 25.
2. **Match columns.** Common Vietnamese and English headings are matched for you. The server still receives the template columns.
3. **Preview.** The dialog counts new rows, rows already imported from this source and rows to fix. Rows the server refuses are set aside and can be downloaded with the reason. The rest are checked again.
4. **Apply.** Each batch keeps one idempotency key. After a lost response, **Check and continue** reads `jobs_get` before any retry. Reopening the dialog in the same browser tab offers the same check.

Rows are recognized by `external_id` within a source, not by phone number or email. The export includes fields for review and has a different schema from the template.

Only owners or admins with `org:admin` can import or export. Back up live data before a batch. Use `imports_template` for each [CSV format](../../src/automation/csv-rows.ts) in order. Members become pending member invitations without outgoing email. Invitees must sign in before receiving assignments. Create teams separately.

Pass `kind`, a stable `source` and UTF-8 `csv` to `imports_preview` privately, up to 25 data rows per batch. Keep each `external_id` unique within the source and kind. Leads and customers share the same keys. A reference such as `@p1` selects a previously imported project from that source. Put parents above subtasks. `skipped_rows` lists the file rows that were already imported. Check row errors and counts before passing the returned `job_ref` and `digest` to `imports_apply` within one hour. Replaying identical rows skips them. Changed source rows need reconciliation. Use `jobs_get` to inspect counts and `jobs_cancel` for an unapplied preview. Applied batches retain their source mapping for reconciliation. There is no automatic rollback.

For prospects, choose `kind` **leads** with both `crm` and `customers` enabled. The lead template adds two columns to the existing customer template. Enter the acquisition channel in `lead_source` (defaults to `direct`) and an optional follow-up date in `next_on` (YYYY-MM-DD). Put the planned action in `next_step`. Keep the batch `source` stable even if the acquisition channel changes.

Each new prospect starts at `new` with a history entry. Use `crm_update` on that record to convert it. Projects and relations still resolve its original `@external_id`. A **leads** export shows visible, unarchived prospects in `new`, `contacted` or `qualified`, with their current stage, acquisition channel and follow-up date. The **customers** export still covers all visible, unarchived customer records, including converted leads.

Call `exports_create` with `kind`, then GET the private `download_path` within one hour. Follow `next_offset` as the next `offset` for larger exports. Keep records stable while reconciling pages. Compare the returned `revision` for customers and leads on each page. Discard earlier pages and restart if it changes. A revision is a change signal, not a persistent snapshot. Changed rows or permissions can invalidate the download. Generate a fresh export in that case. The [export columns](../../src/automation/csv-export.ts) include reporting fields and protect spreadsheet cells from formula interpretation. Use the import template for a new import.
