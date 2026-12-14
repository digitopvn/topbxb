import { exportExtensions } from './export-tasks.js'
import { eventExtensions } from './events.js'
import { McpServer, createMcpHandler, type ServerContext } from '@modelcontextprotocol/server'
import { SkillsExtension, memorySkillFiles } from '@modelcontextprotocol/server/ext/skills'
import { available, invoke, problem, schema } from './catalog.js'
import type { Actor, Env } from './shared.js'
import { skill } from './skill.js'

const uri = 'ui://topbxb/brief.html'
const mimeType = 'text/html;profile=mcp-app'
const view = `<!doctype html><html lang="en"><meta charset="utf-8"><style>
body{font:15px/1.55 system-ui;color-scheme:light dark;color:CanvasText;margin:12px}
h2{font-size:18px}label,small{opacity:.8}article{padding:10px 0;border-top:1px solid #8884}
progress{width:100%;accent-color:#06937f}small{display:block}</style>
<h2>TOPBXB</h2><label><input type="checkbox"> Chỉ việc bị kẹt · Blocked only</label><section></section><script>
let rows=[]
function draw(){
 const target=document.querySelector('section'); target.replaceChildren()
 for(const row of rows){
 if(document.querySelector('input').checked&&!row.blocker&&row.status!=='blocked')continue
 const item=document.createElement('article'),note=document.createElement('small'),bar=document.createElement('progress')
 item.textContent=row.title;note.textContent=[row.assignee_name,row.due_at||row.due_date,row.blocker].filter(Boolean).join(' · ')
 bar.max=100;bar.value=row.progress;item.append(note,bar);target.append(item)
 }}
document.querySelector('input').onchange=draw
const send=x=>parent.postMessage({jsonrpc:'2.0',...x},'*')
addEventListener('message',e=>{
 if(e.source!==parent||e.data?.jsonrpc!=='2.0')return
 if(e.data.id===1&&e.data.result)send({method:'ui/notifications/initialized',params:{}})
 if(e.data.method==='ui/notifications/tool-result'){
 const d=e.data.params.structuredContent
 if(!d||!Array.isArray(d.items))return
 document.querySelector('h2').textContent=d.summary||'TOPBXB';rows=d.items;draw()
 }})
send({id:1,method:'ui/initialize',params:{protocolVersion:'2026-01-26',appInfo:{name:'TOPBXB',version:'0.2.7'},appCapabilities:{}}})
</script></html>`
let skills: ReturnType<typeof SkillsExtension.load> | undefined
export function mcp(req: Request, env: Env, actor: Actor) {
  return createMcpHandler(
    async () => {
      const server = new McpServer(
        { name: 'topbxb', version: '0.2.7' },
        {
          extensions: [...eventExtensions(env, actor), ...exportExtensions(env, actor)],
          instructions:
            'Use whoami first. Work only in the authenticated organization. Use guide_find for a short workflow by intent. Read topbxb://guide before writes. Reply in the requester’s language.',
        },
      )
      skills ??= SkillsExtension.load(memorySkillFiles({ 'topbxb/SKILL.md': skill }), { strict: true })
      ;(await skills).attach(server)
      server.registerResource('Guide', 'topbxb://guide', { mimeType: 'text/markdown' }, async (url) => ({
        contents: [{ uri: url.href, mimeType: 'text/markdown', text: skill }],
      }))
      server.registerResource('Brief', uri, { mimeType }, async () => ({
        contents: [{ uri, mimeType, text: view }],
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
