export const dayStyles = String.raw`
.day-work{--gap:22px;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--gap);min-width:0;container:day / inline-size}
.day-work>*{min-width:0}
.day-date-line{display:none;font-size:.8125rem;font-weight:600;color:var(--muted)}
.day-glance,.day-layout{display:grid;grid-template-columns:minmax(0,1.6fr) minmax(0,1fr);gap:20px;align-items:start}
.day-layout:not(:has(>.day-side)){grid-template-columns:minmax(0,1fr)}
.day-lead,.day-side{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;min-width:0}
.day-lead .ui-lead{font-size:1rem}
.day-hero{position:relative;isolation:isolate;overflow:hidden;display:grid;gap:8px;padding:24px 26px;border-radius:var(--radius);background:var(--hero);color:var(--heroink);box-shadow:var(--shadow)}
.day-hero:before,.day-hero:after{content:'';position:absolute;z-index:-1;border:1px solid color-mix(in srgb,var(--heroaccent) 22%,transparent);border-radius:50%;pointer-events:none}
.day-hero:before{width:242px;height:242px;right:-60px;top:-60px}.day-hero:after{width:162px;height:162px;right:-20px;top:-20px}
.day-hero-top{display:flex;flex-wrap:wrap;align-items:center;gap:6px 14px;font-size:.7813rem;font-weight:700;letter-spacing:.07em;text-transform:uppercase;color:var(--heroaccent)}
.day-hero-time{display:flex;align-items:center;gap:6px;letter-spacing:0;text-transform:none;color:var(--herowarn)}
.day-hero-time .ui-icon{width:15px;height:15px}
.day-hero h2{font-size:clamp(1.25rem,2vw,1.625rem);font-weight:750}
.day-hero p{font-size:.875rem;color:var(--heromuted)}
.day-hero-blocked{display:flex;gap:8px;align-items:flex-start;font-size:.8438rem;color:#ffb9b3}.day-hero-blocked .ui-icon{width:16px;height:16px;margin-top:2px}
.day-hero-progress{display:flex;align-items:center;gap:14px;margin-top:8px}
.day-hero-progress .ui-bar{height:8px;background:color-mix(in srgb,var(--heroink) 18%,transparent)}.day-hero-progress .ui-bar>span{background:var(--heroaccent)}
.day-hero .ui-actions{margin-top:8px}
.day-hero :is(button,a){display:inline-flex;align-items:center;justify-content:center;gap:9px;border-radius:var(--radius-sm);font-size:.9063rem}
.day-hero :is(button,a) .ui-icon{width:17px;height:17px}
.day-hero .day-hero-main{padding-inline:18px;border-color:var(--heroaccent);background:var(--heroaccent);color:var(--heroon);font-weight:700}
.day-hero .day-hero-done{padding-inline:18px;border-color:color-mix(in srgb,var(--heroink) 30%,transparent);background:transparent;color:var(--heroink)}
.day-hero a{padding-inline:12px;color:var(--heromuted)}
.day-hero :focus-visible{outline-color:#ffcf85}
@media(hover:hover){.day-hero .day-hero-main:hover{background:#9debcb}.day-hero .day-hero-done:hover{background:color-mix(in srgb,var(--heroink) 12%,transparent)}.day-hero a:hover{color:var(--heroink)}}

.day-schedule{gap:14px}
.day-agenda{position:relative;display:grid;gap:12px;margin:0;padding:0;list-style:none}
.day-slot{--dot:var(--muted);display:grid;grid-template-columns:48px 14px minmax(0,1fr);gap:0 14px;align-items:start}
.day-slot.is-green{--dot:var(--accent)}.day-slot.is-blue{--dot:var(--info)}.day-slot.is-amber{--dot:var(--warning)}
.day-slot time{font-size:.8438rem;font-weight:600;color:var(--muted)}
.day-slot>i{width:14px;height:14px;margin-top:4px;border:2.5px solid var(--dot);border-radius:50%}
.day-slot.past>i{border-color:var(--border);background:var(--border)}
.day-slot-copy{display:grid;gap:1px;min-width:0;overflow-wrap:anywhere}
.day-slot-copy strong,.day-slot .day-slot-open{font-size:.9063rem;font-weight:600;line-height:1.4}
.day-slot .day-slot-open{position:relative;min-height:0;padding:0;border:0;background:none;text-align:left;border-radius:6px}
.day-slot .day-slot-open:after{content:'';position:absolute;inset:-8px 0 -22px}
@media(hover:hover){.day-slot .day-slot-open:hover{text-decoration:underline;background:none}}
.day-slot-none{color:var(--muted);font-size:.8438rem}
.day-now-line{display:flex;align-items:center;gap:8px;padding-left:46px}
.day-now-line span{padding:1px 8px;border-radius:999px;background:var(--dangersoft);color:var(--danger);font-size:.75rem;font-weight:700;white-space:nowrap}
.day-now-line:after{content:'';flex:1;height:1.5px;background:var(--danger);opacity:.6}
.day-loose{padding-top:12px;border-top:1px solid var(--line)}
.day-failed{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}

.day-attention{display:grid;gap:12px}
.day-section-head{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px}.day-section-head h2{font-size:1.125rem}
.day-alerts{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:14px}
.day-alert{display:grid;align-content:space-between;gap:10px;padding:16px 18px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--paper);box-shadow:var(--shadow);min-width:0;overflow-wrap:anywhere}
.day-alert-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
.day-alert-top small{text-align:right}
.day-alert>strong{font-size:.9375rem;font-weight:700;line-height:1.4}
.day-alert-foot{display:flex;align-items:center;justify-content:space-between;gap:12px;font-size:.8125rem;color:var(--muted)}
.day-alert-foot>span{min-width:0;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.day-alert-foot button{flex:none;color:var(--ink);font-size:.8125rem}

.day-filters{display:flex;align-items:center;flex-wrap:wrap;gap:8px}
.ui-card>.day-filters{padding:0 18px 14px}
.day-chips{display:contents}
.day-search{position:relative;flex:0 1 290px;min-width:160px}.ui-card .day-search{flex:1 1 160px}
.day-search input{width:100%;padding-left:40px;border-color:var(--line);font-size:.875rem}
.day-search .ui-icon{position:absolute;inset:0 auto 0 14px;margin:auto;width:17px;height:17px;color:var(--muted);pointer-events:none}
.day-chip,.day-pick{display:flex;align-items:center;gap:7px;min-height:var(--hit);max-width:100%;padding:0 13px;border:1px solid transparent;border-radius:999px;background:var(--wash);color:var(--muted);font-size:.8125rem;font-weight:600;text-align:left}
.day-chip .ui-icon,.day-pick .ui-icon{width:15px;height:15px}
.day-chip[aria-pressed=true],.day-pick.on{background:var(--soft);color:var(--accent)}
.day-chip.clear{margin-left:auto;background:var(--soft);color:var(--accent)}
.day-chip.clear.red{background:var(--dangersoft);color:var(--danger)}.day-chip.clear.amber{background:var(--warnsoft);color:var(--warning)}
.day-pick{position:relative}.day-pick>span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.day-pick:focus-within{outline:3px solid var(--focus)}
.day-pick select{position:absolute;inset:-1px;width:calc(100% + 2px);height:calc(100% + 2px);min-height:0;padding:0;border:0;opacity:0;font-size:1rem;cursor:pointer}
.day-pick option{background:var(--paper);color:var(--ink)}
.ui-card>.day-strip:not(:empty){padding:0 18px 14px}.day-strip:empty{display:none}
.day-week{display:grid;grid-template-columns:var(--hit) repeat(7,minmax(38px,1fr)) var(--hit);align-items:center;gap:4px;overflow-x:auto;scrollbar-width:none}
.day-arrow{display:grid;place-items:center;padding:0;border:0;background:transparent;color:var(--muted)}
.day-date{display:grid;justify-items:center;align-content:center;gap:1px;padding:6px 0;border-color:transparent;background:var(--wash);color:var(--muted);font-size:.75rem;font-weight:500}
.day-date b{font-size:.9375rem;color:var(--ink)}
.day-date i{width:6px;height:6px;border-radius:50%}.day-date i.on{background:var(--accent)}
.day-date[aria-current=date]{border-color:var(--accent);color:var(--accent)}
.day-date[aria-pressed=true]{background:var(--accent);color:var(--light)}.day-date[aria-pressed=true] b{color:inherit}.day-date[aria-pressed=true] i.on{background:currentColor}

.day-list h3{margin:0;padding:9px 18px;border-top:1px solid var(--line);background:var(--wash);color:var(--muted);font-size:.75rem;font-weight:700;letter-spacing:.05em;text-transform:uppercase}
.day-item{position:relative;display:grid;grid-template-columns:58px minmax(0,1fr);align-items:center;border-top:1px solid var(--line)}
.day-line{display:grid;grid-template-columns:minmax(0,1fr) 124px 142px 88px;align-items:center;gap:12px;width:100%;min-height:62px;padding:10px 18px 10px 0;border:0;border-radius:0;background:transparent;text-align:left;font-weight:400;overflow-wrap:anywhere}
.day-line .ui-two strong{font-size:.9063rem}
.day-line:focus-visible{outline-offset:-3px}
@media(hover:hover){.day-item:hover{background:color-mix(in srgb,var(--wash) 55%,transparent)}.day-item .day-line:hover{background:transparent}}
.day-when{display:flex;align-items:center;justify-content:flex-end;gap:5px;text-align:right;font-size:.8438rem;font-weight:600;color:var(--muted)}
.day-line .day-when{flex-direction:column;align-items:flex-end;justify-content:center;gap:0;white-space:nowrap}
.day-when.late{color:var(--danger)}.day-when .ui-icon{width:15px;height:15px}
.day-check{display:grid;place-items:center;width:44px;height:44px;margin-left:9px;padding:0;border:0;background:transparent}
.day-check i,.day-check.on,.day-check.off:before{content:'';width:25px;height:25px;border:2px solid var(--border);border-radius:8px}
.day-check.on{min-height:0;margin:0 0 0 18px;border-color:var(--accent);background:var(--accent);color:var(--light)}
.day-check.on .ui-icon{width:15px;height:15px;stroke-width:3}
.day-check.off:before{border-style:dashed;opacity:.5}
@media(hover:hover){button.day-check:hover{background:transparent}button.day-check:hover i{border-color:var(--accent);background:var(--soft)}}
button.day-check[aria-busy=true] i{display:none}button.day-check[aria-busy=true]:before{margin:0}
.day-item:is(.is-done,.is-cancelled) .ui-two strong,.day-card.closed .day-card-title{text-decoration:line-through;color:var(--muted)}
.day-more{width:100%;border:0;border-top:1px solid var(--line);border-radius:0;background:transparent;color:var(--accent);font-size:.8438rem}
.day-none{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:12px;padding:34px 18px;color:var(--muted)}
.ui-card .day-none{border-top:1px solid var(--line)}

.day-project{display:grid;grid-template-columns:minmax(0,1fr);gap:7px;color:var(--ink);font-weight:400;overflow-wrap:anywhere}
.day-project .spread{font-size:.9063rem}.day-project strong{font-weight:600}
.day-project+.day-project{margin-top:4px}.day-project:hover{text-decoration:none}.day-project:hover strong{text-decoration:underline}
.day-callers{display:grid;gap:6px}
.day-caller{display:flex;align-items:center;gap:12px;min-width:0}
.day-caller>a:first-child{flex:1;min-width:0;min-height:48px;color:var(--ink);font-weight:400}.day-caller>a:first-child .ui-two{overflow-wrap:anywhere}
.day-dial{flex:none;justify-content:center;width:var(--hit);border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--wash);color:var(--accent)}
.day-dial .ui-icon{width:17px;height:17px}

.day-metrics{display:contents}
@media(min-width:641px){.day-metrics .ui-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}}
.day-card{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;padding:14px 16px;cursor:pointer;overflow-wrap:anywhere}
.day-card-top{display:flex;align-items:center;justify-content:space-between;gap:8px;min-height:24px}.day-card-top>small{font-weight:600}
.day-card-top .ui-menu{margin:-10px -10px -10px 0}.day-card-top .ui-menu>summary{width:var(--hit);height:var(--hit)}
.day-card .day-card-title{min-height:0;padding:0;border:0;border-radius:6px;background:none;text-align:left;font-size:.9375rem;font-weight:700;line-height:1.4}
.day-card-stuck{display:flex;gap:9px;padding:8px 10px;border-radius:10px;background:var(--dangersoft);color:var(--danger);font-size:.8125rem;font-weight:600;line-height:1.4}.day-card-stuck .ui-icon{width:16px;height:16px;margin-top:1px}
.day-card-bar{display:flex;align-items:center;gap:10px;font-size:.8125rem}
.day-card>.spread{gap:8px;flex-wrap:wrap}.day-card .ui-person{flex:1 1 90px}
.day-card.closed{background:color-mix(in srgb,var(--paper) 60%,var(--wash));box-shadow:none}
.ui-lane .day-add{display:flex;align-items:center;justify-content:center;width:100%;border:1px dashed var(--border);background:transparent;color:var(--muted);font-size:.8438rem}
.ui-lane .day-add .ui-icon{width:16px;height:16px}.ui-lane .day-more{border:0}
.ui-lane-head .ui-chip{background:var(--paper)}.ui-lane-head small{font-size:.8438rem;font-weight:600}
.ui-empty.quiet .ui-mark{background:var(--wash);color:var(--muted)}
.ui-empty .ui-actions button{display:inline-flex;align-items:center;justify-content:center;gap:8px}

@container day (width < 1060px){
 .day-glance,.day-layout{grid-template-columns:minmax(0,1fr)}
 .day-side{grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));align-items:start}
}
@container day (width < 800px){.day-alerts{grid-template-columns:repeat(2,minmax(0,1fr))}}
/* Wherever the top bar has no room for the date. */
@media(max-width:960px){
 .day-date-line{display:block}
}
@media(max-width:680px){
 .day-work{--gap:18px}
 .day-glance,.day-lead,.day-layout,.day-side{gap:18px}
 .day-lead .ui-lead{font-size:.9063rem}
 .day-hero{padding:18px}.day-hero h2{font-size:1.25rem}.day-hero a{display:none}
 .day-hero .ui-actions{flex-wrap:nowrap}.day-hero .day-hero-main{flex:1}
 .day-hero .day-hero-done{width:48px;padding:0}.day-hero .day-hero-done span{display:none}
 .day-schedule{padding:0;border:0;background:none;box-shadow:none;gap:10px}
 .day-agenda{display:flex;align-items:stretch;gap:10px;margin-inline:calc(var(--gutter) * -1);padding:2px var(--gutter) 6px;overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain;scroll-snap-type:x proximity}
 .day-agenda:has(.day-slot:not(.past)) .past,.day-now-line,.day-slot>i{display:none}
 .day-slot{display:block;flex:0 0 min(62%,220px);scroll-snap-align:center;padding:10px 12px;border:1px solid var(--line);border-top:3px solid var(--dot);border-radius:14px;background:var(--paper);box-shadow:var(--shadow)}
 .day-slot time{color:var(--dot);font-size:.7813rem;font-weight:700}
 .day-slot.past{border-top-color:var(--border)}
 .day-loose{border:0;padding:0}
 .day-attention{gap:0;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--paper);box-shadow:var(--shadow)}
 .day-attention .day-section-head{justify-content:space-between;padding:12px 14px}.day-section-head h2{font-size:1rem}
 .day-alerts{grid-template-columns:minmax(0,1fr);gap:0}
 .day-alert{gap:6px;padding:12px 14px;border:0;border-top:1px solid var(--line);border-radius:0;background:none;box-shadow:none}
 .day-layout .ui-card-head{gap:10px}.day-layout .ui-card.flush>.ui-card-head>.ui-card-right{margin:0;width:100%}
 .day-layout .ui-seg{width:100%}.day-layout .ui-seg button{flex:1;justify-content:center;padding:0 6px}
 .ui-card>.day-filters{padding-inline:14px}.day-search{flex:1 0 100%}.day-search input{font-size:1rem}
 /* One scrolling row, wide enough inside for the focus ring. An active filter to remove comes first. */
 .day-chips{display:flex;flex:1 0 100%;width:0;gap:8px;margin:-6px calc(var(--gutter) * -1);padding:6px var(--gutter);overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain}
 .day-chips>*{flex:none}.day-chip.clear{order:-1;margin:0}
 .ui-card>.day-filters .day-chips{margin-inline:-14px;padding-inline:14px}
 .day-pick{max-width:190px}
 .day-item{grid-template-columns:52px minmax(0,1fr);align-items:start}.day-check{margin-left:4px;margin-top:8px}.day-check.on{margin:17px 0 0 13px}
 .day-line{grid-template-columns:minmax(0,1fr) auto;gap:6px 10px;padding:12px 14px 12px 0}
 .day-line .ui-two{grid-column:1/-1}.day-line .ui-person{display:none}
 .day-week{grid-template-columns:36px repeat(7,minmax(38px,1fr)) 36px;gap:2px}
}

.queue-sheet .ui-card-right{max-width:60%}
.queue-summary{margin:0;font-size:.8438rem;color:var(--muted)}
.queue-line{display:grid;grid-template-columns:minmax(0,1fr) auto auto;align-items:start;gap:14px 20px;padding:16px 18px;border-top:1px solid var(--line);overflow-wrap:anywhere}
.queue-sheet>.b-tools:not(:empty){padding:14px 18px;border-top:1px solid var(--line)}.queue-sheet>.b-tools>.ui-note{flex:1}
.queue-text,.queue-source{display:grid;gap:3px;min-width:0}
.queue-text>strong{font-size:.9688rem;font-weight:700}
.queue-text p,.queue-source p{margin:0;font-size:.8438rem}
.queue-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:8px;max-width:330px}
.queue-actions :is(a,button){min-height:var(--hit);padding:0 14px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--wash);color:var(--ink);font-size:.8125rem;font-weight:600}
.queue-evidence,.queue-note{margin-top:6px;padding:10px 14px;border-radius:12px;background:var(--wash);font-size:.8438rem}
.queue-evidence{display:flex;align-items:center;justify-content:space-between;gap:12px}
.queue-source p,.queue-note{white-space:pre-wrap}
.queue-relations{justify-self:start;padding:0;border:0;background:none;color:var(--accent);font-size:.8438rem}
.queue-none{display:grid;justify-items:center;gap:10px;padding:36px 18px;text-align:center;border-top:1px solid var(--line)}
.queue-none .ui-icon{width:26px;height:26px;color:var(--accent)}.queue-none a .ui-icon{display:none}
@media(max-width:990px){.queue-line{grid-template-columns:minmax(0,1fr) auto}.queue-text{grid-column:1/-1}.queue-actions{max-width:none}}
@media(max-width:680px){
 .queue-sheet .ui-card-right{margin:0;max-width:none}
 .queue-line{grid-template-columns:minmax(0,1fr);gap:10px;padding:14px}.queue-line>.ui-chip{order:-1}
 .queue-actions{justify-content:stretch}.queue-actions>*{flex:1 1 auto;justify-content:center}
 .queue-evidence{flex-wrap:wrap}
}

.task-label{font-size:.875rem;font-weight:570}
.task-alerts:empty{display:none}
.task-status{display:grid;gap:7px}
.task-choice{display:flex;gap:2px;padding:3px;border-radius:12px;background:var(--wash)}
#fields .task-choice label{position:relative;display:grid;flex:1 1 auto;gap:0}
#fields .task-choice input:not([type=checkbox]){position:absolute;inset:0;width:100%;height:100%;min-height:0;margin:0;opacity:0;cursor:pointer}
.task-choice span{display:grid;place-items:center;min-height:var(--hit);padding:4px 10px;border-radius:10px;color:var(--muted);font-size:.8438rem;font-weight:600;line-height:1.25;text-align:center}
.task-choice input:checked+span{background:var(--paper);color:var(--accent);box-shadow:var(--shadow)}
.task-choice [value=blocked]:checked+span{color:var(--danger)}
.task-choice input:focus-visible+span{outline:3px solid var(--focus);outline-offset:-1px}
#fields .task-title input:not([type=checkbox]){font-size:1.125rem;font-weight:700;min-height:50px}
.task-when{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px 14px;align-items:end}.task-when>small{grid-column:1/-1}
.task-people{display:grid;gap:7px;align-content:start}
.task-faces{display:flex;flex-wrap:wrap;align-items:center;gap:6px;min-width:0}
.task-face{display:flex;align-items:center;gap:7px;padding:0 10px 0 6px;border-color:transparent;border-radius:999px;background:var(--wash);font-size:.8125rem;font-weight:550}
.task-face .ui-icon{width:13px;height:13px;color:var(--muted)}
#fields .task-faces select:not([multiple]){width:auto;max-width:170px;min-height:var(--hit);border-style:dashed;border-radius:999px;font-size:.8125rem;background-color:transparent}
#fields .task-progress{gap:4px}.task-progress output{font-size:1.0625rem;font-weight:750;color:var(--accent)}
.task-progress small{font-weight:400}.task-progress .spread:last-child{flex-wrap:wrap;gap:2px 12px}
#fields .task-progress input:not([type=checkbox]){--at:0%;appearance:none;width:100%;height:var(--hit);min-height:var(--hit);padding:0;border:0;background:transparent;cursor:pointer;box-shadow:none}
.task-progress input::-webkit-slider-runnable-track{height:8px;border-radius:999px;background:linear-gradient(90deg,var(--accent) var(--at),var(--wash) 0)}
.task-progress input::-moz-range-track{height:8px;border-radius:999px;background:linear-gradient(90deg,var(--accent) var(--at),var(--wash) 0)}
.task-progress input::-webkit-slider-thumb{appearance:none;width:26px;height:26px;margin-top:-9px;border:3px solid var(--accent);border-radius:50%;background:var(--paper);box-shadow:0 1px 4px #0003}
.task-progress input::-moz-range-thumb{box-sizing:border-box;width:26px;height:26px;border:3px solid var(--accent);border-radius:50%;background:var(--paper)}
#fields .task-progress input:focus-visible{outline:0}.task-progress input:focus-visible::-webkit-slider-thumb{outline:3px solid var(--focus);outline-offset:2px}.task-progress input:focus-visible::-moz-range-thumb{outline:3px solid var(--focus);outline-offset:2px}
.task-rollup{display:grid;gap:8px}
.task-detail{display:grid;grid-template-columns:minmax(0,1fr);gap:20px}
.task-part{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0}
.task-part>strong,.task-part .spread>strong{font-size:.875rem;font-weight:650}
.spread.start{justify-content:flex-start;flex-wrap:wrap}
.task-text{white-space:pre-wrap;font-size:.875rem;color:var(--ink)}
.task-subs:empty,.task-part>p:empty{display:none}
.task-sub{display:flex;align-items:center;gap:4px;min-height:var(--hit);font-size:.9063rem;overflow-wrap:anywhere}
.task-sub-check{position:relative;display:grid;place-items:center;flex:none;width:34px;padding:0;border:0;background:none!important;color:var(--light)}
.task-sub-check:after{content:'';position:absolute;inset:0;margin:auto auto auto 0;width:24px;height:24px;border:2px solid var(--border);border-radius:7px;z-index:-1}
.task-sub-check{isolation:isolate;justify-items:start}.task-sub-check .ui-icon{width:14px;height:14px;margin-left:5px;stroke-width:3}
.task-sub-check[aria-checked=true]:after{border-color:var(--accent);background:var(--accent)}
.task-sub.done>span{text-decoration:line-through;color:var(--muted)}
.task-add{display:flex;gap:8px}#fields .task-add input{flex:1;min-height:var(--hit)}
.task-links{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:10px;align-items:start}
.task-link{display:grid;gap:6px;padding:11px 13px;border-radius:12px;background:var(--wash);min-width:0;overflow-wrap:anywhere}
.task-link>small:first-child{font-weight:700;letter-spacing:.05em;text-transform:uppercase;font-size:.7188rem}
.task-link .task-link-open{padding:2px 0;border:0;background:none;text-align:left;font-weight:400}
.task-link .task-link-open:hover strong{text-decoration:underline}
.task-history summary,.task-more summary{display:flex;align-items:center;min-height:var(--hit);color:var(--accent);font-size:.875rem;font-weight:600;cursor:pointer}
.task-history summary:before,.task-more summary:before{content:'';width:7px;height:7px;margin:0 11px 0 3px;border:solid currentColor;border-width:0 2px 2px 0;transform:rotate(-45deg)}
.task-history[open] summary:before,.task-more[open] summary:before{transform:rotate(45deg)}
.task-history ol{display:grid;gap:12px;margin:4px 0 0;padding:0 0 0 14px;border-left:2px solid var(--line);list-style:none;font-size:.8438rem}
.task-history li{display:grid;gap:1px;overflow-wrap:anywhere}.task-history li p{white-space:pre-wrap}
.task-plan{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;padding-top:8px}
.task-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}.task-fact{display:grid;gap:4px;justify-items:start}
@media(max-width:480px){.task-choice{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}}
@media(max-width:560px){.task-when{grid-template-columns:repeat(2,minmax(0,1fr))}.task-when>label:first-child{grid-column:1/-1}}
.task-diffs{display:grid;gap:10px}
.task-diff{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 12px;padding:12px 14px;border:1px solid var(--line);border-radius:12px;overflow-wrap:anywhere}
.task-diff>strong{grid-column:1/-1;font-size:.875rem}.task-diff>div{display:grid;align-content:start;gap:2px;grid-column:1}.task-diff>.mine{grid-column:2;color:var(--accent);font-weight:600}
.form-fresh{display:grid;gap:12px}.form-fresh:empty{display:none}.form-fresh:focus{outline:0;box-shadow:none}
.form-fresh .task-diff span{white-space:pre-wrap;max-height:240px;overflow:auto}
@media(forced-colors:active){
 .task-choice input:checked+span{forced-color-adjust:none;background:Highlight;color:HighlightText}
 .task-progress input::-webkit-slider-runnable-track{forced-color-adjust:none;border:1px solid CanvasText;background:linear-gradient(90deg,Highlight var(--at),Canvas 0)}
 .task-progress input::-moz-range-track{forced-color-adjust:none;border:1px solid CanvasText;background:linear-gradient(90deg,Highlight var(--at),Canvas 0)}
 .task-progress input::-webkit-slider-thumb{forced-color-adjust:none;border-color:Highlight;background:Canvas}
 .task-progress input::-moz-range-thumb{forced-color-adjust:none;border-color:Highlight;background:Canvas}
}
`
