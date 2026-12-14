import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { once } from 'node:events'
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { createServer } from 'node:https'
import type { RequestListener } from 'node:http'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import type { TestContext } from 'node:test'
import { getCACertificates, setDefaultCACertificates } from 'node:tls'

// Exercise real HTTPS, idempotency headers, receipt parsing and disconnects
// without sending reminder contents to a third party.
export async function listenHTTPS(t: TestContext, handler: RequestListener) {
  const dir = mkdtempSync(join(tmpdir(), 'topbxb-receiver-'))
  t.after(() => rmSync(dir, { recursive: true, force: true }))
  const key = join(dir, 'key.pem')
  const cert = join(dir, 'cert.pem')
  execFileSync(
    'openssl',
    [
      'req',
      '-x509',
      '-newkey',
      'ec',
      '-pkeyopt',
      'ec_paramgen_curve:P-256',
      '-nodes',
      '-subj',
      '/CN=localhost',
      '-addext',
      'subjectAltName=IP:127.0.0.1',
      '-days',
      '1',
      '-keyout',
      key,
      '-out',
      cert,
    ],
    { stdio: 'ignore' },
  )
  const original = getCACertificates()
  setDefaultCACertificates([...original, readFileSync(cert)])
  t.after(() => setDefaultCACertificates(original))
  const server = createServer({ key: readFileSync(key), cert: readFileSync(cert) }, handler)
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  const address = server.address()
  assert.ok(address && typeof address !== 'string')
  return 'https://127.0.0.1:' + address.port
}

export async function receiver(t: TestContext) {
  const token = crypto.randomUUID()
  const calls: { channel: string; peer: string; id: string; receipt: string }[] = []
  const behavior: { reply: string; beforeRefusal?: () => Promise<unknown> } = { reply: 'sent' }
  const origin = await listenHTTPS(t, async (req, res) => {
    if (
      req.url !== '/v1/webhooks/message' ||
      req.method !== 'POST' ||
      req.headers.authorization !== 'Bearer ' + token
    ) {
      res.writeHead(401).end()
      return
    }
    let body = ''
    for await (const chunk of req) body += chunk
    const { channel_name: channel, chat_id: peer } = JSON.parse(body)
    const receipt = crypto.randomUUID()
    calls.push({ channel, peer, id: String(req.headers['idempotency-key']), receipt })
    if (behavior.reply === 'refuse') {
      await behavior.beforeRefusal?.()
      res.writeHead(403).end()
    } else if (behavior.reply === 'interrupt') res.destroy()
    else if (behavior.reply === 'busy') res.writeHead(429).end()
    else
      res.end(
        JSON.stringify({
          status: 'sent',
          call_id: receipt,
          channel_name: channel,
          chat_id: behavior.reply === 'mismatch' ? 'another' : peer,
        }),
      )
  })
  const url = origin + '/v1/webhooks/message'
  const route = (channel: string) => ({ kind: 'dm', channel, chatId: crypto.randomUUID(), url, token })
  return { calls, behavior, route }
}
