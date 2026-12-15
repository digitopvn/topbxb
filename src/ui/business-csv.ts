export const csvView = String.raw`
function csvButton(kind,webStamp){
 const transferCall=(name,args)=>call(name,args,undefined,false,false,webStamp)
 const leads=kind==='leads',canImport=enabled('imports'),canExport=enabled('exports')
 if(!admin||!me.scopes.includes('org:admin')||!enabled(leads?'customers':kind)||(leads&&!enabled('crm'))||(!canImport&&!canExport))return null
 const title=leads?t('Khách tiềm năng','Leads'):labels[kind]
 const label=canImport&&canExport?t('Nhập / xuất CSV','Import / export CSV'):canImport?labels.imports:labels.exports
 return button(label,openCsv)

 function openCsv(){
  const source=field('source',t('Tên nguồn dữ liệu','Data source name'),'text','spreadsheet'),input=source.lastChild
  const picker=node('input'),review=group('b-detail'),pages=group('b-detail')
  const progress=node('small'),problem=group('b-detail')
  progress.setAttribute('role','status');problem.setAttribute('role','alert')
  review.setAttribute('aria-live','polite');pages.setAttribute('aria-live','polite')
  input.maxLength=64;input.autocomplete='off'
  picker.type='file';picker.accept='.csv,text/csv';picker.hidden=true
  const choose=button(t('Chọn CSV để xem trước','Choose CSV to preview'),()=>{picker.value='';picker.click()},'primary')
  const template=button(t('Tải mẫu','Download template'),()=>run(t('Đang lấy mẫu…','Getting template…'),async()=>{
   const info=await transferCall('imports_template',{kind})
   download(new Blob(['\uFEFF',info.header,'\r\n'],{type:'text/csv;charset=utf-8'}),kind+'-template.csv')
  }))
  const panel=group('b-detail',node('small',me.organization),
   canImport&&group('b-detail',node('strong',labels.imports),
    node('small',!leads&&kind!=='customers'?t('Dùng mẫu UTF-8 với 1–25 dòng và mã riêng cho từng dòng.','Use the UTF-8 template with 1–25 rows and a unique code per row.'):t('Dùng mẫu UTF-8 với 1–25 dòng. Điền mã riêng và tên ở hai cột đầu.','Use the UTF-8 template with 1–25 rows. Enter a unique code and name in the first two columns.')),
    source,node('small',!leads&&kind!=='customers'?t('Giữ nguyên tên nguồn khi nhập tiếp.','Reuse this source name for later batches.'):t('Giữ nguyên tên nguồn khi nhập tiếp. Khách hàng và khách tiềm năng dùng chung mã trong mỗi nguồn.','Reuse this name for later batches. Customers and leads share codes within each source.')),
    group('b-tools',template,choose,picker),review),
   canExport&&group('b-detail',node('strong',labels.exports),
    node('small',!leads&&kind!=='customers'?t('Mỗi tệp chứa tối đa 500 dòng bạn có quyền xem.','Up to 500 visible records per file.'):leads?t('Tất cả khách tiềm năng mới, đã liên hệ hoặc đủ điều kiện bạn được xem, mỗi tệp tối đa 500 dòng.','All visible new, contacted or qualified leads, up to 500 rows per file.'):
      t('Tất cả hồ sơ khách hàng bạn được xem, kể cả khách tiềm năng, mỗi tệp tối đa 500 dòng.','All visible customer records including leads, up to 500 rows per file.')),
    button(t('Tải CSV riêng tư','Download private CSV'),()=>exportPage(0)),pages),
   progress,problem)
  openForm(title+' · CSV',[panel])
  dialog.addEventListener('close',()=>panel.remove(),{once:true})
  const active=()=>dialog.open&&panel.isConnected
  const invalidFile=t('Chọn tệp CSV định dạng UTF-8 theo mẫu, tối đa 150.000 ký tự.','Choose a UTF-8 CSV matching the template, up to 150,000 characters.')
  const stale=t('Dữ liệu đã thay đổi hoặc bản xem trước đã hết hạn. Xem trước lại để tiếp tục.','Data changed or the preview expired. Preview again to continue.')
  const errors={
   INVALID_CSV:invalidFile,INVALID_HEADERS:t('Tải mẫu và giữ nguyên tên, thứ tự các cột.','Download the template and keep its column names and order.'),
   INVALID_BATCH_SIZE:t('Mỗi tệp cần 1–25 dòng dữ liệu.','Include 1–25 data rows per file.'),STALE_PREVIEW:stale,
   INVALID_COLUMNS:t('Kiểm tra số cột và độ dài mỗi ô.','Check the column count and cell lengths.'),
   DUPLICATE_ROW:t('Mã đã xuất hiện trong tệp.','The first column repeats a code in this file.'),
   SOURCE_CONFLICT:t('Hồ sơ đã nhập có dữ liệu khác. Kiểm tra bản gốc.','This code was imported with different data. Check the original.'),
   AMBIGUOUS_MATCH:t('Dùng email của người phụ trách.','Use the owner’s email address.'),
   NOT_FOUND:t('Kiểm tra email và quyền của người phụ trách.','Check the owner’s email and access.')
  }
  async function run(message,work){
   if(!active()||panel.ariaBusy==='true')return
   panel.ariaBusy='true';progress.textContent=message;problem.replaceChildren()
   const controls=panel.querySelectorAll('button,input')
   controls.forEach(el=>el.disabled=true)
   try{await work()}catch(e){
    const text=e instanceof TypeError?t('Kiểm tra kết nối rồi thử lại.','Check your connection and retry.'):e.code==='NOT_FOUND'?e.message:errors[e.code]||e.message
    problem.append(node('span',text,'red'))
   }finally{
    panel.ariaBusy='false';progress.textContent='';controls.forEach(el=>el.disabled=false)
   }
  }
  function download(blob,name){
   if(!active())return
   const url=URL.createObjectURL(blob),a=link(name,url)
   a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  input.oninput=()=>{review.replaceChildren();problem.replaceChildren()}
  picker.onchange=()=>{
   const file=picker.files[0]
   if(file)preview(file)
  }
  function preview(file,key=crypto.randomUUID()){
   run(t('Đang kiểm tra…','Checking…'),async()=>{
    review.replaceChildren()
    const source=input.value.trim()
    if(!/^[A-Za-z0-9._-]{1,64}$/.test(source))throw Error(t('Đặt tên nguồn bằng chữ không dấu, số, dấu chấm, gạch ngang hoặc gạch dưới.','Use letters A–Z, numbers, dots, hyphens or underscores for the source name.'))
    if(!/\.csv$/i.test(file.name)||!file.size||file.size>450003)throw Error(invalidFile)
    let csv
    try{csv=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}catch{throw Error(invalidFile)}
    if(!csv.length||csv.length>150000||csv.includes('\0'))throw Error(invalidFile)
    if(!active())return
    review.append(node('strong',file.name))
    let info
    try{
     info=await transferCall('imports_preview',{kind,source,csv,idempotency_key:key})
     // Retry receipts omit the counts. Reconcile them against this user's private batch.
     if(info.replayed){
      const job=await transferCall('jobs_get',{job_ref:info.job_ref})
      if(!info.digest||job.status!=='preview'||Date.parse(job.expires_at)<=Date.now()){
       review.append(button(t('Xem trước lại','Preview again'),()=>preview(file)))
       throw Error(stale)
      }
      info={...info,valid:true,expires_at:job.expires_at,skipped:job.skipped,create:job.row_count-job.skipped}
     }
    }catch(e){
     if(!e.code&&e instanceof TypeError)review.append(button(t('Thử lại','Retry'),()=>preview(file,key)))
     throw e
    }
    if(!info.valid){
     review.append(node('span',t('Chưa nhập dữ liệu. Sửa tệp rồi chọn lại.','Nothing imported. Correct the file and choose it again.'),'red'))
     const hint=t('Kiểm tra mã, tên, loại, email, số điện thoại và ngày tháng.','Check the code, name, type, email, phone and dates.')
     for(const e of info.errors)review.append(node('small',t('Dòng ','Row ')+e.row+' · '+(errors[e.code]||hint)))
     return
    }
    review.append(node('p',t('Sẽ tạo '+info.create+' hồ sơ, bỏ qua '+info.skipped+' dòng đã nhập.','New records · '+info.create+'   Already imported · '+info.skipped)))
    if(!info.create)return
    const applyKey=crypto.randomUUID()
    const apply=button(t('Xác nhận nhập '+info.create+' hồ sơ','Confirm import ('+info.create+')'),()=>run(t('Đang nhập…','Importing…'),async()=>{
     try{
      const result=await transferCall('imports_apply',{job_ref:info.job_ref,digest:info.digest,idempotency_key:applyKey})
      const created=result.created??info.create,skipped=result.skipped??info.skipped
      review.replaceChildren(node('strong',t('Đã tạo '+created+' hồ sơ, bỏ qua '+skipped+' dòng.','Created · '+created+'   Skipped · '+skipped)))
      await refresh()
     }catch(e){
      if(e.code==='STALE_PREVIEW'||e.code==='VERSION_CONFLICT'){
       review.replaceChildren(node('strong',file.name),button(t('Xem trước lại','Preview again'),()=>preview(file)))
       throw Error(stale)
      }
      throw e
     }
    }),'primary')
    review.append(node('small',t('Hãy sao lưu trước khi nhập. Không thể tự động hoàn tác. Xác nhận trước ','Back up first. Imports cannot be undone automatically. Confirm before ')+bDate(info.expires_at,true)),apply)
   })
  }
  function exportPage(offset,revision){
   run(t('Đang chuẩn bị tệp…','Preparing file…'),async()=>{
    const page=await transferCall('exports_create',{kind,offset,idempotency_key:crypto.randomUUID()})
    if(!active())return
    if(offset&&(!page.row_count||!revision||revision!==page.revision)){
     pages.replaceChildren(node('p',t('Danh sách đã thay đổi. Bỏ các trang vừa tải và xuất lại từ đầu.','Records changed. Discard the previous pages and start the export again.'),'red'),button(t('Tải lại từ đầu','Restart export'),()=>exportPage(0)))
     return
    }
    if(!page.row_count){pages.replaceChildren(node('small',t('Không có hồ sơ để xuất.','No records to export.')));return}
    const headers={...(webStamp?{'X-WebMCP':webStamp}:{}),'X-Workspace':document.querySelector('meta[name=workspace]')?.content||'','Accept-Language':vi?'vi':'en'}
    const res=await fetch(page.download_path,{headers,mode:'same-origin',redirect:'error',cache:'no-store'})
    if(res.status===401){location.assign('/login');return}
    if(res.status===409&&(await res.json()).error?.code==='WORKSPACE_CHANGED'){location.reload();return}
    if(!res.ok)throw Error(t('Không thể tải tệp. Kiểm tra quyền rồi tải lại trang dữ liệu này.','Download unavailable. Check access and retry this page.'))
    const range=(offset+1)+'–'+(offset+page.row_count)
    download(await res.blob(),kind+'-'+range+'.csv')
    pages.replaceChildren(node('small',t('Đã bắt đầu tải dòng ','Download started for rows ')+range))
    if(page.next_offset!=null)pages.append(node('small',t('Giữ nguyên danh sách trong khi tải các trang còn lại.','Keep records unchanged until all pages finish downloading.')),button(t('Tải trang tiếp theo','Download next page'),()=>exportPage(page.next_offset,page.revision)))
   })
  }
 }
}
`
