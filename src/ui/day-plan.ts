export const dayPlan = String.raw`
function dayOf(row){
  if(row.due_date)return row.due_date
  return row.due_at?bDay(row.due_at):''
}
function dueToday(row){
  if(!row.due_date)return dayOf(row)===bDay()
  return row.due_date===new Date().toLocaleDateString('sv-SE',{timeZone:row.timezone})
}
const dayShift=(key,n)=>new Date(Date.parse(key)+n*86400000).toISOString().slice(0,10)
function dayIcon(key){
  const paths={
    list:'M4 6h.1M4 12h.1M4 18h.1M9 6h11M9 12h11M9 18h11',
    board:'M3 4h18v16H3zM9 4v16m6-16v16',
    timeline:'M3 4v16h18M6 7h7m-3 5h9m-5 5h7',
    person:'M7 20H4v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2H7ZM16 6a4 4 0 1 1-8 0 4 4 0 0 1 8 0',
    search:'M18 10.5a7.5 7.5 0 1 1-15 0 7.5 7.5 0 0 1 15 0ZM16 16l5 5',
    prev:'M14 6l-6 6 6 6',next:'M10 6l6 6-6 6',
    check:'m5 12 4 4L19 6',block:'M6 6l12 12M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    calendar:'M7 3v4m10-4v4M4 10h16M6 5h12a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2Z',
    late:'M12 7v5l3 2m6-2a9 9 0 1 1-18 0 9 9 0 0 1 18 0',
    close:'M6 6l12 12M18 6 6 18',arrow:'M5 12h14m-6-6 6 6-6 6'
  }
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  const path=document.createElementNS(svg.namespaceURI,'path')
  svg.setAttribute('viewBox','0 0 24 24');svg.setAttribute('aria-hidden','true')
  svg.setAttribute('class','day-icon');path.setAttribute('d',paths[key]);svg.append(path)
  return svg
}
function dayOverview(rows,facets,active,choose) {
  const root=group('day-overview')
  const leaves=rows.filter(row=>row.leaf&&row.status!=='cancelled')
  const done=leaves.filter(row=>row.status==='done').length
  const percent=leaves.length?Math.round(done*100/leaves.length):0
  const dial=node('span',leaves.length?percent+'%':'—','day-dial')
  dial.style.setProperty('--portion',percent+'%')
  const all=button('',()=>choose(''),'day-total')
  all.append(dial,group('day-copy',node('b',t('Tiến độ','Progress')),node('small',
    leaves.length?done+'/'+leaves.length+t(' việc hoàn tất',' tasks done'):t('Chưa có việc','No tasks'))))
  all.title=t('Xem tất cả công việc','See all tasks')
  root.append(all)
  for(const [key,{label,match,icon}] of Object.entries(facets)){
    const amount=rows.filter(match).length
    const control=button('',()=>choose(active===key?'':key),'day-total day-'+key)
    control.setAttribute('aria-pressed',String(active===key))
    control.append(group('day-copy',group('day-metric-title',dayIcon(icon),node('span',label)),node('b',amount,'day-figure')))
    root.append(control)
  }
  return root
}
function dayWeek(rows,active,choose) {
  const today=bDay(),anchor=active||today
  const monday=dayShift(anchor,-((new Date(anchor).getUTCDay()+6)%7))
  const times=new Map()
  for(const task of rows)if(task.open){
    const d=dayOf(task)
    if(d)times.set(d,(times.get(d)||0)+1)
  }
  const root=group('day-week')
  let first=monday
  function draw(keep){
    const move=(n,icon,label)=>{
      const btn=button('',()=>{first=dayShift(first,n);draw(icon)},'day-arrow')
      btn.setAttribute('aria-label',label);btn.append(dayIcon(icon))
      return btn
    }
    const prev=move(-7,'prev',t('Tuần trước','Previous week'))
    const next=move(7,'next',t('Tuần sau','Next week'))
    const title=node('strong',bDate(first)+' – '+bDate(dayShift(first,6)))
    title.setAttribute('aria-live','polite')
    const days=group('day-days')
    for(let i=0;i<7;i++){
      const date=dayShift(first,i),count=times.get(date)||0
      const day=button('',()=>choose(active===date?'':date),'day-date')
      day.setAttribute('aria-label',bDate(date)+' · '+count+t(' việc cần xong',' due'))
      day.setAttribute('aria-pressed',String(active===date))
      if(date===today) day.setAttribute('aria-current','date')
      day.append(node('span',(vi?['T2','T3','T4','T5','T6','T7','CN']:['M','T','W','T','F','S','S'])[i]),
        node('b',Number(date.slice(-2))),node('span',null,count?'day-mark':''))
      days.append(day)
    }
    const total=Array.from({length:7},(_,i)=>times.get(dayShift(first,i))||0).reduce((n,x)=>n+x,0)
    const back=button(t('Về hôm nay','This week'),()=>{first=dayShift(today,-((new Date(today).getUTCDay()+6)%7));draw('prev')},'day-link')
    root.replaceChildren(group('spread',title,group('day-arrows',prev,next)),days,
      group('spread',node('small',total?t(total+' việc đến hạn trong tuần',total+' due this week'):t('Tuần này chưa có hạn chót','No deadlines this week')),
      first<=today&&dayShift(first,6)>=today?enabled('calendar')&&link(labels.calendar,'#calendar'):back))
    if(keep)(keep==='next'?next:prev).focus({preventScroll:true})
  }
  draw()
  return root
}
function dayProjects(rows) {
  const groups=new Map()
  for(const row of rows){
    if(!groups.has(row.project_ref))groups.set(row.project_ref,[])
    groups.get(row.project_ref).push(row)
  }
  const root=group('day-projects',group('spread',node('h2',labels.projects),link(t('Xem tất cả','View all'),'#projects')))
  for(const [ref,list] of [...groups.entries()].slice(0,5)){
    const leaves=list.filter(x=>x.leaf&&x.status!=='cancelled')
    if(!leaves.length)continue
    const done=leaves.filter(x=>!x.open).length
    const line=link('','#work?project='+encodeURIComponent(ref)+'&view=board')
    const bar=node('progress');bar.max=leaves.length;bar.value=done
    bar.setAttribute('aria-label',list[0].project_name)
    line.className='day-project'
    line.append(group('spread',node('span',list[0].project_name),node('small',done+'/'+leaves.length)),bar)
    root.append(line)
  }
  return root.children.length>1&&root
}
`
