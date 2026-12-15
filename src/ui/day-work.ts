import { workQueue } from './work-queue.js'
export const dayWork =
  workQueue +
  String.raw`
const dayFold=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d')
function dayRow(task,board) {
  const lead=node('strong',task.title)
  const project=node('span',task.project_name)
  const info=group('day-detail',project)
  if(task.progress!=null&&(task.status==='in_progress'||!task.leaf))info.append(node('span',task.progress+'%','day-progress'))
  const copy=group('day-copy',lead,info)
  if(task.blocker&&task.status==='blocked')copy.append(node('small',task.blocker,'day-blocker'))
  const initials=task.assignee_name?.trim().split(/\s+/).slice(-2).map(s=>s[0]).join('').toUpperCase()
  const avatar=node('span',initials||'–','day-avatar')
  avatar.setAttribute('aria-hidden','true')
  const owner=group('day-owner',avatar,node('span',task.assignee_name||t('Chưa giao','Unassigned')))
  const status=node('span',statuses[task.status],'day-state '+task.status)
  const deadline=dueToday(task)&&task.open&&!task.due_at?t('Hôm nay','Today'):due(task)||'—'
  const date=node('span',deadline,task.overdue?'day-due red':'day-due')
  if(task.overdue)date.prepend(node('span',t('Quá hạn','Overdue'),'day-late-label'))
  date.title=due(task)||t('Chưa có hạn','No deadline')
  const line=button('',()=>editTask(task),'day-line')
  line.setAttribute('aria-label',[task.title,task.project_name,statuses[task.status],task.assignee_name,task.overdue?t('Quá hạn','Overdue'):'',date.title].filter(Boolean).join(' · '))
  if(!board)line.append(copy,status,owner,date)
  else line.append(copy,group('spread',owner,date))
  const wrap=group(board?'day-ticket':'day-item')
  if(!board){
    const quick=task.can_update&&task.leaf&&task.open
    const done=quick?button('',()=>change(done,'tasks_complete',{task_ref:task.ref,expected_version:task.version},task.completeKey??=crypto.randomUUID()),'day-check'):node('span',null,'day-check')
    if(quick){
      done.title=t('Hoàn tất ','Complete ')+task.title
      done.setAttribute('aria-label',done.title)
    }
    if(task.status==='done'){done.classList.add('is-done');done.append(dayIcon('check'))}
    wrap.append(done)
  }
  wrap.append(line)
  return wrap
}
function dayList(rows){
  const root=group('day-list')
  const header=group('day-line day-head',...[labels.tasks,t('Trạng thái','Status'),t('Phụ trách','Assignee'),t('Hạn chót','Deadline')].map(x=>node('span',x)))
  root.append(header,...rows.map(row=>dayRow(row,false)))
  return root
}
function dayBoard(rows){
  const board=group('day-board')
  for(const [key,label] of Object.entries(statuses)){
    const items=rows.filter(r=>r.status===key)
    if(!items.length&&key==='cancelled')continue
    const lane=group('day-lane',group('spread',node('strong',label,'day-state '+key),node('small',items.length)))
    if(items.length)lane.append(...items.map(row=>dayRow(row,true)))
    else lane.append(node('small',t('Chưa có việc','No tasks'),'day-blank'))
    board.append(lane)
  }
  return board
}
function workView(top){
  if(dayQueues(top))return
  const action=createAction('work')
  if(!enabled('projects')){
    main.append(group('empty',node('h2',t('Dự án đang tạm dừng','Projects are paused')),
      admin?link(t('Mở cài đặt','Open settings'),'#settings'):node('p',t('Công việc sẽ hiện khi công ty bật lại dự án.','Work will return once projects are enabled.'))))
    return
  }
  if(!tasks.length){
    const step=projects.length?2:teams.length?1:0
    const label=[t('Lập nhóm cùng làm việc','Create a team to get started'),t('Tạo dự án cho nhóm','Give your team a project'),t('Giao việc đầu tiên','Assign the first task')]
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
  if(action)top.append(action)
  const p=params(),mode=['board','timeline'].includes(p.get('view'))?p.get('view'):'list'
  const today=bDay(),filters={
    today:{label:t('Hạn hôm nay','Due today'),match:r=>r.open&&dueToday(r),icon:'calendar'},
    blocked:{label:statuses.blocked,match:r=>r.status==='blocked',icon:'block'},
    overdue:{label:t('Quá hạn','Overdue'),match:r=>r.overdue,icon:'late'}
  }
  const selected=Object.hasOwn(filters,p.get('focus'))&&report?p.get('focus'):''
  const day=/^20\d\d-\d\d-\d\d$/.test(p.get('day'))&&Number.isFinite(Date.parse(p.get('day')))&&bDay(p.get('day'))===p.get('day')?p.get('day'):''
  const choose=focus=>bParam({focus,day:null,from:null})
  const root=group('day-work'),stats=group('day-stats'),side=group('day-side')
  const result=group('day-results'),count=node('span','','day-count')
  count.setAttribute('aria-live','polite')
  const search=node('input')
  search.id='search';search.type='search';search.value=p.get('q')||''
  search.placeholder=t('Tìm công việc','Search tasks'); search.setAttribute('aria-label',search.placeholder)
  const filter=select([['',t('Tất cả dự án','All projects')],...choices(projects)],p.get('project'))
  filter.setAttribute('aria-label',t('Dự án','Project'))
  const mine=button(t('Việc của tôi','Assigned to me'),()=>bParam('me',p.has('me')?null:'1'),'day-mine')
  mine.prepend(dayIcon('person'));mine.setAttribute('aria-pressed',String(p.has('me')))
  const switcher=group('day-switch')
  for(const [key,name] of [['list',t('Danh sách','List')],['board',t('Bảng','Board')],['timeline',t('Tiến độ','Timeline')]]){
    const option=button(name,()=>bParam('view',key))
    option.prepend(dayIcon(key));option.setAttribute('aria-pressed',String(mode===key))
    switcher.append(option)
  }
  const heading=group('day-heading',group('day-label',node('h2',labels.tasks),count),switcher)
  const tools=group('day-filters',group('day-search',dayIcon('search'),search),projects.length&&filter,mine)
  const body=group('day-body',heading,tools)
  if(day||selected){
    const chip=button(day?bDate(day):filters[selected].label,()=>choose(''),'day-chip')
    chip.append(dayIcon('close'));chip.title=t('Bỏ bộ lọc','Remove filter')
    body.append(chip)
  }
  body.append(result)
  const layout=group('day-layout'+(mode==='list'?' day-split':''),body)
  if(mode==='list')layout.append(side)
  if(report)root.append(stats)
  root.append(layout);main.append(root)
  function redraw(){
    const q=dayFold(search.value.trim())
    const rows=tasks.filter(row=>(!p.has('me')||row.assignee_ref===me.member_ref)
      &&(!filter.value||row.project_ref===filter.value)
      &&[row.title,row.assignee_name,row.project_name].some(s=>dayFold(s).includes(q)))
    const visible=day?rows.filter(r=>r.open&&dayOf(r)===day):selected?rows.filter(filters[selected].match):rows
    if(report)stats.replaceChildren(dayOverview(rows,filters,day?'':selected,choose))
    count.textContent=visible.length
    if(mode==='list'){
      const week=dayWeek(rows,day||selected==='today'&&today||'',date=>bParam({day:date,focus:null,from:null}))
      side.replaceChildren(week)
      const projectList=enabled('projects')&&dayProjects(rows)
      if(projectList)side.append(projectList)
    }
    if(!visible.length){
      result.replaceChildren(group('empty',node('h2',day?t('Không có việc đến hạn ngày này','Nothing due on this day'):t('Không có việc phù hợp','No matching tasks')),
        button(t('Xóa bộ lọc','Clear filters'),()=>bParam({q:null,project:null,focus:null,me:null,day:null,from:null}))))
    }else result.replaceChildren(mode==='timeline'?taskTimeline(visible):mode==='board'?dayBoard(visible):dayList(visible))
  }
  search.oninput=()=>{setFilter('q',search.value);redraw()}
  filter.onchange=()=>{setFilter('project',filter.value);redraw()}
  redraw()
}
`
