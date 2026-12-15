// Browser tools return a receipt. File bytes and authenticated paths stay on the page.
export const webFiles = String.raw`
function webTransfer(scope,op,data,input){
  const upload=op.name==='files_prepare_upload'
  const path=upload?data.upload_path:data.download_path
  const type=op.name==='exports_create'?'exports':'files'
  if(path!=='/v1/'+type+'/'+(data.job_ref||data.file_ref)+'/content')throw Error()
  const name=data.name||input.name||input.kind+'.csv'
  const label=upload?t('Chọn tệp đã chuẩn bị','Select prepared file'):t('Tải tệp về','Download file')
  const picker=node('input')
  picker.type='file';picker.hidden=true
  const progress=node('p',name)
  progress.setAttribute('role','status')
  const action=button(label,e=>{
    if(!e.isTrusted||scope.signal.aborted)return
    if(upload){picker.value='';picker.click()}
    else transfer()
  },'primary')
  picker.onchange=()=>{if(picker.files[0])transfer(picker.files[0])}
  openForm(label,[progress,picker,action])
  const cancel=new AbortController()
  const signal=AbortSignal.any([scope.signal,cancel.signal])
  dialog.addEventListener('close',()=>cancel.abort(),{once:true})
  async function transfer(file){
    if(action.disabled||signal.aborted)return
    action.disabled=true
    progress.textContent=t('Đang xử lý…','Working…')
    try{
      const headers={'X-Workspace':scope.workspace,'X-WebMCP':scope.catalog}
      if(upload){
        if(file.name!==name||file.size!==input.size)throw Error()
        headers['Content-Type']=input.mime
      }
      const response=await fetch(path,{method:upload?'PUT':'GET',body:file,headers,signal,mode:'same-origin',redirect:'error',cache:'no-store'})
      if(!response.ok&&!(upload&&response.status===404))throw Error()
      if(upload){
        await call('files_finalize',{file_ref:data.file_ref,idempotency_key:'browser-file-'+data.file_ref},signal,true,false,scope.catalog)
      }else{
        const blob=await response.blob()
        signal.throwIfAborted()
        const url=URL.createObjectURL(blob)
        const a=link(name,url)
        a.download=name;a.click()
        setTimeout(()=>URL.revokeObjectURL(url),30000)
      }
      signal.throwIfAborted()
      dialog.close()
      notice(upload?t('Đã tải tệp lên.','File uploaded.'):t('Đã bắt đầu tải tệp.','Download started.'))
    }catch{
      if(!signal.aborted)progress.textContent=t('Kiểm tra tệp và quyền truy cập rồi thử lại.','Check the file and your access, then retry.')
    }finally{action.disabled=false}
  }
}
`
