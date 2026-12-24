export const timeView = String.raw`
const payStates={draft:t('Nháp','Draft'),approved:t('Đã duyệt','Approved'),locked:t('Đã khóa','Locked')}
const payChip=(row,short)=>row?uiChip(row.status==='draft'&&!short?t('Nháp · bản ','Draft · version ')+row.version:payStates[row.status],row.status==='draft'?'blue':'green',row.status==='locked'?'lock':row.status==='approved'?'check':undefined):uiChip(t('Chưa tạo','Not started'))
const timeHours=n=>[Math.floor(n/60)>0&&Math.floor(n/60)+t(' giờ','h'),(n%60>0||!n)&&n%60+t(' phút','m')].filter(Boolean).join(' ')
const timeMinutes=n=>new Intl.NumberFormat(opsLocale).format(n)+t(' phút',' min')
function timeSpan(row){
  const from=bDay(row.start_at),to=bDay(row.end_at)
  return [opsDay(row.start_at)+(from===to?'':' → '+opsDay(row.end_at)),opsTime(row.start_at)+' – '+opsTime(row.end_at)]
}
function timeForm(row,{month,manage,selected}){
  const today=bDay(),day=today.startsWith(month)?today:month+'-01'
  openForm(row?t('Sửa giờ · ','Correct hours · ')+row.name:t('Ghi ca làm','Record shift'),[
    !row&&manage&&members.length>0&&field('member_ref',t('Thành viên','Member'),choices(members),selected?.ref||me.member_ref),
    field('start_at',t('Bắt đầu · giờ Việt Nam','Start · Vietnam time'),'datetime-local',row?bStamp(row.start_at):day+'T09:00'),
    field('end_at',t('Kết thúc','End'),'datetime-local',row?bStamp(row.end_at):day+'T17:00'),
    row?bText('reason',t('Lý do sửa','Reason for the correction')):bText('note',t('Ghi chú','Note'),'',false),
    row&&node('small',t('Bản sửa quay lại chờ duyệt. Bản cũ vẫn được lưu.','The correction returns for review. The earlier version is kept.'))
  ],(v,w)=>{
    if(v.start_at>=v.end_at)throw fieldError('end_at',t('Giờ kết thúc phải sau giờ bắt đầu.','Choose an end time after the start.'))
    return w(row?'attendance_correct':'attendance_record',{...v,start_at:bIso(v.start_at),end_at:bIso(v.end_at),
      ...(row?{attendance_ref:row.ref,expected_version:row.version}:{})})
  },undefined,{side:true,hint:t('Ca làm có thể kết thúc vào ngày hôm sau.','A shift can end the following day.')})
}
function timeReject(row){
  openForm(t('Từ chối ca · ','Reject shift · ')+row.name,[node('p',timeSpan(row).join(' · ')+' · '+timeHours(row.minutes)),row.note&&node('p',row.note),
    bText('reason',t('Cần sửa điều gì?','What needs correcting?'))],(v,w)=>w('attendance_decide',{attendance_ref:row.ref,expected_version:row.version,status:'rejected',...v}),t('Từ chối','Reject'))
}
function timePage(view,tab){
  const {root,top,manage,month,selected,shifts,pays,strip}=view,owner=me.role==='owner',write=opsWrites()
  const payable=new Map(),pending=shifts.filter(r=>r.status==='pending'),payOf=ref=>pays.find(r=>r.member_ref===ref)
  for(const s of shifts)if(s.status==='approved')payable.set(s.member_ref,s.name)
  for(const s of pending)payable.delete(s.member_ref)
  for(const r of pays)payable.delete(r.member_ref)
  uiHead(top,{text:manage?t('Giờ làm và lương gộp nội bộ. Mỗi người chỉ thấy phiếu đã khóa của mình.','Hours and internal gross pay. Each person sees only their own locked statement.'):t('Giờ làm của bạn và phiếu lương đã khóa','Your hours and locked pay statement'),
    actions:[...(manage&&members.length?opsScope(selected):[]),opsMonth(month)]})
  if(tab==='attendance'&&write)barAction(opsId('new-shift',button(t('+ Ghi ca làm','+ Record shift'),()=>timeForm(null,view),'primary')))
  if(tab==='payroll'&&manage&&payable.size)barAction(opsId('new-pay',button(t('+ Tính lương nháp','+ Draft pay'),()=>payForm(null,month,payable),'primary')))
  const left=group('ops-stack')
  if(tab==='attendance')left.append(...timeShifts(view,write,owner,payOf))
  const people=manage?timeOverview(view,tab,payOf):null
  if(people)tab==='payroll'?left.append(people):left.children[0].after(people)
  // Open the chosen person, or the first statement that still needs a decision.
  const asked=params().get('pay')||payLast,known=[...pays,...shifts].find(r=>r.member_ref===asked)
  const first=pays.find(r=>r.status==='draft')||pays.find(r=>r.status==='approved')
  const person=manage?known?{ref:asked,name:known.name}:first?{ref:first.member_ref,name:first.name}:payable.size?{ref:[...payable][0][0],name:[...payable][0][1]}:null:{ref:me.member_ref,name:me.name}
  const panel=enabled('payroll')&&person&&payPanel(person,payOf(person.ref),{...view,pending:pending.filter(r=>r.member_ref===person.ref),payable,owner})
  if(tab==='payroll'&&!manage)root.append(strip,group('pay-own',panel))
  else root.append(strip,panel?group('ops-split',left,group('ops-stack',panel)):left)
  if(tab==='payroll'&&!left.childElementCount&&!panel)root.append(uiEmpty('people',t('Chưa có phiếu lương tháng này','No pay statements this month'),t('Duyệt hết các ca của từng người rồi tính lương nháp.','Review each person’s shifts, then draft their pay.')))
  if(known&&params().get('pay')&&panel&&matchMedia('(max-width:1100px)').matches)panel.scrollIntoView({block:'start'})
}
function timeShifts(view,write,owner,payOf){
  const {manage,month,shifts}=view,rows=[...shifts].sort((a,b)=>b.start_at.localeCompare(a.start_at))
  const person=r=>uiPerson(r.name)
  const span=r=>{
    const [day,clock]=timeSpan(r),fixed=r.status==='pending'&&r.version>1&&r.reason
    const text=fixed?t('Bản sửa: ','Correction: ')+r.reason:r.status==='rejected'&&r.reason?t('Lý do: ','Reason: ')+r.reason:r.note
    return uiTwo(day,node('small',[clock,text].filter(Boolean).join(' · '),fixed?'amber':''))
  }
  const length=r=>r.minutes===r.period_minutes?uiTwo(timeMinutes(r.minutes),timeHours(r.minutes)):
    uiTwo(timeMinutes(r.period_minutes)+' / '+timeMinutes(r.minutes),timeMinutes(r.minutes-r.period_minutes)+t(' thuộc tháng khác',' in another month'))
  const settled=r=>payOf(r.member_ref)&&payOf(r.member_ref).status!=='draft'
  const fix=r=>write&&(settled(r)?node('small',t('Kỳ lương đã duyệt','Pay already approved')):opsId('shift-fix:'+r.ref,button(t('Sửa','Correct'),()=>timeForm(r,view))))
  const decide=r=>{
    if(!manage)return group('ui-actions',uiChip(t('Chờ duyệt','To review'),'amber','late'),fix(r))
    if(r.member_ref===me.member_ref&&!owner)return group('ui-actions',node('small',t('Không tự duyệt giờ của mình','You cannot approve your own hours')),fix(r))
    const no=opsId('shift-no:'+r.ref,button(t('Từ chối','Reject'),()=>timeReject(r)))
    const yes=opsId('shift-ok:'+r.ref,button('',()=>change(yes,'attendance_decide',{attendance_ref:r.ref,expected_version:r.version,status:'approved'}),'soft with-icon'))
    yes.append(icon('check'),node('span',t('Duyệt','Approve')))
    for(const b of [no,yes])b.setAttribute('aria-label',b.textContent+' · '+r.name+' · '+timeSpan(r).join(' '))
    return group('ui-actions',no,yes,fix(r))
  }
  const table=(title,list,columns,cells,empty,foot)=>uiCard(title,{flush:true},list.length?uiTable(columns,list.map(r=>({cells:cells(r),tone:r.member_ref===me.member_ref&&manage?'own':''})),
    'minmax(112px,.75fr) minmax(150px,1.15fr) minmax(96px,.6fr) minmax(214px,1.5fr)',title.textContent||title):node('p',empty,'ops-pad'),foot&&node('p',foot,'ops-foot'))
  const waiting=rows.filter(r=>r.status==='pending'),done=rows.filter(r=>r.status!=='pending'),name=opsMonthName(month)
  const total=done.filter(r=>r.status==='approved').reduce((n,r)=>n+r.period_minutes,0)
  return [table(opsHome('shift-ok shift-no',t('Ca chờ duyệt · ','Shifts to review · ')+name),waiting,[t('Người','Person'),t('Ca làm','Shift'),t('Trong tháng','In the month'),manage?t('Quyết định','Decision'):t('Trạng thái','Status')],
      r=>[person(r),span(r),length(r),decide(r)],t('Không có ca nào chờ duyệt.','No shifts to review.'),
      t('Từ chối cần lý do. Ca bị từ chối không tính lương. Ca qua nửa đêm được chia theo tháng theo giờ Việt Nam.','A rejection needs a reason. Rejected shifts are not paid. Overnight shifts are split by month in Vietnam time.')),
    table(t('Ca đã xử lý · ','Reviewed shifts · ')+t(timeHours(total)+' được duyệt',timeHours(total)+' approved'),done,[t('Người','Person'),t('Ca làm','Shift'),t('Trong tháng','In the month'),t('Kết quả','Result')],
      r=>[person(r),span(r),length(r),group('ui-actions',uiChip(r.status==='approved'?t('Đã duyệt','Approved'):t('Từ chối','Rejected'),r.status==='approved'?'green':'red',r.status==='approved'?'check':'close'),fix(r))],
      t('Chưa có ca nào được xử lý trong tháng này.','No reviewed shifts this month.'))]
}
function timeOverview({month,selected,shifts,pays},tab,payOf){
  const names=new Map((selected?[selected]:members).filter(m=>m.role!=='viewer').map(m=>[m.ref,m.name]))
  for(const r of [...shifts,...pays])names.set(r.member_ref,r.name)
  if(!names.size)return null
  const pay=enabled('payroll'),time=enabled('attendance'),money=tab==='payroll'
  const rows=[...names].map(([ref,name])=>{
    const own=shifts.filter(r=>r.member_ref===ref),wait=own.filter(r=>r.status==='pending'),row=payOf(ref)
    const fixed=wait.filter(r=>r.version>1).length
    return {id:'pay:'+ref,label:t('Mở phiếu lương của ','Open the pay statement for ')+name,open:pay&&(row||own.length)?()=>bParam('pay',ref):null,
      cells:[uiPerson(name),time&&timeHours(own.filter(r=>r.status==='approved').reduce((n,r)=>n+r.period_minutes,0)),
        time&&(wait.length?node('span',wait.length+t(' ca',wait.length===1?' shift':' shifts')+(fixed?' · '+fixed+t(' bản sửa',' corrected'):''),'amber'):node('span','0','muted')),
        money&&(row?cash(row.gross_pay):'—'),pay&&payChip(row)].filter(x=>x!==false)}
  })
  return uiCard(t('Tổng quan ','Overview · ')+opsMonthName(month),{flush:true},uiTable([t('Người','Person'),time&&t('Giờ đã duyệt','Approved'),time&&t('Chờ duyệt','To review'),money&&t('Lương gộp','Gross pay'),pay&&t('Phiếu lương','Pay statement')].filter(Boolean),rows,
    ['minmax(130px,1.5fr)',time&&'minmax(90px,1fr)',time&&'minmax(90px,1fr)',money&&'minmax(110px,1fr)',pay&&'minmax(120px,1.2fr)'].filter(Boolean).join(' '),t('Tổng quan theo người','Overview by person')))
}
// After a decision the panel stays on the same person instead of moving to the next open statement.
let payLast=''
const payNote=t('Lương gộp nội bộ, chưa trừ bảo hiểm hay thuế. Không chuyển tiền.','Internal gross pay before insurance and tax. No money is transferred.')
function payForm(row,month,payable,member){
  const adjustment=numeric('adjustment',t('Điều chỉnh tăng hoặc giảm (₫)','Signed adjustment (₫)'),row?.adjustment??0)
  adjustment.lastChild.removeAttribute('min')
  const why=bText('reason',t('Lý do điều chỉnh','Adjustment reason'),row?.adjustment_reason||'')
  const sync=()=>{why.hidden=why.lastChild.disabled=Number(adjustment.lastChild.value)===0}
  adjustment.lastChild.oninput=sync;sync()
  const rate=numeric('hourly_rate',t('Đơn giá mỗi giờ (₫)','Hourly rate (₫)'),row?.hourly_rate??'')
  rate.lastChild.min=1
  openForm((row?t('Tính lại · ','Recalculate · ')+row.name:t('Tính lương nháp','Draft pay')),[!row&&field('member_ref',t('Thành viên','Member'),[...payable],member),
    rate,adjustment,why,node('small',payNote)],(v,w)=>w('payroll_draft',{...v,member_ref:payLast=row?.member_ref||v.member_ref,period:month,
    expected_version:row?.version||0,hourly_rate:Number(v.hourly_rate),adjustment:Number(v.adjustment)}),undefined,{hint:t('Kỳ lương ','Period: ')+opsMonthYear(month)})
}
function payUpdate(row,action){
  const label={approve:t('Duyệt phiếu','Approve statement'),lock:t('Khóa phiếu','Lock statement'),reopen:t('Mở lại','Reopen')}[action]
  openForm(label+' · '+row.name,[opsFacts([[t('Giờ đã duyệt','Approved hours'),timeHours(row.minutes)],[t('Tổng gộp','Gross pay'),cash(row.gross_pay)]]),
    action==='lock'&&node('p',t('Thành viên sẽ xem được phiếu lương riêng của mình.','The employee will see their private statement.')),
    action==='reopen'&&bText('reason',t('Lý do mở lại','Reason for reopening')),node('small',payNote)],
    (v,w)=>{payLast=row.member_ref;return w('payroll_update',{...v,payroll_ref:row.ref,expected_version:row.version,action})},label)
}
function payPanel(person,row,{manage,month,shifts,pending,payable,owner}){
  const title=opsHome('pay-act',t('Phiếu lương ','Pay statement · ')+opsMonthName(month)+' · '+person.name),time=enabled('attendance')
  const review=pending.length>0&&uiNote('amber','',t('Còn '+pending.length+' ca chờ duyệt của '+person.name+'. Duyệt hoặc từ chối hết rồi tính lương trước khi duyệt phiếu.',person.name+' has '+pending.length+' shifts to review. Approve or reject them, then recalculate before approving pay.'))
  if(!row){
    if(!manage)return uiCard(title,{},node('p',t('Phiếu lương của bạn sẽ hiện ở đây khi kỳ lương được khóa.','Your statement appears here when it is locked.')))
    return uiCard(title,{right:payChip()},review||node('p',payable.has(person.ref)?t('Các ca đã được duyệt. Bạn có thể tính lương nháp.','All shifts are reviewed. You can draft the pay.'):t('Chưa có ca nào được duyệt trong tháng này.','No approved shifts this month.')),
      payable.has(person.ref)&&group('ui-actions',opsId('pay-act:draft:'+person.ref,button(t('Tính lương nháp','Draft pay'),()=>payForm(null,month,payable,person.ref),'primary'))),node('small',payNote))
  }
  const sign=(row.adjustment>0?'+ ':'')+cash(row.adjustment)
  const lines=opsFacts([[t('Giờ đã duyệt','Approved time'),timeMinutes(row.minutes)+' · '+timeHours(row.minutes)],[t('Đơn giá theo giờ','Hourly rate'),cash(row.hourly_rate)],
    [t('Lương theo giờ (phút ÷ 60 × đơn giá, làm tròn 1 lần)','Hourly pay (minutes ÷ 60 × rate, rounded once)'),cash(row.gross_pay-row.adjustment)],
    row.adjustment!==0&&[t('Điều chỉnh','Adjustment')+(row.adjustment_reason?' · '+row.adjustment_reason:''),sign],[t('Tổng gộp','Gross pay'),node('strong',cash(row.gross_pay))]])
  lines.classList.add('pay-lines')
  const steps=opsTrack([row.status==='draft'?t('Nháp · bản ','Draft · version ')+row.version:payStates.draft,payStates.approved,t('Đã khóa · nhân viên xem được','Locked · employee can see it')],['draft','approved','locked'].indexOf(row.status))
  if(!manage)return uiCard(title,{right:payChip(row)},lines,node('small',payNote))
  // The server compares the same shift versions before it approves or locks.
  const source=list=>list.map(x=>x.ref+'@'+x.version).sort().join()
  const stale=time&&row.status!=='locked'&&!pending.length&&row.sources&&source(row.sources)!==source(shifts.filter(r=>r.member_ref===person.ref&&r.status==='approved'))
  const own=person.ref===me.member_ref&&!owner,blocked=!time||pending.length>0||stale
  const act=(id,label,run,cls,disabled,symbol)=>{const b=opsId('pay-act:'+id+':'+row.ref,button(label,run,cls));if(symbol)opsIcon(symbol,b);b.disabled=!!disabled;return b}
  return uiCard(title,{right:payChip(row,true)},steps,lines,
    !time&&uiNote('amber','',t('Bật chấm công để đối chiếu giờ trước khi duyệt hoặc khóa.','Enable attendance to verify hours before approving or locking.')),
    row.status!=='locked'&&review,stale&&uiNote('amber','',t('Các ca đã đổi sau khi tính. Tính lại trước khi duyệt phiếu.','Shifts changed after this calculation. Recalculate before approving.')),
    own&&uiNote('','',t('Không tự duyệt phiếu lương của mình. Chủ công ty sẽ xử lý phiếu này.','You cannot approve your own pay. The owner handles this statement.')),
    row.status==='draft'&&row.reason&&node('small',t('Mở lại vì: ','Reopened because: ')+row.reason),
    group('ui-actions',row.status==='draft'&&act('recalc',t('Tính lại','Recalculate'),()=>payForm(row,month,payable),stale&&!pending.length?'primary':'',!time||pending.length>0,'swap'),
      !own&&row.status==='draft'&&act('approve',t('Duyệt phiếu','Approve statement'),()=>payUpdate(row,'approve'),blocked?'':'primary',blocked,'check'),
      !own&&row.status==='approved'&&act('lock',t('Khóa phiếu','Lock statement'),()=>payUpdate(row,'lock'),'primary',blocked,'lock'),
      !own&&(row.status==='approved'||row.status==='locked'&&owner)&&act('reopen',t('Mở lại','Reopen'),()=>payUpdate(row,'reopen'),'',!time)),
    row.status==='locked'&&!owner&&node('small',t('Chỉ chủ công ty mở lại được phiếu đã khóa.','Only the owner can reopen a locked statement.')),node('small',payNote))
}
`
