export const timeline = String.raw`
function timelineStart(){
 const from=params().get('from')
 return dayValid(from)?from:dayMonday()
}
function timelineHead(){
 const first=timelineStart(),last=dayShift(first,13)
 return {title:t('Tiến độ 2 tuần','Two-week timeline'),
  text:dateText(first)+' – '+dateText(last)+t(' · việc chỉ có một ngày là mốc ◆, có đủ hai đầu là thanh',' · a single date is a milestone ◆, a start and an end make a bar')}
}
function timelineSteps(){
 const first=timelineStart()
 const step=(id,label,symbol,day)=>{
  const control=button(symbol?'':label,()=>bParam('from',day))
  control.id='timeline-'+id
  if(symbol){control.append(icon(symbol));control.setAttribute('aria-label',label);control.title=label;control.classList.add('plan-step')}
  return control
 }
 return group('plan-steps',step('prev',t('Lùi 2 tuần','Previous two weeks'),'prev',dayShift(first,-14)),
  step('today',t('Hôm nay','Today'),null,null),step('next',t('Tới 2 tuần','Next two weeks'),'next',dayShift(first,14)))
}
function timelineRows(visible,project){
 const loose=[]
 const dates=visible.map(r=>{
  // start_on is a calendar date in the task's own time zone.
  const end=r.due_at?new Date(r.due_at).toLocaleDateString('sv-SE',{timeZone:r.timezone}):r.due_date
  // The project also shows finished, undated work until the reader hides it.
  if(!end&&!r.start_on&&(project||r.open))loose.push(r)
  return {r,end:end||r.start_on,start:r.start_on||end,range:!!(end&&r.start_on)}
 }).filter(x=>x.start).sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end))
 return {dates,loose}
}
function taskTimeline(visible,{project=false}={}){
 const today=bDay(),{dates,loose}=timelineRows(visible,project)
 const out=group('plan-wrap'),first=timelineStart()
 const days=Array.from({length:14},(_,i)=>dayShift(first,i)),last=days[13]
 const legend=group('plan-legend',...[['in_progress',statuses.in_progress],['todo',statuses.todo],['blocked',statuses.blocked],['done',statuses.done]]
  .map(([key,label])=>group('plan-key',node('i',null,'plan-bar '+key),node('span',label))),
  group('plan-key',node('i',null,'plan-mark'),node('span',t('Mốc','Milestone'))),group('plan-key',node('i',null,'plan-key-now'),node('span',t('Hôm nay','Today'))))
 out.append(legend)
 const weekend=d=>new Date(d).getUTCDay()%6===0
 // Anchor every date so a spanning bar never shifts today's column in its row.
 const axis=()=>{
  const track=group('plan-axis',...days.map((d,i)=>{
   const cell=node('span',null,(d===today?'now ':'')+(weekend(d)?'off':''))
   cell.style.gridColumn=String(i+1)
   return cell
  }))
  track.setAttribute('aria-hidden','true')
  return track
 }
 const head=group('plan-axis',...days.map((d,i)=>{
  const cell=group((d===today?'now ':'')+(weekend(d)?'off':''),node('small',(vi?['CN','T2','T3','T4','T5','T6','T7']:['Su','Mo','Tu','We','Th','Fr','Sa'])[new Date(d).getUTCDay()]),node('b',Number(d.slice(-2))))
  cell.style.gridColumn=String(i+1);cell.title=dayName(d)
  return cell
 }))
 const table=group('plan-table',group('plan-line plan-head',node('small',t('Việc · phụ trách','Task · owner')),head))
 const matches=dates.filter(x=>x.start<=last&&x.end>=first),byProject=new Map()
 for(const row of matches){
  if(!byProject.has(row.r.project_ref))byProject.set(row.r.project_ref,[])
  byProject.get(row.r.project_ref).push(row)
 }
 for(const [ref,rows] of byProject){
  const facts=dayProgress(ref),project=projects.find(p=>p.ref===ref)
  const name=node('h2',null,'plan-project')
  name.append(icon('projects'),node('span',rows[0].r.project_name))
  table.append(group('plan-line plan-group',name,
   group('plan-group-info',node('small',[project?.customer_name,facts.blocked&&t(facts.blocked+' việc bị kẹt',facts.blocked+' blocked')].filter(Boolean).join(' · ')),
    node('b',facts.percent+'%'),axis())))
  for(const {r,start,end,range} of rows){
   const track=axis(),from=Math.max(0,days.indexOf(start)),to=end>=last?14:days.indexOf(end)+1
   const state=r.status==='in_progress'?(r.progress||0)+'%':r.status==='blocked'&&r.blocker?statuses.blocked+' · '+r.blocker:statuses[r.status]
   if(range){
    const bar=node('span',state,'plan-bar '+r.status+(start<first?' before':'')+(end>last?' after':''))
    bar.style.gridColumn=(from+1)+' / '+(to+1);track.append(bar)
   }else{
    const mark=node('span',null,'plan-point '+r.status+(from>10?' flip':''))
    mark.style.gridColumn=String(from+1)
    mark.append(node('i',null,'plan-mark'),node('b',r.due_at?dayClock(r.due_at):r.due_date?dayName(end):t('Bắt đầu ','Starts ')+dayName(start)))
    track.append(mark)
   }
   const label=start===end?dayName(start):dayName(start)+' – '+dayName(end)
   const line=button('',()=>editTask(r),'plan-line')
   line.id='task-line-'+r.ref
   line.append(group('plan-name',uiAvatar(r.assignee_name,24),node('span',r.title)),track)
   // The bar sits on a hidden axis, so its text joins the name here.
   uiNamed(line,r.assignee_name,label,r.status==='in_progress'?statuses[r.status]+' · '+state:state)
   line.title=r.title+' · '+label;table.append(line)
  }
 }
 if(!matches.length){
  const next=dates.find(x=>x.end>=today)||dates.at(-1)
  table.append(group('plan-none',node('p',t('Không có việc trong khoảng này.','No work in this period.')),
   next&&button(t('Về mốc có việc','Show scheduled work'),()=>bParam('from',dayMonday(next.start<today&&next.end>=today?today:next.start)))))
 }
 table.tabIndex=0
 table.setAttribute('role','region');table.setAttribute('aria-label',t('Tiến độ trong hai tuần','Two-week timeline'))
 out.append(table)
 const movable=loose.some(r=>r.can_manage&&r.open)
 if(loose.length)out.append(group('plan-tray',group('plan-tray-title',icon('late'),node('strong',t('Chưa lên lịch · ','Unscheduled · ')+loose.length)),
  ...loose.map(r=>{
   const chip=button('',()=>editTask(r),'plan-loose')
   chip.id='task-line-'+r.ref;chip.append(uiAvatar(r.assignee_name,22),node('span',r.title))
   if(project)chip.append(uiStatus(r.status))
   uiNamed(chip,r.assignee_name)
   if(r.can_manage&&r.open){
    chip.draggable=true
    chip.ondragstart=e=>{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',r.title);held=r}
    chip.ondragend=()=>{held=null;mark(-1)}
   }
   return chip
  }),movable&&node('small',dayTouch.matches?t('Mở việc để đặt hạn','Open a task to set its deadline'):t('Kéo vào lịch hoặc mở việc để đặt hạn','Drag onto a day or open a task to set its deadline'))))
 // Dropping sets a whole-day deadline. Opening the task offers the same change by keyboard.
 let held=null
 const column=e=>[...head.children].findIndex(cell=>{const box=cell.getBoundingClientRect();return e.clientX>=box.left&&e.clientX<box.right})
 const mark=i=>[...head.children].forEach((cell,at)=>cell.classList.toggle('over',at===i))
 table.ondragover=e=>{if(!held)return;const i=column(e);mark(i);if(i>=0)e.preventDefault()}
 table.ondragleave=e=>{if(!table.contains(e.relatedTarget))mark(-1)}
 table.ondrop=e=>{
  const i=column(e),r=held
  if(!r||i<0)return
  e.preventDefault();held=null;mark(-1);timelineSchedule(r,days[i])
 }
 return out
}
async function timelineSchedule(task,day){
 try{
  const result=await call('tasks_update',{task_ref:task.ref,expected_version:task.version,due_date:day,idempotency_key:crypto.randomUUID()})
  const key=crypto.randomUUID()
  const undo=button(t('Hoàn tác','Undo'),async()=>{
   undo.disabled=true
   try{await call('tasks_update',{task_ref:task.ref,expected_version:result.version,due_date:null,idempotency_key:key});notice(t('Đã bỏ hạn chót.','Deadline removed.'),'success');await refresh()}
   catch(e){if(e.code==='VERSION_CONFLICT')await refresh();undoFailed(undo,e)}
   dayFocus(task.ref)
  })
  notice(t('Đã đặt hạn ','Due ')+dayName(day)+' · '+task.title,'success',undo)
  await refresh()
 }catch(e){
  if(e.code==='VERSION_CONFLICT')await refresh()
  notice(e.message,'error')
 }
}
`
export const timelineStyles = String.raw`
.plan-steps{display:flex;gap:8px}
.plan-step{display:grid;place-items:center;width:var(--hit);padding:0}
.plan-wrap{display:grid;gap:18px;min-width:0;grid-template-columns:minmax(0,1fr)}
.plan-legend{display:flex;flex-wrap:wrap;gap:8px 18px;justify-content:flex-end;font-size:.7813rem;color:var(--muted)}
.plan-key{display:flex;align-items:center;gap:7px}
.plan-key .plan-bar{width:20px;height:12px;min-width:0;padding:0;margin:0;border-radius:4px}
.plan-key-now{width:2px;height:14px;background:var(--danger)}
.plan-mark{width:13px;height:13px;border-radius:3px;background:var(--accent);transform:rotate(45deg);flex:none}
.plan-table{--name:260px;isolation:isolate;border:1px solid var(--line);border-radius:var(--radius);background:var(--paper);box-shadow:var(--shadow);overflow:auto;overscroll-behavior-x:contain}
.plan-line{display:grid;grid-template-columns:var(--name) minmax(0,1fr);min-width:1000px;width:100%;min-height:50px;align-items:stretch;border:0;border-top:1px solid var(--line);border-radius:0;padding:0;text-align:left;background:var(--paper)}
.plan-line:first-child{border-top:0}
.plan-line:focus-visible{outline-offset:-3px;box-shadow:none}
.plan-head{min-height:58px}
.plan-head>small{display:flex;align-items:center;padding:0 18px;font-weight:700;letter-spacing:.05em;text-transform:uppercase;font-size:.7188rem}
.plan-group{background:var(--wash);min-height:44px}
.plan-project{display:flex;align-items:center;gap:12px;margin:0;padding:8px 18px;font-size:.875rem;font-weight:700;line-height:1.35;overflow-wrap:anywhere;min-width:0}
.plan-project .ui-icon{width:16px;height:16px}
.plan-group-info{position:relative;background:inherit;display:flex;align-items:center;justify-content:space-between;gap:12px;padding:0 18px 0 12px}
.plan-group-info>:is(small,b){position:relative;z-index:1;padding:2px 5px;margin-left:-5px;border-radius:5px;background:inherit;font-size:.7813rem}
.plan-group-info>.plan-axis{position:absolute;inset:0}.plan-group-info .plan-axis>span{border:0;background:none}
.plan-name{display:flex;align-items:center;gap:10px;min-width:0;padding:8px 12px 8px 34px;font-size:.8438rem;font-weight:600}
.plan-name>span:last-child{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere;line-height:1.35}
:is(.plan-head>small,.plan-project,.plan-name){position:sticky;left:0;z-index:3;background:inherit}
@media(hover:hover){button.plan-line:hover{background:color-mix(in srgb,var(--wash) 55%,var(--paper))}}
.plan-axis{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));min-width:0}
.plan-axis>span:not(.plan-bar,.plan-point){grid-row:1;position:relative;border-left:1px solid var(--line)}
.plan-axis>.off{background:color-mix(in srgb,var(--wash) 80%,transparent)}
.plan-axis>span.now:before{content:'';position:absolute;inset:-1px auto 0 calc(50% - 1px);width:2px;background:var(--danger)}
.plan-head .plan-axis>div{display:grid;place-content:center;justify-items:center;margin:6px 0;line-height:1.4;border-radius:9px}
.plan-head .plan-axis small{font-size:.7188rem;font-weight:600}.plan-head .plan-axis b{font-size:.8438rem;font-weight:700}
.plan-head .now{background:var(--soft);color:var(--accent)}.plan-head .now small{color:inherit}
.plan-head .over{box-shadow:inset 0 0 0 2px var(--accent)}
.plan-bar{grid-row:1;align-self:center;z-index:1;min-width:0;height:30px;margin-inline:3px;padding:0 10px;border:1px solid var(--accent);border-radius:9px;background:var(--soft);color:var(--accent);
  font-size:.7813rem;font-weight:700;line-height:28px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.plan-bar.todo{border:1px dashed var(--muted);background:var(--paper);color:var(--muted)}
.plan-bar.blocked{border-color:var(--danger);background:var(--dangersoft);color:var(--danger)}
.plan-bar.done{border-color:var(--border);background:var(--wash);color:var(--muted)}.plan-bar.cancelled{border-color:var(--line);background:var(--paper);color:var(--muted);text-decoration:line-through}
.plan-bar.before{margin-left:0;border-left:0;border-radius:0 9px 9px 0}.plan-bar.after{margin-right:0;border-right:0;border-radius:9px 0 0 9px}
.plan-point{grid-row:1;position:relative;z-index:1;display:grid;place-items:center}
.plan-point .plan-mark{background:var(--muted)}.plan-point:is(.in_progress,.done) .plan-mark{background:var(--accent)}.plan-point.blocked .plan-mark{background:var(--danger)}
.plan-point b{position:absolute;z-index:1;left:calc(50% + 11px);padding:1px 5px;border-radius:6px;background:var(--paper);white-space:nowrap;font-size:.7813rem;font-weight:700}
.plan-point.flip b{left:auto;right:calc(50% + 11px)}
.plan-none{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px;padding:32px 18px;border-top:1px solid var(--line);position:sticky;left:0;max-width:100%}
.plan-tray{display:flex;flex-wrap:wrap;align-items:center;gap:10px 14px;padding:14px 18px;border:1px dashed var(--border);border-radius:var(--radius);background:var(--paper)}
.plan-tray-title{display:flex;align-items:center;gap:9px;font-size:.875rem}.plan-tray-title .ui-icon{width:17px;height:17px}
.plan-tray>small{margin-left:auto}
.plan-loose{display:flex;align-items:center;gap:8px;max-width:100%;overflow-wrap:anywhere;border-color:transparent;background:var(--wash);font-size:.8125rem;font-weight:550;text-align:left}
.plan-loose[draggable=true]{cursor:grab}
@media(max-width:880px){.plan-legend{justify-content:flex-start}}
@media(max-width:680px){
 .plan-table{--name:148px;border-radius:var(--radius-md)}
 .plan-line{min-width:790px}
 .plan-name{padding:8px 10px;font-size:.7813rem;box-shadow:1px 0 var(--line)}.plan-name .ui-avatar{display:none}
 .plan-head>small{padding:0 10px}.plan-project{padding:8px 10px;font-size:.7813rem}.plan-project .ui-icon{display:none}
 .plan-tray>small{margin-left:0;width:100%}
}
@media(forced-colors:active){
 .plan-mark.plan-mark.plan-mark,.plan-key-now,.plan-axis>span.now:before{forced-color-adjust:none;background:CanvasText}
 .plan-point.blocked .plan-mark{background:Canvas;border:3px solid CanvasText}
 .plan-key-now,.plan-axis>span.now:before{background:Highlight}
 .plan-head :is(.now,.over){outline:2px solid Highlight;outline-offset:-2px}
}
`
