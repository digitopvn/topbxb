// Private files never become public URLs or shared customer attachments.
export const personalFiles = String.raw`
function personalAvatar(value,name,size){
  if(!value)return uiAvatar(name,size)
  const img=node('img',null,'personal-photo')
  img.width=img.height=size;img.alt='';img.src=value
  return img
}
function privatePicker(accept,apply){
  const input=node('input')
  input.type='file';input.hidden=true;input.accept=accept
  input.onchange=async()=>{
    const file=input.files?.[0];if(!file||save.disabled)return
    // No file input name: only an explicitly prepared file can be saved.
    const problem=byId('problem')
    problem.textContent=t('Đang chuẩn bị…','Preparing…')
    save.disabled=cancel.disabled=true
    try{
      await apply(file);problem.textContent=''
      formClean='';editor.dispatchEvent(new Event('input',{bubbles:true}))
    }catch(e){problem.textContent=e.message;problem.focus()}
    finally{save.disabled=cancel.disabled=false;input.value=''}
  }
  return input
}
async function portraitJPEG(file){
  const hint=t('Chọn ảnh JPG, PNG hoặc WebP dưới 10 MB.','Choose a JPG, PNG or WebP image up to 10 MB.')
  if(!file.size||file.size>10*1024*1024||!['image/jpeg','image/png','image/webp'].includes(file.type))throw Error(hint)
  const picture=await createImageBitmap(file).catch(()=>null)
  if(!picture)throw Error(hint)
  try{
    const canvas=node('canvas'),side=Math.min(picture.width,picture.height)
    canvas.width=canvas.height=Math.min(320,side)
    const ctx=canvas.getContext('2d')
    ctx.fillStyle='#fff';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(picture,(picture.width-side)/2,(picture.height-side)/2,side,side,0,0,canvas.width,canvas.height)
    return canvas.toDataURL('image/jpeg',0.84)
  }finally{picture.close()}
}
function profileForm(p,done){
  let avatar=p.avatar
  const name=field('display_name',t('Tên hiển thị','Display name'),'text',p.display_name,false)
  const title=field('job_title',t('Chức danh','Job title'),'text',p.job_title,false)
  const bio=bText('bio',t('Giới thiệu','About me'),p.bio,false)
  name.lastChild.placeholder=me.name;name.lastChild.maxLength=title.lastChild.maxLength=100;bio.lastChild.maxLength=1000
  const photo=group('personal-photo')
  const change=value=>{
    avatar=value;photo.replaceChildren(personalAvatar(value,name.lastChild.value||me.name,72))
    remove.hidden=!value
  }
  const input=privatePicker('image/jpeg,image/png,image/webp',async file=>change(await portraitJPEG(file)))
  const choose=button(t('Chọn ảnh','Choose photo'),()=>input.click())
  const remove=button(t('Gỡ ảnh','Remove photo'),()=>{change('');formClean='';choose.focus();editor.dispatchEvent(new Event('input'))})
  change(avatar)
  openForm(t('Sửa hồ sơ','Edit profile'),[group('personal-tools',photo,choose,remove,input),
    node('small',t('Ảnh sẽ được cắt vuông ở giữa.','Your photo will be cropped to a centered square.')),name,title,bio],
    async v=>{
      const data={display_name:v.display_name||'',job_title:v.job_title||'',bio:v.bio||'',avatar}
      const result=await personalRequest('/profile','PUT',{...data,expected_version:p.version})
      Object.assign(p,data,{version:result.version});showPersonalProfile(p)
      return done()
    },saveText,{hint:t('Chỉ bạn thấy thông tin này. Tên trong nhóm và quyền truy cập giữ nguyên.','Only you see these details. Your team name and access stay the same.')})
}
const personalSize=bytes=>bytes<1048576?Math.ceil(bytes/1024)+' KB':(bytes/1048576).toFixed(1)+' MB'
// Operating systems sometimes report CSV as Excel, or no MIME at all. The server also checks bytes.
const privateFormats={
  pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',mp4:'video/mp4',
  txt:'text/plain',csv:'text/csv',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation'
}
function documentForm(doc,done){
  let selected,id=doc?.id
  const name=field('name',t('Tên tài liệu','Document name'),'text',doc?.name||'')
  name.lastChild.dataset.personal='';name.lastChild.maxLength=150
  const status=node('small',t('Tối đa 25 MB. PDF, Word, Excel, PowerPoint, ảnh, MP4, TXT hoặc CSV.','Up to 25 MB. PDF, Word, Excel, PowerPoint, photos, MP4, TXT or CSV.'))
  status.setAttribute('role','status')
  const input=privatePicker('.pdf,.jpg,.jpeg,.png,.webp,.mp4,.txt,.csv,.docx,.xlsx,.pptx',file=>{
    const ext=file.name.match(/^.+\.([a-z0-9]+)$/i)?.[1].toLowerCase()
    if(!file.size||file.size>25*1024*1024||!Object.hasOwn(privateFormats,ext))
      throw Error(t('Chọn tệp được hỗ trợ, có nội dung và không quá 25 MB.','Choose a supported, non-empty file up to 25 MB.'))
    selected=file.slice(0,file.size,privateFormats[ext]);id=crypto.randomUUID();name.lastChild.value=file.name
    status.textContent=file.name+' · '+personalSize(file.size)
  })
  const pick=button(t('Chọn tệp','Choose file'),()=>input.click())
  openForm(doc?t('Đổi tên tài liệu','Rename document'):t('Thêm tài liệu','Add document'),[
    !doc&&group('personal-tools',pick,input,status),name
  ],async v=>{
    if(!doc&&!selected)throw Error(t('Chọn tệp để tải lên.','Choose a file to upload.'))
    if(!v.name||v.name.length>150)throw fieldError('name',t('Nhập tên tệp tối đa 150 ký tự.','Enter a file name up to 150 characters.'))
    const path='/documents/'+id
    const result=doc?await personalRequest(path,'PATCH',{name:v.name,archived:doc.archived,expected_version:doc.version}):
      await personalRequest(path,'PUT',selected,v.name)
    return done({...doc,id,name:v.name,version:result.version,size:doc?.size??selected.size,archived:doc?.archived??false})
  },doc?saveText:t('Tải lên','Upload'),{hint:t('Giữ nguyên phần đuôi tệp khi đổi tên.','Keep the file extension when renaming.')})
}
async function privateDownload(doc,control){
  if(control.disabled)return
  control.disabled=true
  try{
    const blob=await personalRequest('/documents/'+doc.id,'GET',null,null,true)
    const url=URL.createObjectURL(blob),a=link(doc.name,url)
    a.download=doc.name;a.click()
    setTimeout(()=>URL.revokeObjectURL(url),30000)
  }catch(e){if(control.isConnected)byId('problem').textContent=e.message}
  finally{control.disabled=false}
}
`
