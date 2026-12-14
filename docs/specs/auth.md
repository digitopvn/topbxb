# Sign in and connect an assistant

## Configure the installation

Set `PUBLIC_URL` to the canonical HTTPS origin, without a path. Use HTTP only for local development. Keep a unique, stable, random `AUTH_SECRET` of at least 32 characters in each environment's secret store. Changing it invalidates signed cookies and can make encrypted provider data unreadable.

Set `OWNER_EMAIL` for the initial owner. Everyone else needs an invitation or existing membership. For email codes, configure a verified sender and the deployment's [mail transport](../../src/email.ts). At the reverse proxy, strip incoming client IP headers and set `CF-Connecting-IP` from a verified source. Without a trusted address, sign-in rate limits can be shared across users.

Optional social sign-in requires a separate provider application per environment. Register the exact callback at the same origin as `PUBLIC_URL`.

| Provider | Server configuration                       | Callback path               |
| -------- | ------------------------------------------ | --------------------------- |
| Google   | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | `/api/auth/callback/google` |
| GitHub   | `GITHUB_CLIENT_ID`, `GITHUB_CLIENT_SECRET` | `/api/auth/callback/github` |

Open `/login` with the invited address. If you already use a different sign-in method, sign in first and link the provider from `/organizations?manage=1`. Matching email addresses alone do not link two providers. Use the same page to switch companies in the browser. Each assistant connection keeps its own company.

## Connect Dewee or another OAuth client

Point the client at `/mcp`. Discover the issuer through `/.well-known/oauth-protected-resource/mcp`, then load `/.well-known/oauth-authorization-server/api/auth`. Use its advertised registration, authorization, token and revocation URLs. The [client flow test](../../tests/auth-flow.test.ts) is an executable example of the public-client request and callback.

Register the exact HTTPS callback with `token_endpoint_auth_method=none`. A local CLI can register a loopback callback with `application_type=native`. Use authorization code with PKCE S256 and fresh state. Keep the same resource URL at authorization, code exchange and refresh. Choose `PUBLIC_URL` plus `/mcp` for an assistant or `/v1` for the REST API. Check the returned issuer and state before redeeming the code.

Start with `work:read`. Add only needed [scopes](../../src/auth/provider.ts). Request `offline_access` only for connections that should survive browser logout. Store the replacement refresh token after every refresh. Revoke it when disconnecting. Never put codes, signed URLs or tokens in chat, screenshots or logs.

The [hosted consent form](../../src/auth/hosted.ts) asks which company to authorize. [Access checks](../../src/auth/identity.ts) load the current membership and role on every request. Use an approved test account and an actual callback before enabling a new client or identity provider for a team.
