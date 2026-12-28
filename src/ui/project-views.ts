// The project directory keeps its filters while the selected project switches task layouts.
export const projectViews = String.raw`
function projLayout(view) {
  return view==='board'||view==='timeline'?view:'list'
}
// The directory already uses view=table. Keep its choice for the breadcrumb.
const projDirectoryLayout=p=>p.get('view')==='table'||p.get('layout')==='table'?'table':null
function projLayoutParams(p,view) {
  return {view:view==='list'?null:view,layout:projDirectoryLayout(p),tab:null}
}
function projShortcuts(item) {
  const p=params()
  const go=(mode,label)=>{
    const el=link(label,dirHash('projects',{project:item.ref,...projLayoutParams(p,mode)}))
    el.prepend(icon(mode))
    return uiNamed(el,item.name)
  }
  return group('proj-shortcuts',go('board','Kanban'),go('timeline',t('Tiến độ Gantt','Timeline / Gantt')))
}
function projRows(tasks,item,active,p) {
  const work=active&&!item.archived,rows=work?tasks.filter(r=>r.project_ref===item.ref):[]
  const byDate=p.get('sort')==='due',hide=p.has('hide'),focus=p.get('focus')
  const match=row=>(!hide||row.open)&&(focus==='doing'?row.status==='in_progress':
    focus==='blocked'?row.status==='blocked':focus==='overdue'?row.overdue:true)
  if(byDate)rows.sort((a,b)=>(dayOf(a)||'9').localeCompare(dayOf(b)||'9'))
  return {work,rows,match,byDate,hide,mode:projLayout(p.get('view'))}
}
function projTasks(page,item,{rows,match,byDate,hide,mode},mayAdd,sidebar) {
  const switcher=uiSeg([['list',t('Danh sách','List'),'list'],['board',t('Bảng Kanban','Kanban board'),'board'],
    ['timeline',t('Tiến độ Gantt','Timeline / Gantt'),'timeline']],mode,
    key=>bParam(projLayoutParams(params(),key)),t('Cách xem công việc','Task layout'),'task-view')
  const toggle=(id,text,symbol,on,update)=>{
    const el=button('',()=>bParam(update),'dir-chip')
    el.id=id;el.append(icon(symbol),node('span',text));el.setAttribute('aria-pressed',String(on))
    return el
  }
  const tools=group('proj-tools',switcher,rows.length&&group('proj-filters',
    toggle('project-hide',t('Ẩn việc đã xong','Hide finished'),'check',hide,{hide:hide?null:1}),
    mode!=='timeline'&&toggle('project-sort',t('Theo hạn','By due date'),'late',byDate,{sort:byDate?null:'due'})))
  page.append(tools)
  const visible=rows.filter(match)
  if(!visible.length){
    const empty=uiCard(null,{},node('p',rows.length?t('Không có việc nào khớp bộ lọc.','No tasks match these filters.'):mayAdd?t('Thêm việc đầu tiên cho dự án.','Add the first task to this project.'):t('Chưa có việc nào bạn được xem.','No tasks shared with you yet.')),
      rows.length?button(t('Xóa bộ lọc','Clear filters'),()=>bParam({focus:null,hide:null})):mayAdd&&button('+ '+t('Thêm việc','Add task'),()=>newTask({project_ref:item.ref}),'primary'))
    page.append(mode==='list'?group('dir-split',empty,sidebar()):empty)
  }else if(mode==='list'){
    page.append(group('dir-split',projTree(item,rows,match),sidebar()))
  }else if(mode==='board'){
    const board=group('proj-board')
    function redraw(){
      const current=board.firstChild,scroll=current?.scrollLeft||0
      const next=dayBoard(visible,redraw,{mayAdd,projectRef:item.ref})
      next.tabIndex=0
      board.replaceChildren(next);next.scrollLeft=scroll
    }
    if(visible.some(r=>r.can_update))page.append(node('small',dayTouch.matches?t('Chạm ⋯ trên thẻ để đổi trạng thái.','Tap ⋯ on a card to change its status.'):
      t('Kéo thẻ để đổi trạng thái hoặc dùng phím cách, mũi tên và Enter.','Drag a card to change its status, or use Space, the arrow keys and Enter.')))
    page.append(board);redraw()
  }else{
    page.append(group('proj-period',node('p',timelineHead().text),timelineSteps()),taskTimeline(visible,{project:true}))
  }
}
`

export const projectViewStyles = String.raw`
.proj-preview{display:grid;grid-template-rows:1fr auto;min-width:0;background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow)}
.proj-preview .dir-card{border:0;box-shadow:none}
.proj-shortcuts,.proj-tools,.proj-filters,.proj-period{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.proj-shortcuts{gap:0 16px}
.proj-shortcuts a{display:inline-flex;align-items:center;gap:6px;min-height:var(--hit);font-size:.8125rem;font-weight:600}
.proj-shortcuts .ui-icon{width:16px;height:16px}
.proj-preview .proj-shortcuts{border-top:1px solid var(--line);margin:0 18px;padding-block:2px}
.proj-tools,.proj-period{justify-content:space-between;gap:12px}
.proj-tools .ui-seg button{min-height:var(--hit)}
.proj-board,.proj-tools,.proj-tools .ui-seg{min-width:0}
.proj-period p{flex:1 1 24rem;font-size:.875rem}
.dir-page:has(>.proj-tools){container:project / inline-size}
@container project (width < 470px){
  .proj-tools .ui-seg{width:100%;display:grid;grid-template-columns:repeat(3,minmax(0,1fr));overflow:visible}
  .proj-tools .ui-seg button{justify-content:center;padding:4px;white-space:normal;line-height:1.3}
  .proj-tools .ui-seg .ui-icon{display:none}
  .proj-board .ui-board{grid-auto-columns:minmax(min(100%,256px),86%);scroll-snap-type:x proximity}
  .proj-board .ui-lane{scroll-snap-align:start}
}
.plan-loose:has(.ui-chip){flex-wrap:wrap}
.plan-loose:has(.ui-chip)>span:nth-child(2){flex:1 1 6rem}
@container project (width < 680px){
 .dir-page .plan-table{--name:clamp(112px,40cqi,164px)}
 .plan-name{padding:8px 10px}.plan-name .ui-avatar{display:none}
 .plan-head>small,.plan-project{padding-inline:10px}
 .plan-line{min-width:790px}
 .plan-legend{justify-content:flex-start}
}
`
