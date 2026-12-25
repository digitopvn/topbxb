// Contribution summary for a project, a person or a team, and the form that records one.
export const recognitionCards = String.raw`
const thankable=()=>enabled('recognitions')&&enabled('projects')&&me.role!=='viewer'&&me.scopes.includes('work:write')
function thankForm({project_ref,member_ref,team_ref,done}) {
  const people=members.filter(r=>r.role!=='viewer'),open=projects.filter(r=>!r.archived&&(!team_ref||r.team_ref===team_ref))
  const who=field('member_ref',t('Người được ghi nhận','Who contributed'),choices(people),member_ref||people[0]?.ref)
  const where=!project_ref&&field('project_ref',t('Dự án','Project'),choices(open),open[0]?.ref)
  const about=field('task_ref',t('Công việc','Task'),[['','—']],'',false)
  const tasksOf=id=>{
    about.lastChild.replaceChildren(...[['','—'],...tasks.filter(r=>r.project_ref===id).map(r=>[r.ref,r.title])].map(([value,text])=>{const o=node('option',text);o.value=value;return o}))
    about.hidden=!enabled('tasks')
  }
  tasksOf(project_ref||open[0]?.ref)
  if(where)where.lastChild.onchange=()=>tasksOf(where.lastChild.value)
  const what=bText('note',t('Đã đóng góp gì','What they did'))
  openForm(t('Ghi nhận đóng góp','Recognize a contribution'),[who,where,about,what,node('small',t('Đồng nghiệp xem được dự án sẽ thấy lời ghi nhận và tên bạn.','Colleagues who can open the project see this and your name.'))],
    async(v,w)=>{const saved=await w('recognitions_record',{...v,...(project_ref?{project_ref}:{})});done?.();return saved},t('Ghi nhận','Record'))
}
function contribCard(filter,title) {
  const root=group('dir-side')
  if(!enabled('recognitions')||!enabled('projects'))return root
  const count=value=>value===undefined?'—':String(value)
  async function load(cursor,shown=[]){
    try{
      const data=await call('recognitions_summary',{...filter,limit:10,cursor})
      if(!root.isConnected)return
      const rows=[...shown,...data.items],list=node('ul',null,'dir-log credit-log')
      for(const row of rows){
        const task=row.task_ref&&tasks.find(r=>r.ref===row.task_ref)
        const line=dirLog(row.member_name,[node('b',row.member_name),' · ',...(filter.project_ref?[]:[row.project_name,' · ']),...(task?[button('“'+task.title+'”',()=>editTask(task),'dir-text')]:row.task_title?['“'+row.task_title+'”']:[])],row.note,
          (row.self?t('Tự ghi','Self-reported'):t('Do '+row.recorded_by+' ghi','Recorded by '+row.recorded_by))+' · '+bDate(row.created_at,true))
        if(row.can_withdraw){
          const off=button(t('Thu hồi','Withdraw'),()=>openForm(t('Thu hồi lời ghi nhận?','Withdraw this recognition?'),[node('p',row.member_name+' · '+row.note)],
            async(_,w)=>{const saved=await w('recognitions_withdraw',{recognition_ref:row.ref});load();return saved},t('Thu hồi','Withdraw')),'quiet')
          off.setAttribute('aria-label',t('Thu hồi lời ghi nhận cho ','Withdraw the recognition for ')+row.member_name)
          line.lastChild.append(off)
        }
        list.append(line)
      }
      // Never offer a form that would preselect someone else: viewers cannot be recognized.
      const add=thankable()&&projects.some(r=>!r.archived&&(!filter.team_ref||r.team_ref===filter.team_ref))&&!(filter.member_ref&&members.find(r=>r.ref===filter.member_ref)?.role==='viewer')&&button('+ '+t('Ghi nhận','Recognize'),()=>thankForm({...filter,done:()=>load()}),'soft')
      root.replaceChildren(uiCard(title||t('Đóng góp 30 ngày qua','Contributions, last 30 days'),{flush:true,right:add||undefined},
        data.people.length?uiTable([t('Thành viên','Member'),t('Ghi nhận','Recognized'),t('Việc xong','Finished'),t('Cập nhật','Updates')],
          data.people.map(r=>({cells:[r.name,String(r.recognitions),count(r.completed),count(r.updates)]})),'minmax(120px,2fr) 1fr 1fr 1fr',t('Đóng góp theo thành viên','Contributions by member')):node('p',t('Chưa có đóng góp nào trong 30 ngày qua.','No contributions in the last 30 days.'),'proj-none'),
        ...(rows.length?[list]:[]),...(data.next_cursor?[button(t('Xem thêm','Show more'),()=>load(data.next_cursor,rows))]:[])))
    }catch(e){if(root.isConnected)root.replaceChildren(uiNote('red',t('Chưa tải được đóng góp','Contributions are unavailable'),e.message,button(t('Thử lại','Retry'),()=>load())))}
  }
  root.append(dirBusy());queueMicrotask(()=>load());return root
}
`
