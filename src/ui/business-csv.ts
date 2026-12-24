export const csvView = String.raw`
// Labels, common spellings of each column and what a row needs. The header itself comes from the server.
const csvFields={
  external_id:[t('Mã riêng','Unique code'),'external id|id|ma|ma rieng|ma khach|ma khach hang|ma du an|ma cong viec|code|key'],
  name:[t('Tên','Name'),'name|ten|ho ten|ten khach|ten khach hang|khach hang|cong ty|ten du an|customer name|full name|company'],
  title:[t('Tên công việc','Task name'),'title|ten cong viec|cong viec|viec|task|task name'],
  email:['Email','email|e mail|mail|dia chi email'],phone:[t('Điện thoại','Phone'),'phone|dien thoai|so dien thoai|sdt|mobile|tel|phone number'],
  kind:[t('Loại (company, individual)','Type (company, individual)'),'kind|type|loai|loai khach'],owner:[t('Email người phụ trách','Owner’s email'),'owner|phu trach|nguoi phu trach|email phu trach|sales'],
  notes:[t('Ghi chú','Notes'),'notes|note|ghi chu'],next_step:[t('Bước tiếp theo','Next step'),'next step|buoc tiep theo|viec tiep theo'],
  lead_source:[t('Nguồn','Source'),'lead source|nguon|nguon khach|source|kenh'],next_on:[t('Ngày liên hệ (YYYY-MM-DD)','Follow-up date (YYYY-MM-DD)'),'next on|ngay lien he|ngay hen|follow up date|follow up'],
  team:[t('Nhóm','Team'),'team|nhom'],customer:[t('Khách hàng (@mã hoặc tên)','Customer (@code or name)'),'customer|khach hang|khach'],description:[t('Mô tả','Description'),'description|mo ta'],
  project:[t('Dự án (@mã hoặc tên)','Project (@code or name)'),'project|du an'],parent:[t('Việc cha (@mã)','Parent task (@code)'),'parent|viec cha'],assignee:[t('Người làm','Assignee'),'assignee|nguoi lam|phu trach|nguoi phu trach'],
  due_at:[t('Hạn có giờ (ISO)','Deadline with time (ISO)'),'due at'],due_date:[t('Hạn (YYYY-MM-DD)','Due date (YYYY-MM-DD)'),'due date|han|han chot|deadline'],timezone:[t('Múi giờ','Time zone'),'timezone|mui gio'],
  from_kind:[t('Loại hồ sơ A','Record A type'),'from kind'],from_ref:[t('Hồ sơ A (@mã)','Record A (@code)'),'from ref'],to_kind:[t('Loại hồ sơ B','Record B type'),'to kind'],to_ref:[t('Hồ sơ B (@mã)','Record B (@code)'),'to ref'],
  relation:[t('Quan hệ','Relation'),'relation|quan he']
}
const csvNeeds={members:['external_id','email'],customers:['external_id','name'],leads:['external_id','name'],projects:['external_id','name','team'],tasks:['external_id','title','project'],relations:['external_id','from_kind','from_ref','to_kind','to_ref']}
const csvShown={members:['email'],customers:['name','phone','email','next_step'],leads:['name','phone','email','lead_source'],projects:['name','team','customer'],tasks:['title','project','assignee','due_date'],relations:['from_ref','relation','to_ref']}
// Rows of these kinds never point at an earlier row, so a longer file can run in several batches of 25.
const csvSplits=['customers','leads','members'],csvBatch=25,csvMost=100
const csvCell=value=>'"'+String(value??'').replace(/"/g,'""')+'"'
const csvText=rows=>rows.map(row=>row.map(csvCell).join(',')).join('\r\n')
// Vietnamese Excel separates columns with semicolons, so the header decides the separator.
function csvParse(text){
  text=text.replace(/^\uFEFF/,'')
  let head='',quoted=false
  for(const char of text){if(char==='"')quoted=!quoted;else if(!quoted&&(char==='\n'||char==='\r'))break;else if(!quoted)head+=char}
  const comma=[',',';','\t'].map(mark=>[head.split(mark).length,mark]).sort((a,b)=>b[0]-a[0])[0][1]
  const rows=[];let row=[],cell='',open=false
  const endCell=()=>{row.push(cell.trim());cell=''},endRow=()=>{endCell();if(row.some(Boolean))rows.push(row);row=[]}
  for(let i=0;i<text.length;i++){
    const char=text[i]
    if(open){if(char!=='"')cell+=char;else if(text[i+1]==='"'){cell+='"';i++}else open=false}
    else if(char==='"'&&!cell.trim()){cell='';open=true}
    else if(char===comma)endCell()
    else if(char==='\n'||char==='\r'){if(char==='\r'&&text[i+1]==='\n')i++;endRow()}
    else cell+=char
  }
  if(open)return null
  if(cell||row.length)endRow()
  return rows
}
const csvPlain=text=>dayFold(text).replace(/[^a-z0-9]+/g,' ').trim()
function csvGuess(fields,header){
  const names=header.map(csvPlain),used=new Set(),map={}
  const exact=header.length===fields.length&&fields.every((f,i)=>header[i]===f)
  fields.forEach((field,i)=>{
    const known=[csvPlain(field),...(csvFields[field]?.[1]||'').split('|')]
    const at=exact?i:known.map(name=>names.findIndex((x,n)=>x===name&&!used.has(n))).find(n=>n>=0)??-1
    if(at>=0)used.add(at)
    map[field]=at
  })
  return map
}
function csvButton(kind,webStamp){
  const transferCall=(name,args)=>call(name,args,undefined,false,false,webStamp)
  const leads=kind==='leads',canImport=enabled('imports'),canExport=enabled('exports')
  if(!admin||!me.scopes.includes('org:admin')||!enabled(leads?'customers':kind)||(leads&&!enabled('crm'))||(!canImport&&!canExport))return null
  const title=leads?t('Khách tiềm năng','Leads'):labels[kind]
  const label=canImport&&canExport?t('Nhập / xuất CSV','Import / export CSV'):canImport?labels.imports:labels.exports
  const short=label.endsWith(' CSV'),opener=button('',openCsv)
  opener.append(...(short?[node('span',label.slice(0,-3),'csv-long'),'CSV']:[label]));opener.id='csv-'+kind
  return opener

  function openCsv(){
    const stored='topbxb.import.'+(document.querySelector('meta[name=workspace]')?.content||'')+'.'+me.member_ref+'.'+kind
    const state={source:'spreadsheet',file:null,rows:null,header:null,fields:null,map:null,lines:null,batches:[],applying:false}
    const picker=node('input'),steps=group('csv-steps'),body=group('csv-body'),pages=group('b-detail'),progress=node('small',null,'busy'),problem=group('b-detail')
    progress.setAttribute('role','status');problem.setAttribute('role','alert');pages.setAttribute('aria-live','polite')
    picker.type='file';picker.accept='.csv,text/csv';picker.hidden=true
    picker.onchange=()=>{if(picker.files[0])read(picker.files[0])}
    const panel=group('csv-panel',steps,body,progress,problem,picker)
    openForm(title+' · CSV',[panel],null,saveText,{hint:me.organization+' · '+t('xem trước trước khi ghi, không gửi tin nhắn cho ai','preview before anything is written, no messages are sent')})
    dialog.classList.add('csv-wide')
    dialog.addEventListener('close',()=>{dialog.classList.remove('csv-wide');if(!state.applying)release();panel.remove()},{once:true})
    const active=()=>dialog.open&&panel.isConnected
    const invalidFile=t('Chọn tệp CSV định dạng UTF-8, có dòng tiêu đề, tối đa 450 KB.','Choose a UTF-8 CSV file with a header row, up to 450 KB.')
    const stale=t('Dữ liệu đã thay đổi hoặc bản xem trước đã hết hạn. Xem trước lại để tiếp tục.','Data changed or the preview expired. Preview again to continue.')
    const errors={
      INVALID_CSV:invalidFile,INVALID_HEADERS:t('Mẫu đã thay đổi. Mở lại cửa sổ này để lấy mẫu mới.','The template changed. Reopen this window to load it.'),
      INVALID_BATCH_SIZE:t('Tệp chưa có dòng dữ liệu nào.','The file has no data rows.'),STALE_PREVIEW:stale,VERSION_CONFLICT:stale,
      INVALID_COLUMNS:t('Ô quá dài hoặc sai số cột','A cell is too long or the column count is wrong'),
      DUPLICATE_ROW:t('Mã bị lặp trong tệp','Code repeated in this file'),
      SOURCE_CONFLICT:t('Mã này đã nhập với dữ liệu khác','This code was imported with different data'),
      AMBIGUOUS_MATCH:t('Trùng tên, hãy dùng email hoặc mã','Several matches, use an email or code'),
      NOT_FOUND:t('Không tìm thấy hồ sơ hoặc người được nhắc tới','A person or record in this row was not found'),
      ALREADY_EXISTS:t('Người này đã có hoặc đã được mời','Already a member or invited'),ALREADY_LINKED:t('Liên kết này đã có','This link already exists'),
      INVALID_LINK:t('Chọn hai hồ sơ khác nhau','Choose two different records'),INVALID_PARENT:t('Việc cha phải cùng dự án','The parent must be in the same project')
    }
    async function run(message,work){
      if(!active()||panel.ariaBusy==='true')return
      panel.ariaBusy='true';progress.textContent=message;problem.replaceChildren()
      const held=[...panel.querySelectorAll('button,input,select')].filter(el=>!el.disabled)
      held.forEach(el=>el.disabled=true)
      try{await work()}catch(e){
        const why=node('span')
        explain(why,e instanceof TypeError?Error(t('Mất kết nối. Kiểm tra mạng rồi thử lại.','Connection lost. Check your network and try again.')):errors[e.code]?Error(errors[e.code]):e)
        problem.append(uiNote('red','',why))
      }finally{panel.ariaBusy='false';progress.textContent='';held.forEach(el=>el.disabled=false)}
    }
    function download(blob,name){
      if(!active())return
      const url=URL.createObjectURL(blob),a=link(name,url)
      a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
    }
    const sheet=(rows,name)=>download(new Blob(['\uFEFF',csvText(rows),'\r\n'],{type:'text/csv;charset=utf-8'}),name)
    function draw(at,...children){
      steps.replaceChildren(canImport?uiSteps([t('Chọn tệp','Choose a file'),t('Ghép cột','Match columns'),t('Xem trước','Preview'),t('Áp dụng','Apply')],at):'')
      problem.replaceChildren();body.replaceChildren(...children.filter(Boolean))
      const head=body.querySelector('h3');if(head&&at){head.tabIndex=-1;head.focus()}
      fields.scrollTop=0;dialog.scrollTop=0
    }
    const foot=(...actions)=>group('ui-actions csv-foot',...actions)
    // An unused preview keeps the private file on the server for an hour. Drop it as soon as it is not needed.
    function release(){for(const b of state.batches)if(b.job_ref&&!b.done)transferCall('jobs_cancel',{job_ref:b.job_ref,idempotency_key:crypto.randomUUID()}).catch(()=>{});state.batches=[]}
    const remember=()=>{try{sessionStorage.setItem(stored,JSON.stringify({file:state.file,batches:state.batches.map(({job_ref,digest,key,create,done})=>({job_ref,digest,key,create,done}))}))}catch{}}
    const forget=()=>{try{sessionStorage.removeItem(stored)}catch{}}
    const pending=()=>{try{const v=JSON.parse(sessionStorage.getItem(stored));return Array.isArray(v?.batches)&&v.batches.length?v:null}catch{return null}}

    // Step 1
    function choose(){
      const source=field('source',t('Tên nguồn dữ liệu','Data source name'),'text',state.source),input=source.lastChild
      input.maxLength=64;input.autocomplete='off';input.oninput=()=>{state.source=input.value.trim()}
      const pick=button('',()=>{picker.value='';picker.click()},'primary with-icon');pick.append(icon('upload'),node('span',t('Chọn tệp CSV','Choose a CSV file')))
      const template=button('',()=>run(t('Đang lấy mẫu…','Getting template…'),async()=>{
        const info=await transferCall('imports_template',{kind})
        download(new Blob(['\uFEFF',info.header,'\r\n'],{type:'text/csv;charset=utf-8'}),kind+'-template.csv')
      }),'with-icon');template.append(icon('download'),node('span',t('Tải mẫu','Download template')))
      const late=canImport&&pending()
      draw(0,late&&uiNote('amber',t('Lần nhập trước chưa rõ kết quả','The last import is unconfirmed'),late.file+' · '+t('Đối chiếu trước khi nhập lại tệp này.','Check it before importing this file again.'),button(t('Đối chiếu','Check now'),()=>reconcile(late),'primary')),
        canImport&&uiCard(t('Nhập ','Import ')+title.toLocaleLowerCase(),{level:'h3'},
          node('p',csvSplits.includes(kind)?t('Tệp UTF-8 có dòng tiêu đề, tối đa '+csvMost+' dòng. Mỗi dòng cần một mã riêng và không đổi, ví dụ mã trong phần mềm cũ hoặc số điện thoại.','A UTF-8 file with a header row and up to '+csvMost+' rows. Each row needs a unique code that stays the same, such as its ID in the old system or a phone number.')
            :t('Tệp UTF-8 có dòng tiêu đề, tối đa '+csvBatch+' dòng. Mỗi dòng cần một mã riêng.','A UTF-8 file with a header row and up to '+csvBatch+' rows. Each row needs a unique code.')),
          source,node('small',t('Giữ nguyên tên nguồn khi nhập tiếp để hệ thống nhận ra dòng đã nhập.','Keep the same source name next time so imported rows are recognized.')+(leads||kind==='customers'?' '+t('Khách hàng và khách tiềm năng dùng chung mã trong mỗi nguồn.','Customers and leads share codes within a source.'):'')),
          group('ui-actions',pick,template)),
        canExport&&uiCard(labels.exports,{level:'h3'},node('p',leads?t('Khách tiềm năng bạn được xem, mỗi tệp tối đa 500 dòng.','Leads you can see, up to 500 rows per file.'):
            kind==='customers'?t('Tất cả hồ sơ khách hàng bạn được xem, kể cả khách tiềm năng, mỗi tệp tối đa 500 dòng.','All customer records you can see including leads, up to 500 rows per file.'):t('Dữ liệu bạn được xem, mỗi tệp tối đa 500 dòng.','Records you can see, up to 500 rows per file.')),
          group('ui-actions',button(t('Tải CSV riêng tư','Download private CSV'),()=>exportPage(0))),pages))
    }
    function read(file){
      run(t('Đang đọc tệp…','Reading the file…'),async()=>{
        if(!/^[A-Za-z0-9._-]{1,64}$/.test(state.source))throw Error(t('Đặt tên nguồn bằng chữ không dấu, số, dấu chấm, gạch ngang hoặc gạch dưới.','Use letters A–Z, numbers, dots, hyphens or underscores for the source name.'))
        if(!/\.csv$/i.test(file.name)||!file.size||file.size>450003)throw Error(invalidFile)
        let text
        try{text=new TextDecoder('utf-8',{fatal:true}).decode(await file.arrayBuffer())}catch{throw Error(t('Tệp chưa ở định dạng UTF-8. Trong Excel, chọn “CSV UTF-8” khi lưu.','This file is not UTF-8. In Excel, save it as “CSV UTF-8”.'))}
        const rows=text.includes('\0')?null:csvParse(text),limit=csvSplits.includes(kind)?csvMost:csvBatch
        if(!rows||!rows.length)throw Error(invalidFile)
        if(rows.length===1)throw Error(errors.INVALID_BATCH_SIZE)
        if(rows.length-1>limit)throw Error(t('Tệp có '+(rows.length-1)+' dòng. Chia thành các tệp tối đa '+limit+' dòng.','This file has '+(rows.length-1)+' rows. Split it into files of up to '+limit+' rows.'))
        state.fields=(await transferCall('imports_template',{kind})).header.split(',')
        if(!active())return
        state.file=file.name;state.header=rows[0];state.rows=rows.slice(1);state.map=csvGuess(state.fields,rows[0])
        match()
      })
    }
    // Step 2
    function match(){
      release()
      const needs=csvNeeds[kind],sample=i=>i<0?'—':state.rows.map(r=>r[i]).find(Boolean)||'—'
      const next=button(t('Xem trước ','Preview ')+state.rows.length+t(' dòng',state.rows.length===1?' row':' rows'),()=>preview(),'primary')
      const unused=node('small'),options=[['-1',t('Không dùng','Not used')],...state.header.map((h,i)=>[String(i),h||t('Cột ','Column ')+(i+1)])]
      const sync=()=>{
        const left=state.header.filter((h,i)=>!Object.values(state.map).includes(i))
        unused.textContent=left.length?t('Cột không dùng: ','Columns not used: ')+left.join(', '):''
        next.disabled=needs.some(f=>state.map[f]<0)
      }
      const rows=state.fields.map(f=>{
        const must=needs.includes(f),shown=node('small',sample(state.map[f])),input=select(options,String(state.map[f]))
        input.setAttribute('aria-label',csvFields[f]?.[0]||f)
        input.onchange=()=>{state.map[f]=Number(input.value);shown.textContent=sample(state.map[f]);sync()}
        return {cells:[uiTwo(csvFields[f]?.[0]||f,must?t('Bắt buộc','Required'):''),input,shown]}
      })
      draw(1,node('h3',t('Ghép cột của ','Match the columns of ')+state.file),
        uiCard(null,{flush:true},uiTable([t('Trường trong TOPBXB','Field in TOPBXB'),t('Cột trong tệp','Column in your file'),t('Ví dụ','Example')],rows,'minmax(160px,1fr) minmax(170px,1fr) minmax(120px,1fr)',t('Ghép cột','Match columns'))),
        unused,foot(button(t('Chọn tệp khác','Choose another file'),choose),next))
      sync()
    }
    const at=(line,f)=>state.map[f]<0?'':line.cells[state.map[f]]||''
    // The server decides. This only names the likely reason for its generic row error.
    function reason(line,code){
      if(code!=='INVALID_VALUE')return errors[code]||t('Kiểm tra dữ liệu của dòng này','Check this row')
      const v=f=>at(line,f),missing=csvNeeds[kind].find(f=>!v(f))
      if(missing)return t('Thiếu ','Missing ')+csvFields[missing][0].toLocaleLowerCase()
      if(v('email')&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v('email')))return t('Email chưa đúng','Check the email')
      if(v('phone')&&!/^[+\d(][\d() .-]{4,39}$/.test(v('phone')))return t('Số điện thoại chưa đúng','Check the phone number')
      if(v('kind')&&!['company','individual'].includes(v('kind')))return t('Loại phải là company hoặc individual','Type must be company or individual')
      if(['next_on','due_date'].some(f=>v(f)&&!(Date.parse(v(f))&&/^\d{4}-\d\d-\d\d$/.test(v(f)))))return t('Ngày phải dạng 2026-12-31','Use dates like 2026-12-31')
      return t('Giá trị trong dòng chưa đúng định dạng','A value has the wrong format')
    }
    // Step 3. Rows the server refuses are set aside, then the remaining rows are checked again as one valid batch.
    function preview(){
      run(t('Đang kiểm tra…','Checking…'),async()=>{
        release()
        const lines=state.rows.map((cells,i)=>({cells,row:i+2,result:'new',why:''})),seen=new Set(),batches=[]
        const fail=(line,code)=>{line.result='fix';line.why=reason(line,code)}
        if(csvSplits.includes(kind))for(const line of lines)for(const f of kind==='members'?['external_id','email']:['external_id']){
          const key=f+':'+at(line,f).toLowerCase()
          if(at(line,f)&&seen.has(key)&&line.result==='new')fail(line,'DUPLICATE_ROW')
          seen.add(key)
        }
        const valid=lines.filter(line=>line.result==='new')
        for(let i=0;i<valid.length;i+=csvBatch){
          let rows=valid.slice(i,i+csvBatch)
          while(rows.length){
            const csv=csvText([state.fields,...rows.map(line=>state.fields.map(f=>at(line,f)))])
            if(csv.length>150000)throw Error(t('Nội dung quá dài. Rút gọn ghi chú hoặc chia nhỏ tệp.','The content is too long. Shorten the notes or split the file.'))
            const info=await transferCall('imports_preview',{kind,source:state.source,csv,idempotency_key:crypto.randomUUID()})
            if(info.valid){
              for(const n of info.skipped_rows)rows[n-2].result='skip'
              batches.push({job_ref:info.job_ref,digest:info.digest,expires_at:info.expires_at,create:info.create,key:crypto.randomUUID(),done:false})
              state.batches=batches
              break
            }
            for(const e of info.errors)fail(rows[e.row-2],e.code)
            rows=rows.filter(line=>line.result!=='fix')
          }
          if(!active())return
        }
        state.lines=lines;state.batches=batches
        report('all')
      })
    }
    function report(filter){
      const {lines,batches}=state,of=key=>lines.filter(line=>line.result===key),create=of('new').length,skip=of('skip').length,fix=of('fix').length
      const columns=csvShown[kind].filter(f=>state.map[f]>=0),table=group('csv-table')
      const show=key=>{
        const rows=key==='all'?lines:of(key)
        table.replaceChildren(uiCard(t('Xem trước ','Preview · ')+rows.length+' / '+lines.length+t(' dòng',' rows'),{flush:true,level:'h3',right:uiSeg([['all',t('Tất cả','All')],['fix',t('Cần sửa · ','To fix · ')+fix],['skip',t('Đã nhập · ','Imported · ')+skip]],key,k=>{show(k);byId('csv-filter-'+k)?.focus()},t('Lọc dòng','Filter rows'),'csv-filter')},
          rows.length?uiTable([t('Dòng','Row'),t('Mã','Code'),...columns.map(f=>csvFields[f][0].split(' (')[0]),t('Kết quả','Result')],rows.map(line=>({tone:line.result==='fix'?'attention':'',
            cells:[String(line.row),at(line,'external_id')||node('span',t('(trống)','(empty)'),'red'),...columns.map((f,i)=>at(line,f)?i?at(line,f):node('strong',at(line,f)):csvNeeds[kind].includes(f)?node('span',t('(trống)','(empty)'),'red'):''),
              line.result==='new'?uiChip(t('Tạo mới','New'),'green'):line.result==='skip'?uiChip(t('Đã nhập · bỏ qua','Imported · skipped'),'blue'):uiChip(line.why,'red')]})),
            '44px minmax(70px,.7fr) '+columns.map(()=>'minmax(90px,1fr)').join(' ')+' minmax(150px,1.2fr)',t('Các dòng trong tệp','Rows in the file')):node('p',t('Không có dòng nào trong nhóm này.','No rows in this group.'),'ops-pad')))
      }
      const failed=button('',()=>sheet([[...state.header,t('Lỗi cần sửa','Problem')],...of('fix').map(line=>[...state.header.map((h,i)=>line.cells[i]||''),line.why])],kind+'-can-sua.csv'),'with-icon')
      failed.append(icon('download'),node('span',t('Tải '+fix+' dòng lỗi','Download '+fix+' rows to fix')))
      const apply=button('',()=>write(),'primary with-icon');apply.append(icon('check'),node('span',t('Áp dụng '+create+' hồ sơ','Apply '+create+(create===1?' record':' records'))))
      const until=batches.map(b=>b.expires_at).sort()[0]
      show(filter)
      draw(2,node('h3',t('Kết quả kiểm tra ','Check of ')+state.file,'sr-only'),
        uiMetrics(uiMetric(t('Sẽ tạo mới','To create'),create,t('hồ sơ mới','new records')),uiMetric(t('Đã nhập, bỏ qua','Already imported'),skip,t('trùng mã và dữ liệu trong nguồn này','same code and data in this source')),
          uiMetric(t('Cần sửa','To fix'),fix,fix?t('không được nhập, tải về để sửa','not imported, download to fix'):t('không có dòng lỗi','no problems'),{tone:fix?'red':''}),uiMetric(t('Tổng dòng','Total rows'),lines.length,state.file)),
        table,uiNote('',t('Chưa có hồ sơ nào được ghi.','No records have been written.'),create?t('Bấm Áp dụng để tạo '+create+' hồ sơ. Hãy sao lưu trước: không thể tự động hoàn tác. Bản xem trước dùng được đến ','Apply creates '+create+' records. Back up first: this cannot be undone automatically. This preview works until ')+bDate(until,true)+'.':t('Không có dòng mới để nhập. Sửa tệp rồi chọn lại.','There is nothing new to import. Correct the file and choose it again.')),
        foot(button(t('Quay lại ghép cột','Back to columns'),match),fix>0&&failed,create>0&&apply))
    }
    // Step 4. Each batch keeps its key and is checked before a retry, so a lost response never writes twice.
    async function settle(batch){
      if(!batch.tried)return
      const job=await transferCall('jobs_get',{job_ref:batch.job_ref})
      if(job.status==='applied')batch.done=true
      else if(job.status!=='preview'||Date.parse(job.expires_at)<=Date.now())throw Object.assign(Error(stale),{code:'STALE_PREVIEW'})
    }
    const made=()=>state.batches.filter(b=>b.done).reduce((n,b)=>n+b.create,0)
    function write(){
      run(t('Đang nhập…','Importing…'),async()=>{
        state.applying=true
        try{
          for(const batch of state.batches){
            if(batch.done)continue
            await settle(batch)
            if(!batch.done){
              batch.tried=true;remember()
              await transferCall('imports_apply',{job_ref:batch.job_ref,digest:batch.digest,idempotency_key:batch.key})
              batch.done=true
            }
            remember()
            if(!active())return
          }
          forget();finished()
          await refresh()
        }catch(e){
          if(!active())return
          const gone=['STALE_PREVIEW','VERSION_CONFLICT'].includes(e.code)
          if(gone)forget()
          draw(3,node('h3',e.code?t('Chưa nhập hết','Import not finished'):t('Chưa rõ kết quả','Result unconfirmed')),
            uiNote('amber',t('Đã xác nhận '+made()+' hồ sơ được tạo','Confirmed '+made()+' records created'),e.code&&!gone?errors[e.code]||e.message:gone?stale+' '+t('Dòng đã nhập sẽ được nhận ra và bỏ qua.','Imported rows will be recognized and skipped.'):t('Kết nối bị gián đoạn. Bấm Đối chiếu: phần đã ghi được giữ, không ghi hai lần.','The connection dropped. Check again: what was written is kept and never written twice.')),
            foot(gone?state.rows?button(t('Xem trước lại','Preview again'),()=>preview(),'primary'):button(t('Chọn tệp','Choose a file'),choose,'primary'):button(t('Đối chiếu và tiếp tục','Check and continue'),()=>write(),'primary')))
        }finally{state.applying=false}
      })
    }
    function finished(){
      const fix=state.lines?.filter(line=>line.result==='fix')||[],n=made()
      state.batches=[]
      draw(4,uiNote('green',t('Đã tạo '+n+' hồ sơ','Created '+n+(n===1?' record':' records')),state.file+(fix.length?' · '+t(fix.length+' dòng chưa nhập vì cần sửa','Not imported, to fix: '+fix.length):'')),
        node('h3',t('Hoàn tất','Done'),'sr-only'),
        foot(fix.length>0&&button(t('Tải dòng lỗi','Download rows to fix'),()=>sheet([[...state.header,t('Lỗi cần sửa','Problem')],...fix.map(line=>[...state.header.map((h,i)=>line.cells[i]||''),line.why])],kind+'-can-sua.csv')),
          !webStamp&&button(t('Nhập tệp khác','Import another file'),choose),button(t('Đóng','Close'),closeForm,'primary')))
    }
    function reconcile(late){
      run(t('Đang đối chiếu…','Checking…'),async()=>{
        release()
        const batches=late.batches.map(b=>({...b,tried:!b.done}))
        let lost=0
        for(const b of batches)try{await settle(b)}catch(e){if(!e.code)throw e;b.lost=true;lost++}
        state.file=late.file;state.lines=null;state.rows=null;state.batches=batches.filter(b=>!b.lost)
        const rest=state.batches.filter(b=>!b.done).reduce((n,b)=>n+b.create,0)
        if(!rest)forget();else remember()
        draw(3,node('h3',t('Kết quả lần nhập trước','Last import')),
          uiNote(rest||lost?'amber':'green',t('Đã tạo '+made()+' hồ sơ','Created '+made()+' records'),[late.file,rest>0&&t(rest+' hồ sơ chưa được ghi',rest+' records not written yet'),lost>0&&t('một phần đã hết hạn, hãy chọn lại tệp để nhập tiếp','part of it expired, choose the file again to continue')].filter(Boolean).join(' · ')),
          foot(button(rest?t('Bỏ phần còn lại','Discard the rest'):t('Nhập tệp khác','Import another file'),()=>{forget();release();choose()}),rest>0&&button(t('Áp dụng '+rest+' hồ sơ còn lại','Apply the remaining '+rest),()=>write(),'primary')))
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
    choose()
  }
}
`
