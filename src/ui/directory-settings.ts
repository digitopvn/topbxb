export const directorySettings = String.raw`
const channelLabel={
  email:'Email',discord:'Discord',telegram:'Telegram',zalo_personal:t('Zalo cá nhân','Zalo Personal'),
  dewee:t('Tin riêng Dewee','Dewee DM'),unavailable:t('Chưa có kênh sẵn sàng','No channel available')
}
const setStamp=value=>{
  const date=new Date(value),days=Math.round((Date.parse(bDay())-Date.parse(bDay(date)))/86400000)
  const time=date.toLocaleTimeString(vi?'vi-VN':'en-GB',{timeZone:vnZone,hour:'2-digit',minute:'2-digit',hourCycle:'h23'})
  return (days===0?t('Hôm nay','Today'):days===1?t('Hôm qua','Yesterday'):bDate(value))+' '+time
}
const setZone=zone=>zone===vnZone?t('Giờ Việt Nam (UTC+7)','Vietnam time (UTC+7)'):zone.replaceAll('_',' ')
const setCanRemind=()=>schedule&&canEdit&&me.scopes.includes('work:write')

function setAppearance(){
  const pick=(label,control,hint)=>group('set-field',node('strong',label),control,hint&&node('small',hint))
  const languages=group('appearance set-languages',...[['vi','Tiếng Việt'],['en','English']].map(([key,name])=>{
    const option=link(name,languageHref(key));option.lang=key
    if((key==='vi')===vi)option.setAttribute('aria-current','true')
    return option
  }))
  languages.setAttribute('role','group');languages.setAttribute('aria-label',t('Ngôn ngữ','Language'))
  return uiCard(t('Giao diện','Appearance'),{},
    pick(t('Chế độ màu','Color mode'),appearanceControls(),t('Lưu trong trình duyệt này','Saved in this browser')),
    pick(t('Ngôn ngữ','Language'),languages,t('Lưu trong trình duyệt này','Saved in this browser')),
    pick(t('Múi giờ','Time zone'),node('span',setZone(vnZone),'set-value'),t('Dùng cho lịch và hạn chót có giờ','Used for the calendar and timed deadlines')))
}

function setChannels(d){
  const routes=d.private_routes||[]
  const status={
    pending:t('Chờ xác nhận','Waiting for you'),active:t('Đã kết nối','Connected'),paused:t('Tạm dừng trên Dewee','Paused in Dewee'),
    unavailable:t('Chưa kiểm tra được','Could not check'),unlinking:t('Đang ngắt dở','Disconnect unfinished')
  }
  const help={
    pending:t('Trong tin riêng với Dewee, gõ “nhắc việc danh sách” để xem mã rồi xác nhận.','In your private Dewee chat, type “reminders list” to see the code, then confirm.'),
    active:t('Đã xác minh từ tin nhắn riêng','Verified from your private chat'),paused:t('Bật lại kênh này trong tin riêng Dewee.','Resume this channel in your private Dewee chat.'),
    unavailable:t('Tải lại trang để kiểm tra lại.','Reload the page to check again.'),unlinking:t('Bấm ngắt kết nối lần nữa để hoàn tất.','Disconnect again to finish.')
  }
  const linked=[...new Set(routes.map(r=>r.channel))]
  const keys=[...new Set([...d.available.filter(k=>k!=='email'),...linked,...(['email','unavailable'].includes(d.preferred)?[]:[d.preferred]),'email'])]
  const list=group('set-channels',...keys.map(key=>{
    const states=routes.filter(r=>r.channel===key).map(r=>r.state)
    const using=d.effective===key,wanted=d.preferred===key
    const ready=key==='email'?d.email_connected:d.available.includes(key)
    const state=states.find(s=>s!=='active')||states[0]
    const tag=using?uiChip(wanted?t('Đang dùng','In use'):t('Dùng tạm','Fallback'),wanted?'green':'amber',wanted?'check':undefined)
      :state&&state!=='active'?uiChip(status[state],'amber'):wanted?uiChip(t('Đã chọn, chưa gửi được','Chosen, unavailable'),'amber')
      :!ready?uiChip(t('Chưa kết nối','Not connected')):null
    const detail=key==='email'?(ready?t('Gửi tới email đăng nhập của bạn','Sent to your sign-in email'):t('Máy chủ chưa cấu hình gửi email','Email delivery is not configured')):
      state?help[state]:ready?t('Kênh do quản trị viên thiết lập','Set up by an administrator'):t('Kết nối lại trong tin riêng Dewee.','Reconnect in your private Dewee chat.')
    const row=button('',()=>{
      if(!using||!wanted)change(row,'delivery_targets_choose',{channel:key})
    },'set-channel')
    row.id='channel-'+key
    row.setAttribute('aria-pressed',String(wanted))
    row.disabled=!ready&&!wanted
    row.append(node('span',null,'set-dot'),uiTwo(channelLabel[key],detail),...(tag?[tag]:[]))
    return row
  }))
  list.setAttribute('role','group');list.setAttribute('aria-label',t('Nơi nhận nhắc việc','Reminder destination'))
  const unlink=linked.map(channel=>{
    const label=channelLabel[channel],action=t('Ngắt kết nối ','Disconnect ')+label
    return button(action,()=>openForm(action,[
      node('p',t('Ngừng gửi qua tin riêng và hủy yêu cầu kết nối đang chờ tại ','Stop private messages and cancel any pending connection at ')+me.organization+'?'),
      node('small',t('Bạn có thể kết nối lại trong tin riêng Dewee.','You can reconnect in a private Dewee chat.'))
    ],(_,write)=>write('reminders_unlink',{channel}),action),'quiet')
  })
  return {list,unlink,personal:linked.length>0}
}

function setWeekend(){
  openForm(t('Ngày cuối tuần có sự kiện','Event on a weekend'),[
    field('project_ref',t('Dự án','Project'),choices(projects)),
    field('date',t('Ngày','Date'),'date'),
    field('enabled',t('Nhắc việc trong ngày này','Reminders on this day'),[['1',t('Bật nhắc','Turn on')],['0',t('Bỏ ngày này','Remove this day')]],'1')
  ],async (v,write)=>{
    if(![0,6].includes(new Date(v.date+'T00:00:00Z').getUTCDay()))throw fieldError('date',t('Chọn thứ Bảy hoặc Chủ nhật.','Choose a Saturday or Sunday.'))
    const on=v.enabled==='1'
    await write('schedules_workday',{project_ref:v.project_ref,date:v.date,enabled:on})
    return {summary:(on?t('Đã bật nhắc việc ngày ','Reminders are on for '):t('Đã bỏ nhắc việc ngày ','Reminders are off for '))+bDate(v.date)+'.'}
  },saveText,{hint:t('Áp dụng cho người phụ trách việc trong dự án. Giờ yên lặng vẫn giữ nguyên.','Applies to people with tasks in the project. Quiet hours still apply.')})
}

const remindLabel=()=>schedule?.schedule?t('Chỉnh lịch','Edit schedule'):t('Chọn giờ và bật','Choose times and turn on')
function setReminders(){
  const {active,schedule:plan,destination:d}=schedule
  const toggle=uiToggle(active,t('Nhắc việc riêng','Private reminders'),()=>plan?change(toggle,'schedules_pause',{paused:active}):chooseSchedule())
  toggle.id='reminder-toggle'
  const banner=group('set-banner'+(active?' on':''),icon('bell'),uiTwo(
    active?t('Đang bật cho ','On for ')+me.organization:plan?t('Đang tạm dừng','Paused'):t('Chưa bật','Off'),
    active?t('Mỗi tin đều ghi tên công ty','Every message names the company'):plan?t('Lịch và kênh nhận vẫn được giữ','Your schedule and channel are kept'):t('Nhận bản tin sáng và nhắc hạn trong tin riêng','Get a morning brief and deadline reminders privately')),toggle)
  const shown=plan||{brief_at:'08:30',quiet_start:'18:30',quiet_end:'08:00',weekends:0,timezone:vnZone}
  const edit=button(remindLabel(),chooseSchedule,plan?'':'primary')
  edit.id='reminder-edit'
  const times=group('set-times',
    group('set-field',node('strong',t('Bản tin buổi sáng','Morning brief')),node('span',shown.brief_at,'set-value'),node('small',shown.weekends?t('Mỗi ngày','Every day'):t('Thứ Hai – Thứ Sáu','Monday – Friday'))),
    group('set-field',node('strong',t('Giờ yên lặng','Quiet hours')),node('span',shown.quiet_start+' – '+shown.quiet_end,'set-value'),node('small',setZone(shown.timezone))))
  const {list,unlink,personal}=setChannels(d)
  const missing=d.effective==='unavailable'
  const warning=missing?uiNote('amber',t('Chưa thể gửi nhắc việc','Reminders cannot be delivered'),d.private_only
      ?t('Kênh riêng bạn chọn đang không dùng được và không tự chuyển sang email. Kiểm tra tin riêng Dewee hoặc chọn kênh khác.','Your private channel is unavailable and never switches to email. Check your Dewee chat or choose another channel.')
      :t('Kết nối email hoặc xác minh một kênh riêng trước.','Connect email or verify a private chat first.'))
    :d.preferred!==d.effective&&uiNote('amber',null,t('Bạn đã chọn ','You chose ')+channelLabel[d.preferred]+t(', đang tạm gửi qua ',', sending by ')+channelLabel[d.effective]+t(' đến khi kênh sẵn sàng.',' until it is ready.'))
  const weekend=manager&&enabled('projects')&&projects.length&&button(t('Ngày cuối tuần có sự kiện','Event on a weekend'),setWeekend)
  if(weekend){weekend.id='weekend-event';weekend.prepend(icon('calendar'));weekend.classList.add('with-icon')}
  const card=uiCard(labels.schedules+t(' riêng',''),{},banner,times,group('set-tools',edit,weekend),
    group('set-field',node('strong',t('Nhận ở đâu','Where to receive them')),list),warning,
    node('small',t('Kênh riêng bạn tự kết nối không tự chuyển sang kênh khác khi lỗi. Việc có giờ được nhắc trong 2 giờ trước hạn và khi quá hạn.','A private channel you connected never switches to another one. Timed tasks are reminded within 2 hours of the deadline and once overdue.')),
    !personal&&node('small',t('Để thêm Discord, Telegram hoặc Zalo, nhắn riêng cho Dewee “Kết nối nhắc việc TOPBXB tại đây” rồi xác nhận.','To add Discord, Telegram or Zalo, send Dewee “Connect TOPBXB reminders here” in a direct message and confirm.')),
    unlink.length>0&&group('set-tools',...unlink))
  card.id='set-reminders'
  return card
}

function setDeliveries(){
  const kinds={brief:t('Bản tin sáng','Morning brief'),overdue:t('Việc quá hạn','Overdue task'),upcoming:t('Việc sắp tới hạn','Upcoming deadline'),followup:t('Nhắc lại theo yêu cầu','Requested repeat')}
  const states={
    accepted:[t('Cổng đã nhận','Handed over'),'green','check'],unknown:[t('Không rõ','Unknown'),'amber','alert'],
    sending:[t('Đang gửi','Sending')],awaiting_agent:[t('Dewee đang kiểm tra','Dewee is checking')],
    retry:[t('Sẽ thử lại','Will retry')],not_connected:[t('Chưa có kênh','No channel'),'amber','alert'],
    failed:[t('Không gửi được','Not sent'),'red','block'],cancelled:[t('Đã bỏ qua','Skipped')]
  }
  const reasons={
    unknown:t('Mất phản hồi từ cổng. Kiểm tra tin nhắn trước khi nhắc lại để tránh gửi hai lần.','The gateway did not answer. Check your messages before repeating to avoid a duplicate.'),
    failed:t('Kiểm tra kênh nhận ở bên cạnh.','Check your destination in the reminder settings.'),
    not_connected:t('Kết nối email hoặc chọn kênh khác.','Connect email or choose another channel.')
  }
  const list=group('set-deliveries')
  const again=button(t('Làm mới','Refresh'),()=>load(),'quiet')
  again.id='deliveries-refresh'
  const card=uiCard(t('Lần gửi gần đây','Recent deliveries'),{right:again},list,
    node('small',t('“Cổng đã nhận” nghĩa là tin đã tới kênh hoặc máy chủ email, không có nghĩa là bạn đã đọc.','“Handed over” means the channel or mail server accepted the message, not that you read it.')))
  async function load(){
    again.disabled=true;list.setAttribute('aria-busy','true')
    if(!list.childElementCount)list.append(node('p',t('Đang tải…','Loading…'),'busy'))
    try{
      const {deliveries}=await call('deliveries_status',{limit:6,include_task:true})
      if(!list.isConnected)return
      list.replaceChildren(...deliveries.map(d=>{
        const [label,tone,symbol]=states[d.status]||[d.status]
        const via=channelLabel[d.channel]
        return group('set-delivery',group('spread',node('strong',(kinds[d.kind]||d.kind)+(d.task?' · '+d.task.title:'')),uiChip(label,tone,symbol)),
          node('small',[setStamp(d.updated_at),via].filter(Boolean).join(' · ')),reasons[d.status]&&node('small',reasons[d.status],d.status==='unknown'?'amber':''))
      }))
      if(!deliveries.length)list.append(node('p',t('Chưa có lần gửi nào. Lần đầu sẽ hiện ở đây sau khi lịch chạy.','Nothing sent yet. The first delivery will appear here once your schedule runs.')))
    }catch(err){
      const message=node('p',err.message,'red');message.setAttribute('role','alert');list.replaceChildren(message)
    }finally{again.disabled=false;list.removeAttribute('aria-busy')}
  }
  setTimeout(load)
  return card
}

function setAccess(){
  const root=group('set-grid two')
  const signout=node('form');signout.method='post';signout.action='/logout'
  signout.append(node('button',t('Đăng xuất','Sign out')))
  const owner=dirAdmin()&&me.role==='owner'
  root.append(uiCard(t('Công ty và đăng nhập','Company and sign-in'),{},
    group('ui-person',uiAvatar(me.organization,38),uiTwo(me.organization,roles[me.role])),
    node('p',t('Mỗi công ty có dữ liệu, quyền và nhắc việc riêng. Liên kết thêm cách đăng nhập ở trang chọn công ty.','Each company has its own data, permissions and reminders. Link another sign-in method on the company page.')),
    group('set-tools',link(t('Đổi công ty và cách đăng nhập','Companies and sign-in methods'),'/organizations?manage=1'),signout),
    owner&&group('set-tools set-divided',button(t('Đổi tên công ty','Rename organization'),()=>organization(false)),button(t('Tạo công ty','Create organization'),()=>organization(true)))))
  if(!enabled('connections'))return root
  const list=group('set-deliveries',node('p',t('Đang tải…','Loading…'),'busy'))
  root.append(uiCard(t('Ứng dụng đã kết nối','Connected apps'),{right:link(t('Xem quyền','Permissions'),'/connections')},list))
  setTimeout(async()=>{
    try{
      const {connections}=await call('connections_list')
      if(!list.isConnected)return
      list.replaceChildren(...connections.map(c=>{
        const revoke=button(t('Ngắt','Disconnect'),()=>openForm(t('Ngắt kết nối ','Disconnect ')+c.client+'?',[
          node('p',t('Ứng dụng mất quyền truy cập công ty này ngay. Muốn dùng lại, bạn phải cho phép từ đầu.','The app loses access to this company immediately. You will have to approve it again to use it.'))
        ],(_,write)=>write('connections_revoke',{connection_ref:c.connection_ref}),t('Ngắt kết nối','Disconnect')))
        revoke.setAttribute('aria-label',t('Ngắt kết nối ','Disconnect ')+c.client)
        return group('set-delivery set-app',uiTwo(c.client,[c.destinations.join(', '),t('Cho phép ','Approved ')+bDate(c.granted_at)].join(' · ')),canEdit&&me.scopes.includes('work:write')&&revoke)
      }))
      if(!connections.length)list.append(node('p',t('Bạn chưa kết nối ứng dụng nào với công ty này.','You have not connected an app to this company.')))
    }catch(err){list.replaceChildren(node('p',err.message,'red'))}
  })
  return root
}

function setAgents(){
  const address=location.origin+'/mcp'
  const copy=button(t('Sao chép','Copy'),async()=>{
    try{await navigator.clipboard.writeText(address);notice(t('Đã sao chép địa chỉ.','Address copied.'),'success')}
    catch{notice(t('Chọn địa chỉ rồi sao chép thủ công.','Select the address and copy it manually.'),'error')}
  })
  copy.prepend(icon('copy'));copy.classList.add('with-icon')
  const steps=node('ol',null,'set-steps')
  for(const text of [
    t('Thêm địa chỉ trên vào trợ lý hỗ trợ MCP (Streamable HTTP).','Add the address above to an assistant that supports MCP (Streamable HTTP).'),
    t('Đăng nhập trong cửa sổ riêng và chọn đúng công ty. Mỗi người dùng một kết nối riêng.','Sign in privately and choose the right company. Each person uses their own connection.'),
    t('Hỏi “Tôi đang ở công ty nào?” để kiểm tra trước khi thay đổi dữ liệu.','Ask “Which company am I in?” to check before changing data.')
  ])steps.append(node('li',text))
  return group('set-grid two',uiCard(t('Kết nối trợ lý qua MCP','Connect an assistant with MCP'),{},
    group('set-field',node('strong',t('Địa chỉ máy chủ','Server address')),group('set-copy',node('code',address),copy)),steps),
    uiCard(t('Tài liệu cho trợ lý','Guides for assistants'),{},
      node('p',t('Hướng dẫn này không chứa dữ liệu công ty. Trợ lý chỉ thấy thao tác bạn được phép dùng sau khi đăng nhập.','These guides contain no company data. An assistant sees only the actions you may use after signing in.')),
      group('set-tools',link(t('Hướng dẫn cho trợ lý','Assistant guide'),'/skills/topbxb/SKILL.md'),link('llms.txt','/llms.txt'))))
}

function setFeatureCopy(){
  return {
    projects:t('Dự án và mọi việc nằm trong dự án','Projects and every task inside them'),tasks:t('Danh sách, bảng và tiến độ công việc','Task lists, boards and progress'),
    teams:t('Nhóm và phân quyền theo nhóm','Teams and team access'),members:t('Danh bạ đồng nghiệp và lời mời','The teammate directory and invitations'),
    calendar:t('Lịch hẹn và xuất .ics','Appointments and .ics export'),schedules:t('Bản tin sáng và nhắc hạn riêng','Morning briefs and private deadline reminders'),
    customers:t('Danh bạ khách và người phụ trách','Customer records and owners'),crm:t('Hàng đợi liên hệ lại, giai đoạn, phân nhóm','Follow-up queue, stages and segments'),
    sales:t('Cơ hội, báo giá, hợp đồng, đơn hàng, hỗ trợ','Deals, quotes, contracts, orders and support'),campaigns:t('Kế hoạch và duyệt nội dung','Content plans and approvals'),
    relations:t('Liên kết giữa hồ sơ','Links between records'),recognitions:t('Lời ghi nhận đóng góp và bản tổng hợp','Recognitions and contribution summaries'),attendance:t('Ca làm và duyệt giờ','Shifts and hour approvals'),
    payroll:t('Phiếu lương, kể cả phiếu đã khóa','Payslips, including locked ones'),goals:t('Mục tiêu, kết quả then chốt, cập nhật','Goals, key results and check-ins'),
    dashboards:t('Dashboard gửi qua AK Render','Dashboards sent through AK Render'),
    finance:t('Dòng tiền, hóa đơn, đề nghị mua, ngân sách','Cash, invoices, purchases and budgets'),
    files:t('Tệp trong dự án, việc và khách hàng','Files on projects, tasks and customers'),imports:t('Nhập khách hàng và công việc từ CSV','Importing customers and tasks from CSV'),
    exports:t('Tải dữ liệu ra CSV','Downloading data as CSV'),reports:t('Tổng quan tiến độ và báo cáo nhóm','Progress overview and team reports'),
    insights:t('Dự báo bán hàng','Sales forecast'),connections:t('Xem và thu hồi ứng dụng đã kết nối','Reviewing and revoking connected apps')
  }
}
// Who paused a feature comes only from the audit history an administrator may read.
async function setPausedBy(rows){
  try{
    const latest=new Map();let after=0
    for(let i=0;i<5;i++){
      const {items}=await call('activity_list',{entity:'feature',after,limit:100})
      for(const event of items)latest.set(event.ref,event)
      if(items.length<100)break
      if(i===4)return
      after=items.at(-1).seq
    }
    for(const [key,slot] of rows){
      const event=latest.get(key)
      if(event?.action!=='features_disable')continue
      const name=members.find(m=>m.ref===event.member_ref)?.name
      slot.textContent=t('Tạm dừng','Paused')+(name?t(' bởi ',' by ')+name:'')+' · '+bDate(event.created_at)+' · '+t('dữ liệu vẫn giữ nguyên','data is kept')
    }
  }catch{}
}
function setFeatures(){
  const groups=[
    [t('Làm việc hằng ngày','Daily work'),['projects','tasks','teams','members','calendar','schedules','files']],
    [t('Khách hàng và bán hàng','Customers and sales'),['customers','crm','sales','insights','campaigns','relations']],
    [t('Vận hành','Operations'),['finance','people','attendance','payroll','goals','dashboards']],
    [t('Dữ liệu và kết nối','Data and integrations'),['reports','imports','exports','connections']]
  ]
  const assigned=new Set(groups.flatMap(([,keys])=>keys)),copy=setFeatureCopy()
  const extra=features.filter(f=>!assigned.has(f.feature)).map(f=>f.feature)
  if(extra.length)groups.push([t('Khác','Other'),extra])
  const modes=[['',t('Mọi trạng thái','Any status')],['paused',t('Đang tạm dừng','Paused')],['enabled',t('Đang bật','On')]]
  const paused=new Map()
  const filters=dirFilters(t('Tìm tính năng','Search features'),modes,(term,state)=>{
    const visible=features.filter(f=>(!state||f.enabled===(state==='enabled'))&&
      dayFold([labels[f.feature],f.feature,copy[f.feature]].join(' ')).includes(term))
    const grid=group('set-flags')
    paused.clear()
    for(const [title,keys] of groups){
      const rows=keys.map(key=>visible.find(f=>f.feature===key)).filter(Boolean).map(flag=>{
        const key=flag.feature,label=labels[key]||key
        const toggle=uiToggle(flag.enabled,label,()=>change(toggle,'features_set',{feature:key,enabled:!flag.enabled}))
        toggle.id='feature-'+key
        const text=uiTwo(label,copy[key]&&(flag.enabled?'':t('Đang ẩn: ','Hidden: '))+copy[key])
        if(!flag.enabled){
          const slot=node('small',t('Đang tạm dừng · dữ liệu vẫn giữ nguyên','Paused · data is kept'),'set-paused')
          paused.set(key,slot);text.append(slot)
        }
        return group('set-flag'+(flag.enabled?'':' off'),text,toggle)
      })
      if(rows.length)grid.append(uiCard(title,{flush:true},...rows))
    }
    if(paused.size)setPausedBy(new Map(paused))
    return {count:visible.length,content:visible.length&&grid}
  },true)
  const meaning=node('ul')
  for(const text of [
    t('Ẩn khu vực khỏi điều hướng, tìm nhanh và Hỏi Dewee với mọi người.','The area leaves navigation, Quick find and Ask Dewee for everyone.'),
    t('Mọi thao tác trong khu vực bị từ chối kèm lời giải thích.','Every action in the area is refused with an explanation.'),
    t('Dữ liệu giữ nguyên. Bật lại là thấy đủ như cũ.','Data is kept. Turn it back on to see everything again.'),
    t('Chỉ chủ công ty và quản trị viên thấy công tắc.','Only owners and administrators see the switches.')
  ])meaning.append(node('li',text))
  const side=group('set-side',me.role==='owner'&&enabled('finance')&&setApproval(),uiCard(t('Tạm dừng nghĩa là gì','What pausing means'),{},meaning))
  return group('set-features',filters,side)
}
function setApproval(){
  const body=group('set-field',node('p',t('Đang tải…','Loading…'),'busy'))
  setTimeout(async()=>{
    try{
      const info=await call('finance_report',{})
      if(!body.isConnected)return
      const edit=button(t('Đổi hạn mức','Change limit'),()=>openForm(t('Hạn mức duyệt của quản trị viên','Admin approval limit'),[
        numeric('threshold',t('Tối đa mỗi khoản (₫)','Maximum per request (₫)'),info.approval_threshold)
      ],(v,write)=>write('finance_policy_set',{threshold:Number(v.threshold),expected_version:info.policy_version}),saveText,
        {hint:t('Khoản lớn hơn mức này cần chủ công ty duyệt.','Anything above this needs an owner.')}))
      edit.id='approval-edit';edit.prepend(icon('edit'));edit.classList.add('with-icon')
      body.replaceChildren(node('strong',t('Quản trị viên được duyệt tới','Admins can approve up to')),node('span',cash(info.approval_threshold),'set-value'),
        node('small',t('Khoản lớn hơn mức này cần chủ công ty duyệt. Chỉ chủ công ty đổi được.','Anything above this needs an owner. Only owners can change it.')),group('set-tools',edit))
    }catch(err){body.replaceChildren(node('p',err.message,'red'))}
  })
  return uiCard(t('Hạn mức duyệt','Approval limit'),{},body)
}

function settingsView(){
  const p=params(),top=main.querySelector('.top')
  const tabs=[['personal',t('Cá nhân và nhắc việc','Personal and reminders')],['access',t('Kết nối và đăng nhập','Connections and sign-in')],
    dirAdmin()&&['features',t('Tính năng công ty','Company features')],['agents',t('Tài liệu cho trợ lý (MCP)','For assistants (MCP)')]].filter(Boolean)
  // Links such as #settings?state=paused open the switches they filter.
  const asked=p.get('tab')||(p.has('state')||p.has('feature')?'features':'personal')
  const active=tabs.some(([key])=>key===asked)?asked:'personal'
  dirTrail(t('Cài đặt','Settings'),'#settings',tabs.find(([key])=>key===active)[1])
  if(active==='features')uiHead(top,{title:t('Tính năng cho cả công ty','Company features'),text:t('Mặc định bật hết. Thay đổi áp dụng cho mọi người tại ','Everything is on by default. Changes apply to everyone at ')+me.organization+'.',
    actions:[uiChip(t('Chỉ chủ công ty và quản trị viên','Owners and admins only'),'','lock')]})
  else uiHead(top,{text:me.name+' · '+(roles[me.role]||me.role)+t(' tại ',' at ')+me.organization})
  const bar=uiTabs(tabs,active,key=>bParam({tab:key==='personal'?null:key,state:null,feature:null}),t('Mục cài đặt','Settings sections'))
  main.append(bar)
  // A phone shows only part of the row, so bring the open section into it.
  const open=bar.querySelector('#tab-'+active)
  if(open)bar.scrollLeft=open.offsetLeft-bar.offsetLeft-16
  main.append(active==='features'?setFeatures():active==='access'?setAccess():active==='agents'?setAgents():
    group('set-grid'+(setCanRemind()?'':' two'),setAppearance(),setCanRemind()&&setReminders(),schedule&&setDeliveries()))
}
`
