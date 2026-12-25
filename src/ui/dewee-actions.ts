// What the free chat may do in TOPBXB. It runs the same tools as browser agents
// (WebMCP), in this tab, with the signed-in person's cookie and access. The widget
// allows 32 actions and 16 KB, so the catalog is reached through three of them.
export const deweeActions = String.raw`
let dwToolSet
// A saved change reloads the workspace. A call made during the reload would be refused as stale.
async function dwSettled(){
  do await new Promise(done=>setTimeout(done,50))
  while(main.getAttribute('aria-busy')==='true')
}
function dwTools(){
  if(dwToolSet?.stamp!==revision){
    const scope={signal:new AbortController().signal,stamp:revision,workspace:webWorkspace(),grant:webGrant(me,features)}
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
    await dwSettled()
    const found=(await dwTools()).find(entry=>entry.name===tool&&entry.annotations.readOnlyHint===read)
    return found?found.execute(input||{},{signal}):webMissing()
  }
  const call=(name,sensitivity,read,description)=>({name,sensitivity,description,handler:run(read),
    parameters:{type:'object',properties:{tool:{type:'string',enum:names(read)},input:{type:'object'}},required:['tool'],additionalProperties:false}})
  return [
    {name:'topbxb.find_tool',sensitivity:'read',
      description:'Find TOPBXB tools and their input schema by English keywords such as task, project, customer, calendar, invoice. Call this before topbxb.read or topbxb.change.',
      parameters:{type:'object',properties:{query:{type:'string',minLength:1,maxLength:100}},required:['query'],additionalProperties:false},
      handler:async({query})=>{
        await dwSettled()
        const words=query.toLowerCase().split(/[^a-z]+/).filter(Boolean).map(word=>word.replace(/s$/,''))
        const score=tool=>words.reduce((sum,word)=>sum+(tool.name.includes(word)?3:0)+(tool.description.toLowerCase().includes(word)?1:0),0)
        return (await dwTools()).map(tool=>[score(tool),tool]).filter(([points])=>points).sort((a,b)=>b[0]-a[0]).slice(0,4)
          .map(([,tool])=>({tool:tool.name,use:tool.annotations.readOnlyHint?'topbxb.read':'topbxb.change',description:tool.description.slice(0,160),input:tool.inputSchema}))
      }},
    call('topbxb.read','read',true,'Read TOPBXB data the signed-in person may see.'),
    call('topbxb.change','mutate',false,'Create, change or open TOPBXB records as the signed-in person. The person approves before it runs.')
  ]
}
`
