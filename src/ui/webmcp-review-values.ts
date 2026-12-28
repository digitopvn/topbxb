// Format only known fields. The request, including every concurrency check, stays unchanged.
export const webReviewValues = String.raw`
function webReviewFields(operation,input){
  const visible=[],technical=[]
  if(input&&typeof input==='object'&&!Array.isArray(input)){
    for(const [key,value] of Object.entries(input)){
      if(key==='idempotency_key'||operation==='projects_start'&&key==='confirm')continue
      if(key==='expected_version'||key==='duplicate_version'||operation==='files_open'&&key==='file_ref')
        technical.push([key,value])
      else visible.push([key,value])
    }
  }
  return {visible,technical}
}
function webReviewDate(key,value,zone){
  if(typeof value!=='string'||!value)return
  if(key==='timezone')return setZone(value.trim())
  if(['date','start_on','due_date','expected_close_on','expires_on'].includes(key)){
    if(/^\d{4}-\d\d-\d\d$/.test(value)&&Number.isFinite(Date.parse(value))&&new Date(value).toISOString().startsWith(value))
      return dateText(value,{year:true})
    return
  }
  if(key!=='due_at'||!Number.isFinite(Date.parse(value)))return
  // If the task's own zone isn't supplied, identify the display zone explicitly.
  const display=typeof zone==='string'&&zone.trim()
  try{
    const when=dateText(value,{year:true,time:true,zone:display||vnZone})
    const seconds=new Date(value).toISOString().slice(16,-1).replace(/\.000$/,'').replace(/^:00$/,'')
    return when+seconds+(display?'':' · '+setZone(vnZone))
  }catch{return} // Keep the exact value visible if this browser cannot format the requested zone.
}
// Match the server's self references only for task assignment. A title or note can literally be “me”.
function webTaskLabel(operation,key,value){
  if(!operation.startsWith('tasks_'))return
  if(key==='progress'&&typeof value==='number')return value+'%'
  if(typeof value!=='string')return
  if(key==='status'&&Object.hasOwn(statuses,value))return statuses[value]
  if(key==='assignee_ref'&&(['me','tôi'].includes(value.trim().toLowerCase())||value===me.member_ref))
    return t('Bạn','You')+(me.name?' ('+me.name+')':'')
}
`
