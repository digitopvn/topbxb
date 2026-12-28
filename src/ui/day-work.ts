import { workQueue } from './work-queue.js'
export const dayWork =
  workQueue +
  String.raw`
// A lost connection keeps the Undo and its retry key. Any other refusal explains itself.
function undoFailed(control,e){
  control.disabled=false
  notice(e.message,'error',e.code?undefined:control)
}
function dayUndo(before,result){
  const back=before.status==='blocked'&&!before.blocker?'in_progress':before.status
  if(back==='cancelled'&&!before.can_manage)return null
  const key=crypto.randomUUID()
  // Reopening alone restarts at 0%. Restore the recorded status, progress and blocker instead.
  const control=button(t('Hoàn tác','Undo'),async()=>{
    control.disabled=true
    try{
      const restored=await call('tasks_update',{task_ref:before.ref,expected_version:result.version,status:back,
        progress:before.leaf&&['in_progress','blocked'].includes(back)?before.progress:undefined,
        blocker:back==='blocked'?before.blocker:undefined,idempotency_key:key})
      // A repeated request returns a short receipt, so the name and status come from what was asked for.
      notice(t('Đã khôi phục “','Restored “')+before.title+'” · '+statuses[back]+(before.leaf&&restored.progress!=null?' · '+restored.progress+'%':'')+'.','success')
      await refresh()
      dayFocus(before.ref)
    }catch(e){
      if(e.code==='VERSION_CONFLICT')await refresh()
      if(e.code!=='VERSION_CONFLICT')undoFailed(control,e)
      else notice(t('Không hoàn tác được vì việc vừa được cập nhật tiếp. Mở việc để kiểm tra.','Could not undo because the task changed again. Open it to check.'),'error')
      dayFocus(before.ref)
    }
  })
  return control
}
// Reloading the page or replacing the notice removes the control in use. Return to the same task, or to the page.
function dayFocus(ref){
  if([document.body,main].includes(document.activeElement))
    (byId('grip-'+ref)||byId('task-line-'+ref)||byId('search')||main).focus({preventScroll:true})
}
// Every status shortcut shares one path: version check, retry key, refresh, focus and undo.
async function dayMove(task,to,control){
  if(to==='blocked'){editTask(task,{status:'blocked'});return}
  const hash=location.hash,complete=to==='done',focused=document.activeElement===control
  if(control){control.disabled=true;control.ariaBusy='true'}
  try{
    const key=(task.moveKeys??={})[to]??=crypto.randomUUID()
    const result=await call(complete?'tasks_complete':'tasks_update',{task_ref:task.ref,expected_version:task.version,
      ...(complete?{}:{status:to}),idempotency_key:key})
    // Report the saved result first. The connection may drop before the list reloads.
    notice(complete?t('Đã hoàn tất “','Completed “')+task.title+'”':t('Đã chuyển “','Moved “')+task.title+t('” sang ','” to ')+statuses[to],'success',dayUndo(task,result))
    await refresh()
    if(location.hash===hash)dayFocus(task.ref)
  }catch(e){
    if(e.code==='VERSION_CONFLICT'){
      await refresh()
      notice(t('“'+task.title+'” vừa được người khác cập nhật nên chưa đổi. Đã tải bản mới nhất.','“'+task.title+'” was just updated by someone else, so nothing changed. The latest version is loaded.'),'error')
      if(location.hash===hash)dayFocus(task.ref)
    }else notice(e.message,'error')
  }finally{
    if(control){control.disabled=false;control.removeAttribute('aria-busy')}
    if(focused&&control?.isConnected&&document.activeElement===document.body)control.focus({preventScroll:true})
  }
}
function dayCheck(task){
  if(!(task.can_update&&task.leaf&&task.open)){
    const mark=node('span',null,'day-check'+(task.status==='done'?' on':' off'))
    if(task.status==='done')mark.append(icon('check'))
    mark.setAttribute('aria-hidden','true')
    return mark
  }
  const control=button('',()=>dayMove(task,'done',control),'day-check')
  control.id='task-complete-'+task.ref
  control.title=t('Hoàn tất ','Complete ')+task.title
  control.setAttribute('aria-label',control.title)
  control.append(node('i'))
  return control
}
function dayRow(task){
  const project=[task.project_name,!task.leaf&&dayChildren(task).filter(r=>r.status==='done').length+' / '+dayChildren(task).length+t(' việc con',' subtasks')].filter(Boolean).join(' · ')
  const line=button('',()=>editTask(task),'day-line')
  line.id='task-line-'+task.ref
  line.append(uiTwo(task.title,project),uiStatus(task.status,task.overdue),uiPerson(task.assignee_name),
    group('day-when'+(task.overdue?' late':''),...dayWhen(task).split(' · ').map(part=>node('span',part))))
  if(task.status==='blocked'&&task.blocker)line.firstChild.append(node('small',task.blocker,'red'))
  uiNamed(line)
  return group('day-item is-'+task.status,dayCheck(task),line)
}
const dayOpenGroups=new Set(),dayTouch=matchMedia('(pointer:coarse)')
function dayList(rows){
  const sunday=dayShift(dayMonday(),6)
  const groups=[
    ['late',t('Quá hạn','Overdue'),r=>r.overdue],
    ['today',t('Hôm nay','Today'),r=>r.open&&dueToday(r)],
    ['week',t('Tuần này','This week'),r=>r.open&&dayOf(r)&&dayOf(r)<=sunday],
    ['later',t('Sau tuần này','Later'),r=>r.open&&dayOf(r)],
    ['none',t('Chưa có hạn','No deadline'),r=>r.open],
    ['done',statuses.done,r=>r.status==='done'],
    ['cancelled',statuses.cancelled,()=>true]
  ].map(([key,label,match])=>({key,label,match,rows:[]}))
  for(const row of rows)groups.find(g=>g.match(row)).rows.push(row)
  const root=group('day-list')
  for(const {key,label,rows} of groups)if(rows.length){
    const limit=dayOpenGroups.has(key)?rows.length:['done','cancelled'].includes(key)?3:12
    const head=node('h3',label+' · '+rows.length)
    const section=node('section');section.setAttribute('aria-label',label);section.append(head,...rows.slice(0,limit).map(dayRow))
    if(rows.length>limit){
      const more=button(t('Xem thêm '+(rows.length-limit)+' việc','Show '+(rows.length-limit)+' more'),()=>{
        dayOpenGroups.add(key)
        const added=rows.slice(limit).map(dayRow)
        more.replaceWith(...added);added[0].querySelector('.day-line').focus()
      },'day-more')
      section.append(more)
    }
    root.append(section)
  }
  return root
}
function dayCard(task){
  const children=dayChildren(task),done=children.filter(r=>r.status==='done').length
  const title=button(task.title,()=>editTask(task),'day-card-title')
  title.id='task-line-'+task.ref
  title.setAttribute('aria-label',[task.title,task.project_name,statuses[task.status],task.assignee_name,dayWhen(task)].filter(Boolean).join(' · '))
  const moves=Object.entries(statuses).filter(([to])=>dayCanMove(task,to))
  const menu=moves.length&&uiMenu(t('Đổi trạng thái: ','Change status: ')+task.title,moves.map(([to,label])=>[t('Chuyển sang ','Move to ')+label,()=>dayMove(task,to)]))
  const when=node('span',null,'day-when'+(task.overdue?' late':''))
  when.append(icon('late'),node('span',dayWhen(task)))
  const card=group('day-card',group('day-card-top',node('small',task.project_name),menu),title,
    task.status==='blocked'&&task.blocker&&group('day-card-stuck',icon('block'),node('span',task.blocker)),
    task.progress!=null&&task.progress>0&&task.open&&group('day-card-bar',uiBar(task.progress,task.status==='blocked'?'amber':'',t('Tiến độ','Progress')),
      node('b',(children.length?done+' / '+children.length+' · ':'')+task.progress+'%')),
    group('spread',uiPerson(task.assignee_name),children.length&&!task.progress&&node('small',done+' / '+children.length+t(' việc con',' subtasks')),when))
  if(!task.open)card.classList.add('closed')
  card.onclick=e=>{if(!e.target.closest('button,summary,details'))editTask(task)}
  return card
}
// The server checks this again. Finishing is a shortcut for leaf work only, like the check box.
function dayCanMove(task,to){
  return !!task.can_update&&to!==task.status&&to!=='cancelled'&&(to!=='done'||task.leaf)
}
function dayBoard(rows,redraw,project){
  const mayAdd=project?project.mayAdd:!!createAction('work')&&projects.length>0&&!me.can_start_first_project
  const columns=Object.entries(statuses).map(([key,label])=>{
    const items=rows.filter(r=>r.status===key),limit=['done','cancelled'].includes(key)&&!dayOpenGroups.has('board-'+key)?2:items.length
    const add=mayAdd&&['todo','in_progress'].includes(key)&&button('+ '+t('Thêm việc','Add task'),()=>newTask({status:key,project_ref:project?.projectRef??params().get('project')}),'day-add')
    const more=items.length>limit&&button(t('Xem thêm '+(items.length-limit)+' việc','Show '+(items.length-limit)+' more'),()=>{
      dayOpenGroups.add('board-'+key);redraw()
      byId('task-line-'+items[limit].ref)?.focus()
    },'day-more')
    if(add)add.setAttribute('aria-label',t('Thêm việc · ','Add task · ')+label)
    return {key,title:label,head:[uiStatus(key),node('small',items.length)],items:items.slice(0,limit),accepts:key!=='cancelled',foot:add||more||undefined,total:items.length}
  }).filter(c=>c.key!=='cancelled'||c.total)
  return uiBoard(columns,{id:r=>r.ref,name:r=>r.title,card:dayCard,canMove:dayCanMove,move:(task,to)=>dayMove(task,to),label:t('Công việc theo trạng thái','Tasks by status')})
}
function dayTabs(routes,active){
  if(routes.length<2)return null
  return uiTabs(routes.map(([key,label])=>[key,label]),active,key=>bParam({queue:key==='tasks'?null:key}),t('Danh sách hôm nay','Today view'))
}
function dayEmpty(){
  const action=createAction('work'),step=projects.length?2:teams.length?1:0
  if(!action)return uiEmpty('work',t('Chưa có công việc','No tasks yet'),t('Việc được giao cho bạn sẽ hiện ở đây.','Your assignments will appear here.'),helpLink())
  const [title,text]=[
    [t('Lập nhóm cùng làm việc','Create a team to get started'),t('Mỗi dự án thuộc về một nhóm. Tạo nhóm rồi thêm người cùng làm.','Every project belongs to a team. Create one, then add the people you work with.')],
    [t('Tạo dự án cho nhóm','Give your team a project'),t('Chọn mẫu Sự kiện hoặc Mạng xã hội để có sẵn việc, rồi giao cho từng người.','Start from the Event or Social media template to get ready-made tasks, then assign them.')],
    [t('Giao việc đầu tiên','Assign the first task'),t('Đặt tên việc, người phụ trách và hạn chót. Việc sẽ hiện ở đây cho cả nhóm.','Give it a name, an owner and a deadline. It appears here for the whole team.')]
  ][step]
  const ask=document.querySelector('meta[name="dewee-chat"]')&&button('',()=>deweeOpen())
  if(ask)ask.append(icon('spark'),node('span',t('Nhờ Dewee tạo','Ask Dewee')))
  if(me.can_start_first_project)return uiEmpty('projects',t('Bắt đầu với việc đầu tiên','Start with your first task'),firstProjectHint(),action,ask,helpLink())
  const card=uiEmpty(['team','projects','work'][step],title,text,action,ask,helpLink())
  card.querySelector('.ui-actions').before(uiSteps([t('Nhóm','Team'),t('Dự án','Project'),t('Công việc','Task')],step))
  return card
}
function dayPaused(){
  const both=!enabled('projects')&&!enabled('tasks'),projectsOff=!enabled('projects')
  const card=uiEmpty('block',both?t('Dự án và Công việc đang tạm dừng','Projects and Tasks are paused'):projectsOff?t('Dự án đang tạm dừng','Projects are paused'):t('Công việc đang tạm dừng','Tasks are paused'),
    dirAdmin()?t('Bật lại trong cài đặt để tiếp tục. Không dữ liệu nào bị xóa.','Turn it back on in Settings to continue. Nothing was deleted.'):
      t('Quản trị viên đã tạm dừng tính năng này. Công việc sẽ hiện lại khi được bật; không dữ liệu nào bị xóa.','An admin paused this feature. Your work returns when it is turned on. Nothing was deleted.'),
    dirAdmin()&&button(t('Mở cài đặt','Open settings'),()=>{location.hash='#settings?state=paused'},'primary'))
  card.classList.add('quiet')
  return card
}
function workView(top){
  const routes=dayQueueRoutes(),queue=routes.find(([key,,tool])=>tool&&key===params().get('queue'))
  if(queue)return dayQueue(top,queue,routes)
  const p=params(),mode=['board','timeline'].includes(p.get('view'))?p.get('view'):'list'
  const root=group('day-work'),tabs=dayTabs(routes,routes.some(([key])=>key==='tasks')?'tasks':'')
  const date=node('span',byId('bar-date').textContent,'day-date-line')
  top.firstChild.prepend(date)
  if(!enabled('projects')||!enabled('tasks')||!tasks.length){
    uiHead(top,{title:dayGreeting()})
    const start=startCard()
    if(tabs)main.append(tabs)
    if(start)main.append(start)
    // The first steps already offer the next action, so the empty page does not repeat it.
    if(!enabled('projects')||!enabled('tasks'))main.append(dayPaused())
    else if(!start||!createAction('work'))main.append(dayEmpty())
    return
  }
  barAction(createAction('work'))
  const monday=dayMonday(),sunday=dayShift(monday,6)
  const filters={
    today:{label:t('Đến hạn hôm nay','Due today'),match:r=>r.open&&dueToday(r),icon:'calendar'},
    blocked:{label:statuses.blocked,match:r=>r.status==='blocked',icon:'block',tone:'red'},
    overdue:{label:t('Quá hạn','Overdue'),match:r=>r.overdue,icon:'late',tone:'amber'},
    week:{label:t('Hạn trong tuần','Due this week'),match:r=>r.status!=='cancelled'&&dayOf(r)>=monday&&dayOf(r)<=sunday,icon:'calendar'}
  }
  const focus=p.get('focus'),selected=Object.hasOwn(filters,focus)&&(report||focus==='week')?focus:''
  const day=dayValid(p.get('day'))?p.get('day'):''
  const choose=key=>bParam({focus:key,day:null})
  const switcher=uiSeg([['list',t('Danh sách','List'),'list'],['board',t('Bảng','Board'),'board'],['timeline',t('Tiến độ','Timeline'),'timeline']],
    mode,key=>bParam({view:key==='list'?null:key,from:null}),t('Cách xem công việc','Task layout'),'task-view')

  const search=node('input')
  search.id='search';search.type='search';search.value=p.get('q')||''
  search.placeholder=t('Tìm công việc','Search tasks');search.setAttribute('aria-label',search.placeholder)
  const filter=select([['',t('Tất cả dự án','All projects')],...choices(projects)],p.get('project'))
  filter.id='task-project';filter.setAttribute('aria-label',t('Dự án','Project'))
  const toggle=(id,text,symbol,on,run)=>{
    const chip=button('',run,'day-chip');chip.id=id
    chip.append(icon(on?'check':symbol),node('span',text));chip.setAttribute('aria-pressed',String(on))
    return chip
  }
  const mine=toggle('task-mine',t('Việc của tôi','My tasks'),'person',p.has('me'),()=>bParam('me',p.has('me')?null:'1'))
  const week=toggle('task-week',filters.week.label,'calendar',selected==='week'&&!day,()=>choose(selected==='week'&&!day?null:'week'))
  const clear=(day||selected&&selected!=='week')&&button('',()=>choose(null),'day-chip clear '+(day?'':filters[selected].tone||''))
  if(clear){
    const label=day?dayName(day):filters[selected].label
    clear.id='task-clear';clear.append(icon(day?'calendar':filters[selected].icon),node('span',label),icon('close'))
    clear.setAttribute('aria-label',t('Bỏ bộ lọc ','Remove filter ')+label)
  }
  // The control covers its own short label, so the text keeps the size of the other chips and iOS never zooms in.
  const pick=group('day-pick',icon('filter'),node('span',filter.selectedOptions[0].textContent),icon('down'),filter)
  const tools=group('day-filters',group('day-search',icon('search'),search),group('day-chips',mine,projects.length&&pick,week,clear))
  const strip=group('day-strip'),result=group('day-results')
  const count=node('small',null,'day-count');count.setAttribute('role','status')
  let metrics
  if(mode==='list'){
    uiHead(top,{title:dayGreeting(),text:daySentence()})
    const side=group('day-side',enabled('projects')&&dayProjects(),dayCallbacks(n=>{if(top.isConnected)uiHead(top,{text:daySentence(n)})}))
    const start=startCard()
    if(start)root.append(top,start,group('day-glance',group('day-lead',dayHero()),dayAgenda()),dayAttention())
    else root.append(group('day-glance',group('day-lead',top,dayHero()),dayAgenda()),dayAttention())
    if(tabs)root.append(tabs)
    const card=uiCard(labels.tasks,{flush:true,right:switcher},tools,strip,result)
    card.firstChild.firstChild.after(count)
    root.append(group('day-layout',card,side.childElementCount&&side))
  }else{
    if(mode==='board'){
      const open=tasks.filter(r=>r.open),where=new Set(open.map(r=>r.project_ref)).size
      uiHead(top,{title:t('Công việc hôm nay','Today’s work'),actions:[switcher],
        text:t(open.length+' việc đang mở trong '+where+' dự án',open.length+' open tasks in '+where+(where===1?' project':' projects'))+
          (!canEdit?'':dayTouch.matches?t(' · chạm ⋯ trên thẻ để đổi trạng thái',' · tap ⋯ on a card to change its status'):t(' · kéo thẻ để đổi trạng thái, hoặc dùng phím cách rồi mũi tên',' · drag a card to change its status, or press Space and use the arrows'))})
    }else uiHead(top,{...timelineHead(),actions:[timelineSteps(),switcher]})
    if(tabs)root.append(tabs)
    if(mode==='board'&&report)root.append(metrics=group('day-metrics'))
    root.append(tools,strip,count,result)
    count.className='sr-only'
  }
  main.append(root)
  function redraw(){
    const current=params(),q=dayFold(search.value.trim())
    const rows=tasks.filter(row=>(!current.has('me')||row.assignee_ref===me.member_ref)
      &&(!filter.value||row.project_ref===filter.value)
      &&[row.title,row.assignee_name,row.project_name].some(s=>dayFold(s).includes(q)))
    const visible=day?rows.filter(r=>r.open&&dayOf(r)===day):selected?rows.filter(filters[selected].match):rows
    pick.classList.toggle('on',!!filter.value);pick.children[1].textContent=filter.selectedOptions[0].textContent
    if(metrics)metrics.replaceChildren(dayMetrics(rows,filters,day?'':selected,choose))
    const open=visible.filter(r=>r.open).length
    count.textContent=visible.length===open?t(open+' việc đang mở',open+' open'):t(open+' việc đang mở · '+visible.length+' tất cả',open+' open · '+visible.length+' in all')
    strip.replaceChildren(...mode!=='timeline'&&(day||selected==='week')?[dayWeek(rows,day,date=>bParam({day:date,focus:date?null:'week'}))]:[])
    if(!visible.length)result.replaceChildren(group('day-none',node('strong',day?t('Không có việc đến hạn ngày này','Nothing due on this day'):t('Không có việc phù hợp','No matching tasks')),
      button(t('Xóa bộ lọc','Clear filters'),()=>bParam({q:null,project:null,focus:null,me:null,day:null}))))
    else result.replaceChildren(mode==='timeline'?taskTimeline(visible):mode==='board'?dayBoard(visible,redraw):dayList(visible))
  }
  search.oninput=()=>{setFilter('q',search.value);redraw()}
  filter.onchange=()=>{setFilter('project',filter.value);redraw()}
  redraw()
}
function dayMetrics(rows,filters,active,choose){
  const metric=(key,hint,tone)=>{
    const {label,match}=filters[key],n=rows.filter(match).length
    return uiMetric(label,n,active===key?t('Đang lọc theo mục này','Filtering by this'):hint(rows.filter(match)),
      {tone:n?tone:'',id:'task-focus-'+key,pressed:active===key,onclick:()=>choose(active===key?null:key)})
  }
  const own=list=>{const n=list.filter(r=>r.assignee_ref===me.member_ref).length;return list.length?t(n+' việc của bạn',n+' yours'):t('Không có việc nào','None')}
  const first=list=>list[0]?.title||t('Không có việc nào','None')
  const week=rows.filter(r=>r.leaf&&filters.week.match(r)),done=week.filter(r=>r.status==='done').length
  return uiMetrics(metric('today',own,''),metric('blocked',first,'red'),metric('overdue',first,'amber'),
    uiMetric(t('Việc hạn tuần này','Due this week'),done+' / '+week.length,active==='week'?t('Đang lọc theo mục này','Filtering by this'):
      week.length?Math.round(done*100/week.length)+t('% đã xong','% done'):t('Chưa có hạn trong tuần','Nothing due this week'),
      {id:'task-focus-week',pressed:active==='week',onclick:()=>choose(active==='week'?null:'week')}))
}
`
