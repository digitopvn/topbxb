// Pieces shared by the calendar, content review, CSV and people pages.
export const opsParts = String.raw`
// Business pages load after the shell restores focus, so they return it themselves.
let opsLast=null
document.addEventListener('focusin',e=>{
  if(e.target.closest('dialog')||!e.target.matches('button,select,input,a,summary'))return
  opsLast=e.target.id?{page:page(),id:e.target.id}:null
})
window.addEventListener('hashchange',()=>{if(opsLast&&opsLast.page!==page())opsLast=null})
function opsFocus(){
  const active=document.activeElement
  if(!opsLast||dialog.open||active!==document.body&&active!==main.querySelector('h1'))return
  const target=opsTarget(opsLast.id)
  target.focus({preventScroll:true});target.scrollIntoView({block:'nearest'})
}
// "kind:ref" ids name one record. Once that control is gone, focus rests on what opens the same record
// or on the section heading, so another Enter can never decide a different record.
function opsTarget(id){
  const [kind,ref]=id.split(':'),find=selector=>main.querySelector(selector)
  return byId(id)||ref&&(find('.ui-row-open[id$="'+ref+'"],.sl-open[id$="'+ref+'"]')||find('[data-home~="'+kind+'"]'))||find('h1')
}
function opsHome(kinds,text){const title=node('h2',text);title.tabIndex=-1;title.dataset.home=kinds;return title}
function opsIcon(symbol,control){control.prepend(icon(symbol));control.classList.add('with-icon');return control}
// Row actions carry the record and the action. The menu button is what receives focus when its form closes.
const opsAct=(kind,ref,label,control)=>opsId(kind+':'+ref+':'+label.replace(/\s+/g,'-'),control)
function opsMenu(kind,ref,label,items){const menu=uiMenu(label,items);menu.firstChild.id=kind+':'+ref+':more';return menu}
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
// Month names follow the page language. A browser month input would follow the browser instead.
function opsMonth(value,id='month',label=t('Tháng','Month')){
  const now=bDay().slice(0,4),year=Number(value.slice(0,4)),picker=node('select');picker.id=id;picker.className='ops-month'
  for(let y=Math.max(now,year)+1;y>=Math.min(now,year)-2;y--){
    const part=node('optgroup');part.label=y
    for(let m=12;m;m--){
      const key=y+'-'+String(m).padStart(2,'0'),text=opsMonthYear(key)
      part.append(new Option(text[0].toUpperCase()+text.slice(1),key,false,key===value))
    }
    picker.append(part)
  }
  picker.setAttribute('aria-label',label);picker.onchange=()=>bParam('period',picker.value)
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
