export const financeView = String.raw`
async function financePage(root,top){
  const tabs=[['cash',t('Thu chi','Cash')],['invoice',t('Công nợ','Invoices')],['purchase',t('Mua hàng','Purchases')],
    ['budget',t('Ngân sách','Budgets')],['vendor',t('Đối tác','Partners')]]
  const tab=tabs.find(([k])=>k===params().get('tab'))?.[0]||'cash',owner=me.role==='owner'
  const today=bDay(),month=params().get('period')
  const period=/^\d{4}-(0[1-9]|1[0-2])$/.test(month)?month:today.slice(0,7)
  const date=today.startsWith(period)?today:period+'-01'
  const load=(kind,when)=>readAll('finance_list',{kind,period:when})
  const [info,centers,rows,vendors,invoices,orders]=await Promise.all([
    call('finance_report',{period}),load('cost_center'),load(tab,['cash','budget'].includes(tab)?period:undefined),
    ['purchase','invoice'].includes(tab)?load('vendor'):[],tab==='purchase'?load('invoice'):[],
    tab==='invoice'&&enabled('sales')?readAll('sales_summary',{kind:'order'}):[]
  ])
  const locked=info.closed||info.locked_by_later
  const dateField=()=>field('date',t('Ngày ghi nhận','Record date'),'date',date)
  const centerLabel=t('Trung tâm chi phí','Cost center'),center=()=>field('center_ref',centerLabel,choices(centers))
  const amount=(value='')=>{const f=numeric('amount',t('Số tiền (₫)','Amount (₫)'),value);f.lastChild.min=1;return f}
  const maybe=(name,label,data)=>data.length&&field(name,label,[['',t('Không chọn','None')],...choices(data)],'',false)
  const hint=text=>node('p',text),meta=(...values)=>values.filter(Boolean).join(' · ')
  const reason=()=>field('reason',t('Lý do','Reason'))
  const invoiceName=t('Ghi hóa đơn','Record invoice'),newCenter=t('Thêm trung tâm','Add cost center')
  const newPartner=t('Thêm đối tác','Add partner'),partnerLabel=t('Nhà cung cấp','Supplier')
  const inText=t('Thu','Inflow'),outText=t('Chi','Expense'),refund=t('Hoàn tiền','Refund')
  const funds=t('Chỉ ghi sổ nội bộ. Không chuyển tiền hoặc gửi chứng từ.','Internal records only. No money or documents are sent.')
  const codes={requested:t('Chờ duyệt','Requested'),approved:t('Đã duyệt','Approved'),ordered:t('Đã đặt','Ordered'),
    received:t('Đã nhận','Received'),partial:t('Một phần','Partial'),cancelled:t('Đã hủy','Cancelled'),paid:t('Đã trả','Paid'),
    open:t('Chưa trả','Unpaid'),void:t('Đã hủy','Void'),inflow:inText,expense:outText,refund}
  function createCenter(){
    openForm(newCenter,[field('name',centerLabel),maybe('project_ref',labels.projects,projects)],(v,w)=>w('cost_centers_create',v))
  }
  function editVendor(item){
    openForm(item?.name||newPartner,[
      !item&&field('name',t('Tên đối tác','Partner name')),
      !item&&field('kind',t('Loại','Type'),[['vendor',partnerLabel],['partner',t('Đối tác','Partner')]]),
      !item&&maybe('customer_ref',t('Công ty liên kết','Linked company'),customers),
      field('contact',t('Liên hệ','Contact'),'text',item?.contact||'',false),
      field('terms',t('Điều khoản','Terms'),'text',item?.terms||'',false)
    ],(v,w)=>item?w('vendors_update',{vendor_ref:item.ref,expected_version:item.version,contact:v.contact||null,terms:v.terms||null}):w('vendors_create',v))
  }
  function plan(item,current){
    openForm(meta(item.name,period),[
      numeric('budget',t('Ngân sách chi (₫)','Expense budget (₫)'),current?.budget??''),
      numeric('planned_inflow',t('Dự thu (₫)','Planned inflow (₫)'),current?.planned_inflow??0),
      field('assumptions',t('Cơ sở dự toán','Planning assumptions'),'text',current?.assumptions||'',false)
    ],(v,w)=>w('budgets_set',{...v,center_ref:item.ref,period,budget:Number(v.budget),
      planned_inflow:Number(v.planned_inflow),expected_version:current?.version||0}))
  }
  function entry(bill,reverse=false){
    const action=reverse?'refund':bill?.direction==='receivable'?'inflow':'expense'
    const split=!bill&&centers.length>1&&maybe('second',t('Phân bổ thêm cho','Also allocate to'),centers)
    const share=split&&numeric('share',t('Phần phân bổ thêm (₫)','Second allocation (₫)'))
    if(split){const sync=()=>{share.hidden=share.lastChild.disabled=!split.lastChild.value};split.lastChild.onchange=sync;sync()}
    openForm(bill?meta(codes[action],bill.name):t('Ghi thu chi','Record cash'),[hint(funds),
      !bill&&field('direction',t('Loại giao dịch','Cash flow'),[['inflow',inText],['expense',outText]]),
      field('reference',t('Số giao dịch duy nhất','Unique transaction reference')),dateField(),
      amount(bill?(reverse?bill.paid:bill.outstanding):''),!bill&&center(),split,share,field('note',t('Ghi chú','Note'),'text','',false)],
      (v,w)=>{
        const {second,share,...data}=v
        data.amount=Number(v.amount)
        if(bill)Object.assign(data,{invoice_ref:bill.ref,expected_version:bill.version,direction:action})
        if(second){
          if(second===data.center_ref||Number(share)<=0||Number(share)>=data.amount)
            throw Error(t('Chọn hai trung tâm khác nhau và chia đúng số tiền.','Use two different centers and split the total between them.'))
          data.allocations=[{center_ref:data.center_ref,amount:data.amount-Number(share)},{center_ref:second,amount:Number(share)}]
          delete data.center_ref
        }
        return w('cash_record',data)
      })
  }
  function invoice(purchase,value){
    const active=orders.filter(o=>['pending','fulfilled'].includes(o.status))
    const source=maybe('order_ref',t('Đơn bán hàng','Sales order'),active)
    const party=field('party',t('Bên giao dịch','Counterparty'),'text',purchase?.vendor||'')
    const type=field('direction',t('Loại công nợ','Direction'),[['receivable',t('Phải thu','Receivable')],['payable',t('Phải trả','Payable')]])
    const supplier=maybe('vendor_ref',partnerLabel,vendors),total=amount(value)
    if(source)source.lastChild.onchange=()=>{
      const order=active.find(o=>o.ref===source.lastChild.value)
      if(order){party.lastChild.value=order.customer;type.lastChild.value='receivable';total.lastChild.value=order.amount_vnd}
    }
    const sync=()=>{for(const [el,kind] of [[supplier,'payable'],[source,'receivable']])
      if(el)el.hidden=el.lastChild.disabled=type.lastChild.value!==kind}
    if(supplier)supplier.lastChild.onchange=()=>{const vendor=vendors.find(v=>v.ref===supplier.lastChild.value);if(vendor)party.lastChild.value=vendor.name}
    type.lastChild.onchange=sync;sync()
    openForm(invoiceName,[hint(funds),field('number',t('Số hóa đơn','Invoice number')),
      !purchase&&type,!purchase&&source,!purchase&&supplier,party,!purchase&&center(),total,dateField(),
      field('due_date',t('Hạn thanh toán','Due date'),'date',date)],(v,w)=>w('invoices_create',{...v,amount:Number(v.amount),
        ...(purchase?{direction:'payable',center_ref:purchase.center_ref,purchase_ref:purchase.ref}:{})}))
  }
  function request(){
    openForm(t('Đề nghị mua hàng','Request purchase'),[field('number',t('Số đề nghị','Request number')),
      field('description',t('Hàng hóa, dịch vụ','Goods or services')),field('vendor_ref',partnerLabel,choices(vendors)),
      center(),dateField(),amount()],(v,w)=>w('purchases_create',{...v,amount:Number(v.amount)}))
  }
  function advance(item,action,label){
    const receiving=action==='receive'
    openForm(meta(label,item.name),[hint(meta(item.vendor,item.description,cash(item.amount))),hint(funds),dateField(),
      receiving&&field('reference',t('Số phiếu nhận','Receipt reference')),receiving&&amount(item.amount-item.received)],
      (v,w)=>w('purchases_update',{...v,purchase_ref:item.ref,expected_version:item.version,action,
        amount:receiving?Number(v.amount):undefined}),label)
  }
  function reverse(item){
    const title=t('Ghi đảo','Reverse entry')
    openForm(meta(title,item.name),[hint(meta(funds,cash(item.amount))),
      field('reference',t('Số giao dịch điều chỉnh','Correction reference')),field('date',t('Ngày ghi đảo','Reversal date'),'date',today),
      bText('note',t('Lý do','Reason'))],(v,w)=>w('cash_record',{...v,direction:'refund',cash_ref:item.ref,
        expected_version:item.version,amount:item.amount}),title)
  }
  function reconcile(){
    const value=numeric('statement_net',t('Chênh lệch thu trừ chi trên sao kê (₫)','Net change on the statement (₫)'))
    value.lastChild.removeAttribute('min')
    const close=t('Chốt kỳ','Close month'),reopen=t('Mở lại kỳ','Reopen month')
    const data={period,expected_version:info.version,closed:!info.closed}
    if(info.closed)return openForm(meta(reopen,period),[reason()],(v,w)=>w('finance_period_set',{...data,...v}),reopen)
    openForm(meta(t('Đối soát','Reconcile'),period),[hint(t('Nhập số âm nếu chi nhiều hơn thu.','Enter a negative amount if outflows exceed receipts.')),value],
      async v=>{
        const statement_net=Number(v.statement_net),result=await call('finance_report',{period,statement_net})
        if(!result.reconciled)throw Error(t('Sổ trừ sao kê chênh ','Ledger minus statement differs by ')+cash(result.difference))
        openForm(t('Số tiền đã khớp','Cash totals match'),[hint(meta(period,cash(result.net))),
          owner&&hint(t('Chốt kỳ này sẽ khóa các giao dịch từ trước đến hết tháng.','Closing locks this month and all earlier activity.'))],
          owner?(_,w)=>w('finance_period_set',{...data,statement_net}):null,close)
        return false
      },t('Đối chiếu','Compare'))
  }
  const picker=node('input');picker.type='month';picker.value=period;picker.setAttribute('aria-label',t('Kỳ báo cáo','Report month'))
  picker.onchange=()=>bParam('period',picker.value)
  const actions={cash:[t('Ghi thu chi','Record cash'),()=>entry()],invoice:[invoiceName,()=>invoice()],
    purchase:vendors.length?[t('Đề nghị mua','Request purchase'),request]:[newPartner,()=>editVendor()],
    budget:[newCenter,createCenter],vendor:[newPartner,()=>editVendor()]}
  const [label,start]=!centers.length&&tab!=='vendor'?[newCenter,createCenter]:actions[tab]
  if(!locked||['vendor','budget'].includes(tab))top.append(button('＋ '+label,start,'primary'))
  root.append(group('tools',picker,bPill(locked?t('Đã chốt','Closed'):t('Đang mở','Open'),locked?'green':''),
    info.locked_by_later?hint(t('Mở lại tháng chốt gần nhất để chỉnh sửa.','Reopen the latest closed month to make changes.')):(!info.closed||owner)&&button(info.closed?t('Mở lại kỳ','Reopen month'):t('Đối soát','Reconcile'),reconcile)),
    bStats([[t('Thực thu','Net receipts'),cash(info.inflow),t('Dự thu ','Plan ')+cash(info.planned_inflow)],
      [t('Thực chi','Net expenses'),cash(info.expenses),t('Ngân sách ','Budget ')+cash(info.budget)],
      [t('Dòng tiền ròng','Net cash flow'),cash(info.net),t('Còn lại sau cam kết ','After commitments ')+cash(info.uncommitted)]]),
    bTabs(tabs,tab,key=>bParam({tab:key,invoice:null})))
  const focus=tab==='invoice'&&params().get('invoice')
  if(focus)root.append(group('b-detail',hint(t('Hôm nay chỉ tính giao dịch đến hết hôm nay. Số dư và trạng thái ở đây bao gồm cả giao dịch đã ghi cho ngày sau.','Today counts movements effective through today. This balance and status include entries recorded for future dates.')),link(t('Xem tất cả hóa đơn','View all invoices'),'#finance?tab=invoice')))
  const results=[]
  if(tab==='budget'){
    if(owner)results.push(bRow(t('Hạn mức quản trị viên','Admin approval limit'),cash(info.approval_threshold),
      button(t('Đổi hạn mức','Change limit'),()=>openForm(t('Hạn mức duyệt','Approval limit'),[
        numeric('threshold',t('Tối đa mỗi khoản (₫)','Maximum per request (₫)'),info.approval_threshold)],
        (v,w)=>w('finance_policy_set',{threshold:Number(v.threshold),expected_version:info.policy_version})))))
    for(const c of centers){
      const planRow=rows.find(r=>r.center_ref===c.ref)
      results.push(bRow(c.name,planRow?meta(t('Dự thu ','Planned in ')+cash(planRow.planned_inflow),t('Dự chi ','Budget ')+cash(planRow.budget),planRow.assumptions):t('Chưa lập kế hoạch','No plan yet'),
        !locked&&button(planRow?t('Điều chỉnh','Revise'):t('Lập ngân sách','Set budget'),()=>plan(c,planRow))))
    }
  }
  if(tab==='invoice')root.append(bStats([[t('Phải thu cuối kỳ','Receivable at month end'),cash(info.receivable)],[t('Phải trả cuối kỳ','Payable at month end'),cash(info.payable)]]))
  if(tab==='purchase')root.append(hint(t('Cam kết chưa chi cuối kỳ ','Unpaid commitments at month end ')+cash(info.committed)))
  for(const r of rows.sort((a,b)=>(b.date||'').localeCompare(a.date||''))){
    if(tab==='cash')results.push(bRow(r.name,meta(r.date,r.invoice,r.original_name,r.allocations.map(x=>x.center+' '+cash(x.amount)).join(', '),r.note),
      bPill(meta(codes[r.direction],cash(r.amount)),r.direction==='inflow'?'green':''),
      !r.invoice_ref&&!r.original_ref&&(r.version===1?button(t('Ghi đảo','Reverse entry'),()=>reverse(r)):bPill(t('Đã ghi đảo','Reversed')))))
    if(tab==='vendor')results.push(bRow(r.name,meta(r.kind==='vendor'?partnerLabel:t('Đối tác','Partner'),r.contact,r.terms),button(t('Chỉnh sửa','Edit'),()=>editVendor(r))))
    if(tab==='invoice'){
      if(focus&&r.ref!==focus)continue
      const controls=[]
      if(!locked&&r.status!=='void'){
        if(r.outstanding)controls.push(button(r.direction==='receivable'?t('Ghi thu','Record receipt'):t('Ghi chi','Record expense'),()=>entry(r)))
        if(r.paid)controls.push(button(refund,()=>entry(r,true)))
        else controls.push(button(t('Hủy','Void'),()=>openForm(meta(t('Hủy hóa đơn','Void invoice'),r.name),[field('date',t('Ngày hủy','Void date'),'date',date),reason()],
          (v,w)=>w('invoices_void',{invoice_ref:r.ref,expected_version:r.version,...v}),t('Xác nhận hủy','Confirm void'))))
      }
      results.push(bRow(meta(r.name,r.party),meta(r.center,r.void_date?t('Hủy ngày ','Voided ')+r.void_date:r.due_date,r.direction==='receivable'?t('Phải thu','Receivable'):t('Phải trả','Payable'),cash(r.outstanding)+' / '+cash(r.amount)),
        bPill(codes[r.status],r.status==='paid'?'green':''),...controls))
    }
    if(tab==='purchase'){
      const controls=[],next={requested:['approve',t('Duyệt','Approve')],approved:['order',t('Ghi nhận đặt hàng','Record order')],
        ordered:['receive',t('Nhận hàng','Receive')],partial:['receive',t('Nhận thêm','Receive more')]}[r.status]
      if(next&&!locked){
        controls.push(!owner&&next[0]==='approve'&&r.amount>info.approval_threshold?bPill(t('Cần chủ công ty duyệt','Owner approval required'),'amber'):button(next[1],()=>advance(r,...next)))
        if(!r.received)controls.push(button(t('Hủy','Cancel'),()=>advance(r,'cancel',t('Hủy đề nghị','Cancel request'))))
      }
      const remaining=r.received-invoices.filter(i=>i.purchase_ref===r.ref&&i.status!=='void').reduce((n,i)=>n+i.amount,0)
      if(remaining>0&&!locked)controls.push(button(invoiceName,()=>invoice(r,remaining)))
      results.push(bRow(meta(r.name,r.description),meta(r.vendor,r.center,t('Đã nhận ','Received ')+cash(r.received)+' / '+cash(r.amount)),bPill(codes[r.status]),...controls))
    }
  }
  const heading=meta(tabs.find(([k])=>k===tab)[1],['invoice','purchase'].includes(tab)?t('Tất cả các kỳ, trạng thái hiện tại','All months, current status'):null)
  root.append(bSection(heading,...(results.length?results:[bEmpty(!centers.length&&tab!=='vendor'?t('Thêm trung tâm chi phí để bắt đầu.','Add a cost center to get started.'):t('Chưa có bản ghi.','No records yet.'))])))
}
`
