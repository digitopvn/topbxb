// Shared building blocks for every workspace page. They create DOM nodes, so names and notes stay text.
export const kit = String.raw`
const uiTints=['#7e22ce','#0f766e','#0369a1','#a3470a','#be185d','#3f6212','#4338ca','#b91c1c']
function uiAvatar(name,size=28){
  const words=String(name||'').trim().split(/\s+/).filter(Boolean)
  const letters=(words.length>1?[words[0],words.at(-1)]:words).map(w=>w.match(/[\p{L}\p{N}]/u)?.[0]||'').join('').toLocaleUpperCase()
  const el=node('span',null,'ui-avatar')
  // Initials decorate the name beside them, so they stay out of copied text and spoken names.
  el.dataset.letters=letters||'–'
  let sum=0
  for(const char of String(name||''))sum=Math.imul(sum^char.codePointAt(0),16777619)>>>0
  if(letters)el.style.setProperty('--tint',uiTints[(sum>>>13)%uiTints.length])
  el.style.setProperty('--size',size+'px')
  el.setAttribute('aria-hidden','true')
  return el
}
// The spoken name repeats the visible text in order, so voice control and screen readers agree with the screen.
function uiNamed(el,...more){
  const read=n=>n.nodeType===3?[n.data.trim()]:n.nodeType===1&&n.getAttribute('aria-hidden')!=='true'?[...n.childNodes].flatMap(read):[]
  el.setAttribute('aria-label',[...[...el.childNodes].flatMap(read),...more].filter(Boolean).join(', '))
  return el
}
function uiPerson(name,empty=t('Chưa giao','Unassigned')){
  return group('ui-person',uiAvatar(name,24),node('span',name||empty,name?'':'muted'))
}
// Tones: '' neutral, green, amber, red, blue. Text always carries the meaning.
function uiChip(text,tone='',symbol){
  const el=node('span',null,'ui-chip '+tone)
  el.append(symbol?icon(symbol):node('i'),node('span',text))
  return el
}
const uiStatusTone={todo:'',in_progress:'green',blocked:'red',done:'green',cancelled:''}
function uiStatus(status,overdue){
  return overdue&&status!=='blocked'?uiChip(t('Quá hạn','Overdue'),'amber'):uiChip(statuses[status],uiStatusTone[status],status==='done'?'check':undefined)
}
// Replace the plain page title with an eyebrow, title, sentence and actions.
function uiHead(top,{title,eyebrow,text,actions=[]}={}){
  const heading=top.querySelector('h1')
  if(title)heading.textContent=title
  const copy=heading.parentElement
  copy.querySelector('.ui-eyebrow')?.remove();copy.querySelector('.ui-lead')?.remove()
  if(eyebrow)copy.prepend(node('span',eyebrow,'ui-eyebrow'))
  if(text){const lead=node('p',null,'ui-lead');lead.append(...[text].flat());copy.append(lead)}
  if(actions.filter(Boolean).length)top.append(group('ui-actions',...actions))
  return top
}
function uiCard(title,{right,flush=false,level='h2'}={},...children){
  const head=title&&group('ui-card-head',title instanceof Node?title:node(level,title),right&&group('ui-card-right',...[right].flat()))
  const el=group('ui-card'+(flush?' flush':''),head,...children)
  return el
}
function uiTabs(options,active,change,label){
  const el=group('ui-tabs',...options.filter(Boolean).map(([key,text,count])=>{
    const tab=button(text,()=>change(key))
    tab.id='tab-'+key
    if(count!=null)tab.append(' ',node('small',count))
    if(key===active)tab.setAttribute('aria-current','true')
    return tab
  }))
  el.setAttribute('role','group');if(label)el.setAttribute('aria-label',label)
  return el
}
function uiSeg(options,active,change,label,id='seg'){
  const el=group('ui-seg',...options.filter(Boolean).map(([key,text,symbol])=>{
    const option=button('',()=>change(key))
    option.id=id+'-'+key
    if(symbol)option.append(icon(symbol))
    option.append(node('span',text))
    option.setAttribute('aria-pressed',String(key===active))
    return option
  }))
  el.setAttribute('role','group');el.setAttribute('aria-label',label)
  return el
}
function uiMetric(label,value,hint,{tone='',pressed,onclick,id}={}){
  const el=onclick?button('',onclick,'ui-metric '+tone):group('ui-metric '+tone)
  if(id)el.id=id
  if(pressed!=null)el.setAttribute('aria-pressed',String(pressed))
  el.append(node('span',label),node('strong',value))
  if(hint)el.append(node('small',hint))
  return el
}
const uiMetrics=(...items)=>group('ui-metrics',...items)
function uiBar(percent,tone='',label){
  const track=node('span',null,'ui-bar '+tone),fill=node('span')
  const value=Math.max(0,Math.min(100,Math.round(percent||0)))
  fill.style.width=value+'%';track.append(fill)
  if(label){track.setAttribute('role','img');track.setAttribute('aria-label',label+' · '+value+'%')}else track.setAttribute('aria-hidden','true')
  return track
}
function uiToggle(on,label,change){
  const el=button('',change,'ui-toggle')
  el.setAttribute('role','switch');el.setAttribute('aria-checked',String(!!on));el.setAttribute('aria-label',label)
  el.append(node('span'))
  return el
}
function uiNote(tone,title,text,...actions){
  const el=group('ui-note '+tone,icon({amber:'alert',red:'block',green:'check',blue:'info'}[tone]||'info'),
    group('ui-note-copy',title&&node('strong',title),text instanceof Node?text:text&&node('span',text)),
    actions.filter(Boolean).length&&group('ui-actions',...actions))
  if(tone==='red'||tone==='amber')el.setAttribute('role','status')
  return el
}
function uiSteps(items,active){
  const list=node('ol',null,'ui-steps')
  items.forEach((text,i)=>{
    const item=node('li',null,i<active?'done':i===active?'now':'')
    if(i===active)item.setAttribute('aria-current','step')
    const mark=node('span',i<active?null:i+1,'ui-step')
    if(i<active)mark.append(icon('check'))
    item.append(mark,node('strong',text));list.append(item)
  })
  return list
}
function uiEmpty(symbol,title,text,...actions){
  return group('ui-card ui-empty',group('ui-mark',icon(symbol)),node('h2',title),text&&node('p',text),
    actions.filter(Boolean).length&&group('ui-actions',...actions))
}
// A number or an amount never breaks across lines.
const uiFigure=text=>/^[^\p{L}]{1,24}$/u.test(text)?'ui-figure':''
// Two-line cell: a strong first line and a muted second line.
function uiTwo(first,second){
  return group('ui-two',first instanceof Node?first:node('strong',first),second instanceof Node?second:second&&node('small',second))
}
// rows: {cells:[text|Node], open?:fn, href?:string, label?:string, id?:string, tone?:string}
// The first cell opens the record. The whole row is a pointer target, other controls stay usable.
function uiTable(columns,rows,widths,label){
  // Fixed minimums, gaps and padding tell how much room the columns need before they turn into cards.
  const need=[...widths.matchAll(/(\d+)px/g)].reduce((sum,m)=>sum+ +m[1],14*(columns.length-1)+36)
  const table=group('ui-table'+(columns.length>5?' wide':need>690?' fit':need>600||columns.length===5?' mid':''))
  table.setAttribute('role','table');if(label)table.setAttribute('aria-label',label)
  table.style.setProperty('--cols',widths)
  const head=group('ui-tr ui-th',...columns.map(text=>{const cell=node('span',text||null);if(!text)cell.append(node('span',t('Thao tác','Actions'),'sr-only'));cell.setAttribute('role','columnheader');return cell}))
  head.setAttribute('role','row');table.append(head)
  for(const row of rows.filter(Boolean)){
    const line=group('ui-tr '+(row.tone||''),...row.cells.map((value,i)=>{
      const cell=node('div',null,'ui-td');cell.setAttribute('role','cell')
      if(columns[i])cell.dataset.label=columns[i]
      let content=value instanceof Node?value:value!=null&&value!==''?node('span',value):null
      if(content&&!content.childElementCount&&uiFigure(content.textContent))content.classList.add('ui-figure')
      if(i===0&&(row.open||row.href)&&content){
        const opener=row.href?link('',row.href):button('',row.open)
        opener.className='ui-row-open';opener.append(content)
        uiNamed(opener,row.label&&!content.textContent.includes(row.label)&&row.label)
        if(row.id)opener.id=row.id
        content=opener
      }
      if(content)cell.append(content)
      // A label with nothing beside it is noise once a row becomes a card.
      if(!content||value==='—')cell.classList.add(content?'none':'blank')
      return cell
    }))
    line.setAttribute('role','row')
    if(row.open||row.href)line.classList.add('can-open')
    table.append(line)
  }
  return table
}
// A menu of the actions allowed on one card. Escape and outside presses close it.
function uiMenu(label,items){
  const details=node('details',null,'ui-menu'),summary=node('summary')
  summary.append(icon('dots'));summary.setAttribute('aria-label',label);summary.title=label
  const panel=group('ui-menu-list',...items.filter(Boolean).map(([text,run,tone])=>button(text,()=>{details.open=false;summary.focus();run()},tone||'')))
  // The top layer keeps the list whole inside scrolling boards and clipped cards.
  panel.popover='manual'
  details.append(summary,panel)
  details.addEventListener('toggle',()=>{
    if(!details.open){if(panel.matches(':popover-open'))panel.hidePopover();return}
    if(!details.isConnected)return
    panel.showPopover()
    const at=summary.getBoundingClientRect(),size=panel.getBoundingClientRect(),room=innerHeight-at.bottom-8
    panel.style.left=Math.max(8,Math.min(at.right-size.width,innerWidth-size.width-8))+'px'
    panel.style.top=Math.max(8,size.height>room?Math.max(at.top-size.height-4,innerHeight-size.height-8>at.bottom?at.bottom+4:8):at.bottom+4)+'px'
  })
  details.addEventListener('keydown',e=>{if(e.key==='Escape'&&details.open){e.preventDefault();e.stopPropagation();details.open=false;summary.focus()}})
  details.addEventListener('focusout',e=>{if(e.relatedTarget&&!details.contains(e.relatedTarget))details.open=false})
  return details
}
document.addEventListener('pointerdown',e=>{for(const menu of document.querySelectorAll('.ui-menu[open]'))if(!menu.contains(e.target))menu.open=false})
document.addEventListener('scroll',e=>{for(const menu of document.querySelectorAll('.ui-menu[open]'))if(!menu.contains(e.target)||e.target===document)menu.open=false},true)
// Columns with drag, a Space/arrow/Enter keyboard path and per-card menus supplied by the caller.
// columns:[{key,head:Node[],items,foot?:Node,accepts?:boolean}], options:{id,name,card,canMove,move,label}
// move reports its own result through notice, because a move can also open a form first.
function uiBoard(columns,{id,name,card,canMove,move,label}){
  const board=group('ui-board'),live=node('p',null,'sr-only')
  live.setAttribute('role','status')
  board.setAttribute('role','group');board.setAttribute('aria-label',label)
  let held=null,target=null
  const lanes=new Map()
  function mark(key){for(const [k,lane] of lanes)lane.classList.toggle('over',k===key)}
  function release(text){
    held?.el.classList.remove('held');held?.grip.setAttribute('aria-pressed','false')
    held=null;target=null;mark(null);live.textContent=text||''
  }
  async function drop(item,from,to,el){
    release()
    if(to===from||!canMove(item,to))return
    el.setAttribute('aria-busy','true')
    try{await move(item,to)}catch(err){notice(err.message,'error')}finally{el.removeAttribute('aria-busy')}
  }
  for(const column of columns){
    const lane=node('section',null,'ui-lane');lane.dataset.key=column.key
    lane.append(group('ui-lane-head',...column.head))
    lane.setAttribute('aria-label',column.title)
    for(const item of column.items){
      const el=group('ui-tile',card(item))
      if(columns.some(c=>c.key!==column.key&&c.accepts!==false&&canMove(item,c.key))){
        el.draggable=true
        const grip=button('',()=>{},'ui-grip')
        grip.append(icon('board'));grip.id='grip-'+id(item)
        grip.setAttribute('aria-pressed','false')
        grip.setAttribute('aria-label',t('Chuyển cột bằng bàn phím: ','Move with the keyboard: ')+name(item))
        grip.onclick=()=>{
          if(held){release(t('Đã hủy.','Cancelled.'));return}
          held={item,el,grip,from:column.key};target=column.key
          el.classList.add('held');grip.setAttribute('aria-pressed','true');mark(target)
          live.textContent=t('Đã nhặt. Dùng mũi tên trái phải để chọn cột, Enter để thả, Esc để hủy.','Picked up. Use the left and right arrows, Enter to drop, Escape to cancel.')
        }
        grip.onkeydown=e=>{
          if(!held||held.el!==el)return
          const keys=columns.filter(c=>c.key===column.key||c.accepts!==false&&canMove(item,c.key)).map(c=>c.key)
          if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
            e.preventDefault()
            target=keys[(keys.indexOf(target)+(e.key==='ArrowRight'?1:-1)+keys.length)%keys.length]
            mark(target);lanes.get(target).scrollIntoView({block:'nearest',inline:'nearest'})
            live.textContent=columns.find(c=>c.key===target).title
          }else if(e.key==='Enter'){e.preventDefault();drop(item,column.key,target,el)}
          else if(e.key==='Escape'){e.preventDefault();e.stopPropagation();release(t('Đã hủy.','Cancelled.'))}
        }
        grip.onblur=()=>{if(held?.el===el)release()}
        el.ondragstart=e=>{held={item,el,grip,from:column.key};e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',name(item));el.classList.add('held')}
        el.ondragend=()=>release()
        el.append(grip)
      }
      lane.append(el)
    }
    if(!column.items.length)lane.append(node('p',column.empty||t('Chưa có mục nào','Nothing here'),'ui-lane-empty'))
    if(column.foot)lane.append(column.foot)
    lane.ondragover=e=>{if(held&&column.accepts!==false&&column.key!==held.from&&canMove(held.item,column.key)){e.preventDefault();mark(column.key)}}
    lane.ondragleave=e=>{if(!lane.contains(e.relatedTarget))lane.classList.remove('over')}
    lane.ondrop=e=>{if(!held)return;e.preventDefault();const {item,from,el}=held;drop(item,from,column.key,el)}
    lanes.set(column.key,lane);board.append(lane)
  }
  board.append(live)
  return board
}
`
// Below this width a table of that size shows each record as a small card with labels.
const tableCards = (size: 'mid' | 'fit' | 'wide', width: number) => String.raw`@container table (width < ${width}px){
 .ui-table.${size}>.ui-th{display:none}
 .ui-table.${size}>.ui-tr{grid-template-columns:repeat(auto-fit,minmax(128px,1fr));gap:10px 16px;align-items:start}
 .ui-table.${size} .ui-td:is(:first-child,:has(>:is(.ui-actions,.sl-row-actions,.crm-act))){grid-column:1/-1}.ui-table.${size} .ui-td:is(.blank,.none){display:none}
 .ui-table.${size} .ui-td:not(:first-child)[data-label]:before{content:attr(data-label);display:block;margin-bottom:3px;color:var(--muted);font-size:.7813rem}
 .ui-table.${size}>.ui-tr:has(>.ui-td:last-child>.ui-menu)>.ui-td:first-child{padding-inline-end:48px}.ui-table.${size} .ui-td:last-child:has(>.ui-menu){position:absolute;top:10px;right:10px}
 .ui-table.${size} .ui-td>:is(.ui-actions,.sl-row-actions,.crm-act){justify-content:flex-start}.ui-table.${size} .ui-td>select{padding-inline:10px 26px}
}
`

