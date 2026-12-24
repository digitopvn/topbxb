export const crmView = String.raw`
// The follow-up queue and lifecycle of every visible customer. Stage names and edit forms live with the profile.
async function crmPage(root,top) {
 const p=params(),org=dirAdmin()
 if(p.get('customer'))return location.replace('#customers?customer='+encodeURIComponent(p.get('customer')))
 uiHead(top,{text:t('Kế hoạch liên hệ của từng người phụ trách. Không tự gửi tin nhắn.','Follow-up plans for each owner. No messages are sent.'),actions:[csvButton('leads')]})
 if(dirLead())barAction(button('+ '+t('Thêm khách tiềm năng','Add lead'),crmLead,'primary'))
 const [data,queue,groups]=await Promise.all([crmProfiles(),readAll('account_followups'),org?readAll('customers_duplicates'):[]])
 if(!root.isConnected)return
 const byRef=new Map(data.items.map(r=>[r.ref,r])),ctx={data,byRef,groups,org,items:data.items}
 const tabs=[['follow',t('Theo dõi','Follow-ups'),queue.length],['funnel',t('Phễu','Funnel')],['segments',t('Phân nhóm','Segments')],org&&['duplicates',t('Trùng lặp','Duplicates'),groups.length],org&&['fields',t('Trường tùy chỉnh','Custom fields')]].filter(Boolean)
 const tab=tabs.some(([key])=>key===p.get('tab'))?p.get('tab'):'follow'
 const body=group('dir-side'),strip=uiTabs(tabs,tab,key=>bParam({tab:key==='follow'?null:key,q:null,filter:null,segment:null,owner:null,source:null}),t('Mục chăm sóc khách hàng','Customer care sections'))
 root.append(strip);slShowTab(strip)
 if(['follow','segments'].includes(tab))root.append(group('dir-split',body,crmSide(ctx,tab)));else root.append(body)
 if(!data.items.length&&['follow','funnel'].includes(tab))return body.append(uiEmpty('crm',t('Chưa có khách nào để chăm sóc','No customers to follow up'),t('Thêm khách tiềm năng để lên kế hoạch liên hệ đầu tiên.','Add a lead to plan your first follow-up.'),dirLead()&&button('+ '+t('Thêm khách tiềm năng','Add lead'),crmLead,'primary'),helpLink()))
 if(tab==='follow')crmQueue(body,ctx,queue)
 else if(tab==='funnel')await crmFunnel(body,ctx)
 else if(tab==='segments')crmSegments(body,ctx)
 else if(tab==='duplicates')crmDuplicates(body,ctx)
 else body.append(uiCard(t('Trường dùng chung cho mọi hồ sơ','Fields shared by every profile'),{flush:true,right:button('+ '+t('Thêm trường','Add field'),crmField,'soft')},data.fields.length?uiTable([t('Tên trường','Field'),t('Loại','Type'),t('Lựa chọn','Options'),t('Đã điền','Filled')],data.fields.map(f=>({cells:[f.name,crmKinds[f.kind],f.choices?.join(', ')||'—',data.items.filter(r=>r.fields[f.name]!=null).length+' / '+data.items.length]})),'1.4fr 1fr 2fr .8fr',t('Trường tùy chỉnh','Custom fields')):
  node('p',t('Thêm trường để ghi thông tin riêng của công ty bạn, ví dụ ngân sách hoặc dịp cần tổ chức.','Add a field for details your company tracks, such as budget or occasion.'),'proj-none')))
}
function crmQueue(body,ctx,queue) {
 const mine=params().get('who')==='mine',own=r=>ctx.byRef.get(r.ref)?.owner_ref===me.member_ref,rows=mine?queue.filter(own):queue
 const pick=uiSeg([['mine',t('Của tôi','Mine')],['all',admin?t('Cả công ty','Everyone'):t('Tất cả','All')]],mine?'mine':'all',key=>bParam({who:key==='mine'?key:null}),t('Người phụ trách','Owner'),'who')
 body.append(uiCard(group('ui-two',node('h2',t('Cần liên hệ lại','Follow-ups')),node('small',t(rows.length+' khách · quá hạn và hôm nay lên đầu',rows.length+(rows.length===1?' customer':' customers')+' · overdue and today first'))),{flush:true,right:pick},rows.length?uiTable([labels.customers,t('Bước tiếp theo','Next step'),t('Ngày hẹn','Date'),t('Phụ trách','Owner'),''],rows.map(f=>{
  const r={...ctx.byRef.get(f.ref),name:f.title,version:f.version},planned=r.next_step||r.next_on
  // The step, date and owner columns already say why a customer is here. Only open support adds to them.
  const late=f.signals.includes('overdue'),support=f.open_tickets&&t(f.open_tickets+' yêu cầu hỗ trợ đang mở',f.open_tickets+(f.open_tickets===1?' open support case':' open support cases'))
  const act=f.can_finish&&(planned?[t('Xong','Done'),()=>crmDone(r)]:[t('Đặt bước','Plan'),()=>crmPlan(r)]),assign=f.can_assign&&admin&&members.length
  const main=act&&button(act[0],act[1],'soft');if(main){main.id='follow-'+f.ref;main.setAttribute('aria-label',act[0]+' · '+f.title)}
  const more=uiMenu(t('Thao tác với ','Actions for ')+f.title,[f.can_finish&&planned&&[t('Đặt bước mới','Set a new step'),()=>crmPlan(r)],assign&&[t('Giao người phụ trách','Assign an owner'),()=>crmAssign(r)],
   f.open_tickets&&enabled('sales')&&[t('Xem phiếu hỗ trợ','Open support cases'),()=>{location.hash='#sales?tab=service&customer='+encodeURIComponent(f.ref)}],[t('Mở hồ sơ','Open profile'),()=>{location.hash='#customers?customer='+encodeURIComponent(f.ref)}]])
  return {href:'#customers?customer='+encodeURIComponent(f.ref),label:f.title,cells:[group('cust-id',uiAvatar(f.title,32),uiTwo(f.title,crmStages[r.stage])),uiTwo(node('strong',r.next_step||t('Chưa có bước tiếp theo','No next step yet'),r.next_step?'':'amber'),support&&node('small',support)),
   r.next_on?node('b',dirWhen(r.next_on),late?'red':''):node('small',t('Chưa hẹn','Not set')),f.owner?uiPerson(f.owner):node('b',t('Chưa giao','Unassigned'),'amber'),group('crm-act',main,more)]}
 }),'minmax(140px,1.4fr) minmax(150px,1.6fr) minmax(112px,.8fr) minmax(90px,.9fr) 136px',t('Cần liên hệ lại','Follow-ups')):group('proj-none',node('p',mine?t('Bạn không có khách nào cần liên hệ trong 7 ngày tới.','None of your customers need contact in the next 7 days.'):t('Không có khách nào cần liên hệ trong 7 ngày tới.','No customers need contact in the next 7 days.')),mine&&queue.length&&button(t('Xem tất cả','View all'),()=>bParam({who:null})))))
}
function crmSide(ctx,tab) {
 const side=group('dir-side'),{items,groups,org,data}=ctx
 const range=params().get('range')||'all',since={quarter:dayShift(bDay(),-90),year:bDay().slice(0,4)+'-01-01'}[range]
 const rows=since?items.filter(r=>r.entered&&bDay(r.entered)>=since):items,count=key=>rows.filter(r=>r.stage===key).length
 const line=key=>{const el=link('','#crm?tab=funnel&filter='+key);el.append(node('strong',crmStages[key]),node('b',count(key)));return el}
 side.append(uiCard(t('Phễu khách hàng','Customer funnel'),{right:uiSeg([['all',t('Tất cả','All')],['quarter',t('90 ngày','90 days')],['year',t('Năm nay','This year')]],since?range:'all',key=>bParam({range:key==='all'?null:key}),t('Khoảng thời gian','Period'),'range')},
  group('crm-lines',...Object.keys(crmStages).filter(key=>key!=='lost').map(line)),node('small',t('Mất: ','Lost: ')+count('lost')+(since?t(' · tính khách tiềm năng thêm trong kỳ',' · leads added in this period'):''))))
 const gap=(symbol,n,vi1,en1,run)=>{if(!n)return null;const el=link('',run);el.append(icon(symbol),node('span',t(n+' '+vi1,n+' '+en1)));return el}
 const gaps=[gap('late',items.filter(r=>r.stage==='contacted'&&!r.next_step&&!r.follow_up_done).length,'khách “Đã liên hệ” không có bước tiếp theo','contacted without a next step','#crm?tab=funnel&filter=contacted'),
  gap('person',items.filter(r=>!r.owner_ref&&r.stage!=='lost').length,'khách chưa có người phụ trách','without an owner','#customers?filter=unassigned'),
  org&&gap('alert',groups.length,'cặp hồ sơ có thể trùng','possible duplicate'+(groups.length===1?'':'s'),'#crm?tab=duplicates')].filter(Boolean)
 side.append(uiCard(t('Chỗ đang rơi khách','Where customers slip away'),{},gaps.length?group('crm-gaps',...gaps):node('p',t('Chưa thấy chỗ nào cần xử lý.','Nothing needs attention.'))))
 if(tab!=='segments'){
  const list=group('dir-chips')
  side.append(uiCard(t('Phân nhóm đã lưu','Saved segments'),{right:org&&button('+ '+t('Tạo','New'),crmSegment,'quiet')},data.segments.length?list:node('p',t('Chưa có phân nhóm nào.','No segments yet.'))))
  for(const s of data.segments){const el=link('','#crm?tab=funnel&segment='+encodeURIComponent(s.name)),text=node('span',s.name);el.className='dir-chip';el.append(icon('filter'),text);list.append(el);crmCount(s).then(n=>{text.textContent=s.name+' · '+n},()=>{})}
 }
 return side
}
const crmCount=s=>call('crm_overview',{segment:s.name,limit:1}).then(d=>d.total)
async function crmFunnel(body,ctx) {
 const p=params(),{data}=ctx,name=p.get('segment'),valid=data.segments.some(s=>s.name===name)
 const items=valid?(await crmProfiles({segment:name})).items:data.items,c=data.conversion
 if(!body.isConnected)return
 body.append(uiMetrics(uiMetric(t('Cần theo dõi','Needs attention'),data.attention,t('Thiếu người, thiếu bước hoặc đến hẹn','No owner, no step or due'),{tone:data.attention?'amber':''}),uiMetric(t('Tổng hồ sơ','Total records'),data.total),
  uiMetric(t('Đã chuyển đổi','Converted'),c.percent==null?'—':c.percent+'%',c.converted+' / '+c.leads+t(' khách tiềm năng',' leads')),uiMetric(t('Đến lần mua đầu','Time to convert'),c.average_days==null?'—':c.average_days+t(' ngày',' days'),t('Trung bình','Average'))))
 const segment=data.segments.length&&select([['',t('Mọi phân nhóm','All segments')],...data.segments.map(s=>[s.name,s.name])],valid?name:'')
 if(segment){segment.id='by-segment';segment.setAttribute('aria-label',t('Phân nhóm','Segment'));segment.onchange=()=>bParam({segment:segment.value||null})}
 const uniq=(key,label=key)=>[...new Map(items.filter(r=>r[key]).map(r=>[r[key],r[label]])).entries()],owners=uniq('owner_ref','owner_name'),sources=uniq('source')
 const has=(key,r)=>key==='follow'?r.needs_follow_up:r.stage===key
 body.append(dirBrowse({placeholder:t('Tìm theo tên, bước tiếp theo','Find by name or next step'),segs:()=>[['all',t('Tất cả','All')+' · '+items.length],['follow',t('Cần theo dõi','Needs follow-up')+' · '+items.filter(r=>r.needs_follow_up).length],...Object.entries(crmStages).map(([key,text])=>[key,text+' · '+items.filter(r=>r.stage===key).length])],
  selects:[owners.length>1&&['owner',t('Người phụ trách','Owner'),[['',t('Mọi người phụ trách','All owners')],...owners]],sources.length>1&&['source',t('Nguồn','Source'),[['',t('Mọi nguồn','All sources')],...sources.map(([key])=>[key,key==='direct'?t('Trực tiếp','Direct'):key])]]],tail:segment||undefined,
  draw:(term,key)=>{
   const q=params(),rows=items.filter(r=>(!key||has(key,r))&&(!q.get('owner')||r.owner_ref===q.get('owner'))&&(!q.get('source')||r.source===q.get('source'))&&dirMatch(term,r.name,r.next_step,r.owner_name))
   return {count:rows.length,content:rows.length&&uiCard(null,{flush:true},uiTable([labels.customers,t('Giai đoạn','Stage'),t('Bước tiếp theo','Next step'),t('Phụ trách','Owner'),t('Sẵn sàng','Readiness'),dirLead()&&''].filter(x=>x!==false),rows.map(r=>{
    const edit=custEditable(r)&&uiMenu(t('Thao tác với ','Actions for ')+r.name,[[t('Đặt bước tiếp theo','Plan next step'),()=>crmPlan(r)],[t('Cập nhật chăm sóc','Update care details'),()=>crmEdit(r,data.fields)],...Object.entries(crmStages).filter(([key])=>key!==r.stage).map(([key,text])=>[t('Chuyển sang ','Move to ')+text,()=>crmMove(r,key),key==='lost'?'red':''])])
    return {href:'#customers?customer='+encodeURIComponent(r.ref),label:r.name,cells:[group('cust-id',uiAvatar(r.name,32),uiTwo(r.name,r.source&&r.source!=='direct'?t('Nguồn ','Source ')+r.source:'')),uiChip(crmStages[r.stage],crmTone[r.stage]),custPlan(r.next_step,r.next_on,r.follow_up_done||r.stage==='lost'),r.owner_name?uiPerson(r.owner_name):node('b',t('Chưa giao','Unassigned'),'amber'),r.score+'/100',...(dirLead()?[edit||'']:[])]}
   }),['minmax(160px,1.6fr) 1.1fr minmax(150px,1.6fr) 1fr .7fr',dirLead()&&'44px'].filter(Boolean).join(' '),t('Phễu','Funnel')))}
  }}).el)
}
function crmRule(s) {
 const c=s.criteria
 return [c.stage&&t('Giai đoạn ','Stage ')+crmStages[c.stage],c.source&&t('Nguồn ','Source ')+c.source,c.needs_follow_up===true&&t('Cần theo dõi','Needs follow-up'),c.needs_follow_up===false&&t('Không cần theo dõi','No follow-up needed'),c.field&&c.field+' = '+c.equals].filter(Boolean).join(' · ')||t('Mọi khách hàng','Every customer')
}
function crmSegments(body,{data,org}) {
 const add=org&&button('+ '+t('Tạo phân nhóm','New segment'),crmSegment,'soft')
 if(!data.segments.length)return body.append(uiEmpty('filter',t('Chưa có phân nhóm','No segments yet'),org?t('Lưu một bộ điều kiện để xem lại nhanh một nhóm khách.','Save a set of conditions to revisit a group of customers.'):t('Quản trị viên có thể lưu phân nhóm cho cả công ty.','Admins can save segments for the company.'),add))
 body.append(uiCard(t('Phân nhóm đã lưu','Saved segments'),{flush:true,right:add},uiTable([t('Tên','Name'),t('Điều kiện','Conditions'),t('Số khách','Customers')],data.segments.map(s=>{const n=node('b','…');crmCount(s).then(x=>{n.textContent=x},()=>{n.textContent='—'});return {href:'#crm?tab=funnel&segment='+encodeURIComponent(s.name),cells:[node('strong',s.name),crmRule(s),n]}}),'1.4fr 2fr .7fr',t('Phân nhóm','Segments'))))
}
function crmDuplicates(body,{groups}) {
 if(!groups.length)return body.append(uiEmpty('check',t('Chưa thấy hồ sơ trùng','No duplicates found'),t('Hồ sơ được so theo tên, số điện thoại và email.','Records are compared by name, phone and email.')))
 const why={name:t('Cùng tên','Same name'),phone:t('Cùng số điện thoại','Same phone'),email:t('Cùng email','Same email')}
 body.append(uiCard(t('Hồ sơ có thể trùng','Possible duplicates'),{flush:true,right:node('small',t('Không tự gộp. Bạn đối chiếu và xác nhận từng cặp.','Never combined automatically. You review and confirm each pair.'))},uiTable([t('Hồ sơ','Records'),t('Lý do','Reason'),''],groups.map(set=>{
  const review=button(t('Đối chiếu','Review'),()=>custMerge(set),'soft');review.setAttribute('aria-label',review.textContent+' · '+set.records.map(r=>r.name).join(', '))
  return {cells:[group('ui-two',...set.records.map(r=>{const el=link(r.name,'#customers?customer='+encodeURIComponent(r.ref)),c=customers.find(x=>x.ref===r.ref);const row=group('crm-pair',el,node('small',[c?.phone&&dirMask(c.phone),c?.email,c?.owner_name].filter(Boolean).join(' · ')));return row})),why[set.matched_by],review]}
 }),'2.4fr 1fr 116px',t('Trùng lặp','Duplicates'))))
}
function crmLead() {
 openForm(t('Thêm khách tiềm năng','Add a lead'),[field('name',t('Họ tên hoặc công ty','Name or company')),group('form-pair',field('phone',t('Điện thoại','Phone'),'tel','',false),field('email','Email','email','',false)),
  field('source',t('Nguồn','Source'),'text','',false),bText('next_step',t('Bước tiếp theo','Next step'),'',false),field('next_on',t('Ngày cần liên hệ','Follow-up date'),'date','',false)],(v,w)=>w('leads_create',v),t('Thêm khách','Add lead'))
}
function crmAssign(r) {
 openForm(t('Giao người phụ trách','Assign an owner')+' · '+r.name,[field('owner_ref',t('Phụ trách','Owner'),choices(members.filter(m=>m.role!=='viewer')))],(v,w)=>w('customers_update',{customer_ref:r.ref,expected_version:r.version,...v}))
}
function crmSegment() {
 openForm(t('Tạo phân nhóm','New segment'),[field('name',t('Tên phân nhóm','Segment name')),field('stage',t('Giai đoạn','Stage'),[['',t('Tất cả','Any')],...Object.entries(crmStages)],'',false),field('source',t('Nguồn','Source'),'text','',false),
  field('needs_follow_up',t('Theo dõi','Follow-up'),[['',t('Tất cả','Any')],['yes',t('Cần theo dõi','Needs follow-up')]],'',false)],(v,w)=>w('segments_create',{...v,needs_follow_up:v.needs_follow_up?true:undefined}))
}
const crmKinds={text:t('Văn bản','Text'),number:t('Số','Number'),date:t('Ngày','Date'),choice:t('Danh sách','List')}
function crmField() {
 const kind=field('kind',t('Loại','Type'),Object.entries(crmKinds)),values=field('values',t('Các lựa chọn, cách nhau bằng dấu phẩy','Options, separated by commas'))
 const toggle=()=>{values.lastChild.disabled=values.hidden=kind.lastChild.value!=='choice'}
 kind.lastChild.onchange=toggle;toggle()
 openForm(t('Thêm trường cho mọi hồ sơ','Add a field to all profiles'),[field('name',t('Tên trường','Field name')),kind,values],({name,kind,values},w)=>w('fields_create',{name,kind,choices:values?.split(',').map(x=>x.trim())}))
}
`
