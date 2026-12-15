// Navigation and appearance stay local to the current page. No user or workspace data is persisted.
export const shell = String.raw`
const compactNav=matchMedia('(max-width:880px)')
const moreButton=byId('more-trigger'), accountButton=byId('account-link'), profile=byId('account-panel')
const themeKey='topbxb.theme', root=document.documentElement
let panelOwner
function syncProfile(){
  const company=byId('company')
  company.textContent=me.organization
  const org=company.parentElement
  org.title=t('Đổi công ty','Switch organization')+' · '+me.organization
  org.setAttribute('aria-label',org.title)
  accountButton.disabled=false
  accountButton.setAttribute('aria-label',t('Tài khoản','Account')+' · '+me.name)
  byId('profile-name').textContent=me.name
  byId('profile-context').textContent=(roles[me.role]||me.role)+' · '+me.organization
}
function syncAppearance(value){
  const mode=['dark','light'].includes(value)?value:'system'
  root.dataset.theme=mode
  for(const b of document.querySelectorAll('button[data-mode]')){
    const active=b.dataset.mode===mode
    b.setAttribute('aria-checked',String(active));b.tabIndex=active?0:-1
  }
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
  byId('desktop-appearance').append(appearanceControls())
  byId('compact-appearance').append(appearanceControls())
  if(/Mac|iPhone|iPad/.test(navigator.platform))finderTrigger.querySelector('kbd').textContent='⌘ K'
  for(const trigger of [accountButton,moreButton])trigger.onclick=()=>togglePanel(trigger)
  compactNav.addEventListener('change',()=>closePanels())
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
  window.addEventListener('hashchange',()=>{
    closePanels();closeQuickFinder()
    if(dialog.open&&!save.disabled)dialog.close()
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
  refresh()
}
`
