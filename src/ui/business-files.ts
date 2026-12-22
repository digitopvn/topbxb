export const filesView = String.raw`
function attachmentButton(kind,record,webStamp){
 const transferCall=(name,args)=>call(name,args,undefined,false,false,webStamp)
 if(!enabled('files')||!enabled(kind+'s')||!me.scopes.includes('work:read'))return null
 const name=record.title||record.name,context={kind,ref:record.ref}
 const trigger=button(t('Tệp','Files'),openFiles)
 trigger.setAttribute('aria-label',trigger.textContent+' · '+name)
 return trigger

 function openFiles(event){
  event.stopPropagation()
  const list=group('file-list'),status=node('p'),feedback=group('b-tools'),picker=node('input')
  status.setAttribute('role','status');feedback.setAttribute('role','alert')
  const formats={pdf:'application/pdf',jpg:'image/jpeg',jpeg:'image/jpeg',png:'image/png',webp:'image/webp',mp4:'video/mp4',txt:'text/plain',csv:'text/csv'}
  picker.type='file';picker.hidden=true;picker.accept=Object.keys(formats).map(ext=>'.'+ext).join(',')
  const hint=t('PDF, JPG, PNG, WebP, MP4, TXT hoặc CSV, tối đa 25 MiB.','PDF, JPG, PNG, WebP, MP4, TXT or CSV, up to 25 MiB.')
  const policy=node('small',t('Chỉ người tải tệp lên mới có thể thêm phiên bản tại hồ sơ gốc.','Only the uploader can add versions on the original record.'))
  policy.hidden=true
  const upload=group('b-detail',button(t('Tải tệp lên','Upload file'),()=>choose(),'primary'),node('small',hint),picker)
  upload.hidden=true
  const panel=group('b-detail',upload,status,feedback,policy,list)
  // Keep the original controls and submit handler so opening a file never loses a task draft.
  const layout={side:dialog.classList.contains('side')}
  const previous=dialog.open&&[byId('modal-title').textContent,[...fields.children],save.hidden?null:editor.onsubmit,save.textContent,
   {...layout,hint:[...byId('modal-hint').childNodes],extra:[...byId('modal-extra').childNodes],dirty:!save.hidden&&formClean!==formState()}]
  const problem=byId('problem').textContent
  openForm(labels.files+' · '+name,[panel],null,saveText,layout)
  if(previous){
   // Every way out of this dialog returns to the draft beneath it.
   const leave=byId('modal-close'),outside=e=>{if(e.target===dialog&&layout.side)back(e)}
   const settle=()=>{dialog.removeEventListener('cancel',back,true);dialog.removeEventListener('pointerdown',outside,true);dialog.removeEventListener('close',settle);leave.onclick=closeForm}
   const back=e=>{
    e.preventDefault();e.stopImmediatePropagation();settle()
    openForm(...previous);if(previous[2])editor.onsubmit=previous[2]
    byId('problem').textContent=problem;requestAnimationFrame(()=>trigger.focus())
   }
   cancel.textContent=t('Quay lại','Back');cancel.onclick=back;leave.onclick=back
   dialog.addEventListener('cancel',back,true);dialog.addEventListener('pointerdown',outside,true);dialog.addEventListener('close',settle)
  }
  async function run(message,work){
   if(list.ariaBusy==='true')return
   list.ariaBusy='true';status.textContent=message;feedback.replaceChildren()
   panel.querySelectorAll('button').forEach(b=>b.disabled=true)
   try{status.textContent=(await work())||''}
   catch(err){
    status.textContent=''
    const text=err instanceof TypeError?t('Kiểm tra kết nối rồi thử lại.','Check your connection and try again.'):err.message
    feedback.replaceChildren(node('p',text,'red'),button(t('Thử lại','Retry'),()=>run(message,work)))
   }finally{
    list.ariaBusy='false';panel.querySelectorAll('button').forEach(b=>b.disabled=false)
   }
  }
  async function transfer(path,body,mime){
   const headers={...(webStamp?{'X-WebMCP':webStamp}:{}),'X-Workspace':document.querySelector('meta[name=workspace]')?.content||'','Accept-Language':vi?'vi':'en'}
   if(body)headers['Content-Type']=mime
   const response=await fetch(path,{method:body?'PUT':'GET',body,headers,mode:'same-origin',redirect:'error',cache:'no-store'})
   if(response.status===401)location.assign('/login')
   if(response.status===409&&(await response.json()).error?.code==='WORKSPACE_CHANGED')location.reload()
   if(response.status===422)throw Error(t('Nội dung tệp không khớp. Hãy kiểm tra tệp gốc.','File contents do not match. Check the original file.'))
   // A lost response can leave the upload accepted. Only finalize can verify that on retry.
   if(!response.ok&&!(body&&response.status===404))throw Error(t('Không thể truy cập tệp. Kiểm tra quyền và thử lại.','File unavailable. Check your access and retry.'))
   return response
  }
  function choose(previousFile){
   picker.value=''
   picker.onchange=()=>{
    const file=picker.files[0]
    if(!file)return
    const mime=formats[file.name.split('.').pop().toLowerCase()]
    if(typeof mime!=='string'||!file.size||file.size>25*1024*1024||file.name.length>150){
     feedback.replaceChildren(node('p',t('Chọn tệp có nội dung, tên tối đa 150 ký tự. ','Choose a non-empty file with a name of up to 150 characters. ')+hint,'red'));return
    }
    const prepareKey=crypto.randomUUID(),finalizeKey=crypto.randomUUID()
    let upload,sent=false
    run(t('Đang tải lên…','Uploading…'),async()=>{
     if(!upload){
      const hash=await crypto.subtle.digest('SHA-256',await file.arrayBuffer())
      const sha256=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('')
      upload=await transferCall('files_prepare_upload',{...context,name:file.name,mime,size:file.size,sha256,version_of:previousFile?.file_ref,idempotency_key:prepareKey})
     }
     if(!sent)sent=(await transfer(upload.upload_path,file,mime)).ok
     await transferCall('files_finalize',{file_ref:upload.file_ref,idempotency_key:finalizeKey})
     await load()
     return t('Đã tải lên ','Uploaded ')+file.name
    })
   }
   picker.click()
  }
  async function load(before){
   const page=await transferCall('files_list',{...context,before})
   upload.hidden=!page.can_upload
   if(!before)list.replaceChildren()
   else list.lastChild.remove()
   for(const f of page.files){
    const version=t('Phiên bản ','Version ')+f.version,caption=f.name+' · '+version
    const download=button(t('Tải xuống','Download'),()=>run(t('Đang tải xuống…','Downloading…'),async()=>{
     const info=await transferCall('files_open',{file_ref:f.file_ref})
     const blob=await (await transfer(info.download_path)).blob()
     if(!dialog.open||!panel.isConnected)return
     const url=URL.createObjectURL(blob),a=link(info.name,url)
     a.download=info.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
     return t('Đã bắt đầu tải ','Download started for ')+info.name
    }))
    download.setAttribute('aria-label',download.textContent+' · '+caption)
    const revise=button(t('Bản mới','New version'),()=>choose(f))
    revise.setAttribute('aria-label',revise.textContent+' · '+caption)
    list.append(group('file-line',icon('files'),uiTwo(f.name,version+' · '+Math.ceil(f.size/1024)+' KiB'),group('ui-actions',download,f.can_version&&revise)))
   }
   if(page.next)list.append(button(t('Xem thêm','Show more'),()=>run(loading,()=>load(page.next))))
   policy.hidden=!page.can_upload||!list.childElementCount
   if(!list.childElementCount)return t('Chưa có tệp đính kèm.','No files attached yet.')
  }
  const loading=t('Đang tải danh sách tệp…','Loading files…')
  run(loading,()=>load())
 }
}
`
