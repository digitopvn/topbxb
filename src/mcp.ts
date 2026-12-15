import { exportExtensions } from './export-tasks.js'
import { eventExtensions } from './events.js'
import { McpServer, createMcpHandler, type ServerContext } from '@modelcontextprotocol/server'
import { SkillsExtension, memorySkillFiles } from '@modelcontextprotocol/server/ext/skills'
import { available, invoke, problem, schema } from './catalog.js'
import type { Actor, Env } from './shared.js'
import { briefCard } from './ui/brief-card.js'
import { skill } from './skill.js'

const uri = 'ui://topbxb/brief.html'
const mimeType = 'text/html;profile=mcp-app'
let skills: ReturnType<typeof SkillsExtension.load> | undefined
export function mcp(req: Request, env: Env, actor: Actor) {
  return createMcpHandler(
    async () => {
      const server = new McpServer(
        { name: 'topbxb', version: '0.4.0' },
        {
          extensions: [...eventExtensions(env, actor), ...exportExtensions(env, actor)],
          instructions:
            'Use whoami first. Work only in the authenticated organization. Use guide_find for a short workflow by intent. For a team check-in use reports_render with view=standup. For private replies to reminders use deliveries_status with include_task=true. Read topbxb://guide before writes. Reply in the requester’s language.',
        },
      )
      skills ??= SkillsExtension.load(memorySkillFiles({ 'topbxb/SKILL.md': skill }), { strict: true })
      ;(await skills).attach(server)
      server.registerResource('Guide', 'topbxb://guide', { mimeType: 'text/markdown' }, async (url) => ({
        contents: [{ uri: url.href, mimeType: 'text/markdown', text: skill }],
      }))
      server.registerResource('Brief', uri, { mimeType }, async () => ({
        contents: [{ uri, mimeType, text: briefCard(actor.locale) }],
      }))
      server.registerPrompt('daily-brief', { description: 'Review personal deadlines' }, async () => ({
        messages: [
          {
            role: 'user' as const,
            content: {
              type: 'text' as const,
              text: 'Use my_day to summarize deadlines, blocked tasks and my next step.',
            },
          },
        ],
      }))
      const allowed = await available(env, actor)
      for (const [prompt, desc, op, task] of [
        [
          'team-standup',
          'Find work that needs help today',
          'reports_render',
          'Use whoami and reports_render with view set to standup in this company. Prioritize the first three blockers, owners and handoffs. Name the project and next action, ask one short question if needed and keep details private. Use the next cursor for more.',
        ],
        [
          'follow-up',
          'Prioritize customer follow-up',
          'crm_overview',
          'Use crm_overview with needs_follow_up. Explain three priorities, dates and gaps privately. Do not contact customers.',
        ],
        [
          'weekly-plan',
          'Review appointments and deadlines',
          'calendar_list',
          'Use calendar_list for seven days. Group by day, name conflicts and suggest a next step. Keep private appointments private.',
        ],
        [
          'month-close',
          'Review internal balances before close',
          'finance_report',
          'Read finance_report and identify unpaid invoices or reconciliation gaps. Do not close the month or move money.',
        ],
      ])
        if (allowed.some(([k]) => k === op))
          server.registerPrompt(prompt, { description: desc }, async () => ({
            messages: [{ role: 'user' as const, content: { type: 'text' as const, text: task } }],
          }))
      for (const [name, t] of allowed) {
        server.registerTool(
          name,
          {
            description: t.description,
            inputSchema: schema(t),
            annotations: {
              readOnlyHint: !t.write,
              destructiveHint:
                !!t.write &&
                /deactivate|archive|revoke|cancel|reassign|consolidate|void|advance|refund|decide|unlink|period_set|payroll_update/.test(
                  name,
                ),
              openWorldHint: ['members_invite', 'reminders_connect', 'reminders_unlink'].includes(name),
            },
            ...(name === 'reports_render' ? { _meta: { ui: { resourceUri: uri } } } : {}),
          },
          async (args: unknown, context: ServerContext) => {
            try {
              const caller =
                name === 'reminders_connect' && actor.oauthId
                  ? { ...actor, privateReminder: () => context.mcpReq._meta?.['sh.dewee/privateReminder'] }
                  : actor
              const data = await invoke(env, caller, name, args)
              return {
                structuredContent: { ...data, trace_id: actor.traceId },
                content: [{ type: 'text' as const, text: data.text || JSON.stringify(data) }],
              }
            } catch (e) {
              const err = problem(e)
              const result = {
                error: { code: err.code, message: err.message, details: err.details },
                trace_id: actor.traceId,
              }
              console.info(
                JSON.stringify({ trace: actor.traceId, tool: name, status: err.status, code: err.code }),
              )
              return {
                isError: true,
                structuredContent: result,
                content: [{ type: 'text' as const, text: JSON.stringify(result) }],
              }
            }
          },
        )
      }
      return server
    },
    { legacy: 'stateless', responseMode: 'auto' },
  ).fetch(req)
}
