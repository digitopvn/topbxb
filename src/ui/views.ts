import { dayPlan } from './day-plan.js'
import { dayWork } from './day-work.js'
import { directoryRecords } from './directory-records.js'
import { directorySettings } from './directory-settings.js'

export const views =
  dayPlan +
  dayWork +
  directoryRecords +
  directorySettings +
  String.raw`
function dirAdmin() {
  return admin&&me.scopes.includes('org:admin')
}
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
  const allowed=view==='team'?dirAdmin():me.scopes.includes('work:write')
  const feature={work:'tasks',team:'teams',projects:'projects',customers:'customers'}[view]
  if(!allowed||!enabled(feature))return
  const [label,action]=actions[view]
  return button('+ '+label,action,'primary')
}
function due(task) {
  if(!task.due_at&&!task.due_date)return ''
  const format={day:'numeric',month:'short',timeZone:vnZone}
  if(task.due_at){format.hour='2-digit';format.minute='2-digit'}else format.timeZone='UTC'
  const date=new Date(task.due_at||task.due_date+'T00:00:00Z')
  if(date.getUTCFullYear()!==new Date().getUTCFullYear())format.year='numeric'
  return date.toLocaleString(vi?'vi-VN':'en-GB',format)
}
function dirFilters(placeholder,options,draw,settings=false) {
  const query=settings?'feature':'q',filter=settings?'state':'filter'
  const search=node('input')
  search.type='search';search.placeholder=placeholder;search.setAttribute('aria-label',placeholder)
  search.id=settings?'feature-search':'search'
  search.value=params().get(query)||''
  function clearSearch(){
    search.value='';setFilter(query,'');redraw();search.focus()
  }
  const clear=button('',clearSearch,'dir-clear')
  clear.append(icon('close'));clear.setAttribute('aria-label',t('Xóa tìm kiếm','Clear search'))
  const mode=options.length&&select(options,params().get(filter))
  if(mode){
    mode.setAttribute('aria-label',settings?t('Trạng thái tính năng','Feature status'):t('Bộ lọc','Filter'))
    mode.onchange=()=>{setFilter(filter,mode.value);redraw()}
  }
  const status=node('small',null,'dir-count')
  status.setAttribute('role','status')
  const bar=group('dir-filters',group('dir-search',icon('search'),search,clear),mode,status)
  const result=group('results')
  function reset(){
    if(mode)mode.value=''
    setFilter(filter,'');clearSearch()
  }
  function redraw(){
    const term=dayFold(search.value.trim()),key=mode?.value||''
    clear.hidden=!search.value
    const {content,count}=draw(term,key)
    status.textContent=t(count+' kết quả',count+(count===1?' result':' results'))
    result.replaceChildren(content||group('empty dir-empty',dirMark('search'),
      node('h2',t('Không tìm thấy kết quả','No matching results')),
      button(t('Xóa bộ lọc','Clear filters'),reset)))
  }
  search.oninput=search.oncompositionend=e=>{
    if(!e.isComposing&&search.value!==(params().get(query)||'')){setFilter(query,search.value);redraw()}
  }
  redraw()
  return group('dir-results',bar,result)
}
function directory(view,top) {
  const p=params(),isTeam=view==='team',isProject=view==='projects'
  if(isTeam&&enabled('members')&&p.get('member'))return dirMemberProfile(p.get('member'))
  const selected=isProject&&p.get('project'),teamRef=isProject&&p.get('team')
  const team=teamRef&&teams.find(item=>item.ref===teamRef)
  const scoped=selected||teamRef
  const projectList=isProject&&projects.filter(r=>(!selected||r.ref===selected)&&(!teamRef||team&&r.team_ref===team.ref))
  const action=createAction(view)
  const csv=view==='customers'&&csvButton('customers')
  const invitation=isTeam&&enabled('members')&&dirAdmin()&&button('+ '+t('Mời thành viên','Invite teammate'),invite,action?'':'primary')
  const hasRows=isProject?projectList.length:isTeam?teams.length+members.length:customers.length
  const tools=group('dir-top-actions',csv,invitation,hasRows&&action)
  if(tools.childElementCount)top.append(tools)
  if(scoped)main.append(group('dir-scope',team&&node('h2',team.name),link(t('Xem tất cả dự án','See all projects'),'#projects')))
  if(!hasRows){
    const copy={
      projects:scoped?t('Không tìm thấy dự án','Project unavailable'):t('Chưa có dự án','No projects yet'),
      customers:t('Chưa có khách hàng','No customers yet'),team:t('Chưa có nhóm','No teams yet')
    }
    const hint=isProject&&!scoped&&action&&!teams.length&&t('Tạo nhóm để mở dự án đầu tiên.','Create a team to start your first project.')
    const paused=isProject&&!scoped&&!enabled('teams')&&dirAdmin()
    const next=paused?link(t('Bật lại Nhóm trong cài đặt','Enable Teams in Settings'),'#settings?state=paused'):action
    main.append(group('empty dir-empty',dirMark(view),node('h2',copy[view]),hint&&node('p',hint),
      !scoped&&(next||!invitation&&dayQueueRoutes().length&&link(t('Về Hôm nay','Go to Today'),'#work'))))
    return
  }
  const matches=(term,...values)=>values.some(value=>dayFold(value).includes(term))
  if(isProject){
    const stats=projectStats()
    const options=enabled('tasks')?[
      ['',t('Tất cả dự án','All projects')],['attention',t('Cần chú ý','Needs attention')],
      ['open',t('Có việc đang mở','With open tasks')],['done',t('Đã xong việc','All tasks done')],['empty',t('Chưa có việc','No tasks')]
    ]:[]
    const renderProjects=(term,key)=>{
      const visible=projectList.filter(item=>{
        const r=stats.get(item.ref)
        const match={attention:r.blocked||r.overdue,open:r.open,done:r.total&&!r.open,empty:!r.total&&!r.open}
        return (!key||match[key])&&matches(term,item.name,item.team_name,item.customer_name)
      })
      return {count:visible.length,content:visible.length&&group('project-grid dir-projects',...visible.map(r=>projectCard(r,stats.get(r.ref))))}
    }
    main.append(dirFilters(t('Tìm dự án, nhóm, khách hàng','Find projects, teams, customers'),options,renderProjects))
  }else if(isTeam){
    const options=enabled('teams')&&enabled('members')?[['',t('Tất cả','All')],['teams',labels.teams],['members',labels.members]]:[]
    const placeholder=options.length?t('Tìm nhóm hoặc thành viên','Search teams or members'):
      enabled('teams')?t('Tìm nhóm','Search teams'):t('Tìm thành viên','Search members')
    const counts=new Map()
    for(const r of projects)counts.set(r.team_ref,(counts.get(r.team_ref)||0)+1)
    main.append(dirFilters(placeholder,options,(term,key)=>{
      const groups=teams.filter(r=>key!=='members'&&matches(term,r.name))
      const people=members.filter(r=>key!=='teams'&&matches(term,r.name,roles[r.role],...r.teams))
      const count=groups.length+people.length
      const section=(label,items,make)=>items.length&&group('dir-section',group('dir-title',node('h2',label),node('small',items.length)),
        group('list',...items.map(item=>make(item))))
      return {count,content:count&&group('dir-teams',
        section(labels.teams,groups,r=>dirTeam(r,counts.get(r.ref)||0)),section(labels.members,people,dirMember))}
    }))
  }else{
    const options=[['',t('Tất cả khách hàng','All customers')],['mine',t('Tôi phụ trách','Assigned to me')],
      ['unassigned',t('Chưa giao','Unassigned')],['next',t('Chưa có bước tiếp','No next step')]]
    main.append(dirFilters(t('Tìm tên, điện thoại, email','Search name, phone, email'),options,(term,key)=>{
      const digits=/^[\d\s()+.-]+$/.test(term)&&term.replace(/\D/g,'')
      const visible=customers.filter(item=>{
        const match={mine:item.owner_ref===me.member_ref,unassigned:!item.owner_ref,next:!item.next_step}
        return (!key||match[key])&&(matches(term,item.name,item.email,item.phone,item.owner_name,item.next_step)
          ||digits&&item.phone?.replace(/\D/g,'').includes(digits))
      })
      return {count:visible.length,content:visible.length&&group('list dir-customers',...visible.map(dirCustomer))}
    }))
  }
}
async function change(control,tool,args,key=crypto.randomUUID()){
  const hash=location.hash,focused=document.activeElement===control
  control.disabled=true;control.ariaBusy='true'
  try {
    await call(tool,{...args,idempotency_key:key})
    const restore=focused&&control.id&&document.activeElement===document.body
    if(await refresh()===false)return
    if(restore&&location.hash===hash&&document.activeElement===document.body){
      const target=byId(control.id)||(tool==='features_set'&&byId('feature-search'))||
        (tool==='tasks_complete'&&(byId('task-line-'+args.task_ref)||byId('search')))
      if(target)target.focus({preventScroll:true})
    }
    notice(tool==='tasks_complete'?t('Đã hoàn tất công việc.','Task completed.'):t('Đã lưu.','Saved.'),'success')
  }catch(error){
    if(error.code==='VERSION_CONFLICT')await refresh()
    notice(error.message,'error')
  }finally{control.disabled=false;control.removeAttribute('aria-busy')}
}
`
