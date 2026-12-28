export const quickFinder = String.raw`
const finder=byId('finder'),finderInput=byId('finder-input'),finderResults=byId('finder-results'),finderStatus=byId('finder-status'),finderTrigger=byId('finder-trigger')
let finderReturnFocus=finderTrigger,finderMatches=[],finderActive=-1
const finderAllowed=key=>typeof enabled==='function'&&enabled(key)
const finderText=value=>dayFold(value)
const finderWords=query=>finderText(query).split(/\s+/).filter(Boolean)
function finderScore(target,query){
  const needle=finderText(query).trim()
  if(!needle)return target.priority||0
  const label=finderText(target.label),hay=label+' '+finderText([target.hint,target.also].filter(Boolean).join(' '))
  if(label===needle)return 1000
  if(label.startsWith(needle))return 900-label.length/10
  const at=label.indexOf(needle)
  if(at>=0)return 800-at
  const words=finderWords(query)
  if(words.every(word=>label.includes(word)))return 700
  if(words.every(word=>hay.includes(word)))return 500
  // Letters in order inside the name still forgive a typo, below every real match.
  let cursor=0
  for(const char of needle){const next=label.indexOf(char,cursor);if(next<0)return -1;cursor=next+1}
  return needle.length>2?100:-1
}
// Mark the matched letters of the original text, although the search ignores accents.
function finderMark(text,query){
  const chars=[...text.normalize('NFC')],folded=[],at=[]
  chars.forEach((char,i)=>{for(const c of finderText(char)){folded.push(c);at.push(i)}})
  const hay=folded.join(''),needle=finderText(query).trim(),hits=new Set()
  for(const word of hay.includes(needle)?[needle]:finderWords(query)){
    const start=word?hay.indexOf(word):-1
    if(start>=0)for(let i=start;i<start+word.length;i++)hits.add(at[i])
  }
  const el=node('strong')
  for(let i=0;i<chars.length;){
    const hit=hits.has(i);let end=i
    while(end<chars.length&&hits.has(end)===hit)end++
    el.append(hit?node('mark',chars.slice(i,end).join('')):chars.slice(i,end).join(''));i=end
  }
  return el
}
function finderEntity(rows,kind,read){
  return (rows||[]).map(row=>({kind,group:kind,...read(row)})).filter(target=>target.label)
}
function finderGlyph(kind){
  return icon(({action:'progress',tasks:'check',members:'people',teams:'team',handoffs:'arrow',clients:'crm',content:'files',invoices:'finance',dewee:'spark'})[kind]||kind)
}
const finderGroups={tasks:labels.tasks,projects:labels.projects,customers:labels.customers,teams:labels.teams,members:labels.members,
  page:t('Trang','Pages'),action:t('Hành động','Actions'),guide:t('Hướng dẫn','Guide')}
function getQuickFinderTargets(){
  const destinations=[...document.querySelectorAll('nav a[id^="nav-"]')]
    .filter(a=>!a.hidden&&a.textContent.trim())
    .map(a=>({label:a.textContent.trim(),hint:t('Trang','Page'),kind:a.id.slice(4),group:'page',priority:500,also:a.id==='nav-guide'?'help tro giup ho tro tutorial':'',run:()=>{location.hash=a.getAttribute('href').slice(1)}}))
  for(const [key,label,tool] of dayQueueRoutes()){
    if(tool)destinations.push({label,hint:byId('nav-work').textContent.trim(),kind:key,group:'page',priority:460,run:()=>{location.hash='#work?queue='+key}})
  }
  const actions=[]
  const mayWrite=me.scopes.includes('work:write')
  const addAction=(label,hint,run)=>actions.push({label,hint,kind:'action',group:'action',priority:560,run})
  if(manager&&mayWrite&&finderAllowed('tasks')&&finderAllowed('projects')&&projects.length&&!me.can_start_first_project)addAction(t('Tạo công việc','New task'),labels.tasks,()=>newTask())
  if(manager&&mayWrite&&finderAllowed('projects')&&(teams.length||me.can_start_first_project))addAction(t('Tạo dự án','New project'),labels.projects,()=>newProject())
  if(manager&&mayWrite&&finderAllowed('customers'))addAction(t('Thêm khách hàng','Add customer'),labels.customers,()=>newCustomer())
  if(dirAdmin()&&finderAllowed('teams'))addAction(t('Tạo nhóm','Create team'),labels.teams,()=>newTeam())
  if(dirAdmin()&&finderAllowed('members'))addAction(t('Mời thành viên','Invite teammate'),labels.members,()=>invite())
  if(canEdit&&mayWrite&&finderAllowed('schedules'))addAction(t('Nhắc việc cá nhân','Personal reminders'),labels.schedules,()=>chooseSchedule())
  addAction(t('Xem giới thiệu 1 phút','Take the 1-minute tour'),t('Hướng dẫn','Guide'),()=>tourHome())
  const entities=[
    ...finderEntity(tasks,'tasks',r=>({label:r.title,priority:r.open&&r.assignee_ref===me.member_ref?r.overdue||dueToday(r)?620:80:0,
      hint:[r.project_name,r.assignee_name,r.open?dayOf(r)&&dayWhen(r):statuses[r.status]].filter(Boolean).join(' · '),run:()=>editTask(r)})),
    ...finderEntity(projects,'projects',r=>({label:r.name,hint:[r.customer_name,r.team_name].filter(Boolean).join(' · '),run:()=>{location.hash='#projects?project='+encodeURIComponent(r.ref)}})),
    ...finderEntity(customers,'customers',r=>({label:r.name,hint:r.next_step||labels.customers,also:[r.phone,r.phone?.replace(/\D/g,''),r.email].filter(Boolean).join(' '),run:()=>{location.hash='#customers?customer='+encodeURIComponent(r.ref)}})),
    ...finderEntity(teams,'teams',r=>({label:r.name,hint:labels.teams,run:()=>{location.hash='#team?team='+encodeURIComponent(r.ref)}})),
    ...finderEntity(guideTopics(),'guide',r=>({label:r.title,hint:t('Hướng dẫn · '+r.steps.length+' bước','Guide · '+r.steps.length+(r.steps.length===1?' step':' steps')),also:r.words,run:()=>{location.hash='#guide?topic='+r.key}})),
    ...finderEntity(members,'members',r=>({label:r.name,hint:roles[r.role]||'',run:()=>{location.hash='#team?member='+encodeURIComponent(r.ref)}}))
  ]
  return [...actions,...destinations,...entities]
}
// The last results continue from the typed text: start that task or ask Dewee about it.
function finderFollowUps(query){
  const text=query.trim(),rows=[]
  if(!text)return rows
  if(manager&&me.scopes.includes('work:write')&&finderAllowed('tasks')&&finderAllowed('projects')&&projects.length&&!me.can_start_first_project)
    rows.push({label:t('Tạo công việc “','Create task “')+text+'”',hint:t('Mở biểu mẫu với tên đã điền sẵn','Opens the form with this name filled in'),kind:'action',group:'action',plain:true,run:()=>newTask({title:text})})
  else if(me.can_start_first_project&&finderAllowed('tasks'))
    rows.push({label:t('Tạo công việc “','Create task “')+text+'”',hint:t('Xem lại nhóm và dự án đầu tiên','Review your new team and first project'),kind:'action',group:'action',plain:true,run:()=>newProject({first_task:text})})
  if(typeof deweeOpen==='function')
    rows.push({label:t('Hỏi Dewee về “','Ask Dewee about “')+text+'”',hint:t('Trả lời riêng, chỉ dữ liệu bạn được xem','A private answer from data you can see'),kind:'dewee',group:'action',plain:true,run:()=>deweeOpen(text)})
  return rows
}
// Groups follow their best match, so an exact name stays first and Enter opens it.
function finderSections(scored,typed,asked,more){
  const sections=new Map()
  for(const target of scored){
    const rows=sections.get(target.group)||[]
    if(rows.length<(typed?6:target.group==='tasks'?4:12))rows.push(target)
    sections.set(target.group,rows)
  }
  const last=(key,extra=[])=>{const rows=[...(sections.get(key)||[]),...extra];sections.delete(key);if(rows.length)sections.set(key,rows)}
  if(more.length)last('action',more)
  // Help never comes before a record or an action the person named, unless they asked a question.
  if(typed&&!asked)last('guide')
  return sections
}
function renderQuickFinder(query=''){
  if(!finderResults)return
  const typed=!!query.trim()
  // A question such as “how do I invite someone” answers with the page that shows it.
  const answers=guideAsked(query)?guideFind(query).slice(0,3).map(topic=>topic.title):[]
  let scored=getQuickFinderTargets().map(target=>({...target,score:Math.max(finderScore(target,query),target.group==='guide'&&answers.includes(target.label)?600-answers.indexOf(target.label):-1)})).filter(target=>target.score>=(typed?0:460))
  if(scored.some(target=>target.score>=500))scored=scored.filter(target=>target.score>=460)
  scored.sort((a,b)=>b.score-a.score||a.label.localeCompare(b.label,vi?'vi':'en'))
  const more=finderFollowUps(query),sections=finderSections(scored,typed,answers.length>0,more)
  const found=[...sections.values()].reduce((n,rows)=>n+rows.length,0)-more.length
  finderResults.scrollTop=0
  finderMatches=[...sections.values()].flat();finderActive=finderMatches.length?Math.min(Math.max(finderActive,0),finderMatches.length-1):-1
  finderResults.replaceChildren()
  finderStatus.textContent=!found?t('Không có kết quả','No matches'):typed?t(found+' kết quả',found+(found===1?' result':' results')):''
  if(!found)finderResults.append(node('p',typed?t('Không tìm thấy mục nào bạn được xem. Thử một phần tên, có thể bỏ dấu.','Nothing you can see matches. Try part of the name, with or without accents.'):
    t('Không có mục nào để mở.','Nothing available to open.'),'finder-empty'))
  let index=0
  for(const [key,rows] of sections){
    const section=group('finder-group'),title=node('span',finderGroups[key],'finder-label')
    title.id='finder-label-'+key;section.setAttribute('role','group');section.setAttribute('aria-labelledby',title.id);section.append(title)
    for(const target of rows){
      const at=index++,result=button('',()=>selectQuickFinder(at),'finder-result')
      result.id='finder-result-'+at;result.tabIndex=-1;result.setAttribute('role','option')
      const enter=node('kbd','Enter');enter.setAttribute('aria-hidden','true')
      result.append(group('finder-result__icon',finderGlyph(target.kind)),
        group('finder-result__copy',typed&&!target.plain?finderMark(target.label,query):node('strong',target.label),target.hint&&node('small',target.hint)),enter)
      result.onpointermove=()=>{if(finderActive!==at)setQuickFinderActive(at,false)}
      section.append(result)
    }
    finderResults.append(section)
  }
  if(finderActive>=0)setQuickFinderActive(finderActive)
  else{finderResults.removeAttribute('aria-activedescendant');finderInput.removeAttribute('aria-activedescendant')}
}
function setQuickFinderActive(index,scroll=true){
  if(!finderMatches.length)return
  finderActive=(index+finderMatches.length)%finderMatches.length
  finderMatches.forEach((_,i)=>byId('finder-result-'+i)?.setAttribute('aria-selected',String(i===finderActive)))
  const active=byId('finder-result-'+finderActive)
  finderResults.setAttribute('aria-activedescendant',active.id);finderInput.setAttribute('aria-activedescendant',active.id)
  if(scroll)(finderActive?active:finderResults.firstElementChild).scrollIntoView({block:'nearest'})
}
function selectQuickFinder(index=finderActive){
  const target=finderMatches[index];if(!target)return
  const previous=location.hash
  closeQuickFinder();target.run()
  if(!dialog.open&&target.kind!=='dewee'&&location.hash===previous)main.querySelector('h1')?.focus()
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
  byId('finder-org').textContent=' · '+me.organization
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
