// The monthly outlook: opportunities, delivered revenue and last month's check stay separate.
export const salesForecastView = String.raw`
function slForecast(f,fix){
  const o=f.opportunities,r=f.revenue,c=f.comparison
  const month=p=>t('tháng '+Number(p.slice(5)),new Date(p+'-01T00:00:00Z').toLocaleDateString('en-GB',{month:'long',timeZone:'UTC'}))
  const none=t('Chưa đủ dữ liệu','Not enough data'),big=n=>node('strong',n==null?none:slMoney(n),'sl-big'+(n==null?' muted':''))
  const missing=o.missing+o.overdue
  const need=[missing&&[o.overdue&&t(o.overdue+' cơ hội quá ngày dự kiến',o.overdue+' past the expected date'),o.missing&&t(o.missing+' cơ hội chưa có ngày',o.missing+' without a date')].filter(Boolean).join(t(' và ',' and '))+t(' nên không được tính. Sửa ngày để dự báo đúng hơn.',', so they are not counted. Fix the dates for a better estimate.'),
    !o.eligible&&t('Chưa có cơ hội nào dự kiến chốt từ hôm nay đến cuối tháng.','No open deal is expected to close between today and month end.'),
    o.won+o.lost<5&&t('Cần ít nhất 5 cơ hội thắng hoặc thua trong 6 tháng trọn vẹn, hiện có '+(o.won+o.lost)+'.','At least 5 wins or losses over 6 complete months are needed. There are '+(o.won+o.lost)+'.')].filter(Boolean)
  const first=uiCard(t('Cơ hội có thể chốt trong tháng','Deals that may close this month'),{},big(o.projected_won_vnd),
    node('p',o.win_rate==null?t('Chưa có kết quả thắng hoặc thua để tính tỷ lệ','No wins or losses to calculate a rate'):t(Math.round(o.win_rate*100)+'% tỷ lệ thắng 6 tháng × '+slShort(o.eligible_vnd)+' đủ điều kiện',Math.round(o.win_rate*100)+'% six-month win rate × '+slShort(o.eligible_vnd)+' eligible')))
  if(o.projected_won_vnd!=null&&o.high_vnd){
    const track=group('sl-range',node('span')),share=o.projected_won_vnd/o.high_vnd*100
    track.firstChild.style.left=share+'%';track.setAttribute('role','img')
    track.setAttribute('aria-label',t('Khoảng từ 0 đến '+cash(o.high_vnd)+', ước tính '+cash(o.projected_won_vnd),'Range from 0 to '+cash(o.high_vnd)+', estimate '+cash(o.projected_won_vnd)))
    first.append(track,group('sl-range-ends',node('small',cash(o.low_vnd)),node('strong',t('ước tính ','estimate ')+slShort(o.projected_won_vnd)),node('small',slShort(o.high_vnd)+t(' (toàn bộ)',' (all)'))))
  }
  first.append(uiFacts([[t('Cơ hội từ hôm nay đến cuối tháng','Due from today to month end'),o.eligible],[t('Thắng / có kết quả (6 tháng)','Won / decided (6 months)'),o.won+' / '+(o.won+o.lost)],
    [t('Thiếu ngày dự kiến','No expected date'),o.missing,o.missing?'amber':''],[t('Quá ngày dự kiến','Past expected date'),o.overdue,o.overdue?'amber':''],[t('Dự kiến chốt tháng sau trở đi','Expected in later months'),o.later]]))
  if(need.length){const list=group('sl-need',...need.map(x=>node('span',x)));first.append(uiNote('amber','',list))}
  if(missing)first.append(opsIcon('arrow',button(t('Xem '+missing+' cơ hội cần sửa ngày','See '+missing+(missing===1?' deal':' deals')+' to fix'),()=>{fix.scrollIntoView({block:'start'});fix.querySelector('.ui-row-open')?.focus({preventScroll:true})})))

  const shown=f.monthly.slice(0,4).reverse(),recorded=m=>m.fulfilled+m.refunded>0,gaps=shown.slice(0,3).filter(m=>!recorded(m))
  const second=uiCard(t('Doanh thu đã giao','Delivered revenue'),{},big(r.projected_vnd),
    node('p',t('Ước tính cả '+month(f.period)+' = trung bình 3 tháng đủ dữ liệu','Estimate for all of '+month(f.period)+' = mean of 3 complete months')),slBars(shown,month),
    uiFacts([[t('Thấp nhất quan sát','Lowest observed'),r.low_vnd==null?'–':cash(r.low_vnd)],[t('Cao nhất quan sát','Highest observed'),r.high_vnd==null?'–':cash(r.high_vnd)],
      [month(f.period).replace(/^t/,'T')+t(' đã ghi nhận (riêng)',' recorded so far (separate)'),cash(r.actual_to_date_vnd)]]))
  if(gaps.length)second.append(uiNote('amber','',t('Chưa có đơn đã giao hoặc hoàn tiền trong ','No deliveries or refunds recorded in ')+gaps.map(m=>month(m.period)).join(', ')+t('. Kiểm tra trạng thái đơn hàng của các tháng này.','. Check the order statuses for those months.'),link(t('Xem đơn hàng','View orders'),'#sales?tab=orders')))

  const money=n=>n==null?t('Chưa ghi nhận','No records'):slMoney(n),error=n=>n==null?'–':slMoney(n)
  const third=uiCard(t('Kiểm tra với ','Check against ')+month(c.period),{flush:true},
    node('p',t('Giữ lại '+month(c.period)+' để xem cách tính lệch bao nhiêu so với thực tế.','Holds back '+month(c.period)+' to see how far the method was from the recorded amount.'),'sl-pad'),
    uiTable([t('Cách tính','Method'),t('Ước tính','Estimate'),t('Sai lệch','Error')],[
      {cells:[t('Trung bình 3 tháng trước đó','Mean of the 3 months before'),money(c.projected_vnd),error(c.projection_error_vnd)]},
      {cells:[t('Tháng liền trước (','Month before (')+month(c.baseline_period)+')',money(c.baseline_vnd),error(c.baseline_error_vnd)]},
      {cells:[node('strong',t('Thực tế ','Recorded ')+month(c.period)),node('strong',money(c.actual_vnd),uiFigure(money(c.actual_vnd))),'–']}],'minmax(0,1fr) minmax(0,1.2fr) minmax(0,1fr)',t('Sai lệch của cách tính','Method error')))

  const inputs=node('details',null,'sl-inputs');inputs.append(node('summary',t('Số liệu từng tháng dùng để tính','Monthly inputs')),
    uiTable([t('Tháng','Month'),t('Đã giao trừ hoàn tiền','Delivered less refunds'),t('Đơn giao / hoàn','Delivered / refunded'),t('Thắng / thua','Won / lost')],
      f.monthly.map((m,i)=>({cells:[m.period+(i?'':t(' · đến nay',' · to date')),recorded(m)?cash(m.net_vnd):t('Chưa ghi nhận','No records'),m.fulfilled+' / '+m.refunded,m.won+' / '+m.lost]})),'1fr 1.5fr 1fr 1fr',t('Số liệu từng tháng','Monthly inputs')))
  const about=group('sl-need',...f.assumptions.map(x=>node('span',x)),node('small',t('Phương pháp ','Method ')+f.method+t(' · dữ liệu đến ',' · data to ')+slDate(f.as_of,true)+t(' · tính lúc ',' · calculated ')+bDate(Date.now(),true)+t(' giờ Việt Nam. Chỉ để tham khảo: dữ liệu thưa, mùa cao điểm hoặc cơ cấu dịch vụ thay đổi đều làm kết quả kém chính xác.',' Vietnam time. For reference only. Sparse data, peak seasons or a changed service mix make it less accurate.')))
  return group('sl-block',group('sl-forecast',first,second,third),missing&&fix,inputs,uiNote('','',about))
}
// Columns share one zero line, so a month with more refunds than deliveries points down.
function slBars(rows,month){
  const values=rows.map(m=>m.net_vnd),low=Math.min(0,...values),high=Math.max(0,...values),span=high-low||1
  const chart=node('figure',null,'sl-chart'),bars=group('sl-bars')
  rows.forEach((m,i)=>{
    const now=i===rows.length-1,empty=!m.fulfilled&&!m.refunded,name=month(m.period).replace(/^t/,'T')+(now?t(' đến nay',' to date'):'')
    const detail=empty?t('chưa ghi nhận','no records'):cash(m.net_vnd)+', '+t(m.fulfilled+' đơn giao, '+m.refunded+' hoàn tiền',m.fulfilled+' delivered, '+m.refunded+' refunded')
    const plot=group('sl-plot'),bar=node('span',null,'sl-bar'+(now?' now':'')+(m.net_vnd<0?' down':'')),text=node('strong',empty?'–':slShort(m.net_vnd))
    bar.style.height=Math.abs(m.net_vnd)/span*100+'%'
    bar.style.bottom=((Math.min(0,m.net_vnd)-low)/span*100)+'%'
    text.style.bottom='calc('+((Math.max(0,m.net_vnd)-low)/span*100)+'% + 4px)'
    plot.style.setProperty('--zero',-low/span*100+'%')
    plot.append(bar,text)
    const column=group('sl-column',plot,node('small',name),node('span',detail,'sl-tip'))
    column.tabIndex=0;column.setAttribute('role','img');column.setAttribute('aria-label',name+': '+detail)
    bars.append(column)
  })
  chart.append(bars,node('figcaption',t('Doanh thu đã giao trừ hoàn tiền. Cột sọc là tháng đang chạy, chưa đủ tháng.','Delivered revenue less refunds. The hatched column is the running month, not yet complete.')))
  return chart
}
`
