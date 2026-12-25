import { betterAuth } from 'better-auth'
import { emailOTP } from 'better-auth/plugins/email-otp'
import { oauthProvider } from '@better-auth/oauth-provider'
import { AppError, digest, type Env } from '../shared.js'
import { sendEmail } from '../email.js'

export const scopes = ['work:read', 'work:write', 'org:admin', 'events:read', 'offline_access']
export const origin = (env: Env) => new URL(env.PUBLIC_URL).origin

async function eligible(env: Env, email: string) {
  if (env.OWNER_EMAIL?.trim().toLowerCase() === email.toLowerCase()) return true
  return !!(await env.DB.prepare(
    `SELECT 1 FROM users u JOIN memberships m ON m.user_id=u.id
    WHERE u.email=? AND m.active=1 UNION ALL SELECT 1 FROM invites WHERE email=? AND expires_at>? LIMIT 1`,
  )
    .bind(email, email, new Date().toISOString())
    .first())
}

export function providers(env: Env) {
  const google = env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET
  const github = env.GITHUB_CLIENT_ID && env.GITHUB_CLIENT_SECRET
  return {
    ...(google && { google: { clientId: env.GOOGLE_CLIENT_ID!, clientSecret: google } }),
    ...(github && { github: { clientId: env.GITHUB_CLIENT_ID!, clientSecret: github } }),
  }
}

// The organization choice lives only for this consent request, never on a shared provider instance.
export function provider(env: Env, choice?: { authId: string; orgId: string }) {
  if (!env.AUTH_SECRET || env.AUTH_SECRET.length < 32)
    throw new AppError('AUTH_UNAVAILABLE', 'Configure a signing secret before using login.', 503)
  const baseURL = origin(env)
  const resources = [baseURL + '/mcp', baseURL + '/v1']
  return betterAuth({
    appName: 'TOPBXB',
    baseURL,
    database: env.DB,
    secret: env.AUTH_SECRET,
    logger: { disabled: true },
    rateLimit: { enabled: true, storage: 'database' },
    advanced: { ipAddress: { ipAddressHeaders: ['cf-connecting-ip'] } },
    // Google or GitHub joins the existing account with the same address, only when that provider
    // verified the address. No provider is trusted without that check.
    account: { accountLinking: { enabled: true }, encryptOAuthTokens: true },
    socialProviders: providers(env),
    databaseHooks: {
      user: {
        create: {
          before: async (user) => {
            if (!user.emailVerified || !(await eligible(env, user.email))) return false
          },
        },
      },
    },
    onAPIError: { errorURL: baseURL + '/login?failed=1' },
    plugins: [
      emailOTP({
        expiresIn: 600,
        allowedAttempts: 5,
        rateLimit: { window: 60, max: 5 },
        storeOTP: { hash: (code) => digest(env.AUTH_SECRET + ':otp:' + code) },
        async sendVerificationOTP({ email, otp }, ctx) {
          if (!(await eligible(env, email))) return
          const vi = !ctx?.headers?.get('accept-language')?.toLowerCase().startsWith('en')
          const subject = vi ? 'Mã đăng nhập TOPBXB' : 'Your TOPBXB sign-in code'
          const body = vi
            ? `Mã đăng nhập của bạn là ${otp}. Mã hết hạn sau 10 phút. Không chia sẻ mã này.`
            : `Your sign-in code is ${otp}. It expires in 10 minutes. Never share this code.`
          await sendEmail(env, email, subject, body)
        },
      }),
      oauthProvider({
        disableJwtPlugin: true,
        allowDynamicClientRegistration: true,
        allowUnauthenticatedClientRegistration: true,
        grantTypes: ['authorization_code', 'refresh_token'],
        scopes,
        resources,
        clientRegistrationDefaultResources: resources,
        accessTokenExpiresIn: 900,
        storeTokens: { hash: digest },
        loginPage: '/login',
        consentPage: '/consent',
        postLogin: {
          page: '/consent',
          shouldRedirect: async () => !choice,
          consentReferenceId: async ({ user }) => {
            if (!choice || choice.authId !== user.id)
              throw new AppError('MISSING_CONSENT', 'Choose your organization and approve access.', 403)
            return choice.orgId
          },
        },
      }),
    ],
  })
}
