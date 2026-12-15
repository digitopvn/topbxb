export const directoryRecords = String.raw`
function dirMark(symbol) {
  return group('dir-mark',icon(symbol))
}
function dirAvatar(name) {
  const words=name.trim().split(/\s+/)
  const letters=(words.length>1?[words[0],words.at(-1)]:words).map(word=>[...word][0]).join('')
  const avatar=node('span',letters.toLocaleUpperCase(),'avatar')
  avatar.setAttribute('aria-hidden','true')
  return avatar
}
function dirAction(control,symbol,name) {
  if(!control)return
  if(name)control.setAttribute('aria-label',control.textContent+' · '+name)
  control.prepend(icon(symbol))
  return control
}
// The report counts leaf tasks for progress, but every visible overdue or blocked task needs attention.
function projectStats() {
  const stats=new Map(projects.map(p=>[p.ref,{done:0,total:0,blocked:0,overdue:0,open:0}]))
  for(const task of tasks){
    const value=stats.get(task.project_ref)
    if(!value||task.status==='cancelled')continue
    if(task.leaf){
      value.total++
      if(task.status==='done')value.done++
    }
    if(task.open)value.open++
    if(task.status==='blocked')value.blocked++
    if(task.overdue)value.overdue++
  }
  return stats
}
function projectCard(project,stats) {
  const url='#work?project='+encodeURIComponent(project.ref)+'&view='
  const header=group('dir-identity',dirMark('projects'),group('name',node('strong',project.name),
    node('small',[project.team_name,project.customer_name].filter(Boolean).join(' · '))))
  const body=enabled('tasks')?link('',url+'board'):group('')
  body.className='dir-project-body'
  body.append(header)
  const files=dirAction(attachmentButton('project',project),'files')
  const tools=group('dir-actions')
  if(enabled('tasks')){
    body.classList.add('dir-project-link')
    body.setAttribute('aria-label',t('Mở bảng dự án ','Open project board ')+project.name)
    header.append(icon('next'))
    const meta=group('dir-signals')
    const progress=group('dir-progress')
    if(stats.total){
      const pct=Math.round(stats.done*100/stats.total)
      const bar=node('progress')
      bar.max=stats.total;bar.value=stats.done
      bar.setAttribute('aria-label',t('Tiến độ · ','Progress · ')+project.name)
      const caption=stats.done+'/'+stats.total+t(' việc hoàn tất',stats.total===1?' task done':' tasks done')
      progress.append(group('spread',node('small',caption),node('strong',pct+'%')),bar)
    }
    if(stats.overdue)meta.append(group('red',icon('late'),node('span',stats.overdue+t(' quá hạn',' overdue'))))
    if(stats.blocked)meta.append(group('amber',icon('block'),node('span',stats.blocked+t(' bị kẹt',' blocked'))))
    if(!meta.childElementCount){
      if(stats.open)meta.append(node('small',t(stats.open+' việc đang mở',stats.open+(stats.open===1?' open task':' open tasks'))))
      else if(stats.total)meta.append(group('done',icon('check'),node('span',statuses.done)))
      else meta.append(node('small',t('Chưa có việc nào đang mở','No open tasks')))
    }
    progress.append(meta)
    body.append(progress)
    tools.append(dirAction(link(t('Tiến độ','Timeline'),url+'timeline'),'timeline',project.name))
  }
  if(files)tools.append(files)
  return group('dir-project',body,tools.childElementCount&&tools)
}
function dirCustomer(item) {
  const name=group('name',node('strong',item.name),node('small',[item.phone,item.email].filter(Boolean).join(' · ')))
  const owner=item.owner_name?t('Phụ trách · ','Owner · ')+item.owner_name:t('Chưa giao phụ trách','No owner assigned')
  const identity=group('dir-identity',item.kind==='individual'?dirAvatar(item.name):dirMark('customers'),name)
  const info=group('name',node('small',owner))
  if(item.next_step?.length>150){
    const more=node('details')
    more.append(node('summary',t('Xem bước tiếp theo','Show next step')),node('span',item.next_step))
    info.append(more)
  }else info.append(node('span',item.next_step||t('Chưa có bước tiếp theo','No next step yet'),!item.next_step&&'muted'))
  const edit=me.scopes.includes('work:write')&&(admin||manager&&item.owner_ref===me.member_ref)
  const actions=group('dir-actions',
    dirAction(attachmentButton('customer',item),'files'),
    edit&&dirAction(button(t('Sửa','Edit'),()=>contactForm(item)),'edit',item.name),
    enabled('crm')&&dirAction(link(t('Chăm sóc','Follow up'),'#crm?customer='+encodeURIComponent(item.ref)),'arrow',item.name))
  return group('dir-customer',identity,info,actions.childElementCount&&actions)
}
function dirTeam(team,count) {
  const meta=enabled('projects')&&node('small',t(count+' dự án',count+(count===1?' project':' projects')))
  const title=group('name',node('strong',team.name),meta)
  const adminAction=dirAdmin()&&members.length&&dirAction(button(t('Thêm thành viên','Add member'),()=>addMember(team)),'people',team.name)
  const identity=count?link('','#projects?team='+encodeURIComponent(team.ref)):group('')
  identity.className='dir-identity'
  identity.append(dirMark('team'),title)
  if(count)identity.append(icon('next'))
  return group('dir-team',identity,adminAction)
}
function dirMember(person,profile=false) {
  const label=group('name',node(profile?'h2':'strong',person.name),node('small',[roles[person.role],...person.teams].join(' · ')))
  const identity=group('dir-identity',dirAvatar(person.name),label)
  if(profile)return identity
  const p=params();p.set('member',person.ref)
  const row=link('','#team?'+p)
  row.className='dir-member'
  row.append(identity,icon('next'))
  return row
}
function dirMemberProfile(ref) {
  const person=members.find(m=>m.ref===ref)
  const back=params();back.delete('member')
  const label=back.size?t('Về kết quả tìm kiếm','Back to results'):t('Xem tất cả thành viên','See all members')
  main.append(group('panel dir-profile',
    person?dirMember(person,true):node('h2',t('Không tìm thấy thành viên','Member unavailable')),
    link(label,'#team'+(back.size?'?'+back:''))))
}
`
