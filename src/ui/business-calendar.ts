export const calendarView = String.raw`
// The team view needs a team and its projects. The guide names the same button.
const calTeamLabel=()=>enabled('projects')&&teams.length?teams.length===1?t('Nhóm ','Team ')+teams[0].name:t('Theo nhóm','By team'):''
// Every item carries its type in words, never by colour alone.
const calKinds={
  meeting:[t('Lịch hẹn','Appointment'),t('Hẹn','Meet'),'blue'],
  task:[t('Hạn công việc','Task deadline'),t('Hạn','Due'),'green'],
  brief:[t('Lịch nội dung','Content plan'),t('Bài','Post'),'plum'],
  own:[t('Riêng tư','Private'),t('Riêng','Private'),'']
}
const calHour=56
const calShift=(day,n)=>new Date(Date.parse(day)+86400000*n).toISOString().slice(0,10)
const calClock=minutes=>String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0')
const calMinutes=stamp=>{const [h,m]=opsTime(stamp).split(':');return h*60+Number(m)}
async function calendarPage(root,top){
  const p=params(),today=bDay()
  const campaigns=enabled('campaigns')&&enabled('projects')
  const briefs=campaigns&&(!enabled('calendar')||p.get('tab')==='briefs')
  const plans=campaigns?await readAll('briefs_list'):[]
  const waiting=plans.filter(r=>r.status==='review').length
  const tabs=campaigns&&enabled('calendar')&&uiTabs([['week',t('Tuần','Week')],
    ['briefs',t('Lịch nội dung','Content calendar')+(waiting?' · '+waiting+t(' chờ duyệt',' in review'):'')]],briefs?'briefs':'week',
    key=>bParam({tab:key==='week'?null:key,brief:null,review:null,plan:null,version:null}),t('Loại lịch','Calendar type'))
  if(briefs){await contentPage(root,top,tabs,plans);if(tabs)slShowTab(tabs);opsFocus();return}
  const valid=v=>v&&/^\d{4}-\d\d-\d\d$/.test(v)&&Number.isFinite(Date.parse(v))&&bDay(v)===v
  const from=valid(p.get('from'))?p.get('from'):calShift(today,-((new Date(today).getUTCDay()+6)%7))
  const days=Array.from({length:7},(_,i)=>calShift(from,i))
  const rows=await readAll('calendar_list',{from,days:7})
  const items=[...rows.map(calItem),...plans.filter(r=>r.scheduled_at&&r.status!=='cancelled').map(calPlan)]
    .filter(r=>r.first<=days[6]&&r.last>=from)
  const team=p.get('scope')==='team'&&(teams.find(x=>x.ref===p.get('team'))||teams[0])
  const scope=team?'team':p.get('scope')==='mine'?'mine':'all'
  const inTeam=r=>projects.some(x=>x.team_ref===team.ref&&(r.project_ref?x.ref===r.project_ref:x.name===r.project))
  const shown=items.filter(r=>scope==='all'||(scope==='mine'?r.mine:inTeam(r)))
  const create=(day,minutes)=>calForm(null,day||(days.includes(today)?today:from),minutes)
  if(opsWrites())barAction(opsId('new-meeting',button(t('+ Thêm lịch hẹn','+ New appointment'),()=>create(),'primary')))
  const last=days[6],span=from.slice(0,7)===last.slice(0,7)?Number(from.slice(8))+'–'+opsShort(last):opsShort(from)+' – '+opsShort(last)
  uiHead(top,{title:t('Tuần ','Week ')+span,
    text:t('Hạn việc và lịch hẹn theo giờ Việt Nam. Lịch hẹn trùng giờ sẽ bị từ chối.','Deadlines and appointments in Vietnam time. A clashing appointment is refused.')})
  const step=(id,symbol,label,n)=>{const b=opsId(id,button('',()=>bParam('from',calShift(from,n)),'ops-icon'));b.append(icon(symbol));b.setAttribute('aria-label',label);b.title=label;return b}
  const teamPicker=scope==='team'&&teams.length>1&&select(choices(teams),team.ref)
  if(teamPicker){teamPicker.id='cal-team';teamPicker.setAttribute('aria-label',labels.teams);teamPicker.onchange=()=>bParam('team',teamPicker.value)}
  const save=opsId('cal-export',button('',()=>exportCalendar(shown,'topbxb-'+from),'with-icon'))
  save.append(icon('download'),node('span',t('Xuất .ics','Export .ics')));save.disabled=!shown.length
  root.append(group('ops-bar',tabs,group('ui-actions',
    group('ops-nav',step('week-prev','prev',t('Tuần trước','Previous week'),-7),opsId('week-now',button(t('Hôm nay','Today'),()=>bParam('from',null))),step('week-next','next',t('Tuần sau','Next week'),7)),
    uiSeg([['mine',t('Của tôi','Mine')],calTeamLabel()&&['team',calTeamLabel()],['all',t('Tất cả được xem','All I can see')]],scope,
      key=>bParam({scope:key==='all'?null:key,team:null}),t('Phạm vi','Scope'),'cal-scope'),teamPicker,save)))
  const legend=group('cal-legend',...Object.entries(calKinds).filter(([key])=>key!=='brief'||campaigns).map(([,[label,,tone]])=>{const el=node('span',label);el.prepend(node('i',null,tone));return el}))
  root.append(legend,calGrid(days,today,shown,create),calList(days,today,shown))
  if(!shown.length)root.append(uiNote('',items.length?t('Không có mục nào trong phạm vi này.','Nothing in this scope.'):t('Tuần này chưa có lịch hẹn hoặc hạn việc.','No appointments or deadlines this week.'),'',
    items.length>0&&button(t('Xem tất cả','Show all'),()=>bParam({scope:null,team:null}))))
  if(tabs)slShowTab(tabs)
  opsFocus()
}
function calItem(r){
  const task=r.kind==='task',match=task&&tasks.find(x=>x.ref===r.ref)
  return {ref:r.ref,kind:task?'task':r.project_name?'meeting':'own',title:r.title,first:r.day,last:r.last||r.day,start:r.starts_at,end:r.ends_at,
    project:r.project_name,project_ref:match?.project_ref,place:r.location,owner:r.owner,version:r.version,done:r.status==='done',
    mine:task?match?.assignee_ref===me.member_ref:!!r.editable,
    open:()=>match?editTask(match):calDetail(r)}
}
function calPlan(r){
  const day=bDay(r.scheduled_at)
  return {ref:r.ref,kind:'brief',title:r.title,first:day,last:day,start:r.scheduled_at,project:r.project_name,project_ref:r.project_ref,
    place:r.destination,owner:r.assignee_name,version:r.version,done:r.status==='delivered',mine:!!r.mine,
    open:()=>bParam({tab:'briefs',brief:r.ref})}
}
// The part of an item inside one day. Items without a time, or covering the whole day, sit in the all-day row.
function calSlot(r,day){
  if(!r.start)return {all:true}
  const start=r.first===day?calMinutes(r.start):0
  if(!r.end)return {start,end:start}
  const end=r.last===day?calMinutes(r.end)||1440:1440
  return start===0&&end===1440?{all:true}:{start,end}
}
const calWhen=(r,slot)=>slot.all?t('Cả ngày','All day'):calClock(slot.start)+(slot.end>slot.start?' – '+calClock(slot.end):'')
const calDetails=(r,slot)=>[calKinds[r.kind][0],r.title,calWhen(r,slot),r.done&&statuses.done,r.place,r.project,r.owner].filter(Boolean)
const calLabel=(r,slot)=>calDetails(r,slot).join(' · ')
function calTile(r,slot,short){
  const [label,brief,tone]=calKinds[r.kind],el=button('',r.open,'cal-item '+tone+(r.done?' done':''))
  el.title=calLabel(r,slot)
  if(slot.all)el.append(node('strong',brief+': '+r.title))
  else if(short)el.append(node('strong',brief+' '+calClock(slot.start)+' · '+r.title))
  else el.append(node('strong',r.title),node('small',[calClock(slot.start),label,r.place||r.project].filter(Boolean).join(' · ')))
  if(r.done)el.prepend(icon('check'))
  return uiNamed(el,...calDetails(r,slot).filter(x=>!el.textContent.includes(x)))
}
function calGrid(days,today,items,create){
  const slots=days.map(day=>items.filter(r=>r.first<=day&&r.last>=day).map(r=>({r,...calSlot(r,day)})))
  const timed=slots.flat().filter(s=>!s.all)
  // The working day is the default. An early or late item widens it instead of disappearing.
  const open=Math.min(8,...timed.map(s=>Math.floor(s.start/60))),close=Math.min(24,Math.max(19,...timed.map(s=>Math.ceil(Math.max(s.end,s.start+30)/60))))
  const hours=Array.from({length:close-open},(_,i)=>open+i),lines=['all',...hours]
  const grid=group('cal-grid'),cells=new Map(),stops=[]
  grid.setAttribute('role','group')
  grid.setAttribute('aria-label',t('Lịch tuần. Dùng mũi tên để đi giữa các ô, Enter để mở.','Week calendar. Use the arrow keys between cells and Enter to open.'))
  const cell=(day,line,inside)=>{
    const el=button('',e=>{
      if(inside.length===1&&!e.detail)return inside[0].r.open()
      if(inside.length&&!e.detail)return openForm(opsDay(day),[group('cal-choose',...inside.map(s=>calTile(s.r,s)))])
      if(opsWrites())create(day,line==='all'?undefined:line*60)
    },'cal-cell')
    el.id='cal:'+day+'-'+line;el.dataset.day=day;el.dataset.line=line;el.tabIndex=-1
    el.setAttribute('aria-label',[opsDay(day),line==='all'?t('Cả ngày','All day'):calClock(line*60),
      inside.length?inside.map(s=>s.r.title).join(', '):opsWrites()?t('trống, Enter để thêm lịch hẹn','empty, Enter to add an appointment'):t('trống','empty')].join(' · '))
    if(!inside.length&&!opsWrites())el.setAttribute('aria-disabled','true')
    cells.set(day+line,el);stops.push(el)
    return el
  }
  grid.append(node('span',null,'cal-corner'))
  for(const day of days){
    const head=group('cal-day'+(day===today?' today':''),node('small',opsWeekday(day)),node('strong',Number(day.slice(8))))
    if(day===today)head.setAttribute('aria-current','date')
    grid.append(head)
  }
  grid.append(node('span',t('Cả ngày','All day'),'cal-all-label'))
  days.forEach((day,i)=>{
    const all=slots[i].filter(s=>s.all)
    grid.append(group('cal-all',cell(day,'all',all),...all.map(s=>calTile(s.r,s))))
  })
  const axis=group('cal-axis',...hours.map(h=>node('span',calClock(h*60))))
  axis.setAttribute('aria-hidden','true');grid.append(axis)
  days.forEach((day,i)=>{
    const list=slots[i].filter(s=>!s.all).sort((a,b)=>a.start-b.start||b.end-a.end)
    const column=group('cal-column',...hours.map(h=>cell(day,h,list.filter(s=>s.start<h*60+60&&Math.max(s.end,s.start+1)>h*60))))
    column.style.height=hours.length*calHour+'px'
    let cluster=[],until=-1
    const place=()=>{const of=Math.max(...cluster.map(x=>x.lane))+1;for(const s of cluster){s.of=of;s.cluster=cluster}cluster=[]}
    for(const s of list){
      s.top=Math.min(s.start,close*60-30);s.bottom=Math.max(s.end,s.top+30)
      if(s.top>=until)place()
      const taken=new Set(cluster.filter(x=>x.bottom>s.top).map(x=>x.lane))
      s.lane=0;while(taken.has(s.lane))s.lane++
      cluster.push(s);until=Math.max(until,s.bottom)
    }
    place()
    // Two readable lanes. A busier hour keeps the first item and lists the others behind one button.
    const crowds=new Map()
    for(const s of list)if(s.of>2&&s.lane>0){const key=s.cluster;crowds.set(key,[...(crowds.get(key)||[]),s])}
    for(const crowd of crowds.values()){
      const top=Math.min(...crowd.map(s=>s.top)),height=(Math.max(...crowd.map(s=>s.bottom))-top)/60*calHour-2
      const more=button('',()=>openForm(opsDay(day),[group('cal-choose',...crowd.map(s=>calTile(s.r,s)))]),'cal-item')
      more.append(node('strong',crowd.length+t(' mục',crowd.length===1?' item':' items')),height<44?'':node('small',[...new Set(crowd.map(s=>calKinds[s.r.kind][0]))].join(' · ')))
      more.setAttribute('aria-label',crowd.length+t(' mục cùng lúc: ',' items at the same time: ')+crowd.map(s=>s.r.title).join(', '))
      more.dataset.day=day;more.dataset.line=Math.floor(Math.max(top,open*60)/60)
      Object.assign(more.style,{top:(top-open*60)/60*calHour+1+'px',height:height+'px',left:'calc(50% + 3px)',width:'calc(50% - 6px)'});column.append(more)
    }
    for(const s of list){
      if(s.of>2&&s.lane>0)continue
      s.of=Math.min(s.of,2)
      const height=(s.bottom-s.top)/60*calHour-2,el=calTile(s.r,s,height<44)
      el.dataset.day=day;el.dataset.line=Math.floor(s.start/60)
      Object.assign(el.style,{top:(s.top-open*60)/60*calHour+1+'px',height:height+'px',left:'calc('+100*s.lane/s.of+'% + 3px)',width:'calc('+100/s.of+'% - 6px)'})
      column.append(el)
    }
    if(day===today){
      const line=node('span',null,'cal-now');line.append(node('span',t('Bây giờ','Now'),'sr-only'))
      const move=()=>{
        const now=calMinutes(Date.now());line.hidden=now<open*60||now>close*60||bDay()!==today
        line.style.top=(now-open*60)/60*calHour+'px'
      }
      move();column.append(line)
      const timer=setInterval(()=>grid.isConnected?move():clearInterval(timer),60000)
    }
    grid.append(column)
  })
  const start=cells.get((days.includes(today)?today:days[0])+Math.min(close-1,Math.max(open,days.includes(today)?Math.floor(calMinutes(Date.now())/60):open)))
  const enter=el=>{for(const x of stops)x.tabIndex=-1;el.tabIndex=0}
  enter(start)
  grid.addEventListener('focusin',e=>{if(e.target.classList.contains('cal-cell'))enter(e.target)})
  grid.addEventListener('keydown',e=>{
    const move={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key],at=e.target.closest('[data-day]')
    if(!move||!at||e.ctrlKey||e.metaKey||e.altKey)return
    e.preventDefault()
    const day=days[days.indexOf(at.dataset.day)+move[0]],line=lines[lines.findIndex(x=>String(x)===at.dataset.line)+move[1]]
    const target=day&&line!=null&&cells.get(day+line)
    if(target){target.focus({preventScroll:true});target.scrollIntoView({block:'nearest',inline:'nearest'})}
  })
  return grid
}
// Phones read the same week as a list. The strip jumps to a day.
function calList(days,today,items){
  const list=group('cal-list'),strip=group('cal-strip')
  strip.setAttribute('role','group');strip.setAttribute('aria-label',t('Chọn ngày','Choose a day'))
  list.append(strip)
  for(const day of days){
    const inside=items.filter(r=>r.first<=day&&r.last>=day).map(r=>({r,...calSlot(r,day)})).sort((a,b)=>(b.all?1:0)-(a.all?1:0)||a.start-b.start)
    const title=node('h2',(day===today?t('Hôm nay · ','Today · '):'')+opsDay(day));title.tabIndex=-1
    const jump=button('',()=>{title.scrollIntoView({block:'start'});title.focus({preventScroll:true})},day===today?'today':'')
    jump.append(node('small',opsWeekday(day)),node('strong',Number(day.slice(8))),inside.length&&node('i')||'')
    jump.setAttribute('aria-label',opsDay(day)+' · '+inside.length+t(' mục',inside.length===1?' item':' items'));strip.append(jump)
    const card=uiCard(title,{flush:true},...(inside.length?inside.map(s=>{
      const row=button('',s.r.open,'cal-row '+calKinds[s.r.kind][2])
      row.append(node('span',calWhen(s.r,s),'cal-when'),uiTwo(s.r.title,[calKinds[s.r.kind][0],s.r.done&&statuses.done,s.r.place,s.r.project,s.r.owner].filter(Boolean).join(' · ')))
      return row
    }):[node('p',day===today?t('Hôm nay chưa có hẹn hoặc hạn chót.','No appointments or deadlines today.'):t('Trống','Free'),'cal-free')]))
    if(!inside.length&&day!==today)card.classList.add('free')
    list.append(card)
  }
  return list
}
function calDetail(r){
  const task=r.kind==='task',mine=!task&&r.editable&&r.status==='scheduled'&&opsWrites()
  const [label,,tone]=calKinds[calItem(r).kind]
  const mark=(title,status)=>button(title,()=>bConfirm(title,r.title+' · '+bDate(r.starts_at,true),title,'meetings_update',{meeting_ref:r.ref,expected_version:r.version,status}),status==='cancelled'?'danger':'')
  openForm(r.title,[group('ui-actions',uiChip(label,tone),r.status==='done'&&uiChip(statuses.done,'green','check')),
    opsFacts([[t('Thời gian','Time'),task?r.starts_at?bDate(r.starts_at,true):opsDay(r.day):bDate(r.starts_at,true)+' – '+(bDay(r.starts_at)===bDay(r.ends_at)?opsTime(r.ends_at):bDate(r.ends_at,true))],
      [t('Địa điểm hoặc liên kết','Place or link'),r.location],[t('Dự án','Project'),r.project_name],[t('Người phụ trách','Owner'),r.owner],
      !task&&[t('Ai xem được','Who can see it'),r.project_name?t('Người xem được dự án','People with access to the project'):t('Chỉ mình bạn','Only you')]]),
    mine&&group('ui-actions',button(t('Sửa hoặc dời lịch','Edit or reschedule'),()=>calForm(r),'primary'),mark(t('Hoàn tất','Complete'),'done'),mark(t('Hủy buổi này','Cancel occurrence'),'cancelled'))],
    undefined,undefined,{extra:[button(t('Thêm vào lịch cá nhân','Add to calendar'),()=>exportCalendar([calItem(r)]))]})
}
function calForm(r,day,minutes=540){
  const start=r?bStamp(r.starts_at):day+'T'+calClock(minutes)
  const f=field('starts_at',t('Bắt đầu · giờ Việt Nam','Start · Vietnam time'),'datetime-local',start)
  const until=field('ends_at',t('Kết thúc','End'),'datetime-local',r?bStamp(r.ends_at):bStamp(Date.parse(bIso(start))+3600000))
  f.lastChild.onchange=()=>{const s=f.lastChild.value;if(s&&s>=until.lastChild.value)until.lastChild.value=bStamp(Date.parse(bIso(s))+3600000)}
  openForm(r?t('Sửa lịch hẹn','Edit appointment'):t('Thêm lịch hẹn','New appointment'),[
    field('title',t('Tên cuộc hẹn','Title'),'text',r?.title),f,until,
    !r&&field('weekly_count',t('Lặp lại','Repeat'),[['1',t('Một lần','Once')],...Array.from({length:11},(_,i)=>[String(i+2),t('Hằng tuần · ','Weekly · ')+(i+2)+t(' buổi',' occurrences')])],'1'),
    field('location',t('Địa điểm hoặc liên kết','Place or link'),'text',r?.location||'',false),
    !r&&field('project_ref',t('Ai được xem?','Who can see this?'),[['',t('Chỉ mình tôi','Just me')],...projects.map(x=>[x.ref,t('Người xem dự án ','People with access to ')+x.name])],'',false)
  ],(v,w)=>{
    if(v.starts_at>=v.ends_at)throw fieldError('ends_at',t('Giờ kết thúc phải sau giờ bắt đầu.','Choose an end time after the start.'))
    return w(r?'meetings_update':'meetings_create',{...v,starts_at:bIso(v.starts_at),ends_at:bIso(v.ends_at),...(r?{meeting_ref:r.ref,expected_version:r.version,location:v.location||null}:{weekly_count:+v.weekly_count})})
  },undefined,{side:true,hint:t('Lịch hẹn không tự gửi thư mời ra ngoài.','Appointments do not send invitations.')})
}
function exportCalendar(items,name='topbxb'){
  const clean=s=>String(s).replace(/\\/g,'\\\\').replace(/\r\n|\n|\r/g,'\\n').replace(/[,;]/g,m=>'\\'+m)
  const utc=s=>new Date(s).toISOString().replace(/[-:]/g,'').replace(/\.\d{3}/,'')
  // Lines longer than 75 octets continue on the next line after a space.
  const fold=line=>{
    let out='',size=0
    for(const char of line){const n=new TextEncoder().encode(char).length;if(size+n>74){out+='\r\n ';size=1}out+=char;size+=n}
    return out
  }
  const events=items.flatMap(r=>['BEGIN:VEVENT','UID:'+r.ref+'@topbxb','SEQUENCE:'+r.version,'DTSTAMP:'+utc(Date.now()),
    ...(r.start?['DTSTART:'+utc(r.start),...(r.end?['DTEND:'+utc(r.end)]:[])]:['DTSTART;VALUE=DATE:'+r.first.replace(/-/g,'')]),
    'SUMMARY:'+clean((r.kind==='task'||r.kind==='brief'?calKinds[r.kind][1]+': ':'')+r.title),'LOCATION:'+clean(r.place||''),'END:VEVENT'])
  const lines=['BEGIN:VCALENDAR','VERSION:2.0','PRODID:-//TOPBXB//Calendar//EN',...events,'END:VCALENDAR','']
  const url=URL.createObjectURL(new Blob([lines.map(fold).join('\r\n')],{type:'text/calendar;charset=utf-8'}))
  const a=link('',url);a.download=name+'.ics';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
`
