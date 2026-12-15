// Served inline so the same page runs on the Worker and the standalone server.
export const controller = String.raw`
const byId = id=>document.getElementById(id), main=byId('main'), dialog=document.querySelector('dialog[aria-labelledby="modal-title"]')
const vi=document.documentElement.lang==='vi', t=(vn,en)=>vi?vn:en
const statuses={
  todo:t('Chờ làm','To do'),in_progress:t('Đang làm','In progress'),blocked:t('Bị kẹt','Blocked'),
  done:t('Hoàn tất','Done'),cancelled:t('Đã hủy','Cancelled')
}
const roles={owner:t('Chủ công ty','Owner'),admin:t('Quản trị viên','Admin'),lead:t('Trưởng nhóm','Team lead'),
  member:t('Thành viên','Member'),viewer:t('Chỉ xem','Viewer')}
let me,admin,manager,canEdit,features=[],enabled,teams=[],customers=[],projects=[],members=[],tasks=[],report,schedule
let revision=0,noticeTimer
const labels={
  tasks:t('Công việc','Tasks'),projects:t('Dự án','Projects'),customers:t('Khách hàng','Customers'),
  members:t('Thành viên','Members'),teams:t('Nhóm','Teams'),schedules:t('Nhắc việc','Reminders'),
  files:t('Tệp riêng','Files'),imports:t('Nhập CSV','CSV imports'),exports:t('Xuất CSV','CSV exports'),
  reports:t('Báo cáo','Reports'),relations:t('Liên kết','Relationships'),connections:t('Kết nối','Connections'),
  campaigns:t('Chiến dịch','Campaigns'),insights:t('Phân tích','Insights'),payroll:t('Bảng lương','Payroll'),
  goals:t('Mục tiêu','Goals'),attendance:t('Chấm công','Attendance'),crm:t('Chăm sóc khách hàng','Customer care'),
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
function button(label,action,cls='') {
  const el=node('button',label,cls); el.type='button'; el.onclick=action; return el
}
function notice(text) {
  const box=byId('notice')
  box.hidden=false; box.textContent=text
  clearTimeout(noticeTimer); noticeTimer=setTimeout(()=>box.hidden=true,4500)
}
async function call(name,args={}) {
  const response=await fetch('/v1/tools/'+name,{
    method:'POST',headers:{'Content-Type':'application/json','Accept-Language':vi?'vi':'en',
      'X-Workspace':document.querySelector('meta[name=workspace]')?.content||''},body:JSON.stringify(args)
  }).catch(()=>{throw new TypeError(t('Mất kết nối. Kiểm tra mạng rồi thử lại.','Connection lost. Check your network and try again.'))})
  if(response.status===401){location.assign('/login'); throw Error(t('Đăng nhập lại.','Sign in again.'))}
  let result
  try{result=await response.json()}catch{
    // A proxy can return an empty body after a commit. The caller retains its retry key.
    throw new TypeError(t('Phản hồi bị gián đoạn. Hãy thử lại.','The response was interrupted. Try again.'))
  }
  if(!response.ok || result.error){
    const e=result.error||{}
    if(e.code==='WORKSPACE_CHANGED'){location.reload();throw Error(t('Công ty đã thay đổi.','Organization changed.'))}
    const messages={
      VERSION_CONFLICT:t('Dữ liệu đã thay đổi. Tải lại rồi thử lại.','This changed. Refresh and try again.'),
      FEATURE_DISABLED:t('Tính năng đang tắt. Kiểm tra cài đặt.','This feature is paused. Check settings.'),
      FORBIDDEN:t('Bạn chưa có quyền thực hiện thao tác này.','You don’t have access to this action.'),
      INVALID_INPUT:t('Kiểm tra các trường rồi thử lại.','Check the fields and try again.'),
      NOT_FOUND:t('Không tìm thấy mục phù hợp. Kiểm tra nhóm và quyền truy cập.','Check the selected team and access.'),
      EMAIL_UNAVAILABLE:t('Chưa cấu hình gửi email. Hãy kiểm tra cài đặt thư.','Email delivery is unavailable. Check the sender settings.')
    }
    const field=e.code==='INVALID_INPUT'&&Array.isArray(e.details)&&e.details[0]?.field
    const name=field&&editor.elements.namedItem(field)?.closest?.('label')?.firstChild?.textContent
    if(field&&name)throw Object.assign(Error(t('Kiểm tra lại ','Check ')+name.toLocaleLowerCase()+'.'),{code:e.code})
    if(e.code==='INVALID_INPUT'&&!field&&e.message&&!Array.isArray(e.details))throw Object.assign(Error(e.message),{code:e.code})
    throw Object.assign(Error(messages[e.code]||e.message||t('Thử lại sau.','Please try again.')),{code:e.code})
  }
  return result.data
}
function params() { return new URLSearchParams(location.hash.split('?')[1]||'') }
function page() { return location.hash.slice(1).split('?')[0]||'work' }
function setFilter(key,value) {
  const p=params(); if(value) p.set(key,value); else p.delete(key)
  history.replaceState(null,'','#'+page()+(p.size?'?'+p:''))
  syncLanguageLink()
}
function syncLanguageLink() {
  const lang=byId('lang')
  if(lang)lang.href='?lang='+(vi?'en':'vi')+location.hash
}
function current() {
  const view=page()
  if(view==='settings')return 'settings'
  return byId('nav-'+view) && !byId('nav-'+view).hidden ? view : 'settings'
}
async function readAll(name,args={}) {
  let items=[],cursor
  do {
    const data=await call(name,{...args,limit:100,cursor})
    items.push(...data.items); cursor=data.next_cursor
  } while(cursor)
  return items
}
async function refresh() {
  const stamp=++revision
  main.setAttribute('aria-busy','true')
  try {
    const [person,flags]=await Promise.all([call('whoami'),call('features_list')])
    if(stamp!==revision)return
    const active=key=>!flags.items.some(f=>f.feature===key && !f.enabled)
    const data=await Promise.all([
      active('teams')?call('teams_list').then(d=>d.items):[],
      active('members')?call('members_find').then(d=>d.items):[],
      active('projects')?readAll('projects_list'):[],
      active('customers')?readAll('customers_find'):[],
      active('tasks')&&active('projects')?readAll('tasks_find'):[],
      active('schedules')?call('schedules_list'):null
    ])
    if(stamp!==revision)return
    ;[teams,members,projects,customers,tasks,schedule]=data
    report=active('reports')&&active('tasks')&&active('projects')
    me=person; features=flags.items; enabled=active
    admin=['owner','admin'].includes(me.role); manager=admin||me.role==='lead'; canEdit=me.role!=='viewer'
    byId('account').textContent=me.name
    byId('account-role').textContent=roles[me.role]||me.role
    byId('account-avatar').textContent=me.name.split(/\s+/).filter(Boolean).slice(0,2).map(name=>name[0]).join('').toLocaleUpperCase()||'•'
    byId('account-link').setAttribute('aria-label',t('Mở cài đặt tài khoản của '+me.name,'Open account settings for '+me.name))
    byId('company').textContent=me.organization
    byId('nav-work').hidden=!dayQueueRoutes().length
    byId('nav-team').hidden=!active('members')&&!active('teams')
    for(const key of ['customers','projects'])byId('nav-'+key).hidden=!active(key)
    byId('nav-calendar').hidden=!active('calendar')&&(!active('campaigns')||!active('projects'))
    byId('nav-crm').hidden=!active('crm')||!active('customers')
    byId('nav-sales').hidden=!manager||!active('sales')
    byId('nav-finance').hidden=!admin||!active('finance')
    byId('nav-people').hidden=!(active('attendance')||active('payroll')||active('goals'))
    render()
  } catch(e) {
    if(stamp!==revision)return
    me=null
    main.replaceChildren(group('empty',node('h1',t('Chưa thể tải dữ liệu','Could not load your workspace')),
      node('p',e.message),button(t('Thử lại','Retry'),refresh,'primary')))
  } finally {if(stamp===revision)main.removeAttribute('aria-busy')}
}
function render() {
  if(!me)return
  const view=current()
  for(const a of document.querySelectorAll('nav a')) {
    if(a.id==='nav-'+view)a.setAttribute('aria-current','page'); else a.removeAttribute('aria-current')
  }
  const accountLink=byId('account-link')
  if(accountLink){
    if(view==='settings')accountLink.setAttribute('aria-current','page'); else accountLink.removeAttribute('aria-current')
  }
  syncLanguageLink()
  document.title=byId('nav-'+view).textContent+' · TOPBXB'
  const businessRoutes=['calendar','crm','sales','finance','people']
  const more= document.querySelector('.nav-more')
  if(more){
    more.open=!compactNav.matches&&(businessRoutes.includes(view)||view==='settings')
    more.classList.toggle('here',businessRoutes.includes(view)||view==='settings')
    const summary=more.querySelector('summary')
    if(summary){
      if(more.classList.contains('here'))summary.setAttribute('aria-current','page')
      else summary.removeAttribute('aria-current')
    }
  }
  main.replaceChildren()
  const today=new Intl.DateTimeFormat(vi?'vi-VN':'en-GB',{weekday:'long',day:'numeric',month:'long',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date())
  const title=node('h1',byId('nav-'+view).textContent)
  const top=group('top',group('',node('small',today,'date'),title))
  main.append(top)
  if(view==='work')workView(top)
  else if(view==='settings')settingsView()
  else if(businessRoutes.includes(view))businessView(view,top)
  else directory(view,top)
}
const compactNav=matchMedia('(max-width:880px)')
function start() {
  const menu=document.querySelector('.nav-more')
  compactNav.addEventListener('change',()=>{menu.open=!compactNav.matches&&menu.classList.contains('here')})
  document.addEventListener('click',e=>{
    if(compactNav.matches&&(!menu.contains(e.target)||e.target.closest('a')))menu.open=false
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&menu.open&&!dialog.open&&compactNav.matches){menu.open=false;menu.querySelector('summary').focus()}
  })
  bindQuickFinder()
  window.addEventListener('hashchange',()=>{dialog.close();closeQuickFinder();render();window.scrollTo(0,0)})
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
  document.addEventListener('keydown',e=>{
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!dialog.open){
      e.preventDefault(); openQuickFinder()
    }
  })
  refresh()
}
`
