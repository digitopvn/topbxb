import { dayStyles } from './day-styles.js'
import { searchStyles } from './search-styles.js'

export const styles =
  String.raw`
:root{
  --base:#f6faf8;--paper:#fff;--wash:#eef5f2;--line:#dce8e1;--border:#a9beb2;--ink:#17221f;--muted:#5b7066;
  --accent:#087451;--soft:#ddf3e8;--press:#05523a;--light:#fff;--danger:#b42318;--warning:#956000;--info:#315b9d;
  --focus:#a46a00;--overlay:#102c2266;--radius:12px;--radius-sm:8px;--hit:44px;--side:252px;--gutter:clamp(20px,4vw,64px);
  --tiny:.78rem;--body:.94rem;--input:1rem;--heading:1.18rem;--title:2rem;
  --s1:4px;--s2:8px;--s3:12px;--s4:16px;--s5:20px;--s6:24px;--s7:32px;--s8:48px;--time:180ms;
  --shadow:0 10px 28px #17382c0d;--shadow-focus:0 0 0 4px #0874511f;
}
*{box-sizing:border-box}
html{background:var(--base);scroll-behavior:smooth}
body{margin:0;background:var(--base);color:var(--ink);display:grid;grid-template-columns:var(--side) minmax(0,1fr);
  font:var(--body)/1.55 'Be Vietnam Pro','Noto Sans',system-ui,sans-serif;font-variant-numeric:tabular-nums}
aside{position:sticky;top:0;overflow-y:auto;display:flex;flex-direction:column;padding:var(--s6) var(--s4);height:100dvh;
  border-right:1px solid var(--line);background:var(--paper);gap:var(--s5);z-index:2}
main{padding:var(--s8) var(--gutter);max-width:1440px;width:100%;margin:0 auto;min-width:0}
a{color:var(--accent);text-decoration:none;display:inline-flex;align-items:center;min-height:var(--hit);
  font-weight:600;gap:var(--s3)}
a:hover{text-decoration:underline}
.brand{font-size:var(--heading);letter-spacing:.09em;font-weight:800;padding-inline:var(--s3);color:var(--ink);min-height:var(--hit)}
.brand-mark{display:grid;place-items:center;width:32px;height:32px;border-radius:10px;background:var(--soft);color:var(--accent);flex:none}
.brand-mark svg{display:block;width:25px;height:25px;fill:currentColor}
.brand-copy{display:grid;gap:2px;line-height:1.1;min-width:0}
.brand-copy strong{font-size:.96rem;letter-spacing:.11em}
.brand-copy small{font-size:.68rem;letter-spacing:.08em;text-transform:uppercase}
.org,footer,nav a,.spread,.top,.entry,.actions,.tools,.steps,.steps>div,.switch{display:flex;align-items:center;gap:var(--s3)}
.org,footer,.spread,.top,.entry{justify-content:space-between}
.org,nav a,.switch,.nav-more summary{border-radius:var(--radius-sm)}
.org,nav a{padding:var(--s2) var(--s3);color:var(--ink)}
.org{background:var(--wash);border:1px solid transparent;box-shadow:none;min-height:52px}
.org-icon{color:var(--accent);font-size:1.05rem;line-height:1}
.org-switch{margin-left:auto;color:var(--muted)}
nav{display:grid;gap:var(--s6)}
.nav-group{display:grid;gap:var(--s1)}
.nav-label{padding:0 var(--s3);font-size:.68rem;letter-spacing:.1em;text-transform:uppercase;color:var(--muted)}
.nav-secondary{border-top:1px solid var(--line);padding-top:var(--s5)}
nav a{font-weight:500;margin-bottom:var(--s1);transition:background var(--time),color var(--time),transform var(--time)}
nav svg{width:19px;height:19px;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;fill:none}
nav a:hover,.org:hover,button:hover{background:var(--wash);border-color:var(--border);text-decoration:none}
nav a:hover{background:var(--line);transform:translateX(2px)}
nav [aria-current],.selected,.selected:hover{background:var(--soft);color:var(--accent);font-weight:650;border-color:transparent}
.nav-more{display:grid;position:relative}
.nav-more summary{display:flex;align-items:center;gap:var(--s3);min-height:var(--hit);padding:var(--s2) var(--s3);cursor:pointer;color:var(--ink);font-weight:500;list-style:none}
.nav-more summary::-webkit-details-marker{display:none}
.nav-more summary:after{content:'⌄';margin-left:auto;color:var(--muted);font-size:.9em}
.nav-more[open] summary:after{content:'⌃'}
.nav-more summary:hover{background:var(--line)}
.nav-more-list{display:grid;gap:var(--s1);padding:var(--s1) 0 var(--s1) var(--s4)}
.nav-more-list a{font-size:var(--tiny)}
.finder-trigger{display:flex;align-items:center;justify-content:flex-start;width:100%;gap:var(--s3);min-height:var(--hit);padding:var(--s2) var(--s3);color:var(--muted);background:transparent;border:1px solid var(--line);font-size:var(--tiny);font-weight:600;text-align:left}
.finder-trigger svg{width:18px;height:18px;stroke:currentColor;stroke-width:1.8;fill:none;flex:none}
.finder-trigger span{flex:1}
.finder-trigger kbd{margin-left:auto}
.finder-trigger:hover{background:var(--wash);border-color:var(--border);color:var(--ink)}
footer{margin-top:auto;padding:var(--s4) 0 0;border-top:1px solid var(--line);display:grid;gap:var(--s2)}
footer span,#company{overflow-wrap:anywhere;min-width:0}
.account-card{display:flex;align-items:center;gap:var(--s3);padding:var(--s2) var(--s3);min-height:56px;background:var(--wash);border-radius:var(--radius-sm);color:var(--ink);font-weight:400}
.account-card[aria-current=page]{background:var(--soft);color:var(--accent)}
.account-card:hover{background:var(--soft);text-decoration:none}
.account-copy{display:grid;gap:2px;min-width:0;line-height:1.25}
.account-copy strong{font-size:.85rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.account-copy small{font-size:.7rem}
.account-chevron{margin-left:auto;color:var(--muted);font-size:1.25rem;line-height:1}
.short-lang{display:none}
.language-switch{padding-inline:var(--s3);font-size:var(--tiny);font-weight:600}
h1,h2,p{margin:0;overflow-wrap:anywhere}
h1,h2{line-height:1.25;letter-spacing:-.025em;font-weight:700}
h1{font-size:var(--title);margin-top:var(--s1)}
h2{font-size:var(--heading)}
small,.muted,.date,p,.header,.overview span{font-size:var(--tiny);color:var(--muted)}
.date{font-weight:500}
main>*+*{margin-top:var(--s6)}
button,input,select{font:inherit;color:inherit;border-radius:var(--radius-sm);background:var(--paper);
  border:1px solid var(--border);min-height:var(--hit);padding:var(--s2) var(--s3);max-width:100%;min-width:0}
button{cursor:pointer;font-weight:600;transition:background var(--time),color var(--time),opacity var(--time),transform var(--time),box-shadow var(--time)}
button:active{opacity:.7;transform:translateY(1px)}button:disabled{opacity:.5;cursor:wait}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--light);padding-inline:var(--s4)}
button.primary:hover{background:var(--press);box-shadow:var(--shadow-focus);transform:translateY(-1px)}
:focus-visible{outline:3px solid var(--focus);outline-offset:2px;box-shadow:var(--shadow-focus)}
select{padding-right:var(--s7);appearance:none;
  background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(135deg,var(--muted) 50%,transparent 50%);
  background-position:calc(100% - 18px) center,calc(100% - 13px) center;background-size:5px 5px;background-repeat:no-repeat}
.overview{display:grid;grid-template-columns:minmax(200px,2fr) repeat(3,1fr);padding:var(--s5) var(--s6);
  gap:var(--s6);border:1px solid var(--line);border-radius:var(--radius);background:var(--wash);align-items:center}
.metric{display:grid;border-left:1px solid var(--line);padding-left:var(--s6);gap:var(--s1)}
.overview b{font-size:var(--heading);font-weight:650}
.meter b{color:var(--accent)}
progress{display:block;appearance:none;border:0;background:var(--line);accent-color:var(--accent);width:100%;
  height:var(--s2);margin-top:var(--s3);border-radius:var(--s1);overflow:hidden}
progress::-webkit-progress-bar{background:var(--line)}
progress::-webkit-progress-value{background:var(--accent)}
.tools,.top,.actions{flex-wrap:wrap}
.top{align-items:flex-end;gap:var(--s4);padding-bottom:var(--s2)}
.top>div:first-child{display:grid;gap:var(--s1);min-width:0}
.top>.primary{margin-left:auto}
.tools input{flex:1 1 180px}.tools select{max-width:28%}
.switch{gap:0;margin-left:auto;background:var(--wash)}
.switch button{border-color:transparent;background:transparent;color:var(--muted)}
.switch button.selected{color:var(--accent);background:var(--soft)}
.list,.ticket,.empty,.panel{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow)}
.list>*+*,.list>.row+.row{border-top:1px solid var(--line)}
.row,.entry{padding:var(--s3) var(--s4)}
.row{display:grid;width:100%;align-items:center;gap:var(--s3);grid-template-columns:2fr 1fr 1fr 1fr;
  text-align:left;border:0;border-radius:0;background:transparent;font-weight:400;overflow-wrap:anywhere}
.row:hover,.ticket:hover{background:var(--wash)}.ticket:hover{border-color:var(--accent);box-shadow:var(--shadow-focus)}
.header{font-weight:600;padding-block:var(--s3)}
.row>span:last-child{text-align:right;font-size:var(--tiny)}
.name,.ticket{display:grid;gap:var(--s1);min-width:0;overflow-wrap:anywhere}
.name strong,.entry strong{font-weight:600}
.badge,.ticket span{font-size:var(--tiny);font-weight:500}
.badge{display:flex;align-items:center;gap:var(--s2)}
.badge:before{content:'';width:var(--s2);height:var(--s2);border-radius:50%;background:currentColor;flex:none}
.todo,.cancelled{color:var(--muted)}
.in_progress,.done{color:var(--accent)}
.in_progress:before{background:transparent;border:2px solid var(--accent);width:var(--s1);height:var(--s1)}
.red,#problem{color:var(--danger)}.amber,.blocked{color:var(--warning)}
.board{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,210px),1fr));gap:var(--s4)}
.lane{border-radius:var(--radius);background:var(--wash);border:1px solid var(--line);padding:var(--s3);min-width:0}
.ticket{width:100%;padding:var(--s3);text-align:left;margin-top:var(--s3);gap:var(--s2)}
.empty{display:grid;justify-items:center;text-align:center;padding:var(--s8) var(--s6);gap:var(--s6)}
.steps{gap:var(--s5);color:var(--muted);flex-wrap:wrap}
.steps span{display:grid;place-items:center;height:var(--s6);width:var(--s6);border-radius:50%;background:var(--wash)}
.next{color:var(--accent)}.next span{background:var(--soft)}
.panel{padding:var(--s6);display:grid;gap:var(--s3)}
.panel .tools{gap:var(--s5)}
[role=switch]{min-width:72px}
body:has(dialog[open]){overflow:hidden}
dialog{width:min(500px,94vw);color:var(--ink);background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);
  padding:var(--s6);max-height:92dvh;box-shadow:0 24px 64px #102c2233}
dialog::backdrop{background:var(--overlay)}
dialog[open] #edit,#fields,label{display:grid;gap:var(--s4);min-width:0}
label{gap:var(--s2);font-weight:500}
label input,label select{width:100%;font-weight:400;font-size:var(--input)}
.actions{justify-content:flex-end}
#notice{position:fixed;right:var(--gutter);bottom:var(--s6);padding:var(--s4);border-radius:var(--radius);
  background:var(--ink);color:var(--base);max-width:min(420px,90vw);overflow-wrap:anywhere}
[hidden],#problem:empty,.name small:empty{display:none}
.busy{padding-block:var(--s5);color:var(--muted)}

/* Shared workspace cards used by core and business views. */
.section-heading{display:flex;align-items:end;justify-content:space-between;gap:var(--s4);margin-bottom:var(--s3)}
.section-heading p{max-width:62ch}
.card-grid,.stat-grid,.project-grid,.business-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:var(--s4)}
.card,.stat-card,.project-card{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);padding:var(--s5);box-shadow:var(--shadow);min-width:0}
.card:hover,.project-card:hover{border-color:var(--accent);box-shadow:var(--shadow-focus)}
.stat-card{display:grid;gap:var(--s2);background:linear-gradient(135deg,var(--paper),var(--wash))}
.stat-value{font-size:1.65rem;line-height:1.1;font-weight:750;letter-spacing:-.04em}
.stat-label{font-size:var(--tiny);color:var(--muted)}
.project-wrap{display:grid;align-content:start;gap:var(--s2);min-width:0}
.project-wrap .b-tools{justify-content:flex-end;gap:var(--s4)}
.entry:has(.b-tools){flex-wrap:wrap}.entry .b-tools{gap:var(--s3)}
.project-card{display:grid;gap:var(--s3);text-align:left;width:100%;font-weight:inherit}
.project-card__top,.project-card__meta{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--s3)}
.project-card__meta{font-size:var(--tiny);color:var(--muted);align-items:center}
.project-card__progress{display:grid;gap:var(--s2)}
.project-card__progress progress{margin-top:0}
.quick-add{display:flex;align-items:center;gap:var(--s3);flex-wrap:wrap;padding:var(--s4);border:1px dashed var(--border);border-radius:var(--radius);background:var(--wash)}
.timeline{display:grid;border:1px solid var(--line);border-radius:var(--radius);overflow:auto;background:var(--paper);box-shadow:var(--shadow)}
.timeline-row{display:grid;grid-template-columns:minmax(190px,1.2fr) minmax(260px,3fr);min-width:560px;border-top:1px solid var(--line)}
.timeline-row:first-child{border-top:0}.timeline-label{padding:var(--s3) var(--s4);display:grid;gap:var(--s1);min-width:0}.timeline-track{position:relative;min-height:64px;background:repeating-linear-gradient(90deg,transparent 0,transparent calc(25% - 1px),var(--line) 25%)}
.timeline-bar{position:absolute;top:18px;height:28px;border-radius:999px;background:var(--accent);min-width:12px;box-shadow:0 3px 8px #08745133}.timeline-bar.blocked{background:var(--warning)}.timeline-bar.done{background:var(--accent);opacity:.6}
.timeline-head{display:grid;grid-template-columns:minmax(190px,1.2fr) minmax(260px,3fr);min-width:560px;background:var(--wash);color:var(--muted);font-size:var(--tiny);font-weight:600}.timeline-head>div{padding:var(--s3) var(--s4)}
.view-tabs{display:flex;gap:var(--s1);padding:var(--s1);background:var(--wash);border-radius:var(--radius-sm);width:max-content}.view-tabs button{border-color:transparent;background:transparent;color:var(--muted)}.view-tabs button.selected{background:var(--paper);color:var(--accent);box-shadow:var(--shadow)}
.avatar{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--soft);color:var(--accent);font-weight:700;font-size:var(--tiny);flex:none}
.inline-status{display:inline-flex;align-items:center;gap:var(--s2);padding:4px 9px;border-radius:999px;background:var(--wash);font-size:var(--tiny);font-weight:600}
@media(max-width:1024px){
  :root{--side:196px;--gutter:var(--s6)}
  aside{padding-inline:var(--s3)}
  .overview{gap:var(--s4);padding:var(--s4)}.metric{padding-left:var(--s4)}
  .tools select{max-width:36%}
}
@media(max-width:880px){
  aside{overflow:visible}
  body{display:block}
  aside{height:auto;position:static;flex-direction:row;align-items:center;gap:var(--s3);
    padding:var(--s3) var(--gutter);border-bottom:1px solid var(--line);border-right:none}
  .brand{padding:0;min-width:var(--hit);justify-content:center;gap:var(--s2);font-size:var(--body)}.brand-mark{width:32px;height:32px}.brand-copy{display:none}
  .org{min-width:0;flex:1;max-width:none}.org-icon,.org-switch{display:none}#company{overflow:visible;text-overflow:clip;white-space:normal;overflow-wrap:anywhere;line-height:1.25}
  .finder-trigger{width:44px;flex:none;padding-inline:0;justify-content:center}.finder-trigger span,.finder-trigger kbd{display:none}
  footer{padding:0;border:0;margin:0 0 0 auto;display:flex;gap:var(--s1)}.account-card{padding:0;min-width:44px;width:44px;justify-content:center;background:transparent}.account-copy,.account-chevron{display:none}
  nav{position:fixed;bottom:0;left:0;width:100%;background:var(--base);display:flex;padding:var(--s2) var(--s1);
    padding-bottom:max(var(--s2),env(safe-area-inset-bottom));border-top:1px solid var(--line);z-index:1}
  .nav-group{display:contents}.nav-label{display:none}.nav-secondary{padding:0;border:0}
  nav a{flex:1;min-width:0;flex-direction:column;padding:var(--s2) 0;font-size:.7rem;gap:var(--s1);margin:0;text-align:center}
  nav a:hover{transform:none}.nav-more{display:block;flex:1;min-width:0}.nav-more summary{min-height:var(--hit);padding:var(--s2) 0;display:flex;flex-direction:column;justify-content:center;gap:var(--s1);font-size:.7rem;text-align:center}.nav-more summary:after{display:none}.nav-more.here summary{color:var(--accent);background:var(--soft)}.nav-more-list{max-height:68dvh;overflow-y:auto;position:absolute;right:var(--s2);bottom:calc(100% + var(--s2));width:min(220px,72vw);padding:var(--s2);border:1px solid var(--line);border-radius:var(--radius);background:var(--paper);box-shadow:0 12px 36px #102c2233;z-index:3}.nav-more-list a{font-size:var(--body);flex-direction:row;justify-content:flex-start;padding:var(--s2) var(--s3);text-align:left}
  main{padding-block:var(--s6) 116px}#notice{bottom:96px}
}
@media(max-width:680px){
  :root{--gutter:var(--s4);--title:1.5rem}
  .overview{grid-template-columns:repeat(3,1fr)}.meter{grid-column:1/-1}
  .metric{border:0;padding:0}.top button{padding-inline:var(--s3)}
  .tools{gap:var(--s2)}.tools input{font-size:var(--input);flex-basis:100%}.tools select{max-width:52%}
  .switch{margin:0;max-width:100%;flex-wrap:wrap}.switch button{flex:auto;padding-inline:var(--s2)}.row{grid-template-columns:1fr auto;gap:var(--s2);padding:var(--s4)}
  .person{font-size:var(--tiny)}.header{display:none}.badge{justify-self:end}
  .empty{padding:var(--s7) var(--s4)}.steps{display:grid;justify-self:center;gap:var(--s3)}
  .entry{flex-wrap:wrap}.panel{padding:var(--s4)}.panel .tools{gap:var(--s3)}
  .board{grid-template-columns:1fr}
  .language-switch{width:var(--hit);padding:0;justify-content:center}.language-switch span:first-child{display:none}.short-lang{display:inline}
  .card,.stat-card,.project-card{padding:var(--s4)}.stat-value{font-size:1.4rem}.timeline-row,.timeline-head{grid-template-columns:minmax(150px,1fr) minmax(260px,2fr)}
}
@media(prefers-color-scheme:dark){
  :root{--base:#0e1714;--paper:#17231e;--wash:#13211b;--line:#2c4438;--border:#537363;--ink:#eff9f4;--muted:#b0c4ba;
    --accent:#75deb6;--soft:#244b3e;--light:#0b271c;--press:#8af1c9;--danger:#ffaca1;--warning:#ffcd84;--focus:#ffcd84;--info:#9dbcf0;--shadow:0 10px 28px #0000002b;--shadow-focus:0 0 0 4px #75deb633}
}
@media(prefers-reduced-motion:reduce){html{scroll-behavior:auto}button,nav a{transition:none}}
` +
  searchStyles +
  dayStyles
