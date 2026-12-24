import { dayStyles } from './day-styles.js'
import { searchStyles } from './search-styles.js'
import { directoryStyles } from './directory-styles.js'
import { shellStyles } from './shell-styles.js'
import { interactionStyles } from './interaction-styles.js'
import { salesStyles } from './sales-styles.js'
import { kitStyles } from './kit.js'
import { calendarStyles } from './calendar-styles.js'
import { peopleStyles } from './people-styles.js'
import { fontStyles } from './fonts.js'
import { settingsStyles } from './settings-styles.js'
import { deweeStyles } from './dewee-styles.js'
import { helpStyles } from './help-styles.js'

const dark = `color-scheme:dark;--base:#0c1210;--side-bg:#0f1714;--paper:#141d1a;--wash:#1b2622;--line:#26342f;--border:#4a6158;
 --ink:#eef6f2;--muted:#9fb4ac;--accent:#79dfb6;--soft:#16382c;--light:#06231a;--press:#8af1c9;
 --danger:#ffada6;--dangersoft:#3a1d1a;--warning:#ffcb7e;--warnsoft:#33280f;--info:#a1c5ff;--infosoft:#18263d;--plum:#d6b4fe;--plumsoft:#2c1f40;
 --hero:#11362a;--focus:#ffcf85;--overlay:#020805b3;
 --shadow:0 1px 2px #0006,0 10px 30px #0005;--elevation:0 24px 64px #000a,0 2px 8px #0004;--shadow-focus:0 0 0 4px #75deb626`

// Tokens shared by the workspace and the sign-in pages.
export const tokens = `
:root{
  color-scheme:light;--base:#f3f6f4;--side-bg:#fbfcfb;--paper:#fff;--wash:#eef3f0;--line:#e1e8e4;--border:#b5c5be;--ink:#13221d;--muted:#56695f;
  --accent:#076b4d;--soft:#dff3ea;--press:#05523a;--light:#fff;--danger:#af3029;--dangersoft:#fbe5e2;--warning:#8c5806;--warnsoft:#fcf0d8;
  --info:#325ca0;--infosoft:#e4ecfa;--plum:#7e22ce;--plumsoft:#f3e8fd;--hero:#0b2a1f;--heroink:#effaf5;--heromuted:#a9cfc0;--heroaccent:#79dfb6;--heroon:#06231a;--herowarn:#ffcb7e;
  --focus:#946000;--overlay:#0a251f70;--radius:20px;--radius-md:16px;--radius-sm:12px;--hit:44px;--side:248px;--gutter:clamp(24px,2.3vw,40px);
  --font:'Be Vietnam Pro',system-ui,-apple-system,'Segoe UI',sans-serif;
  --tiny:.7813rem;--body:.9063rem;--input:1rem;--heading:1.0625rem;--title:2.25rem;
  --s1:4px;--s2:8px;--s3:12px;--s4:16px;--s5:20px;--s6:24px;--s7:32px;--s8:48px;--time:155ms;
  --shadow:0 1px 2px #14302508,0 8px 24px #1430250d;--elevation:0 24px 64px #0a1f1833,0 2px 8px #193d300a;--shadow-focus:0 0 0 4px #0874511f;
}
:root[data-theme=dark]{${dark}}
@media(prefers-color-scheme:dark){:root:not([data-theme=light]){${dark}}}
`

