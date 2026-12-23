// Offboarding: every open task and customer gets a receiver before access is revoked.
export const handoffForm = String.raw`
async function handStart(person) {
  openForm(t('Bàn giao trước khi gỡ ','Hand over before removing ')+person.name,[dirBusy(t('Đang tìm việc và khách hàng cần bàn giao…','Finding tasks and customers to hand over…'))])
  const wait=fields.firstChild
  try{
    const [work,clients]=await Promise.all([enabled('tasks')&&enabled('projects')?readAll('tasks_find',{assignee_ref:person.ref}):[],enabled('customers')?readAll('customers_find'):[]])
    if(wait.isConnected)handForm(person,work.filter(r=>r.open),clients.filter(c=>c.owner_ref===person.ref))
  }catch(e){if(wait.isConnected)fields.replaceChildren(uiNote('red','',e.message,button(t('Thử lại','Retry'),()=>handStart(person))))}
}
function handForm(person,work,clients) {
  const pool=members.filter(m=>m.role!=='viewer'&&m.ref!==person.ref),rows=[...work.map(r=>({kind:'task',item:r})),...clients.map(c=>({kind:'customer',item:c}))]
  // The server checks access again. This list only puts forward people whose team or role already covers the project.
  const able=(row,m)=>row.kind==='customer'||!enabled('teams')||['owner','admin'].includes(m.role)||m.teams.includes(projects.find(p=>p.ref===row.item.project_ref)?.team_name)
  const pick=(label,people)=>{const el=node('select');for(const [ref,name,same] of [['',t('Chọn người nhận','Choose a receiver')],...choices(people)]){const o=new Option(name,ref);o.disabled=!!same;el.add(o)}el.setAttribute('aria-label',label);return el}
  const line=row=>{
    const r=row.item,name=r.title||r.name;row.pick=pick(t('Người nhận ','Receiver for ')+name,pool.filter(m=>able(row,m)));row.pick.required=true;row.state=node('small',null,'hand-state');row.state.setAttribute('role','status')
    return group('hand-row',group('ui-two',node('strong',name),node('small',row.kind==='task'?[r.project_name,due(r)||t('chưa có hạn','no due date'),statuses[r.status]].join(' · '):r.next_step||t('Chưa có bước tiếp theo','No next step yet')),row.state),row.pick)
  }
  const list=(title,kind)=>{const own=rows.filter(r=>r.kind===kind);return own.length&&group('hand-list',node('h3',title+' · '+own.length),...own.map(line))}
  const tasksList=list(t('Việc đang mở','Open tasks'),'task'),clientList=list(t('Khách hàng phụ trách','Customers owned'),'customer')
  const all=rows.length>1&&pick(t('Giao tất cả cho một người','Give everything to one person'),pool),everyone=all&&node('label',t('Giao tất cả cho một người','Give everything to one person'))
  if(all){everyone.append(all);all.onchange=()=>{let skipped=0;for(const row of rows)if(!row.done){if([...row.pick.options].some(o=>o.value===all.value&&!o.disabled)){row.pick.value=all.value;markField(row.pick)}else skipped++}
    byId('problem').textContent=skipped?t(skipped+' việc thuộc nhóm người này chưa tham gia. Hãy chọn người khác cho các việc đó.',skipped+(skipped===1?' task belongs':' tasks belong')+' to a team they are not in. Choose someone else for those.'):''}}
  const rest=node('label',t('Người nhận phần còn lại','Receiver for everything else')),restPick=pick(rest.textContent,pool);rest.append(restPick,node('small',t('Còn việc ở dự án đã lưu trữ hoặc mục vừa được giao thêm.','Work remains in an archived project, or was assigned a moment ago.')));rest.hidden=restPick.disabled=true;restPick.required=true
  const memo=rows.length&&bText('note',t('Ghi chú bàn giao','Handover note'),'',false);if(memo)memo.append(node('small',t('Lưu vào lịch sử từng việc. Không gửi tin nhắn.','Saved in each task’s history. No message is sent.')))
  const sure=node('input');sure.type='checkbox';sure.required=true;sure.id='hand-sure'
  const agree=node('label',null,'dir-agree');agree.append(sure,node('span',t('Tôi xác nhận gỡ '+person.name+' khỏi '+me.organization+'.','I confirm removing '+person.name+' from '+me.organization+'.')))
  const after=node('small',t('Sau khi gỡ: mất quyền truy cập, rời mọi nhóm, nhắc việc riêng và khóa kết nối bị xóa. Lịch sử và ca chấm công cũ vẫn giữ để chốt lương. Có thể mời lại sau.','Afterwards they lose access, leave every team, and their private reminders and connection keys are deleted. History and past shifts stay for final payroll. You can invite them again.'))
  const lead=rows.length?uiNote('amber','',t(person.name+' còn '+work.length+' việc mở và '+clients.length+' khách hàng. Người nhận phải có quyền vào dự án.',person.name+' still has '+work.length+' open tasks and '+clients.length+' customers. Receivers need access to the project.')):uiNote('green','',t('Không còn việc mở hay khách hàng nào bạn thấy cần bàn giao.','No open tasks or customers left to hand over.'))
  // These controls have no names, so the form cannot see them as unsaved by itself.
  const drafts=()=>rows.some(r=>!r.done&&r.pick.value)||!!all?.value||!!restPick.value||sure.checked
  openForm(t('Bàn giao trước khi gỡ ','Hand over before removing ')+person.name,[lead,everyone,tasksList,clientList,rest,memo,agree,after],async(v,write)=>{
    const open=rows.filter(r=>!r.done),same=new Set(open.map(r=>r.pick.value))
    try{
      if(open.length&&same.size===1&&!v.note){
        // One receiver: the server moves everything in a single transaction.
        await write('members_reassign',{member_ref:person.ref,to_ref:open[0].pick.value});for(const row of open)handDone(row)
      }else for(const row of open){
        row.state.textContent=t('Đang giao…','Handing over…')
        try{await write(row.kind==='task'?'tasks_assign':'customers_update',row.kind==='task'?{task_ref:row.item.ref,expected_version:row.item.version,assignee_ref:row.pick.value,note:v.note}:{customer_ref:row.item.ref,expected_version:row.item.version,owner_ref:row.pick.value})}
        catch(e){row.state.textContent=e.message;row.state.classList.add('red');throw Error(t('Dừng ở “','Stopped at “')+(row.item.title||row.item.name)+t('”. Các mục trước đó đã giao xong, chưa gỡ quyền ai. ','”. Earlier items are handed over and nobody was removed. ')+e.message)}
        handDone(row)
      }
      if(!rest.hidden)await write('members_reassign',{member_ref:person.ref,to_ref:restPick.value})
      await write('members_deactivate',{member_ref:person.ref})
    }catch(e){
      if(e.code==='HANDOFF_REQUIRED'){rest.hidden=restPick.disabled=false;throw Error(t('Vẫn còn mục chưa có người nhận. Chọn người nhận phần còn lại rồi thử lại.','Some items still need a receiver. Choose who takes the rest, then retry.'))}
      if(e.code==='VERSION_CONFLICT')throw Error(t('Có mục vừa thay đổi. Đóng rồi mở lại để xem danh sách mới. Chưa gỡ quyền ai.','Something just changed. Close and reopen for a fresh list. Nobody was removed.'))
      throw e
    }
    if(params().get('member')===person.ref)setFilter('member','')
    return {summary:t('Đã bàn giao và gỡ quyền của ','Handed over and removed access for ')+person.name}
  },rows.length?t('Giao lại và gỡ quyền','Hand over and remove access'):t('Gỡ quyền truy cập','Remove access'),{hint:t('Bàn giao khi nghỉ việc','Offboarding')+' · '+me.organization})
  for(const el of [...rows.map(r=>r.pick),all,restPick,sure])if(el)el.addEventListener('change',()=>{formHeld=drafts()})
  save.classList.add('hand-save');dialog.addEventListener('close',()=>{save.classList.remove('hand-save');if(rows.some(r=>r.done))refresh()},{once:true})
}
function handDone(row) {
  row.done=true;row.pick.disabled=true;row.state.classList.remove('red');row.state.replaceChildren(t('Đã giao cho ','Handed to ')+row.pick.selectedOptions[0].textContent)
}
`
