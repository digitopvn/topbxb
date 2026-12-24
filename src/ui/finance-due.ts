// The first finance screen: invoices to settle, requests to decide and budgets to watch.
export const financeDueView = String.raw`
async function financeDuePage(f){
  const {root,info,due,today,period,owner}=f,number=Number(period.slice(5))
  const items=[...due.items]
  let cursor=due.next_cursor
  while(cursor){const page=await call('finance_due',{limit:100,cursor});items.push(...page.items);cursor=page.next_cursor}
  const [purchases,spent]=await Promise.all([readAll('finance_list',{kind:'purchase'}),f.spend()])
  if(!root.isConnected)return
  const requested=purchases.filter(r=>r.status==='requested').sort((a,b)=>a.date.localeCompare(b.date)),above=requested.filter(f.over).length
  const days=d=>Math.round((new Date(d)-new Date(today))/864e5),of=k=>items.filter(r=>r.direction===k)
  const hint=k=>{const list=of(k),oldest=list[0]&&days(list[0].due_date);return list.length?t(list.length+' hóa đơn',list.length+(list.length>1?' invoices':' invoice'))+(oldest<0?t(' · cũ nhất quá hạn '+-oldest+' ngày',' · oldest '+-oldest+' days overdue'):''):t('Không có khoản nào','Nothing due')}
  const late=k=>of(k).some(r=>r.timing==='overdue')
  root.append(uiMetrics(uiMetric(t('Phải thu · quá hạn và 7 ngày','To collect · overdue and 7 days'),slShort(due.receivable),hint('receivable'),{tone:late('receivable')?'amber':''}),
    uiMetric(t('Phải trả · quá hạn và 7 ngày','To pay · overdue and 7 days'),slShort(due.payable),hint('payable'),{tone:late('payable')?'amber':''}),
    uiMetric(t('Chi tháng '+number+' / ngân sách','Spent this month / budget'),info.budget?Math.round(info.expenses/info.budget*100)+'%':slShort(info.expenses),info.budget?t(slShort(info.expenses)+' trên '+slShort(info.budget),slShort(info.expenses)+' of '+slShort(info.budget)):t('Chưa lập ngân sách','No budget set'),{tone:info.budget&&info.expenses>info.budget?'red':''}),
    uiMetric(t('Đề nghị mua chờ duyệt','Requests to approve'),requested.length,above?t(above+' vượt hạn mức quản trị viên',above+' over the admin limit'):t('trong hạn mức quản trị viên','within the admin limit'))))
  const body=group('fin-due-list')
  function draw(kind,focus){
    setFilter('side',kind==='all'?'':kind)
    const list=kind==='all'?items:of(kind)
    const seg=uiSeg([['all',t('Tất cả','All')],['receivable',t('Phải thu','To collect')],['payable',t('Phải trả','To pay')]],kind,k=>draw(k,true),t('Loại công nợ','Direction'),'due')
    const title=group('sl-title',node('h2',t('Quá hạn và đến hạn trong 7 ngày','Overdue and due in 7 days')),node('small',t('tới hết ','through ')+slDate(due.through)))
    const card=uiCard(title,{flush:true,right:seg},list.length?uiTable([t('Loại','Type'),t('Bên','Party'),t('Hạn','Due'),t('Còn lại','Remaining'),t('Bước tiếp (riêng)','Next step (private)')],list.map(r=>{
      const n=days(r.due_date)
      return {id:'due-'+r.ref,label:t('Mở hóa đơn ','Open invoice ')+r.title,open:()=>bParam({tab:'invoice',invoice:r.ref,side:null}),cells:[
        r.direction==='receivable'?uiChip(t('Phải thu','Receivable'),'green'):uiChip(t('Phải trả','Payable'),'blue'),uiTwo(r.context,r.title),
        n<0?node('strong',t('Quá hạn '+-n+' ngày',-n+(n<-1?' days':' day')+' overdue'),'red'):n===0?node('strong',t('Hôm nay','Today')):slDate(r.due_date),
        node('strong',cash(r.remaining)),node('small',r.next_step)]}
    }),'minmax(108px,.9fr) minmax(0,1.5fr) minmax(0,1fr) minmax(0,1.1fr) minmax(0,1.2fr)',t('Hóa đơn cần xử lý','Invoices to settle')):node('p',t('Không có hóa đơn quá hạn hoặc đến hạn trong 7 ngày tới.','No invoices are overdue or due in the next 7 days.'),'sl-pad'),
      node('p',t('Còn lại = số hóa đơn − đã trả + hoàn tiền, tính đến hôm nay. Kiểm tra sao kê trước khi nhắc khách.','Remaining = invoice − payments + refunds up to today. Check the statement before following up.'),'sl-pad fin-foot'))
    body.replaceChildren(card)
    if(focus)byId('due-'+kind)?.focus()
  }
  const wanted=params().get('side');draw(['receivable','payable'].includes(wanted)?wanted:'all')
  const ask=uiCard(opsHome('buy-ok buy-no',t('Đề nghị mua chờ duyệt','Requests to approve')),{right:node('small',owner?t('Bạn là chủ công ty','You are the owner'):t('Hạn mức của bạn ','Your limit ')+cash(info.approval_threshold))})
  if(requested.length&&!f.canChange)ask.append(uiNote('','',t('Tháng này đã khóa sổ nên chưa duyệt được. Chủ công ty có thể mở lại trong Báo cáo tháng.','This month is closed, so requests cannot be decided. The owner can reopen it in the monthly report.')))
  for(const r of requested){
    const {chip,buttons}=f.decide(r)
    ask.append(group('fin-request',group('fin-line',uiTwo(r.description,[r.name,r.vendor,r.center,slDate(r.date)].join(' · ')),node('strong',cash(r.amount))),group('fin-line',chip,buttons.length&&group('ui-actions',...buttons))))
  }
  if(!requested.length)ask.append(node('p',t('Không có đề nghị nào chờ duyệt.','No requests are waiting.')))
  const budget=uiCard(t('Ngân sách theo nơi chi','Budget by center'),{right:link(t('Xem kế hoạch','View plan'),'#finance?tab=budget')},
    ...spent.map(({center,report})=>group('fin-line',node('strong',center.name),finUsed(report.expenses,report.budget||undefined))),
    f.centers.length>spent.length&&node('small',t('Hiện '+spent.length+' trên '+f.centers.length+' nơi chi.','Showing '+spent.length+' of '+f.centers.length+' centers.')),
    !f.centers.length&&node('p',t('Chưa có trung tâm chi phí.','No cost centers yet.')),
    node('small',t('Đã cam kết chưa trả: ','Committed, not yet paid: ')+cash(info.committed)+t(' (không trừ thêm hóa đơn nhà cung cấp).',' (supplier bills are already included).')))
  root.append(group('fin-due',body,group('sl-block',ask,budget)))
}
`
