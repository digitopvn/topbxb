// Teams, roles, pending invitations and one member’s page.
export const teamPages = String.raw`
const teamRoleAbout=role=>teamRoleHelp[role][0].toLocaleUpperCase()+teamRoleHelp[role].slice(1)+'.'
const teamRoleHelp={owner:t('mọi quyền, không thể bị hạ vai trò hay gỡ','every right; cannot be demoted or removed'),admin:t('thành viên, tính năng, tài chính, chấm công và mọi hồ sơ','people, features, finance, attendance and every record'),
  lead:t('dự án của nhóm và khách mình phụ trách','their team’s projects and the customers they own'),member:t('dự án của nhóm, việc được giao hoặc chia sẻ','their team’s projects, tasks assigned or shared with them'),viewer:t('chỉ xem mục được chia sẻ','only records shared with them, read-only')}
const teamCanEdit=person=>dirAdmin()&&enabled('members')&&person.ref!==me.member_ref&&person.role!=='owner'&&(person.role!=='admin'||me.role==='owner')
const teamRoles=()=>Object.entries(roles).filter(([key])=>key!=='owner'&&(key!=='admin'||me.role==='owner'))
function teamRole(person) {
  if(!teamCanEdit(person))return node('span',roles[person.role])
  const picker=select(teamRoles(),person.role)
  picker.id='role-'+person.ref;picker.setAttribute('aria-label',t('Vai trò của ','Role for ')+person.name)
  picker.onchange=()=>{
    const role=picker.value;picker.value=person.role
    openForm(t('Đổi vai trò của ','Change the role for ')+person.name,[node('p',roles[person.role]+' → '+roles[role]),node('p',roles[role]+' · '+teamRoleHelp[role]),node('small',t('Quyền thay đổi ngay sau khi lưu.','Their access changes as soon as you save.'))],
      (_,w)=>w('members_set_role',{member_ref:person.ref,role}),t('Đổi vai trò','Change role'))
  }
  return picker
}
function teamMenu(person,team) {
  if(!dirAdmin()||!enabled('members'))return ''
  const open=teams.filter(r=>!person.teams.includes(r.name)),items=[
    enabled('teams')&&open.length&&[t('Thêm vào nhóm','Add to a team'),()=>openForm(t('Thêm vào nhóm','Add to a team')+' · '+person.name,[field('team_ref',t('Nhóm','Team'),choices(open))],(v,w)=>w('teams_set_member',{member_ref:person.ref,...v}))],
    team&&[t('Đưa khỏi ','Remove from ')+team.name,()=>openForm(t('Đưa khỏi nhóm?','Remove from the team?'),[node('p',t(person.name+' sẽ không còn thấy dự án của nhóm '+team.name+', trừ khi được chia sẻ riêng. Việc đã giao vẫn giữ nguyên người phụ trách.',person.name+' will lose access to '+team.name+' projects unless shared separately. Assigned tasks keep their owner.'))],(_,w)=>w('teams_set_member',{member_ref:person.ref,team_ref:team.ref,enabled:false}),t('Đưa khỏi nhóm','Remove'))],
    teamCanEdit(person)&&[t('Cho nghỉ và bàn giao','Offboard and hand over'),()=>handStart(person),'red']].filter(Boolean)
  return items.length?uiMenu(t('Thao tác với ','Actions for ')+person.name,items):''
}
function teamPage(top) {
  const p=params(),on=enabled('members'),grouped=enabled('teams'),manage=dirAdmin(),create=createAction('team')
  const inviting=on&&manage&&button('+ '+t('Mời thành viên','Invite teammate'),()=>invite(),'primary')
  uiHead(top,{text:[on&&t(members.length+' thành viên',members.length+(members.length===1?' member':' members')),grouped&&t(teams.length+' nhóm',teams.length+(teams.length===1?' team':' teams'))].filter(Boolean).join(' · ')})
  if(!teams.length&&!members.length)return main.append(uiEmpty('team',t('Chưa có nhóm','No teams yet'),create?t('Lập nhóm để mở dự án và phân quyền theo nhóm.','Create a team to start projects and share access.'):t('Nhóm của bạn sẽ hiện ở đây.','Your teams will appear here.'),create,helpLink()))
  barAction(inviting||create)
  const chosen=grouped&&teams.find(r=>r.ref===p.get('team')),size=r=>members.filter(m=>m.teams.includes(r.name)).length
  const jobs=new Map();for(const r of projects)jobs.set(r.team_ref,(jobs.get(r.team_ref)||0)+1)
  const pick=(ref,name,hint)=>{const el=button('',()=>bParam({team:ref}),'team-pick');el.id='team-'+(ref||'all');el.append(node('strong',name),node('small',hint));el.setAttribute('aria-pressed',String((chosen?.ref||null)===ref));return el}
  const side=grouped&&group('team-list',pick(null,on?t('Tất cả thành viên','All members'):labels.teams,on?t(members.length+' người',members.length+' people'):t(teams.length+' nhóm',teams.length+' teams')),
    ...teams.map(r=>pick(r.ref,r.name,[on&&t(size(r)+' người',size(r)+(size(r)===1?' person':' people')),enabled('projects')&&t((jobs.get(r.ref)||0)+' dự án',(jobs.get(r.ref)||0)+(jobs.get(r.ref)===1?' project':' projects'))].filter(Boolean).join(' · '))),inviting&&create&&button('+ '+t('Tạo nhóm','New team'),()=>newTeam(),'quiet'))
  const body=group('dir-side')
  const tools=chosen&&manage&&uiMenu(t('Quản lý nhóm ','Manage team ')+chosen.name,[on&&[t('Thêm thành viên','Add a member'),()=>addMember(chosen)],[t('Đổi tên nhóm','Rename team'),()=>openForm(t('Đổi tên nhóm','Rename team'),[field('name',t('Tên nhóm','Team name'),'text',chosen.name)],(v,w)=>w('teams_update',{team_ref:chosen.ref,...v}))],
    [t('Lưu trữ nhóm','Archive team'),()=>teamArchive(chosen,jobs.get(chosen.ref)||0),'red']])
  if(on){
    const found=group('dir-found'),search=node('input'),count=node('small');count.setAttribute('role','status')
    search.type='search';search.id='search';search.placeholder=t('Tìm thành viên','Find a member');search.setAttribute('aria-label',search.placeholder);search.value=p.get('q')||''
    const open=new Map();for(const r of tasks)if(r.open&&r.assignee_ref)open.set(r.assignee_ref,(open.get(r.assignee_ref)||0)+1)
    const load=manage&&enabled('tasks')&&enabled('projects')
    const draw=()=>{
      const term=dirFold(search.value),rows=members.filter(r=>(!chosen||r.teams.includes(chosen.name))&&dirMatch(term,r.name,roles[r.role],...r.teams))
      // The page heading already gives the total. The number returns while a search narrows it.
      count.className=term?'':'sr-only'
      count.textContent=t(rows.length+' thành viên',rows.length+(rows.length===1?' member':' members'))
      found.replaceChildren(rows.length?uiTable([t('Thành viên','Member'),t('Vai trò','Role'),grouped&&t('Nhóm','Teams'),load&&t('Việc mở','Open tasks'),manage&&''].filter(x=>x!==false),rows.map(r=>({href:dirHash('team',{member:r.ref}),label:r.name,cells:[group('cust-id',uiAvatar(r.name,32),uiTwo(r.name,r.ref===me.member_ref?t('Bạn','You'):'')),teamRole(r),...(grouped?[r.teams.join(', ')||'—']:[]),...(load?[open.get(r.ref)||'0']:[]),...(manage?[teamMenu(r,chosen)]:[])]})),
        ['minmax(150px,1.8fr)','minmax(156px,1.2fr)',grouped&&'1.3fr',load&&'.7fr',manage&&'44px'].filter(Boolean).join(' '),labels.members):
        group('proj-none',node('p',term?t('Không có thành viên phù hợp.','No matching members.'):t('Nhóm này chưa có thành viên.','This team has no members yet.')),term?button(t('Xóa tìm kiếm','Clear search'),()=>{search.value='';setFilter('q','');draw();search.focus()}):chosen&&manage&&button('+ '+t('Thêm thành viên','Add a member'),()=>addMember(chosen))))
    }
    search.oninput=search.oncompositionend=e=>{if(!e.isComposing){setFilter('q',search.value);draw()}}
    draw();const table=uiCard(chosen?t('Nhóm ','Team ')+chosen.name:t('Tất cả thành viên','All members'),{flush:true,right:[count,group('dir-search',icon('search'),search),tools].filter(Boolean)},found)
    table.classList.add('team-table');body.append(table)
  }else body.append(uiNote('blue',t('Thành viên đang tạm dừng','Members are paused'),t('Danh sách thành viên sẽ trở lại khi quản trị viên bật lại.','The member list returns when an administrator enables it.')),...(tools?[group('ui-actions',tools)]:[]))
  const roleCard=uiCard(t('Vai trò làm được gì','What each role can do'),{},...Object.keys(roles).map(key=>{const line=node('p',null,'team-role');line.append(node('b',roles[key]),' · '+teamRoleHelp[key]);return line}),node('small',t('Không ai tự đổi vai trò hay gỡ chính mình.','Nobody can change or remove their own membership.')))
  roleCard.id='team-roles'
  const lower=group('team-lower',roleCard);body.append(contribCard(chosen?{team_ref:chosen.ref}:{}),lower)
  if(on&&manage)teamInvites(lower)
  main.append(group(side?'team-layout':'',side,body))
}
function teamArchive(team,count) {
  if(count)return openForm(t('Chưa thể lưu trữ nhóm','This team cannot be archived yet'),[node('p',t('Nhóm '+team.name+' còn '+count+' dự án. Hãy chuyển hoặc lưu trữ dự án trước.',team.name+' still has '+count+(count===1?' project':' projects')+'. Move or archive them first.')),link(t('Xem dự án của nhóm','View the team’s projects'),'#projects?team='+encodeURIComponent(team.ref))])
  openForm(t('Lưu trữ nhóm?','Archive this team?'),[node('p',t('“'+team.name+'” sẽ rời danh sách. Thành viên vẫn ở trong công ty và nhóm có thể được khôi phục qua Dewee.','“'+team.name+'” leaves the list. Members stay in the company, and Dewee can restore the team.'))],
    async(_,w)=>{const saved=await w('teams_archive',{team_ref:team.ref});bParam({team:null});return saved},t('Lưu trữ nhóm','Archive team'))
}
async function teamInvites(root) {
  try{
    const {items,truncated}=await call('members_invites')
    if(!root.isConnected||!items.length)return
    root.prepend(uiCard(t('Lời mời đang chờ','Pending invitations')+' · '+items.length,{},...items.map(r=>{
      const again=button(t('Gửi lại','Resend'),()=>inviteReview({email:r.email,role:r.role}),'quiet'),stop=button(t('Hủy','Cancel'),()=>openForm(t('Hủy lời mời?','Cancel this invitation?'),[node('p',r.email+' · '+roles[r.role]),node('p',t('Người này sẽ không thể tham gia bằng lời mời cũ.','They can no longer join with this invitation.'))],(_,w)=>w('members_cancel_invite',{email:r.email}),t('Hủy lời mời','Cancel invitation')),'quiet')
      for(const b of [again,stop])b.setAttribute('aria-label',b.textContent+' · '+r.email)
      return group('team-invite',icon('mail'),group('ui-two',node('strong',r.email),node('small',[roles[r.role],(r.expired?t('đã hết hạn ','expired '):t('hết hạn ','expires '))+bDate(r.expires_at),r.invited_by&&t(r.invited_by+' mời','invited by '+r.invited_by)].filter(Boolean).join(' · '),r.expired?'amber':'')),group('ui-actions',(r.role!=='admin'||me.role==='owner')&&again,stop))
    }),truncated&&node('small',t('Chỉ hiện 200 lời mời có hạn xa nhất.','Only the 200 invitations that expire last are shown.'))))
  }catch(e){if(root.isConnected)root.prepend(uiNote('red',t('Chưa tải được lời mời','Invitations are unavailable'),e.message))}
}
function teamMember(top,ref) {
  const person=members.find(m=>m.ref===ref)
  if(!person){
    dirCrumb(top,'team',t('Không tìm thấy thành viên','Member unavailable'));uiHead(top,{title:t('Không tìm thấy thành viên','Member unavailable')})
    return main.append(uiEmpty('person',t('Không tìm thấy thành viên','Member unavailable'),t('Người này không còn trong công ty hoặc đường dẫn không đúng.','They may have left the company, or the link is wrong.'),link(t('Xem tất cả thành viên','See all members'),'#team')))
  }
  dirCrumb(top,'team',person.name);top.classList.add('cust-top')
  const own=tasks.filter(r=>r.open&&r.assignee_ref===ref),clients=customers.filter(c=>c.owner_ref===ref),leave=teamCanEdit(person)&&button(t('Cho nghỉ và bàn giao','Offboard and hand over'),()=>handStart(person))
  uiHead(top,{title:person.name,text:[roles[person.role],...person.teams].join(' · '),actions:[leave]});top.prepend(uiAvatar(person.name,64))
  const role=uiCard(t('Vai trò','Role'),{},teamRole(person),node('p',teamRoleAbout(person.role)),person.ref===me.member_ref&&node('small',t('Bạn không thể đổi vai trò của chính mình.','You cannot change your own role.')))
  const work=enabled('tasks')&&enabled('projects')&&uiCard(t('Việc đang mở','Open tasks'),{flush:true,right:node('small',own.length)},own.length?group('proj-tree',...own.map(r=>projTask(r,0))):node('p',t('Không có việc mở nào bạn được xem.','No open tasks you can see.'),'proj-none'))
  const care=clients.length&&uiCard(t('Khách hàng phụ trách','Customers owned'),{flush:true,right:node('small',clients.length)},uiTable([labels.customers,t('Bước tiếp theo','Next step')],clients.map(c=>({href:'#customers?customer='+encodeURIComponent(c.ref),cells:[c.name,c.next_step||'—']})),'1fr 1.4fr',t('Khách hàng phụ trách','Customers owned')))
  main.append(group('dir-split',group('dir-side',work,care,contribCard({member_ref:ref})),group('dir-side',role)))
}
`
