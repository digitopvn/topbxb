// The customer list, one customer’s profile and the shared duplicate review.
export const customerPage = String.raw`
const crmStages={new:t('Mới','New'),contacted:t('Đã liên hệ','Contacted'),qualified:t('Đủ điều kiện','Qualified'),customer:t('Khách hàng','Customer'),retained:t('Quay lại','Returning'),lost:t('Mất','Lost')}
const crmTone={new:'',contacted:'blue',qualified:'green',customer:'green',retained:'green',lost:'red'}
const crmOn=()=>enabled('crm')&&enabled('customers')
let custLater=false
const custNarrow=matchMedia('(max-width:760px)')
function dirMask(phone) {
  if(!compactNav.matches)return phone
  const total=phone.replace(/\D/g,'').length;let seen=0
  return phone.replace(/\d/g,d=>{seen++;return seen<=4||seen>total-3?d:'•'})
}
// Phones hide the middle digits until someone asks for them. Nothing is dialled automatically.
function custPhone(phone,name) {
  const text=node('span',dirMask(phone)),row=group('cust-phone',text)
  if(text.textContent!==phone){const show=button(t('Hiện','Show'),()=>{text.textContent=phone;show.remove()},'dir-text');show.setAttribute('aria-label',t('Hiện số của ','Show the number for ')+name);row.append(show)}
  return row
}
function custCall(phone,name,cls='dir-icon') {
  const el=link('','tel:'+phone.replace(/[^\d+]/g,''));el.className=cls;el.append(icon('phone'))
  el.setAttribute('aria-label',t('Gọi ','Call ')+name);el.title=el.getAttribute('aria-label');return el
}
async function crmProfiles(args={}) {
  let page,items=[],cursor
  do{const next=await call('crm_overview',{...args,limit:100,cursor});page??=next;items.push(...next.items);cursor=next.next_cursor}while(cursor)
  const owners=new Map(customers.map(c=>[c.ref,c.owner_ref]))
  return {...page,items:items.map(r=>({...r,owner_ref:owners.get(r.ref)}))}
}
const custProfiles=()=>loadOnce('profiles',()=>crmProfiles())
const custTiers=()=>loadOnce('tiers',()=>Promise.all([readAll('sales_summary',{kind:'tier'}),readAll('sales_summary',{kind:'order',status:'fulfilled'})]))
const custDuplicates=()=>loadOnce('duplicates',()=>readAll('customers_duplicates'))
const custExtras=()=>[crmOn()&&custProfiles(),dirLead()&&enabled('sales')&&custTiers(),crmOn()&&dirAdmin()&&!custLater&&custDuplicates()].filter(Boolean)
const custEditable=item=>dirLead()&&(admin||item.owner_ref===me.member_ref)&&!item.archived
// Keep the customer reference even when several customers share a name.
function custSales(item) {
  if(!custEditable(item)||!enabled('customers')||!enabled('sales')||!me.scopes.includes('work:read'))return null
  const all='#sales?customer='+encodeURIComponent(item.ref)
  return {all,create:all+'&new=deal',record:(row,tab)=>all+(row.kind==='deal'?'&deal='+encodeURIComponent(row.ref):'&tab='+tab+'&sale='+encodeURIComponent(row.ref))}
}
// Match the same keys as customers_create, using only the active records already visible here.
function custMatches(rows,draft) {
  const keys=r=>({name:dirFold(r.name).replace(/\s+/g,' '),email:r.email?.trim().toLowerCase(),
    phone:r.phone?.replace(/\D/g,'').replace(/^(?:0084|84)(?=\d{9}$)/,'0')})
  const input=keys(draft)
  return rows.flatMap(r=>{
    const values=keys(r),fields=Object.keys(input).filter(key=>input[key]&&values[key]===input[key])
    return fields.length?[{ref:r.ref,name:r.name,fields}]:[]
  }).sort((a,b)=>b.fields.length-a.fields.length||Number(a.fields.includes('name'))-Number(b.fields.includes('name'))).slice(0,5)
}
function custDuplicateHint(name,phone,email) {
  const labels={name:t('tên','name'),phone:t('điện thoại','phone'),email:'email'}
  const links=group('dir-links'),hint=uiNote('amber',t('Có thể trùng khách hàng','Possible duplicate'),
    group('',node('span',t('Mở hồ sơ ở thẻ mới để đối chiếu. Chỉ lưu nếu đây là khách khác.','Review in a new tab. Save only if this is a different customer.')),links))
  hint.hidden=true
  let previous='[]'
  const check=()=>{
    const matches=custMatches(customers,{name:name.value,phone:phone.value,email:email.value})
    const key=JSON.stringify(matches)
    if(previous===key)return
    previous=key
    links.replaceChildren(...matches.map(r=>{
      const entry=link(r.name+' · '+t('trùng ','same ')+r.fields.map(field=>labels[field]).join(', '),'#customers?customer='+encodeURIComponent(r.ref))
      entry.target='_blank';entry.rel='noopener noreferrer'
      return uiNamed(entry,t('Mở ở thẻ mới','Open in a new tab'))
    }))
    hint.hidden=!matches.length
  }
  for(const el of [name,phone,email])el.addEventListener('input',check)
  return hint
}
function custPlan(step,date,done) {
  const when=node('small',dirWhen(date)||(done?t('Đã liên hệ xong','Follow-up complete'):t('Chưa hẹn ngày','No date')),date&&date<bDay()?'red':'')
  return group('ui-two',node('strong',step||(done?'—':t('Chưa có bước tiếp theo','No next step yet')),step||done?'':'amber'),when)
}
function dirCustomers(top) {
  const p=params(),action=createAction('customers')
  if(p.has('archived'))return dirArchive(top,'customers')
  const csv=csvButton('customers')
  uiHead(top,{text:customers.length&&t(customers.length+' khách hàng',customers.length+(customers.length===1?' customer':' customers')),actions:[csv]})
  if(!customers.length){
    main.append(uiEmpty('customers',t('Chưa có khách hàng','No customers yet'),action?t('Thêm khách đầu tiên để ghi bước tiếp theo và gắn dự án.','Add your first customer to plan a next step and link projects.'):t('Khách hàng bạn phụ trách hoặc được chia sẻ sẽ hiện ở đây.','Customers you own or that are shared with you appear here.'),action||dayQueueRoutes().length&&link(t('Về Hôm nay','Go to Today'),'#work'),helpLink()))
    const old=dirArchiveLink('customers');if(old)main.append(old)
    return
  }
  barAction(action)
  const banner=group('dir-banner'),profiles=new Map(),owners=new Map(customers.filter(c=>c.owner_ref).map(c=>[c.owner_ref,c.owner_name||t('Chưa rõ tên','Unknown')]))
  let ready=false,segment=null,tiers=null
  const count=new Map();for(const r of projects)if(r.customer_ref)count.set(r.customer_ref,(count.get(r.customer_ref)||0)+1)
  const match={mine:c=>c.owner_ref===me.member_ref,follow:c=>profiles.get(c.ref)?.needs_follow_up,unassigned:c=>!c.owner_ref,next:c=>profiles.has(c.ref)?!c.next_step&&!profiles.get(c.ref).follow_up_done&&profiles.get(c.ref).stage!=='lost':!c.next_step}
  const total=key=>customers.filter(match[key]).length
  const select=group('dir-late'),list=dirBrowse({placeholder:t('Tìm tên, số điện thoại, email','Search name, phone or email'),
    segs:()=>[['all',t('Tất cả','All'),customers.length],['mine',t('Tôi phụ trách','Mine'),total('mine')],(ready||p.get('filter')==='follow')&&['follow',t('Cần theo dõi','Needs follow-up'),ready?total('follow'):'…'],['unassigned',t('Chưa giao','Unassigned'),total('unassigned')],['next',t('Thiếu bước','No next step'),total('next')]].filter(Boolean).map(([key,text,n])=>[key,text+' · '+n]),
    selects:[owners.size>1&&['owner',t('Người phụ trách','Owner'),[['',t('Mọi người phụ trách','All owners')],...owners]]],more:select,draw:(term,key)=>{
      const q=params(),digits=/^[\d\s()+.-]+$/.test(term)&&term.replace(/\D/g,'')
      const rows=customers.filter(c=>(!key||match[key](c))&&(!q.get('owner')||c.owner_ref===q.get('owner'))&&(!ready||!q.get('stage')||profiles.get(c.ref)?.stage===q.get('stage'))&&(!segment||!q.get('segment')||segment.has(c.ref))
        &&(dirMatch(term,c.name,c.email,c.phone,c.owner_name,c.next_step)||digits&&c.phone?.replace(/\D/g,'').includes(digits)))
      const withProjects=enabled('projects')
      return {count:rows.length,content:rows.length&&uiCard(null,{flush:true},uiTable([labels.customers,ready&&t('Giai đoạn','Stage'),t('Phụ trách','Owner'),t('Bước tiếp theo','Next step'),withProjects&&labels.projects,tiers&&t('Hạng','Tier')].filter(Boolean),rows.map(c=>{
        const r=profiles.get(c.ref),n=count.get(c.ref),tier=tiers?.get(c.ref)
        return {href:dirHash('customers',{customer:c.ref}),label:c.name,cells:[group('cust-id',uiAvatar(c.name,32),uiTwo(c.name,[c.kind==='individual'?t('Cá nhân','Individual'):t('Công ty','Company'),c.phone?dirMask(c.phone):c.email].filter(Boolean).join(' · '))),
          ...(ready?[r?uiChip(crmStages[r.stage],crmTone[r.stage]):'']:[]),c.owner_name?uiPerson(c.owner_name):node('b',t('Chưa giao','Unassigned'),'amber'),
          ready?custPlan(c.next_step,r?.next_on,r?.follow_up_done||r?.stage==='lost'):node('span',c.next_step||t('Chưa có bước tiếp theo','No next step yet'),c.next_step?'':'amber'),
          ...(withProjects?[n?t(n+' dự án',n+(n===1?' project':' projects')):'—']:[]),...(tiers?[tier?uiChip(tier,'amber'):'—']:[])]}
      }),['minmax(190px,2fr)',ready&&'1.1fr','1.1fr','minmax(150px,1.7fr)',withProjects&&'.8fr',tiers&&'.7fr'].filter(Boolean).join(' '),labels.customers))}
    }})
  main.append(banner,...[list.el,dirArchiveLink('customers')].filter(Boolean))
  if(crmOn())custProfiles().then(async data=>{
    if(!list.el.isConnected)return
    for(const r of data.items)profiles.set(r.ref,r)
    ready=true
    const due=total('follow'),lead=main.querySelector('.ui-lead')
    lead.textContent=t(customers.length+' khách hàng · '+due+' cần theo dõi',customers.length+(customers.length===1?' customer':' customers')+' · '+due+' to follow up')
    const pick=(key,label,options,run)=>{const el=node('select');for(const [value,text] of options)el.add(new Option(text,value));el.value=params().get(key)||'';if(!el.value)el.value='';el.id='by-'+key;el.setAttribute('aria-label',label);el.onchange=()=>{setFilter(key,el.value);run()};return el}
    const load=async()=>{const name=params().get('segment');segment=name?new Set((await crmProfiles({segment:name})).items.map(r=>r.ref)):null;if(list.el.isConnected)list.redraw()}
    select.append(pick('stage',t('Giai đoạn','Stage'),[['',t('Mọi giai đoạn','All stages')],...Object.entries(crmStages)],()=>list.redraw()))
    if(data.segments.length)select.append(pick('segment',t('Phân nhóm','Segment'),[['',t('Mọi phân nhóm','All segments')],...data.segments.map(s=>[s.name,s.name])],()=>load().catch(e=>notice(e.message,'error'))))
    await load().catch(()=>setFilter('segment',''));list.redraw()
  }).catch(e=>{if(list.el.isConnected)banner.append(uiNote('amber',t('Chưa tải được giai đoạn và lịch hẹn','Stages and dates are unavailable'),e.message,button(t('Thử lại','Retry'),refresh)))})
  if(dirLead()&&enabled('sales'))custTiers().then(([ranks,orders])=>{
    if(!ranks.length||!list.el.isConnected)return
    const spent=new Map();for(const r of orders)spent.set(r.customer_ref,(spent.get(r.customer_ref)||0)+r.amount_vnd)
    tiers=new Map([...spent].map(([ref,sum])=>[ref,ranks.filter(r=>r.amount_vnd<=sum).sort((a,b)=>b.amount_vnd-a.amount_vnd)[0]?.name]));list.redraw()
  }).catch(()=>{})
  if(crmOn()&&dirAdmin()&&!custLater)custDuplicates().then(groups=>{
    if(!groups.length||!list.el.isConnected)return
    const first=groups[0],names=first.records.slice(0,2).map(r=>'“'+r.name+'”').join(t(' và ',' and ')),field={name:t('cùng tên','share a name'),phone:t('cùng số điện thoại','share a phone number'),email:t('cùng email','share an email')}[first.matched_by]
    const later=button(t('Để sau','Later'),()=>{custLater=true;banner.replaceChildren();byId('search')?.focus()},'quiet')
    banner.prepend(uiNote('blue',t('Có thể trùng','Possible duplicates'),names+' '+field+(groups.length>1?t(' và '+(groups.length-1)+' cặp khác',' plus '+(groups.length-1)+' more'):'')+t('. Các hồ sơ vẫn tách riêng cho tới khi bạn gộp.','. The records stay separate until you combine them.'),later,groups.length>1?link(t('Xem tất cả','Review all'),'#crm?tab=duplicates'):button(t('Xem và gộp','Review'),()=>custMerge(first))))
  }).catch(()=>{})
}
// Compare both records, choose which one stays and confirm. Nothing is merged automatically.
function custMerge(set) {
  const info=r=>customers.find(c=>c.ref===r.ref)||r,rows=[t('Tên','Name'),t('Điện thoại','Phone'),'Email',t('Phụ trách','Owner'),t('Bước tiếp theo','Next step'),labels.projects]
  const pickers=set.records.map((r,i)=>{const c=info(r),n=projects.filter(p=>p.customer_ref===r.ref).length;return [r.ref,(i+1)+'. '+c.name+(n?' · '+t(n+' dự án',n+' projects'):'')]})
  const keep=field('keep',t('Giữ lại','Keep'),pickers,pickers[0][0]),drop=field('archive',t('Lưu trữ','Archive'),pickers,pickers[1][0])
  const other=e=>{const a=keep.lastChild,b=drop.lastChild;if(a.value!==b.value)return;const next=pickers.find(x=>x[0]!==e.target.value)[0];(e.target===a?b:a).value=next}
  keep.lastChild.onchange=drop.lastChild.onchange=other
  const sure=node('input');sure.type='checkbox';sure.required=true;sure.id='merge-sure'
  const agree=node('label',null,'dir-agree');agree.append(sure,node('span',t('Tôi đã đối chiếu hai hồ sơ và muốn lưu trữ bản trùng.','I compared both records and want to archive the duplicate.')))
  const table=group('cust-compare',...set.records.map((r,i)=>{const c=info(r),n=projects.filter(p=>p.customer_ref===r.ref).length;return uiCard((i+1)+'. '+c.name,{level:'h3'},...[c.name,c.phone,c.email,c.owner_name,c.next_step,n].map((value,k)=>k&&group('spread',node('small',rows[k]),node('span',value||'—'))).filter(Boolean))}))
  openForm(t('Đối chiếu hồ sơ trùng','Review duplicate records'),[table,group('form-pair',keep,drop),uiNote('amber','',t('Bản được lưu trữ giữ nguyên lịch sử và có thể khôi phục. Dữ liệu không tự chuyển sang bản giữ lại, nên hãy xử lý dự án và giao dịch của bản trùng trước.','The archived record keeps its own history and can be restored. Nothing moves to the kept record, so settle its projects and sales first.')),agree],
    async(v,w)=>{
      const by=id=>set.records.find(c=>c.ref===id)
      try{return await w('customers_consolidate',{customer_ref:v.keep,expected_version:by(v.keep).version,duplicate_ref:v.archive,duplicate_version:by(v.archive).version,confirm:true})}
      catch(e){if(e.code!=='VERSION_CONFLICT')throw e;throw Error(t('Chưa gộp. Bản trùng còn dự án, giao dịch hoặc vừa thay đổi. Hãy xử lý rồi mở lại.','Not combined. The duplicate still has projects or sales, or just changed. Resolve that and reopen this review.'))}
    },t('Lưu trữ bản trùng','Archive duplicate'))
}
// The version is read before the care details, so a change in between is caught by the next save.
async function crmLatest(ref) {
  const own=await call('customers_get',{customer_ref:ref}),care=await call('crm_overview',{customer_ref:ref,limit:1})
  return {...own,...care.items[0],version:own.version}
}
function crmPlan(r) {
  const step=bText('next_step',t('Cần làm gì','What happens next'),r.next_step||''),date=field('next_on',t('Ngày cần liên hệ','Follow-up date'),'date',r.next_on||'',false)
  const fresh=formFresh(r,()=>crmLatest(r.ref),[['next_step',step],['next_on',date]])
  openForm(t('Bước tiếp theo','Next step')+' · '+(r.name||r.title),[fresh.panel,step,date,
    node('small',t('Đây là kế hoạch của người phụ trách. Không có tin nhắn nào được gửi.','This is a plan for the owner. No message is sent.'))],
    (v,w)=>fresh.save(row=>w('crm_update',{customer_ref:r.ref,expected_version:row.version,next_step:v.next_step,next_on:v.next_on||null})))
}
function crmDone(r) {
  openForm(t('Đã liên hệ xong?','Finish this follow-up?'),[node('p',(r.name||r.title)+(r.next_step?' · '+r.next_step:'')),node('p',t('Ngày hẹn và bước tiếp theo sẽ được xóa, lịch sử giữ kế hoạch cũ. Đặt bước mới sẽ mở lại theo dõi.','This clears the date and next step. History keeps the old plan, and a new step reopens it.'))],
    (_,w)=>w('crm_update',{customer_ref:r.ref,expected_version:r.version,follow_up_done:true}),t('Đã liên hệ xong','Finish follow-up'))
}
function crmMove(r,stage) {
  const lost=stage==='lost',reason=bText('reason',lost?t('Lý do mất khách','Reason for the loss'):t('Ghi chú','Note'),'',lost)
  openForm(t('Chuyển sang “','Move to “')+crmStages[stage]+'”',[node('p',r.name+' · '+crmStages[r.stage]+' → '+crmStages[stage]),reason],(v,w)=>w('crm_update',{customer_ref:r.ref,expected_version:r.version,stage,reason:v.reason}),t('Chuyển giai đoạn','Change stage'))
}
// Everything a manager can maintain on one profile, including the company’s own fields.
function crmEdit(r,defs) {
  const inputs=defs.map((f,i)=>{
    const control=field('extra'+i,f.name,f.kind==='choice'?[['','—'],...f.choices.map(x=>[x,x])]:f.kind,String(r.fields[f.name]??''),false),input=control.lastChild
    if(f.kind==='number'){input.removeAttribute('max');input.removeAttribute('min');input.step='any'}
    if(f.kind==='text')input.maxLength=500
    return control
  })
  const stage=field('stage',t('Giai đoạn','Stage'),Object.entries(crmStages),r.stage),reason=field('reason',t('Lý do mất khách','Reason for the loss'))
  const source=field('source',t('Nguồn','Source'),'text',r.source),step=bText('next_step',t('Bước tiếp theo','Next step'),r.next_step||'',false),date=field('next_on',t('Ngày cần liên hệ','Follow-up date'),'date',r.next_on||'',false)
  const fresh=formFresh(r,()=>crmLatest(r.ref),[['stage',stage],['source',source],['next_step',step],['next_on',date],...defs.map((f,i)=>['extra'+i,inputs[i],x=>x.fields[f.name]])])
  const toggle=()=>{reason.hidden=stage.lastChild.value!=='lost'||fresh.row.stage==='lost';reason.lastChild.disabled=reason.hidden}
  stage.lastChild.onchange=toggle;toggle()
  openForm(r.name,[fresh.panel,stage,reason,source,step,date,...inputs],(v,w)=>{
    const custom=Object.create(null)
    defs.forEach((f,i)=>{const k='extra'+i;custom[f.name]=!v[k]?null:f.kind==='number'?Number(v[k]):v[k];delete v[k]})
    return fresh.save(row=>w('crm_update',{...v,customer_ref:r.ref,expected_version:row.version,next_step:v.next_step||null,next_on:v.next_on||null,...(defs.length?{fields:custom}:{})}))
  })
}
const crmRelations={agency:t('Đại lý','Agency'),contact:t('Liên hệ','Contact'),subsidiary:t('Công ty con','Subsidiary'),partner:t('Đối tác','Partner')}
function crmRelate(r) {
  openForm(t('Liên kết hồ sơ','Connect records'),[node('p',r.name),field('relation',t('Mối quan hệ','Relationship'),Object.entries(crmRelations)),dirPick('related_ref',t('Liên kết với','Connect to'),customers.filter(c=>c.ref!==r.ref),'',true)],
    (v,w)=>w('customers_relate',{...v,customer_ref:r.ref,expected_version:r.version}))
}
async function custPage(top,ref) {
  let item=customers.find(c=>c.ref===ref)
  top.querySelector('h1').textContent=item?.name||t('Khách hàng','Customer')
  const wait=dirBusy();main.append(wait)
  let detail,profile,defs=[]
  try{
    const [full,overview]=await Promise.all([call('customers_get',{customer_ref:ref}),crmOn()?call('crm_overview',{customer_ref:ref,limit:1}):null])
    detail=full;profile=overview?.items[0];defs=overview?.fields||[]
  }catch(e){
    if(!wait.isConnected)return
    wait.remove();top.querySelector('h1').textContent=t('Không mở được hồ sơ','Customer unavailable')
    return main.append(uiEmpty('customers',t('Không tìm thấy khách hàng','Customer unavailable'),['NOT_FOUND','FORBIDDEN'].includes(e.code)?t('Khách đã được gỡ chia sẻ hoặc đường dẫn không đúng.','It may no longer be shared with you, or the link is wrong.'):e.message,button(t('Thử lại','Retry'),refresh),link(t('Xem tất cả khách hàng','See all customers'),'#customers')))
  }
  if(!wait.isConnected)return
  wait.remove()
  item={...detail,owner_name:item?.owner_name||members.find(m=>m.ref===detail.owner_ref)?.name}
  const edit=custEditable(item),plan=profile&&{...profile,version:item.version},archived=!!item.archived
  dirCrumb(top,'customers',item.name);top.classList.add('cust-top')
  const chips=group('dir-chips',archived?uiChip(t('Đã lưu trữ','Archived')):profile&&uiChip(crmStages[profile.stage],crmTone[profile.stage]))
  const restore=archived&&dirLead()&&(admin||item.owner_ref===me.member_ref)&&button(t('Khôi phục','Restore'),()=>change(restore,'customers_restore',{customer_ref:item.ref,expected_version:item.version}))
  const notes=()=>{
    const text=bText('notes',t('Ghi chú','Notes'),item.notes||'',false)
    const fresh=formFresh(item,()=>call('customers_get',{customer_ref:item.ref}),[['notes',text]])
    openForm(t('Ghi chú nội bộ','Private notes')+' · '+item.name,[fresh.panel,text],(v,w)=>fresh.save(row=>w('customers_update',{customer_ref:item.ref,expected_version:row.version,notes:v.notes||null})))
  }
  const note=edit&&button(t('Ghi chú','Notes'),notes);if(note){note.prepend(icon('edit'));note.classList.add('with-icon','cust-wide')}
  const files=!archived&&attachmentButton('customer',item)
  const mayStart=edit&&enabled('projects')&&(teams.length||me.can_start_first_project),start=()=>newProject({customer_ref:item.ref})
  const menu=(edit||files)&&uiMenu(t('Thao tác khác','More actions'),[mayStart&&[t('Tạo dự án','New project'),start,'cust-narrow'],edit&&[t('Sửa thông tin','Edit details'),()=>contactForm(item)],edit&&profile&&[t('Cập nhật chăm sóc','Update care details'),()=>crmEdit(plan,defs)],edit&&crmOn()&&customers.length>1&&[t('Liên kết hồ sơ','Connect records'),()=>crmRelate(item)],
    files&&[labels.files,()=>files.click()],edit&&[t('Lưu trữ khách hàng','Archive customer'),()=>dirArchiveConfirm('customer',item),'red']])
  uiHead(top,{title:item.name,text:[item.kind==='individual'?t('Cá nhân','Individual'):t('Công ty','Company'),item.owner_name?t(item.owner_name+' phụ trách','owned by '+item.owner_name):t('chưa giao phụ trách','no owner'),t('hồ sơ từ ','added ')+bDate(item.created_at),profile&&profile.source!=='direct'&&t('nguồn ','source ')+profile.source].filter(Boolean).join(' · '),actions:[restore,note,menu]})
  top.firstChild.prepend(chips);top.prepend(uiAvatar(item.name,64))
  // A phone has no floating button here: the next step leads, and this action moves into the menu.
  if(mayStart)barAction(button('+ '+t('Tạo dự án','New project'),start,'primary'))
  const mine=projects.filter(r=>r.customer_ref===item.ref)
  const stages=profile&&!archived&&custStages(plan,edit)
  // Next step, quick actions, work and history on the left; readiness and contacts on the right.
  const left=group('dir-side'),right=group('dir-side')
  let lead
  if(!archived){
    const step=profile?profile.next_step:item.next_step,has=profile?.next_step||profile?.next_on
    const finish=edit&&profile&&!profile.follow_up_done&&has&&button(t('Đã liên hệ xong','Finish follow-up'),()=>crmDone(plan)),set=edit&&button(profile?has?t('Đặt bước mới','Set a new step'):t('Đặt bước tiếp theo','Plan next step'):t('Sửa','Edit'),()=>profile?crmPlan(plan):contactForm(item),'primary')
    if(finish)finish.id='cust-finish';if(set)set.id='cust-plan'
    // A phone names the shorter job people open this for. The form still changes both step and date.
    if(set&&profile&&has)set.replaceChildren(node('span',set.textContent,'cust-wide'),node('span',t('Dời ngày','Reschedule'),'cust-narrow'))
    left.append(uiCard(t('Bước tiếp theo','Next step'),{right:profile?.next_on&&node('b',dirWhen(profile.next_on),'cust-narrow')},group('cust-step',icon('phone'),group('ui-two',node('strong',step||(profile?.follow_up_done?t('Đã liên hệ xong, không còn bước nào','Follow-up finished, nothing planned'):t('Chưa có bước tiếp theo','No next step yet'))),node('small',[profile?.next_on?dirWhen(profile.next_on)+' ('+bDate(profile.next_on)+')':profile&&!profile.follow_up_done&&t('Chưa hẹn ngày','No date'),item.owner_name].filter(Boolean).join(' · '),'cust-wide'),
      node('small',[item.owner_name&&t(item.owner_name+' phụ trách','Owned by '+item.owner_name),t('không tự gửi tin cho khách','no message is sent')].filter(Boolean).join(' · '),'cust-narrow')),(finish||set)&&group('ui-actions',finish,set)),
      node('small',t('Không tự gửi tin nhắn nào cho khách.','No message is sent to the customer.'),'cust-wide')))
    left.firstChild.classList.add('cust-next')
    if(profile?.next_on&&profile.next_on<bDay())left.firstChild.classList.add('late')
    const quick=(text,symbol,run)=>{const el=typeof run==='string'?link('',run):button('',run);el.append(icon(symbol),node('span',text));return el}
    left.append(group('cust-quick',item.phone&&quick(t('Gọi','Call'),'phone','tel:'+item.phone.replace(/[^\d+]/g,'')),edit&&quick(t('Ghi chú','Notes'),'edit',notes),edit&&enabled('tasks')&&mine.length&&quick(t('Tạo việc','New task'),'progress',()=>newTask({project_ref:mine[0].ref})),enabled('calendar')&&quick(t('Lịch hẹn','Calendar'),'calendar','#calendar')))
    lead=left.lastChild
  }
  const work=group('cust-work');left.append(work);custWork(work,item,mine,chips)
  if(item.notes)left.append(uiCard(t('Ghi chú nội bộ','Private notes'),{},node('p',item.notes,'dir-prose')))
  if(profile){
    const level=profile.stage==='lost'?t('Đã mất','Lost'):profile.score>=65?t('Cao','High'):profile.score>=40?t('Đang phát triển','Developing'):t('Còn thiếu thông tin','Incomplete')
    const why=node('ul',null,'cust-why');for(const r of profile.reasons)why.append(node('li',r.points?'+'+r.points+' '+r.reason:t('Chưa có: ','Missing: ')+r.reason,r.points?'':'amber'))
    right.append(uiCard(t('Mức sẵn sàng','Readiness'),{},group('cust-score',node('strong',profile.score),group('ui-two',node('strong',level),node('small',t('trên 100 · cộng theo từng lý do, không phải dự đoán','out of 100 · added up from the reasons, not a prediction')))),why))
  }
  right.append(custContacts(item,edit))
  const extra=Object.entries(profile?.fields||{});if(extra.length)right.append(uiCard(t('Thông tin thêm','More details'),{},...extra.map(([key,value])=>group('spread',node('small',key),node('span',value)))))
  right.append(node('small',top.querySelector('.ui-lead').textContent,'cust-narrow'))
  const page=group('dir-split',left,right);main.append(page)
  // On a phone the stages follow the next step, and the reading order follows the picture.
  const place=()=>{if(stages)custNarrow.matches?lead.after(stages):page.before(stages)}
  place();custNarrow.onchange=()=>{if(page.isConnected)place()}
  if(crmOn()){
    Promise.all([call('crm_history',{customer_ref:item.ref}),archived?{items:[]}:call('customers_tree',{customer_ref:item.ref})]).then(([past,tree])=>{
      if(!page.isConnected)return
      if(past.items.length){
        const log=node('ul',null,'dir-log')
        past.items.forEach((x,i)=>{const before=past.items[i+1]?.stage,moved=before&&before!==x.stage||!before&&x.stage==='new'
          log.append(dirLog(x.name,[node('b',x.name),' '+(!before&&x.stage==='new'?t('thêm khách tiềm năng','added this lead'):moved?t('chuyển ','moved from ')+crmStages[before]+' → '+crmStages[x.stage]:t('cập nhật chăm sóc','updated the follow-up'))],custHistoryText(x.reason),bDate(x.happened_at,true)))})
        left.append(uiCard(t('Lịch sử','History'),{},log))
      }
      if(tree.items.length)right.append(uiCard(t('Hồ sơ liên quan','Related records'),{},group('dir-links',...tree.items.map(x=>{const el=link(x.name,'#customers?customer='+encodeURIComponent(x.ref));el.append(node('small',crmRelations[x.relation]+' · '+x.parent));return el}))))
    }).catch(e=>{if(page.isConnected)left.append(uiNote('red',t('Chưa tải được lịch sử','History is unavailable'),e.message))})
  }
}
// Older entries include the system label in the writer's language. Keep the original audit text intact.
function custHistoryText(reason){
  if(!reason)return reason
  const [label,date,...rest]=reason.split(' · ')
  if(!['Follow-up completed','Đã hoàn tất theo dõi'].includes(label))return reason
  const done=t('Đã hoàn tất theo dõi','Follow-up completed')
  if(date===undefined)return done
  const parsed=/^\d{4}-\d{2}-\d{2}$/.test(date)&&new Date(date)
  const valid=parsed&&Number.isFinite(parsed.valueOf())&&parsed.toISOString().startsWith(date)
  return [done,valid?dateText(date,{year:true}):date,...rest].join(' · ')
}
function custStages(r,edit) {
  const keys=['new','contacted','qualified','customer','retained'],at=keys.indexOf(r.stage)
  const steps=keys.map((key,i)=>{const el=edit&&key!==r.stage?button('',()=>crmMove(r,key)):node('div');el.className='cust-stage'+(i<=at?' done':'');el.append(node('i'),node('span',crmStages[key]));if(i===at)el.setAttribute('aria-current','step');if(el.type==='button')el.setAttribute('aria-label',t('Chuyển sang ','Move to ')+crmStages[key]);return el})
  const lost=edit&&r.stage!=='lost'&&button(t('Đánh dấu mất','Mark lost'),()=>crmMove(r,'lost'),'dir-text')
  const row=group('cust-stages',...steps);row.setAttribute('role','group');row.setAttribute('aria-label',t('Giai đoạn chăm sóc','Customer stage'))
  return uiCard(null,{},row,r.stage==='lost'?node('small',t('Khách đang ở trạng thái Mất. Chọn một giai đoạn để mở lại.','This customer is marked lost. Choose a stage to reopen.'),'red'):lost)
}
async function custWork(root,item,mine,chips) {
  const stats=projectStats(),tasksOn=enabled('tasks')
  const sales=custSales(item),rows=mine.map(r=>{const s=stats.get(r.ref);return {href:'#projects?project='+encodeURIComponent(r.ref),cells:[uiTwo(r.name,t('Dự án · Nhóm ','Project · ')+r.team_name),tasksOn?dirState(s):'',tasksOn&&s.total?s.percent+'%':'—']}})
  const withProjects=enabled('projects')
  if(!sales&&!withProjects)return
  const titled=sales?withProjects?t('Dự án và bán hàng','Projects and sales'):labels.sales:labels.projects
  const empty=sales?withProjects?t('Khách này chưa có dự án hay giao dịch.','No projects or sales for this customer yet.'):t('Khách này chưa có giao dịch.','No sales for this customer yet.'):t('Chưa có dự án nào gắn với khách này.','No projects linked to this customer.')
  const draw=(more=[],status,actions)=>root.replaceChildren(uiCard(titled,{flush:true,right:actions},rows.length+more.length?uiTable([t('Mục','Item'),t('Trạng thái','Status'),sales?t('Giá trị','Value'):t('Tiến độ','Progress')],[...rows,...more],'minmax(140px,2fr) 1.2fr 1fr',titled):!status&&node('p',empty,'proj-none'),status))
  draw([],sales&&dirBusy())
  if(!sales)return
  const kinds={deal:[t('Cơ hội','Deal'),'deals'],quote:[t('Báo giá','Quote'),'quotes'],contract:[t('Hợp đồng','Contract'),'contracts'],order:[t('Đơn hàng','Order'),'orders'],ticket:[t('Hỗ trợ','Support'),'service']}
  const state={open:[t('Đang mở','Open'),'blue'],qualified:[t('Đủ điều kiện','Qualified'),'blue'],proposal:[t('Đề xuất','Proposal'),'blue'],won:[t('Thắng','Won'),'green'],lost:[t('Thua','Lost'),'red'],pending:[t('Đang chờ','Pending'),'amber'],accepted:[t('Đã chấp nhận','Accepted'),'green'],
    declined:[t('Đã từ chối','Declined'),''],draft:[t('Bản nháp','Draft'),''],signed:[t('Đã ký','Signed'),'green'],fulfilled:[t('Đã giao','Fulfilled'),'green'],cancelled:[t('Đã hủy','Cancelled'),''],refunded:[t('Đã hoàn tiền','Refunded'),'amber'],in_progress:[t('Đang xử lý','In progress'),'amber'],resolved:[t('Đã giải quyết','Resolved'),'green']}
  try{
    const data=await call('sales_summary',{customer_ref:item.ref,limit:50})
    if(!root.isConnected)return
    if(data.revenue_vnd||data.loyalty_tier){
      const tier=data.loyalty_tier&&t('Hạng ','Tier ')+data.loyalty_tier,sold=cash(data.revenue_vnd)+t(' đã giao',' fulfilled'),chip=uiChip(tier||sold,'amber')
      if(tier)chip.lastChild.append(node('span',' · '+sold,'cust-wide'))
      chips.append(chip)
    }
    const list=data.items.filter(r=>kinds[r.kind])
    const actions=[data.items.length&&uiNamed(link(t('Xem bán hàng','View sales'),sales.all),item.name),
      uiNamed(link(t('Tạo cơ hội','New deal'),sales.create),item.name)]
    draw(list.map(r=>({href:sales.record(r,kinds[r.kind][1]),cells:[uiTwo(r.name,kinds[r.kind][0]+' · '+bDate(r.updated_at)),uiChip(...(r.kind==='ticket'&&r.status==='open'?[t('Đang mở','Open'),'amber']:state[r.status]||[r.status,''])),r.amount_vnd==null?'—':node('b',cash(r.amount_vnd))]})),
      null,actions)
  }catch(e){if(root.isConnected)draw([],uiNote('amber',t('Chưa tải được dữ liệu bán hàng','Sales are unavailable'),e.message,button(t('Thử lại','Retry'),refresh)))}
}
function custContacts(item,edit) {
  const today=bDay(),people=item.contacts
  const own=(item.phone||item.email)&&group('cust-contact',uiAvatar(item.name,32),group('ui-two',node('strong',t('Liên hệ chung','Main contact')),item.phone&&custPhone(item.phone,item.name),item.email&&node('small',item.email)),item.phone&&custCall(item.phone,item.name))
  const add=()=>openForm(t('Thêm liên hệ','Add a contact')+' · '+item.name,[field('name',t('Họ tên','Name')),field('role',t('Vai trò','Role'),'text','',false),field('phone',t('Điện thoại','Phone'),'tel','',false),field('email','Email','email','',false),field('valid_until',t('Liên hệ đến ngày','Contact until'),'date','',false)],
    (v,w)=>w('customers_add_contact',{...v,customer_ref:item.ref,expected_version:item.version}))
  return uiCard(t('Liên hệ','Contacts')+' · '+people.length,{right:edit&&button('+ '+t('Thêm','Add'),add,'quiet')},own,...people.map(c=>{
    const over=c.valid_until&&c.valid_until<today
    return group('cust-contact',uiAvatar(c.name,32),group('ui-two',node('strong',c.name),node('small',[c.role,over&&t('đã hết hạn liên hệ','no longer a contact')].filter(Boolean).join(' · ')),c.phone&&custPhone(c.phone,c.name),c.email&&node('small',c.email)),c.phone&&!over&&custCall(c.phone,c.name))
  }),!own&&!people.length&&node('p',t('Chưa có người liên hệ.','No contacts yet.')))
}
`
