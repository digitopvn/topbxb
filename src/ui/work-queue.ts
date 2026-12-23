// These are private, on-demand views. Loading Today must not request all four domains.
export const workQueue = String.raw`
function dayQueueRoutes(){
 const mayRead=me.scopes.includes('work:read')
 return [
  mayRead&&enabled('tasks')&&['tasks',labels.tasks,''],
  mayRead&&enabled('tasks')&&enabled('projects')&&['handoffs',t('Bàn giao','Handoffs'),'tasks_handoff'],
  mayRead&&enabled('crm')&&enabled('customers')&&['clients',t('Chăm sóc khách','Follow-ups'),'account_followups'],
  mayRead&&enabled('campaigns')&&enabled('projects')&&['content',t('Nội dung','Content'),'briefs_queue'],
  admin&&me.scopes.includes('org:admin')&&enabled('finance')&&['invoices',t('Công nợ','Invoices'),'finance_due']
 ].filter(Boolean)
}
function dayQueue(top,[key,label,tool],routes){
 const about={
  handoffs:t('Việc của bạn có đầu vào hoặc người đang chờ. Xem ghi chú và tệp trước khi làm tiếp.','Your tasks with inputs or people waiting on them. Check the notes and files before you continue.'),
  clients:t('Khách hàng đến hẹn, chưa có người phụ trách hoặc chưa có bước tiếp theo.','Customers due for contact, without an owner or without a next step.'),
  content:t('Nội dung đang chờ bạn viết, duyệt hoặc ghi biên nhận.','Content waiting for you to write, review or record a receipt.'),
  invoices:t('Khoản phải thu và phải trả còn mở, xếp theo hạn.','Open amounts to collect and to pay, by deadline.')
 }[key]
 uiHead(top,{title:label,text:about,actions:[button(t('Làm mới','Refresh'),refresh)]})
 main.append(dayTabs(routes,key)||'')
 const hint=node('p','','queue-summary'),list=group('queue-list'),tail=group('b-tools')
 hint.setAttribute('role','status')
 const content=uiCard(t('Cần xử lý','To handle'),{flush:true,right:hint},list,tail)
 content.classList.add('queue-sheet')
 main.append(content)
 async function load(cursor){
   content.setAttribute('aria-busy','true')
   if(!cursor)hint.textContent=t('Đang tải…','Loading…')
   tail.replaceChildren()
   try{
     const data=await call(tool,{limit:6,cursor})
     if(!content.isConnected)return
     hint.textContent=data.summary
     const rows=data.items.map(r=>queueItem(key,r))
     list.append(...rows)
     if(!list.childElementCount){
       const empty={
        clients:[t('Xem khách hàng','View customers'),'#crm'],
        invoices:[t('Xem hóa đơn','View invoices'),'#finance?tab=invoice'],
        content:[t('Mở lịch nội dung','Open content calendar'),'#calendar?tab=briefs'],
        handoffs:[t('Xem công việc','View tasks'),'#work']
       }[key]
       list.append(group('queue-none',icon('check'),node('strong',key==='handoffs'?t('Bạn chưa có việc mở nào cần bàn giao.','No open handoffs assigned to you.'):t('Đã xử lý hết.','You’re all caught up.')),link(...empty)))
     }
     if(data.next_cursor)tail.append(button(t('Xem thêm','Show more'),()=>load(data.next_cursor)))
     if(cursor&&rows.length){ rows[0].tabIndex=-1;rows[0].focus() }
   }catch(e){
     // A revoked grant or a stale cursor invalidates all earlier pages.
     list.replaceChildren();hint.textContent=''
     tail.replaceChildren(uiNote('amber',t('Chưa tải được danh sách','Could not load this list'),e.message,button(t('Tải lại','Reload'),refresh)))
   }finally{content.removeAttribute('aria-busy')}
 }
 load()
}

function queueItem(key,r){
 const past=r.overdue||r.timing==='overdue'||r.signals?.includes('overdue')
 const time=r.scheduled_at||r.due_at
 const date=time?bDate(time,true):bDate(r.due_date)
 const tag=[past&&t('Quá hạn','Overdue'),date].filter(Boolean).join(' · ')
 const title=node('strong',r.title)
 const info=group('queue-text',node('small',r.context),title,node('p',r.next_step))
 const actions=group('queue-actions')
 const id=encodeURIComponent(r.ref)
 if(key==='invoices'){
   const direction=r.direction==='payable'?t('Phải trả','To pay'):t('Phải thu','To collect')
   title.textContent=direction+' · '+cash(r.remaining)
   info.firstChild.textContent=[r.title,r.context].join(' · ')
   actions.append(link(t('Đối chiếu','Check invoice'),'#finance?tab=invoice&invoice='+id))
 }else if(key==='clients'){
   actions.append(link(t('Mở hồ sơ','Open profile'),'#crm?customer='+id))
   if(r.can_assign){
    const eligible=members.filter(m=>m.role!=='viewer')
    const assign=t('Giao phụ trách','Assign owner')
    actions.append(button(assign,()=>openForm(r.title,[
      eligible.length?field('owner_ref',t('Người phụ trách','Owner'),choices(eligible),me.member_ref):node('p',t('Nhận phụ trách khách hàng này.','Take ownership of this customer.'))
    ],(v,w)=>w('customers_update',{customer_ref:r.ref,owner_ref:v.owner_ref||'me',expected_version:r.version}),assign)))
   }
   if(r.can_finish){
    const finish=t('Đã liên hệ xong','Finish follow-up')
    actions.append(button(finish,()=>bConfirm(r.title,t('Hoàn tất lần theo dõi này và bỏ ngày hẹn. Bạn có thể hẹn lại trong hồ sơ.','Finish this follow-up and clear the reminder date. Set a new plan from the profile at any time.'),finish,'crm_update',{customer_ref:r.ref,expected_version:r.version,follow_up_done:true})))
   }
   if(r.open_tickets&&manager)actions.append(link(t('Xem hỗ trợ','Review cases'),'#sales?tab=service&customer='+id))
 }else if(key==='content'){
   if(r.feedback)info.append(node('p',t('Cần sửa · ','Requested changes · ')+r.feedback,'queue-note'))
   actions.append(link(r.review_url?t('Xem và duyệt','Review'):t('Mở kế hoạch','View plan'),
    r.review_url||'#calendar?tab=briefs&plan='+id+'&version='+r.version))
 }else{
   const task=tasks.find(v=>v.ref===r.ref)
   if(task)actions.append(button(t('Mở việc','Open task'),()=>editTask(task)))
   const evidence=(item,input)=>{
     const lines=group('queue-source')
     if(input)lines.append(node('strong',[item.title,item.assignee_name,statuses[item.status]].filter(Boolean).join(' · ')))
     if(item.note)lines.append(node('p',item.note_author+' · '+item.note))
     for(const f of item.files||[])lines.append(node('small',f.name+' · '+t('Bản ','Version ')+f.version))
     if(lines.childElementCount)info.append(group('queue-evidence',lines,attachmentButton('task',item)))
   }
   evidence(r,false)
   for(const input of r.prerequisites)evidence(input,true)
   if(r.more_prerequisites||r.more_dependents||r.dependents.length>0)
    info.append(button(t('Xem các việc liên quan','Related tasks'),async e=>{
     const trigger=e.currentTarget
     try{
      const detail=await call('tasks_get',{task_ref:r.ref})
      if(!trigger.isConnected)return
      const relation=(title,rows)=>rows.length?bSection(title,...rows.map(v=>bRow(v.title,statuses[v.status],attachmentButton('task',v)))):null
      openForm(detail.title,[relation(t('Cần có trước','Inputs'),detail.depends_on),relation(t('Chờ việc này','Dependents'),detail.dependents)])
     }catch(err){notice(err.message)}
    },'queue-relations'))
 }
 for(const a of actions.children)a.setAttribute('aria-label',a.textContent+' · '+r.title)
 const due=uiChip(tag||t('Chưa có hạn','No deadline'),past?'amber':'',past?'late':'calendar')
 if(time)due.title=t('Giờ Việt Nam','Vietnam time')
 const line=group('queue-line',info,due,actions)
 line.setAttribute('role','group')
 line.setAttribute('aria-label',[r.title,r.context,r.next_step,tag].filter(Boolean).join(' · '))
 return line
}
`
