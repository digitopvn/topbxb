// The dock changes axis on small screens. Remember each preference independently,
// and clamp the rendered size without overwriting it when the window shrinks.
export const deweeResize = String.raw`
function dwSplitter(box){
  const edge=node('div',null,'dw-resize')
  edge.tabIndex=0
  edge.setAttribute('role','separator')
  edge.setAttribute('aria-controls',box.id)
  edge.setAttribute('aria-label',t('Đổi kích thước khung Dewee','Resize Dewee panel'))
  edge.title=t('Kéo để đổi kích thước. Nhấp đúp để đặt lại.','Drag to resize. Double-click to reset.')
  const root=document.documentElement
  const preferred={}
  for(const axis of ['width','height']){
    try{
      const value=Number(localStorage.getItem('topbxb.dewee.'+axis))
      if(Number.isFinite(value)&&value>0)preferred[axis]=value
    }catch{}
  }
  let axis,min,max,size,drag
  function fit(){
    const side=matchMedia('(min-width:1280px)').matches
    const next=side?'width':'height'
    if(drag&&next!==axis)cancel()
    axis=next
    const room=window.visualViewport?.height||innerHeight
    // Reserve dashboard controls, including the mobile navigation below the pane.
    const phone=matchMedia('(max-width:880px)').matches
    // The on-screen keyboard already covers the navigation. Keep the chat readable above it.
    const keyboard=innerHeight-room-(window.visualViewport?.offsetTop||0)>90
    const reserved=keyboard?96:phone?228:160
    const heightLimit=Math.min(Math.round(room*.72),Math.floor(room)-reserved)
    max=side?Math.max(336,Math.min(760,root.clientWidth-900)):Math.max(132,heightLimit)
    min=side?336:Math.min(288,max)
    const defaultSize=side?Math.min(456,Math.max(360,innerWidth*.28)):Math.min(phone?480:440,room*(phone ? .48 : .46))
    size=Math.round(Math.min(max,Math.max(min,preferred[axis]||defaultSize)))
    root.style.setProperty('--dw-'+axis,size+'px')
    edge.setAttribute('aria-orientation',side?'vertical':'horizontal')
    edge.setAttribute('aria-valuemin',min)
    edge.setAttribute('aria-valuemax',max)
    edge.setAttribute('aria-valuenow',size)
    edge.setAttribute('aria-valuetext',size+' px')
  }
  function save(){
    const key='topbxb.dewee.'+axis
    try{
      if(preferred[axis])localStorage.setItem(key,String(preferred[axis]))
      else localStorage.removeItem(key)
    }catch{}
  }
  function resize(value){
    preferred[axis]=Math.min(max,Math.max(min,Math.round(value)))
    fit()
  }
  function end(){
    const id=drag.id
    drag=null
    edge.removeAttribute('data-dragging')
    if(edge.hasPointerCapture(id))edge.releasePointerCapture(id)
  }
  function cancel(){
    if(!drag)return
    preferred[axis]=drag.previous
    end()
    fit()
  }
  function position(event){return axis==='width'?event.clientX:event.clientY}
  edge.onpointerdown=event=>{
    if(drag||!event.isPrimary||event.button!==0)return
    edge.setPointerCapture(event.pointerId)
    drag={id:event.pointerId,start:position(event),size,previous:preferred[axis]}
    edge.dataset.dragging='true'
    edge.focus({preventScroll:true})
  }
  edge.onpointermove=event=>{
    if(drag?.id===event.pointerId)resize(drag.size+drag.start-position(event))
  }
  edge.onpointerup=event=>{
    if(drag?.id!==event.pointerId)return
    if(drag.start!==position(event))resize(drag.size+drag.start-position(event))
    end()
    save()
  }
  edge.onpointercancel=edge.onlostpointercapture=event=>{if(drag?.id===event.pointerId)cancel()}
  function reset(){delete preferred[axis];fit();save()}
  edge.ondblclick=reset
  edge.onkeydown=event=>{
    if(drag){
      if(event.key==='Escape'){event.preventDefault();cancel()}
      return
    }
    const step=event.shiftKey?64:16
    const keys=axis==='width'?{ArrowLeft:size+step,ArrowRight:size-step}:{ArrowUp:size+step,ArrowDown:size-step}
    const value={...keys,Home:min,End:max}[event.key]
    if(event.key==='Enter'){event.preventDefault();reset()}
    else if(typeof value==='number'){event.preventDefault();resize(value);save()}
  }
  box.prepend(edge)
  return {fit,cancel}
}
`
