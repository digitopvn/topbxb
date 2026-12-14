export const styles = String.raw`
:root{
  --base:#fff;--wash:#f4f7f5;--line:#dfe7e2;--border:#b6c6bd;--ink:#192e27;--muted:#51665c;
  --accent:#086749;--soft:#dcefe6;--press:#03513a;--light:#fff;--danger:#a2362a;--warning:#8b4f00;
  --focus:#a86c00;--overlay:#102c2266;--radius:8px;--hit:44px;--side:232px;--gutter:clamp(20px,4vw,56px);
  --tiny:.79rem;--body:.91rem;--input:1rem;--heading:1.2rem;--title:1.85rem;
  --s1:4px;--s2:8px;--s3:12px;--s4:16px;--s5:20px;--s6:24px;--s7:32px;--s8:48px;--time:160ms;
}
*{box-sizing:border-box}
body{margin:0;background:var(--base);color:var(--ink);display:grid;grid-template-columns:var(--side) minmax(0,1fr);
  font:var(--body)/1.5 system-ui,sans-serif;font-variant-numeric:tabular-nums}
aside{position:sticky;top:0;display:flex;flex-direction:column;padding:var(--s6) var(--s4);height:100dvh;
  border-right:1px solid var(--line);background:var(--wash);gap:var(--s5)}
main{padding:var(--s8) var(--gutter);max-width:1280px;width:100%;margin:0 auto;min-width:0}
a{color:var(--accent);text-decoration:none;display:inline-flex;align-items:center;min-height:var(--hit);
  font-weight:600;gap:var(--s3)}
a:hover{text-decoration:underline}
.brand{font-size:var(--heading);letter-spacing:.09em;font-weight:800;padding-inline:var(--s3)}
.org,footer,nav a,.spread,.top,.entry,.actions,.tools,.steps,.steps>div,.switch{display:flex;align-items:center;gap:var(--s3)}
.org,footer,.spread,.top,.entry{justify-content:space-between}
.org,nav a,.switch{border-radius:var(--radius)}
.org,nav a{padding:var(--s2) var(--s3);color:var(--ink)}
.org{background:var(--base);border:1px solid var(--line)}
nav a{font-weight:500;margin-bottom:var(--s1)}
nav svg{width:19px;height:19px;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;fill:none}
nav a:hover,.org:hover,button:hover{background:var(--wash);border-color:var(--border);text-decoration:none}
nav a:hover{background:var(--line)}
nav [aria-current],.selected,.selected:hover{background:var(--soft);color:var(--accent);font-weight:650;border-color:transparent}
footer{margin-top:auto;padding:var(--s3);border-top:1px solid var(--line)}
footer span,#company{overflow-wrap:anywhere;min-width:0}
footer a{font-size:var(--tiny);flex:none}
h1,h2,p{margin:0;overflow-wrap:anywhere}
h1,h2{line-height:1.25;letter-spacing:-.025em;font-weight:650}
h1{font-size:var(--title);margin-top:var(--s1)}
h2{font-size:var(--heading)}
small,.muted,.date,p,.header,.overview span{font-size:var(--tiny);color:var(--muted)}
.date{font-weight:500}
main>*+*{margin-top:var(--s6)}
button,input,select{font:inherit;color:inherit;border-radius:var(--radius);background:var(--base);
  border:1px solid var(--border);min-height:var(--hit);padding:var(--s2) var(--s3);max-width:100%;min-width:0}
button{cursor:pointer;font-weight:600;transition:background var(--time),color var(--time),opacity var(--time)}
button:active{opacity:.7}button:disabled{opacity:.5;cursor:wait}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--light);padding-inline:var(--s4)}
button.primary:hover{background:var(--press)}
:focus-visible{outline:3px solid var(--focus);outline-offset:2px}
select{padding-right:var(--s7);appearance:none;
  background-image:linear-gradient(45deg,transparent 50%,var(--muted) 50%),linear-gradient(135deg,var(--muted) 50%,transparent 50%);
  background-position:calc(100% - 18px) center,calc(100% - 13px) center;background-size:5px 5px;background-repeat:no-repeat}
.overview{display:grid;grid-template-columns:minmax(200px,2fr) repeat(3,1fr);padding:var(--s5) var(--s6);
  gap:var(--s6);border-radius:var(--radius);background:var(--wash);align-items:center}
.metric{display:grid;border-left:1px solid var(--line);padding-left:var(--s6);gap:var(--s1)}
.overview b{font-size:var(--heading);font-weight:650}
.meter b{color:var(--accent)}
progress{display:block;appearance:none;border:0;background:var(--line);accent-color:var(--accent);width:100%;
  height:var(--s2);margin-top:var(--s3);border-radius:var(--s1);overflow:hidden}
progress::-webkit-progress-bar{background:var(--line)}
progress::-webkit-progress-value{background:var(--accent)}
.tools,.top,.actions{flex-wrap:wrap}
.tools input{flex:1 1 180px}.tools select{max-width:28%}
.switch{gap:0;margin-left:auto;background:var(--wash)}
.switch button{border-color:transparent;background:transparent;color:var(--muted)}
.switch button.selected{color:var(--accent);background:var(--soft)}
.list,.ticket,.empty,.panel{background:var(--base);border:1px solid var(--line);border-radius:var(--radius)}
.list>*+*,.list>.row+.row{border-top:1px solid var(--line)}
.row,.entry{padding:var(--s3) var(--s4)}
.row{display:grid;width:100%;align-items:center;gap:var(--s3);grid-template-columns:2fr 1fr 1fr 1fr;
  text-align:left;border:0;border-radius:0;background:transparent;font-weight:400;overflow-wrap:anywhere}
.row:hover,.ticket:hover{background:var(--wash)}.ticket:hover{border-color:var(--accent)}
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
.board{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));gap:var(--s3)}
.lane{border-radius:var(--radius);background:var(--wash);padding:var(--s3);min-width:0}
.ticket{width:100%;padding:var(--s3);text-align:left;margin-top:var(--s3);gap:var(--s2)}
.empty{display:grid;justify-items:center;text-align:center;padding:var(--s8) var(--s6);gap:var(--s6)}
.steps{gap:var(--s5);color:var(--muted);flex-wrap:wrap}
.steps span{display:grid;place-items:center;height:var(--s6);width:var(--s6);border-radius:50%;background:var(--wash)}
.next{color:var(--accent)}.next span{background:var(--soft)}
.panel{padding:var(--s6);display:grid;gap:var(--s3)}
.panel .tools{gap:var(--s5)}
[role=switch]{min-width:72px}
body:has(dialog[open]){overflow:hidden}
dialog{width:min(460px,94vw);color:var(--ink);background:var(--base);border:0;border-radius:var(--radius);
  padding:var(--s6);max-height:92dvh}
dialog::backdrop{background:var(--overlay)}
dialog[open] #edit,#fields,label{display:grid;gap:var(--s4);min-width:0}
label{gap:var(--s2);font-weight:500}
label input,label select{width:100%;font-weight:400;font-size:var(--input)}
.actions{justify-content:flex-end}
#notice{position:fixed;right:var(--gutter);bottom:var(--s6);padding:var(--s4);border-radius:var(--radius);
  background:var(--ink);color:var(--base);max-width:min(420px,90vw);overflow-wrap:anywhere}
[hidden],#problem:empty,.name small:empty{display:none}
.busy{padding-block:var(--s5);color:var(--muted)}
@media(max-width:1024px){
  :root{--side:196px;--gutter:var(--s6)}
  aside{padding-inline:var(--s3)}
  .overview{gap:var(--s4);padding:var(--s4)}.metric{padding-left:var(--s4)}
  .tools select{max-width:36%}
}
@media(max-width:880px){
  body{display:block}
  aside{height:auto;position:static;flex-direction:row;align-items:center;gap:var(--s3);
    padding:var(--s3) var(--gutter);border-bottom:1px solid var(--line);border-right:none}
  .brand{padding:0;gap:var(--s2);font-size:var(--body)}.brand svg{width:22px}
  .org{min-width:0;max-width:45%}#company{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}footer{padding:0;border:0;margin:0 0 0 auto}#account{display:none}
  nav{position:fixed;bottom:0;left:0;width:100%;background:var(--base);display:flex;padding:var(--s2) var(--s1);
    padding-bottom:max(var(--s2),env(safe-area-inset-bottom));border-top:1px solid var(--line);z-index:1}
  nav a{flex:1;min-width:0;flex-direction:column;padding:var(--s2) 0;font-size:.7rem;gap:var(--s1);margin:0;text-align:center}
  main{padding-block:var(--s6) 116px}#notice{bottom:96px}
}
@media(max-width:680px){
  :root{--gutter:var(--s4);--title:1.5rem}
  .overview{grid-template-columns:repeat(3,1fr)}.meter{grid-column:1/-1}
  .metric{border:0;padding:0}.top button{padding-inline:var(--s3)}
  .tools{gap:var(--s2)}.tools input{font-size:var(--input);flex-basis:100%}.tools select{max-width:52%}
  .switch{margin:0}.row{grid-template-columns:1fr auto;gap:var(--s2);padding:var(--s4)}
  .person{font-size:var(--tiny)}.header{display:none}.badge{justify-self:end}
  .empty{padding:var(--s7) var(--s4)}.steps{display:grid;justify-self:center;gap:var(--s3)}
  .entry{flex-wrap:wrap}.panel{padding:var(--s4)}.panel .tools{gap:var(--s3)}
  .board{grid-template-columns:1fr}
}
@media(prefers-color-scheme:dark){
  :root{--base:#111d18;--wash:#172720;--line:#2d433a;--border:#516e61;--ink:#eff9f4;--muted:#b0c4ba;
    --accent:#75deb6;--soft:#244b3e;--light:#0b271c;--press:#8af1c9;--danger:#ffaca1;--warning:#ffcd84;--focus:#ffcd84}
}
@media(prefers-reduced-motion:reduce){button{transition:none}}
`
