export const directoryRecords = String.raw`
function dirMark(symbol) {
  return group('dir-mark',icon(symbol))
}
function dirAvatar(name) {
  const words=name.trim().split(/\s+/)
  const letters=(words.length>1?[words[0],words.at(-1)]:words).map(word=>[...word][0]).join('')
  const avatar=node('span',letters.toLocaleUpperCase(),'avatar')
  avatar.setAttribute('aria-hidden','true')
  return avatar
}
function dirHash(view,update={}) {
  const p=params()
  for(const [key,value] of Object.entries(update))if(value)p.set(key,value);else p.delete(key)
  return '#'+view+(p.size?'?'+p:'')
}
// A record keeps the filters of its list in the URL, so the way back restores the same results.
function dirCrumb(top,view,name) {
  const clear=Object.fromEntries(['project','customer','member','tab','focus','hide','sort','topic'].map(key=>[key,null]))
  if(view==='projects')Object.assign(clear,{view:projDirectoryLayout(params()),layout:null,from:null})
  const label=byId('nav-'+view).querySelector('span').textContent,href=dirHash(view,clear)
  dirTrail(label,href,name)
  const small=link(label,href);small.className='dir-back';small.prepend(icon('prev'));top.before(small)
}
function dirTrail(label,href,name) {
  const trail=node('nav',null,'dir-crumb');trail.setAttribute('aria-label',t('Đường dẫn','Breadcrumb'))
  trail.append(link(label,href),node('span','/'),node('strong',name));byId('bar-date').replaceChildren(trail)
  document.title=name+' · TOPBXB'
}
const dirFold=value=>dayFold(value).trim()
const dirWrite=()=>me.scopes.includes('work:write')
const dirLead=()=>manager&&dirWrite()
function dirWhen(date) {
  if(!date)return ''
  const days=Math.round((Date.parse(date)-Date.parse(bDay()))/864e5)
  return days<0?t('Quá hạn '+-days+' ngày','Overdue by '+-days+(days===-1?' day':' days')):days===0?t('Hôm nay','Today'):days===1?t('Ngày mai','Tomorrow'):bDate(date)
}
function dirBusy(text=t('Đang tải…','Loading…')) {
  const line=node('p',text,'busy');line.setAttribute('role','status');return line
}
// Search and quick filters write to the URL. Rows redraw in place so typing keeps the focus.
function dirBrowse({placeholder,segs,selects=[],more,tail,draw}) {
  const search=node('input'),bar=group('dir-filters'),result=group('dir-found'),count=node('small',null,'sr-only')
  const seg=group('dir-seg');count.setAttribute('role','status')
  search.type='search';search.id='search';search.placeholder=placeholder;search.setAttribute('aria-label',placeholder);search.value=params().get('q')||''
  const controls=selects.filter(Boolean).map(([key,label,options])=>{
    const control=select(options,params().get(key));control.id='by-'+key;control.setAttribute('aria-label',label)
    control.onchange=()=>{setFilter(key,control.value);redraw()}
    return control
  })
  function pick(key){setFilter('filter',key==='all'?'':key);redraw();(byId('filter-'+key)||search).focus({preventScroll:true})}
  function reset(){for(const key of ['q','filter',...selects.filter(Boolean).map(s=>s[0])])setFilter(key,'');search.value='';for(const c of controls)c.value='';redraw();search.focus()}
  function redraw(){
    const options=segs(),chosen=params().get('filter')||'all',key=options.some(o=>o[0]===chosen)?chosen:'all'
    seg.replaceChildren(uiSeg(options,key,pick,t('Bộ lọc','Filter'),'filter'))
    const {count:n,content}=draw(dirFold(search.value),key==='all'?'':key,pick)
    count.textContent=t(n+' kết quả',n+(n===1?' result':' results'))
    result.replaceChildren(...(content?[content].flat():[uiEmpty('search',t('Không tìm thấy kết quả','No matching results'),t('Thử một phần tên hoặc bỏ bớt bộ lọc.','Try part of a name or remove a filter.'),button(t('Xóa bộ lọc','Clear filters'),reset))]))
  }
  search.oninput=search.oncompositionend=e=>{if(!e.isComposing&&search.value!==(params().get('q')||'')){setFilter('q',search.value);redraw()}}
  bar.append(group('dir-search',icon('search'),search),...controls,...(more?[more]:[]),seg,...(tail?[tail]:[]),count)
  redraw()
  return {el:group('dir-results',bar,result),redraw}
}
const dirMatch=(term,...values)=>values.some(value=>dirFold(value).includes(term))
// Progress counts leaf tasks. Every visible overdue or blocked task needs attention.
function projectStats() {
  const stats=new Map(projects.map(p=>[p.ref,{done:0,total:0,blocked:0,overdue:0,open:0,end:'',people:new Map()}]))
  for(const task of tasks){
    const value=stats.get(task.project_ref)
    if(!value||task.status==='cancelled')continue
    if(task.leaf){value.total++;if(task.status==='done')value.done++}
    if(task.open){value.open++;const end=dayOf(task);if(end>value.end)value.end=end}
    if(task.status==='blocked')value.blocked++
    if(task.overdue)value.overdue++
    if(task.assignee_ref)value.people.set(task.assignee_ref,task.assignee_name)
  }
  for(const value of stats.values())value.percent=value.total?Math.round(value.done*100/value.total):0
  return stats
}
function dirFaces(people,size=26) {
  const names=[...people.values()].filter(Boolean),stack=group('dir-faces',...names.slice(0,4).map(name=>uiAvatar(name,size)),names.length>4&&node('small','+'+(names.length-4)))
  if(names.length){stack.setAttribute('role','img');stack.setAttribute('aria-label',t('Người tham gia: ','People: ')+names.join(', '));stack.title=names.join(', ')}
  return stack
}
function dirState(r) {
  return r.blocked?uiChip(r.blocked+t(' bị kẹt',' blocked'),'red','block'):r.overdue?uiChip(r.overdue+t(' quá hạn',' overdue'),'amber','late'):
    r.open?uiChip(t('Không việc trễ','Nothing late'),'green','check'):r.total?uiChip(t('Đã xong việc','All tasks done'),'green','check'):uiChip(t('Chưa có việc','No tasks yet'))
}
const dirProjectMatch={attention:r=>r.blocked||r.overdue,open:r=>r.open,done:r=>r.total&&!r.open,empty:r=>!r.total&&!r.open}
const dirOpenTasks=n=>t(n+' việc mở',n+(n===1?' open task':' open tasks'))
function dirArchiveLink(view) {
  return dirLead()&&group('dir-archive',icon('files'),link(view==='projects'?t('Xem dự án lưu trữ','View archived projects'):t('Xem khách hàng lưu trữ','View archived customers'),'#'+view+'?archived=1'),
    node('small',t('Khôi phục được, giữ lịch sử.','Restorable, history kept.')))
}
function dirProjects(top) {
  const p=params(),action=createAction('projects'),work=enabled('tasks')
  if(p.has('archived'))return dirArchive(top,'projects')
  uiHead(top,{text:t('Theo dõi tiến độ, người phụ trách và việc bị kẹt của từng dự án.','Follow progress, people and blocked work in each project.')})
  if(!projects.length){
    const paused=!enabled('teams')&&dirAdmin()
    const needsTeam=me.role==='lead'&&enabled('teams')&&!teams.length&&!me.can_start_first_project
    const next=needsTeam&&byId('nav-team')&&!byId('nav-team').hidden?link(t('Xem nhóm','View teams'),'#team'):paused?link(t('Bật lại Nhóm trong cài đặt','Enable Teams in Settings'),'#settings?state=paused'):action||dayQueueRoutes().length&&link(t('Về Hôm nay','Go to Today'),'#work')
    const hint=me.can_start_first_project?firstProjectHint():
      action?teams.length?t('Dùng mẫu Sự kiện hoặc Social để có sẵn 5 việc khởi đầu.','Use the Event or Social template to start with five tasks.'):t('Tạo nhóm để mở dự án đầu tiên.','Create a team to start your first project.'):
      needsTeam?t('Bạn chưa thuộc nhóm nào. Nhờ chủ công ty hoặc quản trị viên thêm bạn vào nhóm để tạo dự án.','Ask an owner or administrator to add you to a team so you can create projects.'):t('Dự án được chia sẻ với bạn sẽ hiện ở đây.','Projects shared with you will appear here.')
    main.append(uiEmpty('projects',t('Chưa có dự án','No projects yet'),hint,next,helpLink()))
    const old=dirArchiveLink('projects');if(old)main.append(old)
    return
  }
  barAction(action)
  const stats=projectStats(),metrics=group('ui-metrics')
  const people=new Map();for(const r of stats.values())for(const [ref,name] of r.people)people.set(ref,name)
  const view=()=>params().get('view')==='table'?'table':'cards'
  const tail=group('dir-view'),teamRefs=new Map(projects.map(r=>[r.team_ref,r.team_name]))
  const list=dirBrowse({placeholder:t('Tìm dự án, khách hàng','Find projects, customers'),
    segs:()=>work?[['all',t('Tất cả','All')],['attention',t('Cần chú ý','Needs attention')],['open',t('Có việc mở','Open work')],['done',t('Đã xong','Done')],['empty',t('Chưa có việc','No tasks')]]:[['all',t('Tất cả','All')]],
    selects:[teamRefs.size>1&&['team',t('Nhóm','Team'),[['',t('Mọi nhóm','All teams')],...teamRefs]],people.size>1&&['who',t('Người tham gia','Person'),[['',t('Mọi người','Everyone')],...people]]],
    tail,draw:(term,key,pick)=>{
      const q=params()
      const scope=projects.filter(r=>(!q.get('team')||r.team_ref===q.get('team'))&&(!q.get('who')||stats.get(r.ref).people.has(q.get('who')))&&dirMatch(term,r.name,r.team_name,r.customer_name))
      const rows=scope.filter(r=>!key||dirProjectMatch[key](stats.get(r.ref)))
      tail.replaceChildren(uiSeg([['cards',t('Thẻ','Cards')],['table',t('Bảng','Table')]],view(),mode=>{setFilter('view',mode==='table'?mode:'');list.redraw();byId('layout-'+mode)?.focus({preventScroll:true})},t('Cách xem','Layout'),'layout'))
      if(work){
        const some=match=>scope.filter(r=>match(stats.get(r.ref))),late=some(dirProjectMatch.attention),open=some(dirProjectMatch.open),done=some(dirProjectMatch.done)
        const toggle=mode=>()=>{pick(key===mode?'all':mode);byId('metric-'+(mode||'all'))?.focus({preventScroll:true})}
        const metric=(mode,label,rows,hint,tone)=>uiMetric(label,rows.length,hint,{id:'metric-'+(mode||'all'),tone,pressed:mode?key===mode:undefined,onclick:toggle(mode)})
        metrics.replaceChildren(metric('',t('Đang chạy','Active'),scope,t('Chưa lưu trữ','Not archived')),
          metric('attention',t('Cần chú ý','Needs attention'),late,late.length?late.slice(0,2).map(r=>r.name).join(', ')+(late.length>2?'…':''):t('Không việc kẹt hay trễ','Nothing blocked or late'),late.length?'red':''),
          metric('open',t('Có việc mở','Open work'),open,dirOpenTasks(open.reduce((sum,r)=>sum+stats.get(r.ref).open,0))),metric('done',t('Đã xong','Done'),done,t('Mọi việc đã đóng','Every task closed')))
      }
      const content=view()==='table'?dirProjectTable(rows,stats):group('dir-cards',...rows.map(r=>projectCard(r,stats.get(r.ref))),action&&(teams.length||me.can_start_first_project)&&!key&&!term&&dirNewCard())
      return {count:rows.length,content:rows.length&&content}
    }})
  if(work)main.append(metrics)
  main.append(...[list.el,dirArchiveLink('projects')].filter(Boolean))
}
function dirNewCard() {
  const card=button('',()=>newProject(),'dir-new')
  card.append(dirMark('progress'),node('strong',t('Tạo dự án mới','Create a project')),node('small',me.can_start_first_project?firstProjectHint():t('Mẫu Sự kiện hoặc Social có sẵn 5 việc khởi đầu.','The Event and Social templates start with five tasks.')))
  return card
}
function projectCard(project,stats) {
  const card=link('',dirHash('projects',{project:project.ref})),work=enabled('tasks')
  card.className='dir-card'
  card.append(group('spread',uiChip(project.team_name,'blue','team'),work&&stats.end&&group('dir-meta',icon('calendar'),node('span',t('Hạn cuối ','Last due ')+bDate(stats.end)))),
    group('dir-card-name',node('h2',project.name),node('small',project.customer_name||(admin?t('Chưa gắn khách hàng','No customer'):''))))
  if(work)card.append(group('dir-bar',uiBar(stats.percent,stats.blocked||stats.overdue?'amber':'',t('Tiến độ','Progress')),node('strong',stats.total?stats.percent+'%':'—')),
    group('dir-card-foot',dirState(stats),stats.open>0&&node('small',dirOpenTasks(stats.open)),dirFaces(stats.people)))
  // Keep quick links beside the project link, never nested inside it.
  return work?group('proj-preview',card,projShortcuts(project)):card
}
function dirProjectTable(rows,stats) {
  const work=enabled('tasks')
  return uiCard(null,{flush:true},uiTable([labels.projects,t('Nhóm','Team'),work&&t('Tiến độ','Progress'),work&&t('Tình trạng','Status'),work&&t('Hạn cuối','Last due'),work&&labels.tasks].filter(Boolean),rows.map(r=>{
    const s=stats.get(r.ref)
    return {href:dirHash('projects',{project:r.ref}),cells:[uiTwo(r.name,r.customer_name),r.team_name,...(work?[group('dir-bar',uiBar(s.percent),node('strong',s.total?s.percent+'%':'—')),dirState(s),bDate(s.end)||'—',projShortcuts(r)]:[])]}
  }),work?'minmax(152px,2.2fr) 1fr 1.3fr 1.1fr .8fr minmax(146px,1fr)':'2fr 1fr',labels.projects))
}
async function dirArchive(top,view) {
  const project=view==='projects',one=project?'project':'customer'
  uiHead(top,{title:project?t('Dự án lưu trữ','Archived projects'):t('Khách hàng lưu trữ','Archived customers'),text:t('Khôi phục để tiếp tục làm việc. Lịch sử vẫn giữ nguyên.','Restore a record to keep working. Its history is intact.')})
  dirCrumb(top,view,top.querySelector('h1').textContent)
  for(const back of document.querySelectorAll('.dir-crumb a,.dir-back'))back.href='#'+view
  const root=group('dir-page',dirBusy());main.append(root)
  try{
    const rows=await readAll(project?'projects_list':'customers_find',{archived:true})
    if(!root.isConnected)return
    root.replaceChildren(rows.length?uiCard(null,{flush:true},uiTable([labels[view],project?t('Nhóm','Team'):t('Phụ trách','Owner'),''],rows.map(r=>{
      const own=project?teams.some(x=>x.ref===r.team_ref):r.owner_ref===me.member_ref
      const restore=dirLead()&&(admin||own)&&button(t('Khôi phục','Restore'),()=>change(restore,view+'_restore',{[one+'_ref']:r.ref,expected_version:r.version}))
      if(restore)restore.setAttribute('aria-label',restore.textContent+' · '+r.name)
      return {href:'#'+view+'?'+one+'='+encodeURIComponent(r.ref),cells:[uiTwo(r.name,project?r.customer_name:[r.phone&&dirMask(r.phone),r.email].filter(Boolean).join(' · ')),project?r.team_name:r.owner_name||t('Chưa giao','Unassigned'),restore||'']}
    }),'2fr 1fr 116px',top.querySelector('h1').textContent)):uiEmpty('files',t('Chưa lưu trữ mục nào','Nothing archived')))
  }catch(e){if(root.isConnected)root.replaceChildren(uiNote('red','',e.message,button(t('Thử lại','Retry'),refresh)))}
}
// A confirmation keeps the record’s version and its retry key in one form.
function dirArchiveConfirm(kind,item) {
  const project=kind==='project'
  openForm(project?t('Lưu trữ dự án?','Archive this project?'):t('Lưu trữ khách hàng?','Archive this customer?'),[node('p',project?
    t('“'+item.name+'” rời danh sách và ngừng nhắc việc. Công việc và lịch sử giữ nguyên, có thể khôi phục.','“'+item.name+'” leaves the list and stops reminders. Tasks and history stay, and you can restore it.'):
    t('“'+item.name+'” rời danh sách. Dự án, liên hệ và lịch sử giữ nguyên, có thể khôi phục.','“'+item.name+'” leaves the list. Projects, contacts and history stay, and you can restore it.'))],
    async(_,write)=>{const saved=await write(kind+'s_archive',{[kind+'_ref']:item.ref,expected_version:item.version});bParam({[kind]:null,tab:null});return saved},t('Lưu trữ','Archive'))
}
`
