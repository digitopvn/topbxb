import { guideTopics } from './guide-topics.js'
import { tour } from './tour.js'

// Help for people who are new here: first steps on Today, a guide with pictures and tours of the real page.
export const help =
  tour +
  guideTopics +
  String.raw`
// This browser remembers three facts per person: the tour was seen, the first steps began, and they were put away.
const helpKey='topbxb.guide',helpMemory={}
let helpPending=null,startOpen='',startInvites=0,startReady=''
function helpState(){
  const owner=placeOwner(me)
  let kept
  try{kept=JSON.parse(localStorage.getItem(helpKey))?.[owner]}catch{}
  return {...kept,...helpMemory[owner]}
}
function helpKeep(change){
  const owner=placeOwner(me)
  helpMemory[owner]={...helpMemory[owner],...change}
  try{
    let all;try{all=JSON.parse(localStorage.getItem(helpKey))}catch{}
    localStorage.setItem(helpKey,JSON.stringify({...all,[owner]:helpState()}))
  }catch{}
}
// Which first steps apply to a role, and whether the workspace already shows each one done.
function startPlan(s){
  const mine=s.tasks.filter(r=>r.assignee_ref===s.me.member_ref),work=s.on('projects')&&s.on('tasks'),leads=s.manager&&s.writes
  // Someone else may have moved a task along before handing it over. That is not this person's first change.
  const acted=!s.me.newcomer,others=s.members.filter(r=>r.ref!==s.me.member_ref)
  return [
    {key:'tour',done:!!s.seen.tour},
    s.runs&&s.on('teams')&&{key:'team',done:s.teams.length>0,setup:true},
    s.runs&&s.on('members')&&{key:'people',done:others.length>0||s.invites>0},
    // Administrators see every project, so they need no team.
    s.runs&&s.on('members')&&s.on('teams')&&{key:'join',done:others.some(r=>r.teams.length>0||['owner','admin'].includes(r.role)),locked:!others.length||!s.teams.length},
    leads&&s.on('projects')&&{key:'project',done:s.projects.length>0&&!s.me.can_start_first_project,setup:true,locked:!s.teams.length&&!s.me.can_start_first_project},
    leads&&work&&{key:'task',done:s.tasks.some(r=>r.assignee_ref),setup:true,locked:!s.projects.length||!!s.me.can_start_first_project},
    !s.manager&&s.writes&&work&&{key:'update',done:acted&&mine.some(r=>r.progress>0||r.status!=='todo'),locked:!mine.some(r=>r.open&&r.can_update)},
    !s.manager&&s.writes&&work&&{key:'finish',done:acted&&mine.some(r=>r.status==='done'),locked:!mine.some(r=>r.open&&r.can_update&&r.leaf)},
    s.writes&&s.on('schedules')&&{key:'remind',done:!!s.schedule?.active},
    !s.writes&&{key:'guide',done:!!s.seen.guide}
  ].filter(Boolean)
}
// People who already work here never see the first steps, unless the company itself is not set up yet.
function startMode(plan,s){
  if(s.seen.hidden)return ''
  const open=plan.some(step=>!step.done&&(step.key!=='tour'||!s.writes))
  if(open)return s.me.newcomer||s.seen.begun||plan.some(step=>step.setup&&!step.done)?'steps':''
  return s.seen.begun?'ready':''
}
function startInput(){
  return {me,manager,runs:dirAdmin(),writes:canEdit&&me.scopes.includes('work:write'),on:enabled,teams,members,projects,tasks,schedule,invites:startInvites,seen:helpState()}
}
function startCopy(key){
  if(key==='project'&&me.can_start_first_project)return [
    t('Tạo dự án đầu tiên','Create your first project'),firstProjectHint(),t('Tạo dự án','New project'),()=>newProject()]
  const reminders=schedule?.destination?.effective==='unavailable'
  return {
    tour:[t('Làm quen màn hình','Get to know the screen'),t('Xem các nút chính nằm ở đâu, trong khoảng 1 phút. Không có gì bị thay đổi.','See where the main buttons are, in about a minute. Nothing changes.'),t('Xem giới thiệu','Take the tour'),()=>tourHome()],
    team:[t('Tạo nhóm đầu tiên','Create the first team'),t('Mỗi dự án thuộc về một nhóm, ví dụ Thiết kế hoặc Sự kiện. Chỉ cần đặt tên.','Every project belongs to a team, such as Design or Events. It only needs a name.'),t('Tạo nhóm','New team'),()=>newTeam()],
    people:[t('Mời đồng nghiệp','Invite a colleague'),t('Nhập email và chọn vai trò. Bạn xem lại trước khi thư được gửi.','Enter an email and choose a role. You review the invitation before it is sent.'),t('Mời thành viên','Invite teammate'),()=>invite()],
    join:[t('Thêm đồng nghiệp vào nhóm','Add your colleague to a team'),t('Khi ở trong nhóm, họ thấy dự án của nhóm và nhận được việc.','In a team they see its projects and can be given its tasks.'),t('Thêm vào nhóm','Add to a team'),()=>teams.length===1?addMember(teams[0]):location.hash='#team',
      teams.length?t('Khi đồng nghiệp đăng nhập lần đầu, bạn thêm họ vào nhóm ở đây.','Once your colleague has signed in, you can add them to a team here.'):t('Tạo nhóm trước, rồi thêm đồng nghiệp vào nhóm đó.','Create a team first, then add your colleague to it.')],
    project:[t('Tạo dự án đầu tiên','Create your first project'),enabled('tasks')?t('Bạn có thể bắt đầu với dự án trống hoặc dùng mẫu có sẵn 5 việc.','Start with a blank project or use a template with five tasks.'):t('Chọn nhóm và đặt tên cho dự án.','Choose a team and name the project.'),t('Tạo dự án','New project'),()=>newProject(),
      !enabled('teams')?t('Tính năng Nhóm đang tạm dừng. Quản trị viên bật lại trong Cài đặt, mục Tính năng công ty.','Teams are paused. An administrator can turn them on under Settings, Company features.'):dirAdmin()?t('Tạo nhóm trước, vì mỗi dự án thuộc về một nhóm.','Create a team first, because every project belongs to one.'):t('Nhờ quản trị viên thêm bạn vào một nhóm trước.','Ask an administrator to add you to a team first.')],
    task:[t('Giao việc đầu tiên','Assign the first task'),t('Chọn một người trong nhóm của dự án và hạn chót. Việc hiện ngay trên trang Hôm nay của người đó.','Choose someone from the project’s team and a due date. It appears on that person’s Today page.'),t('Tạo công việc','New task'),()=>newTask(),
      t('Tạo dự án trước, vì mỗi việc nằm trong một dự án.','Create a project first, because every task belongs to one.')],
    update:[t('Cập nhật một việc của bạn','Update one of your tasks'),t('Mở việc, chọn “Đang làm”, kéo thanh tiến độ rồi bấm “'+taskSaveLabel()+'”. Nếu bị kẹt, chọn “Bị kẹt” và ghi rõ đang vướng gì.','Open the task, choose “In progress”, set how far you are and press “'+taskSaveLabel()+'”. If you are stuck, choose “Blocked” and say what is in the way.'),t('Mở việc của tôi','Open my task'),
      ()=>editTask(tasks.find(r=>r.open&&r.assignee_ref===me.member_ref&&r.can_update)),t('Chưa có việc nào giao cho bạn. Việc được giao sẽ hiện ngay trên trang này.','Nothing is assigned to you yet. Your tasks will appear on this page.')],
    finish:[t('Hoàn tất một việc','Finish a task'),t('Đánh dấu vào ô vuông trước tên việc. Nếu bấm nhầm, chọn “Hoàn tác” trong thông báo.','Tick the box before the task name. Press “Undo” in the message if it was a mistake.'),t('Xem chỗ bấm','Show me where'),
      ()=>guideGo('work',()=>tourStart(guideTopics().find(x=>x.key==='work').show.filter(step=>step.at.includes('.day-item button.day-check')))),t('Khi có việc giao cho bạn, đánh dấu vào ô vuông trước tên việc là xong.','Once a task is assigned to you, tick the box before its name to finish it.')],
    remind:[t('Bật nhắc việc buổi sáng','Turn on the morning brief'),reminders?t('Kết nối email hoặc tin riêng Dewee trước, rồi chọn giờ nhận.','Connect email or a private Dewee chat first, then choose a time.'):t('Chọn giờ nhận danh sách việc trong ngày. Chỉ mình bạn nhận.','Choose when to receive the day’s tasks. Only you receive it.'),
      reminders?t('Mở cài đặt','Open settings'):t('Chọn giờ nhắc','Choose reminder times'),()=>reminders?location.hash='#settings':chooseSchedule()],
    guide:[t('Đọc hướng dẫn','Read the guide'),t('Xem cách theo dõi công việc và dự án được chia sẻ với bạn.','See how to follow the work that is shared with you.'),t('Mở hướng dẫn','Open the guide'),()=>{location.hash='#guide'}]
  }[key]
}
// On Today the card may be put away. The guide keeps it for the same people while a step is open.
function startCard(guide=false){
  const s=startInput(),plan=startPlan(s)
  let mode=startMode(plan,guide?{...s,seen:{...s.seen,begun:s.seen.begun||s.seen.hidden,hidden:0}}:s)
  if(guide&&mode==='ready')mode=''
  if(!guide&&startReady===placeOwner(me)&&!plan.some(step=>!step.done&&step.key!=='tour'))mode='ready'
  if(!mode)return null
  if(mode==='ready'){
    // Shown until the page is left, then never again.
    startReady=placeOwner(me)
    if(!s.seen.hidden)helpKeep({hidden:1})
    const card=uiNote('green',t('Bạn đã sẵn sàng','You are ready'),t('Các bước đầu tiên đã xong. Khi cần, mở Hướng dẫn để xem cách dùng từng trang.','The first steps are done. Open the Guide whenever you want to see how a page works.'),
      button(t('Mở hướng dẫn','Open the guide'),()=>{location.hash='#guide'}),button(t('Đóng','Close'),()=>{startReady='';card.remove();main.focus({preventScroll:true})},'quiet'))
    card.classList.add('start-ready')
    return card
  }
  if(!guide&&!s.seen.begun)helpKeep({begun:1})
  const finished=plan.filter(step=>step.done).length,list=node('ol',null,'start-list')
  const chosen=plan.find(step=>step.key===startOpen&&!step.done)||(me.can_start_first_project&&plan.find(step=>step.key==='project'))||plan.find(step=>!step.done&&!step.locked)||plan.find(step=>!step.done)
  const card=group('ui-card start'),title=node('h2',t('Bắt đầu với TOPBXB','Get started with TOPBXB'))
  title.id='start-title';card.setAttribute('role','region');card.setAttribute('aria-labelledby',title.id)
  plan.forEach((step,i)=>{
    const [name,text,label,run,wait]=startCopy(step.key),item=node('li',null,'start-step'+(step.done?' done':''))
    const mark=node('span',step.done?null:i+1,'ui-step');if(step.done)mark.append(icon('check'))
    if(step.done){
      item.append(group('start-line',mark,node('span',name),node('span',t(', đã xong',', done'),'sr-only')))
      if(step.key==='people'&&members.length<2)item.firstChild.append(node('small',t('Đã gửi '+startInvites+' lời mời',startInvites+(startInvites===1?' invitation':' invitations')+' sent')))
      list.append(item);return
    }
    const more=group('start-more',node('p',step.locked?wait:text),!step.locked&&button(label,run,'primary')),line=button('',()=>{
      const open=line.getAttribute('aria-expanded')!=='true'
      for(const other of list.querySelectorAll('.start-line[aria-expanded=true]')){other.setAttribute('aria-expanded','false');other.nextSibling.hidden=true}
      line.setAttribute('aria-expanded',String(open));more.hidden=!open;startOpen=open?step.key:''
    },'start-line')
    const down=icon('down')
    line.id='start-'+step.key;more.id='start-more-'+step.key
    line.setAttribute('aria-controls',more.id);line.setAttribute('aria-expanded',String(step===chosen));more.hidden=step!==chosen
    mark.setAttribute('aria-hidden','true')
    line.append(mark,node('span',name),down);item.append(line,more);list.append(item)
  })
  const hide=!guide&&button(t('Ẩn mục này','Hide this'),()=>{
    helpKeep({hidden:1});render();main.focus({preventScroll:true})
    notice(t('Đã ẩn. Bạn mở lại được trong Hướng dẫn.','Hidden. You can find it again in the Guide.'),'info',button(t('Mở hướng dẫn','Open the guide'),()=>{location.hash='#guide'}))
  },'quiet')
  const read=!guide&&link(t('Mở hướng dẫn','Open the guide'),'#guide')
  card.append(group('start-intro',title,node('p',t('Làm theo thứ tự hoặc chọn bước bạn cần. Bước nào xong sẽ tự đánh dấu.','Follow the order or pick the step you need. Finished steps tick themselves.')),
    group('start-count',uiBar(finished*100/plan.length),node('strong',t(finished+' / '+plan.length+' bước',finished+' / '+plan.length+' steps'))),(hide||read)&&group('ui-actions',read,hide)),list)
  if(plan.some(step=>step.key==='people'&&!step.done))startCheckInvites(card)
  return card
}
// An invitation that was sent counts, even before the person accepts it.
async function startCheckInvites(card){
  const stamp=revision
  try{
    const sent=(await call('members_invites',{},undefined,true)).items.filter(r=>!r.expired).length
    if(!sent||stamp!==revision||!card.isConnected)return
    startInvites=sent
    const held=card.contains(document.activeElement)&&document.activeElement.id,fresh=startCard(page()==='guide')
    if(fresh)card.replaceWith(fresh);else card.remove()
    if(held)byId(held)?.focus({preventScroll:true})
  }catch{}
}
function tourHome(){
  const small=compactNav.matches,keys=/Mac|iPhone|iPad/.test(navigator.platform)?'⌘ K':'Ctrl K'
  const steps=[
    {at:['.day-hero','.day-lead>.ui-note'],title:t('Việc của bạn hôm nay','Your work today'),text:t('Việc cần làm trước luôn nằm ở đây. Mở TOPBXB mỗi sáng, bạn chỉ cần nhìn thẻ này.','What comes first always sits here. Each morning this card is all you need to look at.')},
    {at:['.start'],title:t('Các bước đầu tiên','The first steps'),text:t('Làm từng bước ở đây. Bước nào xong sẽ tự đánh dấu.','Work through them here. Finished steps tick themselves.')},
    {at:['#bar-actions .primary'],title:el=>el.textContent,text:small?t('Dấu cộng là nút chính của mỗi trang. Ở Dự án, nút này tạo dự án mới.','The plus sign is the main button of every page. Under Projects it creates a project.'):t('Nút chính của mỗi trang luôn nằm ở góc này. Ở Dự án, nút này tạo dự án mới.','The main button of every page sits in this corner. Under Projects it creates a project.')},
    {at:['.rail nav'],title:t('Chuyển trang','Move between pages'),text:small?t('Các trang dùng hằng ngày nằm ở đây. Bấm Mở rộng để xem các trang còn lại.','Everyday pages are here. Press More for the rest.'):t('Trang dùng hằng ngày ở trên, nghiệp vụ ở dưới. Bạn chỉ thấy trang mình được dùng.','Everyday pages are at the top, operations below. You only see pages you can use.')},
    {at:['#finder-trigger'],title:t('Tìm nhanh','Quick find'),text:t('Gõ một phần tên việc, khách hàng hoặc trang, không cần dấu.','Type part of a task, customer or page name.')+(small?'':t(' Phím tắt: ',' Shortcut: ')+keys+'.')},
    {at:['#dewee-trigger'],title:t('Hỏi Dewee','Ask Dewee'),text:t('Hỏi “Tóm tắt ngày của tôi” hoặc nhờ dời hạn một việc. Dewee chỉ lưu khi bạn bấm Xác nhận.','Ask “Summarize my day” or move a deadline. Dewee saves only when you press Confirm.')},
    {at:['#help-trigger','#account-link'],title:t('Khi cần giúp','When you need help'),text:small?t('Mở mục này rồi chọn “Hướng dẫn trang này”. Giao diện và ngôn ngữ cũng ở đây.','Open this and choose “Help with this page”. Appearance and language are here too.'):t('Bấm dấu hỏi để xem hướng dẫn của trang bạn đang mở.','Press the question mark for help with the page you are on.')}
  ]
  guideGo('work',()=>tourStart(steps,whole=>{if(whole&&!helpState().tour){helpKeep({tour:1});if(page()==='work'||page()==='guide')render()}}))
}
// Opens the page itself first when a record, a tab or another page is open, waits for its lists, then continues.
function guideGo(view,run,tab){
  const place='#'+view+(tab?'?tab='+tab:'')
  if(dialog.open)dialog.close()
  if('#'+page()+(params().size?'?'+params():'')===place){run();return}
  helpPending={view,run}
  location.hash=place
}
async function helpRendered(){
  byId('help-trigger').hidden=current()==='guide'
  if(tourNow)requestAnimationFrame(tourPlace)
  const next=helpPending,stamp=revision
  helpPending=null
  if(!next||next.view!==page())return
  // The page change still scrolls to the top and moves focus after this render.
  await new Promise(done=>setTimeout(done))
  for(let wait=0;wait<60&&main.querySelector('[aria-busy=true],.skeleton');wait++)await new Promise(done=>setTimeout(done,80))
  if(page()===next.view&&stamp===revision&&!document.querySelector('dialog[open]'))next.run()
}
// An empty page has none of its controls yet, so the tour explains what it is for.
const guideShow=topic=>button('',()=>topic.show?guideGo(topic.key,()=>tourStart(topic.show)||tourStart([{at:['main .ui-empty','main h1'],title:topic.title,text:topic.lead}])):tourHome())
function guideActions(topic,panel){
  const go=topic.go,show=guideShow(topic)
  show.append(icon('pin'),node('span',t('Xem ngay trên trang','Show me on the page')));show.classList.add('with-icon');show.id='guide-show'
  if(go){
    const run=go.onclick
    go.replaceChildren(node('span',go.textContent),icon('arrow'));go.className='primary with-icon';go.id='guide-go'
    go.onclick=()=>topic.key==='basics'?(panel&&dialog.close(),run()):guideGo(topic.key,run,topic.tab)
  }
  return group('ui-actions',go,show)
}
function guideSteps(topic,level='h2'){
  const list=node('ol',null,'guide-steps')
  topic.steps.forEach(({title,text,picture},i)=>{
    const item=node('li',null,'guide-step'),mark=node('span',i+1,'ui-step')
    mark.setAttribute('aria-hidden','true')
    item.append(group('guide-copy',mark,group('',node(level,title),node('p',text))),picture());list.append(item)
  })
  return list
}
function guideTile(topic){
  const tile=link('','#guide?topic='+topic.key)
  tile.className='guide-tile';tile.id='guide-'+topic.key
  tile.append(group('ui-mark',icon(topic.symbol)),group('guide-tile-copy',node('strong',topic.title),node('small',topic.lead)),
    node('small',t(topic.steps.length+' bước',topic.steps.length+(topic.steps.length===1?' step':' steps')),'guide-count'))
  return tile
}
// People ask in whole sentences, so the words of the question itself never have to match.
// Without accents “án” reads like the English “an”, so each language drops only its own words.
const guideEnglish=/(^| )(how|what|where|when|which|who|can i|do i|a|is|of|and|with|for)( |$)/
const guideAsk=text=>new Set((guideEnglish.test(text)?'how do does i to a an the can where what when which who is my in on it see show me of and with for':'lam sao the nao cach de toi minh muon can o dau cho la gi khi ban').split(' '))
function guideFind(text,topics=guideTopics()){
  const asks=guideAsk(dayFold(text)),typed=dayFold(text).split(/[^a-z0-9]+/).filter(Boolean),words=typed.filter(word=>!asks.has(word)),wanted=words.length?words:typed
  if(!wanted.length)return topics
  const scored=topics.map(topic=>{
    const fold=texts=>' '+dayFold(texts.join(' ')).replace(/[^a-z0-9]+/g,' ')+' ',count=(text,end='')=>wanted.filter(word=>text.includes(' '+word+end)).length
    const names=fold([topic.title,labels[topic.key],topic.words]),all=fold([names,topic.lead,...topic.steps.flatMap(step=>[step.title,step.text]),...topic.tips])
    // The start of a word is enough to find a topic. Whole words in its name decide which one comes first.
    return {topic,hits:count(all),order:[count(all),count(names,' '),count(all,' '),count(names)]}
  })
  // Every word first. Only a question that matches nothing completely falls back to its closest topics.
  const full=scored.filter(x=>x.hits===wanted.length),close=full.length||wanted.length<2?full:scored.filter(x=>x.hits>=wanted.length/2)
  return close.sort((a,b)=>{const at=b.order.findIndex((n,i)=>n!==a.order[i]);return at<0?0:b.order[at]-a.order[at]}).map(x=>x.topic)
}
const guideAsked=text=>/(^| )(lam sao|the nao|cach|o dau|how|where)( |$)/.test(dayFold(text).trim())
function guideView(top){
  const topics=guideTopics(),topic=topics.find(x=>x.key===params().get('topic'))
  if(!canEdit&&!helpState().guide)helpKeep({guide:1})
  if(topic)return guideTopic(top,topic,topics)
  const around=button('',()=>tourHome(),'primary with-icon');around.id='guide-tour'
  around.append(icon('pin'),node('span',t('Xem giới thiệu 1 phút','Take the 1-minute tour')))
  uiHead(top,{title:t('Bạn muốn làm gì?','What do you want to do?'),text:t('Chọn một việc để xem từng bước có hình, rồi làm thử ngay trên dữ liệu của bạn.','Pick a job to see it step by step, then try it right away.'),actions:[around]})
  const search=node('input'),grid=group('guide-grid'),count=node('span',null,'sr-only'),first=startCard(true)
  search.id='search';search.type='search';search.value=params().get('q')||''
  search.placeholder=t('Tìm trong hướng dẫn','Search the guide');search.setAttribute('aria-label',search.placeholder)
  count.setAttribute('role','status')
  function draw(){
    const found=guideFind(search.value,topics)
    count.textContent=search.value.trim()?t(found.length+' mục',found.length+(found.length===1?' topic':' topics')):''
    grid.replaceChildren(...found.length?found.map(guideTile):[group('guide-none',node('strong',t('Chưa có mục nào khớp','No matching topic')),
      node('p',t('Thử một từ ngắn hơn, ví dụ “mời”, “hạn” hoặc “báo giá”.','Try a shorter word, such as “invite”, “due” or “quote”.')),button(t('Xem tất cả','Show all'),()=>{search.value='';setFilter('q','');draw();search.focus()}))])
  }
  search.oninput=()=>{setFilter('q',search.value.trim());draw()}
  draw()
  main.append(group('guide',first,group('dir-search guide-search',icon('search'),search),count,grid))
}
function guideTopic(top,topic,topics){
  dirCrumb(top,'guide',topic.title)
  uiHead(top,{title:topic.title,text:topic.lead,actions:[guideActions(topic)]})
  const others=topics.filter(x=>x!==topic),at=topics.indexOf(topic),after=topics[(at+1)%topics.length]
  const more=node('nav',null,'ui-card guide-more');more.setAttribute('aria-label',t('Mục khác','Other topics'))
  more.append(node('h2',t('Mục khác','Other topics')),...others.map(x=>{const a=link('','#guide?topic='+x.key);a.append(icon(x.symbol),node('span',x.title));return a}))
  const next=link('','#guide?topic='+after.key);next.className='guide-next'
  next.append(uiTwo(t('Tiếp theo','Next'),after.title),icon('arrow'))
  main.append(group('guide-read',group('guide-main',guideSteps(topic),node('small',t('Hình là ví dụ, không phải dữ liệu của bạn.','The pictures are examples, not your data.')),others.length>0&&next),
    group('guide-side',topic.tips.length>0&&uiCard(t('Mẹo nhỏ','Tips'),{},guideTips(topic)),others.length>0&&more)))
}
function guideTips(topic){
  const list=node('ul',null,'guide-tips');list.append(...topic.tips.map(text=>node('li',text)));return list
}
// Help opens beside the page, so nobody loses their place.
function helpHere(){
  closePanels()
  if(!me||dialog.open)return
  const topic=guideTopics().find(x=>x.key===page())
  if(!topic){location.hash='#guide';return}
  const all=link(t('Mở toàn bộ hướng dẫn','Open the full guide'),'#guide');all.onclick=()=>dialog.close()
  const actions=guideActions(topic,true)
  openForm(topic.title,[group('guide-panel',actions,guideSteps(topic,'h3'),topic.tips.length>0&&guideTips(topic),node('small',t('Hình là ví dụ, không phải dữ liệu của bạn.','The pictures are examples, not your data.')))],null,undefined,{side:true,hint:topic.lead,extra:[all]})
}
// Empty pages offer the same help where the question comes up.
function helpLink(){
  const ask=button('',helpHere,'quiet with-icon')
  ask.append(icon('help'),node('span',t('Xem cách làm','See how')))
  return ask
}
byId('help-trigger').onclick=helpHere
byId('account-help').onclick=helpHere
`
