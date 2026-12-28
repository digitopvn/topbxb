import { webReviewValues } from './webmcp-review-values.js'

// A page-local confirmation keeps consequential browser actions in the user's
// signed-in context. The payload is rendered into text nodes only; it never
// travels anywhere beyond this dialog.
export const webReview = String.raw`
async function webReviewDetails(scope,op,input,signal){
  const read=(name,args)=>call(name,args,signal,true,false,scope.catalog)
  if(op.name==='imports_apply'){
    const job=await read('jobs_get',{job_ref:input.job_ref})
    return {kind:job.kind,row_count:job.row_count,skipped:job.skipped,...input}
  }
  if(op.name==='recognitions_withdraw'){
    let cursor,row
    do{
      const page=await read('recognitions_summary',{from:dayShift(bDay(),-365),limit:100,cursor})
      row=page.items.find(r=>r.ref===input.recognition_ref);cursor=page.next_cursor
    }while(!row&&cursor)
    // An older record is outside the summary window; the reference alone is still shown.
    return row?{member_ref:row.member_name,project_ref:row.project_name,note:row.note,...input}:input
  }
  if(op.name==='connections_revoke'){
    const {connections}=await read('connections_list',{})
    const app=connections.find(r=>r.connection_ref===input.connection_ref)
    if(!app)throw Object.assign(Error(),{code:'NOT_FOUND'})
    return {client:app.client,...input}
  }
  if(op.name!=='briefs_advance'&&op.name!=='briefs_reassign')return input
  // Match SQLite NOCASE, prefer an exact reference, and bind the decision to
  // the selected record even if a different draft later takes the same name.
  const fold=s=>s.replace(/[A-Z]/g,c=>c.toLowerCase())
  const key=input.brief_ref.trim()
  let cursor,brief,ambiguous=false
  do{
    const page=await read('briefs_list',{limit:100,cursor})
    const exact=page.items.find(b=>b.ref===key)
    if(exact){brief=exact;ambiguous=false;break}
    for(const row of page.items){
      if(fold(row.title)!==fold(key))continue
      if(brief)ambiguous=true
      brief=row
    }
    cursor=page.next_cursor
  }while(cursor)
  if(!brief)throw Object.assign(Error(),{code:'NOT_FOUND'})
  if(ambiguous)throw Object.assign(Error(),{code:'AMBIGUOUS_MATCH'})
  if(brief.version!==input.expected_version)throw Object.assign(Error(),{code:'VERSION_CONFLICT'})
  input.brief_ref=brief.ref
  const {title,body,format,media,provider,destination,scheduled_at,assignee_name}=brief
  return {title,body,format,...(media?.length?{media}:{}),provider,destination,scheduled_at,assignee_name,...input}
}
${webReviewValues}
function webConfirm(op,input,signal){
  const root=document.getElementById('web-review-dialog')
  // Only an explicit choice returns a boolean. Losing the dialog is not a user decision.
  if(root?.open||signal?.aborted)return Promise.resolve()
  const locale=document.documentElement.lang==='vi'
  const text=(vn,en)=>locale?vn:en
  const first=op.name==='projects_start'
  const download=op.name==='files_open',upload=op.name==='upload_attachment'
  const hidden=text('[Đã ẩn vì bảo mật]','[Hidden for security]')
  const secret=/(?:password|passwd|secret|token|credential|api[_ -]?key|private[_ -]?key|bearer|authorization)/i
  const fieldNames={
    client:text('Ứng dụng','App'),row_count:text('Số dòng','Rows'),skipped:text('Bỏ qua','Skipped'),
    provider:text('Nền tảng','Platform'),destination:text('Nơi nhận','Destination'),
    format:text('Định dạng','Format'),media:text('Tệp đính kèm','Media'),
    scheduled_at:text('Lịch đăng','Scheduled for'),assignee_name:text('Người phụ trách','Assignee'),
    task_ref:text('Công việc','Task'),project_ref:text('Dự án','Project'),team_ref:text('Nhóm','Team'),
    member_ref:text('Thành viên','Member'),assignee_ref:text('Phụ trách','Assignee'),customer_ref:text('Khách hàng','Customer'),
    progress:text('Tiến độ','Progress'),blocker:text('Lý do bị kẹt','Blocker'),start_on:text('Ngày bắt đầu','Start date'),due_at:text('Thời hạn','Due at'),
    parent_ref:text('Việc cha','Parent task'),depends_on:text('Việc cần xong trước','Prerequisites'),collaborator_refs:text('Người cùng làm','Collaborators'),
    expected_version:text('Phiên bản','Version'),subject_ref:text('Cấp cho','Subject'),subject_type:text('Đối tượng','Type'),
    duplicate_version:text('Phiên bản hồ sơ trùng','Duplicate version'),file_ref:text('Mã tệp','File reference'),
    connection_ref:text('Kết nối','Connection'),recognition_ref:text('Lời ghi nhận','Recognition'),source:text('Nguồn','Source'),confirm:text('Xác nhận','Confirm'),ref:text('Hồ sơ','Record'),
    kind:text('Loại','Type'),role:text('Vai trò','Role'),effect:text('Quyền','Permission'),
    company:text('Công ty','Organization'),target:text('Đối tượng','Target'),
    name:first?text('Tên dự án','Project name'):text('Tên','Name'),title:text('Tên việc','Task'),description:text('Mô tả','Description'),
    team_name:text('Tên nhóm mới','New team name'),first_task:text('Việc đầu tiên giao cho bạn','First task assigned to you'),template:text('Mẫu công việc','Task template'),
    body:text('Nội dung','Content'),note:text('Ghi chú','Note'),reason:text('Lý do','Reason'),
    status:text('Trạng thái','Status'),action:text('Thao tác','Action'),feature:text('Tính năng','Feature'),
    deal_ref:text('Cơ hội bán hàng','Deal'),product_ref:text('Sản phẩm hoặc dịch vụ','Product or service'),
    lines:text('Các hạng mục','Line items'),price_vnd:text('Đơn giá','Unit price'),discount_vnd:text('Chiết khấu','Discount'),
    voucher_ref:text('Phiếu giảm giá','Voucher'),quote_ref:text('Báo giá','Quote'),phone:text('Điện thoại','Phone'),
    next_step:text('Việc tiếp theo','Next step'),follow_up_on:text('Ngày liên hệ lại','Follow-up date'),
    amount:text('Số tiền','Amount'),amount_vnd:text('Số tiền (VND)','Amount (VND)'),
    threshold:text('Hạn mức','Limit'),budget:text('Ngân sách','Budget'),planned_inflow:text('Dự kiến thu','Planned inflow'),
    date:text('Ngày','Date'),due_date:text('Hạn chót','Due date'),expected_close_on:text('Ngày dự kiến chốt','Expected close'),
    period:text('Kỳ','Period'),channel:text('Kênh','Channel'),member_email:text('Email thành viên','Member email'),
    enabled:text('Trạng thái bật','Enabled'),paused:text('Tạm dừng','Paused'),closed:text('Đã chốt','Closed'),
    rating:text('Đánh giá','Rating'),quantity:text('Số lượng','Quantity'),expires_on:text('Hạn dùng','Expires on'),
    timezone:text('Múi giờ','Time zone'),brief_at:text('Giờ tóm tắt','Briefing time'),
    quiet_start:text('Bắt đầu giờ yên tĩnh','Quiet hours start'),quiet_end:text('Kết thúc giờ yên tĩnh','Quiet hours end')
  }
  const human=(key)=>fieldNames[key]||key.replace(/_/g,' ').replace(/\b\w/g,c=>c.toUpperCase())
  const pretty=(key,value)=>{
    if(secret.test(key))return hidden
    if(value===null||value===undefined)return text('Không có','None')
    if(key==='feature'&&Object.hasOwn(labels,value))return labels[value]
    if(key==='role'&&Object.hasOwn(roles,value))return roles[value]
    if((first||op.name==='projects_create')&&key==='template'&&['event','social'].includes(value))return (value==='event'?text('Sự kiện','Event'):'Social')+text(' · 5 việc chưa giao',' · 5 unassigned tasks')
    if(typeof value==='boolean')return value?text('Có','Yes'):text('Không','No')
    if(typeof value==='number'&&/_vnd$|^(?:amount|budget|threshold|planned_inflow)$/.test(key)){
      try{return new Intl.NumberFormat(locale?'vi-VN':'en-GB',{style:'currency',currency:'VND',maximumFractionDigits:0}).format(value)}catch{}
    }
    if(Array.isArray(value))return value.map((item)=>pretty(key,item)).join(', ')
    if(typeof value==='object')return Object.entries(value).map(([k,v])=>human(k)+': '+pretty(k,v)).join('; ')
    return String(value).replace(/[\u0000-\u001f\u007f]/g,' ').trim()
  }
  const actionName=()=>{
    const name=String(op?.name||'').toLowerCase()
    if(download)return text('Chuẩn bị tải tệp về','Prepare to download a file')
    if(upload)return text('Thêm tệp đính kèm','Add an attachment')
    if(name==='features_set')return input?.enabled?text('Bật tính năng','Enable feature'):text('Tạm dừng tính năng','Pause feature')
    if(name==='schedules_pause')return input?.paused?text('Tạm dừng nhắc việc','Pause reminders'):text('Bật lại nhắc việc','Resume reminders')
    if(name==='quotes_decide')return input?.status==='accepted'?text('Chấp nhận báo giá','Accept quote'):text('Từ chối báo giá','Decline quote')
    if(name==='deals_move')return text('Cập nhật cơ hội bán hàng','Update sales opportunity')
    return op.title||webTitle(op.name)
  }
  const linkedNames={member:members,assignee:members,owner:members,customer:customers,duplicate:customers,team:teams,task:tasks,project:projects}
  const targetKey=key=>key==='ref'?input.kind:key==='subject_ref'?(input.subject_type==='user'?'member':'team'):key.replace(/_ref$/,'')
  const resolveLabel=(key,ref)=>{
    if(!/(^|_)ref$/.test(key))return
    const rows=linkedNames[targetKey(key)]
    const row=Array.isArray(rows)&&rows.find(item=>item.ref===ref)
    return row&&(row.title||row.name)
  }
  function appendValue(dd,key,value){
    const label=webTaskLabel(op.name,key,value)??webReviewDate(key,value,input?.timezone)
    if(label){dd.append(node('span',label));return}
    const name=resolveLabel(key,value)
    if(name){
      const extra=node('details')
      extra.append(node('summary',name),node('small',String(value)))
      dd.append(extra)
    }else dd.append(node('span',pretty(key,value)))
  }
  const appendRow=(list,key,value)=>{
    const dt=document.createElement('dt'),dd=document.createElement('dd')
    dt.textContent=human(key)
    if(op.name.startsWith('tasks_')&&['depends_on','collaborator_refs'].includes(key)&&Array.isArray(value)){
      if(!value.length)dd.textContent=text('Không có','None')
      for(const ref of value){
        const entry=node('div')
        appendValue(entry,key==='depends_on'?'task_ref':'assignee_ref',ref)
        dd.append(entry)
      }
    }else appendValue(dd,op.name.startsWith('tasks_')&&key==='parent_ref'?'task_ref':key,value)
    list.append(dt,dd)
  }
  const build=()=>{
    const dialog=document.createElement('dialog')
    dialog.id='web-review-dialog';dialog.className='web-review-dialog'
    dialog.setAttribute('aria-labelledby','web-review-title');dialog.setAttribute('aria-describedby','web-review-description')
    const shell=document.createElement('div');shell.className='web-review-shell'
    const header=document.createElement('header');header.className='web-review-header'
    const eyebrow=document.createElement('p');eyebrow.className='web-review-eyebrow';eyebrow.textContent=text('Xem lại trước khi thực hiện','Review before continuing')
    const title=document.createElement('h2');title.id='web-review-title';title.textContent=actionName()
    const description=document.createElement('p');description.id='web-review-description';description.className='web-review-description'
    description.textContent=first?firstProjectHint():
      download?text('Bạn sẽ thấy tên tệp trước khi chọn tải về máy.','You’ll see the file name before you choose to download it.'):
      upload?text('Ở bước sau, bạn chọn tệp trên máy để tải lên.','Next, choose a file on your device to upload.'):
      text('Kiểm tra đúng công ty và nội dung bên dưới trước khi xác nhận.','Check the company and details below before confirming.')
    header.append(eyebrow,title,description)
    const body=document.createElement('div');body.className='web-review-body'
    const context=document.createElement('dl');context.className='web-review-context'
    const organization=me?.organization||me?.company
    if(organization)appendRow(context,'company',organization)
    const {visible,technical}=webReviewFields(op.name,input)
    if(context.children.length)body.append(context)
    const details=document.createElement('section');details.className='web-review-details'
    const heading=document.createElement('h3');heading.textContent=upload?text('Đính kèm vào','Attach to'):text('Nội dung thay đổi','Change details')
    const list=document.createElement('dl');list.className='web-review-fields'
    for(const [key,value] of visible)appendRow(list,key,value)
    if(visible.length)details.append(heading,list)
    else if(!technical.length)details.append(heading,node('p',text('Không có thông tin bổ sung.','No additional details.'),'web-review-empty'))
    if(technical.length){
      const disclosure=node('details'),fields=node('dl',null,'web-review-fields')
      for(const [key,value] of technical)appendRow(fields,key,value)
      disclosure.append(node('summary',text('Chi tiết kỹ thuật','Technical details')),fields)
      details.append(disclosure)
    }
    body.append(details)
    const footer=document.createElement('footer');footer.className='web-review-actions'
    const cancel=document.createElement('button');cancel.type='button';cancel.className='web-review-cancel';cancel.textContent=text('Hủy','Cancel')
    const confirm=document.createElement('button');confirm.type='button';confirm.className='web-review-confirm'
    confirm.textContent=first?text('Tạo nhóm và dự án','Create team and project'):
      download||upload?text('Tiếp tục','Continue'):['tasks_create','projects_create'].includes(op.name)?actionName():text('Xác nhận','Confirm')
    footer.append(cancel,confirm);shell.append(header,body,footer);dialog.append(shell);document.body.append(dialog)
    return {dialog,cancel,confirm}
  }
  return new Promise((resolve)=>{
    const previous=document.activeElement instanceof HTMLElement?document.activeElement:null
    const {dialog,cancel,confirm}=build()
    let settled=false
    const finish=(accepted)=>{
      if(settled)return
      settled=true
      signal?.removeEventListener('abort',abort)
      confirm.removeEventListener('click',accept)
      cancel.removeEventListener('click',reject)
      dialog.removeEventListener('cancel',onCancel)
      dialog.removeEventListener('close',onClose)
      dialog.removeEventListener('click',onBackdrop)
      if(dialog.open)dialog.close()
      dialog.remove()
      if(previous?.isConnected)try{previous.focus({preventScroll:true})}catch{previous.focus()}
      resolve(accepted)
    }
    const abort=()=>finish()
    const accept=(event)=>{if(event.isTrusted===true){event.preventDefault();finish(true)}}
    const reject=(event)=>{if(event.isTrusted!==true)return;event.preventDefault();finish(false)}
    const onCancel=reject
    const onClose=()=>finish()
    const onBackdrop=(event)=>{if(event.target===dialog&&event.isTrusted===true)finish(false)}
    confirm.addEventListener('click',accept);cancel.addEventListener('click',reject)
    dialog.addEventListener('cancel',onCancel);dialog.addEventListener('close',onClose);dialog.addEventListener('click',onBackdrop)
    signal?.addEventListener('abort',abort,{once:true})
    try{dialog.showModal()}catch{finish();return}
    requestAnimationFrame(()=>{if(!settled)cancel.focus()})
  })
}
`

