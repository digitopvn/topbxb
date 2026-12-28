// Price previews only guide editing. The server checks access, prices and voucher validity at commit.
export const salesQuote = String.raw`
function slQuoteCheck(items,products,discount,credit){
  let subtotal=0
  const seen=new Map()
  for(const [i,item] of items.entries()){
    const {product_ref:ref,quantity}=item
    const product=products.find(p=>p.ref===ref)
    if(!product)return {i,product:true,error:t('Chọn sản phẩm ở dòng ','Choose a product on line ')+(i+1)+'.'}
    if(seen.has(ref))return {i,product:true,error:t('Sản phẩm đã có ở dòng ','Already on line ')+seen.get(ref)+
      t('. Gộp số lượng vào dòng đó hoặc chọn sản phẩm khác.','. Combine the quantities or choose a different product.')}
    seen.set(ref,i+1)
    if(!Number.isSafeInteger(quantity)||quantity<1)return {i,error:t('Dòng ','Line ')+(i+1)+t(' cần số lượng từ 1 trở lên.',' needs a whole quantity of at least 1.')}
    subtotal+=quantity*product.amount_vnd
    if(!Number.isSafeInteger(subtotal))return {i,error:t('Hãy giảm số lượng ở dòng ','Reduce the quantity on line ')+(i+1)+'.'}
  }
  if(credit>subtotal)return {subtotal,field:'voucher_ref',error:t('Phiếu lớn hơn tạm tính. Chọn phiếu khác hoặc bỏ phiếu.','The voucher exceeds the subtotal. Change it or select None.')}
  const max=subtotal-credit
  if(!Number.isSafeInteger(discount)||discount<0||discount>max)return {subtotal,field:'discount_vnd',
    error:t('Nhập chiết khấu từ 0 đến ','Enter a discount from 0 to ')+cash(max)+t(' sau khi trừ phiếu.',' after the voucher.')}
  return {subtotal,amount:max-discount}
}
function slQuoteEditor(r,{products,vouchers,profile,fieldName}){
  const options=rows=>rows.map(item=>[item.ref,item.name+' · '+cash(item.amount_vnd)])
  const lines=group('b-detail'),total=group('sl-check'),discount=numeric('discount_vnd',t('Chiết khấu (đ)','Discount (VND)'),0,false)
  total.setAttribute('role','status')
  const voucher=field('voucher_ref',t('Phiếu giảm giá','Voucher'),[['',t('Không dùng','None')],...options(vouchers)],'',false)
  const add=button(t('Thêm dòng','Add item'),addLine)
  const chosen=()=>Array.from(lines.children,item=>({product_ref:item.querySelector('select').value,quantity:Number(item.querySelector('input').value)}))
  let seq=0
  function preview(){
    const items=chosen(),cut=Number(discount.lastChild.value),credit=vouchers.find(v=>v.ref===voucher.lastChild.value)?.amount_vnd||0
    const result=slQuoteCheck(items,products,cut,credit)
    const {subtotal,error,amount}=result
    total.replaceChildren(...[
      subtotal!=null&&node('small',t('Tạm tính ','Subtotal ')+cash(subtotal)),
      credit>0&&node('small',t('Phiếu giảm giá −','Voucher −')+cash(credit)),
      !error&&cut>0&&node('small',t('Chiết khấu −','Discount −')+cash(cut)),
      node('strong',error||t('Tổng cộng ','Total ')+cash(amount),error?'sl-late':'')
    ].filter(Boolean))
    add.disabled=items.length>=Math.min(20,products.length)
    return result
  }
  function addLine(){
    const n=seq++,suffix=n?'_'+n:''
    const item=products.find(product=>!chosen().some(line=>line.product_ref===product.ref))
    const qty=numeric('quantity'+suffix,t('Số lượng','Quantity'),1);qty.lastChild.min=1
    const line=group('b-detail',field('product_ref'+suffix,t('Sản phẩm','Product'),options(products),item?.ref),qty)
    if(n)line.append(button(t('Bỏ dòng','Remove item'),()=>{line.remove();preview();add.focus()}))
    lines.append(line);preview()
    if(n)qty.lastChild.select()
  }
  for(const part of [lines,discount,voucher])part.oninput=preview
  addLine()
  openForm(t('Lập báo giá','New quote'),[node('p',profile(r)),fieldName(r.name),lines,products.length>1&&add,discount,vouchers.length&&voucher,total],
    async(v,write)=>{
      const check=preview()
      if(check.error){
        const key=check.field||lines.children[check.i].querySelector(check.product?'select':'input').name
        throw fieldError(key,check.error)
      }
      const result=await write('quotes_create',{name:v.name,deal_ref:r.ref,lines:chosen(),discount_vnd:Number(v.discount_vnd||0),voucher_ref:v.voucher_ref})
      setFilter('tab','quotes');setFilter('customer',r.customer_ref);setFilter('deal','')
      return result
    },saveText,{side:true,hint:t('Lưu nội bộ, không gửi cho khách.','Saved internally. Nothing is sent to the customer.')})
}
`
