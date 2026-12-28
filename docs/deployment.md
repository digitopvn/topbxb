# Deployment and recovery

Choose one active installation. Both runtimes use the same [migrations](../migrations) and [service](../src/app.ts). They have separate databases and file stores. Never point two schedulers at independent copies of live work.

## Cloudflare

Use Node 24, pnpm 10.27.0 and a current Wrangler CLI. Confirm the account with `wrangler whoami`. Use a dedicated verified [Email Service](https://developers.cloudflare.com/email-service/) sending domain. Keep the bucket private.

```sh
pnpm install --frozen-lockfile
pnpm typecheck
pnpm build
cp wrangler.example.jsonc wrangler.jsonc
wrangler d1 create topbxb
wrangler r2 bucket create topbxb-files
```

In the untracked `wrangler.jsonc` set the returned D1 database ID, canonical HTTPS `PUBLIC_URL` without a trailing slash, and `EMAIL_FROM` on the verified domain. Set the Worker name and route for that origin. Review `DB`, `FILES`, `EMAIL`, the minute cron and compatibility settings in [the template](../wrangler.example.jsonc). The template uses the prebuilt Worker bundle. Rebuild after code changes.

```sh
wrangler d1 migrations list topbxb --remote
wrangler d1 migrations apply topbxb --remote
wrangler secret put AUTH_SECRET
wrangler secret put OWNER_EMAIL
wrangler deploy
```

On first use let Wrangler create the named Worker when prompted to install its secrets. Use a stable, unique random secret with at least 32 characters and an owner mailbox that can receive codes. Protect the secret separately from backups. Configure the custom domain in Workers if the route is managed in the dashboard. Confirm both public discovery documents name the canonical origin. For existing installs take a [Time Travel](https://developers.cloudflare.com/d1/reference/time-travel/) bookmark and a private object backup before changes. Check applied migrations against the current release before upgrading. Never reapply schema files from an earlier manual bootstrap. Before applying [migration 0028](../migrations/0028-personal-space.sql), back up the database and the private objects together. Include every R2 object referenced by `personal_documents.object_key` under its exact key; a D1 bookmark or database snapshot does not restore R2 objects. Rehearse the migration and a matching object restore on an isolated copy, then verify personal profile, note and document access before resuming writes.

Use [provider-specific credentials](specs/auth.md) for social sign-in and the [private destination configuration](specs/automation.md) for Dewee. Keep them in the secret store. Feature overrides belong in the database. The first owner signs in at `/login`, creates or selects an organization and invites the team. Members choose email or an approved private route from a direct conversation; they do not need deployment access to opt in or pause reminders.

## Versions

[The release workflow](../.github/workflows/release.yml) publishes GitHub Releases and deploys nothing. A push to `dev` publishes a beta when it contains a feature, fix or performance change. A push to `main` publishes the version in `package.json` once. Before merging to `main`, wait until the latest `dev` release run has succeeded, run the full suite locally and set that version in `package.json`, the health response and the MCP server names. Notes come from conventional commit titles, so squash-merge with a clear title. Never put `[skip ci]` in a merge title or body on either branch, because GitHub then skips the release. If that happens, start the workflow by hand. Move the `CHANGELOG.md` entries under the new version after a stable release. Bring a fix made directly on `main` back into `dev`. Preview the next release with `node scripts/release.mjs beta`.

## Docker on a VPS

Set a private `.env` file with `PUBLIC_URL`, `OWNER_EMAIL`, `AUTH_SECRET`, `SMTP_URL` and `EMAIL_FROM`. Use authenticated SMTP with TLS. Restrict the file to its owner. See the [Compose service](../compose.yaml) for the persistent volume and loopback binding.

```sh
docker compose up -d --build
docker compose ps
curl --fail http://127.0.0.1:8787/health
```

Terminate HTTPS at a reverse proxy for the configured origin. Preserve authorization, origin and MCP headers. Replace untrusted client address headers with the verified client address. Allow streaming and 25 MiB file transfers. Enforce limits there too. The Node process applies migrations at startup and runs scheduled work. Use one replica. Preserve `/data/topbxb.sqlite`, its sidecars and `/data/files` together. Stop writes and take a consistent snapshot of the volume before upgrades. Do not remove the volume on restart.

## Upgrade from 0.1

Apply every additive [migration](../migrations) in order before starting the new runtime. Record a D1 recovery bookmark and the previous Worker version first. On Docker, stop writes and snapshot the data volume before replacement. Keep R2 or volume file history with the corresponding database backup. Never run both schedulers against separate writable copies.

An installation serving the personal space must have [migration 0028](../migrations/0028-personal-space.sql) applied before the new runtime accepts personal
requests. Treat its three tables and the private document objects as one
upgrade unit: apply the schema in order, preserve the `object_key` values and
matching objects, and verify a document download from the isolated rehearsal
before switching the live installation. Restoring only the database can leave
personal document metadata pointing at missing files.

Rehearse on an isolated copy. Verify foreign keys and that a pre-existing task with a null start date still opens. Preserve secrets, the verified email sender, origin, database, bucket and cron binding. Pause the scheduler **before** rolling back to any version older than 0.2.2. Older runtimes cannot see a private channel selection and may send an email or use an outdated destination. Keep the destination and private route tables. Reconcile receipts before resuming a compatible release. Leave additive schema in place. Restoring an old database can discard intervening work.

The free chat in the Ask Dewee panel uses a Dewee [website chat](https://github.com/nextlevelbuilder/dewee-webchat) integration that allows signed-in visitors, with `PUBLIC_URL` as its allowed site, and an identity application created by `dewee identity setup --name topbxb --issuer <PUBLIC_URL origin>`. Set `DEWEE_CCP_CHAT_URL` and `DEWEE_WEBCHAT_INTEGRATION_ID` from the integration page, and keep `DEWEE_WEBCHAT_INTEGRATION_SECRET`, `DEWEE_WEBCHAT_SECRET` (at least 32 random bytes), `DEWEE_IDENTITY_APP_ID` and `DEWEE_IDENTITY_ASSERTION_SECRET` in the secret store. The chat stays hidden until all six are set. Dewee receives an opaque ID per person and company, never an email address. Signing out asks Dewee to end the identity session; if that call cannot be made, the session is unusable without the sign-in cookie and expires by itself.

For [personal chat delivery](specs/automation.md), configure the HTTPS origin of the Gateway that runs the channel worker as `DEWEE_REMINDER_ORIGIN`. Use a dedicated deployment secret named `DEWEE_REMINDER_KEY`. Keep the same key across restarts and restores. Configure the Gateway first, then confirm each company from the original private conversation. A public health check alone does not establish a usable route.

## Verify and operate

1. Check `/health`, `/login`, `/.well-known/oauth-protected-resource/mcp` and `/.well-known/oauth-authorization-server/api/auth`. A call without credentials to `/mcp` should request authorization. Sign in using a real invited mailbox. Confirm the sender, code receipt and selected company.
2. Use two isolated organizations. Create a team, customer, project and subtask. Update progress from an authorized member. Confirm another company cannot retrieve that record or download its file. Retry a write with the same key and verify one result.
3. Run the [agent checks](specs/agents.md), a private upload and CSV reconciliation. Confirm a scheduled export completes and the private download works. Configure and approve a private route, choose it in a member's private session, verify the transport receipt, then pause, restart and check for duplicates before onboarding.
4. Review the Worker logs or `docker compose logs` by trace ID. Administrators can use `activity_list`. Check `deliveries_status` for receipts. Treat queued, accepted and recipient-confirmed as distinct states. Investigate failed scheduled events, persistent 5xx responses and unexpected access denials. Never paste payloads or credentials in an issue.

## Recover

Pause the affected feature with `features_set` or pause an individual schedule. Stop the scheduler and block writes before restoring data. Record the version, restore point and outstanding delivery IDs. Roll back the Worker version or run the prior image only with a compatible schema. Keep the latest snapshot available.

Restore a backup to an isolated copy first. Disable external delivery there. Verify foreign keys, memberships, sample reports, file digests and access from each company. Reconcile post-backup writes and external sends before switching back. A D1 restore does not restore R2 objects. Restore matching object versions from private backups. On Docker restore the volume while the service is stopped. Resume one scheduler only after checking for pending duplicates. Record the recovery time and last recovered write on the release issue.

From the repository root, rehearse the Docker storage recovery on disposable SQLite and files fixtures with Node 24 after installing dependencies.

```sh
pnpm exec tsx --test tests/restore-drill.ts
```

The drill upgrades an older database with the current migration files, snapshots and restores both stores, then checks task dates, private attachment bytes, access from both companies, paused reminders, delivery receipts and a new write. It cleans up its temporary copy and runs without a scheduler or delivery credentials. Rehearse D1 and R2 recovery separately.
