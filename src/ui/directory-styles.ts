export const directoryStyles = String.raw`
.dir-results,.dir-settings,.dir-page,.dir-side,.dir-found{min-width:0;overflow-wrap:anywhere}
.dir-results{container:directory / inline-size;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--s4)}
.dir-filters{display:flex;align-items:center;gap:var(--s3);flex-wrap:wrap}
.dir-search{position:relative;flex:1 1 230px;min-width:0;max-width:400px}
.dir-search>svg{position:absolute;inset-inline-start:var(--s3);top:50%;transform:translateY(-50%);color:var(--muted);pointer-events:none}
.dir-search input{width:100%;padding-inline-start:40px;font-size:var(--input)}
.dir-clear:not([hidden]){display:grid;place-items:center;position:absolute;inset-inline-end:0;top:0;height:100%;width:var(--hit);padding:0;border-color:transparent;background:transparent;color:var(--muted)}
.dir-clear:hover{color:var(--accent)}
.dir-search:has(.dir-clear) input{padding-inline-end:var(--hit)}
.dir-search:has(.dir-clear) input::-webkit-search-cancel-button{appearance:none}
.dir-filters select{max-width:100%;min-width:0}
.dir-count,.dir-view{margin-inline-start:auto}.dir-view:empty{display:none}
.dir-late{display:contents}
.dir-seg{min-width:0;max-width:100%}
.dir-identity{display:flex;align-items:center;gap:var(--s3);min-width:0}
.dir-mark,.dir-identity>.avatar{display:grid;place-items:center;width:38px;height:38px;flex:none;background:var(--soft);color:var(--accent)}
.dir-mark{border-radius:var(--radius-sm)}
.dir-empty{gap:var(--s4)}.dir-empty .dir-mark{height:48px;width:48px;border-radius:50%}
.dir-crumb{display:flex;align-items:center;gap:var(--s2);min-width:0}
.dir-crumb a{color:var(--muted);min-height:var(--hit);display:inline-flex;align-items:center}
.dir-crumb strong{color:var(--ink);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.date:has(.dir-crumb)>.ui-icon,.dir-back{display:none}
.dir-page,.dir-side{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;align-content:start}
.dir-split{display:grid;grid-template-columns:minmax(0,2.3fr) minmax(280px,1fr);gap:20px;align-items:start}
.dir-chips{display:flex;flex-wrap:wrap;align-items:center;gap:var(--s2);margin-bottom:6px}.dir-chips:empty{display:none}
.dir-side .dir-chips{margin:0}
.dir-chip{display:inline-flex;align-items:center;gap:6px;min-height:38px;padding:0 12px;border:1px solid var(--line);border-radius:999px;background:var(--wash);color:var(--ink);font-size:.7813rem;font-weight:600}
.dir-chip .ui-icon{width:14px;height:14px}
.dir-chip[aria-pressed=true]{background:var(--soft);border-color:var(--accent);color:var(--accent)}
.dir-chip:hover{text-decoration:none;color:var(--accent)}
.dir-bar{display:flex;align-items:center;gap:10px;min-width:0}.dir-bar strong{font-size:.8438rem;font-variant-numeric:tabular-nums}
.dir-cards{display:grid;gap:18px;grid-template-columns:repeat(auto-fill,minmax(min(100%,320px),1fr))}
.dir-card,button.dir-new{display:grid;gap:14px;align-content:start;min-width:0;padding:18px 20px;border:1px solid var(--line);border-radius:var(--radius);background:var(--paper);color:var(--ink);box-shadow:var(--shadow);font-weight:400}
.dir-card .spread{flex-wrap:wrap;gap:6px 10px}
.dir-card-name{display:grid;gap:3px}.dir-card-name h2{font-size:1.125rem;font-weight:700;letter-spacing:-.015em}
.dir-card-foot{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;min-height:28px;margin-top:auto}
.dir-card-foot .dir-faces{margin-left:auto}
button.dir-new{justify-items:center;align-content:center;text-align:center;border-style:dashed;border-color:var(--border);background:transparent;box-shadow:none;min-height:176px}
button.dir-new small{max-width:28ch}
.dir-meta{display:flex;align-items:center;gap:5px;font-size:.7813rem;color:var(--muted)}.dir-meta .ui-icon{width:14px;height:14px}
.dir-faces{display:flex;align-items:center}.dir-faces .ui-avatar{box-shadow:0 0 0 2px var(--paper)}.dir-faces>*+*{margin-left:-6px}.dir-faces small{margin-left:6px}
.dir-archive{display:flex;flex-wrap:wrap;align-items:center;gap:2px 10px;color:var(--muted);font-size:.875rem}.dir-archive .ui-icon{width:17px;height:17px}
.dir-archive a{display:inline-flex;align-items:center;min-height:var(--hit)}
.dir-banner{display:grid;gap:10px}.dir-banner:empty{display:none}
.dir-links{display:grid;justify-items:start}.dir-links a{display:flex;align-items:center;flex-wrap:wrap;gap:0 8px;min-height:var(--hit)}.dir-links:empty{display:none}
.dir-links small{font-weight:400}
.dir-log{list-style:none;margin:0;padding:0;display:grid;gap:14px}
.dir-log li{display:grid;grid-template-columns:auto minmax(0,1fr);gap:10px}.dir-log li>div{display:grid;gap:2px;min-width:0}
.dir-log p{font-size:.8438rem;color:var(--ink)}.dir-log-note{font-size:.8125rem;color:var(--muted);white-space:pre-line;display:-webkit-box;-webkit-line-clamp:3;-webkit-box-orient:vertical;overflow:hidden}
button.dir-text{display:inline;min-height:0;padding:0;border:0;background:transparent;color:var(--accent);font-size:inherit;font-weight:600;text-align:left}
button.dir-text:hover{text-decoration:underline;background:transparent}
.dir-prose{white-space:pre-line;color:var(--ink)}.dir-quote{padding:12px 14px;border-radius:12px;background:var(--wash);max-height:240px;overflow:auto}
.dir-icon{display:grid;place-items:center;flex:none;width:var(--hit);height:var(--hit);border:1px solid var(--line);border-radius:12px;color:var(--accent)}.dir-icon .ui-icon{width:17px;height:17px}
#fields .dir-agree{display:flex;align-items:flex-start;gap:10px;font-weight:550}.dir-agree input{width:20px;height:20px;flex:none;margin-top:1px;accent-color:var(--accent)}
.dir-tiles{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px}
#fields .dir-tile{position:relative;display:grid;align-content:start;gap:4px;padding:14px;border:1.5px solid var(--line);border-radius:14px;cursor:pointer}
.dir-tile input{position:absolute;inset:0;opacity:0;width:100%;height:100%;margin:0;cursor:pointer}
.dir-tile .ui-icon{color:var(--accent);width:20px;height:20px}.dir-tile small{font-weight:400}
.dir-tile:has(:checked){border-color:var(--accent);background:var(--soft)}
.dir-tile:has(:focus-visible){outline:3px solid var(--focus);outline-offset:2px}
.dir-starter{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:2px 14px;padding:14px 16px;border-radius:14px;background:var(--wash)}
.dir-starter[hidden],.form-pair[hidden]{display:none}
.dir-starter>strong{grid-column:1/-1;font-size:.8125rem}
#fields .dir-starter label{display:flex;align-items:center;gap:9px;min-height:36px;font-size:.8438rem;font-weight:500}.dir-starter input{width:18px;height:18px;accent-color:var(--accent)}
.proj-metrics{display:grid;grid-template-columns:minmax(0,1.6fr) repeat(3,minmax(0,1fr));gap:14px}
.proj-label{font-size:.7813rem;font-weight:600;color:var(--muted)}
.proj-bar .ui-bar{height:8px}.proj-bar strong{font-size:1.5rem;font-weight:800;letter-spacing:-.03em;line-height:1.2}
.proj-metrics .ui-metric small{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.proj-group,.proj-task{display:grid;align-items:center;gap:12px;padding:8px 18px 8px calc(18px + var(--depth,0)*24px);border-top:1px solid var(--line);min-width:0}
.proj-group{grid-template-columns:minmax(0,1fr) 150px 36px;background:var(--wash)}
button.proj-fold{display:flex;align-items:center;gap:9px;min-width:0;border:0;background:transparent;padding:0;text-align:left;color:var(--ink)}
.proj-fold .ui-icon{width:16px;height:16px;flex:none;transition:transform var(--time)}.proj-fold[aria-expanded=false] .ui-icon{transform:rotate(-90deg)}
.proj-fold small{white-space:nowrap}.proj-fold strong{font-size:.875rem;font-weight:700}
button.proj-edit{display:grid;place-items:center;width:36px;min-height:36px;padding:0;border:0;background:transparent;color:var(--muted)}.proj-edit .ui-icon{width:15px;height:15px}
.proj-task{grid-template-columns:22px minmax(0,1fr) 118px 128px 100px;min-height:54px}
.proj-check{position:relative;display:grid;place-items:center;width:20px;height:20px;min-height:0;padding:0;border:1.75px solid var(--border);border-radius:50%;background:var(--paper)}
button.proj-check:after{content:'';position:absolute;inset:-13px}
button.proj-check:hover{border-color:var(--accent);background:var(--soft)}
.proj-check.done{background:var(--accent);border-color:var(--accent);color:var(--light)}.proj-check .ui-icon{width:12px;height:12px;stroke-width:3}
.proj-name{display:grid;gap:1px;min-width:0}.proj-name small{font-size:.7813rem}
button.proj-open{min-height:30px;padding:0;border:0;background:transparent;text-align:left;color:var(--ink);font-size:.875rem;font-weight:600}
button.proj-open:hover{color:var(--accent);background:transparent}
.proj-task.done .proj-open{color:var(--muted);font-weight:500}
.proj-due{font-size:.8125rem;text-align:right;color:var(--muted);font-weight:550}.proj-due.red{color:var(--danger)}
.proj-none{display:grid;justify-items:start;gap:12px;padding:16px 18px;border-top:1px solid var(--line)}
.dir-side .proj-tree>.proj-task .ui-person{min-width:0}
.top.cust-top{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:14px 18px}
.top.cust-top>.ui-avatar{border-radius:18px}
.cust-id{display:flex;align-items:center;gap:10px;min-width:0}
.cust-phone{display:flex;align-items:center;flex-wrap:wrap;gap:2px 10px;font-size:.8438rem;font-variant-numeric:tabular-nums}
.cust-phone button.dir-text{padding-inline:4px}
.cust-contact{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:10px}
.cust-contact+.cust-contact{border-top:1px solid var(--line);padding-top:12px}
.cust-stages{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:10px}
.cust-stage{display:grid;gap:7px;align-content:start;min-height:var(--hit);padding:6px 0;border:0;border-radius:8px;background:transparent;text-align:left;color:var(--muted);font-size:.8125rem;font-weight:550}
.cust-stage i{height:6px;border-radius:99px;background:var(--wash)}
.cust-stage.done i{background:var(--accent)}.cust-stage[aria-current]{color:var(--ink);font-weight:700}
.cust-step{display:grid;grid-template-columns:auto minmax(0,1fr) auto;gap:14px;align-items:center;padding:14px;border-radius:14px;background:var(--soft)}
.cust-step>.ui-icon{color:var(--accent)}
.cust-next.late .cust-step{background:var(--warnsoft)}.cust-next.late .cust-step>.ui-icon{color:var(--warning)}
.cust-quick{display:none}
.cust-score{display:flex;align-items:center;gap:14px}.cust-score>strong{white-space:nowrap;font-size:2rem;font-weight:800;letter-spacing:-.04em;color:var(--accent);line-height:1}
.cust-why{margin:0;padding-left:18px;display:grid;gap:6px;font-size:.8438rem}
.cust-compare{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));gap:12px}
.cust-compare .spread{gap:12px;align-items:baseline;font-size:.8438rem}.cust-compare .spread span{text-align:right;min-width:0;overflow-wrap:anywhere}
.team-layout{display:grid;grid-template-columns:240px minmax(0,1fr);gap:20px;align-items:start}
.team-list{display:grid;gap:8px}
button.team-pick{display:grid;gap:1px;padding:12px 14px;text-align:left;border:1px solid var(--line);border-radius:14px;background:var(--paper);color:var(--ink)}
.team-pick small{font-weight:400}
button.team-pick[aria-pressed=true]{border-color:var(--accent);background:var(--soft)}
.team-table{overflow:visible!important}.team-table .dir-search{flex:1 1 180px}
.team-lower{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:20px;align-items:start}
.team-role{font-size:.8438rem}
.team-invite{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:10px}.team-invite>.ui-icon{color:var(--muted);width:18px;height:18px}
.team-invite+.team-invite{border-top:1px solid var(--line);padding-top:12px}
.hand-list{display:grid;border:1px solid var(--line);border-radius:14px;padding:4px 14px}.hand-list h3{margin:0;padding:10px 0;font-size:.875rem}
.hand-row{display:grid;grid-template-columns:minmax(0,1fr) minmax(150px,210px);align-items:center;gap:10px 14px;padding:10px 0;border-top:1px solid var(--line)}
.hand-state{color:var(--accent);font-weight:600}.hand-state.red{color:var(--danger)}.hand-state:empty{display:none}
#save.hand-save{background:var(--danger);border-color:var(--danger);color:var(--paper)}
.crm-act{display:flex;align-items:center;justify-content:flex-end;gap:4px}
.crm-lines{display:grid}.crm-lines a{display:flex;justify-content:space-between;align-items:center;gap:12px;min-height:38px;color:var(--ink);font-size:.875rem}
.crm-gaps{display:grid}.crm-gaps a{display:flex;align-items:center;gap:11px;min-height:var(--hit);color:var(--ink);font-weight:500;font-size:.875rem}.crm-gaps .ui-icon{flex:none;width:18px;height:18px;color:var(--warning)}
.crm-pair{display:flex;flex-wrap:wrap;align-items:baseline;gap:2px 10px}
.ui-card.flush:has(.ui-menu){overflow:visible}
.ui-card.flush>.ui-table>.ui-tr:last-child{border-radius:0 0 var(--radius) var(--radius)}
.dir-settings{container:preferences / inline-size;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--s7)}
.dir-personal{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,345px),1fr));gap:var(--s5);align-items:stretch}
.dir-personal>.panel{gap:var(--s4);grid-template-columns:minmax(0,1fr);align-content:start;min-width:0}
.dir-personal>.panel>.tools{gap:var(--s2) var(--s4)}
.dir-personal :is(.tools,.entry) :is(a,button){font-size:.835rem}
.dir-personal .spread,.dir-reminders .entry{flex-wrap:wrap}
.dir-personal .entry{padding-inline:0;border-top:1px solid var(--line)}
.dir-account .avatar{width:44px;height:44px}
.dir-org-controls{border-top:1px solid var(--line);padding-top:var(--s3)}
.dir-reminders h2,.dir-features h2{display:flex;gap:var(--s2);align-items:center}
.dir-reminders h2 svg,.dir-features h2 svg{color:var(--accent)}
.dir-reminders>p{font-size:var(--body);color:var(--ink)}
.dir-reminders>p.amber{color:var(--warning)}
.dir-features{display:grid;gap:var(--s4);grid-template-columns:minmax(0,1fr)}
.dir-flags{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,222px),1fr));gap:var(--s4);align-items:start}
.dir-flag-group{border:1px solid var(--line);border-radius:var(--radius);background:var(--paper);box-shadow:var(--shadow);min-width:0}
.dir-flag-group h3{font-size:.875rem;letter-spacing:-.01em;background:var(--wash);padding:var(--s3) var(--s4);border-radius:var(--radius) var(--radius) 0 0;margin:0}
.dir-toggles{padding-inline:var(--s4) var(--s2)}
.dir-flag{display:flex;align-items:center;justify-content:space-between;gap:var(--s1);padding-block:var(--s1);font-size:.835rem}
.dir-flag+.dir-flag{border-top:1px solid var(--line)}
button.dir-switch{flex:none;display:flex;align-items:center;justify-content:flex-end;gap:var(--s2);padding-inline:var(--s2);background:transparent;border:1px solid transparent;color:var(--muted);font-size:var(--tiny)}
button.dir-switch[aria-checked=true]{color:var(--accent)}
button.dir-switch:not(:disabled):hover{background:var(--wash)}
.dir-track{width:32px;height:18px;display:flex;align-items:center;padding:3px;border-radius:12px;background:var(--muted)}
.dir-track::before{content:'';border-radius:50%;display:block;width:12px;height:12px;background:var(--paper)}
[aria-checked=true] .dir-track{background:var(--accent)}
[aria-checked=true] .dir-track::before{transform:translateX(14px)}
@media(prefers-reduced-motion:no-preference){
  .dir-track::before{transition:transform var(--time)}.dir-track,.dir-card{transition:background-color var(--time),border-color var(--time),box-shadow var(--time)}
}
@media(hover:hover){a.dir-card:hover{border-color:var(--border);box-shadow:var(--shadow-focus);text-decoration:none}a.dir-card:hover h2{color:var(--accent)}}
@media(max-width:1180px){.dir-split{grid-template-columns:minmax(0,1fr)}.dir-split>.dir-side:last-child{grid-template-columns:repeat(auto-fit,minmax(min(100%,290px),1fr))}}
@media(max-width:880px){
  .dir-back{display:inline-flex;align-items:center;gap:4px;width:fit-content;min-height:var(--hit);color:var(--muted);font-size:.875rem;margin-bottom:-14px}.dir-back .ui-icon{width:16px;height:16px}
  .team-layout{grid-template-columns:minmax(0,1fr)}
  .team-list{display:flex;overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain;padding-bottom:2px}.team-list>button{flex:none;max-width:220px}
  .proj-metrics{grid-template-columns:repeat(3,minmax(0,1fr))}.proj-metrics>.ui-card{grid-column:1/-1}
}
@media(max-width:760px){
  .dir-search{flex-basis:100%;max-width:none}.dir-filters>select{flex:1 1 140px;min-height:var(--hit)}.dir-seg{flex:1 1 100%}
  .dir-view{margin:0}
  .proj-task{grid-template-columns:22px minmax(0,1fr) auto;gap:4px 12px;padding:12px 16px 12px calc(16px + var(--depth,0)*12px)}
  .proj-task>.ui-chip{grid-column:2}.proj-task>.ui-person{grid-column:3;grid-row:2;justify-self:end}.proj-task>.ui-person>span:last-child{display:none}.proj-task .proj-due{grid-column:3;grid-row:1}
  .proj-group{grid-template-columns:minmax(0,1fr) 76px 44px;padding-inline:calc(16px + var(--depth,0)*12px) 8px}
  button.proj-open,button.proj-edit{min-height:var(--hit)}.proj-metrics{gap:10px}
  .top.cust-top{gap:12px}.top.cust-top>.ui-actions:has(>button:not(.cust-wide)){grid-column:1/-1;margin:0}
  :is([data-view=customers],[data-view=team],[data-view=crm]) .ui-td:last-child:has(>.ui-menu){position:absolute;top:10px;right:8px}
  button.dir-text{min-height:var(--hit)}.dir-log button.dir-text{min-height:0}
  .cust-stages{gap:5px}.cust-stage{font-size:.7188rem}
  .cust-step{grid-template-columns:auto minmax(0,1fr)}.cust-step>.ui-actions{grid-column:1/-1}.cust-step>.ui-actions>button{flex:1}
  .cust-quick{display:grid;grid-template-columns:repeat(auto-fit,minmax(68px,1fr));gap:10px}
  .cust-quick>*{display:grid;justify-items:center;align-content:center;gap:4px;min-height:64px;padding:8px 4px;border:1px solid var(--line);border-radius:14px;background:var(--paper);color:var(--ink);font-size:.7813rem;font-weight:600}
  .cust-quick .ui-icon{color:var(--accent);width:19px;height:19px}.cust-wide{display:none}
  .dir-chip{min-height:var(--hit)}.ui-menu>summary{width:var(--hit);height:var(--hit)}
  .hand-row{grid-template-columns:minmax(0,1fr)}.hand-row select{width:100%}
  .team-invite{grid-template-columns:auto minmax(0,1fr)}.team-invite>.ui-actions{grid-column:1/-1}
}
@media(max-width:520px){.dir-tiles{grid-template-columns:minmax(0,1fr)}#fields .dir-tile{grid-template-columns:auto minmax(0,1fr);column-gap:12px}.dir-tile .ui-icon{grid-row:1/3}.dir-starter{grid-template-columns:minmax(0,1fr)}#fields .form-pair:has(>label:nth-child(2)){grid-template-columns:minmax(0,1fr)}}
@container preferences (max-width:530px){
  .dir-personal>.panel{padding:var(--s4);gap:var(--s3)}
  .dir-account .appearance [data-mode]{flex-direction:column;gap:var(--s1)}
  .dir-personal>.panel>.tools{gap:var(--s2)}
  .dir-personal .tools>button,.dir-account .tools>a{flex:auto;justify-content:center}
}
`
