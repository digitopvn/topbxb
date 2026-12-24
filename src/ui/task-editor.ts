export const taskEditor = String.raw`
function taskWhen(task){
  const when=!dayOf(task)?'':task.overdue?dayWhen(task):t('hạn ','due ')+(dueToday(task)?(task.due_at?dayWhen(task)+' ':'')+t('hôm nay','today'):dayWhen(task))
  return [task.project_name,when].filter(Boolean).join(' · ')
}
// Everything but the name is optional here, so the labels stay short.
function taskOptional(label){label.lastChild.required=false;return label}
const taskSaveLabel=()=>compactNav.matches?t('Lưu cập nhật','Save update'):t('Lưu thay đổi','Save changes')
function editTask(task,draft={}) {
  const phone=compactNav.matches
  const context=group('task-detail')
  if(!task.can_update||task.archived){
    const fact=(label,value)=>value&&group('task-fact',node('small',label),value instanceof Node?value:node('span',value))
    openForm(task.title,[group('task-facts',fact(t('Trạng thái','Status'),uiStatus(task.status,task.overdue)),
      fact(t('Phụ trách','Assignee'),uiPerson(task.assignee_name)),fact(t('Hạn chót','Deadline'),dayWhen(task)),
      task.progress!=null&&fact(t('Tiến độ','Progress'),task.progress+'%')),
      task.blocker&&uiNote('red',t('Vướng mắc','Blocker'),task.blocker),context],null,undefined,{side:true,hint:taskWhen(task)})
    return taskDetail(task,context)
  }
  const initial={...task,...draft},manage=task.can_manage
  const options=Object.entries(statuses).filter(([key])=>key!=='cancelled'||task.status===key)
  const status=group('task-choice',...options.map(([key,text])=>{
    const choice=node('label'),radio=node('input')
    radio.type='radio';radio.name='status';radio.value=key;radio.checked=radio.defaultChecked=initial.status===key
    radio.onchange=()=>update(key)
    choice.append(radio,node('span',text))
    return choice
  }))
  status.setAttribute('role','radiogroup');status.setAttribute('aria-label',t('Trạng thái','Status'))
  const blocker=bText('blocker',t('Vướng mắc','What is blocking this task?'),initial.blocker||'',task.status!=='blocked'||!!task.blocker)
  const slider=node('input'),shown=node('output')
  slider.type='range';slider.name='progress';slider.min='0';slider.max='100';slider.step='1'
  slider.value=String(task.status==='done'&&draft.progress==null?0:initial.progress??0)
  const progress=node('label',null,'task-progress')
  progress.append(group('spread',node('span',t('Tiến độ','Progress')),shown),slider,
    group('spread',node('small',t('Đang là ','Now ')+(task.progress??0)+'%'),node('small',t('Kéo hoặc dùng mũi tên ±10%. 100% là đã xong.','Drag, or use the arrows for ±10%. 100% means done.'))))
  // Reaching 100% selects Done and stepping back returns to In progress, so the two never disagree.
  function moved(){
    const full=slider.value==='100',now=status.querySelector('input:checked')?.value
    if(full&&now!=='done')status.querySelector('[value=done]').checked=true
    else if(!full&&now==='done')status.querySelector('[value=in_progress]').checked=true
    paint()
    blocker.hidden=blocker.lastChild.disabled=status.querySelector('input:checked').value!=='blocked'
  }
  function paint(){shown.textContent=slider.value+'%';slider.style.setProperty('--at',slider.value+'%');slider.setAttribute('aria-valuetext',slider.value+'%')}
  slider.oninput=moved
  slider.onkeydown=e=>{
    const step={ArrowRight:10,ArrowUp:10,ArrowLeft:-10,ArrowDown:-10}[e.key]
    if(!step)return
    e.preventDefault();slider.value=String(Math.max(0,Math.min(100,Number(slider.value)+step)))
    slider.dispatchEvent(new Event('input',{bubbles:true}))
  }
  function update(value){
    blocker.hidden=blocker.lastChild.disabled=value!=='blocked'
    progress.hidden=slider.disabled=!task.leaf||!['in_progress','blocked'].includes(value)
    if(!slider.disabled&&slider.value==='100')slider.value=String(task.status==='done'?0:Math.min(99,task.progress??0))
    paint()
  }
  update(initial.status)
  const people=members.filter(m=>m.role!=='viewer')
  if(task.assignee_ref&&!people.some(m=>m.ref===task.assignee_ref))people.push({ref:task.assignee_ref,name:task.assignee_name})
  const title=manage&&field('title',t('Tên công việc','Task name'),'text',initial.title)
  title&&title.classList.add('task-title')
  const assignee=manage&&people.length&&taskOptional(field('assignee_ref',t('Người phụ trách','Assignee'),
    [['',t('Chưa giao','Unassigned')],...choices(people)],initial.assignee_ref))
  const together=manage&&group('task-people')
  const start=manage&&taskOptional(field('start_on',t('Bắt đầu','Start date'),'date',initial.start_on||''))
  const stamp=initial.due_at?bStamp(initial.due_at):''
  const date=manage&&taskOptional(field('due_date',t('Hạn chót','Due date'),'date',stamp?stamp.slice(0,10):initial.due_date||''))
  const time=manage&&taskOptional(field('due_time',t('Giờ hạn chót','Due time'),'time',stamp.slice(11)))
  const plan=manage&&[title,together&&group('form-pair',assignee,together),group('task-when',start,date,time,node('small',t('Giờ Việt Nam. Bỏ giờ để hạn là cả ngày.','Vietnam time. Clear the time for an all-day deadline.')))]
  const note=taskOptional(bText('note',t('Ghi chú cho nhóm','Note for the team'),draft.note||''))
  note.lastChild.rows=phone?3:2
  const archive=manage&&button(t('Lưu trữ','Archive'),()=>archiveTask(task),'danger')
  let details
  if(phone&&manage){
    details=node('details',null,'task-more')
    details.append(node('summary',t('Tên, người làm, ngày và lưu trữ','Name, people, dates and archive')),group('task-plan',...plan,archive))
    details.addEventListener('invalid',()=>{details.open=true},true)
    details.open=['title','assignee_ref','collaborator_refs','start_on','due_date','due_at'].some(key=>key in draft)
  }
  const progressPart=task.leaf?progress:task.progress!=null&&group('task-rollup',group('spread',node('strong',t('Tiến độ','Progress')),node('b',task.progress+'%')),uiBar(task.progress,'',t('Tiến độ','Progress')),node('small',t('Tự tính từ việc con.','Calculated from the subtasks.')))
  const state=group('task-status',node('span',t('Trạng thái','Status'),'task-label'),status)
  const alerts=group('task-alerts')
  openForm(manage&&!phone?t('Sửa công việc','Edit task'):task.title,
    [alerts,...(manage&&!phone?[title]:[]),state,...(manage&&!phone?plan.slice(1):[]),progressPart,blocker,note,details,context],
    async (values,write)=>{
      const changes=taskChanges(task,taskValues(task,values),manage?['title',assignee&&'assignee_ref','start_on','due_date','due_at','collaborator_refs'].filter(Boolean):[])
      if(!Object.keys(changes).length)return {summary:t('Không có thay đổi.','No changes to save.')}
      const controls=[...fields.children]
      controls.forEach(c=>c.inert=true)
      try {
        const result=await write('tasks_update',{task_ref:task.ref,expected_version:task.version,...changes})
        return changes.status==='done'?{summary:t('Đã hoàn tất “','Completed “')+result.title+'”',noticeAction:dayUndo(task,result)}:result
      } catch(err) {
        if(!context.isConnected||!dialog.open)return false
        // The write may have landed. The same draft keeps its request key, so a retry cannot record it twice.
        if(err instanceof TypeError)throw Error(t('Chưa chắc cập nhật đã được lưu. Nháp vẫn còn: bấm Lưu để kiểm tra và gửi lại, không tạo bản ghi trùng.',
          'We could not confirm the update was saved. Your draft is still here: press Save to check and resend without creating a duplicate.'))
        // The chosen colleague was refused, not this person. Keep the form and explain it beside that choice.
        if(['FORBIDDEN','NOT_FOUND'].includes(err.code)&&err.field){
          if(err.field==='collaborator_refs')err.control=together?.querySelector('select')||together?.querySelector('button')
          throw err
        }
        if(err.code!=='VERSION_CONFLICT'&&!taskUnavailable(err))throw err
        await reviewTaskChanges(task,changes,err.code)
        return false
      } finally {controls.forEach(c=>c.inert=false)}
    },taskSaveLabel(),
    {side:true,hint:taskWhen(task)+t(' · bản ',' · version ')+task.version+(phone?'':t(' · Ctrl Enter để lưu, Esc để đóng',' · Ctrl Enter to save, Esc to close')),extra:[!phone&&archive]})
  if(Object.keys(draft).length)formClean=''
  taskDetail(task,context,{together,draft,alerts})
}
// The form shows a date and an optional time. The service stores one or the other.
function taskValues(task,values){
  const {due_date,due_time,collaborators,...rest}=values
  if(due_date&&rest.start_on>due_date)throw fieldError('due_date',t('Hạn chót phải từ ngày bắt đầu trở đi.','Choose a due date on or after the start.'))
  if(due_date&&due_time){
    const kept=task.due_at&&bStamp(task.due_at)===due_date+'T'+due_time
    rest.due_at=kept?task.due_at:bIso(due_date+'T'+due_time)
  }else if(due_date)rest.due_date=due_date
  else if(due_time)throw fieldError('due_date',t('Chọn ngày cho hạn chót hoặc bỏ giờ.','Choose a due date or clear the time.'))
  // Done already means 100%.
  if(rest.status==='done')delete rest.progress
  const before=editor.elements.namedItem('collaborators')?.dataset.before
  // Absent until the current people are loaded, so an early save can never clear them.
  rest.collaborator_refs=before==null||before===(collaborators||'')?undefined:(collaborators||'').split(',').filter(Boolean)
  return rest
}
function taskKeepClean(run){
  const clean=formClean===formState()
  run()
  if(clean)formClean=formState()
}
function taskOpenOther(ref){
  const other=tasks.find(r=>r.ref===ref)
  if(!other)return
  if(!save.hidden&&formClean!==formState()){
    byId('problem').textContent=t('Lưu hoặc hủy thay đổi trước khi mở việc khác.','Save or discard your changes before opening another task.')
    return byId('problem').focus()
  }
  editTask(other)
}
// Relationships, files and history arrive after the form, which stays usable if they fail.
async function taskDetail(task,box,{together,draft={},alerts}={}){
  const alive=()=>box.isConnected&&dialog.open
  let detail=task.history?task:null
  if(!detail){
    box.replaceChildren(node('small',t('Đang tải việc con, tệp và lịch sử…','Loading subtasks, files and history…')))
    try{detail=await call('tasks_get',{task_ref:task.ref})}
    catch(e){
      if(alive())box.replaceChildren(uiNote('amber',t('Chưa tải được chi tiết','Could not load the details'),e.message,button(t('Thử lại','Retry'),()=>taskDetail(task,box,{together,draft,alerts}))))
      return
    }
    if(!alive())return
  }
  if(alerts&&detail.version>task.version){
    const last=detail.history[0]
    alerts.replaceChildren(uiNote('amber',t(last.name+' vừa cập nhật việc này lúc '+dayClock(last.created_at)+' (bản '+detail.version+').',last.name+' updated this task at '+dayClock(last.created_at)+' (version '+detail.version+').'),
      t('Phần bạn đang nhập vẫn còn, chưa lưu.','What you entered is still here, not saved.'),
      button(t('So sánh','Compare'),()=>{
        try{
          const values=Object.fromEntries([...new FormData(editor)].map(([k,v])=>[k,v.trim()]).filter(([,v])=>v))
          const changes=taskChanges(task,taskValues(task,values),task.can_manage?['title','assignee_ref','start_on','due_date','due_at','collaborator_refs']:[])
          Object.keys(changes).length?reviewTaskChanges(task,changes,'VERSION_CONFLICT'):editTask({...detail,history:undefined})
        }catch(e){byId('problem').textContent=e.message}
      })))
  }
  if(together)taskKeepClean(()=>taskPeople(together,detail,draft))
  const related=(label,rows)=>rows.length&&group('task-link',node('small',label),...rows.slice(0,6).map(r=>{
    const known=tasks.find(x=>x.ref===r.ref),line=known?button('',()=>taskOpenOther(r.ref),'task-link-open'):group('')
    line.append(uiTwo(r.title,[known?.assignee_name,statuses[r.status],known&&dayOf(known)&&dayWhen(known)].filter(Boolean).join(' · ')))
    return line
  }),rows.length>6&&node('small',t('và '+(rows.length-6)+' việc nữa','and '+(rows.length-6)+' more')))
  const waits=related(t('Đang chờ','Waiting for'),detail.depends_on),holds=related(t('Đang chặn','Holding up'),detail.dependents)
  box.replaceChildren(...[
    detail.description&&group('task-part',node('strong',t('Mô tả','Description')),node('p',detail.description,'task-text')),
    !together&&detail.collaborators.length&&group('task-part',node('strong',t('Cùng làm','Working with')),group('task-faces',...detail.collaborators.map(r=>uiPerson(r.name)))),
    taskSubtasks(task,detail),
    (waits||holds)&&group('task-links',waits,holds),
    taskFiles(task),
    taskHistory(detail)
  ].filter(Boolean))
}
function taskPeople(box,detail,draft){
  const names=new Map([...members.filter(m=>m.role!=='viewer').map(m=>[m.ref,m]),...detail.collaborators.map(r=>[r.ref,r])])
  const input=node('input'),faces=group('task-faces'),before=detail.collaborators.map(r=>r.ref).sort().join(',')
  let chosen=(draft.collaborator_refs||before.split(',')).filter(Boolean)
  input.type='hidden';input.name='collaborators';input.dataset.before=before
  function draw(keep){
    input.value=[...chosen].sort().join(',')
    const left=[...names.values()].filter(r=>!chosen.includes(r.ref)&&r.ref!==detail.assignee_ref)
    const add=left.length&&select([['',t('+ Thêm người','+ Add someone')],...choices(left)],'')
    if(add){
      add.setAttribute('aria-label',t('Thêm người cùng làm','Add a collaborator'))
      add.onchange=()=>{if(add.value){chosen.push(add.value);draw(true)}}
    }
    faces.replaceChildren(...chosen.map(ref=>{
      const name=names.get(ref)?.name||t('Thành viên','Member')
      const chip=button('',()=>{chosen=chosen.filter(x=>x!==ref);draw(true)},'task-face')
      chip.append(uiAvatar(name,24),node('span',name),icon('close'))
      chip.setAttribute('aria-label',t('Bỏ ','Remove ')+name);chip.title=chip.getAttribute('aria-label')
      return chip
    }),...(add?[add]:[]))
    if(keep)faces.lastChild?.focus()
  }
  draw()
  box.replaceChildren(node('span',t('Cùng làm','Working with'),'task-label'),faces,input)
}
function taskSubtasks(task,detail){
  if(!detail.subtasks.length&&!task.can_manage)return null
  const rows=detail.subtasks.filter(r=>r.status!=='cancelled'),list=group('task-subs'),count=node('small'),status=node('p',null,'red')
  status.setAttribute('role','alert')
  const tally=()=>{count.textContent=rows.length?rows.filter(r=>r.status==='done').length+' / '+rows.length:t('chưa có','none yet')
    const rollup=fields.querySelector('.task-rollup'),latest=tasks.find(r=>r.ref===task.ref)
    if(rollup&&latest?.progress!=null){rollup.querySelector('b').textContent=latest.progress+'%';rollup.querySelector('.ui-bar').replaceWith(uiBar(latest.progress,'',t('Tiến độ','Progress')))}
  }
  function line(row){
    const known=()=>tasks.find(r=>r.ref===row.ref),may=known()?.can_update&&known()?.leaf
    const box=button('',async()=>{
      const now=known()
      if(!now||box.disabled)return
      const done=row.status!=='done';box.disabled=true;status.textContent=''
      try{
        const result=await call(done?'tasks_complete':'tasks_reopen',{task_ref:row.ref,expected_version:now.version,idempotency_key:crypto.randomUUID()})
        row.status=result.status
      }catch(e){status.textContent=e.message}
      await refresh()
      box.disabled=false;paint();tally();if(dialog.open&&document.activeElement===document.body)box.focus()
    },'task-sub-check')
    const text=node('span',row.title),el=group('task-sub',box,text)
    function paint(){
      const done=row.status==='done'
      box.setAttribute('aria-checked',String(done));el.classList.toggle('done',done)
      box.replaceChildren(...(done?[icon('check')]:[]))
      box.title=done?t('Mở lại, tiến độ về 0%','Reopen at 0%'):t('Hoàn tất','Complete')
    }
    box.setAttribute('role','checkbox');box.setAttribute('aria-label',row.title);box.disabled=!may
    paint()
    return el
  }
  list.append(...rows.map(line));tally()
  const root=group('task-part',group('spread start',node('strong',t('Việc con','Subtasks')),count),list,status)
  if(task.can_manage){
    // No name: this quick entry saves on its own and never joins the task draft.
    const input=node('input'),add=button(t('Thêm','Add'),create,'soft')
    let key
    input.maxLength=200;input.placeholder=t('Thêm việc con','Add a subtask');input.setAttribute('aria-label',input.placeholder)
    input.oninput=e=>{e.stopPropagation();key=null}
    input.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing&&!e.ctrlKey&&!e.metaKey){e.preventDefault();create()}}
    async function create(){
      const title=input.value.trim()
      if(!title||add.disabled)return input.focus()
      add.disabled=true;status.textContent=''
      try{
        const row=await call('tasks_create',{title,project_ref:task.project_ref,parent_ref:task.ref,idempotency_key:key??=crypto.randomUUID()})
        await refresh()
        rows.push({ref:row.ref,title:row.title,status:row.status});list.append(line(rows.at(-1)));input.value='';key=null;tally()
      }catch(e){explain(status,e)}
      finally{add.disabled=false;input.focus()}
    }
    root.append(group('task-add',input,add))
  }
  return root
}
function taskFiles(task){
  const manage=attachmentButton('task',task)
  if(!manage)return null
  const names=group('task-faces'),root=group('task-part',group('spread start',node('strong',labels.files),names,manage))
  manage.replaceChildren(node('span',t('Mở tệp','Open files')))
  call('files_list',{kind:'task',ref:task.ref,limit:5}).then(page=>{
    names.replaceChildren(...page.files.slice(0,4).map(f=>uiChip(f.name,'','files')),
      ...(page.files.length>4||page.next?[node('small',t('và nữa','and more'))]:[]))
    if(!page.files.length)names.append(node('small',t('Chưa có tệp','No files yet')))
  }).catch(e=>names.replaceChildren(node('small',e.message)))
  return root
}
function taskHistory(detail){
  const names={create:t('tạo việc','created it'),update:t('cập nhật','updated it'),assign:t('giao việc','assigned it'),comment:t('ghi chú','added a note'),
    complete:t('hoàn tất','completed it'),reopen:t('mở lại','reopened it'),archive:t('lưu trữ','archived it'),restore:t('khôi phục','restored it')}
  const root=node('details',null,'task-history'),list=node('ol')
  root.append(node('summary',t('Lịch sử · '+detail.history.length+' thay đổi gần nhất','History · last '+detail.history.length+(detail.history.length===1?' change':' changes'))),list)
  list.append(...detail.history.map(h=>{
    const row=node('li')
    row.append(node('small',bDate(h.created_at,true)+t(' · bản ',' · version ')+h.version),
      node('span',h.name+' '+(names[h.action]||t('cập nhật','updated it'))+(h.status?' · '+statuses[h.status]+(h.progress!=null?' '+h.progress+'%':''):'')))
    if(h.note)row.append(node('p',h.note))
    return row
  }))
  return root
}
function archiveTask(task){
  if(formClean!==formState()){
    byId('problem').textContent=t('Lưu hoặc hủy thay đổi trước khi lưu trữ.','Save or discard your changes before archiving.')
    return byId('problem').focus()
  }
  openForm(t('Lưu trữ công việc?','Archive this task?'),[group('b-detail',node('strong',task.title),
    node('p',t('Việc sẽ rời khỏi danh sách và báo cáo. Lịch sử và việc con được giữ nguyên, có thể khôi phục.','It leaves the lists and reports. Its history and subtasks stay, and you can restore it.')))],
    async (_,write)=>{
      const result=await write('tasks_archive',{task_ref:task.ref,expected_version:task.version}),key=crypto.randomUUID()
      const undo=button(t('Hoàn tác','Undo'),async()=>{
        undo.disabled=true
        try{await call('tasks_restore',{task_ref:task.ref,expected_version:result.version,idempotency_key:key});notice(t('Đã khôi phục công việc.','Task restored.'),'success');await refresh()}
        catch(e){undoFailed(undo,e)}
        dayFocus(task.ref)
      })
      return {summary:t('Đã lưu trữ “','Archived “')+task.title+'”',noticeAction:undo}
    },t('Lưu trữ','Archive'))
}
function taskChanges(task,values,managed) {
  const changes={}
  if(values.status!==task.status)changes.status=values.status
  // Reopening a completed task starts at zero without an explicit progress edit.
  const baseline=task.status==='done'?0:task.progress
  if(values.progress!=null&&Number(values.progress)!==baseline)changes.progress=Number(values.progress)
  if(values.blocker&&values.blocker!==task.blocker)changes.blocker=values.blocker
  if(values.note)changes.note=values.note
  for(const name of managed){
    if(name==='collaborator_refs'){if(values[name])changes[name]=values[name]}
    else if((values[name]??null)!==task[name])changes[name]=values[name]??null
  }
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
  const needsManager=['title','assignee_ref','collaborator_refs','start_on','due_date','due_at'].some(k=>k in draft)
  // A deadline is one choice. Carry both forms so the draft replaces a date or a time set meanwhile.
  if('due_date' in draft||'due_at' in draft)Object.assign(draft,{due_date:draft.due_date??null,due_at:draft.due_at??null})
  const allowed=(!needsManager||latest.can_manage===true)&&(latest.leaf||!('progress' in draft))
  return {draft,allowed}
}
function taskComparison(task,draft,latest) {
  const rows=group('task-diffs')
  const names={title:t('Công việc','Task'),status:t('Trạng thái','Status'),progress:t('Tiến độ','Progress'),
    blocker:t('Vướng mắc','Blocker'),assignee_ref:t('Người phụ trách','Assignee'),start_on:t('Bắt đầu','Start date'),
    collaborator_refs:t('Cùng làm','Working with'),due_date:t('Hạn chót','Due date'),note:t('Ghi chú','Note')}
  function show(key,row) {
    const value=row[key]
    if(key==='assignee_ref')return choices(members).find(([ref])=>ref===value)?.[1]||row.assignee_name||t('Chưa giao','Unassigned')
    if(key==='status')return statuses[value]
    if(key==='progress'&&value!=null)return value+'%'
    if(key==='collaborator_refs')return (value||[]).map(ref=>row.collaborators?.find(r=>r.ref===ref)?.name||choices(members).find(([id])=>id===ref)?.[1]).filter(Boolean).join(', ')||t('Để trống','None')
    if(key==='due_date')return due(row)||t('Để trống','None')
    if(key==='start_on'&&value)return due({due_date:value})
    return value||t('Để trống','None')
  }
  const note=latest?.history?.find(h=>h.version>task.version&&h.version<=latest.version&&h.note)?.note
  const current={...latest,note,collaborator_refs:latest?.collaborators?.map(r=>r.ref)}
  for(const [key,label] of Object.entries(names)){
    const edited=Object.hasOwn(draft,key)||key==='due_date'&&Object.hasOwn(draft,'due_at')
    const updated=latest&&key!=='collaborator_refs'&&(current[key]!==task[key]||key==='due_date'&&current.due_at!==task.due_at)
    if(!edited&&!updated)continue
    const copy=group('task-diff',node('strong',label))
    if(latest&&(key!=='note'||note))copy.append(group('',node('small',t('Bản mới nhất','Latest')),node('span',show(key,current))))
    if(edited)copy.append(group('mine',node('small',t('Nháp của bạn','Your draft')),node('span',show(key,draft))))
    rows.append(copy)
  }
  return rows
}
async function reviewTaskChanges(task,changes,code) {
  // A refused recipient does not necessarily mean the editor lost access to the task.
  const checkRecipient=changes.assignee_ref&&['FORBIDDEN','NOT_FOUND'].includes(code)
  const panel=group('b-detail')
  panel.tabIndex=-1
  openForm(t('Công việc vừa thay đổi','Task changed'),[panel],null,undefined,{side:true,hint:task.title,dirty:true})
  function show(message,...content) {
    const alert=uiNote('amber',message)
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
