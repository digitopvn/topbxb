export const directoryStyles = String.raw`
.dir-results,.dir-settings,.dir-top-actions,.dir-scope,.dir-profile{min-width:0;overflow-wrap:anywhere}
.dir-top-actions,.dir-actions,.dir-signals,.dir-scope,.dir-title,.dir-filters{display:flex;align-items:center;gap:var(--s2);flex-wrap:wrap}
.dir-top-actions{margin-inline-start:auto;justify-content:flex-end;max-width:100%}
.dir-results{container:directory / inline-size;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--s4)}
.dir-scope{justify-content:space-between}
.dir-filters{gap:var(--s3)}
.dir-search{position:relative;flex:1 1 250px;min-width:0;max-width:480px}
.dir-search>svg{position:absolute;inset-inline-start:var(--s3);top:50%;transform:translateY(-50%);color:var(--muted);pointer-events:none}
.dir-search input{width:100%;padding-inline-start:40px;font-size:var(--input)}
.dir-search input:not(:placeholder-shown){padding-inline-end:var(--hit)}
.dir-search input::-webkit-search-cancel-button{appearance:none}
.dir-clear:not([hidden]){display:grid;place-items:center;position:absolute;inset-inline-end:0;top:0;height:100%;width:var(--hit);padding:0;border-color:transparent;background:transparent;color:var(--muted)}
.dir-clear:hover{color:var(--accent)}
.dir-filters select{min-width:175px;max-width:100%}
.dir-count{margin-inline-start:auto;font-weight:500}
.dir-identity{display:flex;align-items:center;gap:var(--s3);min-width:0}
.dir-mark,.dir-identity>.avatar{display:grid;place-items:center;width:38px;height:38px;flex:none;background:var(--soft);color:var(--accent)}
.dir-mark{border-radius:var(--radius-sm)}
.dir-empty{gap:var(--s4)}
.dir-empty .dir-mark{height:48px;width:48px;border-radius:50%}
.dir-empty p{max-width:44ch;font-size:var(--body)}
.dir-projects{display:grid;gap:var(--s4);grid-template-columns:repeat(auto-fit,minmax(min(100%,306px),1fr))}
.dir-project{min-width:0;display:flex;flex-direction:column;background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow)}
.dir-project-body{display:flex;flex-direction:column;align-items:stretch;flex:1;gap:var(--s4);min-width:0;padding:var(--s5);color:var(--ink);font-weight:400;border-radius:var(--radius)}
.dir-project-body:hover,.dir-member:hover,.dir-team a:hover{text-decoration:none}
.dir-project-body>.dir-identity>svg,.dir-member>svg,.dir-team a>svg{margin-inline-start:auto;color:var(--muted);flex:none}
.dir-project-body:is(:hover,:focus-visible) strong,.dir-member:is(:hover,:focus-visible) strong,.dir-team a:is(:hover,:focus-visible) strong{color:var(--accent)}
.dir-progress{display:grid;gap:var(--s2);margin-top:auto}
.dir-progress progress{margin:0;height:7px}
.dir-progress strong{color:var(--accent);font-size:var(--heading);line-height:1}
.dir-signals{gap:var(--s2) var(--s4);font-size:var(--tiny);font-weight:600}
.dir-signals>div{display:flex;align-items:center;gap:var(--s1)}
.dir-signals svg,.dir-actions svg,.dir-team button svg{width:17px;height:17px}
.dir-project .dir-actions{border-top:1px solid var(--line);padding:var(--s1) var(--s3);justify-content:space-between}
.dir-actions :is(a,button),.dir-team>button{display:inline-flex;align-items:center;justify-content:center;gap:6px;font-size:var(--tiny);min-width:var(--hit);min-height:var(--hit)}
.dir-actions :is(a,button){border:1px solid transparent;background:transparent;padding:var(--s1) var(--s2);border-radius:var(--radius-sm)}
.dir-actions button{color:var(--muted)}
.dir-actions :is(a,button):hover{color:var(--accent);background:var(--wash);text-decoration:none}
.dir-customer,.dir-member,.dir-team{gap:var(--s4);align-items:center;padding:var(--s4) var(--s5)}
.dir-customer{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr) auto}
.dir-customer summary{min-height:var(--hit);padding-block:var(--s3);color:var(--accent);cursor:pointer;font-weight:600}
.dir-customer>div:nth-child(2){font-size:.875rem}
.dir-customer>.dir-actions a{background:var(--soft);margin-inline-start:auto}
.dir-customer>.dir-actions a:hover{box-shadow:inset 0 0 0 1px var(--accent)}
.dir-customer:first-child,.dir-member:first-child{border-start-start-radius:var(--radius);border-start-end-radius:var(--radius)}
.dir-customer:last-child,.dir-member:last-child{border-end-start-radius:var(--radius);border-end-end-radius:var(--radius)}
.dir-teams,.dir-personal{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,345px),1fr));gap:var(--s5);align-items:start}
.dir-title{margin-block-end:var(--s3)}
.dir-title small{background:var(--wash);font-weight:600;padding:2px 9px;border-radius:100px}
.dir-member,.dir-team{display:flex;justify-content:space-between;color:var(--ink);font-weight:400;width:100%}
.dir-member:hover{background:var(--wash)}
.dir-member>.dir-identity,.dir-team>.dir-identity{flex:1}
.dir-team a{min-width:0;min-height:var(--hit);color:var(--ink);font-weight:400}
.dir-team>button{flex:none;padding-inline:var(--s2)}
.dir-settings{container:preferences / inline-size;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--s7)}
.dir-personal{align-items:stretch}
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
  .dir-track::before,.dir-member>svg,.dir-project-body>.dir-identity>svg,.dir-team a>svg{transition:transform var(--time)}
  .dir-project,.dir-member,.dir-track,.dir-actions a{transition:background-color var(--time),border-color var(--time),box-shadow var(--time)}
}
@media(hover:hover){
  .dir-project:has(a.dir-project-body:hover){border-color:var(--border);box-shadow:var(--shadow-focus)}
  .dir-project-body:hover>.dir-identity>svg,.dir-member:hover>svg,.dir-team a:hover>svg{transform:translateX(2px);color:var(--accent)}
}
@container directory (min-width:700px){
  .dir-project:only-child a.dir-project-body{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);align-items:center;gap:var(--s2) var(--s6)}
  .dir-project:only-child .dir-progress{margin:0}
}
@container directory (max-width:775px){
  .dir-customer{grid-template-columns:minmax(0,1fr) auto;gap:var(--s2) var(--s4)}
  .dir-customer>.dir-actions{grid-column:2;grid-row:1/3}
  .dir-customer>div:nth-child(2){padding-inline-start:50px}
}
@container directory (max-width:580px){
  .dir-filters{gap:var(--s2)}
  .dir-search{flex-basis:100%;max-width:none}
  .dir-filters select{font-size:var(--input);min-width:0;flex:1 1 165px}
  .dir-customer{grid-template-columns:minmax(0,1fr)}
  .dir-customer>.dir-actions{grid-column:auto;grid-row:auto;gap:var(--s1)}
  .dir-customer>div:nth-child(2){padding-inline-start:0}
  .dir-customer,.dir-team,.dir-member,.dir-project-body{padding:var(--s4)}
  .dir-team,.dir-member{gap:var(--s2)}
  .dir-actions :is(a,button){gap:var(--s1);padding-inline:6px}
}
@container directory (max-width:345px){
  .dir-team{flex-wrap:wrap}
  .dir-team>.dir-identity,.dir-team>button{flex:1 0 100%}
}
@container preferences (max-width:530px){
  .dir-personal>.panel{padding:var(--s4);gap:var(--s3)}
  .dir-account .appearance [data-mode]{flex-direction:column;gap:var(--s1)}
  .dir-personal>.panel>.tools{gap:var(--s2)}
  .dir-personal .tools>button,.dir-account .tools>a{flex:auto;justify-content:center}
}
@media(max-width:575px){
  .dir-top-actions:has(>:nth-child(2)){flex:1 0 100%;display:grid;grid-template-columns:auto minmax(0,1fr)}
  .dir-top-actions:has(>:nth-child(2)) button{font-size:.825rem;padding-inline:var(--s2)}
}
`