export const webReviewStyles = String.raw`
.web-review-dialog{width:min(600px,94vw);max-width:600px;padding:0;overflow:hidden;border:1px solid var(--line);background:var(--paper);color:var(--ink);border-radius:var(--radius);box-shadow:var(--elevation)}
.web-review-dialog::backdrop{background:var(--overlay);backdrop-filter:blur(2px)}
.web-review-shell{display:grid;max-height:90dvh;grid-template-rows:auto minmax(0,1fr) auto}
.web-review-header{display:grid;gap:var(--s2);padding:var(--s6) var(--s6) var(--s4);border-bottom:1px solid var(--line)}
.web-review-eyebrow{font-size:var(--tiny);font-weight:650;letter-spacing:.04em;text-transform:uppercase;color:var(--accent)}
.web-review-header h2{font-size:clamp(1.25rem,3vw,1.55rem)}
.web-review-description{color:var(--muted);max-width:60ch}
.web-review-body{display:grid;gap:var(--s5);overflow:auto;padding:var(--s5) var(--s6)}
.web-review-context,.web-review-fields{display:grid;grid-template-columns:minmax(118px,.42fr) minmax(0,1fr);gap:var(--s2) var(--s4);margin:0}
.web-review-context{padding:var(--s3) var(--s4);border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--wash)}
.web-review-context dt,.web-review-fields dt{font-size:var(--tiny);font-weight:650;color:var(--muted)}
.web-review-context dd,.web-review-fields dd{margin:0;overflow-wrap:anywhere;white-space:pre-wrap}
.web-review-details{display:grid;gap:var(--s3)}
.web-review-details h3{margin:0;font-size:var(--body);letter-spacing:0;font-weight:650}
.web-review-details>details>summary{color:var(--muted);font-size:var(--tiny);cursor:pointer}
.web-review-details>details[open]>summary{margin-bottom:var(--s2)}
.web-review-fields dd{font-variant-numeric:tabular-nums}
.web-review-empty{color:var(--muted)}
.web-review-actions{display:flex;justify-content:flex-end;gap:var(--s3);padding:var(--s4) var(--s6) var(--s6);border-top:1px solid var(--line)}
.web-review-actions button{min-width:112px}
.web-review-confirm{background:var(--accent);border-color:var(--accent);color:var(--light)}
.web-review-confirm:hover{background:var(--press);box-shadow:var(--shadow-focus)}
@media(max-width:600px){
  .web-review-dialog{width:calc(100vw - 24px);max-width:none;max-height:calc(100dvh - 24px);border-radius:var(--radius-sm)}
  .web-review-header{padding:var(--s5) var(--s4) var(--s3)}
  .web-review-body{padding:var(--s4);gap:var(--s4)}
  .web-review-actions{padding:var(--s3) var(--s4) var(--s4)}
  .web-review-actions button{flex:1;min-width:0}
  .web-review-context,.web-review-fields{grid-template-columns:1fr;gap:var(--s1)}
  .web-review-context dd,.web-review-fields dd{margin-bottom:var(--s3)}
}
@media(prefers-reduced-motion:reduce){.web-review-dialog::backdrop{backdrop-filter:none}}
`
