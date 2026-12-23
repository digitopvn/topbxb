// Browser-only WebMCP helpers. These actions change the visible dashboard only.
export const webDashboard = String.raw`
function webDashboardTools(scope,add){
  const pages=['work','projects','customers','team','calendar','crm','sales','finance','people','settings','guide']
  const sections={
    work:['tasks','handoffs','clients','content','invoices'],
    calendar:['week','briefs'],
    sales:['deals','quotes','contracts','orders','catalog','docs','service','forecast'],
    finance:['cash','invoice','purchase','budget','vendor'],
    people:['attendance','goals','payroll'],
    guide:['basics','work','projects','customers','team','calendar','crm','sales','finance','people','settings']
  }
  const fail=(code,vn,en)=>({ok:false,error:code,message:t(vn,en)})
  const fold=value=>String(value||'').normalize('NFD').replace(/\p{M}/gu,'').toLowerCase().replace(/đ/g,'d').trim()
  const allowedPage=page=>{
    const nav=byId('nav-'+page)
    return !!nav&&!nav.hidden
  }
  const sectionEnabled=(page,section)=>{
    if(!section)return true
    if(page==='work')return dayQueueRoutes().some(([key])=>key===section)
    if(page==='calendar')return section==='briefs'?enabled('campaigns')&&enabled('projects'):enabled('calendar')
    if(page==='sales')return section!=='forecast'||enabled('insights')
    if(page==='people')return enabled(section)
    if(page==='guide')return section==='basics'||allowedPage(section)
    return true
  }
  const sectionParam=page=>page==='work'?'queue':page==='guide'?'topic':'tab'
  const openPage=(page,section)=>{
    const param=sectionParam(page)
    const value=page==='work'&&section==='tasks'?'':section
    const hash='#'+page+(value?'?'+param+'='+encodeURIComponent(value):'')
    if(location.hash===hash)render()
    else location.hash=hash
    return {ok:true,opened:true,page,section:section||null}
  }
  const visiblePages=pages.filter(allowedPage)
  const visibleSections=[...new Set(visiblePages.flatMap(page=>(sections[page]||[]).filter(section=>sectionEnabled(page,section))))]

  add('open_workspace',t('Mở không gian','Open workspace'),t('Mở một trang hoặc mục được phép trong dashboard hiện tại.','Open a permitted page or section in the current dashboard.'),{
    page:{type:'string',enum:visiblePages,description:t('Trang cần mở.','Dashboard page to open.')},
    ...(visibleSections.length?{section:{type:'string',enum:visibleSections,description:t('Mục cần mở, ví dụ calendar/week hoặc finance/invoice.','Optional section, e.g. calendar/week or finance/invoice.')}}:{})
  },['page'],input=>{
    const page=input?.page,section=input?.section||''
    if(!pages.includes(page)||section&&(!sections[page]?.includes(section)))return fail('INVALID_INPUT','Trang hoặc mục không được hỗ trợ.','That page or section is not supported.')
    if(!allowedPage(page)||!sectionEnabled(page,section))return fail('FORBIDDEN','Trang này hiện không khả dụng cho bạn.','This page is not available to you right now.')
    return openPage(page,section)
  })

  add('set_theme',t('Đổi giao diện','Set theme'),t('Đổi sáng, tối hoặc theo hệ thống trong trình duyệt này.','Set light, dark or system appearance in this browser.'),{
    mode:{type:'string',enum:['light','dark','system'],description:t('Giao diện cần dùng.','Appearance mode to use.')}
  },['mode'],input=>{
    if(!['light','dark','system'].includes(input?.mode))return fail('INVALID_INPUT','Chọn giao diện hợp lệ.','Choose a supported appearance mode.')
    syncAppearance(input.mode)
    try{localStorage.setItem(themeKey,input.mode)}catch{}
    return {ok:true,mode:input.mode}
  })

  add('set_language',t('Đổi ngôn ngữ','Set language'),t('Tải lại dashboard bằng tiếng Việt hoặc tiếng Anh.','Reload the dashboard in Vietnamese or English.'),{
    language:{type:'string',enum:['vi','en'],description:t('Ngôn ngữ cần dùng.','Language to use.')}
  },['language'],input=>{
    if(!['vi','en'].includes(input?.language))return fail('INVALID_INPUT','Chọn ngôn ngữ hợp lệ.','Choose a supported language.')
    if((input.language==='vi')===vi)return {ok:true,language:input.language,unchanged:true}
    location.assign('?lang='+input.language+location.hash)
    return {ok:true,language:input.language,reloading:true}
  })

  add('open_quick_find',t('Mở tìm nhanh','Open quick find'),t('Mở tìm nhanh để người dùng chọn trang, hành động hoặc bản ghi.','Open quick find so the user can choose a page, action or record.'),{
    query:{type:'string',maxLength:120,description:t('Từ khóa tùy chọn để điền sẵn.','Optional search text to prefill.')}
  },[],input=>{
    if(!finder.open)openQuickFinder()
    const query=String(input?.query||'').trim()
    if(query){finderInput.value=query;finderActive=0;renderQuickFinder(query)}
    return {ok:true,opened:true}
  })

  add('open_account_panel',t('Mở tài khoản','Open account'),t('Mở bảng tài khoản và các liên kết hồ sơ.','Open the account panel and profile links.'),{},[],()=>{
    if(!accountButton||accountButton.disabled)return fail('UNAVAILABLE','Tài khoản chưa sẵn sàng.','The account is not ready.')
    if(panelOwner!==accountButton)togglePanel(accountButton)
    return {ok:true,opened:true}
  })

  if(enabled('connections'))add('open_connected_apps',t('Mở ứng dụng kết nối','Open connected apps'),t('Mở trang ứng dụng đã kết nối để người dùng tự quản lý.','Open connected apps for the user to manage manually.'),{},[],()=>{
    if(!enabled('connections'))return fail('FEATURE_DISABLED','Kết nối đang tạm dừng.','Connections are paused.')
    location.assign('/connections')
    return {ok:true,opened:true}
  })

  add('open_organization_switcher',t('Mở đổi công ty','Open organization switcher'),t('Mở màn hình chọn công ty; người dùng tự chọn, không tự chuyển.','Open organization selection; the user chooses and no switch is performed automatically.'),{},[],()=>{
    location.assign('/organizations?manage=1')
    return {ok:true,opened:true}
  })

  const csvKinds=['customers','leads','members','projects','tasks','relations'].filter(kind=>csvButton(kind))
  if(csvKinds.length)add('open_csv',t('Mở bảng dữ liệu CSV','Open CSV workspace'),
    t('Chọn tệp CSV riêng, xem trước hoặc tải dữ liệu ngay trong tab.','Select a private CSV, review rows or download data in the current tab.'),{
    kind:{type:'string',enum:csvKinds,description:t('Loại hồ sơ cần xử lý.','Records to work with.')}
  },['kind'],({kind})=>{
    const trigger=csvButton(kind,scope.catalog)
    if(!trigger)return webStale()
    trigger.click()
    return {ok:true,opened:true,kind}
  })

  const attachmentKinds=['task','project','customer'].filter(kind=>enabled('files')&&enabled(kind+'s')&&me.scopes.includes('work:read'))
  if(attachmentKinds.length&&canEdit&&me.scopes.includes('work:write'))add('upload_attachment',
    t('Tải tệp đính kèm lên','Upload an attachment'),
    t('Mở bộ chọn tệp theo hồ sơ. Khi bạn chọn tệp, trình duyệt tự tính mã kiểm tra và tải lên.','Prepare a private upload by record. The user chooses the local file. This tab calculates its checksum, uploads and finalizes it.'),{
      kind:{type:'string',enum:attachmentKinds,description:t('Loại hồ sơ.','Record type.')},
      ref:{type:'string',maxLength:200,description:t('Mã hồ sơ từ kết quả tìm kiếm.','Record reference returned by a search.')}
    },['kind','ref'],async({kind,ref},read)=>{
      const access=await read('files_list',{kind,ref,limit:1})
      if(!access.can_upload)return fail('FORBIDDEN','Chọn hồ sơ có quyền tải tệp lên.','Choose a record that allows uploads.')
      const record=await read(kind+'s_get',{[kind+'_ref']:ref})
      const trigger=attachmentButton(kind,record,scope.catalog)
      if(!trigger)return webStale()
      trigger.click()
      return {ok:true,opened:true,transfer:'select_file',uploaded:false}
    })
  if(attachmentKinds.length)add('open_attachments',t('Mở tệp đính kèm','Open attachments'),t('Mở tệp của một công việc, dự án hoặc khách hàng đã tìm thấy trong dashboard.','Open attachments for a visible task, project or customer.'),{
    kind:{type:'string',enum:attachmentKinds,description:t('Loại hồ sơ cần mở.','Record kind to open.')},
    query:{type:'string',minLength:1,maxLength:200,description:t('Tên hồ sơ hoặc một phần tên.','Record name or part of its name.')},
    project:{type:'string',maxLength:200,description:t('Tên dự án để phân biệt công việc trùng tên.','Project name to disambiguate duplicate tasks.')}
  },['kind','query'],async(input,read)=>{
    const kind=input?.kind,query=fold(input?.query),project=fold(input?.project)
    if(!['task','project','customer'].includes(kind)||!query)return fail('INVALID_INPUT','Kiểm tra loại và tên hồ sơ.','Check the record kind and name.')
    if(!enabled('files')||!enabled(kind+'s')||!me.scopes.includes('work:read'))return fail('FEATURE_DISABLED','Tệp đính kèm hiện không khả dụng.','Attachments are not available right now.')
    const listOp={task:'tasks_find',project:'projects_list',customer:'customers_find'}[kind]
    const getOp={task:'tasks_get',project:'projects_get',customer:'customers_get'}[kind]
    const refKey={task:'task_ref',project:'project_ref',customer:'customer_ref'}[kind]
    const readAllFresh=async()=>{
      const rows=[]
      let cursor
      do{
        const page=await read(listOp,{q:input.query,limit:100,...(cursor?{cursor}:{})})
        rows.push(...(page.items||[]));cursor=page.next_cursor
      }while(cursor)
      return rows
    }
    const rows=await readAllFresh()
    const nameOf=row=>kind==='task'?row.title:row.name
    let matches=rows.filter(row=>fold(nameOf(row)).includes(query))
    if(kind==='task'&&project)matches=matches.filter(row=>fold(row.project_name)===project)
    const exact=matches.filter(row=>fold(nameOf(row))===query)
    if(exact.length)matches=exact
    if(!matches.length)return fail('NOT_FOUND','Không tìm thấy hồ sơ phù hợp.','No visible record matched that name.')
    if(matches.length!==1)return fail('AMBIGUOUS_MATCH','Có nhiều hồ sơ trùng tên. Hãy nêu rõ dự án.','Several records have that name. Specify the project.')
    const record=matches[0]
    const fresh=await read(getOp,{[refKey]:record.ref})
    if(!fresh||fresh.ref!==record.ref)return fail('NOT_FOUND','Hồ sơ đã thay đổi hoặc không còn khả dụng.','The record changed or is no longer available.')
    const freshName=kind==='task'?fresh.title:fresh.name
    if(!fold(freshName).includes(query)||(kind==='task'&&project&&fold(fresh.project_name)!==project))
      return fail('NOT_FOUND','Hồ sơ đã đổi tên hoặc không còn phù hợp.','The record was renamed or no longer matches.')
    const trigger=attachmentButton(kind,fresh,scope.catalog)
    if(!trigger)return fail('UNAVAILABLE','Không thể mở khu vực tệp.','The attachment area could not be opened.')
    trigger.click()
    return {ok:true,opened:true,kind}
  })
}
`
