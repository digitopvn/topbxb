export const calendarView = String.raw`
async function calendarPage(root,top){
 const p=params(),today=bDay()
 const campaigns=enabled('campaigns')&&enabled('projects')
 const briefs=campaigns&&(!enabled('calendar')||p.get('tab')==='briefs')
 if(campaigns&&enabled('calendar'))root.append(bTabs([['week',t('Lịch tuần','Week')],['briefs',t('Lịch nội dung','Content calendar')]],briefs?'briefs':'week',k=>bParam('tab',k)))
 if(briefs)return contentPage(root,top)
 const parse=v=>v&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&bDay(v)===v?v:null
 const shift=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
 const from=parse(p.get('from'))||shift(today,-((new Date(today).getUTCDay()+6)%7))
 const days=Array.from({length:7},(_,i)=>shift(from,i))
 const day=days.includes(p.get('day'))?p.get('day'):null
 const rows=await readAll('calendar_list',{from,days:7})
 const slot=(d,r)=>r.day<=d&&(r.last||r.day)>=d
 const week=group('b-week',...days.map(d=>{
 const count=rows.filter(r=>slot(d,r)).length
 const b=button('',()=>bParam('day',day===d?null:d))
 if(count)b.dataset.count=count
 b.setAttribute('aria-pressed',String(day===d))
 b.setAttribute('aria-label',bDate(d)+' · '+count+t(' mục',' items'))
 const label=new Intl.DateTimeFormat(vi?'vi-VN':'en-GB',{weekday:'short',timeZone:vnZone}).format(new Date(d))
 b.append(node('small',label.replace('Th ', 'T')),node('strong',Number(d.slice(-2))))
 if(d===today){b.setAttribute('aria-current','date');b.lastChild.style.color='var(--accent)'}
 return b
 }))
 const navigate=n=>bParam({from:shift(from,n),day:null})
 const when=day||(days.includes(today)?today:from)
 function meeting(r){
  const base=when+'T09:00',start=r?bStamp(r.starts_at):base,end=r?bStamp(r.ends_at):when+'T10:00'
  const f=field('starts_at',t('Bắt đầu · giờ Việt Nam','Start · Vietnam time'),'datetime-local',start)
  const until=field('ends_at',t('Kết thúc','End'),'datetime-local',end)
  f.lastChild.onchange=()=>{const s=f.lastChild.value;if(s&&s>=until.lastChild.value)until.lastChild.value=bStamp(Date.parse(bIso(s))+3600000)}
  openForm(r?t('Sửa lịch hẹn','Edit appointment'):t('Tạo lịch hẹn','New appointment'),[
   field('title',t('Tên cuộc hẹn','Title'),'text',r?.title),f,until,
   !r&&field('weekly_count',t('Lặp lại','Repeat'),[['1',t('Một lần','Once')],...Array.from({length:11},(_,i)=>[String(i+2),t('Hằng tuần · ','Weekly · ')+(i+2)+t(' buổi',' occurrences')])],'1'),
   field('location',t('Địa điểm hoặc liên kết','Place or link'),'text',r?.location||'',false),
   !r&&field('project_ref',t('Ai được xem?','Who can see this?'),[['',t('Chỉ mình tôi','Just me')],...projects.map(x=>[x.ref,t('Người xem dự án ','People with access to ')+x.name])],'',false)
  ],(v,w)=>w(r?'meetings_update':'meetings_create',{...v,starts_at:bIso(v.starts_at),ends_at:bIso(v.ends_at),...(r?{meeting_ref:r.ref,expected_version:r.version,location:v.location||null}:{weekly_count:+v.weekly_count})}))
 }
 if(canEdit)top.append(button(t('+ Tạo lịch hẹn','+ New appointment'),()=>meeting(),'primary'))
 root.append(group('spread',node('h2',bDate(from)+' – '+bDate(days[6])),group('b-tools',
  button(t('Tuần trước','Previous'),()=>navigate(-7)),button(t('Hôm nay','Today'),()=>bParam({from:null,day:null})),button(t('Tuần sau','Next'),()=>navigate(7)))),week)
 const time=stamp=>bStamp(stamp).slice(11)
 const all=t('Cả ngày','All day'),show=(r,d)=>{
  const task=r.kind==='task',mine=r.editable&&r.status==='scheduled'&&canEdit
  const status=task?t('Hạn việc','Deadline'):r.status==='done'?statuses.done:r.project_name?t('Cuộc họp','Meeting'):t('Riêng tư','Private')
  const span=task?(r.starts_at?time(r.starts_at):all):((d===r.day?time(r.starts_at):'00:00')+' – '+(r.last===d?time(r.ends_at):'24:00'))
  const detail=()=> {
   const mark=(title,status)=>button(title,()=>bConfirm(title,r.title+' · '+bDate(r.starts_at,true),title,'meetings_update',{meeting_ref:r.ref,expected_version:r.version,status}))
   openForm(r.title,[node('p',bDate(r.starts_at,true)+' – '+bDate(r.ends_at,true)),
    node('p',[r.location,r.project_name,r.owner].filter(Boolean).join(' · ')),
    button(t('Thêm vào lịch cá nhân','Add to calendar'),()=>exportCalendar(r)),mine&&group('b-tools',button(t('Dời lịch','Reschedule'),()=>meeting(r),'primary'),mark(t('Hoàn tất','Complete'),'done'),mark(t('Hủy buổi này','Cancel occurrence'),'cancelled'))])
  }
  const match=task&&tasks.find(x=>x.ref===r.ref)
  return bRow(span+'　'+r.title,[r.project_name,r.owner,r.location].filter(Boolean).join(' · '),bPill(status,task?'amber':'green'),
    !task?button(t('Chi tiết','Details'),detail):match&&button(match.can_update?t('Cập nhật','Update'):t('Chi tiết','Details'),()=>editTask(match)))
 }
 let shown=0
 for(const d of day?[day]:days){
  const items=rows.filter(r=>slot(d,r))
  if(!items.length)continue
  shown+=items.length
  root.append(bSection((today===d?t('Hôm nay · ','Today · '):'')+bDate(d),...items.map(r=>show(r,d))))
 }
 if(!shown)root.append(bEmpty(day?t('Ngày này chưa có lịch hẹn hoặc hạn việc.','No appointments or deadlines this day.'):t('Tuần này chưa có lịch hẹn hoặc hạn việc.','No appointments or deadlines this week.'),day&&button(t('Xem cả tuần','Show full week'),()=>bParam('day',null))))
 root.append(node('small',t('Giờ Việt Nam · Chọn một ngày để lọc. Lịch hẹn không tự gửi thư mời.','Vietnam time · Choose a day to filter. Appointments do not send invitations.')))
}
function exportCalendar(r){
 const clean=s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n|\n|\r/g,'\\n').replace(/[,;]/g,m=>'\\'+m)
 const utc=s=>new Date(s).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')
 const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TOPBXB//Calendar//EN','BEGIN:VEVENT','UID:'+r.ref+'@topbxb','SEQUENCE:'+r.version,'DTSTAMP:'+utc(Date.now()),'DTSTART:'+utc(r.starts_at),'DTEND:'+utc(r.ends_at),'SUMMARY:'+clean(r.title),'LOCATION:'+clean(r.location||''),'END:VEVENT','END:VCALENDAR','']
 const url=URL.createObjectURL(new Blob([lines.join('\r\n')],{type:'text/calendar;charset=utf-8'}))
 const a=link('',url);a.download='topbxb.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
async function contentPage(root,top){
 const rows=await readAll('briefs_list')
 const channels=[['zernio','Zernio'],['studix','Studix'],['multix','Multix'],['google_workspace','Google Workspace'],['ak_render','AK Render']]
 const states={draft:t('Đang soạn','Draft'),review:t('Chờ duyệt','In review'),approved:t('Đã duyệt','Approved'),claimed:t('Đã nhận việc','Claimed'),delivered:t('Có biên nhận','Recorded'),cancelled:statuses.cancelled}
 const actions={submit:t('Gửi duyệt','Submit'),return:t('Trả lại','Return'),approve:t('Duyệt nội dung','Approve'),claim:t('Nhận việc','Claim'),record:t('Ghi biên nhận','Record receipt'),cancel:t('Hủy kế hoạch','Cancel plan')}
 const changes=r=>r?.feedback&&group('b-detail queue-note',node('strong',t('Góp ý cần sửa','Requested changes')),node('p',r.feedback))
 function feedbackField(){
  const box=bText('feedback',t('Bạn muốn sửa điều gì?','What should change?'),'',false)
  box.lastChild.maxLength=1000
  box.append(node('small',t('Người soạn, người phụ trách và quản lý dự án có thể xem đến khi gửi duyệt lại hoặc đổi người.','The author, assignee and project managers can see this until resubmission or reassignment.')))
  return box
 }
 function edit(r){
  openForm(r?r.title:t('Lên lịch nội dung','Plan content'),[
   changes(r),
   !r&&field('project_ref',t('Dự án','Project'),choices(projects)),
   field('title',t('Tiêu đề','Title'),'text',r?.title),
   field('provider',t('Công cụ','Provider'),channels,r?.provider),
   field('destination',t('Kênh hoặc nơi nhận','Destination'),'text',r?.destination),
   field('scheduled_at',t('Dự kiến · giờ Việt Nam','Planned · Vietnam time'),'datetime-local',r?.scheduled_at?bStamp(r.scheduled_at):'',false),
   !r&&manager&&members.length>0&&field('assignee_ref',t('Người thực hiện','Responsible person'),choices(members),me.member_ref),
   bText('body',t('Nội dung cần duyệt','Content to approve'),r?.body),
   node('p',t('Người xem dự án có thể đọc nội dung. TOPBXB không tự đăng bài.','People with project access can read this. TOPBXB does not publish automatically.'))
  ],(v,w)=>w(r?'briefs_update':'briefs_create',{...v,scheduled_at:bIso(v.scheduled_at),...(r?{brief_ref:r.ref,expected_version:r.version}:{})}))
 }
 if(canEdit&&projects.length)top.append(button(t('+ Lên lịch','+ Plan content'),()=>edit(),'primary'))
 function copyAction(label,value){
  const status=node('small');status.setAttribute('role','status')
  const control=button(label,async()=>{
   try{await navigator.clipboard.writeText(value);status.textContent=t('Đã sao chép.','Copied.')}
   catch{
    const input=node('input');input.readOnly=true;input.value=value;input.setAttribute('aria-label',label)
    status.replaceChildren(node('span',t('Chọn Sao chép trên thiết bị.','Use Copy on your device.')),input)
    input.select()
   }
  })
  return group('b-detail',control,status)
 }
 function recover(r){
  const detail=group('b-detail')
  const control=button(t('Kiểm tra bàn giao','Check handoff'),async()=>{
   control.disabled=true
   try{
    const response=await call('briefs_resume',{brief_ref:r.ref})
    const h=response.handoff
    if(r.version!==response.version)throw Error(t('Kế hoạch đã thay đổi. Tải lại để kiểm tra.','The plan changed. Refresh before continuing.'))
    detail.replaceChildren(node('strong',t('Chưa rõ kết quả gửi','Delivery unconfirmed')),node('p',response.next_step),
     node('small',t('Nơi nhận · ','Destination · ')+h.destination),
     copyAction(t('Sao chép mã đối chiếu','Copy delivery key'),h.deduplication_key))
   }catch(e){detail.replaceChildren(node('p',e.message,'red'))}
   finally{control.disabled=false}
  })
  detail.setAttribute('aria-live','polite')
  return group('b-detail',control,detail)
 }
 let review
 const show=r=>{
 const summary=[r.destination,channels.find(x=>x[0]===r.provider)[1],bDate(r.scheduled_at,true),r.assignee_name].filter(Boolean).join(' · ')
 const step=action=>button(actions[action],()=>openForm(actions[action],[group('b-detail',node('strong',r.title),node('p',summary),node('p',r.body)),
  action==='return'&&feedbackField(),
  action==='record'&&field('receipt',t('Mã biên nhận từ nơi gửi','Provider receipt')),
  node('p',t('Bước này chỉ cập nhật kế hoạch, không gửi ra ngoài.','This only updates the plan. Nothing will be sent.'))],
  async(v,w)=>{
   const result=await w('briefs_advance',{brief_ref:r.ref,expected_version:r.version,action,...v,...(['approve','claim'].includes(action)?{confirm:true}:{})})
   if(result.handoff)return {summary:t('Đã nhận việc. Mở kế hoạch và chọn “Kiểm tra bàn giao” trước khi gửi.','Claimed. Open the plan and check the handoff before sending.')}
   if(result.review_url)return {summary:t('Đã gửi duyệt. Mở kế hoạch để sao chép liên kết duyệt.','Submitted. Open the plan to copy the review link.')}
   return result
  },actions[action]))
 const view=()=>openForm(r.title,[group('b-detail',node('small',r.project_name),node('p',summary),node('p',r.body),r.receipt&&node('small',r.receipt)),
  changes(r),
  r.review_url&&copyAction(t('Sao chép liên kết duyệt','Copy review link'),r.review_url),
  canEdit&&r.mine&&r.status==='claimed'&&recover(r),
  manager&&members.length>0&&!['delivered','cancelled'].includes(r.status)&&button(t('Bàn giao công việc','Reassign'),()=>openForm(r.title,[field('assignee_ref',t('Người tiếp nhận','Assign to'),choices(members)),node('p',r.status==='claimed'?t('Kiểm tra biên nhận trước khi thử gửi lại.','Check delivery before retrying.'):t('Cần duyệt lại sau khi đổi người.','This returns to draft for another review.'))],(v,w)=>w('briefs_reassign',{...v,brief_ref:r.ref,expected_version:r.version}))),
  canEdit&&group('b-tools',r.status==='draft'&&(r.mine||r.created_by_me)&&button(t('Sửa','Edit'),()=>edit(r)),r.status==='draft'&&(r.mine||r.created_by_me)&&step('submit'),
  manager&&r.status==='review'&&step('approve'),manager&&r.status==='review'&&step('return'),r.status==='approved'&&r.mine&&step('claim'),
  r.status==='claimed'&&r.mine&&step('record'),manager&&['review','draft','approved'].includes(r.status)&&step('cancel'))])
 if((params().get('review')||params().get('plan'))===r.ref&&Number(params().get('version'))===r.version)review=view
 return bRow(r.title,summary,bPill(states[r.status],r.status==='review'?'amber':'green'),button(t('Xem','Open'),view))
 }
 rows.sort((a,b)=>(a.scheduled_at||'z').localeCompare(b.scheduled_at||'z'))
 root.append(bSection(t('Kế hoạch theo dự án','Project plans'),...rows.map(show)))
 if((params().has('review')||params().has('plan'))&&root.isConnected){
 if(review)review();else root.prepend(node('p',t('Kế hoạch đã thay đổi hoặc không còn khả dụng. Kiểm tra bản mới nhất.','This plan has changed or is unavailable. Check its latest version.')))
 }
 if(!rows.length)root.append(bEmpty(projects.length?t('Tạo bản nháp đầu tiên để nhóm cùng duyệt trước khi đăng.','Plan a first draft for the team to review.'):t('Tạo dự án để bắt đầu lên lịch nội dung.','Start with a project to plan content.'),!projects.length&&link(t('Mở dự án','Open projects'),'#projects')))
}
`