export const kitStyles = String.raw`
.ui-avatar{--size:28px;display:inline-grid;place-items:center;flex:none;width:var(--size);height:var(--size);border-radius:50%;
  background:var(--tint,var(--wash));color:#fff;font-size:calc(var(--size)*.38);font-weight:700;line-height:1;letter-spacing:-.01em}
.ui-avatar:before{content:attr(data-letters)}
.ui-avatar:not([style*=tint]){color:var(--muted)}
.ui-person{display:flex;align-items:center;gap:var(--s2);min-width:0;font-size:.8125rem}
.ui-person>span:last-child{min-width:0;overflow-wrap:anywhere}
.ui-chip{display:inline-flex;align-items:center;gap:6px;width:fit-content;min-width:0;max-width:100%;padding:3px 10px;border-radius:999px;background:var(--wash);color:var(--muted);
  font-size:.7813rem;font-weight:600;line-height:1.45}
.ui-chip>span{min-width:0;overflow-wrap:break-word}
.ui-chip i{width:7px;height:7px;border-radius:50%;background:currentColor;flex:none}
.ui-chip .ui-icon{width:14px;height:14px}
.ui-chip.green{background:var(--soft);color:var(--accent)}.ui-chip.amber{background:var(--warnsoft);color:var(--warning)}
.ui-chip.red{background:var(--dangersoft);color:var(--danger)}.ui-chip.blue{background:var(--infosoft);color:var(--info)}
.ui-eyebrow{font-size:.7188rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.ui-lead{font-size:.9375rem;color:var(--muted);max-width:76ch;text-wrap:pretty}.ui-lead b{color:var(--ink);font-weight:700}.ui-lead b.red{color:var(--danger)}
.ui-actions{display:flex;flex-wrap:wrap;align-items:center;gap:10px}
.top>.ui-actions{margin-left:auto}
.ui-card{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:var(--s3);padding:18px 20px;min-width:0;background:var(--paper);border:1px solid var(--line);
  border-radius:var(--radius);box-shadow:var(--shadow)}
.ui-card.flush{padding:0;gap:0;overflow:clip}
.ui-card.flush>.ui-card-head{padding:16px 18px}
.ui-card-head{display:flex;align-items:center;flex-wrap:wrap;gap:var(--s2) var(--s3);min-width:0}
.ui-card-head :is(h2,h3){font-size:1.0625rem;font-weight:700;letter-spacing:-.01em}
.ui-card-right{display:flex;align-items:center;flex-wrap:wrap;gap:var(--s2);margin-left:auto}
.ui-card-right a{min-height:36px;font-size:.8125rem}
.ui-tabs{display:flex;gap:4px;border-bottom:1px solid var(--line);overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain}
.ui-tabs button{flex:none;border:0;border-radius:var(--radius-sm) var(--radius-sm) 0 0;background:transparent;color:var(--muted);font-size:.875rem;font-weight:550;padding:0 14px;white-space:nowrap}
.ui-tabs button small{margin-left:6px;padding:1px 7px;border-radius:999px;background:var(--wash)}
.ui-tabs button[aria-current=true]{color:var(--ink);font-weight:700;box-shadow:inset 0 -2.5px 0 var(--accent)}
.ui-tabs button:focus-visible{outline-offset:-3px}
.ui-seg{display:inline-flex;gap:2px;padding:3px;border-radius:11px;background:var(--wash);max-width:100%;overflow-x:auto;scrollbar-width:none}
.ui-seg button{display:flex;align-items:center;gap:6px;flex:none;min-height:38px;padding:0 12px;border:0;border-radius:9px;background:transparent;color:var(--muted);font-size:.8125rem;white-space:nowrap}
.ui-seg .ui-icon{width:15px;height:15px}
.ui-seg button[aria-pressed=true]{background:var(--paper);color:var(--accent);box-shadow:var(--shadow)}
.ui-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:14px}
/* Four cards read as one row or two pairs, never three and one. */
.ui-metrics:where(:has(>:nth-child(4):last-child)){grid-template-columns:repeat(4,minmax(0,1fr))}
@media(max-width:1100px){.ui-metrics:where(:has(>:nth-child(4):last-child)){grid-template-columns:repeat(2,minmax(0,1fr))}}
.ui-metric{display:flex;flex-direction:column;align-items:flex-start;gap:4px;text-align:left;min-width:0;padding:14px 16px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--paper);box-shadow:var(--shadow);font-weight:400}
.ui-metric>span{font-size:.7813rem;font-weight:600;color:var(--muted)}
.ui-metric>strong{font-size:clamp(1.25rem,1.9vw,1.75rem);font-weight:800;line-height:1.2;letter-spacing:-.03em;overflow-wrap:anywhere}
.ui-metric>small{display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden;max-width:100%;overflow-wrap:anywhere;font-size:.7813rem}
.ui-metric.red>strong{color:var(--danger)}.ui-metric.amber>strong{color:var(--warning)}.ui-metric.green>strong{color:var(--accent)}
.ui-metric[aria-pressed=true]{border-color:var(--accent);background:var(--soft);box-shadow:inset 0 0 0 .5px var(--accent)}
.ui-metric.red[aria-pressed=true]{border-color:var(--danger);background:var(--dangersoft)}.ui-metric.amber[aria-pressed=true]{border-color:var(--warning);background:var(--warnsoft)}
.ui-bar{display:block;flex:1;min-width:40px;height:6px;border-radius:999px;background:var(--wash);overflow:hidden}
.ui-bar>span{display:block;height:100%;border-radius:inherit;background:var(--accent)}
.ui-bar.amber>span{background:var(--warning)}.ui-bar.red>span{background:var(--danger)}.ui-bar.blue>span{background:var(--info)}
.ui-toggle{position:relative;flex:none;width:52px;min-width:52px;padding:0;border:0;background:transparent;display:grid;align-items:center}
.ui-toggle:before{content:'';display:block;height:28px;border-radius:999px;background:var(--border);transition:background var(--time)}
.ui-toggle span{position:absolute;left:3px;width:22px;height:22px;border-radius:50%;background:var(--paper);box-shadow:0 1px 3px #0004;transition:transform var(--time)}
.ui-toggle[aria-checked=true]:before{background:var(--accent)}.ui-toggle[aria-checked=true] span{transform:translateX(24px)}
@media(hover:hover){.ui-toggle:not(:disabled):hover{background:transparent}}
.ui-note:is(.amber,.red){color:var(--ink)}
.ui-note{display:flex;align-items:center;flex-wrap:wrap;gap:10px 12px;padding:12px 14px;border-radius:12px;background:var(--wash);font-size:.8438rem}
.ui-note>.ui-icon{width:18px;height:18px;align-self:flex-start;margin-top:2px}
.ui-note-copy{display:grid;gap:2px;flex:1 1 220px;min-width:0;overflow-wrap:anywhere}
.ui-note-copy strong{font-weight:700}
.ui-note.amber{background:var(--warnsoft)}.ui-note.amber>.ui-icon,.ui-note.amber strong{color:var(--warning)}
.ui-note.red{background:var(--dangersoft)}.ui-note.red>.ui-icon,.ui-note.red strong{color:var(--danger)}
.ui-note.green{background:var(--soft)}.ui-note.green>.ui-icon,.ui-note.green strong{color:var(--accent)}
.ui-note.blue{background:var(--infosoft)}.ui-note.blue>.ui-icon,.ui-note.blue strong{color:var(--info)}
.ui-steps{display:flex;flex-wrap:wrap;gap:10px 28px;margin:0;padding:14px;list-style:none;border-radius:12px;background:var(--wash)}
.ui-steps li{display:flex;align-items:center;gap:10px;color:var(--muted);font-size:.875rem}
.ui-step{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;border:2px solid var(--line);background:var(--paper);font-weight:700;font-size:.8125rem}
.ui-step .ui-icon{width:16px;height:16px;stroke-width:3}
.ui-steps .done{color:var(--ink)}.ui-steps .done .ui-step{background:var(--accent);border-color:var(--accent);color:var(--light)}
.ui-steps .now{color:var(--ink)}.ui-steps .now .ui-step{border-color:var(--accent);color:var(--accent)}
.ui-empty{gap:14px;padding:26px;max-width:720px}
.ui-empty h2{font-size:1.375rem;font-weight:750;letter-spacing:-.02em}.ui-empty p{font-size:.875rem}
.ui-mark{display:grid;place-items:center;width:52px;height:52px;border-radius:14px;background:var(--soft);color:var(--accent)}
.ui-mark .ui-icon{width:24px;height:24px}
.ui-figure{white-space:nowrap}
.ui-two{display:grid;gap:1px;min-width:0}.ui-two strong{font-size:.875rem;font-weight:600}.ui-two small{font-size:.7813rem}
.ui-table{min-width:0;font-size:.8438rem;container:table / inline-size}
.ui-tr{position:relative;display:grid;grid-template-columns:var(--cols);gap:14px;align-items:center;padding:12px 18px;border-top:1px solid var(--line)}
.ui-th{padding-block:10px;background:var(--wash);color:var(--muted);font-size:.75rem;font-weight:700;letter-spacing:.03em}
.ui-td{min-width:0;overflow-wrap:anywhere}
.ui-td :is(button,a,select,summary):not(.ui-row-open){position:relative;z-index:1}
.ui-td button:not(.ui-row-open,.ui-toggle){min-height:38px;font-size:.8125rem;overflow-wrap:normal}
.ui-row-open{display:block;width:100%;min-height:0;padding:0;border:0;background:transparent!important;text-align:left;font-weight:inherit;color:inherit;border-radius:6px}
.ui-row-open:hover{text-decoration:none}
/* A pressed transform would shrink the row-wide target to the first cell. */
.ui-row-open:not(:disabled):active{transform:none}
.ui-row-open:after{content:'';position:absolute;inset:0}
.ui-row-open:focus-visible{position:static;outline:0;box-shadow:none}
.ui-tr:has(.ui-row-open:focus-visible){outline:3px solid var(--focus);outline-offset:-3px}
@media(hover:hover){.ui-tr.can-open:hover{background:color-mix(in srgb,var(--wash) 55%,transparent)}}
.ui-tr.attention{background:color-mix(in srgb,var(--warnsoft) 55%,transparent)}
.ui-menu{position:relative}
.ui-menu>summary{display:grid;place-items:center;width:36px;height:36px;border-radius:9px;cursor:pointer;list-style:none;color:var(--muted)}
.ui-menu>summary::-webkit-details-marker{display:none}.ui-menu>summary:hover{background:var(--wash);color:var(--ink)}
.ui-menu-list:popover-open{position:fixed;inset:auto;margin:0;display:grid;min-width:200px;max-width:calc(100vw - 16px);max-height:calc(100dvh - 16px);overflow:auto;color:var(--ink);padding:6px;border:1px solid var(--line);border-radius:12px;background:var(--paper);box-shadow:var(--elevation)}
.ui-menu-list button{border:0;background:transparent;text-align:left;font-size:.8438rem;font-weight:550}
.ui-menu-list button.red{color:var(--danger)}
.ui-board{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(264px,1fr);gap:14px;overflow-x:auto;overscroll-behavior-x:contain;padding-bottom:6px;align-items:start}
.ui-lane{display:grid;gap:var(--s3);align-content:start;min-width:0;min-height:160px;padding:14px;border-radius:var(--radius-md);background:var(--wash);border:1.5px solid transparent}
.ui-lane.over{border-color:var(--accent);background:var(--soft)}
.ui-lane-head{display:flex;align-items:center;flex-wrap:wrap;gap:8px;min-height:28px;font-size:.8125rem;font-weight:700}
.ui-lane-empty{padding:18px 0;text-align:center}
.ui-tile{position:relative;min-width:0;border:1px solid var(--line);border-radius:14px;background:var(--paper);box-shadow:var(--shadow);transition:border-color var(--time),box-shadow var(--time)}
.ui-tile:hover{border-color:var(--border)}
.ui-tile[draggable=true]{cursor:grab}.ui-tile.held{border-color:var(--accent);box-shadow:var(--elevation);opacity:.85}
.ui-tile[aria-busy=true]{opacity:.6}
.ui-grip{position:absolute;right:6px;bottom:6px;width:36px;min-height:36px;padding:0;display:grid;place-items:center;border:0;background:var(--paper);color:var(--accent);opacity:0;pointer-events:none}
.ui-grip:focus-visible,.ui-grip[aria-pressed=true]{opacity:1;pointer-events:auto}
@media(min-width:761px){${tableCards('mid', 640)}${tableCards('fit', 712)}${tableCards('wide', 860)}}
@media(max-width:760px){
 .top:has(>.ui-actions>[id^=csv-]:only-child){position:relative}.top:has(>.ui-actions>[id^=csv-]:only-child) h1{padding-inline-end:52px}
 .top>.ui-actions:has(>[id^=csv-]:only-child){position:absolute;inset:-6px 0 auto auto;width:auto}.top>.ui-actions>[id^=csv-]:only-child{padding-inline:8px}
 .csv-long{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
 .top>.ui-actions:not(:has(>[id^=csv-]:only-child)){width:100%;margin-left:0}.top>.ui-actions>.ui-seg{width:100%}.top>.ui-actions>.ui-seg button{flex:1;justify-content:center;padding-inline:6px}
 .ui-card-head:has(>.ui-card-right>.ui-seg)>.ui-card-right{width:100%;margin:0}.ui-card-right>.ui-seg{width:100%}.ui-card-right>.ui-seg button{flex:1;justify-content:center}
 .ui-card{padding:16px}.ui-card.flush>.ui-card-head{padding:14px 16px}
 .ui-metrics{grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}.ui-metric{padding:12px}
 .ui-th{display:none}
 .ui-tr{grid-template-columns:minmax(0,1fr) auto;gap:8px 12px;padding:14px 16px}
 .ui-td:first-child{grid-column:1/-1}
 .ui-td:not(:first-child){grid-column:1/-1;display:flex;align-items:center;justify-content:space-between;gap:12px;text-align:right}
 .ui-tr .ui-td:is(.blank,.none){display:none}
 .ui-td:not(:first-child)[data-label]:before{content:attr(data-label);color:var(--muted);font-size:.7813rem;text-align:left;flex:none}
 .ui-td>.ui-two{justify-items:end}.ui-td:first-child .ui-two{justify-items:start}
 .ui-board{grid-auto-columns:minmax(280px,86%);scroll-snap-type:x proximity}.ui-lane{scroll-snap-align:start}
 .ui-seg button{min-height:44px}
}
@media(pointer:coarse){
 .ui-grip{min-width:var(--hit);min-height:var(--hit)}
 .ui-seg button,.ui-td button:not(.ui-row-open,.ui-toggle){min-height:var(--hit)}
 .ui-menu>summary{width:var(--hit);height:var(--hit)}.ui-card-right a{min-height:var(--hit)}
}
@media(forced-colors:active){
 .ui-toggle:before,.ui-bar{border:1px solid ButtonText;box-sizing:border-box}
 .ui-toggle span{forced-color-adjust:none;background:ButtonText}.ui-toggle[aria-checked=true]:before{forced-color-adjust:none;background:Highlight}
 .ui-bar>span{forced-color-adjust:none;background:Highlight}
 .ui-chip,.ui-tile,.ui-lane{border:1px solid CanvasText}
}
`