export const styles = `
${fontStyles}
${tokens}
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html{background:var(--base);-webkit-text-size-adjust:100%;scroll-padding-top:16px}
body{margin:0;color:var(--ink);display:grid;grid-template-columns:var(--side) minmax(0,1fr);
 font:var(--body)/1.5 var(--font);font-variant-numeric:tabular-nums;-webkit-font-smoothing:antialiased}
main{padding:20px var(--gutter) 56px;max-width:1520px;width:100%;margin:0 auto;min-width:0}
main:focus,h1[tabindex]:focus{outline:none;box-shadow:none}
a{color:var(--accent);text-decoration:none;display:inline-flex;align-items:center;min-height:var(--hit);
  font-weight:600;gap:var(--s3)}
a:hover{text-decoration:underline}
.spread,.top,.entry,.actions,.tools,.steps,.steps>div,.switch{display:flex;align-items:center;gap:var(--s3)}
.spread,.top,.entry{justify-content:space-between}
.selected,.selected:hover{background:var(--soft);color:var(--accent);font-weight:650}
@media(hover:hover){button:where(:not(:disabled)):hover{background:var(--wash)}}
h1,h2,p{margin:0;overflow-wrap:anywhere}
h1,h2{line-height:1.25;letter-spacing:-.02em;font-weight:700}
h1{font-size:var(--title);line-height:1.15;letter-spacing:-.035em;font-weight:800}
h2{font-size:var(--heading)}
small,.muted,.date,p,.header,.overview span{font-size:var(--tiny);color:var(--muted)}
.date{font-weight:500}
main>*+*{margin-top:var(--s6)}
button,input,select{font:inherit;color:inherit;border-radius:var(--radius-sm);background:var(--paper);
  border:1px solid var(--line);min-height:var(--hit);padding:var(--s2) var(--s3);max-width:100%;min-width:0}
button{cursor:pointer;font-weight:600;transition:background var(--time),color var(--time),opacity var(--time),transform var(--time),box-shadow var(--time)}
button:disabled{opacity:.55;cursor:not-allowed}
input,select,textarea{border-color:var(--border)}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--light);padding-inline:18px;font-weight:700}
button.quiet{border-color:transparent;background:transparent;color:var(--accent)}
button.soft{background:var(--wash)}
button.danger{border-color:var(--danger);background:transparent;color:var(--danger)}
@media(hover:hover){button.primary:not(:disabled):hover{background:var(--press);box-shadow:var(--shadow-focus)}}
:focus-visible{outline:3px solid var(--focus);outline-offset:2px;box-shadow:var(--shadow-focus)}
select{padding-right:var(--s7);appearance:none;
  background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(135deg,var(--muted) 50%,transparent 50%);
  background-position:calc(100% - 18px) center,calc(100% - 13px) center;background-size:5px 5px;background-repeat:no-repeat}
progress{display:block;appearance:none;border:0;background:var(--line);accent-color:var(--accent);width:100%;
  height:var(--s2);margin-top:var(--s3);border-radius:var(--s1);overflow:hidden}
progress::-webkit-progress-bar{background:var(--line)}
progress::-webkit-progress-value{background:var(--accent)}
.tools,.top,.actions{flex-wrap:wrap}
.top{align-items:flex-end;gap:var(--s4)}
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
.red,.blocked,#problem{color:var(--danger)}.amber{color:var(--warning)}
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
[hidden]{display:none!important}
#problem:empty,.name small:empty{display:none}
.busy{padding-block:var(--s5);color:var(--muted)}
/* Shared workspace cards used by core and business views. */
.section-heading{display:flex;align-items:end;justify-content:space-between;gap:var(--s4);margin-bottom:var(--s3)}
.section-heading p{max-width:62ch}
.card-grid,.stat-grid,.project-grid,.business-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,250px),1fr));gap:var(--s4)}
.card,.stat-card,.project-card{background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);padding:var(--s5);box-shadow:var(--shadow);min-width:0}
.stat-value{font-size:1.65rem;line-height:1.1;font-weight:750;letter-spacing:-.04em}
.stat-label{font-size:var(--tiny);color:var(--muted)}
.entry:has(.b-tools){flex-wrap:wrap}.entry .b-tools{gap:var(--s3)}
.timeline{display:grid;border:1px solid var(--line);border-radius:var(--radius);overflow:auto;background:var(--paper);box-shadow:var(--shadow)}
.timeline-row{display:grid;grid-template-columns:minmax(190px,1.2fr) minmax(260px,3fr);min-width:560px;border-top:1px solid var(--line)}
.timeline-row:first-child{border-top:0}.timeline-label{padding:var(--s3) var(--s4);display:grid;gap:var(--s1);min-width:0}.timeline-track{position:relative;min-height:64px;background:repeating-linear-gradient(90deg,transparent 0,transparent calc(25% - 1px),var(--line) 25%)}
.timeline-bar{position:absolute;top:18px;height:28px;border-radius:999px;background:var(--accent);min-width:12px;box-shadow:0 3px 8px #08745133}.timeline-bar.blocked{background:var(--warning)}.timeline-bar.done{background:var(--accent);opacity:.6}
.timeline-head{display:grid;grid-template-columns:minmax(190px,1.2fr) minmax(260px,3fr);min-width:560px;background:var(--wash);color:var(--muted);font-size:var(--tiny);font-weight:600}.timeline-head>div{padding:var(--s3) var(--s4)}
.view-tabs{display:flex;gap:var(--s1);padding:var(--s1);background:var(--wash);border-radius:var(--radius-sm);width:max-content}.view-tabs button{border-color:transparent;background:transparent;color:var(--muted)}.view-tabs button.selected{background:var(--paper);color:var(--accent);box-shadow:var(--shadow)}
.avatar{display:grid;place-items:center;width:32px;height:32px;border-radius:50%;background:var(--soft);color:var(--accent);font-weight:700;font-size:var(--tiny);flex:none}
.inline-status{display:inline-flex;align-items:center;gap:var(--s2);padding:4px 9px;border-radius:999px;background:var(--wash);font-size:var(--tiny);font-weight:600}

@media(max-width:1024px){.tools select{max-width:36%}}
@media(max-width:680px){
  .top button{padding-inline:var(--s3)}
  .tools{gap:var(--s2)}.tools input{font-size:var(--input);flex-basis:100%}.tools select{max-width:52%}
  .switch{margin:0;max-width:100%;flex-wrap:wrap}.switch button{flex:auto;padding-inline:var(--s2)}.row{grid-template-columns:1fr auto;gap:var(--s2);padding:var(--s4)}
  .person{font-size:var(--tiny)}.header{display:none}.badge{justify-self:end}
  .empty{padding:var(--s7) var(--s4)}.steps{display:grid;justify-self:center;gap:var(--s3)}
  .entry{flex-wrap:wrap}.panel{padding:var(--s4)}.panel .tools{gap:var(--s3)}
  .board{grid-template-columns:1fr}
  .card,.stat-card,.project-card{padding:var(--s4)}.stat-value{font-size:1.4rem}.timeline-row,.timeline-head{grid-template-columns:minmax(150px,1fr) minmax(260px,2fr)}
}
${kitStyles}
${shellStyles}
${searchStyles}
${dayStyles}
${directoryStyles}
${calendarStyles}
${peopleStyles}
${interactionStyles}
${salesStyles}
${settingsStyles}
${deweeStyles}
${helpStyles}`
