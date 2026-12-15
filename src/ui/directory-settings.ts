export const directorySettings = String.raw`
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
  const title=node('h2',labels.schedules);title.prepend(icon('bell'))
  return group('panel dir-reminders',group('spread',title,node('strong',state,'inline-status '+(active?'done':'todo'))),
    node('p',info,missing?'amber':''),...linked,!routes.length&&node('small',
      t('Để thêm Discord, Telegram hoặc Zalo, nhắn riêng cho Dewee “Kết nối nhắc việc TOPBXB tại đây” rồi xác nhận.','To add Discord, Telegram or Zalo, send Dewee “Connect TOPBXB reminders here” in a direct message and confirm.')),
    group('tools',button(active?t('Chỉnh lịch','Edit schedule'):t('Bật nhắc việc','Enable reminders'),chooseSchedule,active?'':'primary'),
      (options.some(x=>x!=='email')||d.preferred!=='email')&&button(t('Đổi kênh nhận','Change channel'),choose),
      active&&button(t('Tạm dừng','Pause'),e=>change(e.currentTarget,'schedules_pause',{paused:true}))))
}
function featureSection() {
  const groups=[
    [t('Công việc nhóm','Teamwork'),['projects','tasks','teams','members','calendar','schedules']],
    [t('Quan hệ khách hàng','Customer relationships'),['customers','crm','sales','campaigns','relations']],
    [t('Vận hành','Operations'),['attendance','payroll','goals','finance','people']],
    [t('Dữ liệu và kết nối','Data and integrations'),['files','imports','exports','reports','insights','connections']]
  ]
  const assigned=new Set(groups.flatMap(([,keys])=>keys))
  const extra=features.filter(f=>!assigned.has(f.feature)).map(f=>f.feature)
  if(extra.length)groups.push([t('Khác','Other'),extra])
  const modes=[['',t('Mọi trạng thái','Any status')],['paused',t('Đang tắt','Off')],['enabled',t('Đang bật','On')]]
  const filters=dirFilters(t('Tìm tính năng','Search features'),modes,(term,state)=>{
    const visible=features.filter(f=>(!state||f.enabled===(state==='enabled'))&&
      dayFold([labels[f.feature],f.feature].join(' ')).includes(term))
    const grid=group('dir-flags')
    for(const [title,keys] of groups){
      const flags=group('dir-toggles')
      for(const key of keys){
        const flag=visible.find(f=>f.feature===key)
        if(!flag)continue
        const label=labels[key]||key
        const toggle=button(flag.enabled?t('Bật','On'):t('Tắt','Off'),
          e=>change(e.currentTarget,'features_set',{feature:key,enabled:!flag.enabled}),'dir-switch')
        toggle.id='feature-'+key
        toggle.append(node('span',null,'dir-track'))
        toggle.setAttribute('role','switch');toggle.setAttribute('aria-label',label)
        toggle.setAttribute('aria-checked',String(flag.enabled))
        flags.append(group('dir-flag',node('span',label),toggle))
      }
      if(flags.childElementCount)grid.append(group('dir-flag-group',node('h3',title),flags))
    }
    return {count:visible.length,content:visible.length&&grid}
  },true)
  const heading=node('h2',t('Tính năng cho cả công ty','Organization features'))
  heading.prepend(icon('settings'))
  const hint=t('Thay đổi áp dụng cho tất cả thành viên của ','Changes apply to everyone at ')+me.organization+'.'
  return group('dir-features',group('name',heading,node('p',hint)),filters)
}
function settingsView() {
  const signout=node('form');signout.method='post';signout.action='/logout'
  signout.append(node('button',t('Đăng xuất','Sign out')))
  const identity=group('dir-identity',dirAvatar(me.name),
    group('name',node('h2',me.name),node('small',me.organization+' · '+roles[me.role])))
  const account=group('panel dir-account',identity,appearanceControls(),
    group('tools',link(t('Đổi công ty','Switch organization'),'/organizations?manage=1'),
      enabled('connections')&&link(t('Ứng dụng đã kết nối','Connected apps'),'/connections'),signout))
  if(dirAdmin()&&me.role==='owner')account.append(group('tools dir-org-controls',
    button(t('Đổi tên công ty','Rename organization'),()=>organization(false)),
    button(t('Tạo công ty','Create organization'),()=>organization(true))))
  const reminders=schedule&&canEdit&&me.scopes.includes('work:write')&&reminderCard()
  main.append(group('dir-settings',group('dir-personal',account,reminders),dirAdmin()&&featureSection()))
}
`
