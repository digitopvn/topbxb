export const crmView = String.raw`
async function crmPage(root,top) {
 const p=params(),stages={new:t('Mới','New'),contacted:t('Đã liên hệ','Contacted'),qualified:t('Tiềm năng','Qualified'),customer:t('Đã mua','Customer'),retained:t('Quay lại','Returning'),lost:t('Đã mất','Lost')}
 const filters={customer_ref:p.get('customer')||undefined,q:p.get('q')||undefined,stage:Object.hasOwn(stages,p.get('stage'))?p.get('stage'):undefined,segment:p.get('segment')||undefined,needs_follow_up:p.has('follow')||undefined}
 const data=await call('crm_overview',{...filters,limit:30,cursor:p.get('cursor')||undefined})
 const set=update=>bParam({...update,cursor:null,customer:null})
 const name=t('Họ tên hoặc công ty','Name or company'),source=t('Nguồn','Source'),next=t('Bước tiếp theo','Next step'),date=t('Ngày cần liên hệ','Follow-up date')
 const add=()=>openForm(t('Khách tiềm năng mới','New lead'),[
  field('name',name),field('phone',t('Điện thoại','Phone'),'tel','',false),field('email','Email','email','',false),
  field('source',source,'text','',false),field('next_step',next,'text','',false),field('next_on',date,'date','',false)
 ],(v,w)=>w('leads_create',v))
 const csv=csvButton('leads')
 if(csv)top.append(csv)
 if(manager)top.append(button(t('+ Khách tiềm năng','+ Add lead'),add,'primary'))
 const update=r=>{
  const inputs=data.fields.map((f,i)=>{
   const type=f.kind==='choice'?[['','—'],...f.choices.map(x=>[x,x])]:f.kind
   const control=field('extra'+i,f.name,type,String(r.fields[f.name]??''),false)
   const input=control.lastChild
   if(type==='number'){input.removeAttribute('max');input.removeAttribute('min');input.step='any'}
   if(type==='text')input.maxLength=500
   return control
  })
  const stage=field('stage',t('Giai đoạn','Stage'),Object.entries(stages),r.stage)
  const reason=field('reason',t('Lý do mất cơ hội','Reason for loss'))
  const toggle=()=>{reason.hidden=stage.lastChild.value!=='lost'||r.stage==='lost';reason.lastChild.disabled=reason.hidden}
  stage.lastChild.onchange=toggle;toggle()
  openForm(r.name,[stage,reason,field('source',source,'text',r.source),bText('next_step',next,r.next_step||'',false),field('next_on',date,'date',r.next_on||'',false),...inputs],
   (v,w)=>{
    const custom=Object.create(null)
    data.fields.forEach((f,i)=>{const k='extra'+i;custom[f.name]=!v[k]?null:f.kind==='number'?Number(v[k]):v[k];delete v[k]})
    return w('crm_update',{...v,customer_ref:r.ref,expected_version:r.version,next_step:v.next_step||null,next_on:v.next_on||null,...(inputs.length?{fields:custom}:{})})
   })
 }
 const relation={agency:t('Đại lý','Agency'),contact:t('Liên hệ','Contact'),subsidiary:t('Công ty con','Subsidiary'),partner:t('Đối tác','Partner')}
 const detail=r=>{
  const parts=group('b-detail',node('p',[r.email,r.phone,r.owner_name].filter(Boolean).join(' · ')),node('strong',t('Mức sẵn sàng ','Readiness ')+r.score+'/100'),
   ...r.reasons.map(x=>node('small',x.reason+' · +'+x.points)),...Object.entries(r.fields).map(([k,v])=>node('p',k+' · '+v)))
  const linkOther=()=>openForm(r.name,[field('relation',t('Mối quan hệ','Relationship'),Object.entries(relation)),field('related_ref',t('Liên kết với','Connect to'),choices(customers.filter(c=>c.ref!==r.ref)))],
   (v,w)=>w('customers_relate',{...v,customer_ref:r.ref,expected_version:r.version}))
  openForm(r.name,[parts,group('b-tools',manager&&customers.length>1&&button(t('Liên kết hồ sơ','Connect records'),linkOther),manager&&button(t('Cập nhật','Update'),()=>update(r),'primary'))])
  Promise.all([call('crm_history',{customer_ref:r.ref}),call('customers_tree',{customer_ref:r.ref})]).then(([h,tree])=>{
   for(const x of tree.items)parts.append(node('p',x.parent+' · '+relation[x.relation]+' · '+x.name))
   if(h.items.length)parts.append(node('strong',t('Lịch sử','History')))
   for(const x of h.items)parts.append(node('small',[bDate(x.happened_at,true),stages[x.stage],x.name,x.reason].filter(Boolean).join(' · ')))
  }).catch(e=>parts.append(node('p',e.message)))
 }
 const search=node('input');search.type='search';search.id='search';search.value=filters.q||'';search.placeholder=t('Tìm theo tên…','Find by name…')
 search.setAttribute('aria-label',search.placeholder);search.onchange=()=>set({q:search.value.trim()})
 const segment=select([['',t('Mọi phân khúc','All segments')],...data.segments.map(x=>[x.name,x.name])],filters.segment)
 segment.setAttribute('aria-label',t('Phân khúc','Segment'));segment.onchange=()=>set({segment:segment.value})
 const saved=()=>openForm(t('Tạo phân khúc','Create segment'),[
  field('name',t('Tên phân khúc','Segment name')),field('stage',t('Giai đoạn','Stage'),[['',t('Tất cả','Any')],...Object.entries(stages)],filters.stage||'',false),
  field('source',source,'text','',false),field('needs_follow_up',t('Theo dõi','Follow-up'),[['',t('Tất cả','Any')],['yes',t('Cần liên hệ','Needs attention')]],filters.needs_follow_up?'yes':'',false)
 ],(v,w)=>w('segments_create',{...v,needs_follow_up:v.needs_follow_up?true:undefined}))
 const extra=()=>{
  const kind=field('kind',t('Loại','Type'),[['text',t('Văn bản','Text')],['number',t('Số','Number')],['date',t('Ngày','Date')],['choice',t('Danh sách','List')]])
  const values=field('values',t('Các lựa chọn, cách nhau bằng dấu phẩy','Options, separated by commas'))
  const toggle=()=>{values.lastChild.disabled=values.hidden=kind.lastChild.value!=='choice'}
  kind.lastChild.onchange=toggle;toggle()
  openForm(t('Thêm trường cho mọi hồ sơ','Add a field to all profiles'),[field('name',t('Tên trường','Field name')),kind,values],({name,kind,values},w)=>w('fields_create',{name,kind,choices:values?.split(',').map(x=>x.trim())}))
 }
 const duplicates=()=>{
  const body=group('b-detail',node('p',t('Đang kiểm tra…','Checking…')))
  openForm(t('Hồ sơ có thể trùng','Possible duplicates'),[body])
  readAll('customers_duplicates').then(groups=>{
   body.replaceChildren(node('p',groups.length?t('Kiểm tra kỹ trước khi lưu trữ. Mọi dữ liệu và lịch sử vẫn ở hồ sơ gốc.','Review before archiving. Each record keeps its own history.'):t('Chưa thấy hồ sơ trùng.','No duplicates found.')))
   for(const g of groups){
    const rows=g.records.map((x,i)=>{
     const c=customers.find(c=>c.ref===x.ref)
     return [x.ref,[(i+1)+'. '+x.name,c?.phone,c?.email,c?.owner_name].filter(Boolean).join(' · ')]
    })
    const explain=()=>openForm(t('Kiểm tra hai hồ sơ','Review two records'),[
     field('keep',t('Giữ lại','Keep'),rows,rows[0][0]),field('archive',t('Lưu trữ','Archive'),rows,rows[1][0]),
     node('p',t('Hồ sơ có giao dịch hoặc dự án cần được xử lý riêng.','Resolve linked projects or sales first.'))
    ],(v,w)=>{
     if(v.keep===v.archive)throw Error(t('Hãy chọn hai hồ sơ khác nhau.','Choose two different records.'))
     const by=id=>g.records.find(c=>c.ref===id)
     return w('customers_consolidate',{customer_ref:v.keep,expected_version:by(v.keep).version,duplicate_ref:v.archive,duplicate_version:by(v.archive).version,confirm:true})
    },t('Lưu trữ bản trùng','Archive duplicate'))
    body.append(bRow(g.records.map(x=>x.name).join(' · '),({name,phone:t('Điện thoại','Phone'),email:'Email'})[g.matched_by],admin&&button(t('Đối chiếu','Review'),explain)))
   }
  }).catch(e=>body.replaceChildren(node('p',e.message)))
 }
 const c=data.conversion
 root.append(bStats([[t('Cần theo dõi','Needs attention'),data.attention,t('Trong bộ lọc','Within filter')],[t('Tổng hồ sơ','Total records'),data.total],[t('Đã chuyển đổi','Conversion'),c.percent==null?'—':c.percent+'%',c.converted+' / '+c.leads+t(' khách tiềm năng',' leads')],[t('Đến lần mua đầu','Time to convert'),c.average_days==null?'—':c.average_days+t(' ngày',' days')]]))
 const chart=group('b-chart',...Object.entries(stages).map(([key,label])=>{
  const b=button('',()=>set({stage:filters.stage===key?null:key})),bar=node('progress')
  b.setAttribute('aria-pressed',String(filters.stage===key));bar.max=data.total||1;bar.value=data.counts[key];bar.setAttribute('aria-label',label)
  b.append(node('small',label),node('strong',data.counts[key]),bar);return b
 }))
 root.append(chart,group('b-tools',search,segment,button(t('Cần theo dõi','Follow-up'),()=>set({follow:filters.needs_follow_up?null:1}),filters.needs_follow_up?'selected':''),p.size&&link(t('Xóa bộ lọc','Reset'),'#crm')))
 const signal={due:t('Đến hẹn','Due'),unassigned:t('Chưa giao','Unassigned'),no_next_step:t('Chưa có bước tiếp','No next step')}
 if(filters.customer_ref)root.append(link(t('Xem tất cả khách hàng','View all customers'),'#crm'))
 const list=bSection(t('Danh sách chăm sóc','Customer follow-up'),...data.items.map(r=>bRow(r.name,
  [r.owner_name,r.next_step,bDate(r.next_on)].filter(Boolean).join(' · ')||t('Chưa có kế hoạch','No plan yet'),
  bPill(r.signal?signal[r.signal]:r.follow_up_done?t('Đã liên hệ xong','Follow-up complete'):stages[r.stage],r.signal?'amber':'green'),button(r.score+'/100 · '+t('Chi tiết','Details'),()=>detail(r)),manager&&button(t('Cập nhật','Update'),()=>update(r)))))
 if(!data.items.length)list.append(bEmpty(p.size?t('Chưa có kết quả phù hợp.','No matches.'):t('Thêm khách tiềm năng để lên kế hoạch liên hệ.','Add a lead to plan your first follow-up.'),p.size&&link(t('Xóa bộ lọc','Reset'),'#crm')))
 root.append(list,group('b-tools',data.next_cursor&&button(t('Tiếp theo','Next'),()=>bParam('cursor',data.next_cursor)),button(t('Kiểm tra trùng','Check duplicates'),duplicates),admin&&button(t('+ Phân khúc','+ Segment'),saved),admin&&button(t('+ Trường dữ liệu','+ Field'),extra)))
}
`
