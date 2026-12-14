# Private reminders, attachments and CSV

[Sign in](auth.md) to the right organization first. The [tool registry](../../src/automation/index.ts) owns input schemas. Metadata operations use the same tools as the CLI and MCP. Binary transfers need an authenticated session or a token for the REST resource, even if an assistant obtained the path.

## Reminders

Run [the scheduler](../../src/automation/scheduler.ts) every minute and keep one active installation when moving data between machines. Email reminders need the configured [mail transport](../../src/email.ts); private chat reminders additionally need a verified, approved route. Reminders are off until the member starts them with `schedules_set` using `work:write`. In a private conversation, the agent should read `schedules_list` and `delivery_targets_list`, let the member choose a destination, then set the schedule. Empty arguments select the Vietnam workweek with a morning brief at 08:30 and quiet hours from 18:30 to 08:00. Use `schedules_workday` to include a weekend event. Timed tasks qualify in the two hours before the deadline and once overdue. An all-day task becomes overdue on the next calendar day in its own time zone.

The member chooses email or one currently approved private chat route with `delivery_targets_choose`. Use `reminders_snooze` for one task and `schedules_pause` to opt out for one person; an administrator can use the organization's `schedules` feature switch for everyone. Inspect your own `deliveries_status` with `work:read`. An accepted message has a gateway or email transport receipt; it does not prove that the recipient read it. Reconcile unknown outcomes with the provider before sending again.

**Optional private chat delivery.** Use a dedicated Standard message webhook in the correct Dewee workspace. The operator must verify the channel instance and private conversation for each person, including after restart. Leave ambiguous destinations and group conversations unconfigured. The [dispatcher](../../src/automation/dispatch.ts) expects a secret named `DEWEE_DESTINATIONS` keyed first by organization and then by member. The current shape may name `dewee`, `zalo_personal` and `discord` routes under that member; each route has `kind` set to `dm`, an HTTPS `url` ending in `/v1/webhooks/message`, `channel`, `chatId` and a bearer `token`. A bare route object remains the legacy alias for `dewee` during upgrade. Configure the secret in the deployment secret store. Keep credentials out of tool arguments, URLs and logs.

An organization administrator with `org:admin` must approve each named route with `delivery_targets_set` using `member_email`, `channel` and `enabled`. Omitting `channel` keeps the legacy `dewee` approval behavior. Reapprove after any endpoint or peer change. A missing or unapproved route uses connected email when available. The same fallback applies to a definitive webhook refusal; a timeout or interrupted request stays `unknown` and never triggers a second channel. A route configuration and a transport receipt are not proof of external acceptance, so check the intended private conversation before relying on it.

## Files

Keep the `FILES` bucket private. Use `work:write` and call `files_prepare_upload` with the source `kind`, its `ref`, file `name`, `mime`, byte `size` and hexadecimal `sha256`. PUT the raw bytes to the returned `upload_path` with the matching Content-Type, then call `files_finalize` with `file_ref` before expiry. Uploads have a 25 MiB limit. Use `version_of` to keep a previous version. See [allowed content types](../../src/automation/files.ts).

With `work:read`, use `files_list`, then `files_open` and GET the returned `download_path`. A second link helps discovery for people who already have source access. Losing that access also blocks old paths. A downloaded copy remains outside TOPBXB's control.

Open **Files** on a customer, project or task. `files_list` returns `can_upload` and `can_version` for this caller. Only the original uploader with current write rights can create a version from the original record. A secondary link grants no extra rights. Close Files to return to an unfinished task form.

## Import and reconcile

Use **Import / export CSV** in Customers or Customer care. Choose a stable source name, download the header template, check the preview totals, then confirm once. Reuse the source when continuing the same import. The export includes fields for review and has a different schema from the template.

Only owners or admins with `org:admin` can import or export. Back up live data before a batch. Use `imports_template` for each [CSV format](../../src/automation/csv-rows.ts) in order. Members become pending member invitations without outgoing email. Invitees must sign in before receiving assignments. Create teams separately.

Pass `kind`, a stable `source` and UTF-8 `csv` to `imports_preview` privately, up to 25 data rows per batch. Keep each `external_id` unique within the source and kind. Leads and customers share the same keys. A reference such as `@p1` selects a previously imported project from that source. Put parents above subtasks. Check row errors and counts before passing the returned `job_ref` and `digest` to `imports_apply` within one hour. Replaying identical rows skips them. Changed source rows need reconciliation. Use `jobs_get` to inspect counts and `jobs_cancel` for an unapplied preview. Applied batches retain their source mapping for reconciliation. There is no automatic rollback.

For prospects, choose `kind` **leads** with both `crm` and `customers` enabled. The lead template adds two columns to the existing customer template. Enter the acquisition channel in `lead_source` (defaults to `direct`) and an optional follow-up date in `next_on` (YYYY-MM-DD). Put the planned action in `next_step`. Keep the batch `source` stable even if the acquisition channel changes.

Each new prospect starts at `new` with a history entry. Use `crm_update` on that record to convert it. Projects and relations still resolve its original `@external_id`. A **leads** export shows visible, unarchived prospects in `new`, `contacted` or `qualified`, with their current stage, acquisition channel and follow-up date. The **customers** export still covers all visible, unarchived customer records, including converted leads.

Call `exports_create` with `kind`, then GET the private `download_path` within one hour. Follow `next_offset` as the next `offset` for larger exports. Keep records stable while reconciling pages. Compare the returned `revision` for customers and leads on each page. Discard earlier pages and restart if it changes. A revision is a change signal, not a persistent snapshot. Changed rows or permissions can invalidate the download. Generate a fresh export in that case. The [export columns](../../src/automation/csv-export.ts) include reporting fields and protect spreadsheet cells from formula interpretation. Use the import template for a new import.
