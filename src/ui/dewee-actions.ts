// What the free chat may do in TOPBXB. It runs the same tools as browser agents
// (WebMCP), in this tab, with the signed-in person's cookie and access. The widget
// allows 32 actions and 16 KB, so the catalog is reached through three of them.
export const deweeActions = String.raw`
let dwToolSet
// A saved change reloads the workspace. A call made during the reload would be refused as stale.
async function dwSettled(signal){
  do{await new Promise(done=>setTimeout(done,50));signal?.throwIfAborted()}
  while(main.getAttribute('aria-busy')==='true')
}
// The widget sends at most 4,000 characters of results back to the agent and drops
// a larger JSON answer whole, so shorten lists and long text before that happens.
function dwShrink(result,limit=2750){
  if(JSON.stringify(result).length<=limit)return result
  const copy=structuredClone(result)
  const holder=[copy,copy?.data].find(value=>Array.isArray(value?.items))
  if(holder){
    const total=holder.items.length
    delete holder.next_cursor;delete holder.continue_with
    holder.note='Only part of the list fits. Ask again with a smaller limit or a narrower filter.'
    while(holder.items.length>1&&JSON.stringify(copy).length>limit)holder.items.pop()
    holder.shown=holder.items.length;holder.of=total
    if(JSON.stringify(copy).length<=limit)return copy
  }
  return {ok:copy.ok!==false,partial:JSON.stringify(copy).slice(0,limit/2)}
}
// Names, types and allowed values are enough to fill in a tool.
function dwShape({properties={},required=[]},nested=false){
  const shape=rule=>!nested&&rule.items?.properties?[dwShape(rule.items,true)]:
    rule.enum?rule.enum.join('|'):String(rule.type||'value')
  return {required,fields:Object.fromEntries(Object.entries(properties).filter(([key])=>key!=='idempotency_key')
    .map(([key,rule])=>[key,shape(rule)]))}
}
function dwTools(){
  if(dwToolSet?.stamp!==revision){
    // review: the app's own dialog, with record names, approves every write from the chat.
    const scope={signal:new AbortController().signal,stamp:revision,workspace:webWorkspace(),grant:webGrant(me,features),review:true}
    const set=dwToolSet={stamp:revision}
    set.tools=webCatalog(scope).then(catalog=>[...webTools(scope),...catalog])
    set.tools.catch(()=>{if(dwToolSet===set)dwToolSet=undefined})
  }
  return dwToolSet.tools
}
// Search the signed-in catalog, including both localized titles regardless of display language.
function dwFind(tools,query){
  const phrase=dwWords(query)
  if(!phrase)return []
  const tokens=value=>dwWords(value).split(' ').filter(w=>w.length>1).map(w=>w.replace(/s$/,''))
  const words=[...new Set(tokens(query))]
  const creating=/\b(tao|them|create|add|new)\b/.test(phrase)
  const work={projects_create:/\b(projects?|du an)\b/,tasks_create:/\b(tasks?|viec)\b/,teams_create:/\b(teams?|nhom)\b/}
  // A quote uses prices already in the catalog. Finding a price must not suggest editing it.
  const quote=/\b(bao gia|quotes?|quotations?)\b/.test(phrase)
  const contract=quote&&/\b(hop dong|contracts?)\b/.test(phrase)
  const decision=quote&&!contract&&/\b(chap nhan|dong y|tu choi|phan hoi|duyet|accept|decline|reject|approve|decision)\b/.test(phrase)
  const draft=quote&&!decision&&!contract&&(creating||/\b(lap|soan|prepare|draft)\b/.test(phrase))
  const prices=/\b(bang gia|price list|don gia)\b/.test(phrase)
  const contact=/\b(email|e mail|thu dien tu)\b/.test(phrase)
  const edit=/\b(cap nhat|them|doi|sua|bo sung|update|add|edit|change)\b/.test(phrase)
  function score(tool){
    const titles=[tool.name,...(webTitlesByName[tool.name]||[tool.title])].map(dwWords)
    if(titles.includes(phrase))return 1000
    if(creating&&work[tool.name]?.test(phrase))return 800
    if(contact&&tool.name===(edit?'customers_update':'customers_find'))return 770
    if(decision&&tool.name==='quotes_decide')return 760
    if(draft&&tool.name==='quotes_create')return 760
    if(contract&&tool.name==='contracts_create'&&(creating||/\b(soan|draft|prepare)\b/.test(phrase)))return 760
    if((prices||quote)&&tool.name==='sales_summary')return 750
    if(draft&&tool.name==='deals_create')return 710
    if(draft&&tool.name==='customers_find')return 690
    if((' '+phrase+' ').includes(' '+titles[0]+' '))return 600
    const names=new Set(tokens(titles.join(' '))),details=new Set(tokens(tool.description))
    return words.reduce((sum,w)=>sum+(names.has(w)?5:details.has(w)?1:0),0)
  }
  return tools.map(tool=>[score(tool),tool]).filter(([points])=>points).sort((a,b)=>b[0]-a[0]).slice(0,4)
    .map(([,tool])=>({tool:tool.name,use:tool.annotations.readOnlyHint?'topbxb.read':'topbxb.change',
      description:tool.name==='quotes_create'?'Use an open deal and existing price list items. Check sales_summary by kind (deal or product) first. Use product_ref or lines. Do not send or change prices.':
        tool.description.slice(0,160),input:dwShape(tool.inputSchema)}))
}
// Return the live prerequisite check with the matching schemas in one action round.
// Browsers may stay open while an administrator adds or removes a membership.
function dwDiscovery(tools,query,access){
  if(!access||access.as_of!=='live')throw Error('Refresh the workspace to check current access.')
  const first=access.can_start_first_project
  const allowed=tools.filter(({name})=>{
    if(name==='projects_start')return first
    if(name==='projects_create'&&first)return false
    if(name==='projects_create'||name==='tasks_create')return ['owner','admin','lead'].includes(access.role)
    return true
  })
  const items=dwFind(allowed,query)
  if(first&&/\b(projects?|tasks?|teams?|du an|viec|nhom|whoami|quyen)\b/.test(dwWords(query))){
    const [start]=dwFind(allowed,'projects_start')
    if(start?.tool==='projects_start'){
      start.input.required=[]
      start.description='Create the first project and a team with only you. Names are prefilled.'
      if(access.can_include_first_task)start.description+=' Use first_task for one task assigned to you.'
      else{
        delete start.input.fields.first_task
        delete start.input.fields.template
        start.description+=' Tasks are paused.'
      }
      return dwShrink({access,items:[start,...items.filter(item=>item.tool!==start.tool)].slice(0,4)})
    }
  }
  return dwShrink({access,items})
}
function dwActionError(code,reason,outcome){
  const ActionError=typeof window!=='undefined'&&window.DeweeWebchat?.ActionError
  // An older cached widget still needs a rejected handler, never a successful result.
  return ActionError?new ActionError(code,reason,{outcome}):Object.assign(Error(reason),{code,outcome})
}
function dwResult(result){
  if(result?.ok===false){
    // A resolved handler tells the widget the action succeeded, even when the service refused it.
    const reason=[result.error,result.field,result.message].filter(Boolean).join(' ')||'Action failed'
    const uncertain=result.applied||result.outcome==='unknown'||['CHECK_RESULT','HANDOFF_INTERRUPTED','DELIVERY_UNKNOWN'].includes(result.error)
    if(uncertain){
      const detail=result.error==='CANCELLED'?'':reason+' '
      throw dwActionError('check_result',detail+'Verify the record. Do not repeat this change.','unknown')
    }
    if(result.error==='CANCELLED')throw dwActionError('user_cancelled',reason,'cancelled')
    throw Error(reason)
  }
  return dwShrink(result)
}
// These two tools open transfer controls, so they never reach the saved-change review.
async function dwConfirmFile(op,input,signal){
  if(webDraft())return webPaused()
  const download=op.name==='files_open'
  const valid=download?typeof input?.file_ref==='string'&&Object.keys(input).length===1&&
    new RegExp(op.inputSchema.properties.file_ref.pattern).test(input.file_ref):webValid(input,op.inputSchema)
  if(!valid)return webFailure({code:'INVALID_INPUT'})
  const hash=location.hash,stamp=revision,workspace=webWorkspace()
  const details=download?input:{[input.kind+'_ref']:input.ref}
  const approved=await webConfirm(op,details,signal)
  signal?.throwIfAborted()
  if(approved===false)return webCancelled()
  if(stamp!==revision||workspace!==webWorkspace())return webStale()
  if(approved!==true||hash!==location.hash)return webPaused()
  return true
}
async function dwActions(){
  await dwTools()
  const run=read=>async({tool,input},{signal}={})=>{
    await dwSettled(signal)
    const stamp=revision
    const tools=await dwTools()
    if(stamp!==revision)return dwResult(webStale())
    const found=tools.find(entry=>entry.name===tool&&entry.annotations.readOnlyHint===read)
    if(!found)throw Error('Unavailable for this role or action. Check topbxb.find_tool.')
    if(tool==='files_open'||tool==='upload_attachment'){
      input=structuredClone(input)
      const approval=await dwConfirmFile(found,input,signal)
      if(approval!==true)return dwResult(approval)
    }
    // The native review still requires a trusted click before sending the write.
    if(tool==='projects_start'&&(input===undefined||input&&typeof input==='object'&&!Array.isArray(input)))
      input={...firstProjectDefaults(),confirm:true,...input}
    const result=await found.execute(input||{},{signal})
    if(result?.error==='WORKSPACE_CHANGED')dwToolSet=undefined
    if(result?.ok&&tool==='whoami'&&result.data){
      const {scopes,work_access,...person}=result.data
      result.data={...person,access:work_access}
    }
    return dwResult(result)
  }
  // Listing every operation here can exhaust the gateway message budget before the question.
  // Resolve the exact name and read/write boundary again at execution, including after navigation.
  const call=(name,label,sensitivity,read,description)=>({name,label,sensitivity,description,handler:run(read),
    parameters:{type:'object',properties:{tool:{type:'string',pattern:'^[a-z][a-z0-9_]{0,29}$'},input:{type:'object'}},required:['tool'],additionalProperties:false}})
  return [
    {name:'topbxb.find_tool',label:t('Tìm cách thực hiện','Check available options'),sensitivity:'read',
      description:'Find tools by name or Vietnamese/English keywords. Includes live role, team and project access. Follow next_step. If can_start_first_project, use projects_start directly for the first project or task. Explain results in plain language using names, without tool names, IDs or codes.',
      parameters:{type:'object',properties:{query:{type:'string',minLength:1,maxLength:100}},required:['query'],additionalProperties:false},
      handler:async({query},{signal}={})=>{
        const stamp=revision
        const person=await run(true)({tool:'whoami'},{signal})
        const tools=await dwTools()
        if(stamp!==revision)return dwResult(webStale())
        return dwDiscovery(tools,query,person.data?.access)
      }},
    call('topbxb.read',t('Tra cứu thông tin','Look up information'),'read',true,'Read visible data directly, e.g. teams_list, projects_list or members_find. Pass fields under input.'),
    call('topbxb.change',t('Thực hiện yêu cầu','Carry out request'),'mutate',false,'Put fields under input. projects_start can use just first_task (title), plus name if given. The page proposes names and asks once. Otherwise use projects_create or tasks_create. Wait for the result. On user_cancelled, acknowledge cancellation and stop. Never repeat a denied or unconfirmed change.')
  ]
}
`
