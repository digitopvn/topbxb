export const peopleView = String.raw`
async function peoplePage(root,top){
 const tabs=['attendance','goals','payroll'].filter(enabled).map(k=>[k,labels[k]])
 const tab=tabs.find(([k])=>k===params().get('tab'))?.[0]||tabs[0][0]
 root.append(bTabs(tabs,tab,k=>bParam('tab',k)))
 if(tab!=='goals')return timePage(root,top,tab)
 const p=params(),manage=admin&&me.scopes.includes('org:admin')
 const month=/^\d{4}-(0[1-9]|1[0-2])$/.test(p.get('period'))?p.get('period'):bDay().slice(0,7)
 const selected=manage&&members.find(m=>m.ref===p.get('person'))
 const rows=await readAll('goals_list',{period:month,...(selected?{member_ref:selected.ref}:{all_members:manage})})
 const picker=node('input');picker.type='month';picker.value=month;picker.setAttribute('aria-label',t('Tháng','Month'));picker.onchange=()=>bParam('period',picker.value)
 const team=select([['',t('Mọi thành viên','All members')],...choices(members)],selected?.ref)
 team.setAttribute('aria-label',t('Thành viên','Member'));team.onchange=()=>bParam('person',team.value)
 const types={objective:t('Mục tiêu','Objective'),key_result:t('Kết quả then chốt','Key result'),kpi:'KPI'}
 const cadence={weekly:t('Hàng tuần','Weekly'),monthly:t('Hàng tháng','Monthly')}
 const metricField=(label,value='')=>{const f=numeric('value',label,value);f.lastChild.step='any';return f}
 function create(parent) {
  const count=metricField(t('Đích cần đạt','Target')); count.lastChild.name='target'
  const mode=field('source',t('Cách đo','Measure'),[['manual',t('Nhập số liệu và duyệt','Manual, with review')],...(enabled('tasks')?[['tasks_due',t('Việc đã xong có hạn trong tháng','Completed tasks due this month')]]:[])])
  const unit=field('unit',t('Đơn vị','Unit'));mode.lastChild.onchange=()=>{unit.lastChild.value=mode.lastChild.value==='tasks_due'?t('việc','tasks'):''}
  openForm(parent?types.key_result:t('Tạo mục tiêu','New goal'),[
    parent?node('p',parent.name):field('kind',t('Loại','Type'),[['objective',types.objective],['kpi','KPI']]),
    field('name',t('Tên','Name')),manage&&!parent&&members.length>0&&field('member_ref',t('Phụ trách','Owner'),choices(members.filter(m=>m.role!=='viewer'&&m.active!==0)),selected?.ref||me.member_ref),
    mode,count,unit,field('cadence',t('Cập nhật','Check in'),Object.entries(cadence)),node('p',t('Kỳ theo dõi ','Tracking period ')+month)
  ],(v,w)=>w('goals_create',{...v,period:month,target:+v.target,...(parent?{kind:'key_result',objective_ref:parent.ref,member_ref:parent.member_ref}:{})}))
 }
 if(canEdit)top.append(button(t('+ Mục tiêu','+ New goal'),()=>create(),'primary'))
 root.append(group('b-tools',picker,manage&&members.length>0&&team))
 if(!rows.length){root.append(bEmpty(t('Chưa có mục tiêu tháng này. Chọn một kết quả cụ thể để bắt đầu.','No goals this month. Start with one measurable outcome.')));return}
 root.append(bStats([[t('Đang theo dõi','Tracking'),rows.length],[t('Đạt mục tiêu','At target'),rows.filter(r=>r.percent>=100).length],[t('Chờ duyệt','Awaiting review'),rows.filter(r=>r.pending!=null).length]]))
 const log={approve:t('Đã duyệt','Approved'),reject:t('Từ chối','Rejected'),submit:t('Gửi duyệt','Submitted')}
 function view(r){
  const id={goal_ref:r.ref,expected_version:r.version}
  const update=action=>button(action?log[action]:t('Cập nhật','Check in'),()=>openForm(r.name,[
   action?node('strong',r.pending+' '+r.unit):metricField(t('Tổng đến hiện tại','Current total')),
   bText('reason',t('Ghi chú và căn cứ','Notes and evidence'))],
   (v,w)=>action?w('goals_decide',{...id,action,...v}):w('goals_checkin',{...id,...v,value:+v.value}),
   action==='approve'?t('Duyệt','Approve'):action==='reject'?log.reject:t('Gửi duyệt','Submit for review')))
  const logList=group('b-list')
  openForm(r.name,[node('p',[r.member,types[r.kind],cadence[r.cadence],month].join(' · ')),
   node('strong',(r.value??'—')+' / '+r.target+' '+r.unit),
   r.pending!=null&&node('p',t('Chờ duyệt · ','Pending · ')+r.pending+' '+r.unit),
   r.source==='tasks_due'&&node('p',t('Đếm việc đã hoàn tất mà bạn được xem, giao cho người này và đến hạn trong tháng.','Counts visible completed tasks assigned to this person and due this month.')),
   group('b-tools',canEdit&&r.kind==='objective'&&button('+ '+types.key_result,()=>create(r)),canEdit&&r.mine&&r.source==='manual'&&r.pending==null&&update(),
   manage&&r.pending!=null&&update('approve'),manage&&r.pending!=null&&update('reject')),logList])
  call('goals_history',{goal_ref:r.ref}).then(h=>{for(const x of h.items)logList.append(bRow(log[x.action]+' · '+x.value,[bDate(x.happened_at,true),x.actor,x.reason].join(' · ')))}).catch(err=>logList.append(node('p',err.message)))
 }
 for(const r of rows){
 const bar=node('progress');bar.max=100;bar.value=r.percent||0;bar.setAttribute('aria-label',r.name)
 const detail=group('b-copy',node('small',[r.member,r.objective||types[r.kind],(r.value??'—')+' / '+r.target+' '+r.unit].join(' · ')),r.percent!=null&&bar)
 root.append(bRow(r.name,detail,r.pending!=null&&bPill(t('Chờ duyệt','Pending'),'amber'),r.percent!=null&&bPill(r.percent+'%','green'),button(t('Chi tiết','Details'),()=>view(r))))
 }
}
`
