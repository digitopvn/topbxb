// Today at a glance: dates, side data and the summary cards around the task list.
export const dayPlan = String.raw`
const dayFold=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d')
function dayOf(row){
  if(row.due_date)return row.due_date
  return row.due_at?bDay(row.due_at):''
}
function dueToday(row){
  if(!row.due_date)return dayOf(row)===bDay()
  return row.due_date===new Date().toLocaleDateString('sv-SE',{timeZone:row.timezone})
}
const dayShift=(key,n)=>new Date(Date.parse(key)+n*86400000).toISOString().slice(0,10)
const dayMonday=(key=bDay())=>dayShift(key,-((new Date(key).getUTCDay()+6)%7))
const dayClock=stamp=>bStamp(stamp).slice(11)
const dayName=key=>new Intl.DateTimeFormat(vi?'vi-VN':'en-GB',{weekday:'short',day:'numeric',month:'numeric',
  ...(key.slice(0,4)===bDay().slice(0,4)?{}:{year:'numeric'}),timeZone:'UTC'}).format(new Date(key)).replace('Thứ ','Th ')
const dayValid=key=>/^20\d\d-\d\d-\d\d$/.test(key||'')&&Number.isFinite(Date.parse(key))&&new Date(key).toISOString().slice(0,10)===key
// The deadline as people say it: a clock today, days late once missed, otherwise the date.
function dayWhen(task){
  const day=dayOf(task)
  if(!day)return t('Chưa có hạn','No deadline')
  if(task.overdue){
    const late=Math.round((Date.parse(bDay())-Date.parse(day))/86400000)
    return late>0?t('Trễ '+late+' ngày',late+(late===1?' day':' days')+' late'):t('Trễ từ ','Late since ')+dayClock(task.due_at)
  }
  if(dueToday(task))return task.due_at?dayClock(task.due_at):t('Hôm nay','Today')
  return dayName(day)+(task.due_at?' · '+dayClock(task.due_at):'')
}
const dayChildren=task=>tasks.filter(r=>r.parent_ref===task.ref&&r.status!=='cancelled')
// The project figure counts every task the person may see, never the filtered rows.
function dayProgress(ref){
  const rows=tasks.filter(r=>r.project_ref===ref),leaves=rows.filter(r=>r.leaf&&r.status!=='cancelled')
  const done=leaves.filter(r=>r.status==='done').length
  return {total:leaves.length,done,percent:leaves.length?Math.round(done*100/leaves.length):0,
    blocked:rows.filter(r=>r.status==='blocked').length,overdue:rows.filter(r=>r.overdue).length}
}
// One request per refresh and per source. A failed source is retried on the next draw.
let dayCache={stamp:-1}
function loadOnce(key,run){
  if(dayCache.stamp!==revision)dayCache={stamp:revision}
  const cache=dayCache
  return cache[key]??=run().catch(e=>{delete cache[key];throw e})
}
const dayLoad=(name,args)=>loadOnce(name,()=>call(name,args))
const dayCalendar=()=>dayLoad('calendar_list',{from:bDay(),days:1,limit:100})
const dayHandoffs=()=>dayLoad('tasks_handoff',{limit:20})
const dayFollowups=()=>dayLoad('account_followups',{limit:20})
const dayMay=queue=>dayQueueRoutes().some(([key])=>key===queue)
// What the open page shows beside its lists, requested together with them.
function pageExtras(){
  const p=params()
  if(page()==='customers'&&![...p.keys()].some(key=>['customer','archived'].includes(key)))return custExtras()
  if(page()!=='work'||p.has('queue')||p.has('view')||!enabled('projects')||!enabled('tasks'))return []
  return [enabled('calendar')&&dayCalendar(),dayMay('handoffs')&&dayHandoffs(),dayMay('clients')&&dayFollowups()].filter(Boolean)
}
function dayFailed(card,error,retry){
  card.append(group('day-failed',node('p',error.message),retry&&button(t('Thử lại','Retry'),retry)))
}
function dayGreeting(){
  const hour=Number(dayClock(Date.now()).slice(0,2))
  const text=hour<11?t('Chào buổi sáng','Good morning'):hour<13?t('Chào buổi trưa','Good afternoon'):
    hour<18?t('Chào buổi chiều','Good afternoon'):t('Chào buổi tối','Good evening')
  // The order of a Vietnamese name varies, so greet the whole display name instead of guessing.
  return text+', '+me.name+'.'
}
function daySentence(callbacks){
  const strong=(text,tone='')=>node('b',text,tone),parts=[]
  const count=(n,one,many)=>n+' '+(n===1?one:many)
  const today=tasks.filter(r=>r.open&&dueToday(r)).length,stuck=tasks.filter(r=>r.status==='blocked').length
  const late=tasks.filter(r=>r.overdue&&!dueToday(r)).length
  if(today)parts.push([strong(t(today+' việc đến hạn',count(today,'task due','tasks due')))])
  if(late)parts.push([strong(t(late+' việc quá hạn',count(late,'overdue task','overdue tasks')))])
  if(stuck)parts.push([strong(t(stuck+' việc bị kẹt',count(stuck,'blocked task','blocked tasks')),'red')])
  if(callbacks)parts.push([strong(t(callbacks+' khách hàng',count(callbacks,'customer','customers'))),t(' chờ gọi lại',' to call back')])
  if(!parts.length)return [t('Hôm nay không có việc đến hạn hay bị kẹt.','Nothing is due or blocked today.')]
  const joined=parts.flatMap((part,i)=>[i?i===parts.length-1?t(' và ',' and '):', ':'',...part])
  return [t('Hôm nay có ','Today: '),...joined,'.']
}
function dayHero(){
  const mine=tasks.filter(r=>r.assignee_ref===me.member_ref),open=mine.filter(r=>r.open)
  const task=open.find(dueToday)||open.find(r=>r.overdue)
  if(!task){
    const finished=mine.some(r=>r.status==='done'&&dueToday(r)),next=open.find(r=>dayOf(r))
    return uiNote('green',finished?t('Bạn đã xong việc hôm nay.','You are done for today.'):t('Hôm nay bạn không có việc đến hạn.','You have nothing due today.'),
      next&&t('Tiếp theo: ','Next: ')+next.title+' · '+dayWhen(next),next&&button(t('Mở việc','Open task'),()=>editTask(next)))
  }
  const project=projects.find(p=>p.ref===task.project_ref),children=dayChildren(task)
  const done=children.filter(r=>r.status==='done').length
  const time=node('span',null,'day-hero-time')
  const day=dayOf(task)
  time.append(icon('late'),node('span',task.overdue?dayWhen(task):task.due_at?t('Đến hạn '+dayClock(task.due_at)+' hôm nay','Due '+dayClock(task.due_at)+' today'):t('Đến hạn hôm nay','Due today')))
  time.title=dayName(day)
  const update=button('',()=>editTask(task),'day-hero-main')
  update.id='day-hero-update'
  update.append(icon(task.can_update?'edit':'next'),node('span',task.can_update?t('Cập nhật tiến độ','Update progress'):t('Xem công việc','View task')))
  const complete=task.can_update&&task.leaf&&button('',()=>dayMove(task,'done',complete),'day-hero-done')
  if(complete){
    complete.id='day-hero-done'
    complete.append(icon('check'),node('span',t('Hoàn tất','Complete')))
    complete.setAttribute('aria-label',t('Hoàn tất ','Complete ')+task.title)
  }
  const go=enabled('projects')&&link('','#projects?project='+encodeURIComponent(task.project_ref))
  if(go)go.append(node('span',t('Mở dự án','Open project')),icon('arrow'))
  const card=group('day-hero',
    group('day-hero-top',node('span',t('Việc tiếp theo','Next up')),time),
    node('h2',task.title),
    node('p',[task.project_name,project?.customer_name&&t('Khách hàng ','Customer ')+project.customer_name,
      children.length&&t(done+' / '+children.length+' việc con xong',done+' / '+children.length+' subtasks done')].filter(Boolean).join(' · ')),
    task.status==='blocked'&&group('day-hero-blocked',icon('block'),node('span',task.blocker||statuses.blocked)),
    task.progress!=null&&group('day-hero-progress',uiBar(task.progress,'',t('Tiến độ','Progress')),node('strong',task.progress+'%')),
    group('ui-actions',update,complete,go))
  return card
}
function dayAgenda(){
  const today=bDay(),list=node('ol',null,'day-agenda'),open=enabled('calendar')&&link(t('Mở lịch','Open calendar'),'#calendar')
  const card=uiCard(t('Lịch hôm nay','Today’s schedule'),{right:open},list)
  card.classList.add('day-schedule')
  let timer
  function draw(entries){
    clearInterval(timer)
    const plan=schedule?.schedule,weekday=new Date(today).getUTCDay()
    if(schedule?.active&&plan&&plan.timezone===vnZone&&schedule.destination?.effective!=='unavailable'&&(plan.weekends||weekday%6))
      entries.push({time:plan.brief_at,title:t('Bản tin việc riêng','Private work brief'),text:t('Nhắc việc · theo lịch của bạn','Reminder · on your schedule'),tone:'amber'})
    entries.sort((a,b)=>a.time.localeCompare(b.time))
    const rows=entries.map(entry=>{
      const row=node('li',null,'day-slot'+(entry.tone?' is-'+entry.tone:''))
      row.dataset.time=entry.until||entry.time
      const title=entry.open?button(entry.title,entry.open,'day-slot-open'):node('strong',entry.title)
      row.append(node('time',entry.time),node('i'),group('day-slot-copy',title,node('small',entry.text)))
      return row
    })
    if(!rows.length)rows.push(node('li',t('Chưa có lịch hẹn hoặc hạn chót theo giờ.','No appointments or timed deadlines.'),'day-slot-none'))
    list.replaceChildren(...rows)
    const loose=tasks.filter(r=>r.open&&r.due_date&&dueToday(r)).length
    card.querySelector('.day-loose')?.remove()
    if(loose)card.append(node('small',t(loose+' việc khác có hạn trong ngày, không đặt giờ.',loose+(loose===1?' more task is':' more tasks are')+' due today without a time.'),'day-loose'))
    if(!entries.length)return
    const now=node('li',null,'day-now-line'),label=node('span')
    now.setAttribute('aria-hidden','true');now.append(label)
    const tick=()=>{
      const clock=dayClock(Date.now())
      label.textContent=t('Bây giờ ','Now ')+clock
      for(const row of rows)row.classList.toggle('past',row.dataset.time<=clock)
      list.insertBefore(now,rows.find(row=>row.dataset.time>clock)||null)
    }
    tick()
    timer=setInterval(()=>list.isConnected?tick():clearInterval(timer),30000)
  }
  const deadline=r=>({time:dayClock(r.due_at),title:r.title,open:()=>editTask(r),tone:'green',
    text:[t('Hạn chót','Deadline'),r.project_name,r.assignee_ref!==me.member_ref&&r.assignee_name].filter(Boolean).join(' · ')})
  const timed=()=>tasks.filter(r=>r.open&&r.due_at&&dayOf(r)===today).map(deadline)
  if(!enabled('calendar')){draw(timed());return card}
  const load=()=>{
    list.replaceChildren(node('li',t('Đang tải lịch…','Loading schedule…'),'day-slot-none'))
    card.querySelector('.day-failed')?.remove()
    dayCalendar().then(data=>{
      const clock=dayClock(Date.now())
      draw([...timed(),...data.items.filter(r=>r.kind==='meeting').map(r=>{
        const start=r.day<today?'00:00':dayClock(r.starts_at),end=r.last>today?'24:00':dayClock(r.ends_at)
        const state=r.status==='done'?statuses.done:end<=clock?t('Đã qua','Ended'):start<=clock?t('Đang diễn ra','Happening now'):t('Lịch hẹn','Appointment')
        return {time:start,until:end,title:r.title,tone:end<=clock?'':'blue',text:[state,r.location||r.project_name].filter(Boolean).join(' · ')}
      })])
    }).catch(e=>{draw(timed());dayFailed(card,e,load)})
  }
  load()
  return card
}
// Blocked first, then late, then work handed over. Every card opens the task itself.
function dayAttention(){
  const own=r=>r.assignee_ref===me.member_ref?0:1
  const pick=match=>tasks.filter(match).sort((a,b)=>own(a)-own(b))
  const known=[...pick(r=>r.status==='blocked').map(task=>({task,kind:'blocked'})),
    ...pick(r=>r.overdue&&r.status!=='blocked').map(task=>({task,kind:'overdue'}))]
  const root=node('section',null,'day-attention'),cards=group('day-alerts'),count=node('small')
  root.setAttribute('aria-labelledby','day-attention-title')
  const title=node('h2',t('Cần bạn chú ý','Needs your attention'));title.id='day-attention-title'
  root.append(group('day-section-head',title,count),cards)
  function draw(extra=[]){
    const all=[...known,...extra]
    root.hidden=!all.length
    count.textContent=all.length>3?t('3 / '+all.length+' mục · sắp theo mức ảnh hưởng','3 of '+all.length+' · by impact'):
      t(all.length+' mục · sắp theo mức ảnh hưởng',all.length+(all.length===1?' item':' items')+' · by impact')
    cards.replaceChildren(...all.slice(0,3).map(({task,kind,text})=>{
      const chip={blocked:()=>uiChip(statuses.blocked,'red','block'),overdue:()=>uiChip(t('Quá hạn','Overdue'),'amber','late'),
        handoff:()=>uiChip(t('Bàn giao đến bạn','Handed to you'),'blue','arrow')}[kind]()
      const open=button(kind==='handoff'?t('Xem bàn giao','Review'):task.can_update?t('Mở việc','Open task'):t('Xem','View'),
        kind==='handoff'?()=>bParam({queue:'handoffs'}):()=>editTask(task),'soft')
      open.id='day-alert-'+task.ref
      open.setAttribute('aria-label',open.textContent+' · '+task.title)
      const detail=text||[task.assignee_name||t('Chưa giao','Unassigned'),kind==='blocked'&&task.blocker||task.project_name].join(' · ')
      return group('day-alert',group('day-alert-top',chip,node('small',dayWhen(task))),node('strong',task.title),
        group('day-alert-foot',node('span',detail),open))
    }))
  }
  draw()
  if(dayMay('handoffs'))dayHandoffs().then(data=>{
    const shown=new Set(known.map(k=>k.task.ref))
    draw(data.items.filter(r=>r.stage==='received'&&!shown.has(r.ref)).map(r=>({kind:'handoff',
      task:tasks.find(x=>x.ref===r.ref)||r,text:r.next_step})))
  }).catch(()=>{})
  return root
}
function dayProjects(){
  const rows=projects.map(p=>({p,...dayProgress(p.ref)})).filter(r=>r.total)
    .sort((a,b)=>(a.percent===100)-(b.percent===100)||b.blocked-a.blocked||b.overdue-a.overdue)
  if(!rows.length)return null
  return uiCard(t('Dự án của nhóm','Team projects'),{right:link(t('Xem tất cả','View all'),'#projects')},
    ...rows.slice(0,4).map(({p,percent,blocked,overdue,done,total})=>{
      const line=link('','#projects?project='+encodeURIComponent(p.ref));line.className='day-project'
      const state=blocked?t(blocked+' việc bị kẹt',blocked+' blocked'):overdue?t(overdue+' việc quá hạn',overdue+' overdue'):t(done+' / '+total+' việc xong',done+' / '+total+' done')
      line.append(group('spread',node('strong',p.name),node('b',percent+'%')),uiBar(percent,blocked||overdue?'amber':''),
        node('small',[p.customer_name,state].filter(Boolean).join(' · ')))
      return line
    }))
}
function dayCallbacks(onCount){
  if(!dayMay('clients'))return null
  const body=group('day-callers'),all=link(t('Xem tất cả','View all'),'#work?queue=clients')
  const card=uiCard(t('Khách hàng chờ gọi lại','Customers to call back'),{right:all},body)
  const load=()=>{
    body.replaceChildren(node('small',t('Đang tải…','Loading…')))
    dayFollowups().then(data=>{
      const due=data.items.filter(r=>r.signals.some(s=>s==='overdue'||s==='today'))
      onCount(due.length&&due.length+(data.next_cursor&&due.length===data.items.length?'+':''))
      body.replaceChildren(...due.slice(0,3).map(r=>{
        const phone=customers.find(c=>c.ref===r.ref)?.phone
        const late=Math.round((Date.parse(data.as_of)-Date.parse(r.due_date))/86400000)
        const open=link('','#crm?customer='+encodeURIComponent(r.ref))
        open.append(uiAvatar(r.title,34),uiTwo(r.title,[r.next_step,late>0?t('trễ '+late+' ngày',late+(late===1?' day':' days')+' late'):t('hẹn hôm nay','due today')].join(' · ')))
        const dial=phone&&link('','tel:'+phone.replace(/[^\d+]/g,''))
        if(dial){dial.className='day-dial';dial.append(icon('phone'));dial.setAttribute('aria-label',t('Gọi ','Call ')+r.title);dial.title=dial.getAttribute('aria-label')}
        return group('day-caller',open,dial)
      }))
      if(!due.length)body.append(node('p',t('Hôm nay không có khách hàng đến hẹn gọi lại.','No customer is due for a call today.')))
    }).catch(e=>{body.replaceChildren();dayFailed(body,e,load)})
  }
  load()
  return card
}
// Seven days with their open deadlines. A chosen day filters the list.
function dayWeek(rows,active,choose){
  const today=bDay(),times=new Map()
  for(const task of rows)if(task.open&&dayOf(task))times.set(dayOf(task),(times.get(dayOf(task))||0)+1)
  const root=group('day-week')
  root.setAttribute('role','group');root.setAttribute('aria-label',t('Chọn ngày','Choose a day'))
  let first=dayMonday(active||today)
  function draw(keep){
    const move=(n,symbol,label)=>{
      const arrow=button('',()=>{first=dayShift(first,n);draw(symbol)},'day-arrow')
      arrow.setAttribute('aria-label',label);arrow.append(icon(symbol))
      return arrow
    }
    const prev=move(-7,'prev',t('Tuần trước','Previous week')),next=move(7,'next',t('Tuần sau','Next week'))
    root.replaceChildren(prev,...Array.from({length:7},(_,i)=>{
      const date=dayShift(first,i),count=times.get(date)||0
      const day=button('',()=>choose(active===date?'':date),'day-date')
      day.id='day-'+date
      day.setAttribute('aria-label',dayName(date)+' · '+count+t(' việc cần xong',' due'))
      day.setAttribute('aria-pressed',String(active===date))
      if(date===today)day.setAttribute('aria-current','date')
      day.append(node('span',(vi?['T2','T3','T4','T5','T6','T7','CN']:['Mo','Tu','We','Th','Fr','Sa','Su'])[i]),node('b',Number(date.slice(-2))),node('i',null,count?'on':''))
      return day
    }),next)
    if(keep)(keep==='next'?next:prev).focus({preventScroll:true})
  }
  draw()
  return root
}
`
