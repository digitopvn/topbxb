# Sign in and connect an assistant

## Configure the installation

Set `PUBLIC_URL` to the canonical HTTPS origin, without a path. Use HTTP only for local development. Keep a unique, stable, random `AUTH_SECRET` of at least 32 characters in each environment's secret store. Changing it invalidates signed cookies and can make encrypted provider data unreadable.

Set `OWNER_EMAIL` for the initial owner. Everyone else needs an invitation or existing membership. For email codes, configure a verified sender and the deployment's [mail transport](../../src/email.ts). At the reverse proxy, strip incoming client IP headers and set `CF-Connecting-IP` from a verified source. Without a trusted address, sign-in rate limits can be shared across users.

Optional social sign-in requires a separate provider application per environment. Register the exact callback at the same origin as `PUBLIC_URL`.

| Provider | Server configuration                       | Callback path               |
| -------- | ------------------------------------------ | --------------------------- |
| Google   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `/api/auth/callback/google` |
| GitHub   | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | `/api/auth/callback/github` |

Open `/login` with the invited address. Google or GitHub joins your existing account when it reports the same address as verified. An unverified address never joins. You can also link a provider from `/organizations?manage=1`. Use the same page to switch companies in the browser. Each assistant connection keeps its own company.

## Language preference

Human-facing pages accept an explicit `?lang=vi` or `?lang=en`. A valid
explicit choice is remembered in a host-only `topbxb.lang` cookie for later
browser visits, including the redirects through sign-in and organization
selection. The account and Settings language links preserve the current page's
filters and hash. Unsupported values, signed links and non-page requests do
not replace the preference. This changes display language only; it does not
change organization, role, scopes or authorization. See the [personal space
and workspace interaction contract](personal.md) for the private account
controls and shared dialog boundary.

## Connect Dewee or another OAuth client

Point the client at `/mcp`. A first POST without an Origin header or a bearer token returns HTTP 401. Follow the `resource_metadata` URL from `WWW-Authenticate`. The MCP endpoint ignores browser cookies and rejects a foreign Origin. Discover the issuer through `/.well-known/oauth-protected-resource/mcp`, then load `/.well-known/oauth-authorization-server/api/auth`. Use its advertised registration, authorization, token and revocation URLs. The [client flow test](../../tests/auth-flow.test.ts) is an executable example of the public-client request and callback.

Register the exact HTTPS callback with `token_endpoint_auth_method=none`. A local CLI can register a loopback callback with `application_type=native`. Use authorization code with PKCE S256 and fresh state. Keep the same resource URL at authorization, code exchange and refresh. Choose `PUBLIC_URL` plus `/mcp` for an assistant or `/v1` for the REST API. Check the returned issuer and state before redeeming the code.

Start with `work:read`. Add only needed [scopes](../../src/auth/provider.ts). Request `offline_access` only for connections that should survive browser logout. Store the replacement refresh token after every refresh. Revoke it when disconnecting. Never put codes, signed URLs or tokens in chat, screenshots or logs.

The [hosted consent form](../../src/auth/hosted.ts) asks which company to authorize. [Access checks](../../src/auth/identity.ts) load the current membership and role on every request. Use an approved test account and an actual callback before enabling a new client or identity provider for a team.

## Sign in with the CLI

Set `TOPBXB_URL` to the installation's origin, run `topbxb login` and approve the company in the browser. Use `topbxb whoami` to confirm the result. For read-only access, use `topbxb login --scope work:read`. For administration include `org:admin` in the requested scopes. The CLI requests offline access to avoid asking you to sign in for each operation.

The [CLI](../../scripts/topbxb-oauth.mjs) saves credentials in an origin-specific file under `$XDG_CONFIG_HOME/topbxb` or `~/.config/topbxb`, with owner-only file permissions on Unix. Protect this directory like any other credential store. `topbxb logout` revokes the saved login and removes its file. On a headless machine use a scoped `TOPBXB_TOKEN` from your secret manager. This variable takes precedence and remains set after logout.

Open `/connections` to disconnect an app from the selected company. Changing the approved scopes or resource for the same client and company retires the previous grant, including unredeemed codes. Connections for other companies remain separate.
