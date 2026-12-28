import { templates } from '../work/projects.js'
import { taskEditor } from './task-editor.js'

export const forms =
  taskEditor +
  String.raw`
const editor=byId('edit'), fields=byId('fields'), save=byId('save'), cancel=byId('cancel')
const saveText=t('Lưu','Save'), optional=t(' (không bắt buộc)',' (optional)')
function choices(rows) {
  if(!rows.some(r=>Array.isArray(r.teams)))return rows.map(r=>[r.ref,r.name])
  const key=text=>text.normalize().trim().replace(/\s+/g,' ').toLowerCase()
  const names=rows.map(r=>key(r.name))
  const labels=rows.map((r,i)=>{
    const matches=rows.filter((_,j)=>names[j]===names[i])
    if(matches.length===1)return r.name
    const teams=r.teams?.filter(team=>matches.some(m=>!m.teams?.includes(team)))
    return [r.name,teams?.join(', '),roles[r.role],r.ref===me.member_ref&&t('Bạn','You')].filter(Boolean).join(' · ')
  })
  const captions=labels.map(key)
  return rows.map((r,i)=>[r.ref,labels[i],captions.indexOf(captions[i])!==captions.lastIndexOf(captions[i])])
}
function select(options,value) {
  const input=node('select')
  if(!value&&options.some(o=>o[2])&&!options.some(o=>!o[0]))input.add(new Option(t('Chọn thành viên','Choose a member'),''))
  for(const [id,text,ambiguous] of options){
    const current=id===value
    const hint=current?t('Đang chọn','Current selection'):t('Trùng tên, chưa thể chọn','Same name, unavailable')
    const item=new Option(ambiguous?text+' · '+hint:text,id,false,current)
    // An existing assignment must remain in FormData even if two people now look identical.
    item.disabled=!!ambiguous&&!current
    input.add(item)
  }
  return input
}
function field(name,label,type='text',value='',required=true) {
  const input=Array.isArray(type)?select(type,value):node('input')
  if(!Array.isArray(type)){
    input.type=type; input.value=value; input.maxLength=name==='note'?4000:200
    if(type==='number'){input.min='0';input.max='100'}
  }
  input.name=name;input.required=required
  const wrap=node('label',label+(required?'':optional))
  wrap.append(input)
  return wrap
}
// side: a right-hand panel that keeps the page in view. extra: secondary actions at the start of the footer.
// dirty: treat prefilled values, or a read-only copy of a draft, as unsaved.
// formTried: a save was sent, so the form stays open until it succeeds.
// formLeave: set after openForm when leaving must do something other than close, such as return to a draft.
let formClean='',formHeld=false,formArmed=false,formTried=false,formLeave=null
const formState=()=>JSON.stringify([...new FormData(editor)].map(([k,v])=>[k,typeof v==='string'?v:v.name]))
// An inline subtask has its own save action and is intentionally absent from FormData.
const formChanged=()=>formHeld||!save.hidden&&formClean!==formState()||
  [...fields.querySelectorAll('.task-add input')].some(entry=>entry.value.trim())
function closeForm() {
  if(save.disabled)return
  if(formLeave)return formLeave()
  if(!formChanged()||formArmed)return dialog.close()
  formArmed=true
  byId('problem').textContent=t('Bạn có thay đổi chưa lưu. Bấm lần nữa để bỏ.','You have unsaved changes. Press again to discard them.')
  cancel.textContent=t('Bỏ thay đổi','Discard')
  cancel.focus()
}
// Every problem sits beside its field in the reader's language. The first one takes focus.
function fieldProblem(control){
  const state=control.validity
  if(state.valueMissing)return control.type==='checkbox'?t('Đánh dấu ô này để tiếp tục.','Tick this box to continue.'):control.tagName==='SELECT'?t('Hãy chọn một mục.','Choose an option.'):t('Hãy điền mục này.','Fill in this field.')
  if(state.typeMismatch)return control.type==='email'?t('Email chưa đúng, ví dụ ten@congty.vn.','Use an email address such as name@company.com.'):t('Đường dẫn cần bắt đầu bằng https://.','Start the link with https://.')
  if(state.rangeUnderflow)return t('Giá trị nhỏ nhất là ','The lowest value is ')+control.min+'.'
  if(state.rangeOverflow)return t('Giá trị lớn nhất là ','The highest value is ')+control.max+'.'
  if(state.badInput)return t('Giá trị này chưa đầy đủ.','This value is incomplete.')
  if(state.stepMismatch)return t('Hãy nhập số nguyên.','Use a whole number.')
  return control.validationMessage
}
// The control stays the last part of its label, because the forms find it there.
const fieldNotes=new WeakMap()
function markField(control,message){
  const old=fieldNotes.get(control),help=(control.getAttribute('aria-describedby')||'').split(' ').filter(id=>id&&id!==old?.id)
  old?.remove();fieldNotes.delete(control)
  if(message){
    const note=node('small',message,'field-problem'),home=control.closest('label,.form-field')
    note.id='problem-'+crypto.randomUUID();fieldNotes.set(control,note);help.push(note.id)
    if(home&&control.type==='checkbox')home.append(note);else if(home)control.before(note);else control.after(note)
    control.setAttribute('aria-invalid','true')
  }else control.removeAttribute('aria-invalid')
  if(help.length)control.setAttribute('aria-describedby',help.join(' '));else control.removeAttribute('aria-describedby')
}
// A check across two fields names the one to correct.
const fieldError=(field,message)=>Object.assign(Error(message),{field})
// Opens what hides a field and moves there. False means the person still cannot see it.
function reveal(control){
  for(let box=control.closest('details');box;box=box.parentElement.closest('details'))box.open=true
  if(!control.getClientRects().length)return false
  control.focus();control.scrollIntoView({block:'center'})
  return true
}
function formValid(){
  // Confirmations and receivers may have no name, and they count as much as any other field.
  const wrong=[...editor.elements].filter(control=>control.willValidate&&!control.validity.valid)
  byId('problem').textContent=''
  if(formArmed){formArmed=false;cancel.textContent=t('Hủy','Cancel')}
  for(const control of editor.elements)if(control.hasAttribute('aria-invalid')&&!wrong.includes(control))markField(control)
  for(const control of wrong)markField(control,fieldProblem(control))
  if(!wrong.length)return true
  // A form never refuses to save without saying why.
  if(!wrong.some(reveal)){byId('problem').textContent=t('Biểu mẫu còn mục chưa điền. Đóng rồi mở lại để thử lại.','This form has an incomplete field. Close it and open it again.');byId('problem').focus()}
  return false
}
function openForm(title,controls,submit,action=saveText,{side=false,hint='',extra=[],dirty=false}={}) {
  closePanels()
  byId('modal-title').textContent=title
  byId('modal-hint').replaceChildren(...[hint].flat().filter(Boolean))
  byId('modal-extra').replaceChildren(...extra.filter(Boolean))
  dialog.classList.toggle('side',side)
  fields.replaceChildren(...controls.filter(Boolean)); byId('problem').textContent=''
  save.textContent=action; save.hidden=!submit
  cancel.textContent=submit?t('Hủy','Cancel'):t('Đóng','Close')
  cancel.onclick=closeForm;formLeave=null
  const requests=new Map()
  function write(name,args) {
    const signature=JSON.stringify([name,args])
    if(!requests.has(signature))requests.set(signature,crypto.randomUUID())
    return call(name,{...args,idempotency_key:requests.get(signature)})
  }
  editor.onsubmit=async e=>{
    e.preventDefault()
    if(save.disabled||!submit||!formValid())return
    const values=Object.fromEntries([...new FormData(editor)].map(([k,v])=>[k,v.trim()]).filter(([,v])=>v))
    save.disabled=cancel.disabled=formTried=true
    save.setAttribute('aria-busy','true')
    save.textContent=t('Đang lưu…','Saving…')
    try {
      const result=await submit(values,write)
      if(result===false)return
      dialog.close()
      const returnTo=document.activeElement?.id
      notice(result?.summary||t('Đã lưu thay đổi.','Changes saved.'),'success',result?.noticeAction)
      const loaded=await refresh()
      if(loaded&&document.activeElement===document.body){
        const target=byId(returnTo)||byId('timeline-today')||main.querySelector('h1')
        target?.focus({preventScroll:true})
        target?.scrollIntoView({block:'nearest'})
      }
    } catch(err) {
      const control=err.control||err.field&&editor.elements.namedItem(err.field)
      if(control?.closest&&reveal(control))markField(control,err.message)
      else{
        explain(byId('problem'),err)
        byId('problem').focus()
      }
    } finally {
      save.removeAttribute('aria-busy')
      save.disabled=cancel.disabled=false
      if(save.textContent===t('Đang lưu…','Saving…')) save.textContent=action
    }
  }
  if(!dialog.open)dialog.showModal()
  fields.scrollTop=0;formArmed=formTried=false;formClean=dirty?'':formState();formHeld=dirty&&!submit
  requestAnimationFrame(()=>{
    const first=fields.querySelector('input:not(:disabled),select:not(:disabled),textarea:not(:disabled),button')
    if(first)first.focus()
    // A step without fields starts at its title, never at the confirm button.
    else if(!dialog.contains(document.activeElement)){byId('modal-title').tabIndex=-1;byId('modal-title').focus()}
  })
}
dialog.addEventListener('cancel',e=>{e.preventDefault();closeForm()})
// A browser may skip cancel on a second Escape and close at once, so handle the key as well.
// While saving, the fields are inert and the key arrives at the page, so listen there.
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&dialog.open&&!e.defaultPrevented&&!e.isComposing&&document.querySelectorAll('dialog[open]').length===1){e.preventDefault();if(!e.repeat)closeForm()}
})
// Holding Enter must not press the next button, or submit the form that the first press opened.
document.addEventListener('keydown',e=>{if(e.repeat&&e.key==='Enter'&&e.target.closest?.('button,summary,a,input,select'))e.preventDefault()},true)
// Both ends must land on the backdrop, never the scrollbar, an inside drag or a control beneath it.
// Waiting for click keeps the dialog modal for the whole tap.
function dismissOnBackdrop(box,dismiss,surface=box){
  let startedOutside=false
  function outside(e){
    if(!box.open||e.target!==box)return false
    const rect=surface.getBoundingClientRect()
    return e.clientX<rect.left||e.clientX>=rect.right||e.clientY<rect.top||e.clientY>=rect.bottom
  }
  box.addEventListener('pointerdown',e=>{startedOutside=e.isPrimary&&e.button===0&&outside(e)})
  box.addEventListener('pointercancel',()=>{startedOutside=false})
  box.addEventListener('click',e=>{
    const close=startedOutside&&outside(e)
    startedOutside=false
    if(!close)return
    e.preventDefault();e.stopPropagation()
    dismiss(e)
  })
}
dismissOnBackdrop(dialog,closeForm)
byId('modal-close').onclick=closeForm
editor.noValidate=true
editor.addEventListener('input',e=>{
  if(e.target.hasAttribute('aria-invalid')&&e.target.validity.valid)markField(e.target)
  if(!formArmed)return
  formArmed=false;byId('problem').textContent='';cancel.textContent=t('Hủy','Cancel')
})
editor.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!e.repeat&&!save.hidden&&!save.disabled){e.preventDefault();editor.requestSubmit(save)}
})
function organization(create) {
  const title=create?t('Tạo công ty','Create organization'):t('Đổi tên công ty','Rename organization')
  openForm(title,[field('name',t('Tên công ty','Organization name'),'text',create?'':me.organization)],
    async (v,write)=>{
      const result=await write(create?'organizations_create':'organizations_update',v)
      if(create)location.assign('/organizations?manage=1')
      return result
    },title,{hint:create?t('Công ty mới có dữ liệu, thành viên và nhắc việc riêng. Bạn là chủ công ty.','A new organization has its own data, members and reminders. You become its owner.'):
      t('Mọi thành viên sẽ thấy tên mới.','Everyone in the organization will see the new name.')})
}
function newTeam() {
  openForm(t('Tạo nhóm','Create team'),[field('name',t('Tên nhóm','Team name'))],(v,write)=>write('teams_create',v))
}
function addMember(team) {
  const pool=members.filter(r=>!r.teams.includes(team.name))
  openForm(t('Thêm vào ','Add to ')+team.name,pool.length?[field('member_ref',t('Thành viên','Member'),choices(pool)),node('small',t('Người này sẽ xem được dự án của nhóm theo vai trò của họ.','They will see this team’s projects according to their role.'))]:[node('p',t('Mọi thành viên đã ở trong nhóm này.','Everyone is already in this team.'))],
    pool.length&&((v,write)=>write('teams_set_member',{team_ref:team.ref,...v})))
}
function invite() {
  const available=Object.entries(roles).filter(([key])=>key!=='owner'&&(key!=='admin'||me.role==='owner'))
  const role=field('role',t('Vai trò','Role'),available,'member'),pick=role.lastChild,help=node('small',teamRoleAbout('member'))
  pick.onchange=()=>{help.textContent=teamRoleAbout(pick.value)};role.append(help)
  openForm(t('Mời thành viên','Invite teammate'),[field('email','Email','email'),role],async values=>{await inviteReview(values);return false},t('Xem trước','Review'))
}
// Always show the exact recipient and role before an email is sent.
async function inviteReview(values) {
  try{
    const preview=await call('members_invite',values)
    openForm(t('Gửi lời mời?','Send invitation?'),[node('p',preview.recipient+' · '+roles[preview.role]),node('p',teamRoleAbout(preview.role))],
      async(_,write)=>{const done=await write('members_invite',{...values,confirm:true});return done.sent?{summary:t('Đã gửi lời mời tới ','Invitation sent to ')+preview.recipient+'.'}:done},t('Gửi lời mời','Send invitation'))
  }catch(e){if(dialog.open)throw e;notice(e.message,'error')}
}
function newCustomer() {
  const name=field('name',t('Tên khách hàng','Name')),phone=field('phone',t('Điện thoại','Phone'),'tel','',false),email=field('email','Email','email','',false)
  const others=admin?members.filter(m=>m.role!=='viewer'&&m.ref!==me.member_ref):[]
  // An omitted owner keeps the service default, even if the member directory is unavailable.
  const owner=others.length&&field('owner_ref',t('Phụ trách','Owner'),[['',t('Tôi','Me')],...choices(others)],'',false)
  openForm(t('Thêm khách hàng','Add customer'),[
    name,
    field('kind',t('Loại khách','Type'),[['company',t('Công ty','Company')],['individual',t('Cá nhân','Individual')]]),
    group('form-pair',phone,email),custDuplicateHint(name.lastChild,phone.lastChild,email.lastChild),
    owner,field('next_step',t('Bước tiếp theo','Next step'),'text','',false)
  ],async(v,write)=>{
    const saved=await write('customers_create',v),same=saved.duplicates?.map(r=>r.name)
    const summary=same?.length?saved.summary+t(' Có thể trùng với ',' It may duplicate ')+same.join(', ')+t('. Hãy đối chiếu.','. Please review.'):saved.summary
    const noticeAction=button(t('Mở hồ sơ','View profile'),()=>{dismissNotice();location.hash='#customers?customer='+encodeURIComponent(saved.ref)})
    return {summary,noticeAction}
  })
}
// A select with an accentless search above it once the list is long.
function dirPick(name,label,rows,value='',required=false) {
  const wrap=field(name,label,[['',required?t('Chọn một mục','Choose one'):t('Chưa chọn','None')],...choices(rows)],value,required),control=wrap.lastChild
  if(rows.length<8)return wrap
  const search=node('input'),all=[...control.options];search.type='search';search.placeholder=t('Lọc theo tên','Filter by name');search.setAttribute('aria-label',search.placeholder+' · '+label)
  search.oninput=()=>{for(const o of control.options)if(!all.includes(o))all.push(o)
    const chosen=control.value,term=dirFold(search.value);control.replaceChildren(...all.filter(o=>!o.value||o.value===chosen||dirFold(o.text).includes(term)));control.value=chosen}
  search.onkeydown=e=>{if(e.key==='Enter')e.preventDefault()}
  wrap.insertBefore(search,control);return wrap
}
const starterTasks=`+JSON.stringify(templates)+String.raw`
function firstProjectDefaults(){
  const limit=120-t('Nhóm của ','’s team').length
  const person=(me.name||'').trim().slice(0,limit).replace(/[\uD800-\uDBFF]$/,'').trimEnd()
  return {name:t('Công việc của tôi','My work'),team_name:person?t('Nhóm của '+person,person+'’s team'):t('Nhóm của tôi','My team')}
}
function firstProjectHint(){
  return t('Khi bạn xác nhận, TOPBXB sẽ tạo dự án và một nhóm mới chỉ gồm mình bạn.','When you confirm, TOPBXB will create the project and a new team with only you in it.')
}
function newProject({customer_ref='',template,name:projectName,team_name,first_task}={}) {
  const work=enabled('tasks'),tiles=group('dir-tiles'),tasksBox=group('dir-starter'),lang=vi?1:0
  const first=me.can_start_first_project&&!teams.length,defaults=first&&firstProjectDefaults()
  template=work&&!(first&&first_task)?template??(first?'':'event'):''
  const task=first&&work&&field('first_task',t('Việc đầu tiên giao cho bạn','First task for you'),'text',first_task||'',false)
  if(task)task.lastChild.placeholder=t('Ví dụ, đặt địa điểm tổ chức','e.g. Book the venue')
  tiles.setAttribute('role','radiogroup');tiles.setAttribute('aria-label',t('Mẫu công việc','Task template'))
  const kinds=[['event','calendar',t('Sự kiện','Event')],['social','crm','Social']]
  if(first)kinds.unshift(['','projects',t('Tự nhập','Write my own')])
  else kinds.push(['','projects',t('Trống','Blank')])
  for(const [key,symbol,title] of kinds){
    const tile=node('label',null,'dir-tile'),radio=node('input');radio.type='radio';radio.name='template';radio.value=key;radio.checked=key===template
    radio.onchange=()=>starters(key)
    const detail=key?starterTasks[key].map(r=>r[lang]).join(', '):first?t('Thêm một việc hoặc để trống','Add one task or leave it blank'):t('Tự thêm việc từ đầu','Add your own tasks')
    tile.append(radio,icon(symbol),node('strong',title),node('small',detail));tiles.append(tile)
  }
  function starters(key){
    template=key;tasksBox.hidden=!key;pair.hidden=!key
    if(task)task.hidden=task.lastChild.disabled=!!key
    for(const input of pair.querySelectorAll('input,select'))input.disabled=!key
    tasksBox.replaceChildren(...(key?[node('strong',t('Việc tạo sẵn','Starter tasks')),...starterTasks[key].map((r,i)=>{const row=node('label'),box=node('input');box.type='checkbox';box.checked=true;box.dataset.task=i;row.append(box,node('span',r[lang]));return row})]:[]))
  }
  const name=field('name',t('Tên dự án','Project name'),'text',projectName||(first?defaults.name:'')),client=customers.length&&dirPick('customer_ref',t('Khách hàng','Customer'),customers,customer_ref)
  const team=first?field('team_name',t('Tên nhóm mới','New team name'),'text',team_name||defaults.team_name):field('team_ref',t('Nhóm','Team'),choices(teams))
  if(first)team.lastChild.maxLength=120
  const who=field('assignee_ref',t('Giao việc cho','Assign tasks to'),[['',t('Chưa giao','Unassigned')]],'',false),end=field('due_date',t('Hạn hoàn tất','Due date'),'date','',false)
  const pair=group('form-pair',who,end);end.append(node('small',t('Áp dụng cho các việc tạo sẵn.','Applies to the starter tasks.')))
  // Tasks can only go to people who can open the project.
  const people=()=>{const group=teams.find(r=>r.ref===team.lastChild.value)?.name,old=who.lastChild.value,pool=members.filter(r=>r.role!=='viewer'&&(['owner','admin'].includes(r.role)||r.teams.includes(group)))
    who.lastChild.replaceChildren(...select([['',t('Chưa giao','Unassigned')],...choices(pool)]).options);who.lastChild.value=pool.some(r=>r.ref===old)?old:''}
  if(first)who.lastChild.add(new Option(t('Tôi','Me'),'me'))
  else{team.lastChild.onchange=people;people()}
  starters(template)
  const presets=node('details',null,'first-presets')
  if(first&&work){
    const summary=node('summary',t('Dùng mẫu có sẵn','Use a starter template'))
    const label=()=>{summary.textContent=template?t('Mẫu đang dùng','Selected template')+' · '+kinds.find(([key])=>key===template)[2]:t('Dùng mẫu có sẵn','Use a starter template')}
    presets.open=!!template;presets.append(summary,tiles);tiles.addEventListener('change',label);label()
  }
  const controls=first?[task,group('form-pair',name,team),client,work&&presets]:[work&&tiles,name,client?group('form-pair',client,team):team]
  const submit=first?t('Tạo nhóm và dự án','Create team and project'):t('Tạo dự án','Create project')
  const hint=first?firstProjectHint():work?t('Bắt đầu từ mẫu để có ngay danh sách việc.','Start from a template to get a task list right away.'):''
  let made
  openForm(first?t('Dự án đầu tiên','Your first project'):submit,[...controls,work&&pair,work&&tasksBox],async({template:kind,assignee_ref,due_date,...v},write)=>{
    const picked=kind?[...tasksBox.querySelectorAll('input:checked')].map(b=>starterTasks[kind][b.dataset.task][lang]):[]
    // The untouched template is one atomic write. Anything else adds tasks after the project.
    const whole=kind&&picked.length===starterTasks[kind].length&&!assignee_ref&&!due_date
    if((first||!whole)&&!fields.inert){fields.inert=true;dialog.addEventListener('close',()=>{fields.inert=false},{once:true})}
    try{
      made??=await write(first?'projects_start':'projects_create',{...v,...(first?{confirm:true}:{}),...(whole?{template:kind}:{})})
    }catch(e){
      fields.inert=false
      if(first&&e.code==='FORBIDDEN'&&!e.field)throw Error(t('Quyền hoặc nhóm của bạn vừa thay đổi. Kiểm tra lại trang Dự án trước khi tạo.','Your access or team changed. Check Projects again before creating a project.'))
      throw e
    }
    if(!whole){
      let n=0
      try{for(const title of picked){await write('tasks_create',{title,project_ref:made.ref,assignee_ref,due_date});n++}}
      catch(e){dialog.addEventListener('close',refresh,{once:true});throw Error(t('Dự án đã tạo, mới thêm được '+n+' / '+picked.length+' việc. Thử lại để thêm phần còn thiếu. ','The project exists with '+n+' of '+picked.length+' tasks. Try again to add the rest. ')+e.message)}
    }
    if(page()==='projects')bParam({project:made.ref})
    const created=t('Đã tạo dự án “','Created “')+v.name+'”'+(first?t(' trong nhóm mới “',' in the new team “')+v.team_name+'”':'')
    return {summary:created+(v.first_task?t('. Việc “'+v.first_task+'” đã giao cho bạn.','. “'+v.first_task+'” is assigned to you.'):picked.length?t(' với '+picked.length+' việc.',' with '+picked.length+(picked.length===1?' task.':' tasks.')):'.')}
  },submit,{hint,dirty:!!(projectName||first&&(team_name||first_task))})
  requestAnimationFrame(()=>(task&&!task.hidden?task:name).lastChild.focus())
}
// A record form that meets a newer version is not a dead end. Fields the person left alone take the new value,
// their draft stays in the others, every change is shown, and the next save uses the version just read.
// parts: [key, label element, read(row), name(row) for a value the select does not list]
function formFresh(row,load,parts) {
  const panel=group('form-fresh');panel.tabIndex=-1
  const items=parts.filter(p=>p[1]).map(([key,wrap,read=r=>r[key],name])=>{
    const control=wrap.querySelector('select,textarea,input:not([type=search])')
    return {key,control,name,label:wrap.firstChild.textContent.replace(optional,''),read:r=>String(read(r)??'').replace(/\r\n?/g,'\n'),start:control.value}
  })
  const shown=({control},value)=>control.options?[...control.options].find(o=>o.value===value)?.text||value:!value?t('Để trống','Empty'):control.type==='date'?value.split('-').reverse().join('/'):value
  const fresh={row,panel,edited:key=>items.some(p=>p.key===key&&p.control.value!==p.start),async save(run){
    try{return await run(fresh.row)}catch(e){
      if(e.code!=='VERSION_CONFLICT')throw e
      const latest=await load(),diffs=[]
      for(const p of items){
        const now=p.read(latest),mine=p.control.value,kept=mine!==p.start
        if(p.control.options){
          const own=[...p.control.options].find(o=>o.value===now)
          if(own)own.disabled=false;else p.control.add(new Option(p.name?.(latest)||now,now))
        }
        if(now!==p.read(fresh.row))diffs.push(group('task-diff',node('strong',p.label),group('',node('small',t('Bản mới nhất','Latest')),node('span',shown(p,now))),
          kept&&mine!==now&&group('mine',node('small',t('Nháp của bạn','Your draft')),node('span',shown(p,mine)))))
        if(!kept)p.control.value=now
        p.start=now
      }
      fresh.row=latest
      for(const p of items)p.control.dispatchEvent(new Event('change'))
      panel.replaceChildren(uiNote('amber',t('Người khác vừa sửa mục này, chưa lưu bản của bạn','Someone else just changed this, so yours is not saved yet'),diffs.length?
        t('Ô bạn chưa sửa đã lấy giá trị mới. Ô bạn đã sửa vẫn giữ bản nháp. Xem lại rồi lưu lần nữa.','Fields you left alone now show the new value. Fields you edited keep your draft. Review, then save again.'):
        t('Các ô ở đây không đổi. Bản nháp vẫn còn, hãy lưu lần nữa.','Nothing in this form changed. Your draft is still here, so save again.')),diffs.length&&group('task-diffs',...diffs))
      panel.focus();return false
    }
  }}
  return fresh
}
function contactForm(r) {
 const canAssign=admin&&members.length&&(!r.owner_ref||members.some(x=>x.ref===r.owner_ref))
 const owner=canAssign&&field('owner_ref',t('Phụ trách','Owner'),[['',t('Chưa giao','Unassigned')],...choices(members.filter(x=>x.role!=='viewer'))],r.owner_ref,false)
 const name=field('name',t('Tên','Name'),'text',r.name),phone=field('phone',t('Điện thoại','Phone'),'tel',r.phone||'',false),email=field('email','Email','email',r.email||'',false),step=bText('next_step',t('Việc tiếp theo','Next step'),r.next_step||'',false)
 const fresh=formFresh(r,()=>call('customers_get',{customer_ref:r.ref}),[['name',name],['phone',phone],['email',email],['owner_ref',owner,undefined,x=>members.find(m=>m.ref===x.owner_ref)?.name],['next_step',step]])
 openForm(r.name,[fresh.panel,name,phone,email,owner,step],(v,w)=>fresh.save(row=>
  w('customers_update',{...v,customer_ref:r.ref,expected_version:row.version,owner_ref:fresh.edited('owner_ref')?(v.owner_ref||null):undefined,email:v.email||null,phone:v.phone||null,next_step:v.next_step||null})))
}
// Presets come from a board column, a project page or Quick find.
function newTask({title='',project_ref,status}={}) {
  if(me.can_start_first_project){
    if(project_ref)return notice(t('Dự án này chỉ được chia sẻ để xem. Hãy tạo dự án đầu tiên của bạn.','This project is read-only. Create your own first project instead.'),'info',button(t('Tạo dự án','New project'),()=>newProject({first_task:title})))
    return newProject({first_task:title})
  }
  const pool=members.filter(r=>r.role!=='viewer')
  const time=field('due_time',t('Giờ hạn chót','Due time'),'time','',false)
  time.append(node('small',t('Giờ Việt Nam. Để trống nếu hạn là cả ngày.','Vietnam time. Leave empty for an all-day deadline.')))
  openForm(t('Tạo công việc','Create task'),[
    field('title',t('Tên công việc','Task name'),'text',title),
    field('project_ref',t('Dự án','Project'),choices(projects),project_ref||params().get('project')),
    pool.length&&field('assignee_ref',t('Phụ trách','Assignee'),[['',t('Chưa giao','Unassigned')],...choices(pool)],me.member_ref,false),
    group('form-pair',field('start_on',t('Bắt đầu','Start date'),'date','',false),field('due_date',t('Hạn chót','Due date'),'date','',false)),
    time,
    bText('note',t('Ghi chú','Note'),'',false)
  ],({due_time,...v},write)=>{
    if(due_time&&!v.due_date)throw fieldError('due_date',t('Chọn ngày cho hạn chót hoặc bỏ giờ.','Choose a due date or clear the time.'))
    if(v.start_on&&v.due_date&&v.start_on>v.due_date)throw fieldError('due_date',t('Hạn chót phải từ ngày bắt đầu trở đi.','Choose a due date on or after the start.'))
    if(due_time){v.due_at=bIso(v.due_date+'T'+due_time);delete v.due_date}
    return write('tasks_create',{...v,...(status==='in_progress'?{status}:{})})
  },t('Tạo công việc','Create task'),{hint:status?t('Cột ','Column ')+statuses[status]:''})
}
function chooseSchedule() {
  const s=schedule?.schedule
  const pair=(...items)=>group('form-pair',...items)
  const here=Intl.DateTimeFormat().resolvedOptions().timeZone
  const zones=[...new Set(['Asia/Ho_Chi_Minh',s?.timezone,here])].filter(Boolean).map(zone=>[zone,setZone(zone)])
  openForm(t('Nhắc việc cá nhân','Personal reminders'),[
    pair(field('brief_at',t('Bản tin buổi sáng','Morning brief'),'time',s?.brief_at||'08:30'),
      field('weekends',t('Ngày nhận','Days'),[['0',t('Thứ Hai – Thứ Sáu','Monday – Friday')],['1',t('Cả tuần','Every day')]],String(s?.weekends??0))),
    pair(field('quiet_start',t('Yên lặng từ','Quiet from'),'time',s?.quiet_start||'18:30'),
      field('quiet_end',t('Đến sáng hôm sau','Until the next morning'),'time',s?.quiet_end||'08:00')),
    field('timezone',t('Múi giờ','Time zone'),zones,s?.timezone||'Asia/Ho_Chi_Minh')
  ],(v,write)=>{
    if(v.quiet_end>=v.quiet_start||v.brief_at<v.quiet_end||v.brief_at>=v.quiet_start)
      throw fieldError(v.quiet_end>=v.quiet_start?'quiet_end':'brief_at',t('Bản tin phải nằm ngoài giờ yên lặng, và giờ yên lặng phải kéo qua đêm.','The brief must fall outside quiet hours, and quiet hours must run overnight.'))
    return write('schedules_set',{...v,weekends:v.weekends==='1'})
  },schedule.active?saveText:t('Bật nhắc việc','Enable reminders'),
    {hint:t('Bản tin sáng và nhắc hạn chỉ gửi cho bạn, tại ','The morning brief and deadline reminders are sent only to you, for ')+me.organization+'.'})
}
`
