// Cash, invoices and budget for one month, then the statement check and closing.
export const financeMonthView = String.raw`
async function financeMonthPage(f){
  const {root,info,period,owner,write,meta}=f,month=p=>t('Tháng ','Month ')+Number(p.slice(5))+'/'+p.slice(0,4)
  const shift=(p,n)=>{const [y,m]=p.split('-').map(Number);return new Date(Date.UTC(y,m-1+n,1)).toISOString().slice(0,7)}
  const now=f.today.slice(0,7),near=[-2,-1,0].map(n=>shift(now,n)),history=[...new Set([period,...near])].sort().reverse()
  const [kind,ref]=(params().get('center')||'').split(':'),source={center:f.centers,project:projects}[kind]?.find(r=>r.ref===ref)
  const [view,entries,...others]=await Promise.all([source?call('finance_report',{period,[kind+'_ref']:ref}):info,
    readAll('finance_list',{kind:'cash',period}),...history.map(p=>p===period?info:call('finance_report',{period:p}))])
  if(!root.isConnected)return
  const scope=select([['',t('Mọi dự án và nơi chi','All projects and centers')],...f.centers.map(c=>['center:'+c.ref,t('Nơi chi: ','Center: ')+c.name]),
    ...projects.filter(p=>f.centers.some(c=>c.project_ref===p.ref)).map(p=>['project:'+p.ref,t('Dự án: ','Project: ')+p.name])],source?kind+':'+ref:'')
  scope.id='finance-scope';scope.setAttribute('aria-label',t('Phạm vi báo cáo','Report scope'));scope.onchange=()=>bParam('center',scope.value)
  root.append(group('sl-tools fin-scope',uiSeg(near.map(p=>[p,t('Tháng ','Month ')+Number(p.slice(5))]),period,p=>bParam('period',p),t('Chọn nhanh tháng','Recent months'),'month'),scope,
    info.closed||info.locked_by_later?uiChip(t('Đã khóa sổ','Closed'),'green','lock'):uiChip(t('Đang mở','Open'))))
  const signed=n=>(n>0?'+ ':n<0?'− ':'')+cash(Math.abs(n))
  root.append(group('sl-forecast',
    uiCard(t('Tiền thực tế','Actual cash'),{},uiFacts([[t('Tiền vào','Cash in'),cash(view.cash_in)],[t('Tiền ra','Cash out'),cash(view.cash_out)],
      [t('Trong đó hoàn và ghi đảo','Of which refunds and reversals'),cash(view.cash_in-view.inflow)],[t('Thu sau hoàn tiền','Receipts after refunds'),cash(view.inflow)],[t('Chi sau hoàn tiền','Expenses after refunds'),cash(view.expenses)],
      [t('Ròng','Net'),signed(view.net),'total '+(view.net<0?'amber':'green')]])),
    uiCard(t('Hóa đơn trong tháng và công nợ','Invoices and balances'),{},uiFacts([[t('Xuất cho khách','Billed to customers'),cash(view.billed_in)],[t('Nhận từ nhà cung cấp','Billed by suppliers'),cash(view.billed_out)],
      [t('Đã hủy trong tháng, của khách','Voided this month, customers'),cash(view.voided_in)],[t('Đã hủy trong tháng, nhà cung cấp','Voided this month, suppliers'),cash(view.voided_out)],
      [t('Phải thu cuối tháng','Receivable at month end'),cash(view.receivable),'total'],[t('Phải trả cuối tháng','Payable at month end'),cash(view.payable),'total']])),
    uiCard(t('Ngân sách','Budget'),{},uiFacts([[t('Ngân sách chi','Expense budget'),cash(view.budget)],[t('Chi ròng','Net expenses'),cash(view.expenses)],[t('Còn lại','Remaining'),cash(view.remaining),view.remaining<0?'red':''],
      [t('Đã cam kết chưa trả','Committed, not yet paid'),cash(view.committed)],[t('Chưa cam kết','Uncommitted'),cash(view.uncommitted),'total '+(view.uncommitted<0?'red':'')]]))))
  if(source)return root.append(uiNote('blue','',t('Đang lọc theo '+source.name+'. Đối chiếu sao kê và khóa sổ áp dụng cho cả công ty.','Filtered to '+source.name+'. The statement check and closing cover the whole company.'),button(t('Xem cả công ty','View whole company'),()=>bParam('center',null))))
  // Actual effect on cash. The direction of an older reversed entry may be outside this month.
  const effect=r=>{
    const original=r.original_ref&&entries.find(x=>x.ref===r.original_ref)
    if(r.direction!=='refund')return r.direction==='inflow'?r.amount:-r.amount
    if(r.invoice_direction)return r.invoice_direction==='payable'?r.amount:-r.amount
    return original?(original.direction==='expense'?r.amount:-r.amount):null
  }
  const input=numeric('statement_net',t('Biến động ròng theo sao kê (₫)','Net change on the statement (₫)'),info.statement_net??''),box=input.lastChild
  box.removeAttribute('min');box.id='statement-net';box.step='1';box.disabled=info.closed
  box.min=String(-Number.MAX_SAFE_INTEGER)
  const typed=node('small',t('Số có dấu: tiền vào trừ tiền ra','Signed: money in minus money out'));input.append(typed)
  const gap=node('strong','–'),gapText=node('small'),clue=group('sl-block'),why=node('small')
  const lock=button(t('Khóa sổ ','Close ')+month(period).toLowerCase(),()=>{
    const statement_net=Number(box.value)
    openForm(lock.textContent,[uiFacts([[t('Biến động ròng theo sao kê','Net change on the statement'),signed(statement_net)],[t('Sổ ghi nhận','Ledger'),signed(info.net)]]),
      period===now&&uiNote('amber','',t('Tháng này chưa kết thúc. Khóa sổ thì không ghi thêm được cho đến khi mở lại.','This month is not over. Nothing more can be recorded until you reopen it.')),
      node('p',t('Khóa một tháng sẽ bảo vệ tháng đó và mọi tháng trước. Hệ thống kiểm tra lại số liệu khi lưu.','Closing protects this month and every earlier one. The totals are checked again when you save.'))],
      (_,w)=>w('finance_period_set',{period,expected_version:info.version,closed:true,statement_net}),t('Khóa sổ','Close month'))
  },'primary with-icon')
  lock.prepend(icon('lock'));lock.setAttribute('aria-describedby','close-why');why.id='close-why'
  function compare(){
    const value=box.value===''?null:Number(box.value),valid=Number.isSafeInteger(value),diff=valid?info.net-value:null
    typed.textContent=valid?signed(value):t('Số có dấu: tiền vào trừ tiền ra','Signed: money in minus money out')
    gap.textContent=diff===null?'–':signed(diff);gap.className=diff===null?'':diff?'amber':'green'
    gapText.textContent=diff===null?t('nhập số trên sao kê để so','enter the statement figure to compare'):diff>0?t('sổ ghi nhiều hơn sao kê','the ledger is higher than the statement'):diff<0?t('sổ ghi ít hơn sao kê','the ledger is lower than the statement'):t('khớp sao kê','matches the statement')
    clue.replaceChildren()
    if(diff){
      const extra=entries.filter(r=>effect(r)===diff),flipped=entries.filter(r=>effect(r)!==null&&effect(r)*2===diff)
      const found=[...extra.map(r=>[r,t('có trong sổ nhưng có thể chưa có trên sao kê','is in the ledger but may be missing from the statement')]),...flipped.map(r=>[r,t('có thể ghi nhầm chiều thu và chi','may have been recorded in the wrong direction')])].slice(0,3)
      const list=group('sl-need',...found.map(([r,text])=>node('span',t('Có thể do ','Possibly ')+meta(r.name,cash(r.amount),r.note)+t(', ghi ngày ',', dated ')+slDate(r.date)+', '+text+'.')),
        !found.length&&node('span',t('Không có dòng nào khớp đúng số chênh. Có thể một khoản trên sao kê chưa được ghi, hoặc nhiều dòng cùng lệch.','No single entry equals the difference. A statement line may be missing here, or several entries may be off.')),
        node('span',t('Muốn sửa, ghi một bút toán đảo hoặc bổ sung trong kỳ còn mở. Dòng cũ không bị sửa.','To correct it, record a reversal or a new entry in an open month. Old entries are never changed.')))
      clue.append(uiNote('amber','',list))
    }
    const reason=info.closed?t('Tháng này đã khóa.','This month is closed.'):info.locked_by_later?t('Một tháng sau đã khóa nên tháng này cũng được bảo vệ.','A later month is closed, so this one is protected too.')
      :!owner?t('Chỉ chủ công ty được khóa sổ.','Only the owner can close a month.'):diff!==0?t('Khóa sổ khi chênh lệch bằng 0.','Close when the difference is zero.'):t('Số liệu đã khớp, có thể khóa sổ.','The totals match. You can close this month.')
    why.textContent=reason;lock.disabled=!write||info.closed||info.locked_by_later||!owner||diff!==0
  }
  box.oninput=compare;compare()
  function download(){
    // A leading formula character would run in a spreadsheet, so it is quoted as text.
    const cell=v=>{const x=String(v??'');return '"'+(typeof v==='string'&&/^[=+\-@\t\r]/.test(x)?"'":'')+x.replaceAll('"','""')+'"'}
    const lines=[['date','reference','direction','amount_vnd','cash_effect_vnd','invoice','centers','note'],...entries.slice().sort((a,b)=>a.date.localeCompare(b.date)).map(r=>[r.date,r.name,r.direction,r.amount,effect(r)??'',r.invoice||r.original_name||'',r.allocations.map(x=>x.center+': '+x.amount).join('; '),r.note||''])]
    const url=URL.createObjectURL(new Blob(['\uFEFF',lines.map(x=>x.map(cell).join(',')).join('\r\n')],{type:'text/csv;charset=utf-8'})),a=link('',url)
    a.download='cash-'+period+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
  }
  const check=uiCard(t('Đối chiếu sao kê ngân hàng','Bank statement check'),{},group('fin-check',input,group('fin-figure',node('span',t('Sổ ghi nhận','Ledger')),node('strong',signed(info.net)),node('small',t('từ Tiền thực tế','from Actual cash'))),
      group('fin-figure',node('span',t('Chênh lệch','Difference')),gap,gapText)),clue,
    group('ui-actions',button(t('Xem các dòng của tháng','View this month’s entries'),()=>bParam({tab:'cash'})),entries.length&&button(t('Tải dữ liệu đối chiếu (CSV)','Download entries (CSV)'),download)),
    group('fin-close',why,lock))
  gap.setAttribute('aria-live','polite')
  const past=uiCard(t('Trạng thái khóa sổ','Closing status'))
  history.forEach((p,i)=>{
    const r=others[i],text=r.closed?t('Đã khóa · sao kê ','Closed · statement ')+(r.statement_net==null?'–':signed(r.statement_net)):r.locked_by_later?t('Được bảo vệ vì tháng sau đã khóa','Protected by a later close'):t('Đang mở','Open')
    const reopen=r.closed&&owner&&write&&button(t('Mở lại…','Reopen…'),()=>openForm(t('Mở lại ','Reopen ')+month(p).toLowerCase(),[node('p',t('Lý do được lưu cùng lịch sử khóa sổ.','The reason is kept with the closing history.')),field('reason',t('Lý do','Reason'))],
      (v,w)=>w('finance_period_set',{period:p,expected_version:r.version,closed:false,...v}),t('Mở lại','Reopen')),'quiet')
    past.append(group('fin-line fin-period',icon(r.closed||r.locked_by_later?'lock':'calendar'),uiTwo(month(p),text),reopen&&(r.locked_by_later?node('small',t('mở tháng sau trước','reopen the later month first')):reopen)))
  })
  past.append(node('small',t('Khóa một tháng sẽ bảo vệ tháng đó và mọi tháng trước. Chỉ mở lại được tháng khóa gần nhất, kèm lý do.','Closing protects that month and every earlier one. Only the latest closed month can be reopened, with a reason.')))
  root.append(group('fin-due',check,past))
}
`
