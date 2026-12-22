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
// dirty: treat prefilled values as an unsaved draft.
let formClean='',formArmed=false
const formState=()=>JSON.stringify([...new FormData(editor)].map(([k,v])=>[k,typeof v==='string'?v:v.name]))
function closeForm() {
  if(save.disabled)return
  const changed=!save.hidden&&formClean!==formState()
  if(!changed||formArmed)return dialog.close()
  formArmed=true
  byId('problem').textContent=t('Bạn có thay đổi chưa lưu. Bấm lần nữa để bỏ.','You have unsaved changes. Press again to discard them.')
  cancel.textContent=t('Bỏ thay đổi','Discard')
  cancel.focus()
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
  cancel.onclick=closeForm
  const requests=new Map()
  function write(name,args) {
    const signature=JSON.stringify([name,args])
    if(!requests.has(signature))requests.set(signature,crypto.randomUUID())
    return call(name,{...args,idempotency_key:requests.get(signature)})
  }
  editor.onsubmit=async e=>{
    e.preventDefault()
    if(save.disabled||!submit)return
    const values=Object.fromEntries([...new FormData(editor)].map(([k,v])=>[k,v.trim()]).filter(([,v])=>v))
    save.disabled=cancel.disabled=true
    save.setAttribute('aria-busy','true')
    save.textContent=t('Đang lưu…','Saving…')
    try {
      const result=await submit(values,write)
      if(result===false)return
      dialog.close()
      const returnTo=document.activeElement?.id
      notice(result?.summary||t('Đã lưu thay đổi.','Changes saved.'),'success',result?.noticeAction)
      const loaded=await refresh()
      if(loaded&&returnTo&&document.activeElement===document.body){
        const target=byId(returnTo)||byId('timeline-today')||main.querySelector('h1')
        target?.focus({preventScroll:true})
        target?.scrollIntoView({block:'nearest'})
      }
    } catch(err) {
      byId('problem').textContent=err.message
      byId('problem').focus()
    } finally {
      save.removeAttribute('aria-busy')
      save.disabled=cancel.disabled=false
      if(save.textContent===t('Đang lưu…','Saving…')) save.textContent=action
    }
  }
  if(!dialog.open)dialog.showModal()
  fields.scrollTop=0;formArmed=false;formClean=dirty?'':formState()
  requestAnimationFrame(()=>fields.querySelector('input:not(:disabled),select:not(:disabled),textarea:not(:disabled),button')?.focus())
}
dialog.addEventListener('cancel',e=>{e.preventDefault();closeForm()})
dialog.addEventListener('pointerdown',e=>{if(e.target===dialog&&dialog.classList.contains('side'))closeForm()})
byId('modal-close').onclick=closeForm
editor.addEventListener('input',()=>{
  if(!formArmed)return
  formArmed=false;byId('problem').textContent='';cancel.textContent=t('Hủy','Cancel')
})
editor.addEventListener('keydown',e=>{
  if((e.ctrlKey||e.metaKey)&&e.key==='Enter'&&!save.hidden&&!save.disabled){e.preventDefault();editor.requestSubmit(save)}
})
function organization(create) {
  const title=create?t('Tạo công ty','Create organization'):t('Đổi tên công ty','Rename organization')
  openForm(title,[field('name',t('Tên công ty','Organization name'),'text',create?'':me.organization)],
    async (v,write)=>{
      const result=await write(create?'organizations_create':'organizations_update',v)
      if(create)location.assign('/organizations?manage=1')
      return result
    },title)
}
function newTeam() {
  openForm(t('Tạo nhóm','Create team'),[field('name',t('Tên nhóm','Team name'))],(v,write)=>write('teams_create',v))
}
function addMember(team) {
  openForm(t('Thêm vào ','Add to ')+team.name,[field('member_ref',t('Thành viên','Member'),choices(members))],
    (v,write)=>write('teams_set_member',{team_ref:team.ref,...v}))
}
function invite() {
  const available=Object.entries(roles).filter(([key])=>key!=='owner'&&(key!=='admin'||me.role==='owner'))
  openForm(t('Mời thành viên','Invite teammate'),[field('email','Email','email'),field('role',t('Vai trò','Role'),available,'member')],
    async values=>{
      const preview=await call('members_invite',values)
      openForm(t('Gửi lời mời?','Send invitation?'),[node('p',preview.recipient+' · '+roles[preview.role])],
        (_,write)=>write('members_invite',{...values,confirm:true}),t('Gửi lời mời','Send invitation'))
      return false
    },t('Xem trước','Review'))
}
function newCustomer() {
  openForm(t('Thêm khách hàng','Add customer'),[
    field('name',t('Tên khách hàng','Name')),
    field('kind',t('Loại khách','Type'),[['company',t('Công ty','Company')],['individual',t('Cá nhân','Individual')]]),
    field('email','Email','email','',false),field('next_step',t('Bước tiếp theo','Next step'),'text','',false)
  ],(v,write)=>write('customers_create',v))
}
function newProject() {
  openForm(t('Tạo dự án','Create project'),[
    field('name',t('Tên dự án','Project name')),
    field('team_ref',t('Nhóm','Team'),choices(teams)),
    customers.length&&field('customer_ref',labels.customers,[['',t('Chưa chọn','None')],...choices(customers)],'',false),
    enabled('tasks')&&field('template',t('Mẫu công việc','Task template'),[
      ['',t('Dự án trống','Blank project')],['event',t('Sự kiện','Event')],['social',t('Mạng xã hội','Social media')]
    ],'',false)
  ],(v,write)=>write('projects_create',v))
}
function contactForm(r) {
 const canAssign=admin&&members.length&&(!r.owner_ref||members.some(x=>x.ref===r.owner_ref))
 const owner=canAssign&&field('owner_ref',t('Phụ trách','Owner'),[['',t('Chưa giao','Unassigned')],...choices(members.filter(x=>x.role!=='viewer'))],r.owner_ref,false)
 let change=false
 if(owner)owner.lastChild.onchange=()=>{change=true}
 openForm(r.name,[field('name',t('Tên','Name'),'text',r.name),field('phone',t('Điện thoại','Phone'),'tel',r.phone||'',false),
 field('email','Email','email',r.email||'',false),owner,bText('next_step',t('Việc tiếp theo','Next step'),r.next_step||'',false)],
 (v,w)=>w('customers_update',{...v,customer_ref:r.ref,expected_version:r.version,owner_ref:change?(v.owner_ref||null):undefined,email:v.email||null,phone:v.phone||null,next_step:v.next_step||null}))
}
// Presets come from a board column, a project page or Quick find.
function newTask({title='',project_ref,status}={}) {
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
    if(due_time&&!v.due_date)throw Error(t('Chọn ngày cho hạn chót hoặc bỏ giờ.','Choose a due date or clear the time.'))
    if(due_time){v.due_at=bIso(v.due_date+'T'+due_time);delete v.due_date}
    return write('tasks_create',{...v,...(status==='in_progress'?{status}:{})})
  },t('Tạo công việc','Create task'),{hint:status?t('Cột ','Column ')+statuses[status]:''})
}
function chooseSchedule() {
  const s=schedule?.schedule
  openForm(t('Nhắc việc cá nhân','Personal reminders'),[
    node('p',t('Nhận bản tin sáng và nhắc hạn qua tin riêng hoặc email.','Get a private morning brief and deadline reminders by DM or email.')),
    field('brief_at',t('Giờ nhận bản tin','Morning brief'),'time',s?.brief_at||'08:30'),
    field('weekends',t('Ngày làm việc','Workdays'),[['0',t('Thứ Hai – thứ Sáu','Monday – Friday')],['1',t('Cả tuần','Every day')]],String(s?.weekends??0)),
    node('small',(s?.timezone||'Asia/Ho_Chi_Minh')+' · '+t('Giờ yên lặng ','Quiet hours ')+(s?.quiet_start||'18:30')+' – '+(s?.quiet_end||'08:00'))
  ],(v,write)=>write('schedules_set',{...v,weekends:v.weekends==='1',timezone:s?.timezone,
    quiet_start:s?.quiet_start,quiet_end:s?.quiet_end}),schedule.active?saveText:t('Bật nhắc việc','Enable reminders'))
}
`
