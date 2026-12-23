import { timeline, timelineStyles } from './timeline.js'
import { csvView } from './business-csv.js'
import { filesView } from './business-files.js'
import { crmView } from './business-crm.js'
import { opsParts } from './ops-parts.js'
import { calendarView } from './business-calendar.js'
import { briefsView } from './business-briefs.js'
import { peopleView } from './business-people.js'
import { timeView } from './business-time.js'
import { financeView } from './business-finance.js'
import { salesView } from './business-sales.js'
import { salesDeal } from './sales-deal.js'
import { salesForecastView } from './sales-forecast.js'
import { financeDueView } from './finance-due.js'
import { financeMonthView } from './finance-month.js'
import { businessStyles } from './business-styles.js'
export const business =
  String.raw`
const vnZone='Asia/Ho_Chi_Minh'
const bDay=(d=Date.now())=>new Date(d).toLocaleDateString('sv-SE',{timeZone:vnZone})
const bStamp=d=>new Date(d).toLocaleString('sv-SE',{timeZone:vnZone}).replace(' ','T').slice(0,16)
const bIso=s=>s?new Date(s+(s.length===16?':00':'')+'+07:00').toISOString():undefined
// One way to write a date everywhere. The year appears only when it is not this year.
const dateFormat=options=>new Intl.DateTimeFormat(vi?'vi-VN':'en-GB',{timeZone:'UTC',...options})
function dateText(value,{weekday=false,year=false,time=false,zone=vnZone}={}){
 if(!value)return ''
 const dated=String(value).length>10||typeof value==='number',at=new Date(value)
 const key=dated?at.toLocaleDateString('sv-SE',{timeZone:zone}):value,day=new Date(key)
 const long=year||key.slice(0,4)!==bDay().slice(0,4)
 // A day in another year is far enough that its weekday adds nothing.
 const name=weekday&&!long?dateFormat({weekday:'short'}).format(day).replace(/^Th(?:ứ)? /,'T')+', ':''
 return name+dateFormat({day:'numeric',month:vi?'numeric':'short',...(long?{year:'numeric'}:{})}).format(day)
  +(time&&dated?' · '+at.toLocaleTimeString('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit'}):'')
}
const bDate=(s,showTime=false)=>dateText(s,{time:showTime})
const cash=n=>new Intl.NumberFormat(vi?'vi-VN':'en-GB',{style:'currency',currency:'VND',maximumFractionDigits:0}).format(n)
function numeric(name,label,value='',required=true) {
 const f=field(name,label,'number',value,required); f.lastChild.max=String(Number.MAX_SAFE_INTEGER);return f
}
function bText(name,label,value='',required=true){
 const f=node('label',label+(required?'':optional)),area=node('textarea')
 area.name=name;area.value=value;area.required=required;area.maxLength=4000;f.append(area);return f
}
let returnControl
function bParam(key,value) {
 const p=params()
 for(const [k,v] of Object.entries(typeof key==='string'?{[key]:value}:key))if(v!==null&&v!==undefined&&v!=='')p.set(k,v);else p.delete(k)
 const hash='#'+page()+(p.size?'?'+p:'')
 if(hash!==location.hash){
   const control=document.activeElement
   returnControl=control?.id&&main.contains(control)?{hash,id:control.id}:null
   location.hash=hash
 }
}
function bTabs(options,active,change) {
 return group('b-tabs',...options.map(([k,label])=>{
 const b=button(label,()=>change(k));b.setAttribute('aria-pressed',String(k===active));return b
 }))
}
function bStats(items){return group('b-stats',...items.map(([label,value,hint])=>group('b-stat',node('small',label),node('strong',value),hint&&node('small',hint))))}
function bRow(title,subtitle,...elements){
 return group('b-row',group('b-copy',title instanceof Node?title:node('strong',title),subtitle instanceof Node?subtitle:subtitle&&node('small',subtitle)),group('b-tail',...elements))
}
function bSection(title,...children){return group('b-section',title instanceof Node?title:title&&node('h2',title),...children)}
function bEmpty(text,action){return group('b-empty',node('p',text),action)}
function bPill(text,tone=''){return node('span',text,'b-pill '+tone)}
function bConfirm(title,desc,action,op,args) {
 openForm(title,[group('b-detail',node('p',desc))],(_,write)=>write(op,args),action)
}
async function businessView(view,top){
 const root=group('biz'),loading=group('skeleton',node('span',t('Đang tải…','Loading…'),'sr-only'),...[1,2,3,4].map(()=>node('div')))
 loading.setAttribute('role','status')
 // The page stays out of sight until it is complete, so nothing jumps while its parts arrive.
 root.setAttribute('aria-busy','true');main.append(loading,root)
 try{
  const pages={calendar:calendarPage,crm:crmPage,people:peoplePage,sales:salesPage,finance:financePage}
  await pages[view](root,top)
 }catch(err){
  root.replaceChildren(uiEmpty('block',t('Chưa tải được phần này','This part could not load'),err.message,button(t('Thử lại','Retry'),refresh,'primary'),params().size&&link(t('Xóa bộ lọc','Reset filters'),'#'+page())))
 }finally{loading.remove();root.removeAttribute('aria-busy')}
}
` +
  '\ndocument.head.append(node("style",' +
  JSON.stringify(businessStyles + timelineStyles) +
  '));\n' +
  '\n' +
  salesView +
  salesDeal +
  salesForecastView +
  '\n' +
  financeView +
  financeDueView +
  financeMonthView +
  '\n' +
  opsParts +
  '\n' +
  timeView +
  '\n' +
  peopleView +
  '\n' +
  calendarView +
  '\n' +
  briefsView +
  '\n' +
  crmView +
  '\n' +
  timeline +
  '\n' +
  filesView +
  '\n' +
  csvView
