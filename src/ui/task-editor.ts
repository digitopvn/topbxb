export const taskEditor = String.raw`
function editTask(task,draft={}) {
  const context=node('p',[task.project_name,task.assignee_name,due(task)].filter(Boolean).join(' · '))
  if(!task.can_update||task.archived)return openForm(task.title,[context,attachmentButton('task',task),node('p',statuses[task.status]),task.blocker&&node('p',task.blocker)])
  const initial={...task,...draft}
  const status=field('status',t('Trạng thái','Status'),Object.entries(statuses).filter(([s])=>s!=='cancelled'||task.status===s),initial.status)
  const blocker=bText('blocker',t('Vướng mắc','What is blocking this task?'),initial.blocker||'',task.status!=='blocked'||!!task.blocker)
  const progress=field('progress',t('Tiến độ (%)','Progress (%)'),'number',initial.progress??0)
  const percent=progress.lastChild
  percent.max='99'
  progress.append(node('small',t('Chọn Hoàn tất khi đạt 100%.','Choose Done for 100%.')))
  function update(){
    const value=status.lastChild.value
    blocker.hidden=blocker.lastChild.disabled=value!=='blocked'
    progress.hidden=percent.disabled=!task.leaf||!['in_progress','blocked'].includes(value)
    if(!percent.disabled&&percent.value==='100')percent.value='0'
  }
  status.lastChild.onchange=update;update()
  const people=members.filter(m=>m.role!=='viewer')
  if(task.assignee_ref&&!people.some(m=>m.ref===task.assignee_ref))people.push({ref:task.assignee_ref,name:task.assignee_name})
  const assignee=task.can_manage&&people.length&&field('assignee_ref',t('Người phụ trách','Assignee'),
    [['',t('Chưa giao','Unassigned')],...choices(people)],initial.assignee_ref,false)
  const start=task.can_manage&&field('start_on',t('Bắt đầu','Start date'),'date',initial.start_on||'',false)
  const end=task.can_manage&&!task.due_at&&field('due_date',t('Hạn chót','Due date'),'date',initial.due_date||'',false)
  const note=field('note',t('Ghi chú','Note'),'text',draft.note||'',false)
  openForm(task.title,[context,status,progress,blocker,assignee,start,end,attachmentButton('task',task),note],
    async (values,write)=>{
      const changes=taskChanges(task,values,[assignee,start,end].filter(Boolean).map(f=>f.lastChild.name))
      if(!Object.keys(changes).length)return {summary:t('Không có thay đổi.','No changes to save.')}
      const controls=[...fields.children]
      controls.forEach(c=>c.inert=true)
      try {
        return await write('tasks_update',{task_ref:task.ref,expected_version:task.version,...changes})
      } catch(err) {
        if(!context.isConnected||!dialog.open)return false
        if(err.code!=='VERSION_CONFLICT'&&!taskUnavailable(err))throw err
        await reviewTaskChanges(task,changes,err.code)
        return false
      } finally {controls.forEach(c=>c.inert=false)}
    })
}
function taskChanges(task,values,managed) {
  const changes={}
  if(values.status!==task.status)changes.status=values.status
  // Reopening a completed task starts at zero without an explicit progress edit.
  const baseline=task.status==='done'?0:task.progress
  if(values.progress!=null&&Number(values.progress)!==baseline)changes.progress=Number(values.progress)
  if(values.blocker&&values.blocker!==task.blocker)changes.blocker=values.blocker
  if(values.note)changes.note=values.note
  for(const name of managed)if((values[name]??null)!==task[name])changes[name]=values[name]??null
  return changes
}
function taskUnavailable(err) {
  return ['FORBIDDEN','NOT_FOUND','FEATURE_DISABLED'].includes(err.code)
}
function taskReview(task,changes,latest) {
  if(latest?.ref!==task.ref||latest.can_update!==true||latest.archived)return null
  if(!Number.isSafeInteger(latest.version)||latest.version<=task.version)return null
  // A blocker or partial progress can reopen a task. Include that status in the comparison.
  const draft={...changes}
  if(draft.blocker&&latest.status!=='blocked')draft.status='blocked'
  else if('progress' in draft&&draft.progress!==latest.progress&&!['in_progress','blocked'].includes(draft.status??latest.status))draft.status='in_progress'
  const needsManager=['assignee_ref','start_on','due_date'].some(k=>k in draft)
  const allowed=(!needsManager||latest.can_manage===true)
    &&(!latest.due_at||!('due_date' in draft))&&(latest.leaf||!('progress' in draft))
  return {draft,allowed}
}
function taskComparison(task,draft,latest) {
  const rows=group('b-section')
  const names={title:t('Công việc','Task'),status:t('Trạng thái','Status'),progress:t('Tiến độ','Progress'),
    blocker:t('Vướng mắc','Blocker'),assignee_ref:t('Người phụ trách','Assignee'),start_on:t('Bắt đầu','Start date'),
    due_date:t('Hạn chót','Due date'),note:t('Ghi chú','Note')}
  function show(key,row) {
    const value=row[key]
    if(key==='assignee_ref')return choices(members).find(([ref])=>ref===value)?.[1]||row.assignee_name||t('Chưa giao','Unassigned')
    if(key==='status')return statuses[value]
    if(key==='progress'&&value!=null)return value+'%'
    if(key==='due_date'&&row.due_at)return due(row)
    if((key==='due_date'||key==='start_on')&&value)return due({due_date:value})
    return value||t('Để trống','None')
  }
  const note=latest?.history?.find(h=>h.version>task.version&&h.version<=latest.version&&h.note)?.note
  const current={...latest,note}
  for(const [key,label] of Object.entries(names)){
    const edited=Object.hasOwn(draft,key)
    const updated=latest&&(current[key]!==task[key]||key==='due_date'&&current.due_at!==task.due_at)
    if(!edited&&!updated)continue
    const copy=group('b-copy',node('strong',label))
    if(latest&&(key!=='note'||note))copy.append(node('small',t('Hiện tại · ','Current · ')+show(key,current)))
    if(edited)copy.append(node('span',t('Bản nháp · ','Your draft · ')+show(key,draft)))
    rows.append(group('b-row',copy))
  }
  return rows
}
async function reviewTaskChanges(task,changes,code) {
  // A refused recipient does not necessarily mean the editor lost access to the task.
  const checkRecipient=changes.assignee_ref&&['FORBIDDEN','NOT_FOUND'].includes(code)
  const panel=group('b-detail')
  panel.tabIndex=-1
  openForm(t('Công việc vừa thay đổi','Task changed'),[panel])
  function show(message,...content) {
    const alert=node('strong',message,'amber')
    alert.setAttribute('role','alert')
    panel.replaceChildren(alert,...content)
    dialog.scrollTop=0
    panel.focus()
  }
  function stop() {
    byId('modal-title').textContent=t('Chưa lưu bản nháp','Draft not saved')
    show(t('Bạn không thể sửa công việc này nữa. Hãy sao chép phần đã nhập trước khi đóng.',
      'You can no longer edit this task. Copy your changes before closing.'),taskComparison(task,changes))
    refresh()
  }
  async function load(){
    show(t('Đang kiểm tra thay đổi…','Checking changes…'))
    let latest
    try {latest=await call('tasks_get',{task_ref:task.ref})}
    catch(err){
      if(!panel.isConnected||!dialog.open)return
      if(taskUnavailable(err))return stop()
      return show(err.message,taskComparison(task,changes),button(t('Kiểm tra lại','Check again'),load))
    }
    if(!panel.isConnected||!dialog.open)return
    function revise(draft,refused=checkRecipient) {
      editTask(latest,draft)
      if(!refused)return
      const picker=editor.elements.namedItem('assignee_ref')
      const message=t('Chọn người có quyền làm việc này trong dự án.','Choose someone with access to this task and project.')
      byId('problem').textContent=message
      if(picker){
        picker.setCustomValidity(message)
        picker.addEventListener('change',()=>{picker.setCustomValidity('');byId('problem').textContent=''},{once:true})
        requestAnimationFrame(()=>picker.focus())
      }
    }
    if(changes.assignee_ref&&latest?.ref===task.ref&&latest.version===task.version&&latest.can_manage===true
      &&latest.can_update===true&&!latest.archived)return revise(changes,true)
    const review=taskReview(task,changes,latest)
    if(!review)return stop()
    const {draft,allowed}=review
    const actions=group('b-tools',
      allowed&&button(t('Xem lại bản nháp','Review my draft'),()=>revise(draft),'primary'),
      button(t('Dùng bản mới nhất','Use latest version'),()=>editTask(latest)))
    show(allowed?t('Xem lại bản nháp trước khi lưu. Các mục bạn chưa sửa sẽ dùng dữ liệu mới nhất.',
      'Review your draft before saving. Fields you left alone will use the latest values.'):
      t('Một số mục không còn sửa được. Sao chép bản nháp trước khi dùng bản mới nhất.',
      'Some fields can no longer be edited. Copy your draft before using the latest version.'),
      node('p',latest.project_name+' · '+latest.title),taskComparison(task,draft,latest),actions)
  }
  if(code!=='VERSION_CONFLICT'&&!checkRecipient)return stop()
  await load()
}
`
