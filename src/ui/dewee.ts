import { deweeActions } from './dewee-actions.js'
import { deweeResize } from './dewee-resize.js'
import { deweeCore } from './dewee-core.js'

export const dewee = String.raw`
${deweeCore}
${deweeActions}
${deweeResize}
const dwTrigger=byId('dewee-trigger')
let dwBox,dwDivider,dwLog,dwInput,dwForm,dwTips,dwWatching,dwReturn,dwOwner,dwBusy=false,dwPending=null
function dwState(){
  return {me:me.member_ref,first:me.can_start_first_project&&!teams.length&&firstProjectDefaults(),hasTeam:teams.length>0,canAddTeam:dirAdmin()&&enabled('teams'),today:bDay(),tasks,projects,customers,members,manager,dueToday,on:enabled,
    write:canEdit&&me.scopes.includes('work:write'),finance:admin&&enabled('finance')&&me.scopes.includes('org:admin')}
}
// Runs after every refresh: the trigger follows the current role and features.
function syncDewee(){
  dwTrigger.hidden=!me||!dwExamples(dwState()).ask.length
  dwTrigger.title=t('Hỏi Dewee','Ask Dewee')+' ('+(/Mac|iPhone|iPad/.test(navigator.platform)?'⌘':'Ctrl')+' J)'
  dwTrigger.setAttribute('aria-label',t('Hỏi Dewee','Ask Dewee'))
  // Navigation and dismissals keep both drafts. A change of identity clears the entire panel.
  if(dwBox&&(dwTrigger.hidden||dwOwner!==placeOwner(me))){
    dwClose();dwBox.remove();dwBox=null;dwPending=null;dwBusy=false
  }
}
// The free chat widget. The integrity hash pins the exact published file.
let dwChatFile
function dwLoadChat(){
  return dwChatFile||=new Promise((done,fail)=>{
    const tag=node('script')
    tag.src='https://webchat-cdn.dewee.sh/dewee-webchat@0.5.0-beta.8/dewee-webchat.js'
    tag.integrity='sha384-k8J7FiTg9F7rbxifMdA8vCoFLU1QSROA5tV668IIJnKqL8p9Nryn7LQpr/HXhiiM';tag.crossOrigin='anonymous'
    tag.onload=done;tag.onerror=()=>{dwChatFile=null;tag.remove();fail()}
    document.head.append(tag)
  })
}
// The widget knows light, dark and auto. The app calls the last one system.
function dwChatTheme(chat){
  if(!chat)return
  const mode=document.documentElement.dataset.theme
  const theme=mode==='light'||mode==='dark'?mode:'auto'
  // Reapplying the same theme would rebuild the widget's transcript during a refresh.
  if(chat.getAttribute('theme')!==theme)chat.setAttribute('theme',theme)
}
document.querySelector('form[action="/logout"]')?.addEventListener('submit',event=>{
  let hint
  try{hint=sessionStorage.getItem('dewee-webchat:reuse:/api/dewee')}catch{}
  if(!hint)return
  const field=node('input');field.type='hidden';field.name='chat_hint';field.value=hint
  event.target.append(field)
})
function dwFocusChat(){
  const swap=dwBox.querySelector('.dw-swap')
  const input=dwBox.querySelector('dewee-chat')?.shadowRoot?.querySelector('[part="composer"] textarea')
  // A touch user can read the conversation before raising the on-screen keyboard.
  const target=input&&!input.disabled&&!matchMedia('(pointer:coarse)').matches?input:swap
  target?.focus({preventScroll:true})
}
function dwChatSwitch(endpoint){
  const swap=button(t('Trò chuyện','Chat'),async()=>{
    const chatting=dwBox.classList.toggle('chatting')
    // Someone who chose the set commands gets them again next time.
    dwBox.dataset.commands=chatting?'':'1'
    swap.textContent=chatting?t('Lệnh nhanh','Commands'):t('Trò chuyện','Chat')
    if(!chatting)return dwInput.focus()
    const area=dwBox.querySelector('.dw-chat')
    if(area.querySelector('dewee-chat'))return dwFocusChat()
    if(area.dataset.loading)return
    area.dataset.loading='1'
    area.replaceChildren(node('p',t('Đang mở trò chuyện…','Opening chat…')))
    try{await dwLoadChat()}catch{delete area.dataset.loading;area.replaceChildren(node('p',t('Chưa mở được trò chuyện. Kiểm tra mạng rồi bấm Lệnh nhanh, sau đó thử lại.','Chat could not open. Check your connection, go back to Commands and try again.'),'red'));return}
    if(!area.isConnected)return
    const chat=document.createElement('dewee-chat')
    for(const [name,value] of Object.entries({endpoint,mode:'inline',title:'Dewee',locale:t('vi','en'),
      'accent-color':'var(--accent)','show-reasoning':'false','show-tool-calls':'false'}))chat.setAttribute(name,value)
    try{
      chat.configure({
        // Long enough for a person to read the review before the call times out.
        actionTimeoutMs:600000,
        // The signed-in handler owns the review, including file prompts, with the action's abort signal.
        confirm:action=>action.name==='topbxb.change'&&action.sensitivity==='mutate',
        getPageContext:()=>{
          // Search text stays in the tab.
          const [route,query='']=location.hash.split('?'),params=new URLSearchParams(query)
          params.delete('q');params.delete('feature')
          return {app:'TOPBXB',page:(route+(params.size?'?'+params:'')).slice(0,200),
            work:'Check live access with topbxb.find_tool. An eligible lead can use projects_start for a team with only themselves, their first project and an optional task in one review. Team administration is separate. Use plain names. Never repeat a cancelled or unconfirmed change.'}
        }})
      chat.registerActions(await dwActions())
    }catch{area.append(node('p',t('Dewee chưa đọc được dữ liệu TOPBXB. Tải lại trang để thử lại.','Dewee cannot read TOPBXB data yet. Reload the page to try again.'),'red'))}
    // Shown only once the actions are registered, so no first message goes without them.
    if(!area.isConnected)return
    delete area.dataset.loading
    dwChatTheme(chat)
    area.querySelector(':scope>p:not(.red)')?.remove()
    area.append(chat)
    if(document.activeElement===swap&&dwBox.classList.contains('chatting'))dwFocusChat()
  },'quiet dw-swap')
  return swap
}
function dwBuild(){
  dwOwner=placeOwner(me)
  dwBox=node('aside');dwBox.id='dewee';dwBox.hidden=true;dwBox.setAttribute('aria-labelledby','dewee-title')
  const title=node('h2',t('Hỏi Dewee','Ask Dewee')),close=button('',dwClose,'dw-close')
  title.id='dewee-title'
  close.append(icon('close'));close.setAttribute('aria-label',t('Đóng','Close'))
  dwLog=group('dw-log');dwLog.id='dewee-log';dwLog.tabIndex=0
  dwLog.setAttribute('role','log');dwLog.setAttribute('aria-label',t('Câu hỏi và kết quả','Requests and results'))
  dwWatching=group('dw-context')
  dwLog.append(uiChip(t('Dùng quyền của bạn','Uses your access'),'green','lock'))
  dwInput=node('input');dwInput.id='dewee-input';dwInput.type='text';dwInput.maxLength=400;dwInput.autocomplete='off';dwInput.enterKeyHint='send'
  dwInput.placeholder=t('Hỏi hoặc nhờ Dewee làm…','Ask or tell Dewee…');dwInput.setAttribute('aria-label',t('Yêu cầu cho Dewee','Request for Dewee'))
  const send=button('',()=>{},'primary dw-send')
  send.type='submit';send.append(icon('send'));send.setAttribute('aria-label',t('Gửi yêu cầu','Send request'))
  dwForm=node('form',null,'dw-form');dwForm.append(dwInput,send)
  dwForm.onsubmit=event=>{event.preventDefault();const text=dwInput.value.trim();if(text&&!dwBusy){dwInput.value='';dwRun(text)}}
  dwTips=group('dw-tips')
  const endpoint=document.querySelector('meta[name="dewee-chat"]')?.content
  const heading=group('dw-heading',icon('spark'),title)
  dwBox.append(group('dw-head',group('dw-topic',heading,dwWatching),endpoint&&dwChatSwitch(endpoint),close),dwLog,...(endpoint?[group('dw-chat')]:[]),
    group('dw-foot',dwTips,dwForm,node('small',t('Chỉ thay đổi dữ liệu khi bạn bấm Xác nhận. Không gửi tin cho khách hàng.','Data changes only when you press Confirm. Nothing is sent to customers.'))))
  dwDivider=dwSplitter(dwBox)
  document.body.append(dwBox)
  dwHelp(true)
}
function dwContext(){
  const key=page(),here=byId('nav-'+key)?.querySelector('span')?.textContent
  dwWatching.replaceChildren(icon(here?key:'spark'),node('span',here||'TOPBXB'))
  dwWatching.title=here?t('Đang xem: ','Viewing: ')+here:'TOPBXB'
}
function deweeOpen(text=''){
  if(!me||dwTrigger.hidden||document.querySelector('dialog[open]'))return
  if(!dwBox)dwBuild()
  closePanels()
  dwContext()
  dwTips.replaceChildren(...dwExamples(dwState()).ask.slice(0,3).map(dwTip))
  if(dwBox.hidden){
    dwReturn=document.activeElement instanceof HTMLElement&&document.activeElement!==document.body?document.activeElement:dwTrigger
    dwBox.hidden=false;dwTrigger.setAttribute('aria-expanded','true');dwFit()
  }
  // A question passed in, such as from quick find, is answered by the set commands.
  if(text&&dwBox.classList.contains('chatting')){dwBox.querySelector('.dw-swap').click();dwBox.dataset.commands=''}
  const swap=dwBox.querySelector('.dw-swap')
  if(!text&&swap&&!dwBox.dataset.commands&&!dwBox.classList.contains('chatting'))swap.click()
  if(dwBox.classList.contains('chatting'))dwFocusChat()
  else dwInput.focus({preventScroll:true})
  if(text)dwRun(text)
}
function dwClose(){
  if(!dwBox||dwBox.hidden)return
  const restore=dwBox.contains(document.activeElement)
  dwDivider.cancel()
  dwBox.hidden=true;dwTrigger.setAttribute('aria-expanded','false')
  if(restore&&!dwTrigger.hidden)(dwReturn?.isConnected?dwReturn:dwTrigger).focus({preventScroll:true})
  dwReturn=null
}
function dwTip(text){return button(text,()=>{if(!dwBusy)dwRun(text)},'dw-tip')}
// Keep the input above an on-screen keyboard.
function dwFit(){
  if(!dwBox||dwBox.hidden)return
  dwDivider.fit()
  if(!window.visualViewport)return
  const {height,offsetTop}=visualViewport
  dwBox.style.setProperty('--dw-visible',Math.round(height)+'px')
  dwBox.style.setProperty('--dw-keyboard',Math.max(0,Math.round(innerHeight-height-offsetTop))+'px')
}
function dwScroll(el){el.scrollIntoView({block:'nearest'})}
// A reply arriving in the background must not interrupt work on the dashboard.
function dwFocus(el){
  if(dwBox?.contains(document.activeElement)&&!dwBox.classList.contains('chatting'))el.focus({preventScroll:true})
}
function dwReply(...content){
  const mark=node('span',null,'dw-mark');mark.append(icon('spark'))
  const body=group('dw-body',...content),line=group('dw-reply',mark,body)
  dwLog.append(line);dwScroll(line)
  return body
}
function dwHelp(first){
  const {ask,doing}=dwExamples(dwState())
  dwReply(node('p',first===true?t('Dewee ở đây hiểu một số câu theo mẫu, không phải trò chuyện tự do. Bấm thử một câu hoặc gõ tương tự:','Here Dewee understands a set of phrases, not free conversation. Try one or type something similar:')
      :first||t('Dewee ở đây làm được những việc này:','Here is what Dewee can do on this page:')),
    group('dw-set',node('strong',t('Tra cứu','Look up')),...ask.map(dwTip)),
    doing.length>0&&group('dw-set',node('strong',t('Thay đổi, luôn hỏi lại trước khi lưu','Change, always asks before saving')),...doing.map(dwTip)),
    node('small',document.querySelector('meta[name="dewee-chat"]')?t('Muốn hỏi tự do, bấm Trò chuyện ở đầu khung.','For free-form questions, press Chat at the top.')
      :t('Muốn hỏi tự do, hãy nhắn riêng cho Dewee trong kênh bạn đã kết nối.','For free-form questions, message Dewee privately in the channel you connected.')))
}
async function dwRun(text){
  // Quick find is also available while a command is saving.
  if(dwBusy){
    if(!dwInput.value)dwEdit(text)
    dwReply(node('p',t('Đang xử lý yêu cầu trước. Vui lòng chờ kết quả rồi gửi tiếp.','Wait for the previous result before sending another request.')))
    return
  }
  dwDrop()
  const ask=node('p',text,'dw-ask');dwLog.append(ask);dwScroll(ask)
  await dwStep(()=>dwAsk(text,dwState()),text)
}
// Run one planning step. Nothing here writes.
async function dwStep(plan,text){
  const log=dwLog
  dwBusy=true;log.setAttribute('aria-busy','true')
  try{
    let result=plan()
    if(result.kind==='read'){
      const data=result.all?{items:await readAll(result.op,result.args)}:await call(result.op,result.args)
      result=dwAnswer(result.intent,data,dwState())
    }
    if(result.kind==='propose')result=dwChange(result.intent,await call(...result.read),dwState())
    if(log.isConnected)dwShow(result,text)
  }catch(err){
    if(!log.isConnected)return
    const again=button(t('Thử lại','Retry'),()=>{if(!dwBusy){again.disabled=true;dwStep(plan,text)}})
    const body=dwReply(node('p',err.message,'red'),again);body.setAttribute('role','alert')
  }finally{if(log.isConnected){dwBusy=false;log.removeAttribute('aria-busy')}}
}
function dwShow(result,text){
  if(result.kind==='help')return dwHelp()
  if(result.kind==='unknown')return dwHelp(t('Dewee chưa hiểu câu này nên chưa làm gì cả. Bạn có thể thử:','Dewee did not understand that, so nothing was done. You can try:'))
  if(result.kind==='project_form'||result.kind==='team_form'){
    // Consume the request when its form opens. Replaying a first-project
    // proposal after a save would now open the ordinary project form.
    if(webDraft()){
      dwReply(node('p',t('Hoàn tất phần đang sửa rồi gửi lại yêu cầu này nhé.','Finish your current edits, then send this request again.')))
      if(!dwInput.value)dwEdit(text)
      return
    }
    if(result.kind==='team_form'){
      dwReply(node('p',t('Tạo nhóm trước, rồi gửi lại yêu cầu đã điền sẵn để tạo dự án.','Create a team first, then resend the prefilled project request.')))
      if(!dwInput.value)dwEdit(text)
      newTeam()
      return
    }
    dwReply(node('p',t('Bạn có thể sửa tên trước khi xác nhận.','You can edit the names before confirming.')))
    newProject(result.args)
    return
  }
  if(result.kind==='change')return dwPropose(result,text)
  if(result.kind==='choose'){
    const box=group('dw-options')
    for(const option of result.options){
      const pick=button('',()=>{if(dwBusy)return;for(const b of box.children)b.disabled=true;pick.setAttribute('aria-pressed','true');dwStep(()=>dwPlan(option.intent,dwState()),text)})
      pick.append(uiTwo(option.label,option.hint));box.append(pick)
    }
    dwReply(node('p',result.text),box,result.more>0&&node('small',t('Còn '+result.more+' mục khác. Gõ tên đầy đủ hơn để thu hẹp.',result.more+' more. Type a longer name to narrow it down.')))
    box.tabIndex=-1;dwFocus(box);return
  }
  if(result.kind==='missing'){dwReply(node('p',result.text));if(!dwInput.value)dwEdit(result.draft);return}
  if(result.kind==='say'){dwReply(node('p',result.text));return}
  const list=group('dw-rows',...result.rows.map(dwRow)),rest=result.total-result.rows.length
  const [key,href]=result.link||[]
  dwReply(node('p',result.text),list,rest>0&&node('small',t('Còn '+rest+' mục nữa.',rest+' more.')),
    key&&byId('nav-'+key)&&!byId('nav-'+key).hidden&&dwGo(link('',href),t('Mở ','Open ')+byId('nav-'+key).textContent.trim()))
}
function dwGo(a,label){a.append(node('span',label),icon('next'));a.className='dw-go';return a}
function dwRow(row){
  const id=encodeURIComponent(row.ref)
  const href={project:'#projects?project='+id,customer:'#customers?customer='+id,
    invoice:'#finance?tab=invoice&invoice='+id,person:enabled('members')&&'#team?member='+id,calendar:'#calendar'}[row.kind]
  const el=row.kind==='task'?button('',()=>dwOpenTask(row.ref)):href?link('',href):node('div')
  el.classList.add('dw-row')
  const mark=['customer','person'].includes(row.kind)?uiAvatar(row.label,28):node('span',null,'dw-kind')
  if(mark.className==='dw-kind')mark.append(icon({task:'work',project:'projects',invoice:'finance',calendar:'calendar'}[row.kind]))
  el.append(mark,uiTwo(row.label,row.hint),row.right?node('span',row.right,'dw-right '+(row.tone||'')):'')
  return el
}
async function dwOpenTask(ref){
  const log=dwLog
  try{
    const task=await call('tasks_get',{task_ref:ref})
    if(log.isConnected&&!document.querySelector('dialog[open]'))editTask(task)
  }catch(err){if(log.isConnected)dwReply(node('p',err.message,'red'))}
}
function dwEdit(text){
  if(text){dwInput.value=text;dwInput.setSelectionRange(text.length,text.length)}
  dwFocus(dwInput)
}
// Only the newest proposal can be confirmed.
function dwDrop(){dwPending?.(t('Đã bỏ qua, chưa lưu gì','Skipped, nothing was saved'))}
function dwPropose(change,text){
  dwDrop()
  const head=node('header',null,'dw-card-head');head.append(icon('edit'),node('strong',t('Đề xuất thay đổi · chưa lưu','Proposed change · not saved')))
  const list=node('dl')
  for(const [label,before,after] of change.rows){
    const value=node('dd')
    if(before!=null){const old=node('del',before);old.setAttribute('aria-label',t('Trước: ','Before: ')+before);value.append(old,node('span',' → '))}
    value.append(node(before==null?'span':'strong',after));list.append(node('dt',label),value)
  }
  const problem=node('p',null,'red');problem.setAttribute('role','alert')
  const key=crypto.randomUUID()
  let unsure=false
  const yes=button(t('Xác nhận','Confirm'),save,'primary'),edit=button(t('Sửa','Edit'),()=>{dwEdit(text);settle(t('Đã chuyển lại vào ô nhập để sửa','Moved back to the input for editing'))}),no=button(t('Hủy','Cancel'),()=>{settle(t('Đã hủy, chưa lưu gì','Cancelled, nothing was saved'));dwInput.focus()},'quiet')
  yes.prepend(icon('check'));edit.prepend(icon('edit'))
  const actions=group('dw-actions',yes,edit,no)
  const foot=node('small',change.version?t('Lưu theo bản '+change.version+'. Nếu có người vừa sửa, Dewee cho bạn xem bản mới trước.','Saves over version '+change.version+'. If someone just edited it, Dewee shows you the new version first.')
    :t('Tạo mới một công việc. Bạn sửa hoặc lưu trữ được sau đó.','Creates one task. You can edit or archive it later.'))
  const card=group('dw-card',head,group('dw-card-body',uiTwo(node('h3',change.title),change.context),list,problem,actions,foot))
  function settle(state,tone=''){
    dwPending=null
    // A lost answer may have been saved, so never claim that nothing happened.
    if(unsure&&tone!=='saved')state=t('Chưa rõ đã lưu hay chưa · mở mục để kiểm tra','Outcome unknown · open the record to check')
    head.querySelector('strong').textContent=state;card.className='dw-card settled '+tone;actions.remove();foot.remove();problem.textContent=''
  }
  dwPending=settle
  async function save(){
    if(dwBusy||!yes.isConnected)return
    dwFocus(card)
    dwBusy=true;yes.disabled=edit.disabled=no.disabled=true;card.setAttribute('aria-busy','true');problem.textContent=''
    let next
    try{
      const done=await dwCommit(change,key,call)
      if(!card.isConnected)return
      settle(t('Đã lưu','Saved'),'saved');head.firstChild.replaceWith(icon('check'))
      dwReply(node('p',done?.summary||t('Đã lưu thay đổi.','Changes saved.')))
      dwFocus(dwInput)
      // The person can begin a dashboard draft while this request is in flight.
      if(!webDraft())refresh()
      else if(dialog.open)dialog.addEventListener('close',()=>{if(!webDraft())refresh()},{once:true})
    }catch(err){
      if(!card.isConnected)return
      if(err.code==='VERSION_CONFLICT'){
        settle(t('Chưa lưu · đã có bản mới hơn','Not saved · a newer version exists'),'stale')
        dwReply(node('p',t('Có người vừa sửa mục này. Đây là giá trị mới nhất, bạn xem lại rồi xác nhận nhé.','Someone just changed this record. Here are the latest values to review and confirm.')))
        next=()=>({kind:'propose',intent:change.intent,read:change.op==='customers_update'?['customers_get',{customer_ref:change.args.customer_ref}]:['tasks_get',{task_ref:change.args.task_ref}]})
      }else{
        // The same key makes this button safe to press again when the answer was lost.
        // Once an answer is lost, a later refusal says nothing about the first attempt.
        unsure||=!err.code||err.http>=500
        if(unsure)head.querySelector('strong').textContent=t('Chưa rõ đã lưu hay chưa','Outcome unknown')
        problem.textContent=err.message;yes.disabled=edit.disabled=no.disabled=false;dwFocus(card)
      }
    }finally{if(card.isConnected){dwBusy=false;card.removeAttribute('aria-busy')}}
    if(next)await dwStep(next,text)
  }
  dwReply(node('p',t('Dewee hiểu yêu cầu như sau. Bạn kiểm tra rồi xác nhận nhé:','This is what Dewee understood. Check it, then confirm:')),card)
  // Focus the card, not the button, so a held Enter key can never confirm.
  card.tabIndex=-1;card.setAttribute('role','group');card.setAttribute('aria-label',t('Đề xuất thay đổi: ','Proposed change: ')+change.title)
  dwFocus(card);dwScroll(card)
}
dwTrigger.onclick=()=>dwBox&&!dwBox.hidden?dwClose():deweeOpen()
window.addEventListener('resize',dwFit)
window.visualViewport?.addEventListener('resize',dwFit)
window.visualViewport?.addEventListener('scroll',dwFit)
document.addEventListener('keydown',event=>{
  if(event.defaultPrevented||event.isComposing||event.repeat||dwTrigger.hidden||document.querySelector('dialog[open]'))return
  if((event.ctrlKey||event.metaKey)&&!event.altKey&&!event.shiftKey&&event.key.toLowerCase()==='j'){
    event.preventDefault();if(dwBox?.contains(document.activeElement))dwClose();else deweeOpen()
  }
  if(event.key==='Escape'&&dwBox&&!dwBox.hidden&&!panelOwner&&!document.querySelector(':popover-open')){
    if(!dwBox.contains(event.target)&&event.target.closest('input,textarea,select,[contenteditable]'))return
    event.preventDefault();dwClose()
  }
})
`
