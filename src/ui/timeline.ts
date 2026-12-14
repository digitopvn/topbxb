export const timeline = String.raw`
function taskTimeline(visible){
 const today=bDay(),offset=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
 const dates=visible.map(r=>{
  // start_on is a calendar date in the task's own time zone.
  const end=r.due_at?new Date(r.due_at).toLocaleDateString('sv-SE',{timeZone:r.timezone}):r.due_date
  return {r,end:end||r.start_on,start:r.start_on||end}
 }).filter(x=>x.start).sort((a,b)=>a.start.localeCompare(b.start)||a.end.localeCompare(b.end))
 const out=group('plan-wrap')
 if(!dates.length){
 out.append(bEmpty(t('Thêm ngày bắt đầu hoặc hạn chót để hiện công việc trên lịch.','Add a start date or deadline to see work here.'),button(t('Danh sách','List'),()=>bParam('view','list'))))
 return out
 }
 const anchor=params().get('from'),windowStart=anchor&&/^20\d\d-\d\d-\d\d$/.test(anchor)&&Number.isFinite(Date.parse(anchor))?anchor:null
 const relevant=dates.find(x=>x.end>=today)
 const first=windowStart||offset(relevant?relevant.start<=today?today:relevant.start:dates.at(-1).end,-1)
 const days=Array.from({length:14},(_,i)=>offset(first,i)),last=days[13]
 const go=n=>bParam('from',offset(first,n))
 out.append(group('spread',node('h2',bDate(first)+' – '+bDate(last)),group('b-tools',button(t('Lùi 2 tuần','Previous'),()=>go(-14)),button(t('Hôm nay','Today'),()=>bParam('from',offset(today,-1))),button(t('Tới 2 tuần','Next'),()=>go(14)))))
 // Anchor every date so a spanning bar never shifts today's column in its row.
 const track=()=>group('plan-axis',...days.map((d,i)=>{
  const cell=node('span',null,d===today?'now':'')
  cell.style.gridColumn=String(i+1)
  return cell
 }))
 const header=track()
 days.forEach((d,i)=>{const s=header.children[i];s.textContent=Number(d.slice(-2));s.title=bDate(d)})
 const table=group('plan-table',group('plan-line plan-head',node('small',t('Công việc và phụ trách','Work and owner')),header))
 const matches=dates.filter(x=>x.start<=last&&x.end>=first)
 for(const {r,start,end} of matches){
  const axis=track(),shade=r.status==='blocked'?'amber':r.status==='cancelled'?'muted':''
  const bar=node('span',null,'plan-bar '+shade)
  const startIndex=Math.max(0,days.indexOf(start))
  const endIndex=end>=last?14:days.indexOf(end)+1
  bar.style.gridColumn=(startIndex+1)+' / '+(endIndex+1)
  bar.append(node('span'));bar.firstChild.style.width=(r.progress||0)+'%'
  const label=(start===end?bDate(start):bDate(start)+' – '+bDate(end))
  axis.append(bar)
  const line=button('',()=>editTask(r),'plan-line')
  line.append(group('b-copy',node('strong',r.title),node('small',[r.assignee_name,label,statuses[r.status],r.progress!=null?r.progress+'%':''].filter(Boolean).join(' · '))),axis)
  line.title=label;table.append(line)
 }
 out.append(table)
 if(!matches.length)out.append(bEmpty(t('Không có việc trong khoảng này.','No work in this period.'),button(t('Về mốc có việc','Show scheduled work'),()=>bParam('from',null))))
 const missing=visible.length-dates.length
 if(missing)out.append(node('small',missing+t(' việc chưa có lịch.',' tasks without dates.')))
 return out
}
`
export const timelineStyles = String.raw`
.plan-wrap{display:grid;gap:var(--s4);min-width:0}.plan-wrap .spread{flex-wrap:wrap}
.plan-table{border:1px solid var(--line);border-radius:var(--radius);overflow:hidden}
.plan-line{display:grid;grid-template-columns:34% minmax(0,1fr);width:100%;align-items:center;border:0;border-bottom:1px solid var(--line);border-radius:0;padding:0;text-align:left}
.plan-line:focus-visible{outline-offset:-3px}
.plan-line .b-copy,.plan-head>small{padding:var(--s3) var(--s4);overflow-wrap:anywhere}
.plan-head,.plan-line:hover{background:var(--wash)}.plan-line:last-child{border:0}
.plan-axis{display:grid;grid-template-columns:repeat(14,minmax(0,1fr));align-self:stretch}
.plan-axis>span{grid-row:1;display:grid;align-items:center;border-left:1px solid var(--line);text-align:center;color:var(--muted);font-size:var(--tiny)}
.plan-axis .now{background:var(--soft);color:var(--accent);font-weight:700}
.plan-axis .plan-bar{background:color-mix(in srgb,var(--accent) 23%,var(--base));border:1px solid var(--accent);height:16px;align-self:center;margin-inline:2px;border-radius:4px;overflow:hidden;z-index:1}
.plan-bar span{height:100%;background:var(--accent)}
.plan-axis .plan-bar.amber{--accent:var(--warning)}.plan-axis .plan-bar.muted{--accent:var(--muted)}
@media(max-width:680px){.plan-line{grid-template-columns:minmax(0,1fr)}.plan-head>small{display:none}.plan-axis{min-height:36px}.plan-line .b-copy{padding-bottom:0}.plan-axis>span{font-size:.69rem}}
`
