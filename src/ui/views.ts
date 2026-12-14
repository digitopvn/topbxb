import { dayPlan } from './day-plan.js'
import { dayWork } from './day-work.js'
export const views =
  dayPlan +
  dayWork +
  String.raw`
function createAction(view) {
  if(!manager)return
  const actions={
    work:[t('Tạo công việc','New task'),newTask],
    projects:[t('Tạo dự án','New project'),newProject],
    customers:[t('Thêm khách hàng','New customer'),newCustomer],
    team:[t('Tạo nhóm','New team'),newTeam]
  }
  if(view==='work'&&!projects.length)view='projects'
  if(view==='projects'&&!teams.length)view='team'
  if(view==='projects'&&!enabled('projects')||view==='team'&&(!admin||!enabled('teams')))return
  const [label,action]=actions[view]
  return button('＋ '+label,action,'primary')
}
function due(task) {
  if(!task.due_at&&!task.due_date)return ''
  const format={day:'numeric',month:'short',timeZone:vnZone}
  if(task.due_at){format.hour='2-digit';format.minute='2-digit'}else format.timeZone='UTC'
  const date=new Date(task.due_at||task.due_date+'T00:00:00Z')
  if(date.getUTCFullYear()!==new Date().getUTCFullYear())format.year='numeric'
  return date.toLocaleString(vi?'vi-VN':'en-GB',format)
}
function projectStats(project) {
  const rows=tasks.filter(task=>task.project_ref===project.ref&&task.leaf!==false&&task.status!=='cancelled')
  const done=rows.filter(task=>task.status==='done').length
  return {total:rows.length,done,blocked:rows.filter(task=>task.status==='blocked').length,overdue:rows.filter(task=>task.overdue).length,progress:rows.length?Math.round(done*100/rows.length):null}
}
function projectCard(project) {
  if(!enabled('tasks'))return group('project-wrap',group('panel',node('h2',project.name),node('p',[project.team_name,project.customer_name].filter(Boolean).join(' · ')),attachmentButton('project',project)))
  const stats=projectStats(project)
  const card=button('',()=>{location.hash='work?project='+encodeURIComponent(project.ref)+'&view=board'},'project-card')
  card.setAttribute('aria-label',t('Mở bảng dự án ','Open project board ')+project.name)
  const progress=stats.progress==null?t('Chưa có việc','No tasks'):stats.progress+'%'
  const bar=node('progress');bar.max=100;bar.value=stats.progress||0;bar.setAttribute('aria-label',t('Tiến độ dự án','Project progress'))
  const meta=[project.team_name,project.customer_name].filter(Boolean).join(' · ')
  card.append(group('project-card__top',group('name',node('strong',project.name),node('small',meta)),node('span',progress,'inline-status')),
    group('project-card__progress',bar,group('project-card__meta',node('span',stats.total?t(stats.done+'/'+stats.total+' việc hoàn tất',stats.done+'/'+stats.total+' tasks done'):t('Chưa có việc','No tasks yet')),stats.blocked&&node('span',t(stats.blocked+' bị kẹt',stats.blocked+' blocked'),'amber'))))
  const extra=group('b-tools',link(t('Tiến độ','Timeline'),'#work?project='+encodeURIComponent(project.ref)+'&view=timeline'),attachmentButton('project',project))
  return group('project-wrap',card,extra)
}
function directory(view,top) {
  const csv=view==='customers'&&csvButton('customers')
  if(csv)top.append(csv)
  const action=createAction(view)
  if(action)top.append(action)
  const row=(label,meta,control)=>group('entry',group('name',node('strong',label),node('small',meta)),control)
  const selected=view==='team'&&enabled('members')&&params().get('member')
  if(selected){
    const person=members.find(m=>m.ref===selected)
    main.append(group('panel',node('h2',person?.name||t('Không tìm thấy thành viên','Member unavailable')),
      person&&node('p',roles[person.role]),link(t('Xem tất cả thành viên','See all members'),'#team')))
    return
  }
  const ref=view==='projects'&&params().get('project')
  if(ref)main.append(link(t('Xem tất cả dự án','See all projects'),'#projects'))
  const rows=ref?projects.filter(row=>row.ref===ref):{projects,customers,team:teams}[view]
  const query=params().get('q')||''
  const search=node('input');search.type='search';search.value=query;search.placeholder=view==='projects'?t('Tìm dự án','Search projects'):view==='customers'?t('Tìm khách hàng','Search customers'):t('Tìm nhóm','Search teams');search.setAttribute('aria-label',search.placeholder)
  const result=group('results')
  const redraw=()=>{
    const q=dayFold(search.value.trim())
    const visible=rows.filter(item=>[item.name,item.team_name,item.customer_name,item.email,item.next_step].some(value=>dayFold(value).includes(q)))
    result.replaceChildren()
    if(!visible.length){result.append(group('empty',node('h2',q?t('Không tìm thấy kết quả','No matching results'):t('Chưa có mục nào','Nothing here yet')),q?button(t('Xóa tìm kiếm','Clear search'),()=>{location.hash=view}):node('p',view==='projects'&&!teams.length?t('Tạo nhóm trước khi mở dự án.','Create a team before adding a project.'):t('Bắt đầu bằng một mục mới ở phía trên.','Start with a new item above.'))))
    }else if(view==='projects'){
      result.append(group('project-grid',...visible.map(projectCard)))
    }else{
      const list=group('list')
      for(const item of visible) {
        let meta,control
        if(view==='customers'){
          meta=[item.owner_name,item.phone,item.email,item.next_step].filter(Boolean).join(' · ')
          control=group('b-tools',attachmentButton('customer',item),enabled('crm')&&link(t('Chăm sóc','Follow up'),'#crm?q='+encodeURIComponent(item.name)),
          (admin||manager&&item.owner_ref===me.member_ref)&&button(t('Sửa','Edit'),()=>contactForm(item)))
        }
        else if(admin&&members.length)control=button(t('Thêm thành viên','Add member'),()=>addMember(item))
        list.append(row(item.name,meta,control))
      }
      result.append(list)
    }
  }
  search.oninput=()=>{setFilter('q',search.value);redraw()}
  if(view!=='team'||enabled('teams'))main.append(group('tools',search),result)
  redraw()
  if(view==='team'&&enabled('members')){
    const people=group('list')
    main.append(group('spread',node('h2',labels.members),admin&&button(t('Mời thành viên','Invite teammate'),invite)),people)
    for(const person of members)people.append(row(person.name,roles[person.role]))
  }
}
const channelLabel={
  email:'Email',discord:'Discord',telegram:'Telegram',zalo_personal:t('Zalo cá nhân','Zalo Personal'),
  dewee:t('Tin riêng Dewee','Dewee DM'),unavailable:t('Chưa có kênh sẵn sàng','No channel available')
}
function reminderCard(){
  const {active,schedule:current,destination:d}=schedule
  const state=active?t('Bản tin lúc ','Brief at ')+current.brief_at:current?t('Đã tạm dừng','Paused'):t('Chưa bật','Off')
  const options=d.available.filter(k=>k!=='email'||d.email_connected)
  const routes=d.private_routes||[]
  const status={
    pending:t('Xác nhận trong tin riêng Dewee','Confirm in your Dewee chat'),
    active:t('Đã kết nối','Connected'),paused:t('Đã tạm dừng trên Dewee','Paused in Dewee'),
    unavailable:t('Chưa kiểm tra được. Hãy thử lại.','Could not check. Try again.'),
    unlinking:t('Thử ngắt lại để hoàn tất','Retry disconnecting to finish')
  }
  const linked=[...new Set(routes.map(r=>r.channel))].map(channel=>{
    const label=channelLabel[channel]
    const action=t('Ngắt kết nối','Disconnect')
    const details=routes.filter(r=>r.channel===channel).map(r=>status[r.state]).join(' · ')
    const disconnect=button(action,()=>openForm(action+' · '+label,[
      node('p',t('Ngừng gửi qua tin riêng và hủy yêu cầu kết nối đang chờ tại ','Stop private messages and cancel any pending connection at ')+me.organization+'?'),
      node('small',t('Bạn có thể kết nối lại trong tin riêng Dewee.','You can reconnect in a private Dewee chat.'))
    ],(_,write)=>write('reminders_unlink',{channel}),action))
    disconnect.setAttribute('aria-label',action+' '+label)
    return group('entry',group('name',node('strong',label),node('small',details)),disconnect)
  })
  const missing=d.effective==='unavailable'
  const fallback=d.preferred!==d.effective
  const info=missing&&d.private_only?t('Không gửi qua email. Kiểm tra tin riêng Dewee hoặc chọn lại kênh nhận.','Email is off for this route. Check your Dewee chat or choose a channel again.'):
    missing?t('Chưa thể gửi. Kết nối email hoặc xác minh kênh riêng trước.','Delivery is unavailable. Connect email or verify a private chat first.'):
    fallback?t('Kênh đã chọn là ','You chose ')+channelLabel[d.preferred]+t('. Tạm dùng email đến khi bạn có thể chọn lại.','. Email is the fallback until the route is ready.'):
    t('Kênh nhận riêng · ','Private delivery · ')+channelLabel[d.effective]
  function choose(){
    const values=options.map(k=>[k,channelLabel[k]])
    if(!d.email_connected)values.push(['email',t('Chỉ email · chưa kết nối','Email only · not connected')])
    if(fallback||!options.includes(d.preferred))values.unshift(['',t('Chọn một kênh','Choose a channel')])
    openForm(t('Nơi nhận nhắc việc','Reminder destination'),[
      field('channel',t('Kênh riêng','Private channel'),values,fallback?'':d.preferred),
      node('small',t('Áp dụng cho bạn tại ','Only for you at ')+me.organization+t('. Lịch nhắc không thay đổi.','. Your schedule stays the same.')),
      node('small',t('Kênh bạn tự kết nối không tự chuyển sang email. Kênh do quản trị viên thiết lập có thể dùng email dự phòng.','Personal connections never switch to email. Channels set up by an administrator may use email as a fallback.'))
    ],(v,write)=>write('delivery_targets_choose',v))
  }
  return group('panel',group('spread',node('h2',labels.schedules),node('strong',state,active?'done':'todo')),
    node('p',info,missing?'amber':''),...linked,!routes.length&&node('small',
      t('Để thêm Discord, Telegram hoặc Zalo, nhắn riêng cho Dewee “Kết nối nhắc việc TOPBXB tại đây” rồi xác nhận.','To add Discord, Telegram or Zalo, send Dewee “Connect TOPBXB reminders here” in a direct message and confirm.')),
    group('tools',button(active?t('Chỉnh lịch','Edit schedule'):t('Bật nhắc việc','Enable reminders'),chooseSchedule,active?'':'primary'),
      (options.some(x=>x!=='email')||d.preferred!=='email')&&button(t('Đổi kênh nhận','Change channel'),choose),
      active&&button(t('Tạm dừng','Pause'),e=>change(e.currentTarget,'schedules_pause',{paused:true}))))
}
function settingsView() {
  const signout=node('form'); signout.method='post';signout.action='/logout';signout.append(node('button',t('Đăng xuất','Sign out')))
  main.append(group('panel',node('h2',me.name),node('p',me.organization+' · '+roles[me.role]),
    group('tools',link(t('Đổi công ty','Switch organization'),'/organizations?manage=1'),
      enabled('connections')&&link(t('Ứng dụng đã kết nối','Connected apps'),'/connections'),signout)))
  if(me.role==='owner')main.append(group('panel',node('h2',me.organization),group('tools',
    button(t('Đổi tên công ty','Rename organization'),()=>organization(false)),
    button(t('Tạo công ty','Create organization'),()=>organization(true)))))
  if(schedule&&canEdit)main.append(reminderCard())
  if(!admin)return
  const flags=group('list')
  main.append(node('h2',t('Tính năng cho cả công ty','Organization features')),flags)
  for(const flag of features){
    const label=labels[flag.feature]||flag.feature
    const toggle=button(flag.enabled?t('Bật','On'):t('Tắt','Off'),
      e=>change(e.currentTarget,'features_set',{feature:flag.feature,enabled:!flag.enabled}),flag.enabled?'selected':'')
    toggle.setAttribute('role','switch');toggle.setAttribute('aria-label',label);toggle.setAttribute('aria-checked',String(flag.enabled))
    flags.append(group('entry',node('strong',label),toggle))
  }
}
async function change(control,tool,args,key=crypto.randomUUID()){
  control.disabled=true
  try {await call(tool,{...args,idempotency_key:key});await refresh();notice(t('Đã lưu.','Saved.'))}
  catch(error){if(error.code==='VERSION_CONFLICT')await refresh();notice(error.message)}
  finally{control.disabled=false}
}
`
