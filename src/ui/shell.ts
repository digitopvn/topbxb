// Navigation and appearance stay local to the current page. No workspace data is persisted.
export const shell = String.raw`
const compactNav=matchMedia('(max-width:880px)')
const moreButton=byId('more-trigger'), accountButton=byId('account-link'), profile=byId('account-panel')
const themeKey='topbxb.theme', root=document.documentElement
let panelOwner
const modeLabels={light:t('Sáng','Light'),dark:t('Tối','Dark'),system:t('Hệ thống','System')}
function syncProfile(){
  byId('company').textContent=me.organization
  document.querySelector('.sheet-org').textContent=me.organization
  byId('org-role').textContent=roles[me.role]||me.role
  byId('org-mark').replaceChildren(uiAvatar(me.organization,30))
  const org=byId('company').closest('a')
  org.title=t('Đổi công ty','Switch organization')+' · '+me.organization
  uiNamed(org,t('Đổi công ty','Switch organization'))
  byId('account-avatar').replaceChildren(uiAvatar(me.name,32))
  accountButton.disabled=false
  byId('profile-name').textContent=me.name
  byId('profile-context').textContent=(roles[me.role]||me.role)+' · '+me.organization
  syncAppearance(root.dataset.theme)
  syncPersonalProfile()
}
// Counts and the reminder card repeat what the signed-in person can already open.
function syncRail(){
  const due=tasks.filter(r=>r.open&&r.assignee_ref===me.member_ref&&(r.overdue||dueToday(r))).length
  const work=byId('nav-work')
  if(due){work.dataset.count=due;work.setAttribute('aria-label',work.textContent.trim()+', '+due+t(' việc của bạn cần xong',' of your tasks due'))}
  else{delete work.dataset.count;work.removeAttribute('aria-label')}
  const card=byId('rail-reminder'),plan=schedule?.schedule
  card.hidden=!schedule||!canEdit
  if(card.hidden)return
  const via=channelLabel[schedule.destination?.effective]
  byId('rail-reminder-state').textContent=schedule.active&&plan?plan.brief_at+t(' mỗi sáng',' every morning')+(via&&schedule.destination.effective!=='unavailable'?t(' qua ',' by ')+via:''):plan?t('Đang tạm dừng','Paused'):t('Chưa bật','Off')
}
function syncAppearance(value){
  const mode=['dark','light'].includes(value)?value:'system'
  // The phone's status bar follows the chosen mode, not only the system one.
  for(const el of document.querySelectorAll('meta[name=theme-color]'))el.content=(mode==='system'?el.media.includes('dark'):mode==='dark')?'#0c1210':'#f3f6f4'
  root.dataset.theme=mode
  dwChatTheme(dwBox?.querySelector('dewee-chat'))
  byId('account-role').textContent=(vi?'Tiếng Việt':'English')+' · '+modeLabels[mode]
  for(const b of document.querySelectorAll('button[data-mode]')){
    const active=b.dataset.mode===mode
    b.setAttribute('aria-checked',String(active));b.tabIndex=active?0:-1
  }
  uiNamed(accountButton,t('Tài khoản','Account'))
}
function appearanceControls(){
  const selected=root.dataset.theme||'system'
  const modes=[['light',t('Sáng','Light')],['dark',t('Tối','Dark')],['system',t('Hệ thống','System')]]
  const controls=group('appearance')
  controls.setAttribute('role','radiogroup');controls.setAttribute('aria-label',t('Giao diện','Appearance'))
  for(const [mode,label] of modes){
    const option=button('',()=>{
      syncAppearance(mode)
      try{localStorage.setItem(themeKey,mode)}catch{}
    })
    option.dataset.mode=mode;option.title=label
    option.setAttribute('role','radio');option.setAttribute('aria-label',label)
    option.setAttribute('aria-checked',String(mode===selected));option.tabIndex=mode===selected?0:-1
    option.append(icon(mode),node('span',label));controls.append(option)
  }
  controls.onkeydown=e=>{
    const index=Array.from(controls.children).indexOf(e.target)
    const offset={ArrowRight:1,ArrowDown:1,ArrowLeft:-1,ArrowUp:-1,Home:-index,End:2-index}[e.key]
    if(offset===undefined||index<0)return
    e.preventDefault()
    const b=controls.children[(index+offset+3)%3]
    b.focus();b.click()
  }
  return controls
}
// On a phone the operations links open as a bottom sheet with the same appearance, organization and language choices.
function buildMoreSheet(){
  const sheet=byId('nav-more-list')
  const about={calendar:t('Lịch hẹn và nội dung','Appointments and content'),crm:t('Hẹn gọi lại, lịch sử','Follow-ups and history'),sales:t('Cơ hội, báo giá, đơn hàng','Deals, quotes and orders'),
    finance:t('Thu chi, hóa đơn','Cash and invoices'),people:t('Chấm công, mục tiêu','Attendance and goals'),settings:t('Tính năng, nhắc việc','Features and reminders'),guide:t('Cách dùng từng trang, có hình và nút làm thử','How each page works, with pictures')}
  for(const [key,text] of Object.entries(about))byId('nav-'+key).dataset.about=text
  const shut=button('',()=>closePanels(true))
  shut.append(icon('close'));shut.setAttribute('aria-label',t('Đóng','Close'))
  const org=link('','/organizations?manage=1'),lang=button('',()=>byId('lang').click(),'sheet-row')
  org.className='sheet-row';org.append(icon('swap'),node('span',t('Đổi công ty','Switch organization')),node('small',null,'sheet-org'))
  lang.lang=vi?'en':'vi';lang.append(icon('language'),node('span',vi?'English':'Tiếng Việt'))
  sheet.prepend(group('sheet-head',node('h2',t('Nghiệp vụ','Operations')),shut))
  sheet.append(group('sheet-foot',node('small',t('Giao diện','Appearance')),appearanceControls(),org,lang))
  // A press on the backdrop lands on the wrapper that draws it.
  sheet.parentElement.addEventListener('click',e=>{if(e.target===sheet.parentElement)closePanels(true)})
}
function closePanels(restore=false){
  const trigger=panelOwner
  panelOwner=null
  if(!trigger)return
  trigger.setAttribute('aria-expanded','false')
  if(trigger===accountButton)profile.hidden=true
  if(restore)trigger.focus({preventScroll:true})
}
function togglePanel(trigger){
  const closing=trigger===panelOwner
  closePanels(closing)
  if(closing)return
  trigger.setAttribute('aria-expanded','true')
  panelOwner=trigger
  const panel=byId(trigger.getAttribute('aria-controls'))
  panel.hidden=false
  const choices=Array.from(panel.querySelectorAll('button[aria-checked=true],a:not([hidden])')).filter(el=>el.getClientRects().length)
  const selected=choices.find(el=>el.hasAttribute('aria-current'))||choices[0]
  selected?.focus({preventScroll:true})
}
function bindNavigation(){
  byId('compact-appearance').append(appearanceControls())
  buildMoreSheet()
  if(/Mac|iPhone|iPad/.test(navigator.platform))finderTrigger.querySelector('kbd').textContent='⌘ K'
  for(const trigger of [accountButton,moreButton])trigger.onclick=()=>togglePanel(trigger)
  // Keep keyboard order equal to the visual order, which differs between the rail and the phone bar.
  const placeBar=()=>{
    const bar=document.querySelector('.bar'),rail=document.querySelector('.rail'),footer=rail.querySelector('footer')
    if(compactNav.matches)rail.querySelector('.org').after(bar,footer)
    else{document.querySelector('.stage').prepend(bar);rail.append(footer)}
  }
  placeBar()
  compactNav.addEventListener('change',()=>{closePanels();placeBar()})
  document.querySelector('.skip').onclick=e=>{e.preventDefault();main.focus()}
  document.addEventListener('click',e=>{
    if(panelOwner&&(e.target.closest('a')||!panelOwner.parentElement.contains(e.target)))closePanels()
    if(e.target.closest('a[href="#'+current()+'"]')&&location.hash==='#'+current()){
      main.querySelector('h1')?.focus({preventScroll:true})
      window.scrollTo(0,0)
    }
  })
  document.addEventListener('focusin',e=>{
    if(panelOwner&&!panelOwner.parentElement.contains(e.target))closePanels()
  })
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&panelOwner){e.preventDefault();closePanels(true)}
    if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='k'&&!dialog.open){
      e.preventDefault();closePanels(true);openQuickFinder()
    }
  })
  window.addEventListener('storage',e=>{
    if(e.key===themeKey||e.key===null)syncAppearance(e.newValue)
  })
}
function start() {
  bindNavigation()
  bindQuickFinder()
  byId('notice').querySelector('button').onclick=dismissNotice
  window.addEventListener('hashchange',e=>{
    closePanels();closeQuickFinder()
    if(dialog.open&&!save.disabled){
      // Going back must not drop a draft: stay on the page and ask once.
      if(formLeave||formChanged()&&!formArmed){history.pushState(null,'',e.oldURL);closeForm();return}
      dialog.close()
    }
    if(!me){refresh();return}
    render()
    const control=location.hash===returnControl?.hash&&byId(returnControl.id)
    returnControl=null
    if(control?.isConnected){
      control.focus({preventScroll:true})
      control.scrollIntoView({block:'nearest'})
      return
    }
    window.scrollTo(0,0)
    main.querySelector('h1')?.focus({preventScroll:true})
  })
  window.addEventListener('pagehide',()=>{revision++;stopWebMCP()})
  window.addEventListener('pageshow',e=>{if(e.persisted)refresh()})
  // Nothing reloads under someone who is writing. They reload when they finish.
  window.addEventListener('online',()=>{
    if(!me)return refresh()
    if(!stale&&!offline)return
    const writing=main.querySelector('textarea:focus')
    if(writing)writing.addEventListener('blur',()=>setTimeout(()=>{if(stale||offline)refresh()},600),{once:true})
    else refresh()
  })
  returnToPlace()
  refresh()
}
`
