export const timeView = String.raw`
async function timePage(root,top,tab){
  const pay=tab==='payroll',owner=me.role==='owner',manageTime=admin&&me.scopes.includes('org:admin')
  const month=params().get('period'),today=bDay()
  const period=/^\d{4}-(0[1-9]|1[0-2])$/.test(month)?month:today.slice(0,7)
  const selected=manageTime&&members.find(m=>m.ref===params().get('person'))
  const args={period,...(selected?{member_ref:selected.ref}:{all_members:manageTime})}
  const [rows,shifts]=await Promise.all([readAll(pay?'payroll_list':'attendance_list',args),
    pay&&manageTime&&enabled('attendance')?readAll('attendance_list',args):[]])
  const picker=node('input');picker.type='month';picker.value=period
  picker.setAttribute('aria-label',t('Tháng','Month'));picker.onchange=()=>bParam('period',picker.value)
  const people=select([['',t('Mọi thành viên','All members')],...choices(members)],selected?.ref)
  people.setAttribute('aria-label',t('Thành viên','Member'));people.onchange=()=>bParam('person',people.value)
  root.append(group('b-tools',picker,manageTime&&members.length&&people,node('small',t('Giờ Việt Nam','Vietnam time'))))
  const hours=n=>Math.floor(n/60)+t(' giờ ','h ')+n%60+t(' phút','m')
  const statuses={pending:t('Chờ duyệt','Pending'),approved:t('Đã duyệt','Approved'),rejected:t('Từ chối','Rejected'),
    draft:t('Bản nháp','Draft'),locked:t('Đã chốt','Locked')}
  const pill=s=>bPill(statuses[s],s==='pending'||s==='draft'?'amber':s==='rejected'?'':'green')
  const join=(...parts)=>parts.filter(Boolean).join(' · '),reason=()=>bText('reason',t('Lý do','Reason'))
  const canDecide=row=>manageTime&&(row.member_ref!==me.member_ref||owner)
  const span=row=>bDate(row.start_at,true)+' – '+bDate(row.end_at,true)
  const approve=t('Duyệt','Approve'),reject=t('Từ chối','Reject'),add=t('Ghi ca làm','Record shift'),fix=t('Sửa giờ','Correct hours')
  const draft=t('Tính lương nháp','Draft pay'),lock=t('Chốt bảng lương','Lock statement'),reopen=t('Mở lại','Reopen')
  function shiftForm(row){
    const day=today.startsWith(period)?today:period+'-01'
    openForm(row?join(fix,row.name):add,[
      node('p',t('Nhập giờ Việt Nam. Ca làm có thể kết thúc vào ngày hôm sau.','Use Vietnam time. A shift can end the following day.')),
      !row&&manageTime&&members.length&&field('member_ref',t('Thành viên','Member'),choices(members),selected?.ref||me.member_ref),
      field('start_at',t('Bắt đầu','Start'),'datetime-local',row?bStamp(row.start_at):day+'T09:00'),
      field('end_at',t('Kết thúc','End'),'datetime-local',row?bStamp(row.end_at):day+'T17:00'),
      row?reason():bText('note',t('Ghi chú','Note'),'',false)
    ],(v,w)=>{
      if(v.start_at>=v.end_at)throw Error(t('Giờ kết thúc phải sau giờ bắt đầu.','Choose an end time after the start.'))
      return w(row?'attendance_correct':'attendance_record',{...v,start_at:bIso(v.start_at),end_at:bIso(v.end_at),
        ...(row?{attendance_ref:row.ref,expected_version:row.version}:{})})
    })
  }
  function decide(row,status){
    const label=status==='approved'?approve:reject
    openForm(join(label,row.name),[node('p',join(span(row),hours(row.minutes))),row.note&&node('p',row.note),
      status==='rejected'&&reason()],(v,w)=>w('attendance_decide',{attendance_ref:row.ref,expected_version:row.version,status,...v}),label)
  }
  if(!pay){
    if(canEdit)top.append(button('＋ '+add,()=>shiftForm(),'primary'))
    const count=s=>rows.filter(r=>r.status===s).length
    const total=rows.filter(r=>r.status==='approved').reduce((n,r)=>n+r.period_minutes,0)
    root.append(bStats([[t('Giờ đã duyệt trong tháng','Approved this month'),hours(total)],
      [statuses.pending,count('pending')],[statuses.rejected,count('rejected')]]))
    const list=rows.sort((a,b)=>b.start_at.localeCompare(a.start_at)).map(r=>{
      const pending=canDecide(r)&&r.status==='pending'
      const duration=hours(r.period_minutes)+(r.minutes===r.period_minutes?'':t(' trong tháng',' this month'))
      return bRow(join(r.name,span(r)),join(duration,r.note,r.reason),pill(r.status),
        pending&&button(approve,()=>decide(r,'approved')),pending&&button(reject,()=>decide(r,'rejected')),
        canEdit&&button(fix,()=>shiftForm(r)))
    })
    root.append(bSection(t('Ca làm việc','Shifts'),...(list.length?list:[bEmpty(t('Chưa có ca làm trong tháng này.','No shifts recorded this month.'))])))
    return
  }
  const payable=new Map()
  for(const s of shifts)if(s.status==='approved')payable.set(s.member_ref,s.name)
  for(const s of shifts)if(s.status==='pending')payable.delete(s.member_ref)
  for(const r of rows)payable.delete(r.member_ref)
  const internal=t('Chỉ tính lương nội bộ, không chuyển tiền.','Internal calculation only. No money will be transferred.')
  function draftForm(row){
    const adjustment=numeric('adjustment',t('Điều chỉnh tăng hoặc giảm (₫)','Signed adjustment (₫)'),row?.adjustment??0)
    adjustment.lastChild.removeAttribute('min')
    const why=bText('reason',t('Lý do điều chỉnh','Adjustment reason'),row?.adjustment_reason||'')
    const sync=()=>{why.hidden=why.lastChild.disabled=Number(adjustment.lastChild.value)===0}
    adjustment.lastChild.oninput=sync;sync()
    const rate=numeric('hourly_rate',t('Đơn giá mỗi giờ (₫)','Hourly rate (₫)'),row?.hourly_rate??'')
    rate.lastChild.min=1
    openForm(join(draft,period,row?.name),[node('p',internal),!row&&field('member_ref',t('Thành viên','Member'),[...payable]),
      rate,adjustment,why],(v,w)=>w('payroll_draft',{...v,member_ref:row?.member_ref||v.member_ref,period,
      expected_version:row?.version||0,hourly_rate:Number(v.hourly_rate),adjustment:Number(v.adjustment)}))
  }
  function update(row,action){
    const label={approve,lock,reopen}[action]
    openForm(join(label,row.name),[node('p',join(period,hours(row.minutes),cash(row.gross_pay))),node('p',internal),
      action==='lock'&&node('p',t('Thành viên sẽ xem được phiếu lương riêng của mình.','The employee will see their private statement.')),
      action==='reopen'&&reason()],(v,w)=>w('payroll_update',{...v,payroll_ref:row.ref,expected_version:row.version,action}),label)
  }
  if(manageTime&&payable.size)top.append(button('＋ '+draft,()=>draftForm(),'primary'))
  if(manageTime&&!enabled('attendance'))root.append(bEmpty(t('Bật chấm công để đối chiếu giờ làm.','Enable attendance to verify hours.')))
  const lines=rows.map(r=>{
    const editable=manageTime&&enabled('attendance'),decidePay=editable&&canDecide(r)
    return bRow(join(r.name,cash(r.gross_pay)),join(hours(r.minutes),cash(r.hourly_rate)+t('/giờ','/hour'),
      r.adjustment!==0&&t('Điều chỉnh ','Adjustment ')+cash(r.adjustment),r.adjustment_reason,r.reason),pill(r.status),
      editable&&r.status==='draft'&&button(t('Tính lại','Recalculate'),()=>draftForm(r)),
      decidePay&&r.status==='draft'&&button(approve,()=>update(r,'approve')),
      decidePay&&r.status==='approved'&&button(lock,()=>update(r,'lock')),
      decidePay&&(r.status==='approved'||(owner&&r.status==='locked'))&&button(reopen,()=>update(r,'reopen')))
  })
  const empty=manageTime?t('Cần duyệt hết các ca của từng người trước khi tính lương.','Review each person’s shifts before preparing their draft.'):
    t('Phiếu lương của bạn sẽ hiện khi kỳ lương được chốt.','Your private statement will appear when it is locked.')
  root.append(bSection(t('Lương trước khấu trừ','Gross pay'),...(lines.length?lines:[bEmpty(empty,
    manageTime&&enabled('attendance')&&button(t('Xem chấm công','Review shifts'),()=>bParam('tab','attendance')))])))
}
`
