export const financeView = String.raw`
async function financePage(root,top){
  await financeRecords(root,top)
  if(root.isConnected)opsFocus()
}
async function financeRecords(root,top){
  const tabs=[['due',t('Cần xử lý','Action needed')],['cash',t('Thu chi','Cash')],['invoice',t('Công nợ','Invoices')],['purchase',t('Mua hàng','Purchases')],
    ['budget',t('Ngân sách','Budgets')],['vendor',t('Đối tác','Partners')],['month',t('Báo cáo tháng','Monthly report')]]
  const tab=tabs.find(([k])=>k===params().get('tab'))?.[0]||'due',owner=me.role==='owner',write=!me.scopes||me.scopes.includes('org:admin')
  const today=bDay(),wanted=params().get('period')
  // The action list always looks at today, whatever month was open before.
  const period=tab!=='due'&&/^\d{4}-(0[1-9]|1[0-2])$/.test(wanted)?wanted:today.slice(0,7)
  const shown=Number(period.slice(5))+'/'+period.slice(0,4)
  const date=today.startsWith(period)?today:period+'-01'
  const load=(kind,when)=>readAll('finance_list',{kind,period:when})
  const strip=uiTabs(tabs,tab,key=>bParam({tab:key==='due'?null:key,invoice:null,center:null}),labels.finance),tools=group('sl-tools')
  if(!['due','vendor','month'].includes(tab)){
    tools.append(opsMonth(period,'finance-period',t('Kỳ báo cáo','Report month')))
  }
  root.prepend(group('sl-nav',strip,tools));slShowTab(strip)
  uiHead(top,tab==='month'?{title:t('Tháng ','')+(vi?shown:opsMonthYear(period)),actions:[opsMonth(period,'finance-period',t('Kỳ báo cáo','Report month'))],text:t('Tiền thực thu chi, hóa đơn, công nợ cuối tháng và đối chiếu sao kê. Giờ Việt Nam.','Actual cash, invoices, month-end balances and statement check. Vietnam time.')}
    :{text:t('Sổ nội bộ bằng VND. Không chuyển tiền, không gửi đơn mua, không xuất hóa đơn điện tử.','Internal records in VND. No money is moved, no orders are sent, no official invoices are issued.')})
  if(tab==='month')dirTrail(labels.finance,'#finance',tabs.find(([k])=>k===tab)[1])
  else top.append(uiChip(t('Chỉ chủ công ty và quản trị viên','Owner and admins only'),'','lock'))
  const [info,centers,rows,vendors,invoices,orders,due]=await Promise.all([
    call('finance_report',{period}),load('cost_center'),
    ['due','month'].includes(tab)?[]:load(tab,['cash','budget'].includes(tab)?period:undefined),
    ['purchase','invoice'].includes(tab)?load('vendor'):[],tab==='purchase'?load('invoice'):[],
    tab==='invoice'&&enabled('sales')?readAll('sales_summary',{kind:'order'}):[],
    call('finance_due',{limit:tab==='due'?100:1})
  ])
  if(!root.isConnected)return
  if(due.count){strip.querySelector('#tab-due').append(node('small',due.count));slShowTab(strip)}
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
    received:t('Đã nhận đủ','Received'),partial:t('Một phần','Partial'),cancelled:t('Đã hủy','Cancelled'),paid:t('Đã trả','Paid'),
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
  const canChange=write&&!locked
  const over=item=>item.amount>info.approval_threshold
  // Approve or decline a request. An administrator over the limit sees why the button is off. The service checks again.
  function decide(item){
    const no=opsId('buy-no:'+item.ref,button(t('Từ chối','Decline'),()=>advance(item,'cancel',t('Từ chối đề nghị','Decline request'))))
    const yes=opsId('buy-ok:'+item.ref,opsIcon('check',button(t('Duyệt','Approve'),()=>advance(item,'approve',t('Duyệt','Approve')),'primary')))
    const chip=over(item)?uiChip(t('Vượt hạn mức ','Over the limit of ')+cash(info.approval_threshold)+t(' · cần chủ công ty',' · owner needed'),'amber','alert')
      :uiChip(t('Trong hạn mức quản trị viên','Within the admin limit'),'green','check')
    if(over(item)&&!owner){yes.disabled=true;chip.id='limit-'+item.ref;yes.setAttribute('aria-describedby',chip.id)}
    return {chip,buttons:canChange?[no,yes]:[]}
  }
  const spend=async()=>{
    // One authorized report per center keeps refunds and splits consistent with the monthly report.
    const shown=centers.slice(0,12)
    return Promise.all(shown.map(async c=>({center:c,report:await call('finance_report',{period,center_ref:c.ref})})))
  }
  const actions={cash:[t('Ghi thu chi','Record cash'),()=>entry()],due:[t('Ghi thu chi','Record cash'),()=>entry()],month:[t('Ghi thu chi','Record cash'),()=>entry()],invoice:[invoiceName,()=>invoice()],
    purchase:vendors.length?[t('Đề nghị mua','Request purchase'),request]:[newPartner,()=>editVendor()],
    budget:[newCenter,createCenter],vendor:[newPartner,()=>editVendor()]}
  const [label,start]=!centers.length&&tab!=='vendor'?[newCenter,createCenter]:actions[tab]
  if(write&&(!locked||['vendor','budget'].includes(tab)))barAction(button('+ '+label,start,'primary'))
  const f={root,top,info,centers,due,today,period,owner,write,canChange,codes,meta,decide,over,spend,plan}
  if(tab==='due')return financeDuePage(f)
  if(tab==='month')return financeMonthPage(f)
  if(locked)root.append(uiNote('','',t('Kỳ này đã khóa sổ nên chỉ xem được. Muốn sửa, ghi bút toán trong một kỳ còn mở.','This month is closed and read only. Record corrections in an open month.'),link(t('Báo cáo tháng','Monthly report'),'#finance?tab=month&period='+period)))
  const table=(columns,list,widths)=>uiTable(columns,list,widths,tabs.find(([k])=>k===tab)[1])
  const act=(ref,list)=>{
    const [first,...rest]=list
    return group('sl-row-actions',first&&opsAct('fin-act',ref,first[0],button(...first)),rest.length&&opsMenu('fin-act',ref,t('Thao tác khác','More actions'),rest))
  }
  const none=uiEmpty('finance',!centers.length&&tab!=='vendor'?t('Thêm trung tâm chi phí để bắt đầu','Add a cost center to get started'):t('Chưa có bản ghi','No records yet'),
    !centers.length&&tab!=='vendor'?t('Mỗi khoản thu chi, hóa đơn và đề nghị mua đều thuộc một trung tâm.','Every entry, invoice and request belongs to a center.'):'',write&&(!locked||['vendor','budget'].includes(tab))&&button(label,start,'primary'))
  const sorted=rows.sort((a,b)=>(b.date||'').localeCompare(a.date||''))
  const byDate=t('Ngày','Date'),money=t('Số tiền','Amount'),state=t('Trạng thái','Status')
  if(tab==='cash'){
    root.append(uiMetrics(uiMetric(t('Thực thu','Net receipts'),slShort(info.inflow),t('Dự thu ','Plan ')+cash(info.planned_inflow)),
      uiMetric(t('Thực chi','Net expenses'),slShort(info.expenses),t('Ngân sách ','Budget ')+cash(info.budget)),
      uiMetric(t('Dòng tiền ròng','Net cash flow'),slShort(info.net),t('Còn lại sau cam kết ','After commitments ')+cash(info.uncommitted),{tone:info.net<0?'amber':'green'})))
    if(!rows.length)return root.append(none)
    root.append(uiCard(opsHome('fin-act',t('Các khoản đã ghi','Recorded entries')),{flush:true,right:node('small',rows.length)},table([t('Số giao dịch','Reference'),byDate,t('Trung tâm','Center'),t('Ghi chú','Note'),money,''],sorted.map(r=>({cells:[
      uiTwo(r.name,meta(codes[r.direction],r.invoice||r.original_name)),slDate(r.date),r.allocations.map(x=>x.center+(r.allocations.length>1?' '+cash(x.amount):'')).join(', '),r.note||'',
      node('strong',cash(r.amount),r.direction==='inflow'?'fin-in':''),
      r.invoice_ref||r.original_ref?'':r.version!==1?uiChip(t('Đã ghi đảo','Reversed')):write&&act(r.ref,[[t('Ghi đảo','Reverse entry'),()=>reverse(r)]])]})),'minmax(0,1.3fr) minmax(0,.6fr) minmax(0,1.1fr) minmax(0,1.4fr) minmax(0,1fr) minmax(0,.9fr)')))
  }
  if(tab==='invoice'){
    const focus=params().get('invoice'),list=focus?sorted.filter(r=>r.ref===focus):sorted
    if(focus)root.append(uiNote('blue','',t('Tab Cần xử lý chỉ tính giao dịch đến hết hôm nay. Số dư và trạng thái ở đây gồm cả giao dịch đã ghi cho ngày sau.','Action needed counts movements up to today. The balance and status here include entries recorded for later dates.'),link(t('Xem tất cả hóa đơn','View all invoices'),'#finance?tab=invoice')))
    else root.append(uiMetrics(uiMetric(t('Phải thu cuối kỳ ','Receivable at end of ')+shown,slShort(info.receivable),cash(info.receivable)),uiMetric(t('Phải trả cuối kỳ ','Payable at end of ')+shown,slShort(info.payable),cash(info.payable))))
    if(!list.length)return root.append(focus?uiEmpty('finance',t('Không tìm thấy hóa đơn này','This invoice was not found'),t('Hóa đơn có thể đã bị ẩn theo quyền xem hiện tại.','It may be hidden by your current access.')):none)
    root.append(uiCard(opsHome('fin-act',t('Hóa đơn','Invoices')),{flush:true,right:node('small',t('Tất cả các kỳ, trạng thái hiện tại','All months, current status'))},table([t('Số hóa đơn','Invoice'),t('Loại','Type'),t('Hạn','Due'),t('Còn lại','Remaining'),state,''],list.map(r=>{
      const controls=[]
      if(canChange&&r.status!=='void'){
        if(r.outstanding)controls.push([r.direction==='receivable'?t('Ghi thu','Record receipt'):t('Ghi chi','Record expense'),()=>entry(r)])
        if(r.paid)controls.push([refund,()=>entry(r,true)])
        else controls.push([t('Hủy hóa đơn','Void invoice'),()=>openForm(meta(t('Hủy hóa đơn','Void invoice'),r.name),[field('date',t('Ngày hủy','Void date'),'date',date),reason()],
          (v,w)=>w('invoices_void',{invoice_ref:r.ref,expected_version:r.version,...v}),t('Xác nhận hủy','Confirm void')),'red'])
      }
      const late=r.outstanding&&r.due_date<today
      return {tone:late?'attention':'',cells:[uiTwo(r.name,meta(r.party,r.center)),r.direction==='receivable'?uiChip(t('Phải thu','Receivable'),'green'):uiChip(t('Phải trả','Payable'),'blue'),
        r.void_date?t('Hủy ngày ','Voided ')+slDate(r.void_date):node('span',(late?t('Quá hạn ','Overdue '):'')+slDate(r.due_date),late?'red':''),
        uiTwo(cash(r.outstanding),t('trên ','of ')+cash(r.amount)),uiChip(codes[r.status],{paid:'green',partial:'blue',void:''}[r.status]??'amber'),act(r.ref,controls)]}
    }),'minmax(0,1.5fr) minmax(0,.9fr) minmax(0,.9fr) minmax(0,1.1fr) minmax(0,.9fr) minmax(0,1.3fr)')))
  }
  if(tab==='purchase'){
    root.append(uiMetrics(uiMetric(t('Chờ duyệt','Awaiting approval'),rows.filter(r=>r.status==='requested').length,t('hạn mức quản trị viên ','admin limit ')+cash(info.approval_threshold)),
      uiMetric(t('Cam kết chưa chi cuối kỳ ','Unpaid commitments at end of ')+shown,slShort(info.committed),cash(info.committed))))
    if(!rows.length)return root.append(none)
    root.append(uiCard(opsHome('fin-act buy-ok buy-no',t('Đề nghị mua','Purchase requests')),{flush:true,right:node('small',t('Tất cả các kỳ, trạng thái hiện tại','All months, current status'))},table([t('Đề nghị','Request'),t('Nhà cung cấp','Supplier'),byDate,t('Đã nhận','Received'),state,''],sorted.map(r=>{
      const step={approved:['order',t('Ghi nhận đặt hàng','Record order')],ordered:['receive',t('Nhận hàng','Receive')],partial:['receive',t('Nhận thêm','Receive more')]}[r.status],controls=[]
      if(step&&canChange){
        controls.push([step[1],()=>advance(r,...step)])
        if(!r.received)controls.push([t('Hủy đề nghị','Cancel request'),()=>advance(r,'cancel',t('Hủy đề nghị','Cancel request')),'red'])
      }
      const remaining=r.received-invoices.filter(i=>i.purchase_ref===r.ref&&i.status!=='void').reduce((n,i)=>n+i.amount,0)
      if(remaining>0&&canChange)controls.push([invoiceName,()=>invoice(r,remaining)])
      const ask=r.status==='requested'&&decide(r)
      return {cells:[uiTwo(r.name,r.description),uiTwo(node('span',r.vendor),r.center),slDate(r.date),uiTwo(cash(r.received),t('trên ','of ')+cash(r.amount)),
        ask?group('sl-stack',uiChip(codes.requested,'amber'),over(r)&&ask.chip):uiChip(codes[r.status],{received:'green',cancelled:''}[r.status]??'blue'),ask?group('sl-row-actions',...ask.buttons):act(r.ref,controls)]}
    }),'minmax(0,1.3fr) minmax(0,1fr) minmax(0,.6fr) minmax(0,1fr) minmax(0,1.2fr) minmax(0,1.5fr)')))
  }
  if(tab==='budget'){
    root.append(uiCard(t('Hạn mức duyệt của quản trị viên','Admin approval limit'),{right:owner&&opsId('fin-limit',button(t('Đổi hạn mức','Change limit'),()=>openForm(t('Hạn mức duyệt','Approval limit'),[
        numeric('threshold',t('Tối đa mỗi khoản (₫)','Maximum per request (₫)'),info.approval_threshold)],
        (v,w)=>w('finance_policy_set',{threshold:Number(v.threshold),expected_version:info.policy_version}))))},
      node('strong',cash(info.approval_threshold),'sl-big'),node('p',t('Đề nghị cao hơn mức này cần chủ công ty duyệt.','Requests above this need the owner.'))))
    if(!centers.length)return root.append(none)
    const actual=await spend().catch(()=>[])
    if(!root.isConnected)return
    root.append(uiCard(t('Kế hoạch ','Plan for ')+shown,{flush:true},table([t('Trung tâm','Center'),t('Dự thu','Planned inflow'),t('Ngân sách chi','Expense budget'),t('Đã chi','Spent'),''],centers.map(c=>{
      const row=rows.find(r=>r.center_ref===c.ref),used=actual.find(x=>x.center.ref===c.ref)?.report.expenses
      return {cells:[uiTwo(c.name,row?row.assumptions:t('Chưa lập kế hoạch','No plan yet')),row?cash(row.planned_inflow):'',row?node('strong',cash(row.budget)):'',
        used==null?'':finUsed(used,row?.budget),canChange&&opsId('fin-act:'+c.ref,button(row?t('Điều chỉnh','Revise'):t('Lập ngân sách','Set budget'),()=>plan(c,row)))]}
    }),'minmax(0,1.6fr) minmax(0,1fr) minmax(0,1fr) minmax(0,1.4fr) minmax(0,1fr)')))
  }
  if(tab==='vendor'){
    if(!rows.length)return root.append(none)
    root.append(uiCard(t('Đối tác và nhà cung cấp','Partners and suppliers'),{flush:true,right:node('small',rows.length)},table([t('Tên','Name'),t('Liên hệ','Contact'),t('Điều khoản','Terms'),''],rows.map(r=>({cells:[
      uiTwo(r.name,r.kind==='vendor'?partnerLabel:t('Đối tác','Partner')),r.contact||'',r.terms||'',write&&act(r.ref,[[t('Chỉnh sửa','Edit'),()=>editVendor(r)]])]})),'minmax(0,1.4fr) minmax(0,1.2fr) minmax(0,1.4fr) minmax(0,.7fr)')))
  }
}
function finUsed(used,budget){
  const share=budget?used/budget*100:used>0?101:0,tone=share>100?'red':share>=80?'amber':''
  return group('fin-used',node('span',slShort(used)+(budget==null?t(' · chưa có ngân sách',' · no budget'):' / '+slShort(budget)),tone),budget>0&&uiBar(share,tone,t('Đã chi so với ngân sách','Spent against budget')))
}
`
