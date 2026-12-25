export const briefsView = String.raw`
function copyAction(label,value,symbol='copy',cls=''){
  const status=node('small');status.setAttribute('role','status')
  const control=button(label,async()=>{
    try{await navigator.clipboard.writeText(value);status.textContent=t('Đã sao chép.','Copied.')}
    catch{
      const input=node('input');input.readOnly=true;input.value=value;input.setAttribute('aria-label',label)
      status.replaceChildren(node('span',t('Chọn Sao chép trên thiết bị.','Use Copy on your device.')),input)
      input.select()
    }
  },cls)
  opsIcon(symbol,control)
  return group('b-detail',control,status)
}
const briefChannels=[['zernio','Zernio'],['studix','Studix'],['multix','Multix'],['google_workspace','Google Workspace'],['ak_render','AK Render']]
const briefStates={draft:t('Đang soạn','Draft'),review:t('Chờ duyệt','In review'),approved:t('Đã duyệt','Approved'),claimed:t('Đã nhận bàn giao','Claimed'),delivered:t('Đã ghi biên nhận','Receipt recorded'),cancelled:statuses.cancelled}
const briefFormats=[['text',t('Chữ','Text')],['photo',t('Ảnh','Photo')],['video','Video'],['motion_video',t('Video motion','Motion video')]]
const briefFormat=r=>briefFormats.find(x=>x[0]===r.format)?.[1]
// An update replaces the draft, so it sends back every field it does not change.
const briefUpdate=(r,change)=>({brief_ref:r.ref,expected_version:r.version,title:r.title,body:r.body,provider:r.provider,destination:r.destination,...(r.scheduled_at?{scheduled_at:r.scheduled_at}:{}),...change})
function briefMedia(r,edit){
  if(!r.media?.length&&!edit)return null
  const rows=(r.media||[]).map(m=>{
    const open=link(m.name,m.url||m.download_path)
    open.target='_blank';open.rel='noopener noreferrer'
    return group('spread',group('b-detail',open,node('small',[m.mime,m.url?new URL(m.url).host:t('Tệp của dự án','Project file'),
      m.url&&t('TOPBXB chưa đối chiếu liên kết với mã này','TOPBXB has not checked the link against this digest')].filter(Boolean).join(' · ')),node('small','sha256 '+m.sha256,'brief-digest')),
      edit&&button(t('Gỡ','Remove'),()=>openForm(t('Gỡ tệp','Remove file'),[node('p',m.name)],(v,w)=>w('briefs_update',briefUpdate(r,{media:r.media.filter(x=>x!==m)})),t('Gỡ','Remove')),'quiet'))
  })
  return group('b-detail',node('strong',t('Ảnh và video','Photos and videos')),...rows,
    !rows.length&&node('small',t('Chưa gắn tệp nào.','Nothing attached yet.')),
    edit&&r.media.length<10&&group('ui-actions',
      enabled('files')&&button(t('Gắn tệp của dự án','Attach a project file'),()=>briefPick(r)),
      button(t('Gắn liên kết','Attach a link'),()=>openForm(t('Gắn liên kết','Attach a link'),[
        briefLongLink(),field('name',t('Tên tệp','File name')),
        field('mime',t('Loại tệp','File type'),[['image/jpeg','JPG'],['image/png','PNG'],['image/webp','WebP'],['video/mp4','MP4']]),
        briefDigest()],
        (v,w)=>w('briefs_update',briefUpdate(r,{media:[...r.media,v]})))))
  )
}
function briefLongLink(){
  const f=field('url',t('Liên kết https của tệp','Https link to the file'),'url')
  f.querySelector('input').maxLength=2000
  return f
}
function briefDigest(){
  const f=field('sha256','SHA-256'),input=f.querySelector('input')
  input.pattern='[a-fA-F0-9]{64}';input.title=t('64 ký tự 0-9, a-f','64 characters 0-9, a-f')
  return f
}
async function briefPick(r){
  const files=[]
  try{
    let before
    do{
      const page=await call('files_list',{kind:'project',ref:r.project_ref,limit:100,...(before?{before}:{})})
      files.push(...page.files);before=page.next
    }while(before)
  }catch(err){return notice(err.message,'error')}
  const taken=new Set(r.media.map(m=>m.file_ref))
  const usable=files.filter(f=>f.own&&(f.mime.startsWith('image/')||f.mime==='video/mp4')&&!taken.has(f.file_ref))
  openForm(t('Gắn tệp của dự án','Attach a project file'),usable.length
    ?[field('file_ref',t('Tệp','File'),usable.map(f=>[f.file_ref,f.name+' · v'+f.version]))]
    :[node('p',t('Dự án chưa có ảnh hoặc video nào khác. Tải lên ở trang dự án trước.','This project has no other photo or video. Upload one on the project page first.'))],
    usable.length?(v,w)=>w('briefs_update',briefUpdate(r,{media:[...r.media,v]})):null)
}
const briefOrder=['draft','review','approved','claimed','delivered']
// The server ranks the queue by risk and names the next permitted step for this person.
function briefChip(r,guide){
  if(guide?.action==='blocked')return uiChip(t('Cần gỡ vướng','Blocked'),'red','block')
  if(r.status==='claimed')return uiChip(t('Chưa rõ đã đăng','Delivery unconfirmed'),'red','alert')
  if(r.status==='review')return uiChip(guide?.action==='review'?t('Chờ bạn duyệt','Needs your approval'):briefStates.review,'blue','edit')
  if(guide?.action==='revise'||r.feedback)return uiChip(t('Trả lại để sửa','Returned for edits'),'amber','swap')
  if(r.status==='approved')return uiChip(t('Đã duyệt · chờ nhận','Approved · to claim'),'green','check')
  if(r.status==='delivered')return uiChip(briefStates.delivered,'green','check')
  return uiChip(briefStates[r.status])
}
async function contentPage(root,top,tabs,plans){
  const p=params(),write=opsWrites(),project=projects.find(x=>x.ref===p.get('project')),byDay=p.get('mode')==='date'
  const queue=await readAll('briefs_queue',project?{project_ref:project.ref}:{})
  const guides=new Map(queue.map(r=>[r.ref,r]))
  const linked=p.get('review')||p.get('plan'),wanted=linked||p.get('brief')
  const rows=plans.filter(r=>!project||r.project_ref===project.ref)
  const open=queue.map(q=>rows.find(r=>r.ref===q.ref)).filter(Boolean)
  const needsMe=r=>{const action=guides.get(r.ref).action;return action==='blocked'?manager:!['view','await_review'].includes(action)}
  const listed=byDay?[...rows].sort((a,b)=>(a.scheduled_at||'z').localeCompare(b.scheduled_at||'z')):[...open.filter(needsMe),...open.filter(r=>!needsMe(r))]
  const chosen=wanted&&plans.find(r=>r.ref===wanted),active=chosen||listed[0]
  uiHead(top,{title:t('Lịch nội dung','Content calendar'),
    text:t('Nháp → duyệt → nhận bàn giao → ghi biên nhận · mỗi bài có một người chịu trách nhiệm','Draft → approve → claim → record the receipt · one person is responsible for each post')})
  if(write&&projects.length)barAction(opsId('new-brief',button(t('+ Tạo kế hoạch bài','+ Plan a post'),()=>briefEdit(),'primary')))
  const pick=select([['',t('Mọi dự án','All projects')],...choices(projects)],project?.ref)
  pick.id='brief-project';pick.setAttribute('aria-label',t('Dự án','Project'));pick.onchange=()=>bParam({project:pick.value,brief:null,review:null,plan:null,version:null})
  root.append(group('ops-bar',tabs,group('ui-actions',projects.length>1&&pick,
    uiSeg([['queue',t('Hàng đợi','Queue')],['date',t('Theo ngày đăng','By date')]],byDay?'date':'queue',key=>bParam({mode:key==='date'?key:null}),t('Cách xem','View'),'brief-mode'))))
  if(linked&&!chosen)root.append(uiNote('amber',t('Kế hoạch này không còn khả dụng','This plan is unavailable'),t('Có thể nó đã bị xóa, hoặc bạn không còn quyền xem dự án.','It may be gone, or you can no longer see its project.')))
  else if(linked&&Number(p.get('version'))!==chosen.version)root.append(uiNote('amber',t('Kế hoạch đã thay đổi sau khi liên kết được gửi','The plan changed after this link was sent'),
    t('Bạn đang xem bản '+chosen.version+'. Đọc lại nội dung và nơi đăng trước khi quyết định.','You are viewing version '+chosen.version+'. Read the copy and destination again before deciding.')))
  if(!active){
    root.append(uiEmpty('calendar',rows.length?t('Không còn bài nào cần xử lý','Nothing left in the queue'):t('Lên kế hoạch bài đầu tiên','Plan the first post'),
      rows.length?t('Bài đã ghi biên nhận nằm trong Theo ngày đăng.','Recorded posts are under By date.'):projects.length?t('Tạo bản nháp để nhóm cùng duyệt trước khi đăng.','Create a draft for the team to review before it goes out.'):t('Tạo dự án để bắt đầu lên lịch nội dung.','Start with a project to plan content.'),
      !projects.length&&enabled('projects')&&link(t('Mở dự án','Open projects'),'#projects'),helpLink()))
    return
  }
  const tile=r=>{
    const guide=guides.get(r.ref),el=opsId('brief:'+r.ref,button('',()=>bParam({brief:r.ref,review:null,plan:null,version:null}),'brief-tile'))
    if(r===active)el.setAttribute('aria-current','true')
    el.append(group('spread',briefChip(r,guide),uiAvatar(r.assignee_name,24)),node('strong',r.title+' · '+r.destination),
      node('small',[t('Bản ','Version ')+r.version,r.scheduled_at?opsDay(r.scheduled_at)+' '+opsTime(r.scheduled_at):t('Chưa có giờ đăng','No planned time'),guide?.overdue&&t('Quá giờ','Overdue'),r.assignee_name].filter(Boolean).join(' · '),guide?.overdue?'amber':''))
    return el
  }
  const part=(title,items)=>items.length?group('brief-group',node('h3',title),...items.map(tile)):null
  const left=byDay?[...new Set(listed.map(r=>r.scheduled_at?bDay(r.scheduled_at):''))].map(day=>part(day?opsDay(day):t('Chưa có giờ đăng','No planned time'),listed.filter(r=>(r.scheduled_at?bDay(r.scheduled_at):'')===day)))
    :[part(t('Cần bạn','Needs you'),open.filter(needsMe)),part(t('Đang chờ người khác','Waiting on others'),open.filter(r=>!needsMe(r)))]
  const back=opsId('brief-back',button('',()=>bParam({brief:null,review:null,plan:null,version:null}),'with-icon brief-back'))
  back.append(icon('prev'),node('span',t('Tất cả bài','All posts')))
  root.append(group('brief-split'+(chosen?' chosen':''),
    uiCard(byDay?t('Theo ngày đăng','By date'):t('Hàng đợi','Queue'),{right:!byDay&&node('small',t('Ưu tiên rủi ro trước','Risk first'))},...left,!left.some(Boolean)&&node('p',t('Không còn bài nào cần xử lý.','Nothing left in the queue.'))),
    group('brief-main',back,briefDetail(active,guides.get(active.ref)))))
}
function briefEdit(r){
  openForm(r?r.title:t('Tạo kế hoạch bài','Plan a post'),[
    briefFeedback(r),
    !r&&field('project_ref',t('Dự án','Project'),choices(projects),params().get('project')),
    field('title',t('Tiêu đề','Title'),'text',r?.title),
    field('format',t('Định dạng','Format'),briefFormats,r?.format),
    field('provider',t('Công cụ','Provider'),briefChannels,r?.provider),
    field('destination',t('Kênh hoặc nơi nhận','Destination'),'text',r?.destination),
    field('scheduled_at',t('Giờ đăng dự kiến · giờ Việt Nam','Planned · Vietnam time'),'datetime-local',r?.scheduled_at?bStamp(r.scheduled_at):'',false),
    !r&&manager&&members.length>0&&field('assignee_ref',t('Người chịu trách nhiệm','Responsible person'),choices(members.filter(m=>m.role!=='viewer')),me.member_ref),
    bText('body',t('Nội dung cần duyệt','Content to approve'),r?.body)
  ],(v,w)=>w(r?'briefs_update':'briefs_create',{...v,scheduled_at:bIso(v.scheduled_at),...(r?{brief_ref:r.ref,expected_version:r.version}:{})}),undefined,
  {side:true,hint:t('Người xem dự án có thể đọc nội dung. TOPBXB không tự đăng bài.','People with project access can read this. TOPBXB does not publish.')})
}
const briefFeedback=r=>r?.feedback&&uiNote('amber',t('Góp ý cần sửa','Requested changes'),r.feedback)
// Feedback being written outlives a reload of the page's data, with the key of a request that may have landed.
const briefNotes=new Map()
function briefDetail(r,guide){
  // The plan moved on after this feedback was sent, so it arrived even if the answer was lost.
  if((briefNotes.get(r.ref)?.version??r.version)!==r.version)briefNotes.delete(r.ref)
  const write=opsWrites(),owns=r.mine||r.created_by_me,blocked=guide?.action==='blocked',reviews=write&&guide?.action==='review'
  const provider=briefChannels.find(x=>x[0]===r.provider)?.[1]
  const planned=r.scheduled_at?opsDay(r.scheduled_at)+' · '+opsTime(r.scheduled_at):t('Chưa đặt','Not set')
  // The shared link names one version. After a decision keep the plan selected without that version.
  const keep=result=>{briefNotes.delete(r.ref);for(const key of ['review','plan','version'])setFilter(key,'');setFilter('brief',r.ref);return result}
  const actions={submit:t('Gửi duyệt','Submit for review'),approve:t('Duyệt bản ','Approve version ')+r.version,claim:t('Nhận bàn giao','Claim'),record:t('Ghi biên nhận','Record receipt'),cancel:t('Hủy kế hoạch','Cancel plan')}
  const step=(action,cls='',symbol)=>{const control=button(actions[action],()=>openForm(actions[action],[
    opsFacts([[t('Bài','Post'),r.title],[t('Nơi đăng','Destination'),r.destination+' · '+provider],[t('Người chịu trách nhiệm','Responsible'),r.assignee_name],[t('Giờ đăng dự kiến','Planned'),planned],[t('Định dạng','Format'),briefFormat(r)]]),
    ['approve','claim','submit'].includes(action)&&node('p',r.body,'brief-body'),
    ['approve','claim','submit'].includes(action)&&briefMedia(r),
    action==='approve'&&byId('brief-feedback')?.value.trim()&&uiNote('amber','',t('Góp ý bạn đang viết sẽ không được gửi khi duyệt.','Your unsent feedback is not included in an approval.')),
    action==='record'&&field('receipt',t('Mã biên nhận từ nơi đăng','Provider receipt')),
    action==='record'&&node('small',t('Chỉ điền mã, không dán liên kết.','Enter the reference only, not a link.')),
    node('p',t('Bước này chỉ cập nhật kế hoạch, không đăng hay gửi ra ngoài.','This only updates the plan. Nothing is published or sent.'))],
    async(v,w)=>{
      const result=await w('briefs_advance',{brief_ref:r.ref,expected_version:r.version,action,...v,...(['approve','claim'].includes(action)?{confirm:true}:{})})
      keep()
      if(result.handoff)return {summary:t('Đã nhận bàn giao. Chọn “Kiểm tra bàn giao” trước khi đăng.','Claimed. Use “Check handoff” before posting.')}
      if(result.review_url)return {summary:t('Đã gửi duyệt. Bạn có thể sao chép liên kết duyệt riêng.','Submitted. You can copy the private review link.')}
      return result
    },actions[action]),cls)
    if(symbol)opsIcon(symbol,control)
    return opsId('brief-act:'+action+':'+r.ref,control)
  }
  const problem=node('p',null,'red');problem.setAttribute('role','alert')
  let decision=null
  if(reviews){
    const draft=briefNotes.get(r.ref)||{text:''},feedback=bText('feedback',t('Góp ý khi trả lại','Feedback when returning'),draft.text,false),area=feedback.lastChild,count=node('small',null,'brief-count')
    const send=opsId('brief-act:return:'+r.ref,button(t('Trả lại để sửa','Return for edits'),async()=>{
      const text=area.value.trim(),args={brief_ref:r.ref,expected_version:r.version,action:'return',...(text?{feedback:text}:{})}
      // The same request keeps its key, so a retry after a lost response cannot return the plan twice.
      const signature=JSON.stringify(args)
      if(draft.signature!==signature){draft.signature=signature;draft.key=crypto.randomUUID()}
      draft.version=r.version
      send.disabled=area.readOnly=true;send.ariaBusy='true';problem.textContent=''
      try{
        await call('briefs_advance',{...args,idempotency_key:draft.key})
        keep();notice(t('Đã trả lại để sửa.','Returned for edits.'),'success');await refresh()
      }catch(err){
        // A clear refusal means nothing was sent, so the text stays for the next version.
        if(err.code)draft.version=undefined
        if(err.code==='VERSION_CONFLICT'){
          await refresh()
          notice(t('Bài này vừa có bản mới. Góp ý của bạn vẫn còn, hãy xem lại rồi gửi.','This post just changed. Your feedback is still here, so review it and send it again.'),'error')
        }else explain(problem,err)
      }finally{send.disabled=area.readOnly=false;send.removeAttribute('aria-busy')}
    }))
    opsIcon('swap',send);area.id='brief-feedback';area.maxLength=1000;area.placeholder=t('Bạn muốn sửa điều gì?','What should change?')
    area.oninput=()=>{draft.text=area.value;briefNotes.set(r.ref,draft);count.textContent=area.value.length+t(' / 1.000',' / 1,000')};area.oninput()
    decision=group('brief-decide',feedback,group('spread',node('small',t('Chỉ người soạn, người chịu trách nhiệm và quản lý dự án thấy góp ý này.','Only the author, the responsible person and project managers can see this.')),count),problem,
      group('ui-actions',step('approve','primary','check'),send,step('cancel','quiet')))
  }
  const handoff=group('b-detail');handoff.setAttribute('aria-live','polite')
  const check=write&&r.mine&&r.status==='claimed'&&!blocked&&opsId('brief-act:check:'+r.ref,button(t('Kiểm tra bàn giao','Check handoff'),async()=>{
    check.disabled=true
    try{
      const response=await call('briefs_resume',{brief_ref:r.ref}),h=response.handoff
      if(r.version!==response.version)throw Error(t('Kế hoạch đã thay đổi. Tải lại để kiểm tra.','The plan changed. Refresh before continuing.'))
      handoff.replaceChildren(uiNote('amber',t('Chưa rõ kết quả đăng','Delivery unconfirmed'),response.next_step),
        opsFacts([[t('Nơi đăng','Destination'),h.destination]]),...(h.media.length?[briefMedia(h)]:[]),copyAction(t('Sao chép mã đối chiếu','Copy delivery key'),h.deduplication_key))
    }catch(e){handoff.replaceChildren(node('p',e.message,'red'))}
    finally{check.disabled=false}
  },'primary'))
  const reassign=write&&manager&&members.length>0&&!['delivered','cancelled'].includes(r.status)&&opsId('brief-act:reassign:'+r.ref,button(t('Đổi người chịu trách nhiệm','Reassign'),()=>openForm(r.title,[
    field('assignee_ref',t('Người tiếp nhận','Assign to'),choices(members.filter(m=>m.role!=='viewer'))),
    node('p',r.status==='claimed'?t('Bài vẫn ở trạng thái đã nhận. Kiểm tra biên nhận trước khi thử đăng lại.','The post stays claimed. Check delivery before retrying.'):t('Bài quay về Nháp và cần duyệt lại.','The post returns to draft for another review.'))],
    async(v,w)=>keep(await w('briefs_reassign',{...v,brief_ref:r.ref,expected_version:r.version}))),blocked?'primary':''))
  const next=!reviews&&group('ui-actions',
    write&&r.status==='draft'&&owns&&step('submit','primary'),write&&r.status==='draft'&&owns&&opsId('brief-act:edit:'+r.ref,button(t('Sửa','Edit'),()=>briefEdit(r))),
    write&&r.status==='approved'&&r.mine&&!blocked&&step('claim','primary'),check,write&&r.status==='claimed'&&r.mine&&step('record'),reassign,
    write&&manager&&['draft','approved'].includes(r.status)&&step('cancel','quiet'))
  const title=opsHome('brief-act',r.title+' · '+t('bản ','version ')+r.version)
  return uiCard(title,{right:briefChip(r,guide)},
    r.status!=='cancelled'&&opsTrack([t('Nháp','Draft'),briefStates.review,briefStates.approved,briefStates.claimed,briefStates.delivered],briefOrder.indexOf(r.status)),
    opsFacts([[t('Dự án','Project'),r.project_name],[t('Nơi đăng','Destination'),r.destination+' · '+provider],[t('Người chịu trách nhiệm','Responsible'),r.assignee_name],[t('Giờ đăng dự kiến','Planned'),planned],[t('Định dạng','Format'),briefFormat(r)],[t('Mã biên nhận','Receipt'),r.receipt]]),
    node('p',r.body,'brief-body'),briefMedia(r,write&&r.status==='draft'&&owns),briefFeedback(r),
    guide&&!reviews&&uiNote(blocked?'red':r.status==='claimed'?'amber':'',t('Bước tiếp theo','Next step'),guide.next_step),
    decision,next&&next.childElementCount&&next,handoff,
    r.review_url&&group('ui-actions',copyAction(t('Sao chép liên kết duyệt riêng','Copy private review link'),r.review_url,'link','quiet'),reviews&&reassign),
    reviews?uiNote('blue','',t('Bạn duyệt đúng bản '+r.version+'. Nếu nội dung, tệp hoặc nơi đăng thay đổi, bài quay về Nháp và cần duyệt lại. TOPBXB chỉ ghi kế hoạch và biên nhận, không tự đăng bài.','You approve exactly version '+r.version+'. If the copy, media or destination changes, the post returns to draft and needs a new approval. TOPBXB records the plan and receipt and never publishes.'))
      :node('small',t('TOPBXB chỉ ghi kế hoạch và biên nhận, không tự đăng bài.','TOPBXB records the plan and receipt and never publishes.')))
}
`
