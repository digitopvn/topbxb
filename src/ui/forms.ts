export const forms = String.raw`
const editor=byId('edit'), fields=byId('fields'), save=byId('save'), cancel=byId('cancel')
const saveText=t('Lưu','Save'), optional=t(' (không bắt buộc)',' (optional)')
const choices=rows=>rows.map(r=>[r.ref,r.name])
function select(options,value) {
  const input=node('select')
  for(const [id,text] of options)input.add(new Option(text,id,false,id===value))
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
function openForm(title,controls,submit,action=saveText) {
  byId('modal-title').textContent=title
  fields.replaceChildren(...controls.filter(Boolean)); byId('problem').textContent=''
  save.textContent=action; save.hidden=!submit
  cancel.textContent=submit?t('Hủy','Cancel'):t('Đóng','Close')
  cancel.onclick=()=>dialog.close()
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
    save.textContent=t('Đang lưu…','Saving…')
    try {
      const result=await submit(values,write)
      if(result===false)return
      dialog.close()
      notice(result?.summary||t('Đã lưu thay đổi.','Changes saved.'))
      await refresh()
    } catch(err) {
      byId('problem').textContent=err.message
    } finally {
      save.disabled=cancel.disabled=false
      if(save.textContent===t('Đang lưu…','Saving…')) save.textContent=action
    }
  }
  if(!dialog.open)dialog.showModal()
  requestAnimationFrame(()=>fields.querySelector('input:not(:disabled),select:not(:disabled),textarea:not(:disabled),button')?.focus())
}
dialog.addEventListener('cancel',e=>{if(save.disabled)e.preventDefault()})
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
function newTask() {
  const pool=members.filter(r=>r.role!=='viewer')
  openForm(t('Tạo công việc','Create task'),[
    field('title',t('Tên công việc','Task name')),
    field('project_ref',t('Dự án','Project'),choices(projects),params().get('project')),
    pool.length&&field('assignee_ref',t('Phụ trách','Assignee'),[['',t('Chưa giao','Unassigned')],...choices(pool)],me.member_ref,false),
    field('start_on',t('Bắt đầu','Start date'),'date','',false),
    field('due_date',t('Hạn chót','Due date'),'date','',false)
  ],(v,write)=>write('tasks_create',v))
}
function editTask(task) {
  const context=node('p',[task.project_name,task.assignee_name,due(task)].filter(Boolean).join(' · '))
  if(!task.can_update)return openForm(task.title,[context,attachmentButton('task',task),node('p',statuses[task.status]),task.blocker&&node('p',task.blocker)])
  const status=field('status',t('Trạng thái','Status'),Object.entries(statuses).filter(([s])=>s!=='cancelled'||task.status===s),task.status)
  const blocker=field('blocker',t('Vướng mắc','What is blocking this task?'),'text',task.blocker||'')
  const progress=field('progress',t('Tiến độ (%)','Progress (%)'),'number',task.progress??0)
  function update(){
    const value=status.lastChild.value
    const blocked=value==='blocked'
    blocker.hidden=!blocked;blocker.lastChild.disabled=!blocked
    progress.hidden=!task.leaf||!['in_progress','blocked'].includes(value)
    progress.lastChild.disabled=progress.hidden
  }
  status.lastChild.onchange=update;update()
  const people=members.filter(m=>m.role!=='viewer')
  const assignee=task.can_manage&&people.length&&field('assignee_ref',t('Người phụ trách','Assignee'),
    [['',t('Chưa giao','Unassigned')],...choices(people)],task.assignee_ref,false)
  let changed=false
  if(assignee)assignee.lastChild.onchange=()=>{changed=true}
  const start=task.can_manage&&field('start_on',t('Bắt đầu','Start date'),'date',task.start_on||'',false)
  const end=task.can_manage&&!task.due_at&&field('due_date',t('Hạn chót','Due date'),'date',task.due_date||'',false)
  let startChanged=false,endChanged=false
  if(start)start.lastChild.onchange=()=>{startChanged=true}
  if(end)end.lastChild.onchange=()=>{endChanged=true}
  openForm(task.title,[context,status,progress,blocker,assignee,start,end,attachmentButton('task',task),field('note',t('Ghi chú','Note'),'text','',false)],
    (values,write)=>write('tasks_update',{task_ref:task.ref,expected_version:task.version,...values,
      start_on:startChanged?(values.start_on||null):undefined,due_date:endChanged?(values.due_date||null):undefined,
      assignee_ref:changed?(values.assignee_ref||null):undefined,
      progress:values.progress?Number(values.progress):undefined}))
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
