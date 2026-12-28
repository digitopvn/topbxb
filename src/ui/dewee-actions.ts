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
function dwShape({properties={},required=[]}){
  return {required,fields:Object.fromEntries(Object.entries(properties).filter(([key])=>key!=='idempotency_key')
    .map(([key,rule])=>[key,rule.enum?rule.enum.join('|'):String(rule.type||'value')]))}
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
  function score(tool){
    const titles=[tool.name,...(webTitlesByName[tool.name]||[tool.title])].map(dwWords)
    if(titles.includes(phrase))return 1000
    const names=new Set(tokens(titles.join(' '))),details=new Set(tokens(tool.description))
    return words.reduce((sum,w)=>sum+(names.has(w)?5:details.has(w)?1:0),0)
  }
  return tools.map(tool=>[score(tool),tool]).filter(([points])=>points).sort((a,b)=>b[0]-a[0]).slice(0,4)
    .map(([,tool])=>({tool:tool.name,use:tool.annotations.readOnlyHint?'topbxb.read':'topbxb.change',
      description:tool.description.slice(0,160),input:dwShape(tool.inputSchema)}))
}
// A session scope is an upper bound. It does not make a lead an administrator.
function dwAccess(tools){
  const has=name=>tools.some(tool=>tool.name===name)
  const seeTeams=has('teams_list'),lead=me.role==='lead'
  const manages=admin||lead
  const canStart=manages&&has('projects_create')
  const canAdd=manages&&has('tasks_create')&&projects.length>0
  const needsTeam=lead&&seeTeams&&!teams.length&&canStart
  return {as_of:'last dashboard refresh',role:me.role,can_create_team:has('teams_create'),
    can_create_project:!canStart?false:seeTeams?teams.length>0:null,
    can_create_task:!canAdd?false:admin?true:seeTeams?projects.some(p=>teams.some(g=>g.ref===p.team_ref)):null,
    visible_teams:seeTeams?teams.length:null,visible_projects:has('projects_list')?projects.length:null,
    next_step:needsTeam?'An owner or administrator needs to add this lead to a team. The lead cannot create or join a team on their own.':undefined}
}
function dwResult(result){
  if(result?.ok===false){
    // A resolved handler tells the widget the action succeeded, even when the service refused it.
    const reason=[result.error,result.field,result.message].filter(Boolean).join(' ')
    const uncertain=result.applied||['CHECK_RESULT','HANDOFF_INTERRUPTED','DELIVERY_UNKNOWN'].includes(result.error)
    throw Error((reason||'Action failed')+(uncertain?' Verify the record before retrying. Do not repeat this change.':''))
  }
  return dwShrink(result)
}
async function dwActions(){
  await dwTools()
  const run=read=>async({tool,input},{signal}={})=>{
    await dwSettled(signal)
    const tools=await dwTools()
    const found=tools.find(entry=>entry.name===tool&&entry.annotations.readOnlyHint===read)
    if(!found)throw Error('Unavailable for this role or action. Check topbxb.find_tool.')
    const result=await found.execute(input||{},{signal})
    if(result?.error==='WORKSPACE_CHANGED')dwToolSet=undefined
    if(result?.ok&&tool==='whoami'&&result.data){
      const {scopes,...person}=result.data
      result.data={...person,access:dwAccess(tools)}
    }
    return dwResult(result)
  }
  // Listing every operation here can exhaust the gateway message budget before the question.
  // Resolve the exact name and read/write boundary again at execution, including after navigation.
  const call=(name,sensitivity,read,description)=>({name,sensitivity,description,handler:run(read),
    parameters:{type:'object',properties:{tool:{type:'string',pattern:'^[a-z][a-z0-9_]{0,29}$'},input:{type:'object'}},required:['tool'],additionalProperties:false}})
  return [
    {name:'topbxb.find_tool',sensitivity:'read',
      description:'Find the current user’s TOPBXB tools and input fields by name or Vietnamese or English keywords. Check access before proposing changes.',
      parameters:{type:'object',properties:{query:{type:'string',minLength:1,maxLength:100}},required:['query'],additionalProperties:false},
      handler:async({query},{signal}={})=>{
        await dwSettled(signal)
        const tools=await dwTools()
        return dwShrink({access:dwAccess(tools),items:dwFind(tools,query)})
      }},
    call('topbxb.read','read',true,'Read TOPBXB data the signed-in person may see.'),
    call('topbxb.change','mutate',false,'Create, change or open TOPBXB records. Pass fields under input. The person reviews changes before saving.')
  ]
}
`
