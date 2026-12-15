export const shellStyles = String.raw`
.ui-icon{display:block;width:20px;height:20px;flex:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;fill:none}
.with-icon,.date{display:inline-flex;align-items:center;gap:8px}
.with-icon{justify-content:center}
.date{font-weight:500;line-height:1.4}
.date .ui-icon{width:16px;height:16px}
.skip{position:fixed;top:-120px;left:12px;z-index:9;padding:8px 14px;background:var(--paper);border-radius:var(--radius-sm)}
.skip:focus{top:12px}
.rail{position:sticky;top:0;height:100dvh;display:flex;flex-direction:column;gap:12px;
  padding:18px 16px 12px;background:var(--paper);border-right:1px solid var(--line);z-index:3;min-width:0}
.rail :is(button,a){text-decoration:none;font-size:.875rem;line-height:1.35}
.brand{padding-inline:10px;gap:11px;color:var(--ink)}
.brand svg{fill:var(--accent)}
.brand strong{font-size:1.06rem;letter-spacing:.075em;font-weight:820}
.org,.finder-trigger,#account-link,#account-panel :is(a,button),.rail nav a,#more-trigger{
  display:flex;align-items:center;gap:11px;padding:9px 12px;border-radius:10px;font-weight:500;color:var(--ink);
  transition:background-color var(--time),color var(--time),box-shadow var(--time)}
.rail :where(.org,.finder-trigger,#account-link){justify-content:flex-start;text-align:left;min-width:0;width:100%}
.org{background:var(--wash);font-weight:650}
.org svg:first-child{color:var(--accent)}
.org svg:last-child,#account-link svg{margin-left:auto;color:var(--muted);width:17px}
#company{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.finder-trigger{color:var(--muted);border:1px solid var(--line);box-shadow:0 1px 2px #203a3108;padding-block:8px}
.finder-trigger kbd{margin-left:auto;font-size:.7rem;font-weight:500;background:var(--base)}
.rail nav{overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent;overscroll-behavior:contain;
  margin:0 -6px;padding:4px 6px 6px}
.rail nav a .ui-icon{color:var(--muted)}
.nav-group{display:grid;gap:2px;grid-template-columns:minmax(0,1fr)}
.nav-label{font-size:.6875rem;letter-spacing:.09em;text-transform:uppercase;padding:6px 12px 5px;font-weight:700}
.nav-primary:has(a:not([hidden])){margin-bottom:14px}
.nav-primary:not(:has(a:not([hidden]))){display:none}
.rail #more-trigger{display:none}
@media(hover:hover){
  .rail :is(nav a,.org,#account-link,#account-panel a,#account-panel form button):hover{background:var(--wash)}
  .rail .org:hover{background:var(--soft)}
  .rail .finder-trigger:hover{box-shadow:0 0 0 1px var(--border);color:var(--ink)}
}
.rail nav a[aria-current],.rail nav a[aria-current] .ui-icon,.rail #more-trigger:is(.here,[aria-expanded=true]),
.rail #account-link[aria-expanded=true]{color:var(--accent);background:var(--soft);font-weight:680}
.rail footer{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;margin-top:auto;border-top:1px solid var(--line);padding-top:12px}
#account-link{border:0;padding:8px;gap:10px;background:transparent}
#account-avatar{height:34px;width:34px;letter-spacing:-.02em;background:var(--soft);color:var(--accent)}
.account-copy,.profile{display:grid;gap:2px;min-width:0}
.account-copy :is(strong,small){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.account-copy small{font-size:.75rem;font-weight:450}
#account-panel,#more-trigger[aria-expanded=true]+div{
  padding:8px;max-height:calc(100dvh - 102px);border-radius:16px;background:var(--paper);box-shadow:var(--elevation);
  border:1px solid var(--line);overflow:auto;overscroll-behavior:contain}
#account-panel{position:fixed;bottom:14px;left:calc(var(--side) - 8px);width:min(320px,calc(100vw - 24px));z-index:5}
#account-panel :is(a,button){width:100%;background:transparent;border:0}
#account-panel a svg,#account-panel form svg{color:var(--muted);width:18px}
#account-panel form,.profile{padding-top:6px;border-top:1px solid var(--line);margin-top:4px}
.profile{padding:8px 12px 12px;border-top:0;border-bottom:1px solid var(--line);margin:0 0 4px;overflow-wrap:anywhere}
.appearance{display:flex;gap:2px;border-radius:12px;padding:3px;background:var(--wash);max-width:100%}
.appearance [data-mode],#account-panel .appearance button{display:flex;flex:1;min-width:0;padding:6px;gap:6px;
  border:0;border-radius:9px;justify-content:center;align-items:center;font-size:var(--tiny);font-weight:560;
  background:transparent;color:var(--muted)}
.appearance .ui-icon{width:18px;height:18px}
.appearance [data-mode]:hover,#account-panel .appearance button:hover{color:var(--ink)}
.appearance [aria-checked=true],#account-panel .appearance [aria-checked=true]{
  color:var(--accent);background:var(--paper);box-shadow:0 1px 4px #142c2226}
#desktop-appearance span,#compact-appearance{display:none}
@media(min-width:881px) and (max-height:865px){
 .rail{gap:8px;padding-block:10px}
 .rail footer{padding-top:8px;gap:4px}
 .nav-primary:has(a:not([hidden])){margin-bottom:6px}
 .nav-label{padding-block:4px}
}
@media(min-width:881px) and (max-height:740px){
 #desktop-appearance,.nav-label{display:none}
 #compact-appearance{display:block}
 .rail .nav-more-list{border-top:1px solid var(--line);padding-top:6px}
}
@media(min-width:881px) and (max-height:455px){
 .rail{display:block;overflow:auto}.rail :is(.org,.finder-trigger){margin-bottom:8px}
}
@media(max-width:1100px){
 :root{--side:212px;--gutter:24px}
 .rail{padding-inline:12px}
 .rail nav a{gap:9px;padding-inline:10px}
}
@media(max-width:880px){
 body{display:block}
 :root{--foot:calc(76px + env(safe-area-inset-bottom))}
 html{scroll-padding-bottom:var(--foot)}
 .rail{height:auto;position:relative;flex-direction:row;align-items:center;gap:6px;
   padding:8px var(--gutter);border-bottom:1px solid var(--line);border-right:0}
 .brand{padding:0;min-width:var(--hit);justify-content:center}
 .brand strong,.finder-trigger span,.finder-trigger kbd,#desktop-appearance,.account-copy,#account-link svg,
 .org svg:first-child,.nav-primary .nav-label{display:none}
 .rail .org{min-width:0;width:auto;flex:0 1 auto;gap:5px;background:transparent;padding:5px;margin-right:auto}
 .rail .finder-trigger,#account-link{width:var(--hit);min-width:var(--hit);padding:0;justify-content:center;flex:none;color:var(--ink);box-shadow:none;border-color:transparent}
 .rail footer{padding:0;border:0;margin:0;display:block;flex:none}
 #account-panel{position:absolute;top:calc(100% + 4px);bottom:auto;left:auto;right:12px;max-height:calc(100dvh - var(--foot) - 92px)}
 #compact-appearance{display:block;margin:10px 0}
 #account-panel .appearance button{flex-direction:column}
 .rail nav{position:fixed;inset:auto 0 0;display:flex;gap:2px;overflow:visible;
   padding:6px max(5px,env(safe-area-inset-left)) calc(6px + env(safe-area-inset-bottom));margin:0;
   border-top:1px solid var(--line);box-shadow:0 -3px 16px #0d332407;background:var(--paper)}
 .rail .nav-primary,.nav-more{display:contents}
 .rail nav .nav-primary a,.rail #more-trigger{display:flex;flex:1;min-width:0;flex-direction:column;justify-content:center;
   text-align:center;gap:4px;border:0;padding:6px 2px;font-size:.72rem;color:var(--muted);font-weight:560;min-height:54px}
 .rail nav .nav-primary a[aria-current]{color:var(--accent);font-weight:700}
 .rail nav .ui-icon{width:21px;height:21px}
 #more-trigger[aria-expanded=false]+div{display:none}
 #more-trigger[aria-expanded=true]+div{position:absolute;bottom:calc(100% + 8px);right:12px;width:min(400px,calc(100% - 24px));
   max-height:calc(100dvh - var(--foot) - 16px);grid-template-columns:repeat(2,minmax(0,1fr));gap:4px}
 .nav-more-list .nav-label{grid-column:1/-1}
 .rail .nav-more-list a{padding-inline:10px;overflow-wrap:anywhere}
 main{padding-block:22px calc(32px + var(--foot))}
}
@media(max-width:680px){
 :root{--gutter:16px;--title:1.65rem}
 .rail{padding-inline:12px;gap:3px}
 .top{gap:10px;align-items:center}
 .date{font-size:.75rem;gap:5px}
 .date svg.ui-icon{width:14px;height:14px}
 main>*+*{margin-top:16px}
 main{padding-top:16px}
 main .day-work{--gap:14px}
}
@media(max-width:360px){
 :root{--gutter:12px}
 .top .date svg{display:none}
 .top .primary{font-size:.85rem;padding-inline:10px;gap:5px}
 .top .date{font-size:.7rem}
 .top .with-icon svg{width:16px}
 .day-heading .day-label{gap:4px}
 .rail nav .nav-primary a,.rail #more-trigger{font-size:.66rem}
 .rail .nav-more-list a{font-size:.8rem;gap:6px;padding-inline:6px}
 .rail{gap:1px;padding-inline:8px}
}
`
