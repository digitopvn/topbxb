// One project: a filterable task tree, its brief, recent updates and who can open it.
export const projectPage = String.raw`
const projClosed=new Set()
const projActions={tasks_create:t('tạo','created'),tasks_update:t('cập nhật','updated'),tasks_complete:t('hoàn tất','completed'),tasks_comment:t('ghi chú ở','commented on'),
  tasks_assign:t('giao lại','reassigned'),tasks_reopen:t('mở lại','reopened'),tasks_archive:t('lưu trữ','archived'),tasks_restore:t('khôi phục','restored')}
async function projPage(top,ref) {
  let item=projects.find(r=>r.ref===ref)
  const page=group('dir-page')
  if(!item){
    top.querySelector('h1').textContent=t('Dự án','Project')
    const wait=dirBusy();main.append(wait)
    try{item=await call('projects_get',{project_ref:ref})}catch(e){
      if(!wait.isConnected)return
      wait.remove();top.querySelector('h1').textContent=t('Không mở được dự án','Project unavailable')
      return main.append(uiEmpty('projects',t('Không tìm thấy dự án','Project unavailable'),t('Dự án đã được gỡ chia sẻ hoặc đường dẫn không đúng.','It may no longer be shared with you, or the link is wrong.'),link(t('Xem tất cả dự án','See all projects'),'#projects')))
    }
    if(!wait.isConnected)return
    wait.remove()
  }
  const p=params(),work=enabled('tasks')&&!item.archived,rows=work?tasks.filter(r=>r.project_ref===item.ref):[]
  const stats=projectStats().get(item.ref)||{done:0,total:0,percent:0,blocked:0,overdue:0,open:0,end:'',people:new Map()}
  const edit=dirLead()&&(admin||!enabled('teams')||teams.some(r=>r.ref===item.team_ref))
  const mayAdd=edit&&work
  dirCrumb(top,'projects',item.name)
  const customer=item.customer_ref&&(enabled('customers')?link(item.customer_name,'#customers?customer='+encodeURIComponent(item.customer_ref)):node('b',item.customer_name))
  const restore=item.archived&&edit&&button(t('Khôi phục','Restore'),()=>change(restore,'projects_restore',{project_ref:item.ref,expected_version:item.version}))
  const report=work&&enabled('reports')&&button(t('Báo cáo riêng','Private report'),()=>projReport(item))
  if(report)report.prepend(icon('files')),report.classList.add('with-icon')
  const menu=edit&&!item.archived&&uiMenu(t('Thao tác khác','More actions'),[[t('Sửa dự án','Edit project'),()=>projEdit(item)],[t('Lưu trữ dự án','Archive project'),()=>dirArchiveConfirm('project',item),'red']])
  uiHead(top,{title:item.name,text:[...(customer?[t('Khách hàng ','Customer '),customer,' · ']:[]),t('Nhóm ','Team ')+item.team_name],actions:[restore,report,menu]})
  const days=stats.end&&Math.round((Date.parse(stats.end)-Date.parse(bDay()))/864e5)
  top.firstChild.prepend(group('dir-chips',item.archived?uiChip(t('Đã lưu trữ','Archived')):work&&dirState(stats),
    stats.end&&uiChip(t('Hạn cuối ','Last due ')+bDate(stats.end)+(days>0?t(' · còn '+days+' ngày',' · '+days+(days===1?' day left':' days left')):days===0?t(' · hôm nay',' · today'):''),days<0?'amber':'','late')))
  if(mayAdd)barAction(button('+ '+t('Thêm việc','Add task'),()=>newTask({project_ref:item.ref}),'primary'))
  const access=dirAdmin()&&!item.archived
  const tabs=[work&&['tasks',labels.tasks,rows.length],['overview',t('Tổng quan','Overview')],enabled('files')&&!item.archived&&['files',t('Tệp','Files')],work&&['activity',t('Hoạt động','Activity')],access&&['access',t('Quyền truy cập','Access')]].filter(Boolean)
  const tab=tabs.some(([key])=>key===p.get('tab'))?p.get('tab'):tabs[0][0],focus=tab==='tasks'?p.get('focus')||'':''
  if(work){
    const count=status=>rows.filter(r=>r.status===status).length
    const metric=(key,label,value,hint,tone)=>uiMetric(label,value,hint,{id:'project-'+key,tone:value?tone:'',pressed:focus===key,onclick:()=>bParam({tab:null,focus:focus===key?null:key})})
    const week=dayShift(bDay(),7),soon=rows.filter(r=>r.open&&dayOf(r)>=bDay()&&dayOf(r)<=week).length
    main.append(group('proj-metrics',uiCard(null,{},node('span',t('Tiến độ chung','Overall progress'),'proj-label'),group('dir-bar proj-bar',uiBar(stats.percent,'',t('Tiến độ','Progress')),node('strong',stats.total?stats.percent+'%':'—')),
      node('small',stats.total?t(stats.done+' / '+stats.total+' việc xong · không tính việc cha',stats.done+' / '+stats.total+' tasks done · parents not counted'):t('Chưa có việc nào','No tasks yet'))),
      metric('doing',statuses.in_progress,count('in_progress'),t(soon+' đến hạn trong 7 ngày',soon+' due in 7 days')),metric('blocked',statuses.blocked,stats.blocked,stats.blocked?rows.find(r=>r.status==='blocked').title:t('Không có việc kẹt','Nothing blocked'),'red'),
      metric('overdue',t('Quá hạn','Overdue'),stats.overdue,stats.overdue?rows.find(r=>r.overdue).title:t('Không có việc trễ','Nothing late'),'amber')))
  }
  main.append(uiTabs(tabs,tab,key=>bParam({tab:key===tabs[0][0]?null:key,focus:null}),t('Mục của dự án','Project sections')),page)
  const brief=uiCard(t('Brief','Brief'),{right:edit&&!item.archived&&button(item.description?t('Sửa','Edit'):t('Viết brief','Write brief'),()=>projBrief(item),'quiet')},
    node('p',item.description||t('Chưa có mô tả cho dự án.','No description yet.'),item.description?'dir-prose':''),node('small',t('Phiên bản ','Version ')+item.version))
  const people=uiCard(t('Người tham gia','People'),{},stats.people.size?dirFaces(stats.people,34):node('p',t('Chưa giao việc cho ai.','Nobody has a task yet.')),
    node('small',t('Người đang có việc trong dự án mà bạn được xem.','People with tasks you can see in this project.')))
  const recent=limit=>projActivity(item,limit)
  if(tab==='tasks')page.append(group('dir-split',projTree(item,rows,focus,mayAdd),group('dir-side',brief,recent(4),people)))
  else if(tab==='files')page.append(projFiles(item))
  else if(tab==='activity')page.append(recent(20))
  else if(tab==='access')page.append(projAccess(item))
  else{
    const near=rows.filter(r=>r.open&&(r.status==='blocked'||r.overdue||dayOf(r)&&dayOf(r)<=dayShift(bDay(),7))).slice(0,8)
    page.append(group('dir-split',group('dir-side',brief,work&&uiCard(t('Cần chú ý và sắp đến hạn','Needs attention and due soon'),{flush:true,right:node('small',near.length)},near.length?group('proj-tree',...near.map(r=>projTask(r,0,new Map()))):node('p',t('Không có việc kẹt, trễ hoặc đến hạn trong 7 ngày tới.','Nothing blocked, late or due in the next 7 days.'),'proj-none'))),
      group('dir-side',people,uiCard(t('Mở nhanh','Quick links'),{},group('dir-links',work&&link(t('Bảng công việc','Task board'),'#work?view=board&project='+encodeURIComponent(item.ref)),work&&link(t('Tiến độ 2 tuần','Two-week timeline'),'#work?view=timeline&project='+encodeURIComponent(item.ref)),
        customer&&enabled('customers')&&link(t('Hồ sơ khách hàng','Customer profile'),'#customers?customer='+encodeURIComponent(item.customer_ref)))))))
  }
}
function projTree(item,rows,focus,mayAdd) {
  const p=params(),hide=p.has('hide'),byDate=p.get('sort')==='due'
  const wanted={doing:r=>r.status==='in_progress',blocked:r=>r.status==='blocked',overdue:r=>r.overdue}[focus]
  const refs=new Set(rows.map(r=>r.ref)),kids=new Map(),after=new Map()
  for(const row of byDate?rows.toSorted((a,b)=>(dayOf(a)||'9').localeCompare(dayOf(b)||'9')):rows){
    const parent=refs.has(row.parent_ref)?row.parent_ref:'';kids.set(parent,[...(kids.get(parent)||[]),row])
  }
  // Keep a parent visible when any task below it matches.
  const keep=row=>(!wanted||wanted(row))&&(!hide||row.open)||(kids.get(row.ref)||[]).some(keep)
  const leaves=row=>{const list=kids.get(row.ref);return list?list.flatMap(leaves):row.status==='cancelled'?[]:[row]}
  const toggle=(id,text,symbol,on,update)=>{const el=button('',()=>bParam(update),'dir-chip');el.id=id;el.append(icon(symbol),node('span',text));el.setAttribute('aria-pressed',String(on));return el}
  const tree=group('proj-tree'),roots=(kids.get('')||[]).filter(keep)
  function draw(row,depth){
    const list=(kids.get(row.ref)||[]).filter(keep)
    if(!kids.has(row.ref))return [projTask(row,depth,after)]
    const all=leaves(row),done=all.filter(r=>r.status==='done').length,body=group('proj-branch',...list.flatMap(r=>draw(r,depth+1)))
    const open=button('',()=>{const shut=open.getAttribute('aria-expanded')==='true';projClosed[shut?'add':'delete'](row.ref);open.setAttribute('aria-expanded',String(!shut));body.hidden=shut},'proj-fold')
    body.id='branch-'+row.ref;body.hidden=projClosed.has(row.ref);open.id='fold-'+row.ref
    open.setAttribute('aria-controls',body.id);open.setAttribute('aria-expanded',String(!body.hidden))
    open.append(icon('down'),node('strong',row.title),node('small',done+' / '+all.length))
    const percent=all.length?Math.round(done*100/all.length):0,view=button('',()=>editTask(row),'proj-edit')
    view.append(icon('edit'));view.setAttribute('aria-label',t('Mở hạng mục ','Open ')+row.title);view.id='task-line-'+row.ref
    const head=group('proj-group',open,group('dir-bar',uiBar(percent),node('strong',all.length?percent+'%':'—')),view)
    head.style.setProperty('--depth',depth)
    return [head,body]
  }
  tree.append(...roots.flatMap(row=>draw(row,0)))
  const card=uiCard(kids.size>1?t('Theo hạng mục','By workstream'):labels.tasks,{flush:true,right:[toggle('project-hide',t('Ẩn việc đã xong','Hide finished'),'check',hide,{hide:hide?null:1}),toggle('project-sort',t('Theo hạn','By due date'),'late',byDate,{sort:byDate?null:'due'})]},
    roots.length?tree:group('proj-none',node('p',rows.length?t('Không có việc nào khớp bộ lọc.','No tasks match these filters.'):mayAdd?t('Thêm việc đầu tiên cho dự án.','Add the first task to this project.'):t('Chưa có việc nào bạn được xem.','No tasks shared with you yet.')),
      rows.length?button(t('Xóa bộ lọc','Clear filters'),()=>bParam({focus:null,hide:null})):mayAdd&&button('+ '+t('Thêm việc','Add task'),()=>newTask({project_ref:item.ref}),'primary')))
  if(rows.length>1)readAll('tasks_handoff',{project_ref:item.ref}).then(list=>{
    for(const row of list)for(const line of tree.querySelectorAll('[data-task]'))if(line.dataset.task===row.ref&&row.prerequisites.length)
      line.querySelector('.proj-name').append(node('small','→ '+t('Sau: ','After: ')+row.prerequisites.map(r=>r.title).join(', ')+(row.more_prerequisites?'…':'')))
  }).catch(()=>{})
  return card
}
function projTask(row,depth) {
  const quick=row.can_update&&row.leaf&&row.open,mark=quick?button('',()=>change(mark,'tasks_complete',{task_ref:row.ref,expected_version:row.version},row.completeKey??=crypto.randomUUID()),'proj-check'):node('span',null,'proj-check')
  if(quick){mark.id='task-complete-'+row.ref;mark.setAttribute('aria-label',t('Hoàn tất ','Complete ')+row.title);mark.title=t('Hoàn tất','Complete')}
  else mark.setAttribute('aria-hidden','true')
  if(row.status==='done'){mark.classList.add('done');mark.append(icon('check'))}
  const name=button(row.title,()=>editTask(row),'proj-open');name.id='task-line-'+row.ref
  const today=row.open&&dueToday(row)&&!row.due_at
  const line=group('proj-task'+(row.status==='done'?' done':''),mark,group('proj-name',name,row.status==='blocked'&&row.blocker&&node('small',row.blocker,'red')),uiStatus(row.status,row.overdue),uiPerson(row.assignee_name),
    node('span',today?t('Hôm nay','Today'):due(row)||'—',row.overdue?'proj-due red':'proj-due'))
  line.dataset.task=row.ref;line.style.setProperty('--depth',depth)
  return line
}
function projActivity(item,limit) {
  const list=node('ul',null,'dir-log'),foot=group('dir-links'),card=uiCard(t('Hoạt động gần đây','Recent activity'),{},list,foot)
  async function load(cursor){
    foot.replaceChildren(dirBusy())
    try{
      const data=await call('projects_activity',{project_ref:item.ref,limit,cursor})
      if(!card.isConnected)return
      for(const row of data.items){
        const task=tasks.find(r=>r.ref===row.task_ref),what=task?button('“'+row.title+'”',()=>editTask(task),'dir-text'):node('span','“'+row.title+'”')
        const change=row.action==='tasks_update'?' · '+statuses[row.status]+(row.status==='in_progress'?' '+row.progress+'%':''):''
        list.append(dirLog(row.name,[node('b',row.name),' '+(projActions[row.action]||t('cập nhật','updated'))+' ',what,change],row.note,bDate(row.created_at,true)))
      }
      foot.replaceChildren(...(!list.childElementCount?[node('p',t('Chưa có cập nhật nào.','No updates yet.'))]:!data.next_cursor?[]:limit>9?[button(t('Xem thêm','Show more'),()=>load(data.next_cursor))]:[link(t('Xem tất cả','View all'),dirHash('projects',{tab:'activity',focus:null}))]))
    }catch(e){if(card.isConnected)foot.replaceChildren(node('p',e.message,'red'),button(t('Thử lại','Retry'),()=>load(cursor)))}
  }
  load();return card
}
function dirLog(name,line,note,when) {
  const text=node('p');text.append(...line)
  const row=node('li');row.append(uiAvatar(name,26),group('',text,note&&node('span',note,'dir-log-note'),node('small',when)))
  return row
}
function projFiles(item) {
  const card=group('dir-side'),open=attachmentButton('project',item)
  if(!open)return card
  open.className='primary';open.textContent=t('Tải lên và tải xuống','Upload and download')
  const show=()=>{open.click();dialog.addEventListener('close',load,{once:true})}
  async function load(){
    try{
      let files=[],before
      do{const data=await call('files_list',{kind:'project',ref:item.ref,limit:100,before});files.push(...data.files);before=data.next}while(before)
      if(!card.isConnected)return
      const act=button(open.textContent,show,'soft')
      card.replaceChildren(files.length?uiCard(t('Tệp của dự án','Project files'),{flush:true,right:act},uiTable([t('Tên tệp','File'),t('Phiên bản','Version'),t('Dung lượng','Size')],files.map(f=>({open:show,id:'file-'+f.file_ref,cells:[f.name,t('Bản ','Version ')+f.version,Math.ceil(f.size/1024).toLocaleString(vi?'vi-VN':'en-GB')+' KiB']})),'2.4fr 1fr 1fr',t('Tệp của dự án','Project files'))):
        uiEmpty('files',t('Chưa có tệp','No files yet'),t('Tệp gắn trực tiếp vào dự án sẽ hiện ở đây. Tệp của từng việc nằm trong việc đó.','Files attached to the project appear here. Task files stay with their task.'),act))
    }catch(e){if(card.isConnected)card.replaceChildren(uiNote('red','',e.message,button(t('Thử lại','Retry'),load)))}
  }
  card.append(dirBusy());load();return card
}
function projAccess(item) {
  const root=group('dir-side'),effect={allow:t('Được xem','Can view'),deny:t('Bị chặn','Blocked')}
  async function load(){
    try{
      const data=await call('access_inspect',{kind:'project',ref:item.ref})
      if(!root.isConnected)return
      const target={kind:'project',ref:data.ref,expected_version:data.version}
      const add=()=>{
        const people=members.map(r=>['user:'+r.ref,r.name+' · '+roles[r.role]]),groups=teams.map(r=>['team:'+r.ref,t('Nhóm ','Team ')+r.name])
        openForm(t('Thêm quyền truy cập','Add an access rule'),[field('who',t('Người hoặc nhóm','Person or team'),[...groups,...people]),field('effect',t('Quyền','Rule'),[['allow',t('Cho xem dự án','Allow viewing')],['deny',t('Chặn truy cập','Block access')]]),
          node('small',t('Chặn được ưu tiên hơn mọi quyền khác. Cho xem không cho phép sửa.','A block wins over every other right. Allowing does not let them edit.'))],
          (v,w)=>{const at=v.who.indexOf(':');return w('access_grant',{...target,subject_type:v.who.slice(0,at),subject_ref:v.who.slice(at+1),effect:v.effect})},t('Lưu quyền','Save rule'))
      }
      const remove=r=>openForm(t('Gỡ quy tắc?','Remove this rule?'),[node('p',r.name+' · '+effect[r.effect]),node('p',t('Quyền theo vai trò và nhóm vẫn áp dụng.','Role and team rights still apply.'))],(_,w)=>w('access_revoke',{...target,subject_type:r.subject_type,subject_ref:r.subject_ref}),t('Gỡ quy tắc','Remove rule'))
      root.replaceChildren(uiNote('blue',t('Ai xem được dự án này','Who can open this project'),t('Chủ công ty, quản trị viên và thành viên nhóm '+item.team_name+'. Thành viên chỉ thấy việc được giao hoặc chia sẻ. Các quy tắc dưới đây bổ sung hoặc chặn thêm.','Owners, admins and members of '+item.team_name+'. Members only see tasks assigned or shared with them. The rules below add or block access.')),
        uiCard(t('Quy tắc riêng','Explicit rules'),{flush:true,right:button('+ '+t('Thêm quyền','Add rule'),add,'soft')},data.items.length?uiTable([t('Người hoặc nhóm','Person or team'),t('Quyền','Rule'),''],data.items.map(r=>{
          const off=button(t('Gỡ','Remove'),()=>remove(r));off.setAttribute('aria-label',t('Gỡ quy tắc của ','Remove the rule for ')+r.name)
          return {cells:[uiTwo(r.name,r.subject_type==='team'?t('Nhóm','Team'):t('Thành viên','Member')),uiChip(effect[r.effect],r.effect==='deny'?'red':'green'),off]}
        }),'2fr 1fr 80px',t('Quy tắc riêng','Explicit rules')):node('p',t('Chưa có quy tắc riêng.','No explicit rules.'),'proj-none')))
    }catch(e){if(root.isConnected)root.replaceChildren(uiNote('red','',e.message,button(t('Thử lại','Retry'),load)))}
  }
  root.append(dirBusy());load();return root
}
async function projReport(item) {
  try{
    const data=await call('reports_render',{project_ref:item.ref,view:'standup',limit:50}),area=node('textarea')
    area.readOnly=true;area.value=data.text;area.rows=14;area.setAttribute('aria-label',t('Nội dung báo cáo','Report text'))
    const copy=button(t('Sao chép báo cáo','Copy report'),async()=>{
      try{await navigator.clipboard.writeText(area.value);copy.textContent=t('Đã sao chép','Copied')}catch{area.select();byId('problem').textContent=t('Nhấn Ctrl hoặc Cmd + C để sao chép.','Press Ctrl or Cmd + C to copy.')}
    },'primary')
    openForm(t('Báo cáo riêng','Private report')+' · '+item.name,[node('p',t('Chỉ bạn thấy báo cáo này, tính từ việc bạn được xem. Nó có tên người và lý do bị kẹt, hãy đọc lại trước khi gửi ra ngoài.','Only you can see this report, built from tasks you can open. It names people and blockers, so review it before sharing outside.')),area],null,undefined,{extra:[copy]})
  }catch(e){notice(e.message,'error')}
}
function projEdit(item) {
  openForm(t('Sửa dự án','Edit project'),[field('name',t('Tên dự án','Project name'),'text',item.name),
    enabled('teams')&&teams.length&&field('team_ref',t('Nhóm','Team'),choices(teams),item.team_ref),
    enabled('customers')&&dirPick('customer_ref',labels.customers,item.customer_ref&&!customers.some(c=>c.ref===item.customer_ref)?[{ref:item.customer_ref,name:item.customer_name},...customers]:customers,item.customer_ref),
    enabled('teams')&&node('small',t('Đổi nhóm sẽ đổi ngay người được xem dự án.','Changing the team changes who can open the project at once.'))],
    (v,w)=>w('projects_update',{project_ref:item.ref,expected_version:item.version,name:v.name,...(v.team_ref&&v.team_ref!==item.team_ref?{team_ref:v.team_ref}:{}),...(enabled('customers')&&(v.customer_ref||null)!==item.customer_ref?{customer_ref:v.customer_ref||null}:{})}))
}
// A stale brief is never overwritten: show the newer text beside the draft and ask again.
function projBrief(item) {
  let version=item.version
  const text=bText('description',t('Mô tả, mục tiêu và phạm vi','Goal, scope and key details'),item.description||'',false),newer=group('dir-side')
  text.lastChild.rows=10
  openForm(t('Brief của dự án','Project brief'),[newer,text],async(v,w)=>{
    try{return await w('projects_update',{project_ref:item.ref,expected_version:version,description:v.description||null})}catch(e){
      if(e.code!=='VERSION_CONFLICT')throw e
      const latest=await call('projects_get',{project_ref:item.ref});version=latest.version
      newer.replaceChildren(uiNote('amber',t('Dự án vừa thay đổi','This project just changed'),t('Đây là bản đang lưu. Xem lại bản nháp bên dưới rồi lưu lần nữa nếu muốn thay thế.','This is the saved version. Review your draft below, then save again to replace it.')),
        node('p',latest.description||t('Bản đang lưu không có mô tả.','The saved version has no description.'),'dir-prose dir-quote'))
      newer.tabIndex=-1;newer.focus();return false
    }
  })
}
`
