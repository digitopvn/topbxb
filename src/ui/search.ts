export const quickFinder = String.raw`
const finder=byId('finder'),finderInput=byId('finder-input'),finderResults=byId('finder-results'),finderStatus=byId('finder-status'),finderTrigger=byId('finder-trigger')
let finderReturnFocus=finderTrigger,finderMatches=[],finderActive=-1
const finderAllowed=key=>typeof enabled==='function'&&enabled(key)
const finderText=value=>dayFold(value)
function finderScore(target,query){
  if(!query)return target.priority||0
  const hay=finderText(target.label+' '+target.hint),needle=finderText(query)
  if(finderText(target.label)===needle)return 1000
  if(hay.startsWith(needle))return 800-needle.length
  const at=hay.indexOf(needle)
  if(at>=0)return 600-at
  let cursor=0,score=0
  for(const char of needle){const next=hay.indexOf(char,cursor);if(next<0)return -1;score+=next===cursor?8:1;cursor=next+1}
  return 300+Math.min(150,score)
}
function finderEntity(rows,kind,labelOf,runOf){
  return (rows||[]).filter(row=>labelOf(row)).map(row=>({
    label:labelOf(row),hint:kind==='tasks'?[row.project_name,statuses[row.status]].filter(Boolean).join(' · '):labels[kind],kind,priority:80,run:()=>runOf(row)
  }))
}
function finderGlyph(kind){
  return icon(({action:'progress',tasks:'work',members:'people',teams:'team',handoffs:'arrow',clients:'crm',content:'files',invoices:'finance'})[kind]||kind)
}
function getQuickFinderTargets(){
  const destinations=[...document.querySelectorAll('nav a[id^="nav-"]')]
    .filter(a=>!a.hidden&&a.textContent.trim())
    .map(a=>({label:a.textContent.trim(),hint:t('Trang','Page'),kind:a.id.slice(4),priority:500,run:()=>{location.hash=a.getAttribute('href').slice(1)}}))
  for(const [key,label,tool] of dayQueueRoutes()){
    if(tool)destinations.push({label,hint:byId('nav-work').textContent,kind:key,priority:460,run:()=>{location.hash='#work?queue='+key}})
  }
  const actions=[]
  const mayWrite=me.scopes.includes('work:write')
  const addAction=(label,hint,run)=>actions.push({label,hint,kind:'action',priority:560,run})
  if(manager&&mayWrite&&finderAllowed('tasks')&&finderAllowed('projects')&&projects.length)addAction(t('Tạo công việc','New task'),labels.tasks,newTask)
  if(manager&&mayWrite&&finderAllowed('projects')&&teams.length)addAction(t('Tạo dự án','New project'),labels.projects,newProject)
  if(manager&&mayWrite&&finderAllowed('customers'))addAction(t('Thêm khách hàng','Add customer'),labels.customers,newCustomer)
  if(dirAdmin()&&finderAllowed('teams'))addAction(t('Tạo nhóm','Create team'),labels.teams,newTeam)
  if(dirAdmin()&&finderAllowed('members'))addAction(t('Mời thành viên','Invite teammate'),labels.members,invite)
  if(canEdit&&mayWrite&&finderAllowed('schedules'))addAction(t('Nhắc việc cá nhân','Personal reminders'),labels.schedules,chooseSchedule)
  const entities=[
    ...finderEntity(tasks,'tasks',row=>row.title,row=>editTask(row)),
    ...finderEntity(projects,'projects',row=>row.name,row=>{location.hash=finderAllowed('tasks')?'#work?project='+encodeURIComponent(row.ref)+'&view=board':'#projects?project='+encodeURIComponent(row.ref)}),
    ...finderEntity(customers,'customers',row=>row.name,row=>{location.hash='#customers?q='+encodeURIComponent(row.name)}),
    ...finderEntity(teams,'teams',row=>row.name,row=>{location.hash='#team?q='+encodeURIComponent(row.name)}),
    ...finderEntity(members,'members',row=>row.name,row=>{location.hash='#team?member='+encodeURIComponent(row.ref)})
  ]
  return [...actions,...destinations,...entities]
}
function renderQuickFinder(query=''){
  if(!finderResults)return
  const scored=getQuickFinderTargets().map(target=>({...target,score:finderScore(target,query)})).filter(target=>target.score>=0)
  scored.sort((a,b)=>b.score-a.score||a.label.localeCompare(b.label,vi?'vi':'en'))
  finderResults.scrollTop=0
  finderMatches=scored.slice(0,30);finderActive=finderMatches.length?Math.min(Math.max(finderActive,0),finderMatches.length-1):-1
  finderResults.replaceChildren()
  if(!finderMatches.length){
    finderStatus.className='finder-empty'
    finderResults.removeAttribute('aria-activedescendant');finderInput.removeAttribute('aria-activedescendant')
    if(finderStatus)finderStatus.textContent=query?t('Không tìm thấy kết quả. Thử một phần tên hoặc bỏ dấu.','No matches. Try a shorter name or leave out accents.'):t('Không có mục nào để mở.','Nothing available to open.')
    return
  }
  finderStatus.className='sr-only'
  finderMatches.forEach((target,index)=>{
    const result=button('',()=>selectQuickFinder(index),'finder-result')
    result.id='finder-result-'+index;result.tabIndex=-1;result.setAttribute('role','option');result.setAttribute('aria-selected',String(index===finderActive))
    result.append(group('finder-result__icon',finderGlyph(target.kind)),
      group('finder-result__copy',node('strong',target.label),node('small',target.hint)),icon('next'))
    finderResults.append(result)
  })
  if(finderActive>=0){
    const active=byId('finder-result-'+finderActive)
    finderResults.setAttribute('aria-activedescendant',active.id)
    finderInput.setAttribute('aria-activedescendant',active.id)
    active.scrollIntoView({block:'nearest'})
  }
  if(finderStatus)finderStatus.textContent=t(finderMatches.length+' kết quả.',''+finderMatches.length+' result'+(finderMatches.length===1?'':'s')+'.')
}
function setQuickFinderActive(index){
  if(!finderMatches.length)return
  finderActive=(index+finderMatches.length)%finderMatches.length
  finderMatches.forEach((_,i)=>byId('finder-result-'+i)?.setAttribute('aria-selected',String(i===finderActive)))
  const active=byId('finder-result-'+finderActive)
  finderResults.setAttribute('aria-activedescendant',active.id);finderInput.setAttribute('aria-activedescendant',active.id);active.scrollIntoView({block:'nearest'})
}
function selectQuickFinder(index=finderActive){
  const target=finderMatches[index];if(!target)return
  const previous=location.hash
  closeQuickFinder();target.run()
  if(!dialog.open&&location.hash===previous)main.querySelector('h1')?.focus()
}
function closeQuickFinder(){
  if(!finder?.open)return
  finder.close();finderTrigger?.setAttribute('aria-expanded','false');finderInput.setAttribute('aria-expanded','false');finderInput.removeAttribute('aria-activedescendant');finderResults.removeAttribute('aria-activedescendant');finderInput.value='';finderMatches=[];finderActive=-1
  finderResults.replaceChildren();finderStatus.textContent=''
  const restore=finderReturnFocus?.isConnected&&finderReturnFocus!==document.body?finderReturnFocus:finderTrigger
  restore?.focus({preventScroll:true})
}
function openQuickFinder(){
  if(!me||!finder||finderTrigger.disabled||finder.open||dialog.open)return
  closePanels()
  finderReturnFocus=document.activeElement instanceof HTMLElement?document.activeElement:finderTrigger
  finderInput.value='';finderActive=0;renderQuickFinder()
  finder.showModal();finderTrigger?.setAttribute('aria-expanded','true');finderInput.setAttribute('aria-expanded','true');requestAnimationFrame(()=>finderInput.focus())
}
function bindQuickFinder(){
  if(!finder||!finderInput||!finderResults)return
  finderTrigger?.addEventListener('click',openQuickFinder)
  byId('finder-close')?.addEventListener('click',closeQuickFinder)
  finderInput.addEventListener('compositionend',()=>{finderActive=0;renderQuickFinder(finderInput.value)})
  finderInput.addEventListener('input',event=>{if(event.isComposing)return;finderActive=0;renderQuickFinder(finderInput.value)})
  finderInput.addEventListener('keydown',event=>{
    if(event.isComposing||event.keyCode===229)return
    if(event.key==='Escape'){event.preventDefault();event.stopPropagation();closeQuickFinder();return}
    if(event.key==='ArrowDown'){event.preventDefault();setQuickFinderActive(finderActive+1)}
    else if(event.key==='ArrowUp'){event.preventDefault();setQuickFinderActive(finderActive-1)}
    else if(event.key==='Enter'){event.preventDefault();selectQuickFinder()}
  })
  finder.addEventListener('cancel',event=>{event.preventDefault();closeQuickFinder()})
  finder.addEventListener('click',event=>{if(event.target===finder)closeQuickFinder()})
  byId('finder-form').onsubmit=e=>e.preventDefault()
}
`
