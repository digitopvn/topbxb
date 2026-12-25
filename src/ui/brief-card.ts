export function briefCard(locale: 'vi' | 'en'): string {
  const vi = locale === 'vi'
  const copy = vi
    ? {
        title: 'Tóm tắt công việc',
        eyebrow: 'TOPBXB',
        filter: 'Chỉ việc bị kẹt',
        pageOnly: 'Bộ lọc chỉ áp dụng cho trang này.',
        empty: 'Không có việc phù hợp trên trang này.',
        emptyAll: 'Không còn việc đang mở trên trang này.',
        reset: 'Hiện tất cả',
        more: 'Còn việc ở trang sau.',
        cancelled: 'Đã hủy',
        error: 'Chưa tải được báo cáo. Hãy yêu cầu báo cáo mới trong cuộc trò chuyện.',
        project: 'Dự án',
        owner: 'Phụ trách',
        due: 'Hạn',
        progress: 'Tiến độ',
        blocker: 'Lý do bị kẹt',
        waiting: 'Đang chờ',
        holding: 'Đang làm chậm',
        next: 'Bước tiếp theo',
        unassigned: 'Chưa giao',
        noProject: 'Chưa có dự án',
        noTitle: 'Việc chưa có tên',
        confirm: 'Cập nhật tiến độ.',
        blocked: 'Bị kẹt',
        overdue: 'Quá hạn',
        inProgress: 'Đang làm',
        todo: 'Chưa bắt đầu',
        done: 'Đã xong',
        noDate: 'Chưa có hạn',
        loading: 'Đang tải báo cáo…',
        shown: 'việc đang hiện',
      }
    : {
        title: 'Work brief',
        eyebrow: 'TOPBXB',
        filter: 'Blocked only',
        pageOnly: 'Filter applies to this page only.',
        empty: 'No matching work on this page.',
        emptyAll: 'No open work on this page.',
        reset: 'Show all',
        more: 'More work is on the next page.',
        cancelled: 'Cancelled',
        error: 'Unable to load the report. Ask for a fresh report in this chat.',
        project: 'Project',
        owner: 'Owner',
        due: 'Due',
        progress: 'Progress',
        blocker: 'Why it is blocked',
        waiting: 'Waiting on',
        holding: 'Holding up',
        next: 'Next step',
        unassigned: 'Unassigned',
        noProject: 'No project',
        noTitle: 'Untitled task',
        confirm: 'Confirm progress.',
        blocked: 'Blocked',
        overdue: 'Overdue',
        inProgress: 'In progress',
        todo: 'Not started',
        done: 'Done',
        noDate: 'No deadline',
        loading: 'Loading report…',
        shown: 'shown',
      }

  return String.raw`<!doctype html><html lang="${locale}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light dark"><title>TOPBXB</title><link rel="icon" href="data:,"><style>
:root{color-scheme:light dark;--base:#f6faf8;--paper:#fff;--wash:#eef5f2;--line:#dce8e1;--border:#a9beb2;--ink:#17221f;--muted:#5b7066;--accent:#087451;--soft:#ddf3e8;--press:#05523a;--danger:#b42318;--warning:#956000;--focus:#a46a00;--hit:44px;--r:12px;--rs:8px;--space:16px;font:15px/1.5 system-ui,-apple-system,"Segoe UI",sans-serif}
*{box-sizing:border-box}[hidden]{display:none!important}body{margin:0;background:var(--base);color:var(--ink)}main{width:min(100%,720px);margin:0 auto;padding:20px 16px 28px}.masthead{padding:4px 0 18px;border-bottom:1px solid var(--line)}.eyebrow{color:var(--muted);font-size:.72rem;font-weight:700;letter-spacing:.1em;text-transform:uppercase}.heading-row{margin-top:6px;overflow-wrap:anywhere}h1{font-size:clamp(1.3rem,5vw,1.7rem);letter-spacing:-.03em;line-height:1.25;margin:0}.summary{color:var(--muted);margin:8px 0 0;overflow-wrap:anywhere}.page-badge,.status{display:inline-flex;align-items:center;min-height:28px;padding:4px 9px;border-radius:999px;background:var(--soft);color:var(--accent);font-size:.75rem;font-weight:700;white-space:nowrap}.toolbar{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:14px 0;flex-wrap:wrap}.filter{display:flex;align-items:center;gap:0;min-height:var(--hit);padding:0 12px 0 0;border:1px solid var(--border);border-radius:var(--rs);cursor:pointer;font-weight:650}.filter input{appearance:none;display:grid;place-items:center;width:var(--hit);height:var(--hit);margin:0;cursor:pointer}.filter input:before{content:"";border:1.5px solid var(--muted);width:20px;height:20px;border-radius:5px;background:var(--paper);font:700 15px/20px system-ui;text-align:center}.filter input:checked:before{content:"✓";background:var(--accent);border-color:var(--accent);color:var(--paper)}.filter-note{width:100%;color:var(--muted);font-size:.78rem}.item{display:grid;gap:12px;padding:16px 0;border-top:1px solid var(--line)}.item:first-child{border-top:0}.item-head{display:flex;align-items:start;justify-content:space-between;gap:12px}.project{color:var(--muted);font-size:.77rem;font-weight:700;margin:0 0 3px;overflow-wrap:anywhere}.task-title{font-size:1rem;line-height:1.35;margin:0;overflow-wrap:anywhere}.status.blocked,.status.overdue{background:color-mix(in srgb,var(--warning) 15%,var(--base));color:var(--warning)}.status.done{opacity:.72}.meta{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin:0}.meta div{min-width:0}.meta dt{color:var(--muted);font-size:.7rem}.meta dd{font-size:.84rem;font-weight:600;margin:2px 0 0;overflow-wrap:anywhere}.reason,.related,.next{margin:0;padding:10px 12px;border-radius:var(--rs);overflow-wrap:anywhere}.reason{border-left:3px solid var(--warning);background:color-mix(in srgb,var(--warning) 9%,var(--base))}.related{background:var(--wash);color:var(--muted)}.next{background:var(--soft);color:var(--ink)}.reason strong,.related strong,.next strong{display:block;color:inherit;font-size:.72rem;letter-spacing:.02em;text-transform:uppercase}.status-group{display:grid;gap:4px;justify-items:end}.item-head>div:first-child{min-width:0}progress{display:block;width:100%;height:5px;accent-color:var(--accent);border:0;border-radius:99px;overflow:hidden}progress::-webkit-progress-bar{background:var(--line)}progress::-webkit-progress-value{background:var(--accent)}.empty{padding:36px 12px;text-align:center;border:1px dashed var(--border);border-radius:var(--r);color:var(--muted)}.empty h2{color:var(--ink);font-size:1rem;margin:0 0 6px}.empty p{margin:0}.empty button{margin-top:16px}.footer{border-top:1px solid var(--line);padding-top:12px;color:var(--muted);font-size:.75rem;overflow-wrap:anywhere}.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}button{min-height:var(--hit);padding:8px 14px;border:1px solid var(--border);border-radius:var(--rs);background:var(--paper);color:var(--ink);font:inherit;font-weight:700;cursor:pointer}button:hover{background:var(--wash)}:focus-visible{outline:3px solid var(--focus);outline-offset:2px}@media(max-width:420px){main{padding-inline:12px}.meta{grid-template-columns:minmax(0,1fr) minmax(0,1.3fr) auto}.toolbar{gap:8px}.filter{font-size:.9rem}.item-head{gap:6px}}@media(prefers-color-scheme:dark){:root{--base:#0e1714;--paper:#17231e;--wash:#13211b;--line:#2c4438;--border:#537363;--ink:#eff9f4;--muted:#b0c4ba;--accent:#75deb6;--soft:#244b3e;--press:#8af1c9;--danger:#ffaca1;--warning:#ffcd84;--focus:#ffcd84}}@media(prefers-reduced-motion:reduce){*{scroll-behavior:auto}}
</style></head><body><main id="card" aria-labelledby="heading"><header class="masthead"><div class="eyebrow">${copy.eyebrow}</div><div class="heading-row"><div><h1 id="heading">${copy.title}</h1><p id="summary" class="summary" role="status"></p></div></div></header><section class="toolbar" aria-label="${vi ? 'Bộ lọc báo cáo' : 'Report filters'}"><label class="filter"><input id="blocked-only" type="checkbox"><span>${copy.filter}</span></label><span id="page-badge" class="page-badge" aria-live="polite" hidden></span><span id="filter-note" hidden class="filter-note">${copy.pageOnly}</span></section><section id="items" aria-live="polite"><div class="empty loading">${copy.loading}</div></section><footer id="footer" class="footer" hidden></footer></main><script>(()=>{
'use strict'
const vi=${JSON.stringify(vi)},labels=${JSON.stringify(copy)}
const items=document.querySelector('#items'),summary=document.querySelector('#summary'),footer=document.querySelector('#footer'),badge=document.querySelector('#page-badge'),filter=document.querySelector('#blocked-only')
let rows=[],hasNext=false,reportSummary=''
const text=(tag,value,className)=>{const node=document.createElement(tag);if(className)node.className=className;if(value!==undefined&&value!==null)node.textContent=String(value);return node}
const listText=(links)=>{if(!Array.isArray(links)||!links.length)return '';const first=links.slice(0,2).map(link=>[link.title,link.assignee_name].filter(Boolean).join(' · ')).join('; ');return first+(links.length>2?' +'+(links.length-2):'')}
function dateLabel(row){
 const zone=typeof row.timezone==='string'&&row.timezone?row.timezone:'Asia/Ho_Chi_Minh',lang=vi?'vi-VN':'en-GB'
 if(row.due_at){try{return new Intl.DateTimeFormat(lang,{timeZone:zone,day:'numeric',month:vi?'numeric':'short',year:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date(row.due_at))}catch{return String(row.due_at)}}
 if(row.due_date){const parts=String(row.due_date).split('-');if(parts.length===3&&parts[0].length===4&&parts[1].length===2&&parts[2].length===2){const year=Number(parts[0]),month=Number(parts[1]),day=Number(parts[2]);if(Number.isInteger(year)&&Number.isInteger(month)&&Number.isInteger(day))return new Intl.DateTimeFormat(lang,{timeZone:'UTC',day:'numeric',month:vi?'numeric':'short',year:'numeric'}).format(new Date(Date.UTC(year,month-1,day,12)))}return String(row.due_date)}
 return labels.noDate
}
function owner(row){return row.owner_label||row.assignee_name||labels.unassigned}
function state(row){if(row.status==='cancelled')return [labels.cancelled,'done'];if(row.status==='blocked'||row.blocker)return [labels.blocked,'blocked'];if(row.overdue)return [labels.overdue,'overdue'];if(row.status==='done')return [labels.done,'done'];if(row.status==='in_progress')return [labels.inProgress,'in_progress'];return [labels.todo,'todo']}
function card(row){
 const article=text('article',undefined,'item'),head=text('div',undefined,'item-head'),copy=text('div'),status=state(row)
 copy.append(text('p',row.project_name||labels.noProject,'project'),text('h2',row.title||labels.noTitle,'task-title'));const tags=text('div',undefined,'status-group')
 tags.append(text('span',status[0],'status '+status[1]))
 if(row.overdue&&status[1]==='blocked')tags.append(text('span',labels.overdue,'status overdue'))
 head.append(copy,tags);article.append(head)
 const hasProgress=row.progress!==null&&row.progress!==undefined&&row.progress!==''&&Number.isFinite(Number(row.progress)),meta=text('dl','', 'meta');[['owner',labels.owner,owner(row)],['due',labels.due,dateLabel(row)],['progress',labels.progress,hasProgress?Math.max(0,Math.min(100,Math.round(Number(row.progress))))+'%':'—']].forEach(([,label,value])=>{const cell=text('div'),dt=text('dt',label),dd=text('dd',value);cell.append(dt,dd);meta.append(cell)});article.append(meta)
 if(hasProgress){const bar=document.createElement('progress');bar.max=100;bar.value=Math.max(0,Math.min(100,Number(row.progress)));bar.textContent=bar.value+'%';bar.setAttribute('aria-label',labels.progress);article.append(bar)}
 if(row.blocker){const reason=text('p',undefined,'reason');reason.append(text('strong',labels.blocker),text('span',' '+row.blocker));article.append(reason)}
 const waiting=listText(row.waiting_on),holding=listText(row.blocking);if(waiting){const related=text('p',undefined,'related');related.append(text('strong',labels.waiting),text('span',' '+waiting));article.append(related)}if(holding){const related=text('p',undefined,'related');related.append(text('strong',labels.holding),text('span',' '+holding));article.append(related)}
 if(status[1]!=='done'){const next=text('p',undefined,'next');next.append(text('strong',labels.next),text('span',' '+(row.next_step||labels.confirm)));article.append(next)}
 return article
}
function draw(){
 const blockedOnly=filter.checked,shown=rows.filter(row=>!blockedOnly||(row.blocker||row.status==='blocked'));items.replaceChildren();summary.textContent=reportSummary;badge.hidden=!rows.length;badge.textContent=shown.length+' '+labels.shown;footer.hidden=!hasNext;footer.textContent=hasNext?labels.more:''
 document.querySelector('#filter-note').hidden=!hasNext||!rows.length;filter.disabled=!rows.length
 if(!shown.length){const empty=text('div',undefined,'empty');empty.append(text('h2',rows.length?labels.empty:labels.emptyAll));if(rows.length&&blockedOnly){const reset=document.createElement('button');reset.type='button';reset.textContent=labels.reset;reset.addEventListener('click',()=>{filter.checked=false;draw()});empty.append(reset)}items.append(empty);return}shown.forEach(row=>items.append(card(row)))
}
filter.addEventListener('change',draw)
const send=message=>parent.postMessage({jsonrpc:'2.0',...message},'*')
addEventListener('message',event=>{
 if(event.source!==parent||event.data?.jsonrpc!=='2.0')return
 if(event.data.id===1&&event.data.result)send({method:'ui/notifications/initialized',params:{}})
 if(event.data.method!=='ui/notifications/tool-result')return
 const params=event.data.params,data=params?.structuredContent
 const valid=!params?.isError&&Array.isArray(data?.items)
 rows=valid?data.items:[]
 hasNext=valid&&Boolean(data.next_cursor)
 reportSummary=valid&&typeof data.summary==='string'?data.summary:''
 document.querySelector('#heading').textContent=valid&&data.name?data.name:labels.title
 draw()
 if(!valid)items.replaceChildren(text('p',labels.error,'empty'))
})
send({id:1,method:'ui/initialize',params:{protocolVersion:'2026-01-26',appInfo:{name:'TOPBXB',version:'0.11.0'},appCapabilities:{}}})
})()</script></body></html>`
}
