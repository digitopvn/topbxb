export const peopleView = String.raw`
async function peoplePage(root,top){
  const manage=admin&&me.scopes.includes('org:admin'),month=opsPeriod()
  const selected=manage&&members.find(m=>m.ref===params().get('person'))
  const args={period:month,...(selected?{member_ref:selected.ref}:{all_members:manage})}
  const read=(feature,name)=>enabled(feature)?readAll(name,args):[]
  const [shifts,goals,pays]=await Promise.all([read('attendance','attendance_list'),read('goals','goals_list'),read('payroll','payroll_list')])
  const count=(rows,test)=>{const n=manage?rows.filter(test).length:0;return n?' · '+n+t(' chờ duyệt',' to review'):''}
  const tabs=[['attendance',labels.attendance+count(shifts,r=>r.status==='pending')],['goals',labels.goals+count(goals,r=>r.pending!=null)],
    ['payroll',manage?t('Phiếu lương','Pay statements'):t('Phiếu lương của tôi','My pay statement')]].filter(([key])=>enabled(key))
  const tab=tabs.find(([key])=>key===params().get('tab'))?.[0]||tabs[0][0]
  const strip=uiTabs(tabs,tab,key=>bParam({tab:key,pay:null}),t('Nhân sự','People'))
  const page={root,top,manage,month,selected,shifts,pays,goals,strip}
  if(tab==='goals')goalsPage(page);else timePage(page,tab)
  slShowTab(strip)
  opsFocus()
}
const goalKinds={objective:t('Mục tiêu','Objective'),key_result:t('Kết quả then chốt','Key result'),kpi:'KPI'}
const goalCadence={weekly:t('hằng tuần','weekly'),monthly:t('hằng tháng','monthly')}
const goalNumber=value=>value==null?'—':new Intl.NumberFormat(opsLocale,{maximumFractionDigits:2}).format(value)
function goalValueField(label,name='value'){const f=numeric(name,label);f.lastChild.step='any';f.lastChild.removeAttribute('max');return f}
function goalCreate(parent,month,manage,selected){
  const count=goalValueField(t('Đích cần đạt','Target'),'target')
  const mode=field('source',t('Cách đo','Measure'),[['manual',t('Tự nhập số liệu, quản trị viên duyệt','Entered by hand, approved by an admin')],...(enabled('tasks')?[['tasks_due',t('Tự đếm việc đã xong có hạn trong tháng','Counts completed tasks due this month')]]:[])])
  const unit=field('unit',t('Đơn vị','Unit'));mode.lastChild.onchange=()=>{unit.lastChild.value=mode.lastChild.value==='tasks_due'?t('việc','tasks'):''}
  openForm(parent?t('Thêm kết quả then chốt','Add a key result'):t('Tạo mục tiêu','New goal'),[
    parent?opsFacts([[goalKinds.objective,parent.name],[t('Người phụ trách','Owner'),parent.member]]):field('kind',t('Loại','Type'),[['objective',goalKinds.objective],['kpi','KPI']]),
    field('name',t('Tên','Name')),manage&&!parent&&members.length>0&&field('member_ref',t('Người phụ trách','Owner'),choices(members.filter(m=>m.role!=='viewer')),selected?.ref||me.member_ref),
    mode,count,unit,field('cadence',t('Nhịp cập nhật','Check in'),[['weekly',t('Hằng tuần','Weekly')],['monthly',t('Hằng tháng','Monthly')]])
  ],(v,w)=>w('goals_create',{...v,period:month,target:+v.target,...(parent?{kind:'key_result',objective_ref:parent.ref,member_ref:parent.member_ref}:{})}),
  undefined,{side:true,hint:t('Kỳ theo dõi: ','Period: ')+opsMonthYear(month)})
}
function goalUpdate(r,action){
  const id={goal_ref:r.ref,expected_version:r.version}
  openForm(action==='approve'?t('Duyệt giá trị ','Approve ')+goalNumber(r.pending):action?t('Từ chối giá trị ','Reject ')+goalNumber(r.pending):t('Cập nhật ','Check in: ')+r.name,[
    action?goalCompare(r):opsFacts([[t('Giá trị đã duyệt','Approved value'),goalNumber(r.approved)+' '+r.unit],[t('Đích','Target'),goalNumber(r.target)+' '+r.unit]]),
    !action&&goalValueField(t('Tổng đến hiện tại','Total so far')+' ('+r.unit+')'),
    bText('reason',action==='approve'?t('Bạn đã đối chiếu gì?','What did you check?'):action?t('Lý do từ chối','Reason'):t('Căn cứ','Evidence')),
    !action&&node('small',t('Nhập giá trị tổng, không phải phần tăng thêm. Giá trị cũ vẫn hiện cho tới khi được duyệt.','Enter the total, not the increase. The previous value stays visible until approval.'))],
    (v,w)=>action?w('goals_decide',{...id,action,...v}):w('goals_checkin',{...id,...v,value:+v.value}),
    action==='approve'?t('Duyệt','Approve'):action?t('Từ chối','Reject'):t('Gửi duyệt','Submit for review'))
}
function goalCompare(r){
  const box=(label,value,cls)=>group('goal-side '+cls,node('span',label),node('strong',goalNumber(value)))
  return group('goal-compare',box(t('Đã duyệt','Approved'),r.approved,''),icon('arrow'),box(t('Đề nghị','Proposed'),r.pending,'new'))
}
function goalView(r,manage,create){
  const log={approve:t('Đã duyệt','Approved'),reject:t('Từ chối','Rejected'),submit:t('Gửi duyệt','Submitted')},list=group('goal-log')
  list.setAttribute('aria-live','polite')
  openForm(r.name,[opsFacts([[t('Loại','Type'),goalKinds[r.kind]],[t('Người phụ trách','Owner'),r.member],
      [t('Cách đo','Measure'),r.source==='tasks_due'?t('Đếm việc đã xong mà bạn được xem, giao cho người này và có hạn trong tháng','Counts completed tasks you can see, assigned to this person and due this month'):t('Tự nhập · ','By hand · ')+goalCadence[r.cadence]],
      [t('Hiện tại','Now'),goalNumber(r.value)+' / '+goalNumber(r.target)+' '+r.unit]]),
    r.pending!=null&&goalCompare(r),
    group('ui-actions',opsWrites()&&r.mine&&r.source==='manual'&&r.pending==null&&button(t('Cập nhật số liệu','Check in'),()=>goalUpdate(r),'primary'),
      manage&&r.pending!=null&&button(t('Duyệt','Approve'),()=>goalUpdate(r,'approve'),'primary'),manage&&r.pending!=null&&button(t('Từ chối','Reject'),()=>goalUpdate(r,'reject')),
      create&&button('+ '+goalKinds.key_result,create)),
    node('h3',t('Lịch sử','History')),list])
  call('goals_history',{goal_ref:r.ref}).then(h=>{
    list.append(...h.items.map(x=>uiTwo(log[x.action]+' · '+goalNumber(x.value)+' '+r.unit,[bDate(x.happened_at,true),x.actor,x.reason].join(' · '))))
    if(!h.items.length)list.append(node('small',t('Chưa có cập nhật nào.','No check-ins yet.')))
  }).catch(err=>list.append(node('p',err.message,'red')))
}
function goalsPage({root,top,manage,month,selected,goals,strip}){
  const write=opsWrites(),today=bDay()
  if(write)barAction(opsId('new-goal',button(t('+ Tạo mục tiêu','+ New goal'),()=>goalCreate(null,month,manage,selected),'primary')))
  uiHead(top,{title:t('Mục tiêu ','Goals · ')+opsMonthName(month),text:t('Mục tiêu và kết quả then chốt · tự nhập hoặc tự đếm từ công việc','Objectives and key results · entered by hand or counted from tasks'),
    actions:[...(manage&&members.length?opsScope(selected):[]),opsMonth(month)]})
  root.append(strip)
  // On pace means the share reached is at least the share of the month that has passed.
  const size=new Date(Date.UTC(Number(month.slice(0,4)),Number(month.slice(5)),0)).getUTCDate()
  const passed=month<today.slice(0,7)?100:month>today.slice(0,7)?0:100*(Number(today.slice(8))-1)/size
  const behind=r=>r.percent!=null&&r.percent<Math.min(100,passed)
  const line=(r,title)=>{
    const name=opsId('goal:'+r.ref,button(typeof title==='string'?title:r.name,()=>goalView(r,manage,write&&r.kind==='objective'&&(r.mine||manage)&&(()=>goalCreate(r,month,manage))),'goal-name'))
    const automatic=r.source==='tasks_due'
    return group('goal-line',group('goal-top',name,uiChip(automatic?t('Tự đếm từ công việc','Counted from tasks'):t('Tự nhập · ','By hand · ')+goalCadence[r.cadence],automatic?'blue':''),
        r.pending!=null&&uiChip(t('Chờ duyệt: ','To review: ')+goalNumber(r.pending),'amber','late'),group('goal-who',uiAvatar(r.member,24),node('span',r.member,'sr-only'))),
      group('goal-progress',uiBar(r.percent,behind(r)?'amber':'',r.name),node('strong',goalNumber(r.value)+' / '+goalNumber(r.target)+' '+r.unit)),
      group('spread',node('small',automatic?t('Việc đã xong có hạn trong tháng mà bạn được xem','Completed tasks due this month that you can see'):
          r.approved==null?t('Chưa có số liệu được duyệt','No approved value yet'):r.pending!=null?t('Vẫn hiện giá trị đã duyệt cho tới khi có quyết định','Shows the approved value until a decision'):r.updated_at?t('Cập nhật ','Updated ')+opsShort(r.updated_at):''),
        write&&r.mine&&!automatic&&r.pending==null&&opsId('goal-checkin:'+r.ref,button(t('Cập nhật','Check in'),()=>goalUpdate(r)))))
  }
  const pace=rows=>{const known=rows.filter(r=>r.percent!=null);return known.length?known.some(behind)?uiChip(t('Chậm','Behind'),'amber'):uiChip(t('Đúng tiến độ','On pace'),'green'):uiChip(t('Chưa có số liệu','No data yet'))}
  const cards=goals.filter(r=>r.kind==='objective').map(o=>{
    const parts=goals.filter(r=>r.objective_ref===o.ref)
    return uiCard(o.name,{right:pace([o,...parts])},node('p',[goalKinds.objective,opsMonthYear(month),o.member].join(' · ')),
      line(o,t('Kết quả chung','Overall result')),...parts.map(line),
      write&&(o.mine||manage)&&group('ui-actions',opsId('goal-kr:'+o.ref,button('+ '+goalKinds.key_result,()=>goalCreate(o,month,manage),'quiet'))))
  })
  const shown=new Set(goals.filter(r=>r.kind==='objective').map(r=>r.ref)),loose=goals.filter(r=>r.kind!=='objective'&&!shown.has(r.objective_ref))
  if(loose.length)cards.push(uiCard('KPI',{right:pace(loose)},...loose.map(line)))
  if(!cards.length)cards.push(uiEmpty('people',t('Chưa có mục tiêu tháng này','No goals this month'),t('Chọn một kết quả cụ thể, đo được để bắt đầu.','Start with one measurable outcome.'),helpLink()))
  const pending=manage?goals.filter(r=>r.pending!=null):[]
  const review=r=>{
    const sent=node('small',t('đang tải căn cứ…','loading evidence…')),quote=node('blockquote',null,'goal-quote');quote.hidden=true
    call('goals_history',{goal_ref:r.ref}).then(h=>{
      const last=h.items.find(x=>x.action==='submit')
      sent.textContent=last?t('gửi ','sent ')+bDate(last.happened_at,true)+' · '+last.actor:'';if(last){quote.textContent=last.reason;quote.hidden=false}
    }).catch(err=>{sent.textContent=err.message;sent.className='red'})
    return group('goal-review',group('ui-person',uiAvatar(r.member,32),uiTwo(r.member+' · '+r.name,sent)),goalCompare(r),quote,
      group('ui-actions',opsId('goal-no:'+r.ref,button(t('Từ chối…','Reject…'),()=>goalUpdate(r,'reject'))),opsId('goal-ok:'+r.ref,opsIcon('check',button(t('Duyệt giá trị ','Approve ')+goalNumber(r.pending),()=>goalUpdate(r,'approve'),'primary')))))
  }
  const rules=node('ul',null,'goal-rules')
  rules.append(...[t('Tự nhập: gửi giá trị tổng kèm căn cứ, quản trị viên duyệt.','By hand: send the total with evidence. An administrator approves it.'),
    t('Tự đếm: việc đã xong, có hạn trong tháng và người xem được thấy.','Counted: completed tasks due this month that the viewer can see.'),
    t('Đúng tiến độ: % đạt không thấp hơn phần tháng đã trôi qua.','On pace: the share reached is not below the share of the month that has passed.'),
    t('Không dùng để tính lương hay đánh giá tuân thủ.','Not used for pay or compliance.')].map(text=>node('li',text)))
  root.append(group('ops-split goals-split',group('ops-stack',...cards),group('ops-stack',
    pending.length>0&&uiCard(opsHome('goal-ok goal-no',t('Cập nhật chờ bạn duyệt','Check-ins to review')),{},...pending.map(review),node('small',t('Giá trị cũ vẫn hiện cho tới khi bạn duyệt.','The previous value stays visible until you approve.'))),
    uiCard(t('Cách tính','How it is measured'),{},rules))))
}
`
