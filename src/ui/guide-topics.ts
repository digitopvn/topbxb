// What each page is for, in the words of its own buttons. The pictures are drawn from the workspace's own parts,
// so they follow the theme and the language and never show anyone's data.
export const guideTopics = String.raw`
const sceneHot=el=>{el.classList.add('hot');const tap=icon('tap');tap.classList.add('scene-tap');el.append(tap);return el}
const sceneButton=(label,tone='',symbol)=>{const el=node('span',null,'scene-button '+tone);if(symbol)el.append(icon(symbol));if(label)el.append(node('span',label));return el}
const sceneField=(label,value)=>group('scene-field',node('small',label),node('span',value))
const sceneRow=(title,hint,...right)=>group('scene-row',uiTwo(title,hint),...right)
const sceneCheck=done=>{const el=node('span',null,'day-check'+(done?' on':''));el.append(done?icon('check'):node('i'));return el}
const sceneTabs=(items,at)=>group('scene-tabs',...items.map((text,i)=>node('span',text,i===at?'on':'')))
const sceneSeg=(items,at)=>group('scene-seg',...items.map((text,i)=>i===at?sceneHot(node('span',text,'on')):node('span',text)))
const sceneToast=(text,action)=>group('scene-toast',icon('check'),node('span',text),sceneHot(node('b',action)))
function scene(...parts){
  const el=group('scene',...parts)
  el.setAttribute('aria-hidden','true')
  return el
}
const sceneBar=(title,label,symbol='progress')=>scene(group('scene-bar',node('strong',title),sceneHot(sceneButton(label,'primary',symbol))))
// Each step is [shown, title, text, picture]. A step the person cannot do is left out.
function guideTopics(){
  const writes=canEdit&&me.scopes.includes('work:write'),leads=manager&&me.scopes.includes('work:write'),runs=dirAdmin()
  // Every project belongs to a team, so nobody can start one while teams are paused.
  const starts=leads&&enabled('teams')
  const mine=tasks.find(r=>r.open&&r.assignee_ref===me.member_ref&&r.can_update)
  const work=enabled('tasks')&&enabled('projects'),ask=byId('dewee-trigger').hidden?'':'1',mac=/Mac|iPhone|iPad/.test(navigator.platform),keys=mac?'⌘':'Ctrl'
  const sample={task:t('Đặt in phông nền','Order the backdrop'),project:t('Tiệc cuối năm','Year-end party'),client:t('Cửa hàng Hoa Mai','Hoa Mai Store'),quote:t('Gửi báo giá','Send the quote')}
  const byTeam=calTeamLabel()
  const primary=()=>document.querySelector('#bar-actions .primary')?.click()
  // An empty page moves its main button into the middle.
  const mainButton=['#bar-actions .primary','.ui-empty .primary']
  const list=[
    {key:'work',title:writes?t('Xem và cập nhật việc hôm nay','See and update today’s work'):t('Xem việc hôm nay','See today’s work'),
      lead:t('Mở trang này đầu ngày để biết việc nào cần làm trước.','Open this page first each day to see what comes next.'),
      words:'todo tạo giao công việc create assign task change status progress undo đổi dời hạn chót due hoàn tất kẹt vướng tiến độ trạng thái hạn deadline kanban gantt',
      steps:[
        [work&&writes,t('Bắt đầu từ thẻ xanh đậm','Start with the dark green card'),t('Đó là việc của bạn đến hạn hôm nay hoặc đã quá hạn. Bấm “Cập nhật tiến độ” để mở việc.','It holds your task that is due today or overdue. Press “Update progress” to open it.'),
          ()=>scene(group('scene-hero',node('small',t('Việc tiếp theo','Next up')),node('strong',sample.task),uiBar(40),group('scene-line',sceneHot(sceneButton(t('Cập nhật tiến độ','Update progress'),'bright','edit')),sceneButton(t('Hoàn tất','Complete'),'','check'))))],
        [work&&writes,t('Chọn trạng thái, rồi kéo tiến độ','Choose a status, then set progress'),t('Chọn “Đang làm” để hiện thanh tiến độ, rồi bấm “'+taskSaveLabel()+'”. Khi “Bị kẹt”, ghi rõ đang vướng gì để nhóm biết.','Choose “In progress” to show the progress bar, then press “'+taskSaveLabel()+'”. When a task is “Blocked”, say what is in the way.'),
          ()=>scene(group('scene-line',...['todo','in_progress','blocked','done'].map(key=>key==='in_progress'?sceneHot(uiChip(statuses[key],'green')):uiChip(statuses[key]))),group('scene-line',uiBar(60),node('b','60%')))],
        [work&&writes,t('Xong việc thì đánh dấu','Tick the box when it is done'),t('Ô vuông nằm trước tên việc. Bấm nhầm thì chọn “Hoàn tác” trong thông báo vừa hiện.','The box sits before the task name. If it was a mistake, press “Undo” in the message that appears.'),
          ()=>scene(group('scene-paper',group('scene-row',sceneHot(sceneCheck()),uiTwo(sample.task,sample.project),uiStatus('in_progress'))),sceneToast(t('Đã hoàn tất','Completed'),t('Hoàn tác','Undo')))],
        [work&&leads,t('Giao việc cho đồng nghiệp','Give a task to a colleague'),t('Bấm “Tạo công việc”, chọn dự án, người phụ trách và hạn chót. Người nhận cần xem được dự án, thường là người trong nhóm của dự án. Việc hiện ngay trên trang Hôm nay của họ.','Press “New task”, then choose the project, the assignee and a due date. The assignee must be able to see the project, usually by being in its team. It appears on their Today page.'),
          ()=>scene(group('scene-paper',sceneField(t('Tên công việc','Task name'),sample.task),group('scene-pair',sceneHot(sceneField(t('Phụ trách','Assignee'),'Lan')),sceneField(t('Hạn chót','Due date'),'20/12'))))],
        [work&&!writes,t('Xem việc của nhóm','See the team’s work'),t('Bấm vào một việc để đọc ghi chú, tệp và tiến độ. Vai trò của bạn chỉ xem, nên không làm thay đổi gì.','Open a task to read its notes, files and progress. Your role is view only, so nothing you do changes it.'),
          ()=>scene(group('scene-paper',sceneHot(sceneRow(sample.task,sample.project,uiStatus('in_progress')))))],
        [work,t('Đổi cách xem','Change the view'),t('Danh sách để làm lần lượt, Bảng để thấy việc theo trạng thái, Tiến độ để thấy theo ngày.','List works through tasks in order, Board groups them by status, Timeline shows them by day.'),
          ()=>scene(sceneSeg([t('Danh sách','List'),t('Bảng','Board'),t('Tiến độ','Timeline')],1))]],
      tips:[work&&writes&&t('“Việc của tôi” chỉ giữ lại việc giao cho bạn.','“My tasks” keeps only what is assigned to you.'),work&&t('Bấm vào một ngày trong dải tuần để xem việc đến hạn ngày đó.','Pick a day in the week strip to see what is due that day.')],
      go:leads&&createAction('work')||mine&&button(t('Mở việc của tôi','Open my task'),()=>editTask(mine)),
      show:[
        {at:['.start'],title:t('Các bước đầu tiên','The first steps'),text:t('Làm từng bước ở đây. Bước nào xong sẽ tự đánh dấu.','Work through them here. Finished steps tick themselves.')},
        {at:['.day-hero','.day-lead>.ui-note'],title:t('Việc cần làm trước','What comes first'),text:writes?t('Việc của bạn đến hạn hôm nay hoặc quá hạn nằm ở đây. Cập nhật hoặc hoàn tất ngay tại chỗ.','Your task that is due or overdue sits here. Update or complete it in place.'):t('Việc đến hạn sẽ nằm ở đây.','Work that is due appears here.')},
        {at:['#task-mine'],title:t('Chỉ xem việc của bạn','See only your tasks'),text:t('Bấm để lọc. Bên cạnh là lọc theo dự án và theo hạn trong tuần.','Press to filter. Next to it are filters by project and by this week’s deadlines.')},
        {at:['.day-item button.day-check'],title:t('Đánh dấu đã xong','Mark it done'),text:t('Đánh dấu vào ô này là xong việc. Nếu bấm nhầm, chọn “Hoàn tác” trong thông báo.','Tick this box to finish a task. Press “Undo” in the message if it was a mistake.')},
        {at:['#task-view-board'],title:t('Danh sách, Bảng hoặc Tiến độ','List, Board or Timeline'),text:t('Cùng một danh sách việc, ba cách nhìn.','The same tasks, seen in three ways.')}]},
    {key:'projects',title:starts?t('Tạo và theo dõi dự án','Create and follow projects'):t('Theo dõi dự án','Follow projects'),
      lead:t('Mỗi dự án gom việc, tệp và người tham gia vào một chỗ.','A project keeps its tasks, files and people in one place.'),
      words:'template mẫu sự kiện event social brief tệp files quyền access share chia sẻ báo cáo report kanban gantt timeline tiến độ',
      steps:[
        [starts,t('Bấm “Tạo dự án”','Press “New project”'),me.can_start_first_project?firstProjectHint():projects.length?t('Nút nằm ở góc trên bên phải. Trên điện thoại, đó là dấu cộng ở góc dưới.','The button is at the top right. On a phone it is the plus sign at the bottom.'):teams.length?t('Khi chưa có dự án nào, nút nằm ngay giữa trang. Sau đó nút chuyển lên góc trên bên phải, trên điện thoại là dấu cộng.','While there are no projects, the button is in the middle of the page. Later it moves to the top right, or to the plus sign on a phone.'):runs?t('Bạn cần một nhóm trước. Có nhóm rồi, nút này hiện ngay giữa trang.','You need a team first. The button then appears in the middle of the page.'):t('Bạn cần ở trong một nhóm trước. Nhờ quản trị viên thêm bạn vào nhóm.','You need to be in a team first. Ask an administrator to add you.'),
          ()=>sceneBar(labels.projects,t('Tạo dự án','New project'))],
        [me.can_start_first_project&&enabled('tasks'),t('Nhập việc đầu tiên nếu cần','Add a first task if you like'),t('Việc này được giao cho bạn. Tên nhóm và dự án đã điền sẵn, bạn có thể sửa trước khi bấm “Tạo nhóm và dự án”.','This task is assigned to you. You can edit the suggested names before pressing “Create team and project”.')],
        [starts&&!me.can_start_first_project&&enabled('tasks'),t('Chọn mẫu để có sẵn việc','Pick a template with ready-made tasks'),t('Mẫu Sự kiện hoặc Social có 5 việc khởi đầu. Bỏ chọn việc không cần, rồi chọn người và hạn hoàn tất.','The Event and Social templates come with 5 starter tasks. Untick what you do not need, then choose a person and a due date.'),
          ()=>scene(group('scene-tiles',sceneHot(sceneButton(t('Sự kiện','Event'),'tile on','calendar')),sceneButton('Social','tile','crm'),sceneButton(t('Trống','Blank'),'tile','projects')),
            group('scene-paper',...[0,1].map(i=>group('scene-row',sceneCheck(true),node('span',starterTasks.event[i][vi?1:0])))))],
        [true,t('Nhìn thẻ để biết tình hình','Read the card at a glance'),t('Thanh màu là số việc đã xong. Nhãn trên thẻ cho biết dự án có việc bị kẹt hoặc quá hạn hay không.','The bar shows how much is done. The label says whether any task is blocked or overdue.'),
          ()=>scene(group('scene-paper',group('scene-line',node('strong',sample.project),sceneHot(uiChip(t('1 bị kẹt','1 blocked'),'red'))),group('scene-line',uiBar(60),node('b','3 / 5'))))],
        [work,t('Chọn cách xem công việc','Choose a task layout'),t('Mở Kanban trên thẻ dự án để xem việc theo trạng thái. Chọn Tiến độ Gantt để xem lịch hai tuần và các việc chưa lên lịch. Trong dự án, chuyển cách xem ngay ở mục Công việc.','Open Kanban on a project card to see tasks by status. Choose Timeline / Gantt for the two-week schedule and unscheduled work. Switch layouts in the project’s Tasks section.'),
          ()=>scene(sceneSeg([t('Danh sách','List'),t('Bảng Kanban','Kanban board'),t('Tiến độ Gantt','Timeline / Gantt')],1))],
        [enabled('recognitions'),t('Ghi nhận đóng góp','Recognize contributions'),t('Tab “Đóng góp” trong dự án ghi ai đã làm gì, qua nút “Ghi nhận”. Danh sách xếp theo tên, không chấm điểm.','The “Contributions” tab records who did what with “Recognize”. People are listed by name, never scored.')],
        [true,t('Mở dự án để làm tiếp','Open the project to go on'),t('Trong dự án có việc theo hạng mục, tệp, hoạt động gần đây và ai được xem.','Inside are its tasks, files, recent activity and who can see it.'),
          ()=>scene(sceneTabs([labels.tasks,t('Tổng quan','Overview'),t('Tệp','Files'),t('Hoạt động','Activity')],0))]],
      tips:[t('Dự án chỉ hiện với nhóm của dự án, quản trị viên và người được chia sẻ.','A project is visible only to its team, administrators and people it is shared with.'),t('Lọc “Cần chú ý” để thấy ngay dự án có việc kẹt hoặc trễ.','Filter by “Needs attention” to see projects with blocked or late tasks.'),leads&&t('Dự án xong thì lưu trữ. Lịch sử vẫn giữ và khôi phục được.','Archive a finished project. Its history stays and it can be restored.')],
      go:createAction('projects'),
      show:[
        {at:mainButton,title:el=>el.textContent,text:me.can_start_first_project?firstProjectHint():teams.length?t('Bắt đầu ở đây. Mẫu Sự kiện hoặc Social có sẵn việc để giao ngay.','Start here. The Event and Social templates come with tasks ready to assign.'):t('Mỗi dự án thuộc về một nhóm, nên hãy tạo nhóm trước.','Every project belongs to a team, so create one first.')},
        {at:['.ui-metrics'],title:t('Tình hình chung','The overall picture'),text:t('Bấm một ô để chỉ xem các dự án thuộc ô đó.','Press a tile to see only those projects.')},
        {at:['.dir-card'],title:t('Mỗi thẻ là một dự án','Each card is a project'),text:t('Thẻ cho biết số việc đã xong, người tham gia và hạn cuối. Bấm vào để mở.','It shows finished tasks, people and the last deadline. Press it to open.')},
        {at:['#layout-table'],title:t('Thẻ hoặc bảng','Cards or a table'),text:t('Chọn Bảng khi muốn so nhiều dự án cùng lúc.','Choose Table to compare many projects at once.')}]},
    {key:'customers',title:writes?t('Lưu khách hàng và bước tiếp theo','Keep customers and their next step'):t('Xem khách hàng và bước tiếp theo','See customers and their next step'),
      lead:t('Mỗi khách có một người phụ trách và một việc cần làm tiếp.','Every customer has an owner and one thing to do next.'),
      words:'client customer contact điện thoại email csv nhập import excel trùng duplicate gộp merge',
      steps:[
        [leads,t('Thêm khách, chỉ cần tên','Add a customer with just a name'),t('Bấm “Thêm khách hàng”. Điện thoại và email bổ sung sau cũng được.','Press “New customer”. Phone and email can follow later.'),
          ()=>scene(group('scene-paper',sceneHot(sceneField(t('Tên khách hàng','Name'),sample.client)),group('scene-pair',sceneField(t('Điện thoại','Phone'),t('Để sau','Later')),sceneField('Email',t('Để sau','Later')))))],
        [leads,t('Ghi bước tiếp theo','Write the next step'),t('Viết ngắn việc cần làm với khách, ví dụ “Gửi báo giá”. Khách chưa có bước nằm trong bộ lọc “Thiếu bước”.','Keep it short, for example “Send the quote”. Customers without one are under the “No next step” filter.'),
          ()=>scene(group('scene-paper',sceneRow(sample.client,'Minh',sceneHot(uiChip(sample.quote,'green')))))],
        [true,t('Mở hồ sơ khách','Open the customer record'),t('Hồ sơ gom liên hệ, dự án, báo giá và lịch sử của khách.','It gathers contacts, projects, quotes and history.')+(runs?'':t(' Bạn chỉ thấy khách mình phụ trách hoặc được chia sẻ.',' You only see customers you own or that are shared with you.')),
          ()=>scene(group('scene-paper',sceneHot(sceneRow(sample.client,t('2 dự án · 1 báo giá','2 projects · 1 quote'),icon('next')))))],
        [runs&&enabled('imports'),t('Đã có danh sách? Nhập từ CSV','Already have a list? Import a CSV'),t('Bấm “Nhập / xuất CSV”, tải tệp mẫu rồi chọn tệp của bạn. Bạn xem trước từng dòng rồi mới lưu.','Press “Import / export CSV”, download the template and choose your file. You review every row before it is saved.'),
          ()=>scene(group('scene-line',sceneHot(sceneButton(t('Nhập / xuất CSV','Import / export CSV'),'','upload'))))]],
      tips:[t('Tìm được theo tên, số điện thoại hoặc email, không cần gõ dấu.','Search by name, phone or email, with or without accents.')],
      go:createAction('customers'),
      show:[
        {at:mainButton,title:el=>el.textContent,text:t('Chỉ cần tên khách. Các mục khác thêm sau.','Only the name is needed. Add the rest later.')},
        {at:['.dir-seg'],title:t('Khách nào cần bạn','Who needs you'),text:t('“Cần theo dõi” và “Thiếu bước” cho thấy khách sắp bị bỏ sót.','“Needs follow-up” and “No next step” show customers about to be missed.')},
        {at:['.dir-found .ui-tr.can-open','.dir-found .ui-tr:not(.ui-th)'],title:t('Mở hồ sơ','Open a record'),text:t('Bấm vào một dòng để xem liên hệ, dự án và lịch sử của khách.','Press a row to see contacts, projects and history.')},
        {at:['#csv-customers'],title:t('Nhập từ CSV','Import from CSV'),text:t('Đưa cả danh sách khách vào một lần, xem trước rồi mới lưu.','Bring in a whole list at once and review it before saving.')}]},
    {key:'team',title:runs?t('Mời người và phân quyền','Invite people and set roles'):t('Biết ai ở nhóm nào','See who is on which team'),
      lead:runs?t('Nhóm quyết định ai thấy dự án nào. Vai trò quyết định ai được làm gì.','Teams decide who sees a project. Roles decide what they may do.'):t('Xem đồng nghiệp cùng nhóm và vai trò của họ.','See your colleagues and their roles.'),
      words:'invite role permission vai trò quyền thành viên member onboarding người mới nghỉ việc bàn giao offboarding',
      steps:[
        [runs&&enabled('teams'),t('Tạo nhóm trước','Create a team first'),t('Đặt tên theo công việc, ví dụ Thiết kế hoặc Sự kiện. Mỗi dự án thuộc về một nhóm.','Name it after the work, such as Design or Events. Every project belongs to a team.'),
          ()=>scene(group('scene-paper',sceneHot(sceneField(t('Tên nhóm','Team name'),t('Sự kiện','Events')))))],
        [runs&&enabled('members'),t('Mời bằng email','Invite by email'),t('Nhập email, chọn vai trò rồi bấm “Xem trước”. Thư chỉ gửi khi bạn xác nhận.','Enter an email, choose a role and press “Review”. The message is sent only after you confirm.'),
          ()=>scene(group('scene-paper',sceneField('Email','lan@congty.vn'),group('scene-line',sceneField(t('Vai trò','Role'),roles.member),sceneHot(sceneButton(t('Xem trước','Review'),'primary')))))],
        [runs&&enabled('teams')&&enabled('members'),t('Thêm người vào nhóm','Add people to a team'),t('Khi đồng nghiệp đã đăng nhập, mở menu ở cuối dòng tên họ và chọn “Thêm vào nhóm”. Chưa ở nhóm nào thì họ chưa thấy dự án và chưa nhận được việc. Quản trị viên không cần bước này.','Once a colleague has signed in, open the menu at the end of their row and choose “Add to a team”. Until then they see no projects and cannot be given tasks. Administrators do not need this.'),
          ()=>scene(group('scene-paper',sceneRow('Lan',roles.member,sceneHot(sceneButton(t('Thêm vào nhóm','Add to a team'))))))],
        [enabled('members'),t('Chọn đúng vai trò','Know the roles'),t('Phần lớn mọi người là Thành viên. Trưởng nhóm tạo được dự án và giao việc. Chỉ xem phù hợp với khách mời.','Most people are members. A team lead creates projects and assigns work. Viewer suits guests.'),
          ()=>scene(group('scene-paper',...['lead','member','viewer'].map(key=>sceneRow(roles[key],teamRoleAbout(key)))))],
        [!runs,t('Xem nhóm của bạn','See your team'),t('Danh sách cho biết vai trò và nhóm của từng người. Bấm vào tên để xem chi tiết.','The list shows each person’s role and teams. Press a name for details.'),
          ()=>scene(group('scene-paper',sceneHot(sceneRow('Lan',roles.member,uiChip(t('Sự kiện','Events'))))))]],
      tips:[runs&&t('Khi có người nghỉ, chọn “Cho nghỉ và bàn giao” để chuyển việc và khách hàng của họ trước.','When someone leaves, use “Offboard and hand over” to move their tasks and customers first.'),t('Không ai tự đổi được vai trò của mình.','Nobody can change their own role.')],
      go:runs&&(!teams.length&&enabled('teams')?button(t('Tạo nhóm','New team'),()=>newTeam()):enabled('members')&&button(t('Mời thành viên','Invite teammate'),()=>invite())),
      show:[
        {at:mainButton,title:el=>el.textContent,text:t('Bạn xem lại trước khi thư mời được gửi.','You review the invitation before it is sent.')},
        {at:['.team-list'],title:t('Các nhóm','Teams'),text:t('Chọn một nhóm để chỉ xem người trong nhóm đó.','Choose a team to see only its people.')},
        {at:['.team-table'],title:t('Từng người','Each person'),text:runs?t('Đổi vai trò, thêm vào nhóm hoặc cho nghỉ ngay trên dòng này.','Change a role, add to a team or offboard from the row.'):t('Vai trò và nhóm của từng người.','Each person’s role and teams.')},
        {at:['#team-roles'],title:t('Vai trò làm được gì','What each role can do'),text:runs?t('Xem ở đây trước khi chọn vai trò cho ai đó.','Check here before you choose a role for someone.'):t('Mỗi vai trò được xem và làm những gì.','What each role can see and do.')}]},
    {key:'calendar',title:manager&&writes?t('Xếp lịch hẹn và duyệt nội dung','Plan appointments and review content'):t('Lịch hẹn và lịch nội dung','Appointments and planned posts'),
      lead:t('Lịch hẹn, hạn việc và lịch đăng bài nằm trên cùng một tuần.','Appointments, deadlines and planned posts share one week.'),
      words:'meeting đặt lịch họp hẹn cuộc họp bài đăng content brief duyệt review ics google calendar',
      steps:[
        [writes&&enabled('calendar'),t('Thêm lịch hẹn','Add an appointment'),t('Bấm “Thêm lịch hẹn” hoặc bấm vào ô trống trong tuần. Giờ là giờ Việt Nam. Lịch trùng giờ sẽ bị từ chối, bạn chỉ cần chọn giờ khác.','Press “New appointment” or an empty slot in the week. Times are Vietnam time. A clashing appointment is refused, so pick another time.'),
          ()=>scene(group('scene-week',...['T2','T3','T4','T5'].map((day,i)=>group('',node('small',vi?day:['Mon','Tue','Wed','Thu'][i]),i===1?node('span','09:00','blue'):i===2?sceneHot(node('span','+','new')):node('span')))))],
        [enabled('calendar'),t('Chọn lịch của ai','Choose whose calendar'),t('“Của tôi” cho lịch riêng, '+(byTeam?'“'+byTeam+'” cho cả nhóm.':'“Tất cả được xem” cho mọi lịch bạn được xem.')+' Lịch đặt “Chỉ mình tôi” thì người khác không thấy.','“Mine” is your own calendar, '+(byTeam?'“'+byTeam+'” shows the team.':'“All I can see” shows everything you may see.')+' An appointment set to “Just me” stays hidden from others.'),
          ()=>scene(sceneSeg([t('Của tôi','Mine'),byTeam,t('Tất cả được xem','All I can see')].filter(Boolean),0))],
        [manager&&writes&&enabled('campaigns')&&enabled('projects'),t('Duyệt bài trước khi đăng','Review posts before they go out'),t('Ở mục Lịch nội dung, mở bài rồi chọn duyệt hoặc trả lại kèm góp ý. TOPBXB không tự đăng bài.','Under Content calendar, open a post and approve it or return it with feedback. TOPBXB never publishes by itself.'),
          ()=>scene(group('scene-paper',sceneRow(t('Bài mở màn chiến dịch','Campaign opener'),t('Chờ bạn duyệt','Waiting for your review')),group('scene-line',sceneHot(sceneButton(t('Duyệt','Approve'),'primary','check')),sceneButton(t('Trả lại để sửa','Return for edits')))))],
        [!(manager&&writes)&&enabled('campaigns')&&enabled('projects'),t('Theo dõi bài sắp đăng','Follow planned posts'),t('Mục Lịch nội dung cho biết bài nào đang soạn, chờ duyệt hoặc đã duyệt. Quản lý duyệt bài trên trang riêng, và TOPBXB không tự đăng bài.','Content calendar shows which posts are drafts, in review or approved. A manager approves them on a private page, and TOPBXB never publishes by itself.'),
          ()=>scene(group('scene-paper',sceneRow(t('Bài mở màn chiến dịch','Campaign opener'),t('Thứ Sáu','Friday'),sceneHot(uiChip(t('Chờ duyệt','In review'),'blue')))))]],
      tips:[enabled('calendar')&&t('“Xuất .ics” đưa lịch sang Google Calendar hoặc Outlook.','“Export .ics” takes your calendar to Google Calendar or Outlook.'),t('Lịch hẹn không tự gửi thư mời ra ngoài.','An appointment never sends invitations outside.')],
      go:writes&&enabled('calendar')&&button(t('Thêm lịch hẹn','New appointment'),primary),
      show:[
        {at:mainButton,title:el=>el.textContent,text:t('Đặt tên, giờ và ai được xem.','Set a name, a time and who can see it.')},
        {at:['.ops-bar .ui-tabs'],title:t('Tuần và nội dung','Week and content'),text:t('Chuyển giữa lịch tuần và lịch đăng bài.','Switch between the week and planned posts.')},
        {at:['.ops-bar .ui-seg'],title:t('Lịch của ai','Whose calendar'),text:byTeam?t('Chọn của bạn, theo nhóm hoặc tất cả lịch bạn được xem.','Choose yours, a team or everything you can see.'):t('Chọn của bạn hoặc tất cả lịch bạn được xem.','Choose yours or everything you can see.')},
        {at:['#cal-export'],title:t('Mang lịch đi','Take it with you'),text:t('Tải tệp .ics để mở trong Google Calendar hoặc Outlook.','Download an .ics file for Google Calendar or Outlook.')}]},
    {key:'crm',title:t('Gọi lại khách đúng hẹn','Follow up with customers on time'),
      lead:t('Danh sách cho biết hôm nay cần liên hệ ai và vì sao.','The list says who to contact today, and why.'),
      words:'lead khách tiềm năng phễu funnel follow up gọi lại chăm sóc segment phân nhóm',
      steps:[
        [true,t('Xem ai cần liên hệ','See who to contact'),t('Mục Theo dõi xếp khách theo ngày hẹn. Khách quá hẹn nằm trên cùng.','Follow-ups are sorted by date, with overdue customers first.'),
          ()=>scene(group('scene-paper',sceneHot(sceneRow(sample.client,sample.quote,uiChip(t('Hôm nay','Today'),'amber')))))],
        [writes,t('Liên hệ xong thì bấm “Xong”','Press “Done” after contact'),t('Ngày hẹn và bước cũ được xóa, lịch sử vẫn giữ lại.','The date and step are cleared, and the history keeps them.'),
          ()=>scene(group('scene-paper',sceneRow(sample.client,sample.quote,sceneHot(sceneButton(t('Xong','Done'),'','check')))))],
        [writes,t('Đặt bước tiếp theo','Set the next step'),t('Ghi cần làm gì và ngày cần liên hệ. Hệ thống không tự gửi tin cho khách.','Write what to do and when. Nothing is ever sent to the customer.'),
          ()=>scene(group('scene-paper',group('scene-pair',sceneField(t('Cần làm gì','What to do'),t('Gọi chốt ngày','Call to fix a date')),sceneHot(sceneField(t('Ngày cần liên hệ','Follow-up date'),'22/12')))))]],
      tips:[t('Mục Phễu cho thấy khách đang dừng ở giai đoạn nào nhiều nhất.','The Funnel tab shows where customers stop most often.')],
      go:leads&&button(t('Thêm khách tiềm năng','Add lead'),primary),
      show:[
        {at:mainButton,title:el=>el.textContent,text:t('Ghi tên, cách liên hệ và ngày cần gọi lại.','Add a name, a contact and when to call back.')},
        {at:['.biz>.ui-tabs'],title:t('Các mục chăm sóc','Care sections'),text:t('Theo dõi để làm hằng ngày, Phễu để nhìn tổng thể.','Follow-ups for every day, Funnel for the whole picture.')},
        {at:['.biz .ui-tr:not(.ui-th)'],title:t('Một khách cần liên hệ','A customer to contact'),text:writes?t('Bấm “Xong” khi đã liên hệ, hoặc đặt bước mới.','Press “Done” once you have made contact, or set a new step.'):t('Ngày hẹn, bước tiếp theo và người phụ trách của khách.','The date, the next step and who looks after the customer.')}]},
    {key:'sales',title:t('Theo dõi cơ hội đến khi giao đơn','Follow a deal until it is delivered'),
      lead:t('Một cơ hội đi từ lúc khách quan tâm đến báo giá, hợp đồng và đơn hàng.','A deal goes from first interest to quote, contract and order.'),
      words:'deal quote tạo báo giá hợp đồng contract order đơn hàng dự báo forecast pipeline',
      steps:[
        [true,t('Tạo cơ hội','Create a deal'),t('Chọn khách hàng, đặt tên, giá trị dự kiến và ngày dự kiến chốt.','Choose the customer, then add a name, an expected value and a closing date.'),
          ()=>scene(group('scene-paper',sceneField(t('Khách hàng','Customer'),sample.client),sceneHot(sceneField(t('Giá trị dự kiến (đ)','Expected value (VND)'),'120.000.000'))))],
        [true,t('Kéo thẻ khi khách tiến thêm','Move the card as it advances'),t('Kéo thẻ sang cột bên cạnh hoặc chọn “Chuyển giai đoạn” trong menu của thẻ. Mỗi lần chuyển cần một lý do ngắn.','Drag the card to the next column or use “Move stage” in its menu. Each move needs a short reason.'),
          ()=>scene(group('scene-lanes',group('',node('small',t('Đủ điều kiện','Qualified')),node('span',null,'gone')),group('',node('small',t('Đề xuất','Proposal')),sceneHot(node('span',sample.client)))))],
        [true,t('Lập báo giá từ cơ hội','Quote from the deal'),t('Chọn sản phẩm trong bảng giá. Báo giá lưu nội bộ, bạn tự sao chép để gửi khách.','Pick products from the price list. The quote is saved internally and you copy it to send.'),
          ()=>scene(group('scene-paper',sceneRow(t('Dàn dựng sân khấu','Stage build'),'2 × 15.000.000',node('b','30.000.000')),group('scene-line',node('strong',t('Tổng báo giá','Quote total')),sceneHot(sceneButton(t('Sao chép để gửi','Copy to send'),'','copy')))))]],
      tips:[t('Thêm sản phẩm ở mục Bảng giá trước khi lập báo giá đầu tiên.','Add products under Price list before the first quote.')],
      go:writes&&customers.length>0&&button(t('Tạo cơ hội','New deal'),primary),
      show:[
        {at:mainButton,title:el=>el.textContent,text:t('Mỗi cơ hội gắn với một khách hàng.','Every deal belongs to a customer.')},
        {at:['.sl-nav .ui-tabs'],title:t('Theo từng chặng','Stage by stage'),text:t('Từ cơ hội, báo giá, hợp đồng đến đơn hàng và hỗ trợ.','From deals and quotes to contracts, orders and support.')},
        {at:['.sl-board','.sl-block'],title:t('Cơ hội theo giai đoạn','Deals by stage'),text:t('Kéo thẻ sang cột mới khi khách tiến thêm một bước.','Drag a card to a new column when the customer moves on.')}]},
    {key:'finance',title:t('Ghi thu chi và theo dõi công nợ','Record cash and follow invoices'),
      lead:t('Sổ nội bộ bằng VND. TOPBXB không chuyển tiền và không xuất hóa đơn điện tử.','An internal ledger in VND. TOPBXB never moves money or issues e-invoices.'),
      words:'invoice hóa đơn công nợ phải thu phải trả ngân sách budget mua hàng purchase khóa sổ kế toán',
      steps:[
        [true,t('Xem khoản cần xử lý','See what needs action'),t('Mục Cần xử lý gom hóa đơn quá hạn, sắp đến hạn và đề nghị mua chờ duyệt.','Action needed gathers overdue and upcoming invoices and purchases waiting for approval.'),
          ()=>scene(group('scene-paper',sceneHot(sceneRow(sample.client,t('Phải thu','To collect'),uiChip(t('Quá hạn','Overdue'),'amber'),node('b','24.000.000 ₫')))))],
        [true,t('Ghi thu chi','Record cash'),t('Chọn loại, nhập số tiền và trung tâm chi phí. Ghi nhầm thì dùng “Ghi đảo”, dòng cũ vẫn giữ lại.','Choose the type, the amount and the cost center. Use “Reverse entry” for a mistake, and the first line stays.'),
          ()=>scene(group('scene-paper',group('scene-pair',sceneField(t('Loại giao dịch','Cash flow'),t('Chi','Expense')),sceneHot(sceneField(t('Số tiền (₫)','Amount (₫)'),'5.000.000')))))],
        [true,t('Đối chiếu và khóa sổ cuối tháng','Reconcile and close the month'),t('Trong Báo cáo tháng, nhập biến động theo sao kê. Khi chênh lệch bằng 0, chủ công ty khóa sổ.','Under Monthly report, enter the net change on the bank statement. At a difference of 0 the owner closes the month.'),
          ()=>scene(group('scene-paper',sceneRow(t('Chênh lệch','Difference'),'',node('b','0 ₫')),group('scene-line',sceneHot(sceneButton(t('Khóa sổ','Close month'),'primary','lock')))))]],
      tips:[t('Tạo trung tâm chi phí trước, vì mọi khoản thu chi đều thuộc về một trung tâm.','Create a cost center first, because every entry belongs to one.')],
      go:writes&&button(t('Ghi thu chi','Record cash'),primary),tab:'cash',
      show:[
        {at:['.biz .ui-tabs'],title:t('Các mục tài chính','Finance sections'),text:t('Bắt đầu mỗi ngày ở Cần xử lý.','Start each day under Action needed.')},
        {at:['.ui-metrics'],title:t('Con số cần nhớ','The numbers to know'),text:t('Khoản phải thu, phải trả, chi trong tháng và đề nghị chờ duyệt.','What to collect, what to pay, this month’s spending and purchases to approve.')},
        {at:['.fin-due-list .ui-tr:not(.ui-th)','.fin-due-list'],title:t('Hóa đơn cần xử lý','Invoices to act on'),text:t('Mở hóa đơn để ghi thu, ghi chi hoặc xem đã trả bao nhiêu.','Open one to record a payment or see what was paid.')}]},
    {key:'people',title:t('Chấm công, mục tiêu và phiếu lương','Time, goals and pay statements'),
      lead:runs?t('Duyệt giờ làm, theo dõi mục tiêu và tính lương gộp nội bộ.','Approve hours, follow goals and draft internal gross pay.'):writes?t('Ghi giờ làm, cập nhật mục tiêu và xem phiếu lương của riêng bạn.','Record your hours, update your goals and see your own pay statement.'):t('Xem mục tiêu và phiếu lương của riêng bạn.','See your goals and your own pay statement.'),
      words:'attendance chấm công ca làm shift xem lương payroll payslip salary kpi okr goal mục tiêu',
      steps:[
        [writes&&enabled('attendance'),t('Ghi ca làm','Record a shift'),t('Bấm “Ghi ca làm”, chọn giờ bắt đầu và kết thúc. Ca qua đêm cũng ghi được.','Press “Record shift” and set the start and end. Overnight shifts work too.'),
          ()=>scene(group('scene-paper',group('scene-pair',sceneField(t('Bắt đầu','Start'),'08:30'),sceneHot(sceneField(t('Kết thúc','End'),'17:30')))))],
        [enabled('attendance')&&(runs||writes),runs?t('Duyệt ca của nhóm','Approve the team’s shifts'):t('Chờ duyệt','Wait for approval'),runs?t('Chọn Duyệt, hoặc Từ chối kèm lý do.','Choose Approve, or Reject with a reason.')+(me.role==='owner'?'':t(' Bạn không tự duyệt được giờ của mình.',' You cannot approve your own hours.')):t('Quản trị viên duyệt từng ca. Nếu bị từ chối, bạn đọc lý do rồi sửa và gửi lại.','An administrator approves each shift. If one is rejected, read the reason, correct it and it goes back for review.'),
          ()=>scene(group('scene-paper',sceneRow('Lan','08:30 – 17:30',...(runs?[sceneHot(sceneButton(t('Duyệt','Approve'),'primary'))]:[uiChip(t('Chờ duyệt','Pending'),'amber')]))))],
        [enabled('goals'),writes?t('Cập nhật mục tiêu','Update goals'):t('Xem mục tiêu','See goals'),writes?t('Nhập tổng đến hiện tại, không nhập phần tăng thêm. Có mục tiêu tự đếm từ công việc đã xong.','Enter the total so far, not the increase. Some goals count finished tasks by themselves.'):t('Thanh màu cho biết đã đạt bao nhiêu so với mục tiêu.','The bar shows how far the goal has come.'),
          ()=>scene(group('scene-paper',node('strong',t('Hoàn thành 20 sự kiện','Deliver 20 events')),group('scene-line',uiBar(65),node('b','13 / 20'))))],
        [enabled('payroll'),t('Xem phiếu lương','See pay statements'),t('Phiếu lương hiện khi kỳ lương đã khóa. Mỗi người chỉ thấy phiếu của mình.','A statement appears once the period is locked. Everyone sees only their own.'),
          ()=>scene(group('scene-paper',sceneRow(t('Lương gộp tháng 12','Gross pay for December'),t('Chỉ bạn thấy','Only you can see this'),icon('lock'))))]],
      tips:[t('Đổi tháng ở góc trên để xem kỳ trước.','Change the month at the top to see an earlier period.')],
      go:writes&&enabled('attendance')&&button(t('Ghi ca làm','Record shift'),primary),
      show:[
        {at:mainButton,title:el=>el.textContent,text:t('Ghi giờ bắt đầu và kết thúc, rồi chờ duyệt.','Set the start and end, then wait for approval.')},
        {at:['.biz>.ui-tabs'],title:t('Ba mục nhân sự','Three sections'),text:t('Chấm công, mục tiêu và phiếu lương.','Attendance, goals and pay statements.')},
        {at:['#month'],title:t('Chọn tháng','Choose a month'),text:t('Mọi số liệu trên trang theo tháng này.','Everything on the page follows this month.')}]},
    {key:'settings',title:writes&&enabled('schedules')?t('Nhắc việc và giao diện của bạn','Your reminders and appearance'):t('Giao diện và ngôn ngữ của bạn','Your appearance and language'),
      lead:writes&&enabled('schedules')?t('Chọn giờ nhận bản tin sáng, kênh nhận và giao diện sáng hoặc tối.','Choose when the morning brief arrives, where it goes and a light or dark look.'):t('Chọn giao diện sáng hoặc tối và ngôn ngữ bạn quen dùng.','Choose a light or dark look and the language you prefer.'),
      words:'reminder nhắc việc giờ yên lặng email mật khẩu password sign in đăng nhập mode zalo discord telegram dark tối sáng ngôn ngữ language mcp chatgpt claude kết nối',
      steps:[
        [writes&&enabled('schedules'),t('Chọn giờ nhận bản tin sáng','Choose the morning brief time'),t('Bấm “'+remindLabel()+'”. Bản tin liệt kê việc đến hạn trong ngày và chỉ gửi cho bạn.','Press “'+remindLabel()+'”. The brief lists what is due and goes only to you.'),
          ()=>scene(group('scene-paper',group('scene-line',icon('bell'),uiTwo(t('Bản tin buổi sáng','Morning brief'),t('Thứ Hai – Thứ Sáu','Monday – Friday')),sceneHot(node('b','08:30','scene-time')))))],
        [writes&&enabled('schedules'),t('Nhận ở nơi bạn hay đọc','Get it where you read'),t('Email dùng được ngay nếu công ty đã nối. Muốn nhận qua Zalo, Discord hoặc Telegram, nhắn riêng cho Dewee “Kết nối nhắc việc TOPBXB tại đây”.','Email works at once when your company has connected it. For Zalo, Discord or Telegram, message Dewee “Connect TOPBXB reminders here”.'),
          ()=>scene(group('scene-line',sceneHot(sceneButton('Email','tile on','mail')),sceneButton('Zalo','tile','crm'),sceneButton('Telegram','tile','send')))],
        [true,t('Chọn giao diện và ngôn ngữ','Choose a look and a language'),t('Sáng, Tối hoặc theo máy. Tiếng Việt và tiếng Anh đổi lúc nào cũng được.','Light, dark or the same as your device. Switch between Vietnamese and English at any time.'),
          ()=>scene(sceneSeg([modeLabels.light,modeLabels.dark,modeLabels.system],1))],
        [runs,t('Tắt phần công ty chưa dùng','Turn off what you do not use'),t('Mục Tính năng công ty ẩn các trang chưa cần. Dữ liệu vẫn giữ, bật lại là thấy đủ.','Company features hides pages you do not need. The data stays and returns when you turn them on.'),
          ()=>scene(group('scene-paper',sceneRow(labels.sales,t('Đang ẩn với mọi người','Hidden from everyone'),sceneHot(node('span',null,'scene-toggle')))))]],
      tips:[t('TOPBXB không dùng mật khẩu. Mỗi lần đăng nhập, bạn nhận một mã qua email.','TOPBXB has no password. Each time you sign in, a code arrives by email.'),t('Muốn hỏi TOPBXB từ ChatGPT hoặc Claude, xem mục Tài liệu cho trợ lý (MCP).','To ask TOPBXB from ChatGPT or Claude, see For assistants (MCP).')],
      go:writes&&enabled('schedules')&&schedule&&schedule.destination?.effective!=='unavailable'&&button(schedule.active?t('Chỉnh giờ nhắc','Edit reminder times'):t('Chọn giờ nhắc','Choose reminder times'),()=>chooseSchedule()),
      show:[
        {at:['#set-reminders'],title:t('Nhắc việc riêng','Private reminders'),text:t('Chọn giờ nhận bản tin sáng và khoảng yên lặng buổi tối.','Choose the morning brief time and quiet hours for the evening.')},
        {at:['.set-channels'],title:t('Nơi nhận','Where they arrive'),text:t('Chọn kênh bạn hay đọc nhất.','Choose the channel you read most.')},
        {at:['.set-grid .appearance'],title:t('Giao diện','Appearance'),text:t('Đổi sáng, tối hoặc theo máy.','Switch between light, dark and your device.')},
        {at:['.ui-tabs'],title:t('Các mục cài đặt','Settings sections'),text:runs?t('Bật tắt tính năng công ty và kết nối trợ lý nằm ở đây.','Company features and assistant connections are here.'):t('Đăng nhập và kết nối trợ lý nằm ở đây.','Sign-in and assistant connections are here.')}]},
    {key:'basics',title:t('Tìm nhanh, hỏi Dewee và phím tắt','Quick find, Ask Dewee and shortcuts'),symbol:'search',
      lead:t('Ba cách để làm nhanh hơn ở bất cứ trang nào.','Three ways to be faster on any page.'),
      words:'search tìm kiếm shortcut phím tắt keyboard dewee trợ lý ai chat ctrl k',
      steps:[
        [true,t('Tìm nhanh thay cho lục từng trang','Find it instead of browsing'),t('Bấm ô tìm phía trên hoặc '+keys+' K. Gõ một phần tên việc, khách hoặc trang, không cần dấu.','Press the search box at the top or '+keys+' K. Type part of a task, customer or page name.'),
          ()=>scene(sceneHot(group('scene-search',icon('search'),node('span',vi?'phong nen':'backdrop'),node('kbd',keys+' K'))),group('scene-paper',sceneRow(sample.task,labels.tasks,icon('check'))))],
        [ask,t('Hỏi Dewee bằng câu ngắn','Ask Dewee in a short sentence'),document.querySelector('meta[name="dewee-chat"]')?t('Khung mở ở chế độ trò chuyện: hỏi tự do. Bấm “Lệnh nhanh” để dùng câu có sẵn. Dewee chỉ dùng dữ liệu bạn được xem.','The panel opens in free chat: ask anything. Press “Commands” for ready-made sentences. Dewee uses only what you can see.')
          :t('Bấm một câu có sẵn như “Tóm tắt ngày của tôi”. Câu trả lời chỉ dùng dữ liệu bạn được xem.','Pick a ready-made sentence such as “Summarize my day”. Answers use only what you can see.'),
          ()=>scene(group('scene-line',sceneHot(sceneButton(t('Tóm tắt ngày của tôi','Summarize my day'),'tile on','spark')),sceneButton(t('Việc nào đang kẹt?','Which tasks are blocked?'),'tile')))],
        [ask&&writes,t('Dewee luôn hỏi lại trước khi lưu','Dewee always asks before saving'),t('Khi bạn nhờ đổi hạn hoặc cập nhật việc, Dewee cho xem thay đổi trước. Chỉ lưu khi bạn bấm “Xác nhận”.','When you ask for a change, Dewee shows it first. It is saved only when you press “Confirm”.'),
          ()=>scene(group('scene-paper',sceneRow(sample.task,t('Hạn chót','Due date'),node('del','20/12'),node('b','22/12')),group('scene-line',sceneHot(sceneButton(t('Xác nhận','Confirm'),'primary','check')),sceneButton(t('Hủy','Cancel')))))],
        [true,t('Vài phím tắt nên nhớ','A few shortcuts worth knowing'),t(keys+' K mở Tìm nhanh'+(ask?', '+keys+' J mở Dewee':'')+(writes?', '+keys+' Enter lưu việc đang sửa':'')+', Esc đóng cửa sổ.',keys+' K opens Quick find'+(ask?', '+keys+' J opens Dewee':'')+(writes?', '+keys+' Enter saves the task you are editing':'')+', Esc closes a window.'),
          ()=>scene(group('scene-line',node('kbd',keys+' K'),ask&&node('kbd',keys+' J'),writes&&node('kbd',keys+' Enter'),node('kbd','Esc')))]],
      tips:[t('Trong Tìm nhanh, dùng mũi tên để chọn và Enter để mở.','In Quick find, use the arrow keys to choose and Enter to open.')],
      go:button(t('Mở Tìm nhanh','Open Quick find'),()=>openQuickFinder()),show:null}
  ]
  return list.filter(topic=>topic.steps.some(step=>step[0])).filter(topic=>topic.key==='basics'||topic.key==='settings'||!byId('nav-'+topic.key).hidden)
    .map(topic=>({...topic,symbol:topic.symbol||topic.key,steps:topic.steps.filter(step=>step[0]).map(([,title,text,picture])=>({title,text,picture})),tips:topic.tips.filter(Boolean)}))
}
`
