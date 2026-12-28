// Pure request handling for Ask Dewee: no DOM, no network, no model. It reads a small documented set of
// sentences, resolves names against records the person already loaded, and describes one typed operation.
export const deweeCore = String.raw`
// Folding keeps the length, so a match in the folded text slices the original with its accents.
const dwFold=value=>String(value??'').normalize('NFC').toLowerCase().replace(/[^\x00-\x7f]/gu,char=>{
  const base=char.normalize('NFD').replace(/\p{M}/gu,'').replace('đ','d')
  return base.length===char.length?base:char
})
const dwWords=value=>dwFold(value).replace(/[^\p{L}\p{N}]+/gu,' ').trim()
const dwIsMe=value=>/^(tôi|toi|mình|em|me|myself|i)$/i.test(String(value).normalize('NFC').trim())
const dwPad=(n,size=2)=>String(n).padStart(size,'0')
const dwShift=(day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10)
const dwMonday=day=>dwShift(day,-((new Date(day).getUTCDay()+6)%7))
function dwReal(y,m,d){
  const key=dwPad(y,4)+'-'+dwPad(m)+'-'+dwPad(d),time=Date.parse(key)
  return Number.isFinite(time)&&new Date(time).toISOString().slice(0,10)===key?key:null
}
// Returns {date,time} for a whole phrase, or null. Never fills in a date the person did not say.
function dwDate(value,today){
  let text=dwFold(value).trim().replace(/^(?:vao|on|the|luc)\s+/,'').replace(/[.,;]+$/,''),time=null
  const clock=text.match(/(?:^|[\s,·]+(?:luc\s+|at\s+)?)(\d{1,2})(?:(?::|h|g)(\d{2})|h|\s?(am|pm))$/)
  if(clock){
    let hour=Number(clock[1])
    if(clock[3]){if(hour<1||hour>12)return null;hour=hour%12+(clock[3]==='pm'?12:0)}
    const minute=Number(clock[2]||0)
    if(hour>23||minute>59)return null
    time=dwPad(hour)+':'+dwPad(minute)
    text=text.slice(0,clock.index).trim()
    if(!text)return null
  }
  const found=date=>date&&{date,time}
  text=text.replace(/^ngay\s+(?=\d)/,'')
  if(/^(hom nay|today)$/.test(text))return found(today)
  if(/^(ngay mai|mai|tomorrow)$/.test(text))return found(dwShift(today,1))
  if(/^(ngay kia|ngay mot|mot|day after tomorrow)$/.test(text))return found(dwShift(today,2))
  if(/^(cuoi thang|cuoi thang nay|end of (the )?month)$/.test(text)){
    const [y,m]=today.split('-').map(Number)
    return found(new Date(Date.UTC(y,m,0)).toISOString().slice(0,10))
  }
  let m=text.match(/^(?:sau\s+)?(\d{1,3})\s+ngay(?:\s+(?:nua|toi))?$/)||text.match(/^in\s+(\d{1,3})\s+days?$/)
  if(m)return found(dwShift(today,Number(m[1])))
  m=text.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/)
  if(m)return found(dwReal(+m[1],+m[2],+m[3]))
  m=text.match(/^(\d{1,2})(?:\s*[/.-]\s*|\s+thang\s+)(\d{1,2})(?:(?:\s*[/.-]\s*|\s+nam\s+)(\d{4}))?$/)
  if(m){
    if(m[3])return found(dwReal(+m[3],+m[2],+m[1]))
    const year=Number(today.slice(0,4)),date=dwReal(year,+m[2],+m[1])
    // Without a year, a date more than half a year back means the coming one.
    return found(date&&date<dwShift(today,-183)?dwReal(year+1,+m[2],+m[1]):date)
  }
  m=text.match(/^(?:(next|this)\s+)?(?:thu\s*(hai|ba|tu|nam|sau|bay|[2-7])|t([2-7])|(chu nhat|cn)|(mon|tues?|wed(?:nes)?|thu(?:rs?)?|fri|sat(?:ur)?|sun)(?:day)?)(?:\s+(tuan sau|tuan toi|tuan nay|next week|this week))?$/)
  if(m){
    const names={hai:0,ba:1,tu:2,nam:3,sau:4,bay:5},english=['mon','tue','wed','thu','fri','sat','sun']
    const index=m[4]?6:m[5]?english.indexOf(m[5].slice(0,3)):m[3]?m[3]-2:names[m[2]]??m[2]-2
    const when=m[1]||m[6]||''
    if(/next|sau|toi/.test(when))return found(dwShift(dwMonday(today),7+index))
    const date=dwShift(dwMonday(today),index)
    if(/this|nay/.test(when))return found(date)
    return found(date>today?date:dwShift(date,7))
  }
  return null
}
function dwParse(value,{today}){
  let raw=String(value??'').normalize('NFC').replace(/\s+/g,' ').trim()
  // Courtesy words carry no instruction.
  for(let before;before!==raw;){
    before=raw
    raw=raw.replace(/[?!.…,]+$/,'').trim()
    const f=dwFold(raw)
    const lead=f.match(/^(?:dewee(?:\s+oi)?|hay|nho ban|giup (?:toi|minh)|cho (?:toi|minh)(?: xem| biet)?|please|can you|could you|show me|tell me)[\s,:]+(?=\S)/)
    if(lead){raw=raw.slice(lead[0].length);continue}
    const tail=f.match(/\s+(?:nhe|nha|a|voi nhe|giup (?:toi|minh)|gium|please|thanks|cam on)$/)
    if(tail)raw=raw.slice(0,tail.index)
  }
  const f=dwFold(raw)
  const take=(re,text=raw)=>{
    const m=new RegExp(re.source,'d').exec(dwFold(text))
    return m&&m.indices.map(at=>at&&text.slice(at[0],at[1]).trim())
  }
  const bare=text=>String(text||'').trim().replace(/^["“”'‘’]+|["“”'‘’:,]+$/g,'').trim()
  const name=text=>{
    const out=bare(text),extra=dwFold(out).match(/^(?:cong viec|viec|the task|task)\s+(?=\S)/)
    return extra?bare(out.slice(extra[0].length)):out
  }
  // Prefer the last separator whose tail reads as a date, so a name may contain the same word.
  const dated=(text,separator)=>{
    for(const m of [...dwFold(text).matchAll(separator)].reverse()){
      const when=dwDate(text.slice(m.index+m[0].length),today)
      if(when)return [text.slice(0,m.index),when]
    }
    return null
  }
  if(!f||/^(?:help|tro giup|huong dan|(?:(?:ban|dewee)\s+)?(?:co the\s+)?(?:lam|giup) duoc (?:nhung\s+)?gi|what can (?:you|dewee) do)$/.test(f))return {type:'help'}
  let m
  // Changes.
  m=take(/^(?:tao|them)\s+(?:mot\s+)?du an(?:\s+moi)?\s*:?\s+(.+)$/)||take(/^(?:create|add)\s+(?:a\s+)?(?:new\s+)?project\s*:?\s+(.+)$/)
  if(m)return {type:'new_project',project:bare(m[1])}
  m=take(/^(?:tao|them)\s+(?:mot\s+)?(?:cong viec|viec|task)(?:\s+moi)?\s*:?\s+(.+)$/)||take(/^(?:create|add)\s+(?:a\s+)?(?:new\s+)?task\s*:?\s+(.+)$/)
  if(m){
    const out={type:'create'}
    let rest=m[1]
    for(let turn=0;turn<3;turn++){
      const due=!out.due&&dated(rest,/\s*,?\s+(?:han chot|han|truoc|due on|due|by)\s+/g)
      if(due){[rest,out.due]=due;continue}
      const who=!out.person&&take(/^(.*\S)\s*,?\s+(?:giao cho|assigned to|assign to)\s+(.+)$/,rest)
      if(who){rest=who[1];out.person=name(who[2]);continue}
      const where=!out.project&&(take(/^(.*?\S)\s*,?\s+(?:(?:trong|vao|thuoc|cho)\s+)?du an\s+(.+)$/,rest)||take(/^(.*?\S)\s*,?\s+(?:in|to|for)\s+(?:the\s+)?project\s+(.+)$/,rest))
      if(where){rest=where[1];out.project=name(where[2]);continue}
      break
    }
    out.title=bare(rest)
    return out
  }
  m=take(/^(?:(?:dat|cap nhat|ghi|set|update)\s+)?(?:the\s+)?(?:buoc tiep theo|next step)\s+(?:(?:cua|cho|voi|of|for|with)\s+)?(?:(?:khach hang|khach|customer)\s+)?(.+?)\s*(?::\s*|\s(?:la|thanh|to|is)\s)(.+)$/)
  if(m)return {type:'next_step',customer:name(m[1]),text:m[2]}
  m=take(/^(?:(?:(?:cap nhat|dat|sua|chinh|set|update)\s+)?(?:tien do|progress)\s+(?:(?:cua|of|for)\s+)?|(?:cap nhat|set|update)\s+)(.+?)\s+(?:(?:len|la|dat|toi|den|thanh|duoc|to|at)\s+)?(\d{1,3})\s*(?:%|phan tram|percent)$/)
    ||take(/^(.+?)\s+(?:len|dat|duoc|xong|to|at)\s+(\d{1,3})\s*(?:%|phan tram|percent)$/)
  if(m)return {type:'progress',task:name(m[1]),percent:Number(m[2])}
  m=take(/^(?:danh dau|mark)\s+(.+?)\s+(?:la\s+|as\s+)?(?:dang\s+)?(?:bi\s+)?(?:ket|blocked)(?:\s*(?:\s(?:vi|do|because of|because)\s|[:,-])\s*(.+))?$/)
    ||take(/^block\s+(.+?)(?:\s+(?:because of|because)\s+|:\s*)(.+)$/)||take(/^block\s+(.+)$/)
    ||take(/^(.+?)\s+(?:is\s+)?(?:dang\s+)?(?:bi\s+)?(?:ket|blocked)\s+(?:vi|do|because of|because)\s+(.+)$/)
  if(m&&name(m[1]))return {type:'block',task:name(m[1]),reason:m[2]||''}
  m=take(/^(?:hoan tat|hoan thanh|ket thuc|complete|finish)\s+(.+)$/)||take(/^danh dau\s+(.+?)\s+(?:la\s+)?(?:da\s+)?(?:xong|hoan tat|hoan thanh)$/)
    ||take(/^mark\s+(.+?)\s+(?:as\s+)?(?:done|completed?|finished)$/)||take(/^(.+?)\s+da\s+(?:xong|hoan tat|hoan thanh)$/)
  if(m&&name(m[1])&&!/^(?:viec|cong viec|cac viec)(?: nao)?$/.test(dwFold(m[1])))return {type:'complete',task:name(m[1])}
  const deadline=take(/^(?:doi|chuyen|lui|day|dat|sua|gia)\s+(?:han chot|han|deadline)\s+(?:cua\s+)?(.+)$/)||take(/^(?:move|push|set|change|reschedule)\s+(?:the\s+)?(?:due date|deadline)\s+(?:of|for)\s+(.+)$/)
  m=deadline||take(/^(?:doi|lui|chuyen|move|push|set|change|reschedule)\s+(.+)$/)
  if(m){
    const split=dated(m[1],/\s+(?:sang|den|toi|thanh|la|vao|qua|due to|due|to)\s+/g)
    const clean=text=>name(text.replace(/(?:['’]s)?\s+(?:due date|deadline)$/i,''))
    if(split)return {type:'due',task:clean(split[0]),due:split[1]}
    if(deadline)return {type:'due',task:clean(m[1].replace(/\s+(?:sang|đến|tới|to)(?:\s.*)?$/i,'')),due:null}
  }
  m=take(/^giao\s+cho\s+(.+?)\s+(?:cong viec|viec)\s+(.+)$/)
  if(m)return {type:'assign',task:name(m[2]),person:name(m[1])}
  m=take(/^(?:giao|phan cong)\s+(.+)\s+cho\s+(.+)$/)||take(/^assign\s+(.+)\s+to\s+(.+)$/)
  if(m)return {type:'assign',task:name(m[1]),person:name(m[2])}
  // Questions.
  const mine=/(?:^|\s)(?:tôi|toi|mình|my|mine|i|me)(?:\s|$)/i.test(raw)
  if(/^(?:(?:xem|show)\s+)?(?:lich(?:\s+(?:hen|cua (?:toi|minh)|lam viec))?|cuoc hen|(?:my\s+)?(?:calendar|appointments|schedule))(?:\s+(?:hom nay|ngay mai|tuan nay|tuan sau|tuan toi|(?:for\s+)?(?:today|tomorrow|this week|next week)))?$/.test(f)){
    if(/(?:hom nay|today)$/.test(f))return {type:'calendar',from:today,days:1}
    if(/(?:ngay mai|tomorrow)$/.test(f))return {type:'calendar',from:dwShift(today,1),days:1}
    return {type:'calendar',from:/(?:tuan sau|tuan toi|next week)$/.test(f)?dwShift(dwMonday(today),7):dwMonday(today),days:7}
  }
  if(/\b(?:goi lai|lien he|can goi|cham soc|call back|calling back|follow.?ups?)\b/.test(f)&&/\b(?:khach|nao|customers?|who|tuan|hom nay|week|today)\b|^(?:can |follow.?ups?$)/.test(f))return {type:'callbacks'}
  if(/^(?:(?:xem|show|cac)\s+)?(?:hoa don|cong no|invoices?|khoan phai (?:thu|tra))(?:\s+(?:nao|sap|den han|qua han|can thu|can tra|due|overdue|tuan nay|this week|phai thu|phai tra))*$/.test(f)||/^(?:which|what) invoices\b/.test(f))return {type:'invoices'}
  if(/^(?:ai|who)\b.*\b(?:nhieu viec|ban nhat|qua tai|busiest|most (?:work|tasks)|overloaded)\b/.test(f))return {type:'workload'}
  const scope=()=>{
    const s=take(/(?:^|\s)(?:cua|thuoc|trong|of|for|in|assigned to)\s+(?:(?:du an|project)\s+)?(.+?)(?:\s+(?:nao|dang|bi|da|is|are|hom nay|today|qua han|overdue|blocked|ket)(?:\s.*)?)?$/)
    return s&&!dwIsMe(s[1])?name(s[1]):''
  }
  if(/\b(?:viec|tasks?|work|gi|what|which|overdue|blocked|ket|qua han|tre han)\b/.test(f)){
    if(/\b(?:qua han|tre han|overdue|late)\b/.test(f))return {type:'tasks',focus:'overdue',mine,scope:scope()}
    if(/\b(?:ket|vuong|blocked|stuck)\b/.test(f))return {type:'tasks',focus:'blocked',mine,scope:scope()}
  }
  if(/^(?:tom tat ngay(?: cua (?:toi|minh))?|(?:cong )?viec (?:cua (?:toi|minh) )?hom nay(?: cua (?:toi|minh))?|hom nay(?: (?:toi|minh))?(?: (?:co|can|phai))?(?: lam)?(?: (?:viec )?gi)?|today|my (?:day|tasks today|work today)|what(?:'s| is) (?:due )?today|what do i have today|summari[sz]e my day)$/.test(f))return {type:'tasks',focus:'today',mine:true,scope:''}
  if(mine&&/^(?:(?:cong )?viec cua (?:toi|minh)|my (?:tasks|work)|(?:toi|minh) (?:co|dang) (?:viec gi|lam gi))$/.test(f))return {type:'tasks',focus:'open',mine:true,scope:''}
  m=take(/^(?:tien do|progress)(?:\s+(?:cua|of|for|cac|on))?(?:\s+(?:du an|projects?))?(?:\s+(.+))?$/)||take(/^(?:du an nao|which projects?)\s.*(?:tien do|cham|progress|behind)()$/)||take(/^project progress()$/)
  if(m)return {type:'project_progress',scope:name(m[1])}
  m=take(/^(?:(?:xem|show|list)\s+)?(?:cac\s+)?(?:cong viec|viec|tasks?)\s+(?:cua|trong|thuoc|of|for|in|du an|project)\s+(?:(?:du an|project)\s+)?(.+)$/)||take(/^(.+?)\s+(?:dang\s+)?(?:co viec gi|lam gi)$/)||take(/^what is\s+(.+?)\s+(?:doing|working on)$/)
  if(m){
    const who=m[1].replace(/\s+(?:hôm nay|hom nay|today)$/i,'')
    return {type:'tasks',focus:who===m[1]?'open':'today',mine:dwIsMe(who),scope:dwIsMe(who)?'':name(who)}
  }
  m=take(/^(?:tim|tim kiem|mo|xem|find|search(?: for)?|open)\s+(?:(khach hang|khach|customer|du an|project|cong viec|viec|task)\s+)?(.+)$/)
  if(m){
    const kind={khach:'customers','khach hang':'customers',customer:'customers','du an':'projects',project:'projects'}[dwFold(m[1]||'')]||(m[1]?'tasks':'')
    return {type:'find',kind,name:name(m[2])}
  }
  return {type:'find',kind:'',name:name(raw),bare:true}
}
// The strictest tier with any result wins: same name, then whole words in order, then all words, then a part.
function dwMatch(query,rows,label){
  const q=dwWords(query)
  if(!q)return []
  const list=rows.map(row=>[row,dwWords(label(row))]),parts=q.split(' ')
  const tiers=[
    text=>text===q,text=>(' '+text+' ').includes(' '+q+' '),
    text=>{const words=new Set(text.split(' '));return parts.length>1&&parts.every(p=>words.has(p))},
    text=>q.length>3&&text.includes(q)
  ]
  for(const test of tiers){
    const found=list.filter(([,text])=>test(text)).map(([row])=>row)
    if(found.length)return found
  }
  return []
}
const dwSay=text=>({kind:'say',text})
// Replace one spoken name with one record. Several matches become buttons and nothing is chosen.
function dwPick(intent,slot,rows,{label,hint,none}){
  const known=intent[slot+'_ref']&&rows.find(r=>r.ref===intent[slot+'_ref'])
  if(known)return {row:known}
  const found=dwMatch(intent[slot],rows,label)
  if(found.length===1)return {row:found[0]}
  if(!found.length)return {stop:dwSay(none)}
  return {stop:{kind:'choose',text:t('Có '+found.length+' mục khớp “'+intent[slot]+'”. Bạn muốn nói mục nào?',found.length+' records match “'+intent[slot]+'”. Which one do you mean?'),
    more:Math.max(0,found.length-8),options:found.slice(0,8).map(row=>({label:label(row),hint:hint(row),intent:{...intent,[slot+'_ref']:row.ref}}))}}
}
const dwTaskHint=r=>[r.project_name,r.assignee_name||t('Chưa giao','Unassigned'),statuses[r.status]].filter(Boolean).join(' · ')
const dwChanges=['new_project','create','due','progress','complete','block','assign','next_step']
// A sentence that is exactly the name of a record opens that record, whatever words the name contains.
function dwAsk(text,d){
  const intent=dwParse(text,d),q=dwWords(text)
  const same=!dwChanges.includes(intent.type)&&[...d.tasks.map(r=>r.title),...d.projects.map(r=>r.name),...d.customers.map(r=>r.name)].some(x=>dwWords(x)===q)
  return dwPlan(same?{type:'find',kind:'',name:text}:intent,d)
}
// Decide the next step for a request: say, ask, choose, answer, read or propose. It never writes.
function dwPlan(intent,d){
  if(!dwChanges.includes(intent.type))return dwRead(intent,d)
  if(!d.write)return dwSay(t('Bạn chỉ có quyền xem ở công ty này, nên Dewee không đề xuất thay đổi.','You have view access in this company, so Dewee cannot propose changes.'))
  if(intent.type==='next_step'){
    if(!d.on('customers'))return dwSay(t('Khu vực Khách hàng đang tạm dừng.','Customers are paused for this company.'))
    if(!d.manager)return dwSay(t('Chỉ trưởng nhóm trở lên đổi được bước tiếp theo của khách hàng.','Only team leads and above can change a customer’s next step.'))
    const c=dwPick(intent,'customer',d.customers,{label:r=>r.name,hint:r=>r.owner_name||t('Chưa có người phụ trách','No owner'),
      none:t('Không thấy khách hàng “'+intent.customer+'” trong phạm vi bạn xem được.','No customer you can see matches “'+intent.customer+'”.')})
    return c.stop||{kind:'propose',intent:{...intent,customer_ref:c.row.ref},read:['customers_get',{customer_ref:c.row.ref}]}
  }
  if(intent.type==='new_project'){
    if(!d.manager||!d.on('projects'))return dwSay(t('Bạn chưa thể tạo dự án ở công ty này.','You cannot create projects here.'))
    if(!d.first&&!d.hasTeam&&d.canAddTeam)return {kind:'team_form'}
    if(!d.first&&!d.hasTeam)return dwSay(t('Nhờ chủ công ty hoặc quản trị viên thêm bạn vào nhóm để tạo dự án.','Ask an owner or administrator to add you to a team to create a project.'))
    return {kind:'project_form',args:{name:intent.project,template:''}}
  }
  if(!d.on('tasks')||!d.on('projects'))return dwSay(t('Khu vực Công việc đang tạm dừng.','Tasks are paused for this company.'))
  if(intent.type==='progress'&&intent.percent>100)return dwSay(t('Tiến độ nằm trong khoảng 0 đến 100%.','Progress goes from 0 to 100%.'))
  if(intent.type==='create'&&!d.manager)return dwSay(t('Chỉ trưởng nhóm trở lên tạo được công việc mới.','Only team leads and above can create tasks.'))
  if(intent.person){
    if(dwIsMe(intent.person))intent={...intent,person_ref:d.me}
    const who=dwPick(intent,'person',d.members,{label:r=>r.name,hint:r=>roles[r.role]||r.role,
      none:t('Không thấy đồng nghiệp “'+intent.person+'”.','No teammate matches “'+intent.person+'”.')})
    if(who.stop)return who.stop
    intent={...intent,person_ref:who.row.ref}
  }
  if(intent.type==='create'){
    if(d.first){
      if(intent.project_ref||intent.project&&dwMatch(intent.project,d.projects,r=>r.name).length)
        return dwSay(t('Bạn chỉ có quyền xem dự án này. Để tạo việc trong dự án riêng, hãy gửi lại tên việc mà không kèm tên dự án.','This project is read-only. To start your own project, ask for this task without a project name.'))
      if(intent.due||intent.person_ref&&intent.person_ref!==d.me)
        return dwSay(t('Việc đầu tiên sẽ giao cho bạn và chưa có hạn. Bạn có thể chọn người và hạn sau khi tạo dự án.','Your first task is assigned to you without a deadline. You can change these after creating the project.'))
      return {kind:'project_form',args:{...d.first,name:intent.project||d.first.name,first_task:intent.title}}
    }
    if(!intent.project&&!intent.project_ref){
      if(!d.projects.length)return dwSay(t('Chưa có dự án nào để thêm việc. Hãy tạo dự án ở trang Dự án trước, rồi gửi lại câu này.','There is no project to add the task to yet. Create one on the Projects page first, then send this again.'))
      if(d.projects.length===1)return dwChange(intent,{project_ref:d.projects[0].ref,project_name:d.projects[0].name},d)
      return {kind:'choose',text:t('Thêm “'+intent.title+'” vào dự án nào?','Which project should “'+intent.title+'” go in?'),more:Math.max(0,d.projects.length-8),
        options:d.projects.slice(0,8).map(r=>({label:r.name,hint:r.team_name||'',intent:{...intent,project_ref:r.ref}}))}
    }
    const p=dwPick(intent,'project',d.projects,{label:r=>r.name,hint:r=>r.team_name||'',none:t('Không thấy dự án “'+intent.project+'”.','No project matches “'+intent.project+'”.')})
    return p.stop||dwChange(intent,{project_ref:p.row.ref,project_name:p.row.name},d)
  }
  // Prefer open work. A finished task still gets a plain explanation instead of "not found".
  const open=d.tasks.filter(r=>r.open),rows=!intent.task_ref&&dwMatch(intent.task,open,r=>r.title).length?open:d.tasks
  const target=dwPick(intent,'task',rows,{label:r=>r.title,hint:dwTaskHint,none:t('Không thấy việc “'+intent.task+'” trong phạm vi bạn xem được.','No task you can see matches “'+intent.task+'”.')})
  if(target.stop)return target.stop
  const title=target.row.title
  intent={...intent,task_ref:target.row.ref}
  if(intent.type==='block'&&!intent.reason)return {kind:'missing',text:t('“'+title+'” đang vướng vì sao? Ghi rõ lý do để người khác biết cách gỡ.','Why is “'+title+'” blocked? Say the reason so others can help.'),
    draft:t('Đánh dấu “'+title+'” bị kẹt vì ','Mark “'+title+'” blocked because ')}
  if(intent.type==='due'&&!intent.due)return {kind:'missing',text:t('Dời hạn “'+title+'” sang ngày nào? Ví dụ: thứ 4, 23/12, ngày mai 17:30.','Which date should “'+title+'” move to? For example: Wednesday, 23/12, tomorrow 17:30.'),
    draft:t('Dời hạn “'+title+'” sang ','Move “'+title+'” to ')}
  return {kind:'propose',intent,read:['tasks_get',{task_ref:target.row.ref}]}
}
const dwZoneDay=(at,zone)=>new Date(at).toLocaleDateString('sv-SE',{timeZone:zone})
const dwZoneTime=(at,zone)=>new Date(at).toLocaleTimeString('en-GB',{timeZone:zone,hour:'2-digit',minute:'2-digit'})
const dwWhen=(date,time)=>date?dateText(date,{weekday:true})+(time?' · '+time:''):t('Chưa có hạn','No due date')
const dwDue=row=>row.due_at?dwWhen(dwZoneDay(row.due_at,row.timezone),dwZoneTime(row.due_at,row.timezone)):dwWhen(row.due_date)
// The instant of a wall-clock time in another zone. The second pass settles a daylight saving change.
function dwInstant(date,time,zone){
  const wall=Date.parse(date+'T'+time+':00Z')
  let at=wall
  for(let i=0;i<2;i++)at=wall-(Date.parse(dwZoneDay(at,zone)+'T'+dwZoneTime(at,zone)+':00Z')-at)
  return new Date(at).toISOString()
}
// Turn one resolved request and the record just read into one typed call with before and after values.
function dwChange(intent,row,d){
  const version={expected_version:row.version},person=d.members.find(m=>m.ref===intent.person_ref)?.name
  const base={kind:'change',intent,version:row.version}
  // Spoken times are Vietnam time. A task in another zone keeps its whole-day deadline in that zone.
  const dueArgs=(date,time,zone)=>time?{due_at:date+'T'+time+':00+07:00',timezone:zone}:{due_date:date,timezone:zone}
  if(intent.type==='create'){
    const due=intent.due
    return {...base,op:'tasks_create',title:intent.title,context:row.project_name,
      args:{project_ref:row.project_ref,title:intent.title,...(person?{assignee_ref:intent.person_ref}:{}),...(due?dueArgs(due.date,due.time,vnZone):{})},
      rows:[[t('Dự án','Project'),null,row.project_name],[t('Phụ trách','Assignee'),null,person||t('Chưa giao','Unassigned')],
        [t('Hạn chót','Due'),null,due?dwWhen(due.date,due.time):t('Chưa có hạn','No due date')]]}
  }
  if(intent.type==='next_step'){
    if((row.next_step||'')===intent.text)return dwSay(t('Bước tiếp theo của '+row.name+' đã đúng như vậy.','That is already the next step for '+row.name+'.'))
    return {...base,op:'customers_update',title:row.name,context:t('Khách hàng','Customer'),args:{customer_ref:row.ref,...version,next_step:intent.text},
      rows:[[t('Bước tiếp theo','Next step'),row.next_step||t('Chưa có','None'),intent.text]]}
  }
  const title='“'+row.title+'”',args={task_ref:row.ref,...version},state=[t('Trạng thái','Status'),statuses[row.status]]
  const task={...base,title:row.title,context:[row.project_name,row.assignee_name?row.assignee_name+t(' phụ trách',' is responsible'):t('Chưa giao','Unassigned')].join(' · ')}
  if(row.archived)return dwSay(t('Việc này đã được lưu trữ.','This task is archived.'))
  if(intent.type==='due'||intent.type==='assign'?!row.can_manage:!row.can_update)return dwSay(row.can_update
    ?t('Bạn chưa có quyền đổi hạn hoặc người phụ trách của '+title+'. Hãy nhờ trưởng nhóm.','You cannot change the deadline or assignee of '+title+'. Ask the team lead.')
    :t('Bạn chưa có quyền cập nhật '+title+'.','You cannot update '+title+'.'))
  if(intent.type==='assign'){
    if(row.assignee_ref===intent.person_ref)return dwSay(t(title+' đã do '+person+' phụ trách.',title+' is already with '+person+'.'))
    return {...task,op:'tasks_assign',args:{...args,assignee_ref:intent.person_ref},rows:[[t('Phụ trách','Assignee'),row.assignee_name||t('Chưa giao','Unassigned'),person]]}
  }
  const waiting=(row.dependents||[]).filter(r=>!['done','cancelled'].includes(r.status)),first=waiting[0]
  const effect=first?[[t('Ảnh hưởng','Affects'),null,waiting.length>1?t(waiting.length+' việc khác đang chờ việc này',waiting.length+' other tasks wait for this one')
    :t('“'+first.title+'”'+(first.assignee_name?' của '+first.assignee_name:'')+' đang chờ việc này','“'+first.title+'”'+(first.assignee_name?' for '+first.assignee_name:'')+' waits for this task')]]:[]
  if(intent.type==='due'){
    const zone=row.timezone||vnZone
    if(zone!==vnZone&&(row.due_at||intent.due.time)){
      // Spoken times are Vietnam time. A date alone keeps the hour of the task's own zone. Show both clocks.
      const at=intent.due.time?new Date(intent.due.date+'T'+intent.due.time+':00+07:00').toISOString():dwInstant(intent.due.date,dwZoneTime(row.due_at,zone),zone)
      const clock=(value,z)=>value?dwWhen(dwZoneDay(value,z),dwZoneTime(value,z)):dwDue(row)
      if(at===row.due_at)return dwSay(t('Hạn của '+title+' đã là '+clock(at,vnZone)+' giờ Việt Nam.',title+' is already due '+clock(at,vnZone)+', Vietnam time.'))
      if(row.start_on&&row.start_on>dwZoneDay(at,zone))return dwSay(t('Hạn mới sớm hơn ngày bắt đầu '+dwWhen(row.start_on)+'. Hãy mở việc để đổi cả hai ngày.','The new date is before the start, '+dwWhen(row.start_on)+'. Open the task to change both dates.'))
      return {...task,op:'tasks_update',args:{...args,due_at:at,timezone:zone},rows:[
        [t('Hạn chót · giờ Việt Nam','Due · Vietnam time'),clock(row.due_at,vnZone),clock(at,vnZone)],
        [t('Hạn chót · ','Due · ')+zone,clock(row.due_at,zone),clock(at,zone)],...effect]}
    }
    const time=intent.due.time||(row.due_at?dwZoneTime(row.due_at,zone):null)
    const next=dwWhen(intent.due.date,time),before=dwDue(row)
    if(next===before)return dwSay(t('Hạn của '+title+' đã là '+next+'.',title+' is already due '+next+'.'))
    if(row.start_on&&row.start_on>intent.due.date)return dwSay(t('Hạn mới sớm hơn ngày bắt đầu '+dwWhen(row.start_on)+'. Hãy mở việc để đổi cả hai ngày.','The new date is before the start, '+dwWhen(row.start_on)+'. Open the task to change both dates.'))
    return {...task,op:'tasks_update',args:{...args,...dueArgs(intent.due.date,time,zone)},rows:[[t('Hạn chót','Due'),before,next],...effect]}
  }
  if(!row.open)return dwSay(t(title+' đang ở trạng thái “'+statuses[row.status]+'”. Mở lại việc trước khi cập nhật.',title+' is “'+statuses[row.status]+'”. Reopen it before updating.'))
  if(intent.type==='complete'||intent.percent===100)return {...task,op:'tasks_complete',args,
    rows:[[...state,statuses.done],...(row.progress===100?[]:[[t('Tiến độ','Progress'),row.progress+'%','100%']]),...effect]}
  if(intent.type==='block')return {...task,op:'tasks_update',args:{...args,status:'blocked',blocker:intent.reason},
    rows:[...(row.status==='blocked'?[]:[[...state,statuses.blocked]]),[t('Lý do','Reason'),row.blocker||t('Chưa có','None'),intent.reason],...effect]}
  if(!row.leaf)return dwSay(t('Tiến độ của '+title+' tính từ các việc con. Hãy cập nhật việc con.',title+' takes its progress from its subtasks. Update a subtask instead.'))
  if(row.progress===intent.percent)return dwSay(t(title+' đã ở '+row.progress+'%.',title+' is already at '+row.progress+'%.'))
  return {...task,op:'tasks_update',args:{...args,progress:intent.percent},
    rows:[[t('Tiến độ','Progress'),row.progress+'%',intent.percent+'%'],...(row.status==='todo'?[[...state,statuses.in_progress]]:[])]}
}
// The only way a proposal reaches the server. One key per proposal, so repeating a lost answer cannot write twice.
const dwCommit=(change,key,run)=>run(change.op,{...change.args,idempotency_key:key})
const dwTaskRow=r=>({kind:'task',ref:r.ref,label:r.title,hint:[r.project_name,r.assignee_name||t('Chưa giao','Unassigned')].join(' · '),
  right:r.status==='blocked'?statuses.blocked:r.overdue?t('Quá hạn','Overdue'):r.open?due(r):statuses[r.status],tone:r.status==='blocked'?'red':r.overdue?'amber':''})
const dwList=(rows,map,extra)=>({kind:'answer',total:rows.length,rows:rows.slice(0,6).map(map),...extra})
function dwRead(intent,d){
  const paused=key=>dwSay(t('Khu vực '+labels[key]+' đang tạm dừng ở công ty này.',labels[key]+' is paused for this company.'))
  if(intent.type==='help')return {kind:'help'}
  if(intent.type==='calendar')return d.on('calendar')?{kind:'read',op:'calendar_list',args:{from:intent.from,days:intent.days,limit:100},intent}:paused('calendar')
  if(intent.type==='callbacks')return d.on('crm')&&d.on('customers')?{kind:'read',op:'crm_overview',args:{},all:true,intent}:paused('crm')
  if(intent.type==='invoices')return d.finance?{kind:'read',op:'finance_due',args:{limit:6},intent}
    :dwSay(t('Chỉ chủ công ty và quản trị viên xem được công nợ, khi khu vực Tài chính đang bật.','Only owners and administrators can see invoices, while Finance is on.'))
  const work=d.on('tasks')&&d.on('projects')
  if(intent.type==='find'){
    const sets=[['tasks',work,d.tasks,r=>r.title,dwTaskRow],
      ['projects',d.on('projects'),d.projects,r=>r.name,r=>({kind:'project',ref:r.ref,label:r.name,hint:[t('Dự án','Project'),r.customer_name||r.team_name].filter(Boolean).join(' · ')})],
      ['customers',d.on('customers'),d.customers,r=>r.name,r=>({kind:'customer',ref:r.ref,label:r.name,hint:[t('Khách hàng','Customer'),r.next_step].filter(Boolean).join(' · ')})]]
    const rows=sets.filter(([key,on])=>on&&(!intent.kind||intent.kind===key)).flatMap(([,,list,label,map])=>dwMatch(intent.name,list,label).map(map))
    if(!rows.length)return intent.bare?{kind:'unknown'}:dwSay(t('Không thấy “'+intent.name+'” trong phạm vi bạn xem được. Thử một phần tên.','Nothing you can see matches “'+intent.name+'”. Try part of the name.'))
    return dwList(rows,r=>r,{text:t('Tìm thấy '+rows.length+' mục khớp “'+intent.name+'”.','Found '+rows.length+' for “'+intent.name+'”.')})
  }
  if(!work)return paused('tasks')
  if(intent.type==='workload'){
    // An assigned checklist is a responsibility even when none of its steps is assigned.
    // Keep it separate from actionable work so one person is never counted twice for a step.
    const load=new Map()
    let unassigned=0
    for(const r of d.tasks)if(r.open){
      if(!r.assignee_ref){if(r.leaf)unassigned++;continue}
      const x=load.get(r.assignee_ref)||{ref:r.assignee_ref,name:r.assignee_name,open:0,lists:0,late:0}
      if(r.leaf){x.open++;if(r.overdue)x.late++}
      else x.lists++
      load.set(r.assignee_ref,x)
    }
    const rows=[...load.values()].sort((a,b)=>b.open-a.open||b.late-a.late||b.lists-a.lists)
    const left=unassigned?t('Còn '+unassigned+' việc chưa giao.',unassigned+' unassigned '+(unassigned===1?'task.':'tasks.')):''
    if(!rows.length)return dwSay(left||t('Không có việc đang mở.','No open tasks.'))
    const top=rows.filter(r=>r.open===rows[0].open).map(r=>r.name).join(', ')
    const heading=rows[0].open?t(top+' có nhiều việc đang mở nhất.',top+' has the most open tasks.'):
      t('Người phụ trách việc chính','Checklist owners')
    return dwList(rows,r=>{
      const lists=r.lists+t(' việc chính',r.lists===1?' checklist':' checklists')
      const hint=[r.open&&r.lists?lists:'',r.late?r.late+t(' việc quá hạn',' overdue'):''].filter(Boolean).join(' · ')
      return {kind:'person',ref:r.ref,label:r.name,hint,right:r.open?r.open+t(' việc mở',' open'):lists,tone:r.late?'amber':''}
    },{text:rows[0].open?[heading,left].filter(Boolean).join(' '):[left,heading].filter(Boolean).join(' ')})
  }
  if(intent.type==='project_progress'){
    const list=intent.scope?dwMatch(intent.scope,d.projects,r=>r.name):d.projects
    if(intent.scope&&!list.length)return dwSay(t('Không thấy dự án “'+intent.scope+'”.','No project matches “'+intent.scope+'”.'))
    const rows=list.map(p=>{
      const leaves=d.tasks.filter(r=>r.project_ref===p.ref&&r.leaf&&r.status!=='cancelled'),done=leaves.filter(r=>r.status==='done').length
      return {p,total:leaves.length,done,late:leaves.filter(r=>r.overdue).length,percent:leaves.length?Math.round(done*100/leaves.length):null}
    }).filter(x=>intent.scope||x.total).sort((a,b)=>b.late-a.late||a.percent-b.percent)
    if(!rows.length)return dwSay(t('Chưa có dự án nào có công việc.','No project has tasks yet.'))
    return dwList(rows,x=>({kind:'project',ref:x.p.ref,label:x.p.name,hint:x.total?x.done+'/'+x.total+t(' việc xong',' done')+(x.late?' · '+x.late+t(' quá hạn',' overdue'):''):t('Chưa có việc','No tasks yet'),right:x.percent==null?'–':x.percent+'%',tone:x.late?'amber':''}),
      {text:rows.length===1?t('Tiến độ dự án '+rows[0].p.name+'.','Progress of '+rows[0].p.name+'.'):t('Tiến độ '+rows.length+' dự án. Dự án có việc quá hạn đứng trước.','Progress of '+rows.length+' projects. Those with overdue tasks come first.'),link:['projects','#projects']})
  }
  let rows=d.tasks.filter(r=>r.open),who='',query=''
  if(intent.mine){rows=rows.filter(r=>r.assignee_ref===d.me);who=t(' của bạn',' for you')}
  else if(intent.scope){
    const found=[['assignee_ref',d.members,t('Đồng nghiệp','Teammate')],['project_ref',d.projects,t('Dự án','Project')]]
      .flatMap(([key,list,hint])=>(intent.scope_ref?list.filter(r=>r.ref===intent.scope_ref):dwMatch(intent.scope,list,r=>r.name)).map(r=>({key,r,hint})))
    // Typed without accents, "minh" can mean the person or "mine". A teammate with that name wins.
    if(!found.length&&dwFold(intent.scope)==='minh')return dwRead({...intent,mine:true,scope:''},d)
    if(!found.length)return dwSay(t('Không thấy người hoặc dự án “'+intent.scope+'”.','No teammate or project matches “'+intent.scope+'”.'))
    if(found.length>1)return {kind:'choose',text:t('Có '+found.length+' mục khớp “'+intent.scope+'”. Bạn muốn xem mục nào?',found.length+' records match “'+intent.scope+'”. Which one?'),more:Math.max(0,found.length-8),
      options:found.slice(0,8).map(({r,hint})=>({label:r.name,hint,intent:{...intent,scope_ref:r.ref}}))}
    const [{key,r:record}]=found
    rows=rows.filter(r=>r[key]===record.ref);who=(key==='project_ref'?t(' trong ',' in '):t(' của ',' for '))+record.name
    if(key==='project_ref')query='project='+encodeURIComponent(record.ref)
  }
  const match={today:r=>r.overdue||d.dueToday(r),overdue:r=>r.overdue,blocked:r=>r.status==='blocked',open:()=>true}[intent.focus]
  const when=r=>r.due_at||r.due_date||'9'
  rows=rows.filter(match).sort((a,b)=>Number(b.overdue)-Number(a.overdue)||when(a).localeCompare(when(b)))
  const plural=rows.length===1?' task':' tasks'
  const [noun,none]={
    today:[t(' việc đến hạn hôm nay hoặc đã quá hạn',plural+' due today or overdue'),t('Không có việc nào đến hạn hôm nay','Nothing is due today')],
    overdue:[t(' việc quá hạn',plural+' overdue'),t('Không có việc quá hạn','Nothing is overdue')],
    blocked:[t(' việc đang bị kẹt',plural+' blocked'),t('Không có việc bị kẹt','Nothing is blocked')],
    open:[t(' việc đang mở',plural+' open'),t('Không có việc đang mở','Nothing is open')]
  }[intent.focus]
  if(!rows.length)return dwSay(vi&&intent.mine?'Bạn k'+none.slice(1)+'.':none+(who||t(' trong phạm vi bạn xem được',' in what you can see'))+'.')
  if(['overdue','blocked'].includes(intent.focus)&&!intent.mine)query=(query?query+'&':'')+'focus='+intent.focus
  return dwList(rows,r=>({...dwTaskRow(r),...(intent.focus==='blocked'&&r.blocker?{hint:r.blocker}:{})}),
    {text:intent.mine?t('Bạn có '+rows.length+noun+'.','You have '+rows.length+noun+'.'):t('Có '+rows.length+noun+who+'.',rows.length+noun+who+'.'),link:['work','#work'+(query?'?'+query:'')]})
}
// Format the answer of a read operation.
function dwAnswer(intent,data,d){
  if(intent.type==='calendar'){
    const range=intent.days===1?dwWhen(intent.from):dwWhen(intent.from)+' – '+dwWhen(dwShift(intent.from,intent.days-1)),total=data.total??data.items.length
    if(!total)return dwSay(t('Chưa có lịch hẹn hay hạn chót: '+range+'.','No appointments or deadlines: '+range+'.'))
    return {...dwList(data.items,r=>({kind:r.kind==='task'?'task':'calendar',ref:r.ref,label:r.title,hint:[r.kind==='task'?t('Hạn chót','Deadline'):t('Lịch hẹn','Appointment'),r.project_name,r.owner].filter(Boolean).join(' · '),
      right:dwWhen(r.day||dwZoneDay(r.starts_at,vnZone),r.starts_at&&dwZoneTime(r.starts_at,vnZone))}),
      {text:t('Có '+total+' lịch hẹn và hạn chót: '+range+'.',total+' appointments and deadlines: '+range+'.'),link:['calendar','#calendar']}),total}
  }
  if(intent.type==='callbacks'){
    const rows=data.items.filter(r=>r.needs_follow_up).sort((a,b)=>(a.next_on||'9').localeCompare(b.next_on||'9'))
    if(!rows.length)return dwSay(t('Chưa có khách hàng nào đến lúc liên hệ lại.','No customer is due for a follow-up.'))
    return dwList(rows,r=>({kind:'customer',ref:r.ref,label:r.name,hint:[r.next_step,r.owner_name].filter(Boolean).join(' · '),
      right:!r.next_on?t('Chưa hẹn ngày','No date set'):r.next_on<d.today?t('Quá hạn ','Overdue ')+Math.round((Date.parse(d.today)-Date.parse(r.next_on))/86400000)+t(' ngày',' d'):r.next_on===d.today?t('Hôm nay','Today'):dwWhen(r.next_on),tone:r.next_on&&r.next_on<d.today?'red':''}),
      {text:t('Có '+rows.length+' khách hàng đến lúc liên hệ lại.',rows.length+(rows.length===1?' customer is':' customers are')+' due for a follow-up.'),link:['crm','#crm']})
  }
  if(!data.items.length)return dwSay(t('Không có hóa đơn quá hạn hoặc đến hạn trong 7 ngày tới.','No invoice is overdue or due in the next 7 days.'))
  return {...dwList(data.items,r=>({kind:'invoice',ref:r.ref,label:r.title,hint:[r.direction==='payable'?t('Phải trả','Payable'):t('Phải thu','Receivable'),r.context,r.due_date&&dwWhen(r.due_date)].filter(Boolean).join(' · '),
    right:cash(r.remaining),tone:r.timing==='overdue'?'red':''}),{text:data.summary,link:['finance','#finance?tab=invoice']}),total:data.count}
}
// Examples use real names from this workspace and only what the person may do.
function dwExamples(d){
  const work=d.on('tasks')&&d.on('projects'),lead=d.tasks.find(r=>r.open&&r.can_manage),mine=d.tasks.find(r=>r.open&&r.can_update&&r.leaf&&r.assignee_ref===d.me)
  const ask=[work&&t('Tóm tắt ngày của tôi','Summarize my day'),work&&t('Việc nào đang kẹt?','Which tasks are blocked?'),work&&t('Ai đang nhiều việc nhất?','Who has the most work?'),
    work&&t('Việc quá hạn','Overdue tasks'),work&&d.projects.length>0&&t('Tiến độ dự án','Project progress'),d.on('crm')&&d.on('customers')&&t('Khách nào cần gọi lại?','Which customers need a call back?'),
    d.on('calendar')&&t('Lịch tuần này','Calendar this week'),d.finance&&t('Hóa đơn đến hạn','Invoices due')].filter(Boolean)
  const doing=d.write&&work?[d.first&&t('Tạo việc Gọi nhà cung cấp','Create task Call the supplier'),mine&&t('Cập nhật “'+mine.title+'” lên 50%','Update “'+mine.title+'” to 50%'),lead&&t('Dời hạn “'+lead.title+'” sang thứ 6','Move “'+lead.title+'” to Friday'),
    lead&&t('Giao “'+lead.title+'” cho tôi','Assign “'+lead.title+'” to me'),d.manager&&d.projects.length>0&&t('Tạo việc Gọi nhà cung cấp hạn ngày mai','Create task Call the supplier due tomorrow')].filter(Boolean):[]
  return {ask,doing}
}
`
