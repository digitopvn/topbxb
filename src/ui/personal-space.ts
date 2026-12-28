import { personalFiles } from './personal-files.js'

export const personalSpace = personalFiles + String.raw`
async function personalRequest(path='',method='GET',content,fileName,download=false){
  const initial=privateGeneration
  const headers={'X-Workspace':document.querySelector('meta[name=workspace]')?.content||''}
  if(fileName)Object.assign(headers,{'X-File-Name':encodeURIComponent(fileName),'X-File-Size':String(content.size),'Content-Type':content.type})
  else if(content)headers['Content-Type']='application/json'
  const retry=t('Không kết nối được. Kiểm tra mạng rồi thử lại.','Check your connection and try again.')
  const res=await fetch('/v1/personal'+path,{method,headers,cache:'no-store',redirect:'error',
    body:fileName?content:content?JSON.stringify(content):undefined}).catch(()=>{throw Error(retry)})
  const result=res.ok&&download?await res.blob():await res.json().catch(()=>null)
  if(initial!==privateGeneration)throw Error(t('Đã đổi công ty.','The organization changed.'))
  if(res.ok&&result)return result
  if(res.status===401)throw signedOut(false)
  if(res.status===403||result?.error?.code==='WORKSPACE_CHANGED'){
    clearPersonalProfile()
    notice(t('Công ty đã thay đổi. Hãy tải lại trang.','Your organization changed. Reload the page.'),'error',button(t('Tải lại','Reload'),()=>location.reload()))
    throw Error(t('Mở lại đúng công ty để tiếp tục.','Reopen the correct organization to continue.'))
  }
  if(result?.error?.code==='INVALID_CURSOR')throw Object.assign(Error(),{resetPage:true})
  if(res.status===409)throw Error(t('Dữ liệu đã thay đổi. Sao chép phần vừa sửa rồi mở lại để xem bản mới.','Data changed. Copy your edits, then reopen to review the latest version.'))
  if(res.status>=500)throw Error(retry)
  if(path.startsWith('/documents/'))throw fieldError('name',t('Kiểm tra tên, loại và dung lượng tệp rồi thử lại.','Check the file name, type and size, then try again.'))
  throw Error(t('Kiểm tra lại thông tin rồi lưu.','Check the details and save again.'))
}
let accountDetails,personalRequestId=0,privateGeneration=0
function clearPersonalProfile(){
  ++privateGeneration;++personalRequestId;accountDetails=null
  for(const key of ['account','account-avatar','profile-name','profile-context'])byId(key).replaceChildren()
  accountButton.disabled=true
  if(fields.querySelector('.personal-content,.personal-tools,[data-personal]')){
    dialog.close();fields.replaceChildren();editor.onsubmit=null
    byId('modal-hint').replaceChildren();byId('modal-title').textContent=''
  }
}
function showPersonalProfile(p){
  ++personalRequestId
  accountDetails=p
  const name=p.display_name||me.name
  byId('account').textContent=byId('profile-name').textContent=name
  byId('account-avatar').replaceChildren(personalAvatar(p.avatar,name,32))
  uiNamed(accountButton,t('Tài khoản','Account'))
}
function syncPersonalProfile(){
  if(accountDetails)return showPersonalProfile(accountDetails)
  const id=++personalRequestId
  personalRequest('/profile').then(({profile:p})=>{if(id===personalRequestId)showPersonalProfile(p)}).catch(()=>{})
}
const personalOpen=byId('personal-open')
personalOpen.onclick=async()=>{
  if(personalOpen.disabled)return
  const title=t('Góc cá nhân','My space')
  personalOpen.disabled=true
  closePanels(true)
  const status=node('p',t('Đang mở…','Opening…'))
  status.dataset.personal='';openForm(title,[status])
  try{
    const data=await personalRequest('?archived=0')
    if(!dialog.open||!status.isConnected)return
    showPersonalProfile(data.profile);personalHome(data)
  }catch(e){
    if(dialog.open&&status.isConnected)status.replaceChildren(e.message,button(t('Thử lại','Try again'),()=>personalOpen.click()))
  }finally{personalOpen.disabled=false}
}
function personalHome(data,section='profile',archived=false,message=''){
  const tabs={profile:t('Hồ sơ','Profile'),notes:t('Ghi chú','Notes'),documents:t('Tài liệu','Documents')}
  const nav=group('personal-tabs')
  let latest=0
  async function loadSection(target,history,more=false){
    const attempt=++latest;nav.setAttribute('aria-busy','true')
    const query=new URLSearchParams({section:target,archived:history?'1':'0'})
    if(more)query.set('cursor',data.next[target])
    try{
      const result=await personalRequest('?'+query)
      if(attempt!==latest||!nav.isConnected||!dialog.open)return
      const previous=more?data[target]:[]
      data[target]=previous.concat(result[target].filter(r=>!previous.some(p=>p.id===r.id)))
      data.next[target]=result.next[target]
      personalHome(data,target,history)
      if(more)requestAnimationFrame(()=>fields.querySelectorAll('.personal-card')[previous.length]?.querySelector('button')?.focus())
    }catch(e){
      if(attempt!==latest)return
      nav.removeAttribute('aria-busy')
      if(more&&nav.isConnected&&e.resetPage)return loadSection(target,history)
      if(nav.isConnected)byId('problem').textContent=e.message
    }
  }
  for(const [key,title] of Object.entries(tabs)){
    const b=button(title,()=>key==='profile'?personalHome(data,key):loadSection(key,false))
    b.setAttribute('aria-pressed',String(section===key));nav.append(b)
  }
  const content=group('personal-content')
  if(message){const status=node('p',message,'personal-saved');status.setAttribute('role','status');content.append(status)}
  const done=(update,where=archived)=>{
    if(update){
      const rows=data[section],i=rows.findIndex(r=>r.id===update.id)
      if(i!==-1)rows.splice(i,1)
      rows.unshift(update)
    }
    personalHome(data,section,where,t('Đã lưu.','Saved.'))
    return false
  }
  // Explicit Cancel returns to the list. Closing the sheet still dismisses the whole space.
  function editPrivate(start){
    start()
    cancel.onclick=()=>{
      if(save.disabled)return
      if(formChanged()&&!formArmed)return closeForm()
      personalHome(data,section,archived)
    }
  }
  if(section==='profile'){
    const p=data.profile
    content.append(group('personal-tools',personalAvatar(p.avatar,p.display_name||me.name,64),
      group('personal-info',node('strong',p.display_name||me.name),node('small',p.job_title||roles[me.role]))),
      p.bio?node('p',p.bio,'personal-body'):node('p',t('Thêm ảnh, chức danh và vài dòng về bạn.','Add a photo, job title and a few words about yourself.')),
      button(t('Sửa hồ sơ','Edit profile'),()=>editPrivate(()=>profileForm(p,done)),'primary'))
  }else{
    const notes=section==='notes',rows=data[section]
    const toggle=button(archived?t('Quay lại','Back'):t('Đã lưu trữ','Archived'),()=>loadSection(section,!archived))
    const add=notes?button(t('Thêm ghi chú','Add note'),()=>editPrivate(()=>noteForm(null,done)),'primary'):
      button(t('Thêm tài liệu','Add document'),()=>editPrivate(()=>documentForm(null,done)),'primary')
    content.append(group('personal-tools',!archived&&add,toggle))
    const visible=rows.filter(r=>r.archived===archived)
    if(!visible.length)content.append(node('p',archived?t('Chưa có mục nào được lưu trữ.','Nothing archived yet.'):
      notes?t('Lưu ý tưởng hoặc việc cần nhớ ở đây.','Keep ideas or reminders here.'):t('Lưu tài liệu riêng để mở lại khi cần.','Keep private documents here for later.')))
    for(const r of visible){
      const name=notes?r.title:r.name
      const edit=button(notes?t('Mở ghi chú','Open note'):t('Đổi tên','Rename'),()=>editPrivate(()=>notes?noteForm(r,done):documentForm(r,done)))
      const get=button(t('Tải về','Download'),()=>privateDownload(r,get))
      const move=button(archived?t('Khôi phục','Restore'):t('Lưu trữ','Archive'),()=>editPrivate(()=>archivePrivate(r,notes,done)))
      for(const b of [edit,get,move])uiNamed(b,name)
      content.append(group('personal-card',node('strong',name),notes?node('p',r.body,'personal-preview'):node('small',personalSize(r.size)),
        group('personal-tools',!notes&&get,(!archived||notes)&&edit,move)))
    }
    if(data.next[section])content.append(button(t('Xem thêm','Show more'),()=>loadSection(section,archived,true)))
  }
  openForm(t('Góc cá nhân','My space'),[nav,content],null,saveText,{hint:t('Chỉ bạn xem được trong ','Only you can see this in ')+me.organization+'.'})
  requestAnimationFrame(()=>{if(nav.isConnected)nav.querySelector('[aria-pressed=true]').focus()})
}
function noteForm(note,done){
  const title=field('title',t('Tiêu đề','Title'),'text',note?.title||'')
  const body=bText('body',t('Nội dung','Note'),note?.body||'',false)
  title.lastChild.setAttribute('data-personal','');title.lastChild.maxLength=160;body.lastChild.maxLength=10000;body.lastChild.rows=7
  const id=note?.id||crypto.randomUUID()
  openForm(note?t('Sửa ghi chú','Edit note'):t('Thêm ghi chú','Add note'),[title,body],async v=>{
    if(!v.title)throw fieldError('title',t('Nhập tiêu đề.','Enter a title.'))
    const item={title:v.title,body:v.body||'',archived:!!note?.archived}
    const saved=await personalRequest('/notes/'+id,'PUT',{...item,expected_version:note?.version||0})
    return done({...item,id,version:saved.version})
  })
}
function archivePrivate(r,notes,done){
  const action=r.archived?t('Khôi phục','Restore'):t('Lưu trữ','Archive')
  openForm(action,[group('personal-content',node('strong',r.title||r.name))],async()=>{
    const saved=await personalRequest((notes?'/notes/':'/documents/')+r.id,notes?'PUT':'PATCH',
      {title:r.title,body:r.body,expected_version:r.version,archived:!r.archived})
    return done({...r,version:saved.version,archived:!r.archived},!!r.archived)
  },action,{hint:r.archived?t('Mục này sẽ hiện lại trong danh sách.','This item will return to your list.'):t('Bạn có thể khôi phục từ mục Đã lưu trữ.','You can restore this from Archived.')})
}
`

export const personalStyles = `
#personal-open{white-space:normal;text-align:left}
.personal-photo{border-radius:50%;display:block;object-fit:cover}
.personal-tabs{display:flex;gap:4px;border-bottom:1px solid var(--line)}
.personal-tabs button{flex:1;padding:6px;border:0;border-radius:0;background:none;color:var(--muted);white-space:normal}
.personal-tabs button[aria-pressed=true]{color:var(--ink);box-shadow:inset 0 -3px var(--accent,currentColor)}
.personal-content,.personal-card,.personal-info{display:grid;gap:12px;min-width:0;overflow-wrap:anywhere}
.personal-card{padding:16px;border:1px solid var(--line);border-radius:14px}
.personal-content p,.personal-tools small{min-width:0;overflow-wrap:anywhere;margin:0}
.personal-info{gap:3px;flex:1}
.personal-tools{display:flex;align-items:center;gap:8px;flex-wrap:wrap}
.personal-preview,.personal-body{white-space:pre-wrap}
.personal-preview{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden}
.personal-saved{font-weight:600;color:var(--accent,currentColor)}
`
