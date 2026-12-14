export const salesView = String.raw`
async function salesPage(root,top){
  const tabs=[['deals',t('Cơ hội','Deals')],['quotes',t('Báo giá','Quotes')],['contracts',t('Hợp đồng','Contracts')],
    ['orders',t('Đơn hàng','Orders')],['catalog',t('Bảng giá','Price list')],['docs',t('Tài liệu','Documents')],['service',t('Hỗ trợ','Service')]]
  if(enabled('insights'))tabs.push(['forecast',t('Dự báo','Forecast')])
  const p=params(),tab=tabs.find(([k])=>k===p.get('tab'))?.[0]||'deals'
  const archivable=['catalog','docs'].includes(tab), archived=archivable&&p.has('archived')
  const clients=customers.filter(c=>admin||c.owner_ref===me.member_ref)
  const selected=tab!=='catalog'&&clients.find(c=>c.ref===p.get('customer'))
  const totals=await call('sales_summary',{limit:100})
  const all=[...totals.items]
  let cursor=totals.next_cursor
  while(cursor){
    const batch=await call('sales_summary',{limit:100,cursor});all.push(...batch.items);cursor=batch.next_cursor
  }
  const data=selected?await call('sales_summary',{customer_ref:selected.ref,limit:1}):totals
  const records=archived?await readAll('sales_summary',{archived:true}):all
  const scope=records.filter(r=>!selected||r.customer_ref===selected.ref)
  const of=kind=>scope.filter(r=>r.kind===kind)
  const has=(r,kind)=>all.some(c=>c.parent_ref===r.ref&&c.kind===kind&&!['declined','cancelled'].includes(c.status))
  const go=key=>bParam({archived:'',tab:key})
  const status={...statuses,open:t('Đang mở','Open'),qualified:t('Có tiềm năng','Qualified'),proposal:t('Đề xuất','Proposal'),
    won:t('Thành công','Won'),lost:t('Không chốt','Lost'),pending:t('Đang chờ','Pending'),accepted:t('Đã chấp nhận','Accepted'),
    declined:t('Đã từ chối','Declined'),draft:t('Bản nháp','Draft'),signed:t('Đã ký','Signed'),fulfilled:t('Đã giao','Fulfilled'),
    refunded:t('Đã hoàn tiền','Refunded'),active:t('Đang dùng','Active'),redeemed:t('Đã dùng','Redeemed'),
    resolved:t('Đã giải quyết','Resolved'),recorded:t('Đã ghi nhận','Recorded')}
  const showDate=d=>d&&new Date(d.slice(0,10)+'T00:00:00Z').toLocaleDateString(vi?'vi-VN':'en-GB',{timeZone:'UTC'})
  const cat={product:t('Sản phẩm','Products'),tier:t('Hạng thành viên','Loyalty tiers'),voucher:t('Phiếu giảm giá','Vouchers')}
  const profile=r=>[r.customer,r.owner,r.amount_vnd!=null&&cash(r.amount_vnd),r.rating&&r.rating+'/5',
    r.expected_close_on&&t('Dự kiến chốt ','Expected close ')+showDate(r.expected_close_on),
    r.renewal_on&&t('Gia hạn ','Renewal ')+showDate(r.renewal_on),
    r.expires_on&&t('Hết hạn ','Expires ')+showDate(r.expires_on)].filter(Boolean).join(' · ')
  const fieldName=(value='')=>field('name',t('Tên','Name'),'text',value.slice(0,200))
  const client=()=>field('customer_ref',labels.customers,choices(clients),selected?.ref)
  const date=(key,label)=>field(key,label,'date','',false)
  const memo=(key,label,value='',required=false)=>bText(key,label,value,required)
  const current=r=>({[r.kind+'_ref']:r.ref,expected_version:r.version})
  function form(title,op,controls,base={},next=tab,action=saveText){
    openForm(title,controls,async(values,write)=>{
      for(const key of ['amount_vnd','price_vnd','discount_vnd','threshold_vnd','quantity','rating'])
        if(key in values)values[key]=Number(values[key])
      const saved=await write(op,{...base,...values})
      if(next!==tab){setFilter('archived','');setFilter('tab',next)}
      return saved
    },action)
  }
  function confirm(r,label,op,args,info){
    return button(label,()=>form(label+' · '+r.name,op,[node('p',profile(r)),info&&node('p',info)],{...current(r),...args},tab,label))
  }
  function details(r,edit=false){
    return async()=>{
      try{
        const d=await call('sales_get',{kind:r.kind,ref:r.ref,archived})
        if(!root.isConnected)return
        if(edit)return form(t('Sửa tài liệu','Edit document'),'documents_update',[memo('body',r.name,d.body,true)],current(d))
        const parts=[node('p',profile(d)),node('strong',status[d.status])]
        if(d.order_name)parts.push(node('p',t('Đơn hàng ','Order ')+d.order_name))
        if(d.body||d.terms||d.comment)parts.push(node('p',d.body||d.terms||d.comment))
        if(d.lines){
          for(const line of d.lines)parts.push(node('p',line.name+' · '+line.quantity+' × '+cash(line.price_vnd)+' = '+cash(line.amount_vnd)))
          parts.push(node('p',t('Tổng giảm ','Total discount ')+cash(d.discount_vnd+d.voucher_vnd)),node('strong',t('Tổng cộng ','Total ')+cash(d.amount_vnd)))
        }
        parts.push(node('strong',t('Lịch sử','History')))
        for(const h of d.history)parts.push(node('p',[new Date(h.created_at).toLocaleString(vi?'vi-VN':'en-GB'),h.actor,status[h.status],h.note].filter(Boolean).join(' · ')))
        openForm(r.name,[group('b-detail',...parts)])
      }catch(err){notice(err.message)}
    }
  }
  const product=()=>form(t('Thêm sản phẩm','Add product'),'products_create',[fieldName(),numeric('price_vnd',t('Đơn giá (đ)','Unit price (VND)'))],{},'catalog')
  const deal=()=>form(t('Tạo cơ hội','New deal'),'deals_create',[client(),fieldName(),numeric('amount_vnd',t('Giá trị dự kiến (đ)','Estimated value (VND)')),date('expected_close_on',t('Ngày dự kiến chốt','Expected close'))],{},'deals')
  const ticket=()=>form(t('Mở yêu cầu','New ticket'),'tickets_create',[client(),fieldName(),memo('body',t('Mô tả','Description'))])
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
        setFilter('tab','quotes');return result
      })
  }
  function reschedule(r){
    return button(t('Ngày chốt','Close date'),()=>form(r.name,'deals_set_close_date',[
      field('expected_close_on',t('Ngày dự kiến chốt','Expected close'),'date',r.expected_close_on||bDay())],current(r)))
  }
  function actions(r){
    const list=[button(t('Chi tiết','Details'),details(r))]
    if(archived||r.kind==='document'||cat[r.kind]){
      const label=archived?t('Khôi phục','Restore'):t('Lưu trữ','Archive')
      if(admin||r.kind==='document')list.push(button(label,()=>form(label+' · '+r.name,archived?'sales_restore':'sales_archive',
        [node('p',profile(r))],{kind:r.kind,ref:r.ref,expected_version:r.version},tab,label)))
      if(!archived&&r.kind==='document')list.push(button(t('Sửa','Edit'),details(r,true)))
      if(!archived&&admin&&r.kind==='product')list.push(button(t('Sửa giá','Edit price'),()=>form(r.name,'products_update',[numeric('price_vnd',t('Đơn giá (đ)','Unit price (VND)'),r.amount_vnd)],current(r))))
    }
    if(r.kind==='deal'&&!['won','lost'].includes(r.status)){
      list.push(reschedule(r))
      if(has(r,'quote'))list.push(button(t('Xem báo giá','View quotes'),()=>go('quotes')))
      else{
        const next=['qualified','proposal','won','lost'].slice(r.status==='open'?0:r.status==='qualified'?1:2)
        list.push(button(t('Chuyển bước','Move stage'),()=>form(r.name,'deals_move',[field('stage',t('Giai đoạn','Stage'),next.map(k=>[k,status[k]])),memo('reason',t('Lý do','Reason'))],current(r))))
        if(products.length)list.push(button(t('Lập báo giá','New quote'),()=>quote(r)))
        else if(admin)list.push(button(t('Thêm sản phẩm','Add product'),product))
      }
    }
    if(r.kind==='quote'&&r.status==='pending')list.push(button(t('Ghi nhận phản hồi','Record decision'),()=>form(r.name,'quotes_decide',
      [node('p',profile(r)),field('status',t('Phản hồi','Decision'),[['accepted',status.accepted],['declined',status.declined]]),
      node('p',t('Chấp nhận sẽ chốt cơ hội và dùng phiếu giảm giá.','Acceptance wins the deal and redeems its voucher.'))],current(r))))
    if(r.kind==='quote'&&r.status==='accepted'&&!has(r,'contract'))list.push(button(t('Soạn hợp đồng','Draft contract'),()=>form(r.name,'contracts_create',
      [fieldName(r.name),memo('terms',t('Điều khoản','Terms'),'',true),date('renewal_on',t('Ngày gia hạn','Renewal date'))],{quote_ref:r.ref},'contracts')))
    if(r.kind==='contract'&&r.status==='draft')list.push(confirm(r,t('Ghi nhận đã ký','Record signature'),'contracts_sign',{},t('Chỉ xác nhận khi các bên đã ký.','Confirm only after all parties have signed.')))
    if(r.kind==='contract'&&r.status==='signed'&&!has(r,'order'))list.push(button(t('Tạo đơn hàng','New order'),()=>form(r.name,'orders_create',
      [node('p',profile(r)),field('name',t('Số đơn hàng','Order number'))],{contract_ref:r.ref},'orders')))
    if(r.kind==='order')list.push(button(t('Mở yêu cầu','New ticket'),()=>form(t('Hỗ trợ đơn ','Support for ')+r.name,'tickets_create',
      [node('p',r.customer),fieldName(),memo('body',t('Mô tả','Description'))],{customer_ref:r.customer_ref,order_ref:r.ref},'service')))
    if(r.kind==='order'&&r.status==='pending')list.push(confirm(r,t('Hủy đơn','Cancel order'),'orders_update',{status:'cancelled'}),confirm(r,t('Đã giao','Mark fulfilled'),'orders_update',{status:'fulfilled'}))
    if(r.kind==='order'&&r.status==='fulfilled')list.push(confirm(r,t('Ghi nhận hoàn tiền','Record refund'),'orders_update',{status:'refunded'},t('Chỉ ghi nhận khoản hoàn toàn bộ đã thực hiện.','Only record a full refund already made.')))
    if(r.kind==='ticket'){
      const next=r.status==='resolved'?['open']:r.status==='open'?['in_progress','resolved']:['resolved']
      list.push(button(r.status==='resolved'?t('Mở lại','Reopen'):t('Cập nhật','Update'),()=>form(r.name,'tickets_update',
        [field('status',t('Trạng thái','Status'),next.map(k=>[k,status[k]])),memo('note',t('Ghi chú','Note'))],current(r))))
      if(r.status==='resolved'&&!has(r,'survey'))list.push(button(t('Ghi đánh giá','Record feedback'),()=>form(r.name,'surveys_record',
        [field('rating',t('Hài lòng từ 1 đến 5','Satisfaction from 1 to 5'),[['',t('Chọn điểm','Choose a score')],...[1,2,3,4,5].map(i=>[String(i),i+'/5'])]),memo('comment',t('Ý kiến','Feedback'))],{ticket_ref:r.ref})))
    }
    return list
  }
  function row(r){
    const good=['won','accepted','signed','fulfilled','resolved'].includes(r.status)
    return bRow(r.name,profile(r),bPill(archived?t('Đã lưu trữ','Archived'):status[r.status],good?'green':r.status==='pending'?'amber':''),...actions(r))
  }
  root.append(bStats([[t('Doanh thu đã giao','Fulfilled revenue'),cash(data.revenue_vnd),data.loyalty_tier||''],
    [t('Cơ hội đang mở','Open deals'),data.counts.open_deals,cash(data.pipeline_vnd)],
    [t('Cần hỗ trợ','Open tickets'),data.counts.open_tickets,data.average_rating!=null?t('Hài lòng ','Satisfaction ')+data.average_rating.toFixed(1)+'/5':'']]),
    bTabs(tabs,tab,go))
  const create={deals:[t('Tạo cơ hội','New deal'),deal],service:[t('Mở yêu cầu','New ticket'),ticket],docs:[t('Tạo tài liệu','New document'),documentForm]}[tab]
  const tools=group('tools')
  if(tab!=='catalog'&&clients.length){
    const filter=select([['',t('Tất cả khách hàng','All customers')],...choices(clients)],selected?.ref)
    filter.setAttribute('aria-label',labels.customers);filter.onchange=()=>bParam('customer',filter.value);tools.append(filter)
  }
  if(tab==='catalog'&&admin&&!archived){
    top.append(button(t('Thêm sản phẩm','Add product'),product,'primary'))
    tools.append(button(t('Tạo phiếu giảm giá','New voucher'),()=>form(t('Phiếu giảm giá','Voucher'),'vouchers_create',
      [field('name',t('Mã phiếu','Code')),numeric('amount_vnd',t('Giá trị (đ)','Value (VND)')),date('expires_on',t('Hết hạn','Expires'))])),
      button(t('Thêm hạng','New tier'),()=>form(t('Hạng thành viên','Loyalty tier'),'loyalty_tiers_create',
      [fieldName(),numeric('threshold_vnd',t('Chi tiêu tối thiểu (đ)','Minimum spend (VND)'))])))
  }
  if(archivable)tools.append(button(archived?t('Đang dùng','Active'):t('Đã lưu trữ','Archived'),()=>bParam('archived',archived?'':'1')))
  if(tools.children.length)root.append(tools)
  if(tab!=='catalog'&&!enabled('customers'))return root.append(bEmpty(t('Bật Khách hàng để tiếp tục.','Enable Customers to continue.'),admin&&link(t('Cài đặt','Settings'),'#settings')))
  if(tab!=='catalog'&&!clients.length)return root.append(bEmpty(t('Thêm khách hàng để bắt đầu.','Add a customer to begin.'),button(t('Thêm khách hàng','Add customer'),newCustomer,'primary')))
  if(create&&!archived)top.append(button(...create,'primary'))
  if(tab==='forecast'){
    const f=await call('sales_forecast',{customer_ref:selected?.ref})
    const o=f.opportunities,r=f.revenue,c=f.comparison
    const amount=n=>n==null?t('Chưa đủ dữ liệu','Insufficient data'):cash(n)
    const range=(low,high)=>low==null?'':cash(low)+' – '+cash(high)
    const dated=t(o.dated+'/'+o.open+' có ngày chốt',o.dated+'/'+o.open+' dated')
    root.append(bSection(t('Ước tính tháng ','Outlook for ')+f.period,
      bRow(t('Cơ hội có thể chốt','Expected won value'),[dated,t(o.eligible+' trong tháng',o.eligible+' due this month'),range(o.low_vnd,o.high_vnd)].join(' · '),node('strong',amount(o.projected_won_vnd))),
      bRow(t('Doanh thu cả tháng','Full-month revenue'),[t('Đã ghi nhận ','To date ')+cash(r.actual_to_date_vnd),range(r.low_vnd,r.high_vnd)].filter(Boolean).join(' · '),node('strong',amount(r.projected_vnd))),
      ...f.assumptions.map(s=>node('p',s))))
    if(f.signals.length)root.append(bSection(t('Cần bổ sung','Data to check'),...f.signals.map(s=>node('p',s)),
      ...of('deal').filter(d=>!['lost','won'].includes(d.status)&&(!d.expected_close_on||d.expected_close_on<f.as_of)).map(d=>bRow(d.name,profile(d),reschedule(d)))))
    const unavailable=t('Chưa ghi nhận','No records')
    const recorded=n=>n==null?unavailable:cash(n)
    const difference=n=>n==null?'':t('Chênh lệch ','Absolute error ')+cash(n)
    root.append(bSection(t('Đối chiếu tháng ','Check against ')+c.period,
      bRow(t('Thực tế','Actual'),c.period,node('strong',recorded(c.actual_vnd))),
      bRow(t('Mốc tham chiếu ','Baseline ')+c.baseline_period,difference(c.baseline_error_vnd),node('strong',recorded(c.baseline_vnd))),
      bRow(t('Trung bình ba tháng trước','Prior three-month mean'),difference(c.projection_error_vnd),node('strong',amount(c.projected_vnd)))))
    return
  }
  if(tab==='catalog'){
    for(const [key,label] of Object.entries(cat)){
      const rows=of(key)
      if(rows.length)root.append(bSection(label,...rows.map(row)))
    }
    if(!scope.some(r=>cat[r.kind]))root.append(bEmpty(archived?t('Chưa lưu trữ mục nào.','Nothing archived.'):t('Thêm sản phẩm trước khi lập báo giá.','Add a product before preparing quotes.')))
    return
  }
  const [key,title]=tabs.find(([k])=>k===tab)
  const rows=of({deals:'deal',quotes:'quote',contracts:'contract',orders:'order',docs:'document',service:'ticket'}[key])
  const prior={quotes:'deals',contracts:'quotes',orders:'contracts'}[key]
  const starter={quotes:t('Lập báo giá từ một cơ hội.','Start a quote from an open deal.'),contracts:t('Soạn hợp đồng từ báo giá đã chấp nhận.','Draft a contract from an accepted quote.'),orders:t('Tạo đơn từ hợp đồng đã ký.','Open an order from a signed contract.')}[key]
  if(rows.length)root.append(bSection(title,...rows.map(row)))
  else root.append(bEmpty(starter||t('Chưa có mục nào trong danh sách.','No entries in this list yet.'),prior&&button(tabs.find(([k])=>k===prior)[1],()=>go(prior))))
  if(tab==='service'&&of('survey').length)root.append(bSection(t('Phản hồi khách hàng','Customer feedback'),...of('survey').map(row)))
}
`
