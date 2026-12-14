import { AppError, type Env } from './shared.js'
export async function sendEmail(env: Env, to: string, subject: string, body: string) {
  if (env.EMAIL_TRANSPORT) return env.EMAIL_TRANSPORT(to, subject, body)
  if (!env.EMAIL_FROM || !env.EMAIL)
    throw new AppError('EMAIL_UNAVAILABLE', 'Configure a verified sender first.', 503)
  const receipt = (await env.EMAIL.send({ from: env.EMAIL_FROM, to, subject, text: body })) as any
  if (receipt?.bounced?.length || receipt?.suppressed_recipients?.length)
    throw new AppError('EMAIL_UNDELIVERABLE', 'Verify your email address.', 422)
}
