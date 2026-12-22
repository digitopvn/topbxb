// One record in the side panel. A deal also shows its chain from quote to support.
// s: the page context built by salesPage.
export const salesDeal = String.raw`
const slShort=n=>{
  const [size,unit]=Math.abs(n)>=1e9?[1e9,t(' tỷ','B')]:Math.abs(n)>=1e6?[1e6,t(' tr','M')]:[0,'']
  return size?(n/size).toLocaleString(vi?'vi-VN':'en-GB',{maximumFractionDigits:size===1e9?2:1})+unit:cash(n)
}
const slDate=(d,year)=>d?new Date((d.length>10?bDay(d):d)+'T00:00:00Z').toLocaleDateString(vi?'vi-VN':'en-GB',
  {timeZone:'UTC',day:'numeric',month:vi?'numeric':'short',...(year||d.slice(0,4)!==bDay().slice(0,4)?{year:'numeric'}:{})}):''
// The short amount always names its currency.
const slMoney=n=>{const text=slShort(n);return text.includes('₫')?text:vi?text+' ₫':text.replace(/^-?/,'$&₫')}
// Keep the open tab in view when the strip scrolls on a small screen.
function slShowTab(strip){
  const tab=strip.querySelector('[aria-current]')
  strip.scrollLeft=tab.offsetLeft-strip.offsetLeft-(strip.clientWidth-tab.offsetWidth)/2
}
// Label and value pairs. A row is [label, value, tone].
function uiFacts(rows,cls=''){
  const list=node('dl',null,'ui-facts '+cls)
  for(const [label,value,tone] of rows.filter(Boolean)){
    const dd=node('dd',value instanceof Node?null:value,tone||'')
    if(value instanceof Node)dd.append(value)
    list.append(group('',node('dt',label),dd))
  }
  return list
}
function slChain(s,r,found){
  const {quote,contract,order,tickets}=found,lost=r.status==='lost'
  const closed=['won','lost'].includes(r.status)
  const steps=[
    [t('Cơ hội','Deal'),s.label(r),r.status==='won'||!lost&&!!quote],
    [t('Báo giá','Quote'),quote?s.label(quote):closed?t('Không lập','None'):t('Lập khi đã rõ nhu cầu','Once needs are clear'),quote?.status==='accepted'],
    [t('Hợp đồng','Contract'),contract?s.label(contract):t('Sau khi khách đồng ý','After acceptance'),contract?.status==='signed'],
    [t('Đơn hàng','Order'),order?s.label(order):t('Sau khi ký','After signature'),order?.status==='fulfilled'],
    [t('Hỗ trợ','Support'),tickets.some(x=>x.status!=='resolved')?t('Khách có ','Customer has ')+tickets.filter(x=>x.status!=='resolved').length+t(' đang mở',' open'):t('Khi cần','If needed'),false]
  ]
  // A closed deal without a quote cannot continue along the chain.
  const now=lost||r.status==='won'&&!quote?-1:steps.findIndex(x=>!x[2])
  const list=node('ol',null,'sl-chain')
  list.setAttribute('aria-label',t('Tiến trình từ cơ hội đến hỗ trợ','Progress from deal to support'))
  steps.forEach(([name,text,done],i)=>{
    const item=node('li',null,done?'done':i===now?'now':lost&&!i?'lost':'')
    if(i===now)item.setAttribute('aria-current','step')
    const mark=node('span',done?null:i+1,'ui-step')
    if(done)mark.append(icon('check'))
    item.append(mark,node('strong',name),node('small',text));list.append(item)
  })
  return list
}
function slQuoteText(d){
  return [d.name,t('Khách hàng: ','Customer: ')+d.customer,'',
    ...d.lines.map(x=>'- '+x.name+' × '+x.quantity+': '+cash(x.amount_vnd)),'',
    t('Tạm tính: ','Subtotal: ')+cash(d.subtotal_vnd),
    d.discount_vnd&&t('Giảm giá: ','Discount: ')+'-'+cash(d.discount_vnd),
    d.voucher_vnd&&t('Phiếu giảm giá: ','Voucher: ')+'-'+cash(d.voucher_vnd),
    t('Tổng cộng: ','Total: ')+cash(d.amount_vnd)].filter(x=>x!==0&&x!==undefined).join('\n')
}
function slCopy(d){
  const text=slQuoteText(d),status=node('small',null,'sl-copied');status.setAttribute('role','status')
  const copy=button(t('Sao chép để gửi','Copy to send'),async()=>{
    try{
      await navigator.clipboard.writeText(text)
      status.textContent=t('Đã sao chép. Chưa gửi cho ai, bạn dán vào tin nhắn của mình.','Copied. Nothing was sent. Paste it into your own message.')
    }catch{
      // Without clipboard access, leave the text selected for a manual copy.
      const area=node('textarea');area.readOnly=true;area.value=text;area.setAttribute('aria-label',t('Nội dung báo giá','Quote text'))
      copy.replaceWith(area);area.select()
      status.textContent=t('Chọn và sao chép nội dung này. Chưa gửi cho ai.','Copy this text. Nothing was sent.')
    }
  },'quiet with-icon')
  copy.prepend(icon('copy'))
  return [copy,status]
}
function slQuoteCard(s,d){
  const pending=d.status==='pending',voucher=s.all.find(v=>v.ref===d.voucher_ref)?.name
  const lines=node('ul',null,'sl-lines')
  for(const line of d.lines||[]){
    const item=node('li')
    item.append(uiTwo(node('span',line.name),cash(line.price_vnd)),node('small','× '+line.quantity),node('strong',cash(line.amount_vnd)))
    lines.append(item)
  }
  const title=group('sl-title',node('h3',d.name),s.chip(d))
  return uiCard(title,{right:node('small',t('Tạo ','Created ')+slDate(d.created_at))},lines,
    uiFacts([[t('Tạm tính','Subtotal'),cash(d.subtotal_vnd)],
      d.discount_vnd&&[t('Giảm giá','Discount'),'− '+cash(d.discount_vnd)],
      d.voucher_vnd&&[t('Phiếu ','Voucher ')+(voucher||''),'− '+cash(d.voucher_vnd)],
      [t('Tổng báo giá','Quote total'),cash(d.amount_vnd),'total']]),
    node('small',t('Đơn giá được giữ theo lúc tạo báo giá. Đổi bảng giá chỉ áp dụng cho báo giá sau.','Unit prices were saved when the quote was created. A new price list applies to later quotes only.')),
    group('ui-actions',...(pending&&s.write?s.actions(d).map(([label,run,tone])=>{const el=button(label,run,tone);return tone==='primary'?opsIcon('check',el):el}):[]),...slCopy(d)))
}
function slHistory(s,entries){
  const verbs={deals_create:t('tạo cơ hội','created the deal'),deals_set_close_date:t('đổi ngày dự kiến chốt','changed the expected close date'),
    quotes_create:t('tạo báo giá','created the quote'),contracts_create:t('soạn hợp đồng','drafted the contract'),
    contracts_sign:t('ghi nhận hợp đồng đã ký','recorded the signed contract'),orders_create:t('tạo đơn hàng','created the order'),
    tickets_create:t('mở yêu cầu hỗ trợ','opened the ticket'),documents_create:t('tạo tài liệu','created the document'),
    documents_update:t('sửa tài liệu','edited the document'),sales_archive:t('lưu trữ','archived it'),sales_restore:t('khôi phục','restored it')}
  const list=node('ul',null,'sl-history')
  for(const {r,h} of entries.sort((a,b)=>b.h.created_at.localeCompare(a.h.created_at)||b.h.version-a.h.version)){
    const text=node('p'),item=node('li')
    text.append(node('strong',h.actor||t('Người đã rời nhóm','Former member')),' ',
      verbs[h.action]||t('chuyển sang ','moved to ')+s.label({...r,status:h.status}),
      r.kind==='deal'?'':' '+r.name,h.note?' · “'+h.note+'”':'')
    item.append(uiAvatar(h.actor,24),group('',text,node('small',bDate(h.created_at,true))));list.append(item)
  }
  return group('sl-block',node('h3',t('Lịch sử','History')),list)
}
async function slOpen(s,r,returnTo){
  const deal=r.kind==='deal',get=x=>call('sales_get',{kind:x.kind,ref:x.ref,archived:s.archived})
  try{
    const kids=(p,kind)=>p?s.all.filter(x=>x.kind===kind&&x.parent_ref===p.ref):[]
    const quotes=deal?kids(r,'quote'):[]
    const quote=quotes.find(x=>x.status==='accepted')||quotes.find(x=>x.status==='pending')||quotes[0]
    const contract=kids(quote,'contract')[0],orders=kids(contract,'order')
    const order=orders.find(x=>x.status!=='cancelled')||orders[0],tickets=deal?s.all.filter(x=>x.kind==='ticket'&&x.customer_ref===r.customer_ref):[]
    const [d,q,c,o,tier]=await Promise.all([get(r),...[quote,contract,order].map(x=>x&&get(x)),
      deal&&call('sales_summary',{customer_ref:r.customer_ref,limit:1}).then(x=>x.loyalty_tier)])
    // The page or another dialog may have replaced this request.
    if(!s.root.isConnected||dialog.open)return
    const open=!['won','lost'].includes(d.status),actions=s.write?s.actions(d):[]
    const facts=deal?[[t('Giá trị ước tính','Estimated value'),cash(d.amount_vnd)],
      [t('Dự kiến chốt','Expected close'),d.expected_close_on?slDate(d.expected_close_on,true):t('Chưa có ngày','No date'),open&&s.late(d)?'amber':''],
      [t('Giai đoạn','Stage'),s.label(d)],[t('Hạng khách','Loyalty tier'),tier||t('Chưa có','None')]]
      :[d.amount_vnd!=null&&[t('Giá trị','Amount'),cash(d.amount_vnd)],[t('Trạng thái','Status'),s.archived?t('Đã lưu trữ','Archived'):s.label(d)],
        d.order_name&&[t('Đơn hàng','Order'),d.order_name],d.renewal_on&&[t('Ngày gia hạn','Renewal date'),slDate(d.renewal_on,true)],
        d.signed_at&&[t('Ghi nhận ký','Signature recorded'),slDate(d.signed_at,true)],
        d.expires_on&&[t('Hết hạn','Expires'),slDate(d.expires_on,true)],d.rating&&[t('Hài lòng','Satisfaction'),d.rating+'/5']]
    const last=o||c||q,next=deal&&last&&last.status!=='pending'&&s.write?s.actions(last)[0]:o&&s.write?s.actions(o)[0]:null
    const body=d.body||d.terms||d.comment
    const parts=[deal&&slChain(s,d,{quote:q,contract:c,order:o,tickets}),uiFacts(facts,'pair'),
      deal&&d.status==='lost'&&d.history[0]?.note&&uiNote('red',t('Lý do thua','Reason lost'),d.history[0].note),
      q?.status==='pending'&&uiNote('blue','',t('Khi bạn bấm “Khách đã đồng ý”, cơ hội được chốt Đã thắng','When you select “Customer accepted”, the deal is won')+(q.voucher_ref?t(' và phiếu giảm giá được dùng trong cùng một lần lưu',' and its voucher is redeemed in the same save'):'')+t('. Hệ thống không gửi gì cho khách.','. Nothing is sent to the customer.')),
      next&&uiNote('green',t('Bước tiếp theo','Next step'),last.name+' · '+s.label(last),button(next[0],next[1],'primary')),
      body&&node('p',body,'sl-body'),
      q?.lines&&slQuoteCard(s,q),d.lines&&slQuoteCard(s,d),
      slHistory(s,[d,q,c,o].filter(Boolean).flatMap(r=>r.history.map(h=>({r,h}))))]
    const extra=(d.kind==='quote'&&d.status==='pending'?[]:actions).map(([label,run,tone])=>button(label,run,tone==='primary'?'':tone||''))
    if(deal&&s.write)extra.push(button(t('+ Yêu cầu hỗ trợ','+ Support ticket'),()=>s.ticket(o||d)))
    const opener=returnTo||document.activeElement
    if(deal)setFilter('deal',d.ref)
    openForm(d.name,parts,null,undefined,{side:true,hint:[d.customer,d.owner&&d.owner+t(' phụ trách',' owns this'),t('phiên bản ','version ')+d.version].filter(Boolean).join(' · '),extra})
    dialog.addEventListener('close',()=>{
      if(params().get('deal')===d.ref)setFilter('deal','')
      if([document.body,main.querySelector('h1')].includes(document.activeElement))
        (byId('deal-'+d.ref)||(opener?.isConnected?opener:null))?.focus({preventScroll:true})
    },{once:true})
    requestAnimationFrame(()=>{byId('modal-close').focus();dialog.scrollTop=0})
  }catch(err){
    if(!s.root.isConnected)return
    if(deal)setFilter('deal','')
    notice(err.message,'error')
  }
}
`
