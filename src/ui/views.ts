export const views = String.raw`
function createAction(view) {
  if(!manager)return
  const actions={
    work:[t('Tạo công việc','New task'),newTask],
    projects:[t('Tạo dự án','New project'),newProject],
    customers:[t('Thêm khách hàng','New customer'),newCustomer],
    team:[t('Tạo nhóm','New team'),newTeam]
  }
  if(view==='work'&&!projects.length)view='projects'
  if(view==='projects'&&!teams.length)view='team'
  if(view==='projects'&&!enabled('projects')||view==='team'&&(!admin||!enabled('teams')))return
  const [label,action]=actions[view]
  return button('＋ '+label,action,'primary')
}
function due(task) {
  if(!task.due_at&&!task.due_date)return ''
  const format={day:'numeric',month:'short',timeZone:task.timezone}
  if(task.due_at){format.hour='2-digit';format.minute='2-digit'}else format.timeZone='UTC'
  const date=new Date(task.due_at||task.due_date+'T00:00:00Z')
  if(date.getUTCFullYear()!==new Date().getUTCFullYear())format.year='numeric'
  return date.toLocaleString(vi?'vi-VN':'en-GB',format)
}
function summary() {
  const bar=node('progress')
  bar.value=report.done;bar.max=report.total;bar.setAttribute('aria-label',t('Tiến độ','Progress'))
  const count=(title,value,style='')=>group('metric',node('span',title),node('b',value,style))
  return group('overview',
    group('meter',group('spread',node('span',t('Tiến độ chung','Overall progress')),node('b',report.progress+'%')),bar),
    count(t('Hoàn tất','Done'),report.done+'/'+report.total),
    count(t('Bị kẹt','Blocked'),report.blocked,report.blocked?'amber':''),
    count(t('Quá hạn','Overdue'),report.overdue,report.overdue?'red':''))
}
function taskRow(task,board) {
  const line=button('',()=>editTask(task),board?'ticket':'row')
  const lead=node('strong',task.title)
  const detail=node('small',task.project_name+(task.status==='in_progress'&&task.progress!=null?' · '+task.progress+'%':''))
  const person=node('span',task.assignee_name||t('Chưa giao','Unassigned'),'person')
  const status=node('span',statuses[task.status],'badge '+task.status)
  const date=node('span',due(task)||t('Chưa có hạn','No deadline'),task.overdue?'red':'muted')
  if(task.overdue) date.prepend(t('Quá hạn · ','Late · '))
  line.append(group('name',lead,detail))
  if(!board)line.append(status)
  line.append(person,date)
  return line
}
function workView(top) {
  const action=createAction('work')
  if(action)top.append(action)
  if(report?.total)main.append(summary())
  if(!tasks.length){
    const step=!teams.length?0:!projects.length?1:2
    const label=[t('Lập nhóm cùng làm việc','Create a team to get started'),t('Tạo dự án cho nhóm','Give the team a project'),t('Giao việc đầu tiên','Assign the first task')]
    const empty=group('empty',node('h2',action?label[step]:t('Chưa có công việc','No tasks yet')))
    if(action){
      const steps=group('steps')
      for(const [i,name] of [t('Nhóm','Team'),t('Dự án','Project'),t('Công việc','Task')].entries()){
        steps.append(group(i===step?'next':'',node('span',i<step?'✓':i+1),node('strong',name)))
      }
      empty.append(steps,action)
    }else empty.append(node('p',t('Việc được giao cho bạn sẽ hiện ở đây.','Your assignments will appear here.')))
    main.append(empty)
    return
  }
  const p=params(),board=p.get('view')==='board'
  const result=group('results')
  const search=node('input')
  search.id='search'; search.type='search';search.value=p.get('q')||''
  search.placeholder=t('Tìm công việc','Search tasks');search.setAttribute('aria-label',search.placeholder)
  const filter=select([['',t('Tất cả dự án','All projects')],...choices(projects)],p.get('project'))
  filter.setAttribute('aria-label',t('Dự án','Project'))
  const mine=button(t('Việc của tôi','Assigned to me'),()=>{
    setFilter('me',p.has('me')?'':'1');render()
  },p.has('me')?'selected':'')
  mine.setAttribute('aria-pressed',String(p.has('me')))
  const switcher=group('switch')
  for(const [key,name] of [['list',t('Danh sách','List')],['board',t('Bảng','Board')]]){
    const option=button(name,()=>{setFilter('view',key);render()},board===(key==='board')?'selected':'')
    option.setAttribute('aria-pressed',String(board===(key==='board')))
    switcher.append(option)
  }
  function redraw(){
    const q=search.value.trim().toLocaleLowerCase()
    const visible=tasks.filter(row=>(!p.has('me')||row.assignee_ref===me.member_ref)
      &&(!filter.value||row.project_ref===filter.value)
      &&[row.title,row.assignee_name,row.project_name].some(s=>s?.toLocaleLowerCase().includes(q)))
    result.replaceChildren()
    if(!visible.length){
      result.append(group('empty',node('h2',t('Không tìm thấy công việc','No matching tasks')),
        button(t('Xóa bộ lọc','Clear filters'),()=>{location.hash='work'})))
    }else if(!board){
      const list=group('list',group('row header',...[t('Công việc','Task'),t('Trạng thái','Status'),t('Phụ trách','Assignee'),t('Hạn chót','Deadline')].map(s=>node('span',s))))
      for(const task of visible)list.append(taskRow(task,false))
      result.append(list)
    }else{
      const grid=group('board')
      for(const [key,text] of Object.entries(statuses)){
        const rows=visible.filter(r=>r.status===key)
        if(key==='cancelled'&&!rows.length)continue
        const lane=group('lane',group('spread',node('strong',text,'badge '+key),node('span',rows.length)))
        lane.append(...rows.map(row=>taskRow(row,true)))
        grid.append(lane)
      }
      result.append(grid)
    }
  }
  search.oninput=()=>{setFilter('q',search.value);redraw()}
  filter.onchange=()=>{setFilter('project',filter.value);redraw()}
  main.append(group('tools',search,projects.length&&filter,mine,switcher),result)
  redraw()
}
function directory(view,top) {
  const action=createAction(view)
  if(action)top.append(action)
  const row=(label,meta,control)=>group('entry',group('name',node('strong',label),node('small',meta)),control)
  const list=group('list')
  const rows={projects,customers,team:teams}[view]
  for(const item of rows) {
    let meta,control
    if(view==='projects'){
      meta=[item.team_name,item.customer_name].filter(Boolean).join(' · ')
      if(enabled('tasks')) control=link(labels.tasks,'#work?project='+encodeURIComponent(item.ref))
    }else if(view==='customers')meta=[item.owner_name,item.email,item.next_step].filter(Boolean).join(' · ')
    else if(admin&&members.length)control=button(t('Thêm thành viên','Add member'),()=>addMember(item))
    list.append(row(item.name,meta,control))
  }
  if(rows.length)main.append(list)
  else if(view!=='team'||enabled('teams'))main.append(group('empty',node('p',
    view==='projects'&&!teams.length?t('Tạo nhóm trước khi mở dự án.','Create a team before adding a project.'):t('Chưa có mục nào.','No entries yet.'))))
  if(view==='team'&&enabled('members')){
    const people=group('list')
    main.append(group('spread',node('h2',labels.members),admin&&button(t('Mời thành viên','Invite teammate'),invite)),people)
    for(const person of members)people.append(row(person.name,roles[person.role]))
  }
}
function settingsView() {
  const signout=node('form'); signout.method='post';signout.action='/logout';signout.append(node('button',t('Đăng xuất','Sign out')))
  main.append(group('panel',node('h2',me.name),node('p',me.organization+' · '+roles[me.role]),
    group('tools',link(t('Đổi công ty','Switch organization'),'/organizations?manage=1'),
      enabled('connections')&&link(t('Ứng dụng đã kết nối','Connected apps'),'/connections'),signout)))
  if(me.role==='owner')main.append(group('panel',node('h2',me.organization),group('tools',
    button(t('Đổi tên công ty','Rename organization'),()=>organization(false)),
    button(t('Tạo công ty','Create organization'),()=>organization(true)))))
  if(schedule&&canEdit){
    const current=schedule.schedule
    const info=schedule.active?t('Bản tin lúc ','Morning brief at ')+current.brief_at:current?t('Đã tạm dừng','Paused'):t('Chưa bật','Off')
    main.append(group('panel',node('h2',labels.schedules),node('p',info),group('tools',
      button(schedule.active?t('Chỉnh lịch','Edit schedule'):t('Bật nhắc việc','Enable reminders'),chooseSchedule),
      schedule.active&&button(t('Tạm dừng','Pause'),e=>change(e.currentTarget,'schedules_pause',{paused:true})))))
  }
  if(!admin)return
  const flags=group('list')
  main.append(node('h2',t('Tính năng cho cả công ty','Organization features')),flags)
  for(const flag of features){
    const label=labels[flag.feature]||flag.feature
    const toggle=button(flag.enabled?t('Bật','On'):t('Tắt','Off'),
      e=>change(e.currentTarget,'features_set',{feature:flag.feature,enabled:!flag.enabled}),flag.enabled?'selected':'')
    toggle.setAttribute('role','switch');toggle.setAttribute('aria-label',label);toggle.setAttribute('aria-checked',String(flag.enabled))
    flags.append(group('entry',node('strong',label),toggle))
  }
}
async function change(control,tool,args){
  control.disabled=true
  try {await call(tool,{...args,idempotency_key:crypto.randomUUID()});await refresh();notice(t('Đã lưu.','Saved.'))}
  catch(error){notice(error.message)}
  finally{control.disabled=false}
}
`
