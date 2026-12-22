// Pieces shared by the calendar, content review, CSV and people pages.
export const opsParts = String.raw`
// These pages load after the shell restores focus, so they return it themselves.
let opsLast=null
main.addEventListener('focusin',e=>{if(e.target.id&&e.target.matches('button,select,input,a'))opsLast={page:page(),id:e.target.id}})
window.addEventListener('hashchange',()=>{if(opsLast&&opsLast.page!==page())opsLast=null})
function opsFocus(){
  const active=document.activeElement
  if(!opsLast||dialog.open||active!==document.body&&active!==main.querySelector('h1'))return
  // "kind:ref" ids fall back to the next control of the same kind when the record has moved on.
  const kind=opsLast.id.includes(':')&&opsLast.id.split(':')[0]+':'
  const target=byId(opsLast.id)||kind&&main.querySelector('[id^="'+kind+'"]')||main.querySelector('h1')
  target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'})
}
const opsId=(id,control)=>{if(control)control.id=id;return control}
const opsWrites=()=>canEdit&&me.scopes.includes('work:write')
const opsLocale=vi?'vi-VN':'en-GB'
const opsFormat=options=>{const format=new Intl.DateTimeFormat(opsLocale,{timeZone:vnZone,...options});return value=>format.format(new Date(value)).replace(/^Th(?:ứ)? /,'T')}
const opsWeekday=opsFormat({weekday:'short'}),opsShort=opsFormat({day:'numeric',month:'numeric'})
const opsDay=value=>opsWeekday(value)+', '+opsShort(value)
const opsTime=value=>bStamp(value).slice(11)
const opsMonthName=month=>vi?'tháng '+Number(month.slice(5)):opsFormat({month:'long'})(month+'-15')
const opsMonthYear=month=>opsMonthName(month)+(vi?'/':' ')+month.slice(0,4)
// Labelled bars for a fixed sequence of states. The current step is announced.
function opsTrack(steps,active){
  const list=node('ol',null,'ops-track')
  steps.forEach((text,i)=>{
    const item=node('li',text,i<=active?'done':'')
    if(i===active)item.setAttribute('aria-current','step')
    list.append(item)
  })
  return list
}
function opsFacts(rows){
  const list=node('dl',null,'ops-facts')
  for(const [name,value] of rows.filter(row=>row&&row[1])){
    const line=node('div'),detail=node('dd');detail.append(value);line.append(node('dt',name),detail);list.append(line)
  }
  return list
}
function opsMonth(value){
  const picker=node('input');picker.type='month';picker.value=value;picker.id='month';picker.className='ops-month'
  picker.setAttribute('aria-label',t('Tháng','Month'));picker.onchange=()=>bParam('period',picker.value)
  return picker
}
const opsPeriod=()=>/^\d{4}-(0[1-9]|1[0-2])$/.test(params().get('period'))?params().get('period'):bDay().slice(0,7)
// Mine, one member or everyone. Only people administrators can leave their own records.
function opsScope(selected){
  const choice=!selected?'all':selected.ref===me.member_ref?'mine':'one'
  const other=members.find(m=>m.ref!==me.member_ref)
  const picker=choice==='one'&&select(choices(members),selected.ref)
  if(picker){picker.id='scope-person';picker.setAttribute('aria-label',t('Thành viên','Member'));picker.onchange=()=>bParam('person',picker.value)}
  return [uiSeg([['mine',t('Của tôi','Mine')],other&&['one',t('Thành viên','Member')],['all',t('Cả công ty','Everyone')]],choice,
    key=>bParam('person',key==='all'?null:key==='mine'?me.member_ref:selected&&selected.ref!==me.member_ref?selected.ref:other.ref),t('Phạm vi','Scope'),'scope'),picker]
}
`
