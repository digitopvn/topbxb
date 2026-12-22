import { dayPlan } from './day-plan.js'
import { dayWork } from './day-work.js'
import { directoryRecords } from './directory-records.js'
import { directorySettings } from './directory-settings.js'
import { projectPage } from './project-page.js'
import { customerPage } from './customer-page.js'
import { teamPages } from './team-page.js'
import { handoffForm } from './handoff.js'

export const views =
  dayPlan +
  dayWork +
  directoryRecords +
  directorySettings +
  projectPage +
  customerPage +
  teamPages +
  handoffForm +
  String.raw`
function dirAdmin() {
  return admin&&me.scopes.includes('org:admin')
}
function createAction(view) {
  if(!manager)return
  const actions={
    work:[t('Tạo công việc','New task'),()=>newTask()],
    projects:[t('Tạo dự án','New project'),()=>newProject()],
    customers:[t('Thêm khách hàng','New customer'),()=>newCustomer()],
    team:[t('Tạo nhóm','New team'),()=>newTeam()]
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
  const p=params()
  if(view==='projects')return p.get('project')?projPage(top,p.get('project')):dirProjects(top)
  if(view==='customers')return p.get('customer')?custPage(top,p.get('customer')):dirCustomers(top)
  return enabled('members')&&p.get('member')?teamMember(top,p.get('member')):teamPage(top)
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
