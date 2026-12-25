// The workspace owns these registrations. No remote MCP transport or credentials enter the page.
export const webMCP = String.raw`
let webSession, webPending=Promise.resolve()
const webWorkspace=()=>document.querySelector('meta[name=workspace]')?.content
const webGrant=(actor,flags)=>JSON.stringify([actor.member_ref,actor.organization,actor.role,
  [...actor.scopes].sort(),flags.filter(f=>f.enabled===true).map(f=>f.feature).sort()])
const webError=(error,vn,en)=>({ok:false,error,message:t(vn,en)})
const webStale=()=>webError('WORKSPACE_CHANGED','Quyền hoặc công ty đã thay đổi. Hãy tải lại trang.','Workspace or access changed. Reload the page.')
const webFold=value=>dayFold(value).trim().replace(/\s+/g,' ')
const webQueues=()=>dayQueueRoutes().map(([key])=>key).filter(key=>
  key!=='tasks'||enabled('projects'))

function stopWebMCP(){
  webSession?.abort()
  webSession=undefined
}
function syncWebMCP(){
  stopWebMCP()
  if(!('modelContext' in document)||typeof window.AbortSignal?.any!=='function'||!webWorkspace()||
     !me?.scopes.includes('work:read')||!Object.hasOwn(roles,me.role))return
  const session=webSession=new AbortController()
  const scope={signal:session.signal,stamp:revision,workspace:webWorkspace(),grant:webGrant(me,features)}
  // Wait for prior registrations to settle before reusing their names after a refresh.
  webPending=webPending.then(async()=>{
    if(session.signal.aborted||typeof document.modelContext?.registerTool!=='function')return
    let tools
    try{
      const catalog=await webCatalog(scope)
      tools=[...webTools(scope),...catalog]
    }catch(err){
      if(session.signal.aborted)return
      session.abort()
      webRegistrationNotice()
      return
    }
    if(session.signal.aborted)return
    const results=await Promise.allSettled(tools.map(async tool=>
      document.modelContext.registerTool(tool,{signal:session.signal})))
    if(!session.signal.aborted&&results.some(r=>r.status==='rejected'))webRegistrationNotice()
  }).catch(()=>session.abort())
  return webPending
}
function webRegistrationNotice(){
  notice(t('Một số công cụ trình duyệt chưa sẵn sàng. Hãy tải lại trang.','Some browser tools are unavailable. Reload the page to retry.'),'error')
}
function webTools(scope){
  const tools=[]
  const queues=webQueues()
  const hasTasks=queues.includes('tasks')
  const add=(name,title,description,properties,required,readOnlyHint=false)=>{
    const inputSchema={type:'object',properties,required,additionalProperties:false}
    const annotations={readOnlyHint,consequentialHint:false,untrustedContentHint:name!=='open_today'}
    tools.push({name,title,description,inputSchema,annotations,
      execute:(input,{signal=new AbortController().signal}={})=>webExecute(scope,name,input,inputSchema,readOnlyHint,signal)})
  }
  webDashboardTools(scope,(name,title,description,properties,required,run)=>{
    const inputSchema={type:'object',properties,required,additionalProperties:false}
    tools.push({name,title,description,inputSchema,annotations:{readOnlyHint:false,consequentialHint:name==='upload_attachment',untrustedContentHint:true},
      execute:(input,{signal=new AbortController().signal}={})=>webExecute(scope,name,input,inputSchema,false,signal,run)})
  })
  if(!queues.length)return tools
  const nav={queue:{type:'string',enum:queues,description:t('Danh sách cần mở.','Today queue to open.')}}
  if(hasTasks){
    nav.queue.default='tasks'
    nav.view={type:'string',enum:['list','board','timeline'],default:'list',description:t('Cách xem công việc.','Task layout.')}
    nav.mine={type:'boolean',default:false,description:t('Chỉ xem việc giao cho tôi.','Show only tasks assigned to me.')}
    if(report)nav.focus={type:'string',enum:['today','blocked','overdue'],description:t('Lọc theo hạn hoặc việc bị kẹt.','Focus tasks by deadline or blocker.')}
    const text=description=>({type:'string',minLength:1,maxLength:200,description})
    const query=text(t('Tên việc hoặc một phần tên, có thể bỏ dấu.','Task title or part of it. Vietnamese accents are optional.'))
    const project=text(t('Tên đầy đủ của dự án để phân biệt việc trùng tên.','Full project name to distinguish matching tasks.'))
    add('get_my_day',t('Xem việc của tôi','Get my day'),t('Xem số việc còn mở và các hạn gần nhất của tôi trong công ty hiện tại.',
      'Get my open assignment count and nearest deadlines in the current organization.'),{},[],true)
    add('find_tasks',t('Tìm công việc','Find tasks'),t('Tìm theo tên trong các công việc được phép xem.',
      'Find visible tasks by title in the current organization.'),{query},['query'],true)
    add('open_task',t('Mở công việc','Open task'),t('Mở một việc để người dùng xem hoặc tự sửa và lưu. Nếu trùng tên, trả về lựa chọn.',
      'Open one matching task for review. The user can edit and save if permitted. Returns choices for ambiguous names.'),{query,project},['query'])
  }
  add('open_today',t('Mở Hôm nay','Open Today'),t('Mở một danh sách trong Hôm nay. Chỉ danh sách công việc có bộ lọc và chế độ xem.',
    'Open a Today queue. Filters and layouts apply only to the task queue.'),nav,hasTasks?[]:['queue'])
  return tools
}
function webValid(input,{properties,required}){
  if(!input||typeof input!=='object'||Array.isArray(input)||required.some(k=>!Object.hasOwn(input,k)))return false
  if(input.queue&&input.queue!=='tasks'&&Object.keys(input).length!==1)return false
  return Object.entries(input).every(([k,v])=>{
    if(!Object.hasOwn(properties,k))return false
    const rule=properties[k]
    if(typeof v!==rule.type)return false
    if(rule.enum)return rule.enum.includes(v)
    return rule.type==='boolean'||v.length<=rule.maxLength&&!/\p{Cc}/u.test(v)&&!!webFold(v)
  })
}
function webDraft(){
  return save.disabled||document.querySelector('dialog[open]:not(#dewee.chatting),main form :is(input,textarea,select),main [contenteditable=true]')
}
async function webExecute(scope,name,input,schema,readOnly,caller,run){
  if(!webValid(input,schema))return webError('INVALID_INPUT','Kiểm tra tên và bộ lọc rồi thử lại.','Check the name and supported filters, then retry.')
  const interaction=new AbortController(),hash=location.hash
  const signal=AbortSignal.any([scope.signal,caller,interaction.signal])
  const stale=()=>scope.signal.aborted||revision!==scope.stamp||!me||webWorkspace()!==scope.workspace
  const busy=()=>!readOnly&&(interaction.signal.aborted||hash!==location.hash||scope.writing||webDraft())
  const paused=()=>webError('BUSY','Hãy hoàn tất thao tác đang mở rồi thử lại.','Finish the current interaction, then try again.')
  const snapshot=name==='open_today'&&['tasks','handoffs'].includes(input.queue||'tasks')
  const read=(op,args={})=>call(op,args,signal,true,snapshot&&op==='whoami',scope.catalog)
  try{
    caller.throwIfAborted()
    if(stale())return webStale()
    if(busy())return paused()
    if(!readOnly)for(const event of ['input','change','hashchange','popstate'])
      window.addEventListener(event,()=>interaction.abort(),{capture:true,signal:interaction.signal})
    // A role comparison cannot prove task access. Check the page context first,
    // then use the current actor's authorized records for the actual result.
    const [actor,flags]=await Promise.all([read('whoami'),read('features_list')])
    caller.throwIfAborted()
    if(stale())return webStale()
    if(webGrant(actor,flags.items)!==scope.grant){stopWebMCP();return webStale()}
    if(busy())return paused()
    if(run)return await run(input,async(op,args)=>{
      const data=await read(op,args)
      caller.throwIfAborted()
      if(stale()||busy())throw Object.assign(Error(),{code:'WORKSPACE_CHANGED'})
      return data
    })
    let before=actor.workRevision
    for(let attempt=0;attempt<2;attempt++){
      const commit=await webPrepare(name,input,read,signal)
      caller.throwIfAborted()
      if(stale())return webStale()
      if(busy())return paused()
      if(!snapshot)return commit()
      const after=await read('whoami')
      caller.throwIfAborted()
      if(stale()||!before||!after.workRevision)return webStale()
      if(webGrant(after,flags.items)!==scope.grant){stopWebMCP();return webStale()}
      if(busy())return paused()
      if(before===after.workRevision)return commit()
      before=after.workRevision
    }
    return webError('WORK_CHANGED','Danh sách vừa thay đổi. Hãy thử lại.','Work changed during loading. Try again.')
  }catch(err){
    caller.throwIfAborted()
    if(stale())return webStale()
    if(interaction.signal.aborted)return paused()
    if(['WORKSPACE_CHANGED','SIGN_IN_REQUIRED','FEATURE_DISABLED','FORBIDDEN'].includes(err.code)){
      stopWebMCP()
      if(err.code==='SIGN_IN_REQUIRED')return webError(err.code,'Hãy đăng nhập lại.','Sign in again.')
      return webStale()
    }
    if(err.code==='NOT_FOUND')return webMissing()
    return webError('UNAVAILABLE','Không thể tải công việc. Vui lòng thử lại.','Could not load work. Please try again.')
  }finally{interaction.abort()}
}

// Only short display labels leave the UI. Never pass through a whole row, a note or an API error.
function webLabel(value,limit){
  const label=value.replace(/[\p{Cc}\p{Cf}]/gu,' ').trim()
  if(/@|:\/\/|\p{Sc}|\b(?:VND|USD|EUR|bearer|password|secret|token|api[_ -]?key)\b|mật khẩu|[a-z0-9_-]{24,}|\d(?:[. ()+-]*\d){6}/iu.test(label))
    return t('[Đã ẩn]','[Hidden]')
  return label.length>limit?label.slice(0,limit).toWellFormed()+'…':label
}
function webResults(rows,more){
  return {more:!!more||rows.length>3,items:rows.slice(0,3).map(r=>({
    title:webLabel(r.title,72),project:webLabel(r.project_name,48),status:r.status,
    deadline:r.due_at||r.due_date||null,overdue:r.overdue
  }))}
}
const webMissing=()=>webError('NOT_FOUND','Không có việc phù hợp. Kiểm tra lại tên.','No visible match. Check the name.')
async function webPrepare(name,input,read,signal){
  if(name==='open_today')return webToday(input,signal)
  const mine=name==='get_my_day',open=name==='open_task'
  const data=mine?await read('my_day',{limit:3}):await read('tasks_find',{q:input.query.trim(),limit:open?100:3})
  if(!open)return ()=>({ok:true,...webResults(data.items,data.next_cursor),
    ...(mine?{total:data.total,organization:webLabel(me.organization,60),queues:webQueues()}:{})})
  const matches=data.items.filter(r=>!input.project||webFold(r.project_name)===webFold(input.project))
  const exact=matches.filter(r=>webFold(r.title)===webFold(input.query))
  const candidates=exact.length?exact:matches
  if(!candidates.length&&!data.next_cursor)return webMissing
  if(candidates.length!==1||data.next_cursor)return ()=>({
    ...webError('AMBIGUOUS_MATCH','Hãy chọn tên việc và dự án cụ thể hoặc mở từ Hôm nay.','Specify the task title and project, or choose in Today.'),
    ...webResults(candidates,data.next_cursor)
  })
  const [match]=candidates
  const people=match.can_manage&&enabled('members')?await read('members_find'):null
  const task=await read('tasks_get',{task_ref:match.ref})
  if(task.ref!==match.ref||task.archived||task.title!==match.title||task.project_name!==match.project_name)return webMissing
  return ()=>{
    if(people&&task.can_manage)members=people.items
    closePanels()
    editTask(task)
    return {ok:true,opened:true,editable:task.can_update===true}
  }
}
async function webToday({queue='tasks',view,focus,mine},signal){
  const p=new URLSearchParams()
  if(queue!=='tasks')p.set('queue',queue)
  if(view)p.set('view',view)
  if(focus)p.set('focus',focus)
  if(mine)p.set('me','1')
  const hash='#work'+(p.size?'?'+p:'')
  const [rows,plans]=await Promise.all([
    ['tasks','handoffs'].includes(queue)?readAll('tasks_find',{},signal,true):null,
    queue==='tasks'?readAll('projects_list',{},signal,true):null
  ])
  return ()=>{
    closePanels()
    if(rows)tasks=rows
    if(plans)projects=plans
    if(location.hash!==hash)history.pushState(null,'',hash)
    render()
    window.scrollTo(0,0)
    main.querySelector('h1')?.focus({preventScroll:true})
    return {ok:true,queue}
  }
}
`
