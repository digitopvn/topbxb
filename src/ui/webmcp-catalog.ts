// Match the signed-in catalog. A callback captures one trusted descriptor,
// never an operation, endpoint or workspace selected in the arguments.
export const webCatalogTools = String.raw`
async function webCatalog(scope){
  const response=await fetch('/v1/tools',{mode:'same-origin',redirect:'error',cache:'no-store',signal:scope.signal,
    headers:{'X-Workspace':scope.workspace,'X-WebMCP':'discover','Accept-Language':vi?'vi':'en'}})
  if(!response.ok)throw Object.assign(Error(),{status:response.status})
  scope.catalog=response.headers.get('X-WebMCP')
  const {tools}=await response.json()
  if(!scope.catalog||!Array.isArray(tools))throw Error()
  scope.pages=new Map()
  const result=tools.map(op=>{
    if(!/^[a-z][a-z0-9_]{0,29}$/.test(op.name)||typeof op.write!=='boolean'||op.inputSchema?.type!=='object')throw Error()
    op.title=webTitle(op.name)
    const help=op.name==='reminders_connect'?t('Cần tin nhắn riêng đã xác minh trong Dewee.','Requires verified Dewee direct chat.'):
      op.name==='files_prepare_upload'?t('Với tệp trên máy, dùng upload_attachment.','For a local file use upload_attachment instead.'):
      op.name==='files_open'||op.name==='exports_create'?t('Tệp chỉ tải trong tab này.','Download stays in this tab.'):
      op.write&&webConsequential(op)?t('Xem lại trong tab trước khi áp dụng.','Review in this tab before applying.'):''
    const description=[vi?op.title+'.':'',op.description,help].filter(Boolean).join(' ').slice(0,500)
    const annotations={readOnlyHint:!op.write&&op.name!=='files_open',consequentialHint:op.write||op.name==='files_open',untrustedContentHint:true}
    return {name:op.name,title:op.title,description,inputSchema:op.inputSchema,annotations,
      execute:(input,{signal}={})=>webDispatch(scope,op,input,signal)}
  })
  return [...result,webPageTool(scope)]
}

// Only established, reversible work can skip the review. New writes default to review.
const webRoutine=new Set(['tasks_create','tasks_update','tasks_comment','tasks_complete','tasks_reopen',
  'projects_create','projects_update','teams_create','teams_update','customers_create','customers_update',
  'leads_create','crm_update','meetings_create','meetings_update','briefs_create','briefs_update',
  'reminders_snooze','schedules_pause','goals_checkin','imports_preview','files_finalize','reminders_connect'])
function webConsequential(op){
  return op.name==='files_open'||op.write&&!webRoutine.has(op.name)
}
function webNeedsReview(op,input){
  if(['members_invite','customers_consolidate'].includes(op.name)&&input.confirm!==true)return false
  if(!op.write)return false
  return webConsequential(op)||['member_ref','collaborator_refs','assignee_ref','owner_ref'].some(k=>Object.hasOwn(input,k)&&input[k]!=='me')
}

const webPaused=()=>webError('BUSY','Hãy hoàn tất thao tác đang mở rồi thử lại.','Finish the current interaction and retry.')
const webCancelled=()=>webError('CANCELLED','Đã hủy. Không tự thử lại.','Cancelled. Do not retry automatically.')
// After dispatch, do not return a receipt or retry key to a different workspace.
const webStaleWrite=()=>({...webError('WORKSPACE_CHANGED',
  'Công ty hoặc quyền truy cập đã thay đổi. Kiểm tra kết quả ở công ty ban đầu. Đừng lặp lại thao tác.',
  'Workspace or access changed. Check the original workspace. Do not repeat this change.'),outcome:'unknown'})
function webFailure(err){
  const code=/^[A-Z_]{2,48}$/.test(err?.code)?err.code:'UNAVAILABLE'
  if(code==='AMBIGUOUS_MATCH')return webError(code,'Có nhiều mục trùng tên. Tìm lại rồi chọn đúng mục.','Several records match. List them and choose one reference.')
  if(code==='CONNECT_REQUIRED')return {...webError(code,'Nhắn “Kết nối nhắc việc TOPBXB” trong tin riêng với Dewee.','Ask “Connect TOPBXB reminders” in your verified Dewee DM.'),channel:'dewee_dm'}
  if(code==='VERSION_CONFLICT'&&err.field==='team_name')return {...webError(code,'Tên nhóm đã được dùng. Đề xuất tên khác để người dùng xác nhận.','Team name unavailable. Suggest another name for the person to review.'),field:'team_name'}
  if(code==='VERSION_CONFLICT'||code==='STALE_PREVIEW')return webError(code,'Đọc lại dữ liệu mới nhất trước khi sửa. Nếu kỳ đã chốt hoặc số chứng từ đã được dùng, hãy hỏi người dùng thay vì thử lại.','Read the latest record or preview before applying changes. If the month is closed or the number is already in use, settle it with the person instead of retrying.')
  if(code==='IDEMPOTENCY_CONFLICT')return webError(code,'Khóa này đã ghi nhận một yêu cầu trước đó. Đọc lại bản ghi trước, chỉ dùng khóa mới khi cần thêm một thay đổi khác.','An earlier request with this key was already recorded. Read that record first. Use a new idempotency_key only for an additional change.')
  if(code==='CUSTOMER_IN_USE')return webError(code,'Khách hàng này đã có dữ liệu bán hàng hoặc nhà cung cấp nên phải giữ lại. Không lưu trữ.','This customer has sales or supplier history and must stay. Do not archive it.')
  if(code==='DELIVERY_UNKNOWN')return webError(code,'Kiểm tra thư mời trước khi gửi lại.','Check delivery before resending the invitation.')
  if(code==='FORBIDDEN'||code==='NOT_FOUND')return webError(code,'Kiểm tra mục đã chọn và quyền truy cập.','Check the selected record and your access.')
  if(code==='INVALID_INPUT'){
    const field=/^[a-z_]+(?:\.(?:[a-z_]+|\d+))*$/.test(err.field)?err.field:undefined
    return {...webError(code,'Kiểm tra dữ liệu và các trường bắt buộc.','Check the input and required fields.'),field}
  }
  return webError(code,'Kiểm tra yêu cầu trong trang hiện tại.','Check this request in the current workspace.')
}

async function webDispatch(scope,op,raw,caller=new AbortController().signal,part){
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return webFailure({code:'INVALID_INPUT'})
  const input=structuredClone(raw)
  const active=op.write||op.name==='files_open'
  const stale=()=>scope.signal.aborted||scope.stamp!==revision||!me||webWorkspace()!==scope.workspace
  caller.throwIfAborted()
  if(stale())return webStale()
  if(active&&(scope.writing||webDraft()))return webPaused()
  const interaction=new AbortController()
  const signal=AbortSignal.any([caller,scope.signal,interaction.signal])
  const hash=location.hash
  const check=()=>{
    signal.throwIfAborted()
    if(stale())throw Object.assign(Error(),{code:'WORKSPACE_CHANGED'})
    if(active&&(location.hash!==hash||webDraft()))throw Object.assign(Error(),{code:'BUSY'})
  }
  let sent=false,signature,binding,committed=false
  if(active){
    scope.writing=true
    for(const event of ['input','change','hashchange','popstate'])
      window.addEventListener(event,()=>interaction.abort(),{capture:true,signal:interaction.signal})
  }
  try{
    let data
    if(op.write){
      const {idempotency_key:key,...fields}=input
      signature=await webFingerprint([scope.catalog,op.name,Object.entries(fields).sort(([a],[b])=>a<b?-1:a>b?1:0)])
      input.idempotency_key=key===undefined?webRetries.get(signature)??crypto.randomUUID():key
      if(input.brief_ref&&['briefs_advance','briefs_reassign'].includes(op.name)){
        binding=await webFingerprint([signature,input.idempotency_key])
        input.brief_ref=webTargets.get(binding)||input.brief_ref
      }
      check()
      const preview_only=['members_invite','customers_consolidate'].includes(op.name)&&input.confirm!==true
      if(webNeedsReview(op,input)||scope.review&&!preview_only){
        // A receipt for this exact payload is safe to recover after the record
        // changed. A new proposal still needs live details and a trusted click.
        const preview=await call(op.name,input,signal,true,false,scope.catalog,true)
        check()
        if(preview.replayed)data=preview
        else{
          const details=await webReviewDetails(scope,op,input,signal)
          check()
          const approved=await webConfirm(op,details,signal)
          check()
          if(approved!==true)return approved===false?webCancelled():webPaused()
        }
      }
      if(binding&&input.brief_ref!==raw.brief_ref)webRemember(webTargets,binding,input.brief_ref)
      if(key===undefined)webRemember(webRetries,signature,input.idempotency_key)
      else if(webRetries.get(signature)!==key)signature=undefined
    }
    if(!data){
      sent=true
      // Once dispatched, a keystroke must not turn a committed write into a false cancellation.
      data=await call(op.name,input,op.write?AbortSignal.any([caller,scope.signal]):signal,true,false,scope.catalog)
    }
    committed=op.write
    caller.throwIfAborted()
    if(stale())return committed?webStaleWrite():webStale()
    if((data?.download_path||data?.upload_path||data?.review_url)&&(signal.aborted||location.hash!==hash||webDraft())){
      return {...webError('HANDOFF_INTERRUPTED','Xem lại kết quả trong trang trước khi thử lại.','Check the record in the workspace before retrying.'),
        applied:committed,job_ref:data.job_ref,file_ref:data.file_ref,ref:data.ref,version:data.version,
        idempotency_key:signature?input.idempotency_key:undefined}
    }
    if(data?.download_path||data?.upload_path){
      webTransfer(scope,op,data,input)
    }
    if(op.name==='briefs_advance'&&data.review_url){
      openForm(t('Đã gửi duyệt','Submitted for review'),[
        node('p',t('Chỉ gửi liên kết này cho người duyệt trong tin nhắn riêng.','Share this link privately with the reviewer.')),
        copyAction(t('Sao chép liên kết duyệt','Copy review link'),data.review_url)])
    }
    const result=await webPresent(scope,op,input,data,part,caller)
    caller.throwIfAborted()
    if(stale())return committed?webStaleWrite():webStale()
    // Keep the key through response delivery. A cancelled caller may never have seen the commit.
    if(signature)setTimeout(()=>{
      if(!caller.aborted&&webRetries.get(signature)===input.idempotency_key)webRetries.delete(signature)
    },0)
    return result
  }catch(err){
    caller.throwIfAborted()
    const uncertain=committed||op.write&&sent&&(!err.http||err.http>=500)
    if(stale())return uncertain||err.code==='DELIVERY_UNKNOWN'?webStaleWrite():webStale()
    if(['WORKSPACE_CHANGED','SIGN_IN_REQUIRED','FEATURE_DISABLED'].includes(err.code)){
      stopWebMCP()
      return err.code==='SIGN_IN_REQUIRED'?webError(err.code,'Đăng nhập lại.','Sign in again.'):webStale()
    }
    if(uncertain)
      return {...webError('CHECK_RESULT','Kiểm tra kết quả trước khi thử lại với cùng khóa.','Check the outcome before retrying with the same key.'),applied:committed||undefined,idempotency_key:signature?input.idempotency_key:undefined}
    if(signature&&sent)webRetries.delete(signature)
    if(signal.aborted||err.code==='BUSY')return webPaused()
    return webFailure(err)
  }finally{
    if(active)scope.writing=false
    if(committed&&!stale()&&!interaction.signal.aborted&&!webDraft()&&op.name!=='files_prepare_upload'&&op.name!=='exports_create'){
      // Deliver the result to the browser before replacing this registration.
      setTimeout(()=>{if(!stale()&&!scope.writing&&!webDraft()&&location.hash===hash)refresh()},0)
    }
    interaction.abort()
  }
}
// Retain only digests, generated keys and bound references, never proposal contents.
const webRetries=new Map(),webTargets=new Map()
function webRemember(map,key,value){
  if(map.size>=64&&!map.has(key))map.delete(map.keys().next().value)
  map.set(key,value)
}
`
