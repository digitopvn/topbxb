// Points at the real controls of the open page, one at a time. It never opens by itself and never changes data.
export const tour = String.raw`
const tourBox=node('dialog'),tourSpot=group('tour-spot'),tourTitle=node('h2'),tourText=node('p'),tourCount=node('small')
const tourBack=button(t('Quay lại','Back'),()=>tourGo(-1)),tourNext=button('',()=>tourGo(1),'primary'),tourSkip=button('',()=>tourBox.close(),'tour-skip')
const tourCopy=group('tour-copy',tourTitle,tourText),tourCard=group('tour-card',tourSkip,tourCopy,group('tour-foot',tourCount,tourBack,tourNext))
let tourNow=null
tourBox.id='tour';tourTitle.id='tour-title';tourText.id='tour-text'
tourBox.setAttribute('aria-labelledby','tour-title');tourBox.setAttribute('aria-describedby','tour-text')
tourCopy.setAttribute('aria-live','polite');tourCopy.setAttribute('aria-atomic','true')
tourSkip.append(icon('close'));tourSkip.setAttribute('aria-label',t('Đóng giới thiệu','Close the tour'))
tourBox.append(tourSpot,tourCard);document.body.append(tourBox)
dismissOnBackdrop(tourBox,()=>tourBox.close(),tourCard)
// A step names the places it may point at, most specific first. Controls the person cannot see are skipped.
function tourFind(step){
  for(const place of step.at||[])for(const el of document.querySelectorAll(place)){
    const box=el.getBoundingClientRect()
    if(box.width&&box.height&&getComputedStyle(el).visibility!=='hidden')return el
  }
}
// A page tour may start from a menu or a form that is closing, so focus can return to the page title instead.
function tourStart(steps,finish){
  const ready=steps.filter(tourFind)
  if(!ready.length||document.querySelector('dialog[open]'))return false
  const back=document.activeElement
  closePanels()
  tourNow={steps:ready,at:0,finish,back,whole:false}
  tourBox.showModal();tourShow();tourWatch.observe(main)
  return true
}
function tourGo(by){
  if(!tourNow)return
  const at=tourNow.at+by
  if(at<0)return
  if(at>=tourNow.steps.length){tourNow.whole=true;tourBox.close();return}
  tourNow.at=at;tourShow()
}
function tourShow(){
  const {steps,at}=tourNow,step=steps[at],target=tourFind(step),read=value=>typeof value==='function'?value(target):value
  tourTitle.textContent=read(step.title);tourText.textContent=read(step.text)
  tourCount.textContent=(at+1)+' / '+steps.length
  tourCount.setAttribute('aria-label',t('Bước '+(at+1)+' trên '+steps.length,'Step '+(at+1)+' of '+steps.length))
  tourBack.hidden=!at
  tourNext.textContent=at===steps.length-1?t('Xong','Done'):t('Tiếp','Next')
  if(target)tourReveal(target)
  tourPlace()
  tourNext.focus({preventScroll:true})
}
const tourSmall=()=>innerWidth<=680||innerHeight<=560
// Bring the control into the part of the screen that the card leaves free.
function tourReveal(target){
  const held=place=>{for(let el=target;el&&el!==document.body;el=el.parentElement)if(getComputedStyle(el).position===place)return true}
  // A pinned bar stays where it is while it shows. On a phone the top bar scrolls away with its page.
  const pin=target.getBoundingClientRect()
  if(held('fixed')||held('sticky')&&pin.top>=0&&pin.bottom<=innerHeight)return
  target.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'})
  const box=target.getBoundingClientRect(),room=tourSmall()?innerHeight-tourCard.offsetHeight-24:innerHeight
  if(box.top>=20&&box.bottom<=room-20)return
  window.scrollBy({top:box.top-Math.max(20,(room-box.height)/2),behavior:'instant'})
}
function tourPlace(){
  if(!tourNow)return
  const target=tourFind(tourNow.steps[tourNow.at]),gap=12,wide=innerWidth,tall=innerHeight
  tourSpot.classList.toggle('none',!target)
  const real=target?.getBoundingClientRect()||{left:wide/2,right:wide/2,top:tall/2,bottom:tall/2}
  const left=Math.max(4,real.left-6),right=Math.min(wide-4,real.right+6),top=Math.max(4,real.top-6),bottom=Math.min(tall-4,real.bottom+6)
  const w=tourCard.offsetWidth,h=tourCard.offsetHeight
  const fit=(value,size,limit)=>Math.max(gap,Math.min(value,limit-size-gap))
  let x=fit((left+right-w)/2,w,wide),y
  // On a phone or in a short window the card docks at an edge, and a long control is lit only as far as the card.
  let low=bottom
  if(tourSmall()){
    y=bottom>tall-h-gap*2&&top>h+gap*2?gap:tall-h-gap
    if(y>gap)low=Math.min(bottom,y-gap)
  }
  else if(right+gap+w<=wide-gap&&(right<wide*.35||bottom-top>tall*.6)){x=right+gap;y=fit(top,h,tall)}
  else if(bottom+gap+h<=tall-gap)y=bottom+gap
  else if(top-gap-h>=gap)y=top-gap-h
  else{x=left-gap-w>=gap?left-gap-w:right+gap+w<=wide-gap?right+gap:wide-w-gap;y=fit(top,h,tall)}
  Object.assign(tourSpot.style,{left:left+'px',top:top+'px',width:Math.max(0,right-left)+'px',height:Math.max(0,low-top)+'px'})
  Object.assign(tourCard.style,{left:x+'px',top:y+'px'})
}
tourBox.addEventListener('keydown',e=>{
  const by={ArrowRight:1,ArrowLeft:-1}[e.key]
  if(by){e.preventDefault();tourGo(by)}
})
tourBox.addEventListener('close',()=>{
  const {finish,back,whole}=tourNow||{}
  tourNow=null;tourWatch.disconnect()
  finish?.(whole)
  if(back?.isConnected&&back!==document.body&&back.getClientRects().length)back.focus({preventScroll:true})
  else (main.querySelector('h1')||main).focus({preventScroll:true})
})
function tourFollow(){
  if(!tourNow)return
  const target=tourFind(tourNow.steps[tourNow.at])
  if(target)tourReveal(target)
  tourPlace()
}
// A note that arrives late moves the page, and the light has to move with it.
const tourWatch=new ResizeObserver(tourFollow)
window.addEventListener('resize',tourFollow)
window.addEventListener('hashchange',()=>{if(tourBox.open)tourBox.close()})
`
