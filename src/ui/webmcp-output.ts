// Keep capabilities in this tab. A continuation is a short-lived pointer to
// the original read, never a cache of rows that may since have become private.
export const webOutput = String.raw`
async function webFingerprint(value){
  const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value)))
  return [...new Uint8Array(bytes)].map(v=>v.toString(16).padStart(2,'0')).join('')
}
function webClean(value,key='',depth=0){
  if(depth>12||/^(?:__proto__|constructor|prototype|trace_id|user_id|org_id|recipient|callback_origin|callbacks|origin|email|phone|contacts?|address|csv|html|url|uri|code|private_channel)$|(?:^|_)(?:password|token|authorization|credential|secret|api_key|cookie|path|email|phone|url|code)s?$/i.test(key))return undefined
  if(Array.isArray(value))return value.map(v=>webClean(v,key,depth+1)).filter(v=>v!==undefined)
  if(value&&typeof value==='object'){
    const out={}
    for(const [k,v] of Object.entries(value)){
      const safe=webClean(v,k,depth+1)
      if(safe!==undefined)out[k]=safe
    }
    return out
  }
  if(typeof value!=='string')return value
  if(/^(?:(?:.*_)?refs?|depends_on|next|next_cursor|cursor|before|digest|sha256)$/.test(key)&&/^[a-z0-9_.:=-]{1,200}$/i.test(value))return value
  if(/^(?:\d{4}-\d\d-\d\d(?:T[\d:.+Z-]+)?|[a-z]+:[a-z]+)$/.test(value))return value
  if(/(?:^|[^\w])(?:tbw|bxb|dpr|sk|ghp|xoxb)[_-]/i.test(value))return t('[Đã ẩn]','[Hidden]')
  return webLabel(value,600)
}
const webPageMissing=()=>webError('RESULT_CHANGED','Hãy gọi lại công cụ ban đầu để đọc dữ liệu mới.','Repeat the original read for current data.')
function webPageTool(scope){
  return {name:'read_result_page',title:t('Xem tiếp kết quả','Read next result page'),
    description:t('Đọc phần tiếp theo bằng continue_with. Sau phần cuối, dùng con trỏ của công cụ gốc nếu có.',
      'Read the next part using continue_with. After the last part use the source tool’s next_cursor, if provided.'),
    inputSchema:{type:'object',additionalProperties:false,required:['continuation'],properties:{
      continuation:{type:'string',description:t('Giá trị continue_with của kết quả trước.','The previous result’s continue_with value.')}}},
    annotations:{readOnlyHint:true,consequentialHint:false,untrustedContentHint:true},
    execute:(input,{signal}={})=>{
      if(typeof input?.continuation!=='string'||Object.keys(input).length!==1)return webFailure({code:'INVALID_INPUT'})
      const saved=scope.pages.get(input.continuation)
      if(!saved||saved.op.write||Date.now()>saved.until)return webPageMissing()
      return webDispatch(scope,saved.op,saved.input,signal,saved)
    }}
}
// Split large responses at field/record boundaries, keeping their path in the source.
function webParts(data){
  const parts=[]
  let entries=[],size=0
  function append(value,path){
    const length=JSON.stringify([path,value]).length+1
    if(length>1200&&value&&typeof value==='object'){
      for(const [k,v] of Object.entries(value))append(v,[...path,k])
    }else{
      if(size+length>1240&&entries.length){parts.push(entries);entries=[];size=0}
      entries.push([path,value]);size+=length
    }
  }
  append(data,[])
  parts.push(entries)
  return parts
}
async function webPresent(scope,op,input,result,previous,caller){
  const data=webClean(result)
  const transfer=result?.download_path?'download':result?.upload_path?'select_file':undefined
  const receipt={ok:true,data,transfer:result?.review_url?'review_in_tab':transfer}
  if(!previous&&JSON.stringify(receipt).length<=1480)return receipt
  if(op.write){
    const {ref,version,job_ref,file_ref,digest,row_count,created,skipped,valid,errors}=data
    return {ok:true,data:{ref,version,job_ref,file_ref,digest,row_count,created,skipped,valid,errors:errors?.slice(0,1)},transfer,partial:true}
  }
  // as_of on a report includes the generation time, even when every row is unchanged.
  const fingerprint=await webFingerprint({...data,as_of:typeof data.as_of==='string'?data.as_of.slice(0,10):data.as_of})
  caller.throwIfAborted()
  if(scope.signal.aborted)return webStale()
  if(previous&&previous.fingerprint!==fingerprint)return webPageMissing()
  const parts=webParts(data),index=previous?.index||0
  if(!parts[index])return webPageMissing()
  let continuation
  if(index+1<parts.length){
    continuation=crypto.randomUUID()
    if(scope.pages.size>=32)scope.pages.delete(scope.pages.keys().next().value)
    scope.pages.set(continuation,{op,input,index:index+1,fingerprint,until:Date.now()+180000})
  }
  return {ok:true,part:index+1,parts:parts.length,path_values:parts[index],continue_with:continuation}
}
`
