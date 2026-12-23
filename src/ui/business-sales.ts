export const salesView = String.raw`
async function salesPage(root,top){
  await salesRecords(root,top)
  if(root.isConnected)opsFocus()
}
async function salesRecords(root,top){
  const tabs=[['deals',t('Cơ hội','Deals')],['quotes',t('Báo giá','Quotes')],['contracts',t('Hợp đồng','Contracts')],
    ['orders',t('Đơn hàng','Orders')],['catalog',t('Bảng giá','Price list')],['docs',t('Tài liệu','Documents')],['service',t('Hỗ trợ','Service')]]
  if(enabled('insights'))tabs.push(['forecast',t('Dự báo','Forecast')])
  const p=params(),tab=tabs.find(([k])=>k===p.get('tab'))?.[0]||'deals'
  const archivable=['catalog','docs'].includes(tab),archived=archivable&&p.has('archived')
  const view=p.get('view')==='list'?'list':'board',month=bDay().slice(0,7)
  const clients=customers.filter(c=>admin||c.owner_ref===me.member_ref)
  const selected=tab!=='catalog'&&clients.find(c=>c.ref===p.get('customer'))
  const go=key=>bParam({archived:'',view:'',tab:key})
  // Navigation is ready before the records, so focus can return to it at once.
  const strip=uiTabs(tabs,tab,go,labels.sales),tools=group('sl-tools')
  if(tab!=='catalog'&&clients.length){
    const filter=select([['',t('Mọi khách hàng','All customers')],...choices(clients)],selected?.ref)
    filter.id='sales-customer';filter.setAttribute('aria-label',labels.customers);filter.onchange=()=>bParam('customer',filter.value);tools.append(filter)
  }
  if(tab==='deals')tools.append(uiSeg([['board',t('Bảng','Board')],['list',t('Danh sách','List')]],view,k=>bParam('view',k==='list'?'list':''),t('Cách xem','View'),'sales-view'))
  if(archivable)tools.append(uiSeg([['active',t('Đang dùng','Active')],['archived',t('Đã lưu trữ','Archived')]],archived?'archived':'active',k=>bParam('archived',k==='archived'?'1':''),t('Trạng thái','Status'),'sales-state'))
  root.prepend(group('sl-nav',strip,tools));slShowTab(strip)
  uiHead(top,{title:tab==='forecast'?t('Dự báo tháng ','Outlook for ')+Number(month.slice(5))+(vi?'':'/'+month.slice(0,4)):undefined,
    text:tab==='forecast'?t('Dựa trên cùng dữ liệu bạn được xem trong Bán hàng. Chỉ đọc, không ghi hay gửi gì.','Uses the same records you can see in Sales. Read only. Nothing is written or sent.')
      :t('Ghi lại quyết định và chữ ký đã có. Không tự gửi báo giá, không xuất hóa đơn, không chuyển tiền.','Record decisions and signatures you already have. No quotes are sent, no invoices issued, no money moved.')})
  if(tab!=='catalog'&&!enabled('customers'))return root.append(uiEmpty('customers',t('Bật Khách hàng để tiếp tục','Enable Customers to continue'),'',admin&&link(t('Cài đặt','Settings'),'#settings')))
  if(tab!=='catalog'&&!clients.length)return root.append(uiEmpty('customers',t('Thêm khách hàng để bắt đầu','Add a customer to begin'),
    admin?t('Mỗi cơ hội, báo giá và đơn hàng đều gắn với một khách hàng.','Every deal, quote and order belongs to a customer.'):t('Bạn thấy khách hàng mà mình phụ trách.','You see the customers you manage.'),button(t('Thêm khách hàng','Add customer'),newCustomer,'primary')))
  const [totals,forecast]=await Promise.all([call('sales_summary',{limit:100,customer_ref:selected?.ref}),
    tab==='deals'&&enabled('insights')?call('sales_forecast',{customer_ref:selected?.ref}).catch(()=>null):null])
  // Every page is loaded before anything is counted. The price list and vouchers are not tied to a customer.
  const all=selected||totals.next_cursor?await readAll('sales_summary'):totals.items
  const records=archived?await readAll('sales_summary',{archived:true}):all
  if(!root.isConnected)return
  const waiting=all.filter(r=>r.kind==='ticket'&&r.status!=='resolved'&&(!selected||r.customer_ref===selected.ref)).length
  if(waiting){strip.querySelector('#tab-service').append(node('small',waiting));slShowTab(strip)}
  const scope=records.filter(r=>!selected||r.customer_ref===selected.ref)
  const of=kind=>scope.filter(r=>r.kind===kind)
  const child=(r,kind)=>all.find(c=>c.parent_ref===r.ref&&c.kind===kind&&!['declined','cancelled'].includes(c.status))
  const closed=r=>['won','lost'].includes(r.status)
  const late=r=>!closed(r)&&(!r.expected_close_on||r.expected_close_on<bDay())
  const write=canEdit&&(!me.scopes||me.scopes.includes('work:write'))
  const stage={open:t('Mở','Open'),qualified:t('Đủ điều kiện','Qualified'),proposal:t('Đề xuất','Proposal'),won:t('Đã thắng','Won'),lost:t('Thua','Lost')}
  const status={...statuses,open:t('Đang mở','Open'),pending:t('Đang chờ','Pending'),accepted:t('Khách đã đồng ý','Accepted'),
    declined:t('Khách từ chối','Declined'),draft:t('Bản nháp','Draft'),signed:t('Đã ký','Signed'),fulfilled:t('Đã giao','Fulfilled'),
    refunded:t('Đã hoàn tiền','Refunded'),active:t('Đang dùng','Active'),redeemed:t('Đã dùng','Redeemed'),
    resolved:t('Đã giải quyết','Resolved'),recorded:t('Đã ghi nhận','Recorded')}
  const label=r=>r.kind==='deal'?stage[r.status]:r.kind==='quote'&&r.status==='pending'?t('Chờ khách trả lời','Awaiting reply')
    :r.kind==='order'&&r.status==='pending'?t('Đang thực hiện','In progress'):status[r.status]
  const tone={won:'green',accepted:'green',signed:'green',fulfilled:'green',resolved:'green',lost:'red',pending:'blue',proposal:'blue',qualified:'blue',draft:'amber',in_progress:'blue'}
  const chip=r=>archived?uiChip(t('Đã lưu trữ','Archived')):uiChip(label(r),r.kind==='ticket'&&r.status==='open'?'amber':tone[r.status]||'')
  const cat={product:t('Sản phẩm','Products'),tier:t('Hạng thành viên','Loyalty tiers'),voucher:t('Phiếu giảm giá','Vouchers')}
  const profile=r=>[r.customer,r.owner,r.amount_vnd!=null&&cash(r.amount_vnd),r.rating&&r.rating+'/5',
    r.expected_close_on&&t('Dự kiến chốt ','Expected close ')+slDate(r.expected_close_on,true),
    r.renewal_on&&t('Gia hạn ','Renewal ')+slDate(r.renewal_on,true),
    r.expires_on&&t('Hết hạn ','Expires ')+slDate(r.expires_on,true)].filter(Boolean).join(' · ')
  const fieldName=(value='')=>field('name',t('Tên','Name'),'text',value.slice(0,200))
  const client=()=>field('customer_ref',labels.customers,choices(clients),selected?.ref)
  const date=(key,label)=>field(key,label,'date','',false)
  const memo=(key,label,value='',required=false)=>bText(key,label,value,required)
  const current=r=>({[r.kind+'_ref']:r.ref,expected_version:r.version})
  function form(title,op,controls,base={},next=tab,action=saveText,options){
    openForm(title,controls,async(values,write)=>{
      for(const key of ['amount_vnd','price_vnd','discount_vnd','threshold_vnd','quantity','rating'])
        if(key in values)values[key]=Number(values[key])
      const saved=await write(op,{...base,...values})
      if(next!==tab){setFilter('archived','');setFilter('tab',next)}
      return saved
    },action,options)
  }
  const confirm=(r,label,op,args,info,cls='')=>[label,()=>form(label+' · '+r.name,op,[node('p',profile(r)),info&&uiNote('blue','',info)],{...current(r),...args},tab,label),cls]
  const product=()=>form(t('Thêm sản phẩm','Add product'),'products_create',[fieldName(),numeric('price_vnd',t('Đơn giá (đ)','Unit price (VND)'))],{},'catalog')
  const deal=()=>form(t('Tạo cơ hội','New deal'),'deals_create',[client(),fieldName(),numeric('amount_vnd',t('Giá trị dự kiến (đ)','Estimated value (VND)')),date('expected_close_on',t('Ngày dự kiến chốt','Expected close'))],{},'deals')
  // From an order or a deal the customer is already known.
  const ticket=r=>r?.customer_ref?form(t('Hỗ trợ ','Support for ')+r.name,'tickets_create',
      [node('p',r.customer),fieldName(),memo('body',t('Mô tả','Description'))],{customer_ref:r.customer_ref,order_ref:r.kind==='order'?r.ref:undefined},'service')
    :form(t('Mở yêu cầu','New ticket'),'tickets_create',[client(),fieldName(),memo('body',t('Mô tả','Description'))])
  const documentForm=()=>form(t('Tạo tài liệu','New document'),'documents_create',[client(),fieldName(),memo('body',t('Nội dung','Content'),'',true)])
  const products=all.filter(r=>r.kind==='product')
  const vouchers=all.filter(r=>r.kind==='voucher'&&r.status==='active'&&(!r.expires_on||r.expires_on>=bDay()))
  function quote(r){
    const options=rows=>rows.map(item=>[item.ref,item.name+' · '+cash(item.amount_vnd)])
    const lines=group('b-detail'),total=node('strong'),discount=numeric('discount_vnd',t('Chiết khấu (đ)','Discount (VND)'),0,false)
    total.setAttribute('aria-live','polite')
    const voucher=field('voucher_ref',t('Phiếu giảm giá','Voucher'),[['',t('Không dùng','None')],...options(vouchers)],'',false)
    const add=button(t('Thêm dòng','Add item'),addLine)
    const chosen=()=>Array.from(lines.children,item=>({product_ref:item.querySelector('select').value,quantity:Number(item.querySelector('input').value)}))
    function preview(){
      const subtotal=chosen().reduce((sum,line)=>sum+line.quantity*products.find(m=>m.ref===line.product_ref).amount_vnd,0)
      const amount=subtotal-Number(discount.lastChild.value)-(vouchers.find(v=>v.ref===voucher.lastChild.value)?.amount_vnd||0)
      total.textContent=Number.isSafeInteger(amount)&&amount>=0?t('Tổng cộng ','Total ')+cash(amount):t('Kiểm tra số lượng và mức giảm.','Check the quantities and discounts.')
      add.disabled=lines.children.length>=Math.min(20,products.length)
    }
    function addLine(){
      const n=lines.children.length, suffix=n?'_'+n:''
      const item=products.find(product=>!chosen().some(line=>line.product_ref===product.ref))
      const qty=numeric('quantity'+suffix,t('Số lượng','Quantity'),1);qty.lastChild.min=1
      const line=group('b-detail',field('product_ref'+suffix,t('Sản phẩm','Product'),options(products),item?.ref),qty)
      if(n)line.append(button(t('Bỏ dòng','Remove item'),()=>{line.remove();preview()}))
      lines.append(line);preview()
    }
    for(const part of [lines,discount,voucher])part.oninput=preview
    addLine()
    openForm(t('Lập báo giá','New quote'),[node('p',profile(r)),fieldName(r.name),lines,products.length>1&&add,discount,vouchers.length&&voucher,total],
      async(v,write)=>{
        const items=chosen()
        if(new Set(items.map(i=>i.product_ref)).size!==items.length)throw Error(t('Gộp số lượng của cùng một sản phẩm.','Combine quantities for the same product.'))
        const result=await write('quotes_create',{name:v.name,deal_ref:r.ref,lines:items,discount_vnd:Number(v.discount_vnd||0),voucher_ref:v.voucher_ref})
        return result
      },saveText,{side:true,hint:t('Lưu nội bộ, không gửi cho khách.','Saved internally. Nothing is sent to the customer.')})
  }
  const closeDate=r=>form(r.name,'deals_set_close_date',[
    field('expected_close_on',t('Ngày dự kiến chốt','Expected close'),'date',r.expected_close_on||bDay())],current(r),tab,t('Lưu ngày','Save date'))
  // The same rules as the service. A pending quote must be decided before the deal closes.
  const steps={open:['qualified','proposal','won','lost'],qualified:['proposal','won','lost'],proposal:['won','lost'],won:[],lost:[]}
  const canMove=(r,to)=>write&&steps[r.status].includes(to)&&(!['won','lost'].includes(to)||child(r,'quote')?.status!=='pending')
  function move(r,to){
    const next=steps[r.status].filter(k=>canMove(r,k))
    const pick=field('stage',t('Giai đoạn mới','New stage'),next.map(k=>[k,stage[k]]),to||next[0]),hint=node('p',null,'muted')
    const sync=()=>{hint.textContent=pick.lastChild.value==='won'?t('Chốt trực tiếp sẽ không còn lập được báo giá và hợp đồng cho cơ hội này.','Closing directly means this deal can no longer have a quote or a contract.')
      :pick.lastChild.value==='lost'?t('Cơ hội đã đóng không mở lại được.','A closed deal cannot be reopened.'):''}
    pick.lastChild.onchange=sync;sync()
    form(t('Chuyển giai đoạn · ','Move stage · ')+r.name,'deals_move',[node('p',profile(r)),pick,
      field('reason',to==='lost'?t('Lý do thua','Why was it lost'):t('Lý do ngắn','Short reason')),hint],current(r),tab,t('Chuyển','Move'))
  }
  const answer=(r,to)=>form(r.name,'quotes_decide',[node('p',profile(r)),to==='accepted'
    ?uiNote('blue','',t('Lưu một lần: báo giá được chấp nhận, cơ hội chốt Đã thắng và phiếu giảm giá (nếu có) được dùng. Không gửi gì cho khách.','One save accepts the quote, wins the deal and redeems its voucher, if any. Nothing is sent to the customer.'))
    :uiNote('blue','',t('Cơ hội vẫn mở. Bạn có thể lập báo giá mới.','The deal stays open. You can prepare a new quote.'))],
    {...current(r),status:to},tab,to==='accepted'?t('Khách đã đồng ý','Customer accepted'):t('Khách từ chối','Customer declined'))
  // Actions the current status allows, as [label, run, tone]. The first one is the usual next step.
  function actions(r){
    const list=[]
    if(!write)return list
    if(archived||r.kind==='document'||cat[r.kind]){
      const label=archived?t('Khôi phục','Restore'):t('Lưu trữ','Archive')
      if(!archived&&r.kind==='document')list.push([t('Sửa','Edit'),async()=>{
        try{
          const d=await call('sales_get',{kind:r.kind,ref:r.ref})
          if(root.isConnected)form(t('Sửa tài liệu','Edit document'),'documents_update',[memo('body',r.name,d.body,true)],current(d))
        }catch(err){notice(err.message,'error')}
      }])
      if(!archived&&admin&&r.kind==='product')list.push([t('Sửa giá','Edit price'),()=>form(r.name,'products_update',[numeric('price_vnd',t('Đơn giá (đ)','Unit price (VND)'),r.amount_vnd),
        node('p',t('Báo giá đã lập giữ nguyên giá cũ.','Existing quotes keep their price.'))],current(r))])
      if(admin||r.kind==='document')list.push([label,()=>form(label+' · '+r.name,archived?'sales_restore':'sales_archive',
        [node('p',profile(r))],{kind:r.kind,ref:r.ref,expected_version:r.version},tab,label)])
    }
    if(r.kind==='deal'&&!closed(r)){
      if(!child(r,'quote')){
        if(products.length)list.push([t('Lập báo giá','New quote'),()=>quote(r)])
        else if(admin)list.push([t('Thêm sản phẩm','Add product'),product])
      }
      if(steps[r.status].some(k=>canMove(r,k)))list.push([t('Chuyển giai đoạn…','Move stage…'),()=>move(r)])
      // A missing or past date is the first thing to fix.
      list[late(r)?'unshift':'push']([r.expected_close_on?t('Đổi ngày chốt','Change close date'):t('Đặt ngày chốt','Set close date'),()=>closeDate(r)])
    }
    if(r.kind==='quote'&&r.status==='pending')list.push([t('Khách đã đồng ý','Customer accepted'),()=>answer(r,'accepted'),'primary'],[t('Khách từ chối','Customer declined'),()=>answer(r,'declined')])
    if(r.kind==='quote'&&r.status==='accepted'&&!child(r,'contract'))list.push([t('Soạn hợp đồng','Draft contract'),()=>form(t('Soạn hợp đồng','Draft contract'),'contracts_create',
      [node('p',profile(r)),fieldName(r.name),memo('terms',t('Điều khoản','Terms'),'',true),date('renewal_on',t('Ngày gia hạn','Renewal date'))],{quote_ref:r.ref},'contracts',saveText,{side:true})])
    if(r.kind==='contract'&&r.status==='draft')list.push(confirm(r,t('Ghi nhận đã ký','Record signature'),'contracts_sign',{},t('Chỉ xác nhận khi các bên đã ký.','Confirm only after all parties have signed.')))
    if(r.kind==='contract'&&r.status==='signed'&&!child(r,'order'))list.push([t('Tạo đơn hàng','New order'),()=>form(r.name,'orders_create',
      [node('p',profile(r)),field('name',t('Số đơn hàng','Order number'))],{contract_ref:r.ref},'orders')])
    if(r.kind==='order'&&r.status==='pending')list.push(confirm(r,t('Đã giao','Mark fulfilled'),'orders_update',{status:'fulfilled'}),confirm(r,t('Hủy đơn','Cancel order'),'orders_update',{status:'cancelled'},'','red'))
    if(r.kind==='order')list.push([t('Mở yêu cầu hỗ trợ','New ticket'),()=>ticket(r)])
    if(r.kind==='order'&&r.status==='fulfilled')list.push(confirm(r,t('Ghi nhận hoàn tiền','Record refund'),'orders_update',{status:'refunded'},t('Chỉ ghi nhận khoản hoàn toàn bộ đã thực hiện.','Only record a full refund already made.')))
    if(r.kind==='ticket'){
      const next=r.status==='resolved'?['open']:r.status==='open'?['in_progress','resolved']:['resolved']
      if(r.status==='resolved'&&!child(r,'survey'))list.push([t('Ghi đánh giá','Record feedback'),()=>form(r.name,'surveys_record',
        [field('rating',t('Hài lòng từ 1 đến 5','Satisfaction from 1 to 5'),[['',t('Chọn điểm','Choose a score')],...[1,2,3,4,5].map(i=>[String(i),i+'/5'])]),memo('comment',t('Ý kiến','Feedback'))],{ticket_ref:r.ref})])
      list.push([r.status==='resolved'?t('Mở lại','Reopen'):t('Cập nhật','Update'),()=>form(r.name,'tickets_update',
        [field('status',t('Trạng thái','Status'),next.map(k=>[k,status[k]])),memo('note',t('Ghi chú','Note'))],current(r))])
    }
    return list
  }
  const s={root,all,archived,write,label,chip,late,actions,ticket}
  const open=r=>slOpen(s,r,document.activeElement)
  const controls=r=>{
    const [first,...rest]=actions(r)
    return group('sl-row-actions',first&&opsAct('sale-act',r.ref,first[0],button(first[0],first[1])),rest.length&&opsMenu('sale-act',r.ref,t('Thao tác khác: ','More actions: ')+r.name,rest))
  }
  const closeText=r=>closed(r)?label(r)+' '+slDate(r.updated_at):!r.expected_close_on?t('Chưa có ngày dự kiến','No expected date')
    :(r.expected_close_on<bDay()?t('Quá ngày dự kiến ','Past expected date '):t('Dự kiến ','Expected '))+slDate(r.expected_close_on)
  const closing=r=>node('span',closeText(r),late(r)?'sl-late':'')
  function table(rows,columns){
    const spec={
      name:[t('Tên','Name'),'minmax(0,2fr)',r=>uiTwo(r.name,r.customer||'')],
      from:[t('Từ','From'),'minmax(0,1.2fr)',r=>all.find(x=>x.ref===r.parent_ref)?.name],
      amount:[t('Giá trị','Amount'),'minmax(0,1.1fr)',r=>r.amount_vnd!=null&&node('strong',cash(r.amount_vnd))],
      close:[t('Dự kiến chốt','Expected close'),'minmax(0,1.2fr)',closing],
      renewal:[t('Gia hạn','Renewal'),'minmax(0,.9fr)',r=>slDate(r.renewal_on,true)],
      expires:[t('Hết hạn','Expires'),'minmax(0,.9fr)',r=>slDate(r.expires_on,true)],
      created:[t('Ngày tạo','Created'),'minmax(0,.8fr)',r=>slDate(r.created_at)],
      updated:[t('Cập nhật','Updated'),'minmax(0,.8fr)',r=>slDate(r.updated_at)],
      owner:[t('Phụ trách','Owner'),'minmax(0,1.1fr)',r=>uiPerson(r.owner)],
      rating:[t('Hài lòng','Rating'),'minmax(0,.7fr)',r=>node('strong',r.rating+'/5')],
      status:[t('Trạng thái','Status'),'minmax(0,1.1fr)',chip],
      act:['','minmax(0,1.5fr)',controls]
    }
    const use=columns.split(' ').filter(k=>k!=='act'||write)
    return uiTable(use.map(k=>spec[k][0]),rows.map(r=>({cells:use.map(k=>spec[k][2](r)||''),open:()=>open(r),id:(r.kind==='deal'?'deal-':'sale-')+r.ref,label:r.name,tone:r.kind==='deal'&&late(r)?'attention':''})),use.map(k=>spec[k][1]).join(' '))
  }
  const card=(title,rows,columns,right)=>uiCard(opsHome('sale-act',title),{flush:true,right:right||node('small',rows.length)},table(rows,columns))
  if(!archived&&write){
    if(tab==='catalog'){
      if(admin){
        barAction(button(t('+ Thêm sản phẩm','+ Add product'),product,'primary'))
        uiHead(top,{text:t('Giá mới chỉ áp dụng cho báo giá sau. Báo giá đã lập giữ nguyên.','New prices apply to later quotes only. Existing quotes keep theirs.'),actions:[
          opsId('new-voucher',button(t('Tạo phiếu giảm giá','New voucher'),()=>form(t('Phiếu giảm giá','Voucher'),'vouchers_create',
            [field('name',t('Mã phiếu','Code')),numeric('amount_vnd',t('Giá trị (đ)','Value (VND)')),date('expires_on',t('Hết hạn','Expires'))]))),
          opsId('new-tier',button(t('Thêm hạng','New tier'),()=>form(t('Hạng thành viên','Loyalty tier'),'loyalty_tiers_create',
            [fieldName(),numeric('threshold_vnd',t('Chi tiêu tối thiểu (đ)','Minimum spend (VND)'))])))]})
      }
    }else barAction(button(...({service:[t('+ Mở yêu cầu','+ New ticket'),()=>ticket()],docs:[t('+ Tạo tài liệu','+ New document'),documentForm]}[tab]||[t('+ Tạo cơ hội','+ New deal'),deal]),'primary'))
  }
  if(tab==='forecast'){
    const f=await call('sales_forecast',{customer_ref:selected?.ref})
    if(root.isConnected)root.append(slForecast(f,card(t('Cơ hội cần sửa ngày','Deals with dates to fix'),of('deal').filter(late),'name amount close owner act')))
    return
  }
  if(tab==='catalog'){
    for(const [key,title] of Object.entries(cat)){
      const rows=of(key)
      if(rows.length)root.append(card(title,rows,key==='voucher'?'name amount expires status act':key==='product'?'name amount updated act':'name amount act'))
    }
    if(!scope.some(r=>cat[r.kind]))root.append(archived?uiEmpty('files',t('Chưa lưu trữ mục nào','Nothing archived')):uiEmpty('sales',t('Bảng giá còn trống','The price list is empty'),t('Thêm sản phẩm trước khi lập báo giá.','Add a product before preparing quotes.')))
    return
  }
  const deals=of('deal'),live=deals.filter(r=>!closed(r))
  if(tab==='deals'){
    const due=live.filter(r=>r.expected_close_on?.startsWith(month)&&!late(r)),undated=live.filter(r=>!r.expected_close_on).length,overdue=live.filter(r=>r.expected_close_on&&late(r)).length
    const stale=scope.filter(r=>r.kind==='ticket'&&r.status==='open'&&Date.now()-new Date(r.updated_at)>2*864e5).length
    root.append(uiMetrics(
      uiMetric(t('Đang theo đuổi','Open pipeline'),slShort(totals.pipeline_vnd),t(totals.counts.open_deals+' cơ hội mở · ước tính',totals.counts.open_deals+' open deals · estimate')),
      uiMetric(t('Dự kiến chốt tháng này','Due to close this month'),due.length,[overdue&&t(overdue+' quá ngày dự kiến',overdue+' past date'),undated&&t(undated+' chưa có ngày',undated+' without a date')].filter(Boolean).join(' · ')||t('Mọi cơ hội đã có ngày','Every deal has a date'),{tone:overdue||undated?'amber':''}),
      forecast?uiMetric(t('Đã giao tháng ','Delivered in month ')+Number(month.slice(5)),slShort(forecast.revenue.actual_to_date_vnd),t('đơn đã giao trừ hoàn tiền','fulfilled orders less refunds'),{tone:'green'})
        :uiMetric(t('Doanh thu đã giao','Fulfilled revenue'),slShort(totals.revenue_vnd),t('tất cả đơn đang ở trạng thái đã giao','all orders currently fulfilled'),{tone:'green'}),
      uiMetric(t('Hỗ trợ đang mở','Open tickets'),totals.counts.open_tickets,stale?t(stale+' chưa ai nhận quá 2 ngày',stale+' not started for over 2 days'):totals.average_rating!=null?t('Hài lòng ','Satisfaction ')+totals.average_rating.toFixed(1)+'/5':'',{tone:stale?'amber':''})))
    if(!deals.length)root.append(uiEmpty('sales',t('Chưa có cơ hội nào','No deals yet'),t('Tạo cơ hội đầu tiên để theo dõi từ lúc khách quan tâm đến khi giao đơn.','Create the first deal to follow it from interest to delivery.'),write&&button(t('Tạo cơ hội','New deal'),deal,'primary')))
    else if(view==='list')root.append(card(t('Tất cả cơ hội','All deals'),deals,'name amount close owner status act'))
    else root.append(dealBoard())
    const ref=p.get('deal'),linked=ref&&!dialog.open&&(deals.find(r=>r.ref===ref)||all.find(r=>r.ref===ref&&r.kind==='deal'))
    if(linked)open(linked)
    else if(ref&&!dialog.open){setFilter('deal','');notice(t('Không tìm thấy cơ hội này hoặc bạn chưa có quyền xem.','This deal was not found or you cannot see it.'),'error')}
    return
  }
  function dealBoard(){
    const recent=r=>Date.now()-new Date(r.updated_at)<30*864e5
    const columns=Object.keys(stage).map(key=>{
      const rows=deals.filter(r=>r.status===key),shown=closed({status:key})?rows.filter(recent):rows
      const title=closed({status:key})?stage[key]+t(' · 30 ngày',' · 30 days'):stage[key]
      const more=rows.length-shown.length
      return {key,title,items:shown,head:[node('i',null,'sl-dot '+key),group('sl-lane-title',node('strong',title),
          node('small',key==='lost'?t('Lý do được ghi lại','With the reason recorded'):cash(shown.reduce((n,r)=>n+r.amount_vnd,0)))),node('span',shown.length,'sl-count')],
        empty:{open:t('Cơ hội mới sẽ nằm ở đây','New deals start here'),qualified:t('Khi khách đã xác nhận nhu cầu và ngân sách','When needs and budget are confirmed'),
          proposal:t('Khi bạn đã đưa đề xuất','When you have made a proposal'),won:t('Chưa thắng cơ hội nào','No recent wins'),lost:t('Chưa có','None')}[key],
        foot:more>0&&button(t('Xem '+more+' cũ hơn','See '+more+' older'),()=>bParam('view','list'),'quiet')||undefined}
    })
    const lostIds=[]
    const board=uiBoard(columns,{id:r=>r.ref,name:r=>r.name,canMove,move,label:t('Cơ hội theo giai đoạn','Deals by stage'),card:r=>{
      const title=button(r.name,()=>open(r),'sl-open');title.id='deal-'+r.ref
      let el
      if(r.status==='lost'){
        const why=node('small',slDate(r.updated_at));lostIds.push([r,why])
        el=group('sl-tile compact',title,node('small',r.customer),why)
      }else{
        const q=child(r,'quote'),c=q&&child(q,'contract'),o=c&&child(c,'order'),menu=actions(r)
        const state=o?chip(o):c?uiChip(t('Hợp đồng: ','Contract: ')+label(c).toLocaleLowerCase(),tone[c.status]):q?.status==='pending'?uiChip(t('Báo giá chờ khách','Quote awaiting reply'),'blue')
          :q?uiChip(t('Chờ soạn hợp đồng','Contract needed'),'amber'):null
        const when=group('sl-when '+(late(r)?'sl-late':''),icon('calendar'),node('span',closeText(r)))
        el=group('sl-tile',group('sl-client',uiAvatar(r.customer,22),node('small',r.customer),menu.length&&opsMenu('sale-act',r.ref,t('Thao tác: ','Actions: ')+r.name,menu)),
          title,group('sl-amount',node('strong',cash(r.amount_vnd)),r.owner&&group('sl-owner',uiAvatar(r.owner,22),node('span',t('Phụ trách: ','Owner: ')+r.owner,'sr-only'))),when,state)
        el.querySelector('.sl-owner')?.setAttribute('title',r.owner)
      }
      el.onclick=e=>{if(!e.target.closest('button,summary,details')){title.focus({preventScroll:true});open(r)}}
      return el
    }})
    board.classList.add('sl-board')
    // The list does not carry reasons, so read them for the few lost deals on screen.
    for(const [r,why] of lostIds)call('sales_get',{kind:'deal',ref:r.ref}).then(d=>{
      const reason=d.history.find(h=>h.status==='lost')?.note
      why.textContent=[reason||t('Chưa ghi lý do','No reason recorded'),slDate(r.updated_at)].join(' · ')
    }).catch(()=>{})
    return group('sl-block',board,node('p',t('Kéo thẻ hoặc dùng “Chuyển giai đoạn” trên thẻ. Mỗi lần chuyển cần một lý do ngắn. Tổng “Đang theo đuổi” chỉ cộng các giai đoạn còn mở.','Drag a card or use “Move stage” on it. Every move needs a short reason. The open pipeline adds open stages only.')))
  }
  const [,title]=tabs.find(([k])=>k===tab)
  const rows=of({quotes:'quote',contracts:'contract',orders:'order',docs:'document',service:'ticket'}[tab])
  const prior={quotes:'deals',contracts:'quotes',orders:'contracts'}[tab]
  const starter={quotes:t('Lập báo giá từ một cơ hội đang mở.','Start a quote from an open deal.'),contracts:t('Soạn hợp đồng từ báo giá khách đã đồng ý.','Draft a contract from an accepted quote.'),
    orders:t('Tạo đơn từ hợp đồng đã ký.','Open an order from a signed contract.'),docs:t('Lưu biên bản, ghi chú và nội dung riêng của khách.','Keep private notes and records for a customer.'),
    service:t('Mở yêu cầu khi khách cần hỗ trợ.','Open a ticket when a customer needs help.')}[tab]
  const columns={quotes:'name from amount created status act',contracts:'name from amount renewal status act',orders:'name from amount owner status act',
    docs:'name owner updated act',service:'name owner created status act'}[tab]
  if(rows.length)root.append(card(title,rows,columns))
  else root.append(uiEmpty(tab==='service'?'crm':'files',archived?t('Chưa lưu trữ mục nào','Nothing archived'):t('Chưa có mục nào','Nothing here yet'),archived?'':starter,prior&&button(t('Mở ','Open ')+tabs.find(([k])=>k===prior)[1],()=>go(prior))))
  if(tab==='service'&&of('survey').length)root.append(card(t('Phản hồi khách hàng','Customer feedback'),of('survey'),'name rating created',
    totals.average_rating!=null&&node('small',t('Trung bình ','Average ')+totals.average_rating.toFixed(1)+'/5')))
}
`
