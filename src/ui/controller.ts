// Served inline so the same page runs on the Worker and the standalone server.
export const controller = String.raw`
const byId = id=>document.getElementById(id), main=byId('main'), dialog=document.querySelector('dialog[aria-labelledby="modal-title"]')
const vi=document.documentElement.lang==='vi', t=(vn,en)=>vi?vn:en
const statuses={
  todo:t('Chưa bắt đầu','To do'),in_progress:t('Đang làm','In progress'),blocked:t('Bị kẹt','Blocked'),
  done:t('Đã xong','Done'),cancelled:t('Đã hủy','Cancelled')
}
const roles={owner:t('Chủ công ty','Owner'),admin:t('Quản trị viên','Admin'),lead:t('Trưởng nhóm','Team lead'),
  member:t('Thành viên','Member'),viewer:t('Chỉ xem','Viewer')}
let me,admin,manager,canEdit,features=[],enabled,teams=[],customers=[],projects=[],members=[],tasks=[],report,schedule
let revision=0,loadedAt=0,ready=false,stale=null,offline=false,shownNotice=null,noticeTimer,startData=JSON.parse(byId('start').textContent)
const labels={
  tasks:t('Công việc','Tasks'),projects:t('Dự án','Projects'),customers:t('Khách hàng','Customers'),
  members:t('Thành viên','Members'),teams:t('Nhóm','Teams'),schedules:t('Nhắc việc','Reminders'),
  files:t('Tệp riêng','Files'),imports:t('Nhập CSV','CSV imports'),exports:t('Xuất CSV','CSV exports'),
  reports:t('Báo cáo','Reports'),dashboards:t('Dashboard','Dashboards'),relations:t('Liên kết','Relationships'),connections:t('Kết nối','Connections'),
  campaigns:t('Chiến dịch','Campaigns'),insights:t('Phân tích','Insights'),payroll:t('Bảng lương','Payroll'),
  goals:t('Mục tiêu','Goals'),recognitions:t('Ghi nhận đóng góp','Contributions'),attendance:t('Chấm công','Attendance'),crm:t('Chăm sóc khách hàng','Customer care'),
  sales:t('Bán hàng','Sales'),finance:t('Tài chính','Finance'),people:t('Nhân sự','People'),calendar:t('Lịch','Calendar')
}
function node(tag,text,cls) {
  const el=document.createElement(tag)
  if(text!=null) el.textContent=String(text)
  if(cls) el.className=cls
  return el
}
function group(cls,...children) {
  const el=node('div',null,cls)
  el.append(...children.filter(Boolean)); return el
}
function link(label,url) {
  const el=node('a',label); el.href=url; return el
}
function icon(key) {
  const ns='http://www.w3.org/2000/svg'
  const svg=document.createElementNS(ns,'svg'),path=document.createElementNS(ns,'path')
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true');svg.classList.add('ui-icon')
  path.setAttribute('d',iconPaths[key]||iconPaths.arrow);svg.append(path)
  return svg
}
function button(label,action,cls='') {
  const add=typeof label==='string'&&label.startsWith('+ ')
  const el=node('button',add?label.slice(2):label,cls); el.type='button'; el.onclick=action
  if(add){el.prepend(icon('progress'));el.classList.add('with-icon')}
  return el
}
// One primary action per page. Omit it when the action is unavailable.
function barAction(control){
  if(control){control.id||='bar-primary';byId('bar-actions').append(control)}
  return control
}
function dismissNotice(){
  clearTimeout(noticeTimer)
  // A dismissed button must not drop the reader at the top of the document.
  if(byId('notice').contains(document.activeElement))main.focus({preventScroll:true})
  byId('notice').hidden=true;shownNotice=null
  byId('notice-text').replaceChildren()
}
// A notice stays until it is dismissed when it reports a problem or asks for a decision.
function notice(text,tone='info',action,hold=tone==='error') {
  const box=byId('notice'),inside=box.contains(document.activeElement)
  clearTimeout(noticeTimer);shownNotice={text,tone,action}
  box.hidden=false;box.dataset.tone=tone
  byId('notice-text').replaceChildren(icon(tone==='success'?'check':tone==='error'?'block':'info'),String(text),...[action].flat().filter(Boolean))
  if(!hold)noticeTimer=setTimeout(dismissNotice,action?8000:6000)
  // Focus follows a repeated problem, and never lands on Undo by itself.
  if(inside)(hold&&box.querySelector('#notice-text button:last-child')||main).focus({preventScroll:true})
}
const lostText=t('Mất kết nối. Kiểm tra mạng rồi thử lại.','Connection lost. Check your network and try again.')
async function call(name,args={},signal,background=false,snapshot=false,webStamp,validate=false) {
  const response=await fetch('/v1/tools/'+name+(validate?'?dry_run=true':''),{
    method:'POST',signal,headers:{'Content-Type':'application/json','Accept-Language':vi?'vi':'en',
      ...(webStamp?{'X-WebMCP':webStamp}:{}),
      ...(snapshot?{'X-Work-Snapshot':'1'}:{}),
      'X-Workspace':document.querySelector('meta[name=workspace]')?.content||''},body:JSON.stringify(args)
  }).catch(()=>{signal?.throwIfAborted();offline=true;throw new TypeError(lostText)})
  if(response.status===401)throw signedOut(background)
  let result
  try{result=await response.json()}catch{
    signal?.throwIfAborted()
    // A proxy can return an empty body after a commit. The caller retains its retry key.
    throw new TypeError(t('Phản hồi bị gián đoạn. Hãy thử lại.','The response was interrupted. Try again.'))
  }
  if(!response.ok || result.error){
    const e=result.error||{}
    if(e.code==='WORKSPACE_CHANGED'){
      clearPersonalProfile()
      if(!background)location.reload()
      throw Object.assign(Error(t('Công ty đã thay đổi.','Organization changed.')),{code:e.code})
    }
    const messages={
      VERSION_CONFLICT:t('Dữ liệu đã thay đổi. Tải lại rồi thử lại.','This changed. Refresh and try again.'),
      FEATURE_DISABLED:t('Tính năng đang tắt. Kiểm tra cài đặt.','This feature is paused. Check settings.'),
      FORBIDDEN:t('Bạn chưa có quyền thực hiện thao tác này.','You don’t have access to this action.'),
      INVALID_INPUT:t('Kiểm tra các trường rồi thử lại.','Check the fields and try again.'),
      NOT_FOUND:t('Không tìm thấy mục phù hợp. Kiểm tra nhóm và quyền truy cập.','Check the selected team and access.'),
      INTERNAL_ERROR:t('TOPBXB gặp lỗi khi xử lý. Thử lại sau ít phút. Mã tra cứu ','TOPBXB could not finish this. Try again in a few minutes. Reference ')+String(result.trace_id||'').slice(0,8)+'.',
      STALE_PREVIEW:t('Dữ liệu vừa thay đổi. Hãy xem trước lại.','The data changed. Review a fresh preview.'),
      DELIVERY_UNKNOWN:t('Đã ghi nhận lời mời nhưng chưa chắc email đã tới. Hỏi người nhận trước khi gửi lại.','The invitation is recorded, but delivery is unclear. Ask the recipient before sending again.'),
      HANDOFF_REQUIRED:t('Hãy bàn giao việc và khách hàng của người này trước.','Hand over this person’s tasks and customers first.'),
      EMAIL_UNDELIVERABLE:t('Không gửi được tới email này. Kiểm tra lại địa chỉ.','This address cannot receive email. Check it and try again.'),
      EMAIL_UNAVAILABLE:t('Chưa cấu hình gửi email. Hãy kiểm tra cài đặt thư.','Email delivery is unavailable. Check the sender settings.')
    }
    if(name==='projects_start'&&e.code==='VERSION_CONFLICT'&&e.details?.[0]?.field==='team_name')
      throw Object.assign(Error(e.message),{code:e.code,field:'team_name',http:response.status})
    const field=e.code==='INVALID_INPUT'&&Array.isArray(e.details)&&e.details[0]?.field
    if(webStamp)throw Object.assign(Error(messages[e.code]||''),{code:e.code,field,http:response.status})
    const fieldLabel=field&&editor.elements.namedItem(field)?.closest?.('label')?.firstChild?.textContent
    if(field&&fieldLabel)throw Object.assign(Error(t('Kiểm tra lại ','Check ')+fieldLabel.toLocaleLowerCase()+'.'),{code:e.code,field})
    // The person saving may act here, but the colleague they chose may not. Say so beside that choice.
    if(['FORBIDDEN','NOT_FOUND'].includes(e.code)&&Array.isArray(e.details)&&e.details[0]?.field&&e.message)throw Object.assign(Error(e.message),{code:e.code,field:e.details[0].field,http:response.status})
    if(e.code==='INVALID_INPUT'&&!field&&e.message&&!Array.isArray(e.details))throw Object.assign(Error(e.message),{code:e.code})
    // Conflicts also cover closed periods and repeated numbers, which only the service can explain.
    throw Object.assign(Error(e.code==='VERSION_CONFLICT'&&e.message||messages[e.code]||e.message||t('Thử lại sau.','Please try again.')),{code:e.code,http:response.status})
  }
  if(snapshot)return {...result.data,workRevision:response.headers.get('X-Work-Snapshot')}
  return result.data
}
// Work that would be lost by leaving: typed fields, a save that was sent, a draft beneath another dialog,
// a quick entry, a file under review, or feedback on a post.
const unsaved=()=>dialog.open?formTried||!!formLeave||formChanged()||!!dialog.querySelector('.csv-panel'):!!byId('brief-feedback')?.value.trim()
// An ended session opens sign-in, except over unsaved work: that stays and explains itself.
function signedOut(stay){
  clearPersonalProfile()
  const draft=unsaved()
  if(!stay&&!draft){keepPlace();location.assign('/login')}
  return Object.assign(Error(draft?t('Phiên đăng nhập đã hết. Đăng nhập ở thẻ mới rồi thử lại, nội dung vẫn còn ở đây.','Your session ended. Sign in from a new tab, then try again. Your text is still here.'):t('Đăng nhập lại.','Sign in again.')),{code:'SIGN_IN_REQUIRED'})
}
// Shows a failure in place, with the way to sign in when that is what it needs.
function signInLink(){const go=link(t('Mở trang đăng nhập','Open sign-in'),'/login');go.target='_blank';return go}
function explain(box,e){box.replaceChildren(e.message,...(e.code==='SIGN_IN_REQUIRED'?[' ',signInLink()]:[]))}
// Signing in again returns the same person to the same page of this tab. Typed search text is never kept.
const placeKey='topbxb.place'
const placeOwner=person=>[document.querySelector('meta[name=workspace]')?.content,person?.member_ref].join('.')
function keepPlace(){
  const p=params();for(const typed of ['q','feature'])p.delete(typed)
  try{if(me)sessionStorage.setItem(placeKey,JSON.stringify([placeOwner(me),'#'+page()+(p.size?'?'+p:'')]))}catch{}
}
function returnToPlace(){
  try{
    const [owner,place]=JSON.parse(sessionStorage.getItem(placeKey)||'[]')
    sessionStorage.removeItem(placeKey)
    if(place&&owner===placeOwner(startData?.person)&&!location.hash)history.replaceState(null,'',place)
  }catch{}
}
function params() { return new URLSearchParams(location.hash.split('?')[1]||'') }
function page() { return location.hash.slice(1).split('?')[0]||'work' }
function setFilter(key,value) {
  const p=params(); if(value) p.set(key,value); else p.delete(key)
  history.replaceState(null,'','#'+page()+(p.size?'?'+p:''))
  syncLanguageLink()
}
function languageHref(code) {
  const query=new URLSearchParams(location.search)
  query.set('lang',code)
  return '?'+query+location.hash
}
function syncLanguageLink() {
  for(const option of document.querySelectorAll('#lang,.set-languages a[lang]'))option.href=languageHref(option.lang)
}
function current() {
  const view=page()
  if(view==='settings')return 'settings'
  return byId('nav-'+view) && !byId('nav-'+view).hidden ? view : 'settings'
}
async function readAll(name,args={},signal,background=false) {
  let items=[],cursor
  do {
    const data=await call(name,{...args,limit:100,cursor},signal,background)
    items.push(...data.items); cursor=data.next_cursor
  } while(cursor)
  return items
}
function refresh() {
  const loaded=refreshWorkspace()
  // Let capable browsers defer discovery without making the visual page wait.
  try{document.modelContext?.waitForToolsUntil?.(loaded.then(()=>webPending))}catch{}
  return loaded
}
async function refreshWorkspace() {
  const stamp=++revision
  syncBarDate()
  stopWebMCP()
  finderTrigger.disabled=true
  main.setAttribute('aria-busy','true')
  offline=false
  try {
    // The page arrives with the first answer, so the shell is ready before the lists load.
    const first=startData;startData=null
    const [person,flags]=first?[first.person,first.flags]:await Promise.all([call('whoami'),call('features_list')])
    if(stamp!==revision)return false
    const active=key=>!flags.items.some(f=>f.feature===key && !f.enabled)
    const identify=()=>{
      me=person; features=flags.items; enabled=active
      admin=['owner','admin'].includes(me.role); manager=admin||me.role==='lead'; canEdit=me.role!=='viewer'
    }
    if(first){identify();syncProfile()}
    const extras=Promise.allSettled(me?pageExtras():[])
    const data=await Promise.all([
      active('teams')?call('teams_list').then(d=>d.items):[],
      active('members')?call('members_find').then(d=>d.items):[],
      active('projects')?readAll('projects_list'):[],
      active('customers')?readAll('customers_find'):[],
      active('tasks')&&active('projects')?readAll('tasks_find'):[],
      active('schedules')?call('schedules_list'):null
    ])
    // The page opens complete instead of growing under the reader. A slow extra never holds it back for long.
    await Promise.race([extras,new Promise(done=>setTimeout(done,500))])
    if(stamp!==revision)return false
    ;[teams,members,projects,customers,tasks,schedule]=data
    report=active('reports')&&active('tasks')&&active('projects')
    identify()
    byId('account').textContent=me.name
    byId('account-role').textContent=roles[me.role]||me.role
    syncProfile()
    syncRail()
    syncDewee()
    byId('nav-work').hidden=!dayQueueRoutes().length
    byId('nav-team').hidden=!active('members')&&!active('teams')
    for(const key of ['customers','projects'])byId('nav-'+key).hidden=!active(key)
    byId('nav-calendar').hidden=!active('calendar')&&(!active('campaigns')||!active('projects'))
    byId('nav-crm').hidden=!active('crm')||!active('customers')
    byId('nav-sales').hidden=!manager||!active('sales')
    byId('nav-finance').hidden=!admin||!active('finance')
    byId('nav-people').hidden=!(active('attendance')||active('payroll')||active('goals'))
    byId('nav-guide').hidden=false
    ready=true
    // A reload replaces the control in use. The same one takes focus again.
    const held=main.contains(document.activeElement)&&document.activeElement.id
    render()
    if(held&&document.activeElement===document.body)byId(held)?.focus({preventScroll:true})
    finderTrigger.disabled=false
    if(finder.open)renderQuickFinder(finderInput.value)
    syncWebMCP()
    // The connection is back: a result that arrived just before it dropped shows again with its Undo.
    // So does an Undo that failed while offline.
    const kept=shownNotice&&shownNotice===stale?.notice?stale:shownNotice?.tone==='error'&&shownNotice.text.includes(lostText)?{undo:shownNotice.action}:null
    if(kept?.saved)notice(kept.saved.text,'success',kept.saved.action)
    else if(kept?.undo)notice(t('Đã có mạng lại.','Back online.'),'info',kept.undo,true)
    else if(kept)dismissNotice()
    loadedAt=Date.now();stale=null
    return true
  } catch(e) {
    if(stamp!==revision)return false
    stopWebMCP()
    // A dropped connection keeps the loaded page in view. Refused access clears it.
    const lost=!e.code||e.http>=500
    if(lost&&loadedAt){
      finderTrigger.disabled=false
      // Something that was saved stays reported as saved, so nobody saves it twice.
      const {saved,undo}=shownNotice&&shownNotice===stale?.notice?stale:shownNotice?.tone==='success'?{saved:shownNotice}:{undo:shownNotice?.action}
      const since=dayClock(loadedAt)+'.',retry=button(t('Thử lại','Retry'),refresh)
      if(saved)notice(saved.text+(/[.!?…]$/.test(saved.text)?'':'.')+(e.message===lostText?t(' Mất kết nối, danh sách đang là lúc ',' Connection lost. The list is from '):t(' Chưa tải lại được, danh sách đang là lúc ',' The list could not reload. It is from '))+since,'info',[saved.action,retry],true)
      else notice(e.message+t(' Đang hiện dữ liệu lúc ',' Showing data from ')+since,'error',[undo,retry])
      stale={notice:shownNotice,saved,undo}
      return false
    }
    // Unsaved work stays. A form explains itself when it is sent, a page says so at once.
    if(e.code==='SIGN_IN_REQUIRED'&&unsaved()){
      finderTrigger.disabled=false
      if(!dialog.open){notice(e.message,'error',signInLink());stale={notice:shownNotice}}
      return false
    }
    loadedAt=0;ready=false
    closePanels();closeQuickFinder()
    clearPersonalProfile()
    me=null;teams=[];customers=[];projects=[];members=[];tasks=[]
    syncDewee()
    if(!lost)for(const a of document.querySelectorAll('nav a'))a.hidden=a.id!=='nav-settings'
    byId('bar-actions').replaceChildren()
    const title=node('h1',t('Chưa thể tải dữ liệu','Could not load your workspace'));title.tabIndex=-1
    main.replaceChildren(group('top',group('',title)),uiEmpty('block',lost?t('Mất liên lạc với TOPBXB','TOPBXB is out of reach'):t('Không mở được công ty này','This organization could not open'),
      lost?e.message+t(' Trang tự thử lại khi có mạng.',' The page tries again when you are back online.'):e.message,
      button(t('Thử lại','Retry'),refresh,'primary'),!lost&&link(t('Đổi công ty','Switch organization'),'/organizations?manage=1')))
    return false
  } finally {if(stamp===revision)main.removeAttribute('aria-busy')}
}
function syncBarDate(){
  const today=new Intl.DateTimeFormat(vi?'vi-VN':'en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date())
  byId('bar-date').replaceChildren(today,node('span',' · '+t('Giờ Việt Nam','Vietnam time'),'date-zone'))
}
// A link to a paused or restricted area explains itself instead of opening another page.
function renderUnavailable(key){
  const name=byId('nav-'+key).textContent.trim(),restricted=key==='sales'&&!manager||key==='finance'&&!admin
  for(const a of document.querySelectorAll('nav a'))a.removeAttribute('aria-current')
  syncLanguageLink()
  document.title=name+' · TOPBXB'
  main.dataset.view='unavailable'
  syncBarDate()
  byId('bar-actions').replaceChildren()
  const title=node('h1',name)
  title.tabIndex=-1
  main.replaceChildren(group('top',group('',title)),restricted
    ?uiEmpty('lock',t('Vai trò của bạn không mở được trang này','Your role cannot open this page'),t('Hãy nhờ chủ công ty hoặc quản trị viên nếu bạn cần xem.','Ask the owner or an administrator if you need access.'),link(t('Về trang chính','Go to your main page'),'/app'))
    :uiEmpty('block',t('Tính năng này đang tạm dừng','This feature is paused'),t('Dữ liệu vẫn được giữ và sẽ hiện lại khi quản trị viên bật tính năng.','Your data is kept and returns when an administrator turns the feature on.'),
      dirAdmin()&&link(t('Mở tính năng đang tạm dừng','Open paused features'),'#settings?state=paused')))
}
// A mistyped or outdated address says so instead of opening another page.
function renderMissing(){
  for(const a of document.querySelectorAll('nav a'))a.removeAttribute('aria-current')
  syncLanguageLink()
  const title=node('h1',t('Không tìm thấy trang','Page not found'));title.tabIndex=-1
  document.title=title.textContent+' · TOPBXB'
  main.dataset.view='missing'
  byId('more-trigger').classList.remove('here')
  syncBarDate()
  byId('bar-actions').replaceChildren()
  main.replaceChildren(group('top',group('',title)),uiEmpty('search',t('Đường dẫn này không mở trang nào','This address does not open a page'),
    t('Có thể đường dẫn đã cũ hoặc bị gõ thiếu. Dữ liệu của bạn không thay đổi.','It may be outdated or incomplete. Your data is unchanged.'),
    button(t('Về trang chính','Go to the main page'),()=>{location.hash='#'+(byId('nav-work').hidden?'settings':'work')},'primary'),button(t('Tìm nhanh','Quick find'),()=>openQuickFinder())))
}
function render() {
  // Lists that have not arrived must never look empty.
  if(!me||!ready)return
  if(dwBox&&!dwBox.hidden)dwContext()
  if(!byId('nav-'+page())?.href)return renderMissing()
  if(location.hash&&byId('nav-'+page())?.hidden&&page()!=='work')return renderUnavailable(page())
  const view=current()
  for(const a of document.querySelectorAll('nav a')) {
    if(a.id==='nav-'+view)a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current')
  }
  syncLanguageLink()
  const label=byId('nav-'+view).textContent.trim()
  document.title=label+' · TOPBXB'
  const businessRoutes=['calendar','crm','sales','finance','people']
  const more=businessRoutes.includes(view)||['settings','guide'].includes(view)
  byId('more-trigger').classList.toggle('here',more)
  byId('more-trigger').setAttribute('aria-label',byId('more-trigger').textContent.trim()+(more?' · '+label:''))
  main.dataset.view=view
  main.replaceChildren()
  syncBarDate()
  // Pages put the one primary action in the bar. It becomes a floating button on a phone.
  byId('bar-actions').replaceChildren()
  const title=node('h1',label)
  title.tabIndex=-1
  const top=group('top',group('',title))
  main.append(top)
  if(view==='work')workView(top)
  else if(view==='settings')settingsView()
  else if(view==='guide')guideView(top)
  else if(businessRoutes.includes(view))businessView(view,top)
  else directory(view,top)
  helpRendered()
}
`
