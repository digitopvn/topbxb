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
function dwShrink(result,limit=3500){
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
async function dwActions(){
  const tools=await dwTools()
  const names=read=>tools.filter(tool=>tool.annotations.readOnlyHint===read).map(tool=>tool.name)
  const run=read=>async({tool,input},{signal}={})=>{
    await dwSettled(signal)
    const found=(await dwTools()).find(entry=>entry.name===tool&&entry.annotations.readOnlyHint===read)
    const result=found?await found.execute(input||{},{signal}):webMissing()
    if(result?.error==='WORKSPACE_CHANGED')dwToolSet=undefined
    return dwShrink(result)
  }
  const call=(name,sensitivity,read,description)=>({name,sensitivity,description,handler:run(read),
    parameters:{type:'object',properties:{tool:{type:'string',enum:names(read)},input:{type:'object'}},required:['tool'],additionalProperties:false}})
  return [
    {name:'topbxb.find_tool',sensitivity:'read',
      description:'Find TOPBXB tools and their input schema by English keywords such as task, project, customer, calendar, invoice. Call this before topbxb.read or topbxb.change.',
      parameters:{type:'object',properties:{query:{type:'string',minLength:1,maxLength:100}},required:['query'],additionalProperties:false},
      handler:async({query})=>{
        await dwSettled()
        const words=query.toLowerCase().split(/[^a-z]+/).filter(word=>word.length>2).map(word=>word.replace(/s$/,''))
        const score=tool=>words.reduce((sum,word)=>sum+(tool.name.includes(word)?3:0)+(tool.description.toLowerCase().includes(word)?1:0),0)
        const found=(await dwTools()).map(tool=>[score(tool),tool]).filter(([points])=>points).sort((a,b)=>b[0]-a[0]).slice(0,4)
        return dwShrink({items:found.map(([,tool])=>({tool:tool.name,use:tool.annotations.readOnlyHint?'topbxb.read':'topbxb.change',
          description:tool.description.slice(0,160),input:dwShape(tool.inputSchema)}))})
      }},
    call('topbxb.read','read',true,'Read TOPBXB data the signed-in person may see.'),
    call('topbxb.change','mutate',false,'Create, change or open TOPBXB records as the signed-in person. The person reviews it before it is saved.')
  ]
}
`
