export const dayStyles = String.raw`

.day-work{--f:.85rem;--lg:1.6rem;--dot:6px;--dial:70px;--track:7px;--gap:var(--s5);--pad:var(--s5);--row:68px;--w:350px;display:grid;gap:var(--gap);min-width:0;container:day / inline-size}
.day-work>*{min-width:0}
.day-overview,.day-body,.day-projects,.day-week{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);min-width:0}
.day-body{overflow:hidden}
.day-overview{display:grid;grid-template-columns:minmax(220px,1.3fr) repeat(3,minmax(0,1fr));padding:var(--s2)}
.day-total{--tone:var(--accent);display:flex;gap:var(--s4);padding:var(--s4) var(--pad);align-items:center;text-align:left;position:relative;background:transparent;border-color:transparent;min-width:0}
.day-total+.day-total:before{content:"";width:1px;background:var(--line);position:absolute;left:0;inset-block:var(--s4)}
.day-work button:hover{background:var(--wash)}
.day-total:not(.day-total-progress)[aria-pressed=true]{background:color-mix(in srgb,var(--tone) 8%,var(--paper));border-color:var(--tone)}
.day-dial{width:var(--dial);aspect-ratio:1;display:grid;place-items:center;flex:none;border-radius:50%;font-size:1.05rem;letter-spacing:-.03em;position:relative;isolation:isolate}
.day-dial:before,.day-dial:after{position:absolute;content:"";border-radius:inherit;z-index:-1;inset:0;background:conic-gradient(var(--accent) var(--portion),var(--wash) 0)}
.day-dial:after{inset:var(--track);background:var(--paper)}
.day-copy{min-width:0;display:grid;gap:var(--s1);overflow-wrap:anywhere}
.day-copy b,.day-copy strong,.day-week strong{font-weight:600}
.day-total .day-figure{font-size:var(--lg);line-height:1.15;letter-spacing:-.045em}
.day-metric-title,.day-detail,.day-owner,.day-label,.day-state,.day-chip,.day-switch,.day-switch button,.day-mine,.day-arrows,.day-link{display:flex;align-items:center;gap:var(--s2)}
.day-metric-title{font-size:var(--f);font-weight:500;color:var(--muted)}
.day-metric-title svg{color:var(--tone)}
.day-today{--tone:var(--info)}.day-blocked{--tone:var(--warning)}.day-overdue{--tone:var(--danger)}
.day-layout{display:grid;gap:var(--gap);align-items:start;min-width:0;grid-template-columns:minmax(0,1fr)}
.day-split{grid-template-columns:minmax(0,1fr) var(--w)}
.day-heading,.day-filters,.day-item{display:flex;align-items:center;gap:var(--s2)}
.day-heading{justify-content:space-between;padding:var(--pad) var(--pad) var(--s4);flex-wrap:wrap}
.day-count,.day-avatar,.day-progress{font-size:var(--tiny);font-weight:500;color:var(--muted);background:var(--wash);padding:0 var(--s2);border-radius:var(--radius-sm)}
.day-switch{gap:0;background:var(--base);border-radius:var(--radius-sm);padding:var(--s1)}
.day-switch button,.day-mine,.day-filters select,.day-search input,.day-chip{background-color:var(--paper);border-color:var(--line);font-size:var(--f);font-weight:500}
.day-switch button,.day-mine,.day-chip{justify-content:center}
.day-switch button{background:transparent;border-color:transparent;color:var(--muted)}
.day-switch button[aria-pressed=true]{background:var(--paper);border-color:var(--line);color:var(--ink);box-shadow:var(--shadow)}
.day-filters{padding:0 var(--pad) var(--s4)}
.day-search{position:relative;min-width:0;flex:1}
.day-search input{width:100%;padding-left:38px}
.day-search input::placeholder{color:var(--muted);font-weight:400}
.day-search svg{position:absolute;inset:0 auto 0 var(--s3);margin:auto;color:var(--muted);pointer-events:none}
.day-filters select{max-width:34%;text-overflow:ellipsis}
.day-mine[aria-pressed=true],.day-chip{color:var(--accent);background:var(--soft)}
.day-active-filters{display:flex;flex-wrap:wrap;gap:var(--s2);padding:0 var(--pad) var(--s3)}
.day-chip{margin:0;white-space:normal;text-align:left}
.day-head,.day-item{border-top:1px solid var(--line)}
.day-item{gap:0;padding-inline-start:var(--s1)}
.day-line{display:grid;align-items:center;grid-template-columns:minmax(0,1fr) 18% 23% 15%;gap:var(--s3);width:100%;text-align:left;border:none;padding:var(--s3) var(--pad) var(--s3) 0;background:transparent;font-weight:400;font-size:var(--f);min-height:var(--row);overflow-wrap:anywhere}
.day-item:hover,.day-item .day-line:hover{background:var(--base)}
.day-line:focus-visible,.day-project:focus-visible{outline-offset:-3px}
.day-head{padding:var(--s2) var(--pad) var(--s2) calc(var(--hit) + var(--s1));min-height:40px;font-size:var(--tiny);color:var(--muted);background:var(--base);font-weight:500;border-top:1px solid var(--line)}
.day-head span:last-child,.day-due{text-align:right}
.day-owner,.day-detail,.day-due{font-size:var(--tiny)}
.day-detail{flex-wrap:wrap;gap:var(--s1) var(--s2);color:var(--muted)}
.day-late-label{display:block;font-weight:600}
.day-item .day-state:before,.day-lane .day-state:before{border:0;background:currentColor}
.day-state:before{display:none}.day-state .day-icon,.day-state .ui-icon{width:14px;height:14px}
.day-due:not(.red){color:var(--muted)}.day-due{display:flex;align-items:center;justify-content:flex-end;gap:var(--s1);flex-wrap:wrap}
.day-due>.day-icon,.day-due>.ui-icon{width:14px;height:14px}.day-blocker{display:flex;align-items:flex-start;gap:var(--s1);color:var(--warning)}
.day-blocker>.day-icon,.day-blocker>.ui-icon{width:14px;height:14px;margin-top:2px}
.day-avatar{display:grid;place-items:center;flex:none;width:30px;height:30px;padding:0;background:var(--soft);color:var(--accent);font-size:.7rem;border-radius:50%;font-weight:600}
.day-state{--tone:var(--muted);width:fit-content;color:var(--tone);padding:var(--s1) var(--s2);background:color-mix(in srgb,var(--tone) 9%,var(--paper));font-size:var(--tiny);font-weight:500;border-radius:var(--radius-sm)}
.day-state:before{content:"";flex:none;width:var(--dot);height:var(--dot);border-radius:50%;background:currentColor}
.day-state.blocked{--tone:var(--warning)}.day-state.in_progress{--tone:var(--info)}.day-state.done{--tone:var(--accent)}
.day-check{width:var(--hit);height:var(--hit);border:none;padding:0;display:grid;align-items:center;justify-items:center;flex:none;background:transparent}
button.day-check:before,.day-check.is-done .day-icon,.day-check.is-done .ui-icon{content:"";width:18px;aspect-ratio:1;border-radius:50%;border:1.5px solid var(--muted)}
button.day-check:hover:before{border-color:var(--accent);background:var(--soft)}
.day-check.is-done .day-icon,.day-check.is-done .ui-icon{background:var(--accent);border:0;color:var(--light);padding:2px;stroke-width:2.5}
.day-ticket-actions{display:flex;justify-content:flex-end;min-height:var(--hit)}
.day-side{display:grid;gap:var(--gap)}
.day-week,.day-projects{padding:var(--s3) var(--pad);font-size:var(--f)}
.day-week{padding-inline:var(--s4);overflow:auto}.day-week>.spread{padding-left:var(--s1)}
.day-arrows{gap:0}
.day-week .day-arrow,.day-link{padding:0;border:0;min-width:var(--hit);display:grid;place-items:center;background:transparent}
.day-week a,.day-link,.day-projects>.spread a{min-width:var(--hit);justify-content:flex-end;font-size:var(--tiny);color:var(--accent)}
.day-days{display:grid;grid-template-columns:repeat(7,minmax(var(--hit),1fr));margin:var(--s2) 0 var(--s1)}
.day-date{display:grid;justify-items:center;align-content:center;gap:var(--s1);padding:var(--s2) 0;border:0;background:transparent;font-size:var(--tiny);font-weight:400;color:var(--muted)}
.day-date b{color:var(--ink);font-weight:600;font-size:var(--body)}.day-date span:last-child{height:var(--dot)}
.day-date .day-mark{width:var(--dot);background:var(--accent);border-radius:50%}
.day-date[aria-current=date]{background:var(--soft);color:var(--accent)}
.day-date[aria-pressed=true]{background:var(--accent);color:var(--light)}
.day-date[aria-pressed=true] b{color:inherit}.day-date[aria-pressed=true] .day-mark{background:currentColor}
.day-date[aria-pressed=true]:hover{background:var(--press)}
.day-projects h2{font-size:var(--body)}
.day-project{display:grid;gap:var(--s2);color:inherit;font-weight:500;overflow-wrap:anywhere;padding-block:var(--s3)}
.day-project small{white-space:nowrap}
.day-project progress{height:var(--track);width:100%;max-width:100%}
.day-board{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:var(--s3);padding:0 var(--pad) var(--pad)}
.day-lane{background:var(--base);border-radius:var(--radius-sm);padding:var(--s3);min-width:0}
.day-ticket{margin-top:var(--s3);display:grid;grid-template-columns:minmax(0,1fr) auto;align-items:start;
  background:var(--paper);border:1px solid var(--line);border-radius:var(--radius-sm);transition:border-color var(--time),box-shadow var(--time)}
.day-ticket:focus-within,.day-ticket:hover{border-color:var(--border);box-shadow:var(--shadow)}
.day-ticket-actions .day-check{width:var(--hit);margin:0}
button.day-check[aria-busy=true]:before{width:16px;height:16px;border-width:2px;border-right-color:transparent;margin:0}
.day-ticket:has(.day-ticket-actions) .day-line{padding-right:0}
.day-ticket .day-line .day-owner{min-width:0;flex-wrap:wrap;overflow-wrap:anywhere}
.day-ticket .day-line .day-owner>span:last-child{max-width:100%}
.day-ticket .day-line{display:grid;grid-template-columns:minmax(0,1fr);padding:var(--s3);background:transparent;border:0}
.day-ticket .spread{flex-wrap:wrap;gap:6px}.day-blank{display:block;text-align:center;padding-block:var(--s5)}
.day-work .empty{border:0;box-shadow:none}

@container day (width < 1030px){
 .day-split{grid-template-columns:minmax(0,1fr)}
 .day-side{grid-template-columns:1fr 1fr;align-items:start}
 .day-board{grid-template-columns:repeat(2,minmax(0,1fr))}
}
@container day (width < 790px){
 .day-overview{grid-template-columns:minmax(218px,1.55fr) 1.2fr 1fr 1fr}
 .day-total{gap:var(--s2);padding:var(--s3)}
 .day-dial{--dial:54px;--track:5px;font-size:var(--f)}
 .day-work .day-metric-title{font-size:var(--tiny)}
 .day-total .day-figure{font-size:1.35rem}
 .day-week{padding-inline:var(--s2)}
 .day-total-progress .day-metric-title svg{display:none}
 .day-head,.day-line{gap:var(--s2)}
}
@container day (width < 680px){
 .day-layout,.day-side{gap:var(--s4);--pad:var(--s4)}
 .day-overview{grid-template-columns:repeat(3,1fr);padding:var(--s1)}
 .day-total{padding:var(--s2);align-items:start}
 .day-total:first-child{grid-column:1/-1;align-items:center;gap:var(--s3);padding:var(--s2) var(--s3)}
 .day-total:nth-child(2):before,.day-head,.day-metric-title svg{display:none}
 .day-total:not(:first-child) .day-copy{grid-template-rows:1fr auto;width:100%;height:100%}
 .day-total+.day-total:before{inset-block:var(--s2)}
 .day-total .day-figure{color:var(--tone)}
 .day-side,.day-board{grid-template-columns:minmax(0,1fr)}
 .day-filters{display:grid;grid-template-columns:minmax(0,1fr) auto}
 .day-filters select{max-width:100%}.day-search{grid-column:1/-1}
 .day-search input,.day-filters select{font-size:var(--input)}
 .day-filters select{font-size:var(--f)}
 .day-switch{width:auto;gap:0;padding:2px}
 .day-switch button{width:var(--hit);padding:0}
 .day-switch button span{display:none}
 .day-heading{gap:4px;padding-block:10px}
 .day-heading h2{font-size:1rem}
 .day-line{grid-template-columns:minmax(0,1fr) auto;gap:var(--s2)}
 .day-state{justify-self:end;font-size:.73rem;gap:var(--s1)}
 .day-owner{gap:var(--s1)}.day-avatar{width:24px;height:24px;font-size:.62rem}
 .day-item{align-items:start;padding-left:0}.day-check{margin-top:1px}
 .day-due{max-width:102px;justify-self:end}
 .day-item .day-line{min-height:var(--s8)}
 .day-ticket .day-due{max-width:none}
}
@container day (width < 405px){
 .day-mine svg{display:none}
 .day-week{padding-inline:var(--s1)}
 .day-heading,.day-filters{padding-inline:var(--s3)}
 .day-week>.spread{padding-left:var(--s2)}
 .day-work .day-metric-title{font-size:.74rem}
 .day-week{overflow:auto}.day-days{min-width:308px}
 .day-total .day-figure{font-size:1.25rem}
 .day-filters select{font-size:var(--tiny)}
 .day-mine{font-size:var(--tiny);padding-inline:var(--s2)}
 .day-line{padding-right:var(--s3)}
}

.day-queues{display:flex;align-items:center;gap:var(--s4);padding-bottom:var(--s2);border-bottom:1px solid var(--line)}
.day-queues .b-tabs{background:transparent;gap:var(--s2);padding:0;border:0;flex-wrap:wrap}
.day-queues .b-tabs button{font-size:.875rem;background:transparent;padding:var(--s2) var(--s3);color:var(--muted)}
.day-queues .b-tabs button:hover{color:var(--ink);background:var(--wash)}
.day-queues .b-tabs button[aria-pressed=true]{background:var(--soft);color:var(--accent)}
.day-queues select{display:none}
.queue-sheet{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);overflow-wrap:anywhere}
.queue-heading,.queue-line,.queue-sheet>.b-tools:not(:empty){padding:var(--s5) var(--s6)}
.queue-heading{display:grid;gap:var(--s1)}
.queue-heading h2{font-size:var(--heading)}.queue-kicker{letter-spacing:.04em;text-transform:uppercase;font-size:.68rem;font-weight:600;color:var(--accent)}
.queue-summary,.queue-text p,.queue-source p{margin:0}
.queue-summary,.queue-date{color:var(--muted);font-size:.88rem;font-variant-numeric:tabular-nums}
.queue-date{display:flex;align-items:center;gap:var(--s1);white-space:nowrap}.queue-date>.day-icon,.queue-date>.ui-icon{width:15px;height:15px}.queue-date.red{color:var(--danger)}
.queue-line{display:grid;align-items:start;grid-template-columns:minmax(0,1fr) auto auto;gap:var(--s5);border-top:1px solid var(--line)}
.queue-text,.queue-source,.queue-actions{display:grid;gap:var(--s1);min-width:0}
.queue-text>strong{font-size:1.05rem}
.queue-text>small{color:var(--muted)}
.queue-actions,.queue-date{align-self:center}
.queue-actions{justify-items:end}
.queue-evidence,.queue-note{margin-top:var(--s2);padding:var(--s3) var(--s4);border-left:3px solid var(--border);background:var(--wash);border-radius:0 var(--radius-sm) var(--radius-sm) 0}
.queue-evidence{display:flex;align-items:center;gap:var(--s3);justify-content:space-between;font-size:.88rem}
.queue-source p,.queue-note{white-space:pre-wrap}
.queue-relations{justify-self:start;border:0;color:var(--accent);padding-left:0;background:none}
.queue-none{display:grid;justify-items:center;text-align:center;gap:var(--s3);padding:var(--s7)}
.queue-none .day-icon,.queue-none .ui-icon{width:28px;height:28px;color:var(--accent)}
@media(max-width:990px){
 .queue-line{grid-template-columns:minmax(0,1fr) auto;gap:var(--s3)}
 .queue-text{grid-column:1/-1}
 .queue-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:var(--s3)}
}
@media(max-width:690px){
 .day-queues{padding-bottom:0;align-items:stretch;flex-direction:column;gap:var(--s2);border-bottom:0}
 .day-queues .b-tabs{display:none}
 .day-queues select{display:block;width:100%}
 .queue-heading,.queue-line,.queue-sheet>.b-tools:not(:empty){padding:var(--s4)}
 .queue-line{display:flex;flex-direction:column;gap:var(--s1)}
 .queue-date{align-self:flex-start;order:-1}
 .queue-actions{align-self:stretch;justify-content:flex-start}
 .queue-evidence{align-items:flex-start;flex-wrap:wrap}
}
`
