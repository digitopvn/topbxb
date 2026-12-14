import { serve } from '@hono/node-server'
import { createTransport } from 'nodemailer'
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'
import { app } from './app.js'
import { runScheduled } from './automation/index.js'
import { bucket, database } from './local/storage.js'
import type { Env } from './shared.js'

const { DATA_DIR = '.data', PUBLIC_URL, AUTH_SECRET, SMTP_URL, EMAIL_FROM, PORT = '8787' } = process.env
if (!PUBLIC_URL || !AUTH_SECRET || AUTH_SECRET.length < 32 || !process.env.OWNER_EMAIL)
  throw new Error('Set PUBLIC_URL, OWNER_EMAIL and a random AUTH_SECRET of at least 32 characters.')
mkdirSync(DATA_DIR, { recursive: true })
const smtp = SMTP_URL ? createTransport(SMTP_URL) : null
const env: Env = {
  ...process.env,
  PUBLIC_URL: new URL(PUBLIC_URL).origin,
  AUTH_SECRET,
  DB: database(join(DATA_DIR, 'topbxb.sqlite')),
  FILES: bucket(join(DATA_DIR, 'files')),
  EMAIL_TRANSPORT:
    smtp && EMAIL_FROM
      ? async (to, subject, text) => {
          await smtp.sendMail({ to, subject, text, from: EMAIL_FROM })
        }
      : undefined,
}
const server = serve({
  fetch: (req) => app.fetch(req, env),
  port: Number(PORT),
  hostname: process.env.HOST ?? '127.0.0.1',
})
let running = false
const timer = setInterval(async () => {
  if (running) return
  running = true
  try {
    await runScheduled(env)
  } catch {
    console.error('Reminder run failed')
  } finally {
    running = false
  }
}, 60000)
for (const signal of ['SIGINT', 'SIGTERM'])
  process.once(signal, () => {
    clearInterval(timer)
    server.close()
  })
