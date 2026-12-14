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
  line.setAttribute('aria-label',task.title+' · '+statuses[task.status])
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
function projectStats(project) {
  const rows=tasks.filter(task=>task.project_ref===project.ref&&task.leaf!==false&&task.status!=='cancelled')
  const done=rows.filter(task=>task.status==='done').length
  return {total:rows.length,done,blocked:rows.filter(task=>task.status==='blocked').length,overdue:rows.filter(task=>task.overdue).length,progress:rows.length?Math.round(done*100/rows.length):null}
}
function projectCard(project) {
  const stats=projectStats(project)
  const card=button('',()=>{location.hash='work?project='+encodeURIComponent(project.ref)+'&view=board'},'project-card')
  card.setAttribute('aria-label',t('Mở bảng dự án ','Open project board ')+project.name)
  const progress=stats.progress==null?t('Chưa có việc','No tasks'):stats.progress+'%'
  const bar=node('progress');bar.max=100;bar.value=stats.progress||0;bar.setAttribute('aria-label',t('Tiến độ dự án','Project progress'))
  const meta=[project.team_name,project.customer_name].filter(Boolean).join(' · ')
  card.append(group('project-card__top',group('name',node('strong',project.name),node('small',meta)),node('span',progress,'inline-status')),
    group('project-card__progress',bar,group('project-card__meta',node('span',stats.total?t(stats.done+'/'+stats.total+' việc hoàn tất',stats.done+'/'+stats.total+' tasks done'):t('Chưa có việc','No tasks yet')),stats.blocked&&node('span',t(stats.blocked+' bị kẹt',stats.blocked+' blocked'),'amber'))))
  const extra=group('b-tools',link(t('Tiến độ','Timeline'),'#work?project='+encodeURIComponent(project.ref)+'&view=timeline'),attachmentButton('project',project))
  return group('project-wrap',card,extra)
}
function focusPanel() {
  const mine=tasks.filter(task=>task.open&&task.assignee_ref===me.member_ref)
  if(!mine.length||tasks.length<6||params().size)return null
  const panel=group('panel focus-panel',group('section-heading',group('',node('h2',t('Việc cần chú ý','Your focus')),node('p',t('Việc đang mở của bạn, theo thứ tự hạn chót.','Your open work, ordered by deadline.'))),button(t('Xem tất cả','See all'),()=>{location.hash='work?me=1'})))
  const list=group('list')
  panel.append(list)
  list.append(...mine.slice(0,3).map(task=>taskRow(task,false)))
  if(mine.length>3)panel.append(node('small',t('Còn '+(mine.length-3)+' việc khác.','And '+(mine.length-3)+' more.'),'muted'))
  return panel
}
function workView(top) {
  const action=createAction('work')
  if(action)top.append(action)
  if(report?.total)main.append(summary())
  const focus=focusPanel();if(focus)main.append(focus)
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
  const p=params(),mode=['board','timeline'].includes(p.get('view'))?p.get('view'):'list',board=mode==='board'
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
  for(const [key,name] of [['list',t('Danh sách','List')],['board',t('Bảng','Board')],['timeline',t('Tiến độ','Timeline')]]){
    const option=button(name,()=>{setFilter('view',key);render()},mode===key?'selected':'')
    option.setAttribute('aria-pressed',String(mode===key))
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
    }else if(mode==='timeline'){result.append(taskTimeline(visible))}else if(!board){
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
  const csv=view==='customers'&&csvButton('customers')
  if(csv)top.append(csv)
  const action=createAction(view)
  if(action)top.append(action)
  const row=(label,meta,control)=>group('entry',group('name',node('strong',label),node('small',meta)),control)
  const rows={projects,customers,team:teams}[view]
  const query=params().get('q')||''
  const search=node('input');search.type='search';search.value=query;search.placeholder=view==='projects'?t('Tìm dự án','Search projects'):view==='customers'?t('Tìm khách hàng','Search customers'):t('Tìm nhóm','Search teams');search.setAttribute('aria-label',search.placeholder)
  const result=group('results')
  const redraw=()=>{
    const q=search.value.trim().toLocaleLowerCase()
    const visible=rows.filter(item=>[item.name,item.team_name,item.customer_name,item.email,item.next_step].some(value=>String(value||'').toLocaleLowerCase().includes(q)))
    result.replaceChildren()
    if(!visible.length){result.append(group('empty',node('h2',q?t('Không tìm thấy kết quả','No matching results'):t('Chưa có mục nào','Nothing here yet')),q?button(t('Xóa tìm kiếm','Clear search'),()=>{location.hash=view}):node('p',view==='projects'&&!teams.length?t('Tạo nhóm trước khi mở dự án.','Create a team before adding a project.'):t('Bắt đầu bằng một mục mới ở phía trên.','Start with a new item above.'))))
    }else if(view==='projects'){
      result.append(group('project-grid',...visible.map(projectCard)))
    }else{
      const list=group('list')
      for(const item of visible) {
        let meta,control
        if(view==='customers'){
          meta=[item.owner_name,item.phone,item.email,item.next_step].filter(Boolean).join(' · ')
          control=group('b-tools',attachmentButton('customer',item),enabled('crm')&&link(t('Chăm sóc','Follow up'),'#crm?q='+encodeURIComponent(item.name)),
          (admin||manager&&item.owner_ref===me.member_ref)&&button(t('Sửa','Edit'),()=>contactForm(item)))
        }
        else if(admin&&members.length)control=button(t('Thêm thành viên','Add member'),()=>addMember(item))
        list.append(row(item.name,meta,control))
      }
      result.append(list)
    }
  }
  search.oninput=()=>{setFilter('q',search.value);redraw()}
  main.append(group('tools',search),result)
  redraw()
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
