export const shellStyles = String.raw`
.ui-icon{display:block;width:20px;height:20px;flex:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;fill:none}
.with-icon,.date{display:inline-flex;align-items:center;gap:8px}
.with-icon{justify-content:center}
.date{font-weight:500;line-height:1.4}
.date .ui-icon{width:16px;height:16px}
.skip{position:fixed;top:-120px;left:12px;z-index:9;padding:8px 14px;background:var(--paper);border-radius:var(--radius-sm)}
.skip:focus{top:12px}
.stage{min-width:0;display:flex;flex-direction:column}
.bar{display:flex;align-items:center;gap:14px;width:100%;max-width:1520px;margin:0 auto;padding:22px var(--gutter) 0}
.bar .date{font-size:.875rem;font-weight:600;color:var(--muted);white-space:nowrap}
.bar .finder-trigger{margin-left:auto;flex:0 1 340px;min-width:120px}
.bar>:not(.finder-trigger){flex:none}
/* A record page shows its path here. A long name gives way like the search box. */
.bar .date:has(.dir-crumb){flex:0 1 auto;min-width:0}#bar-date{min-width:0}
.bar>button,.finder-trigger{display:flex;align-items:center;gap:10px;font-size:.875rem;white-space:nowrap}
.finder-trigger{padding-inline:14px;color:var(--muted);font-weight:450}
.finder-trigger .ui-icon{width:17px;height:17px}
.finder-trigger>span{overflow:hidden;text-overflow:ellipsis}
.finder-trigger kbd{margin-left:auto;flex:none;font-weight:600;background:var(--wash)}
#dewee-trigger .ui-icon{color:var(--accent);width:18px;height:18px}
#bar-actions{display:flex;gap:10px}#bar-actions:empty{display:none}
#bar-actions button{font-size:.875rem;white-space:nowrap}
.rail{position:sticky;top:0;height:100dvh;display:flex;flex-direction:column;gap:16px;
  padding:20px 16px;background:var(--side-bg);border-right:1px solid var(--line);z-index:3;min-width:0}
.rail :is(button,a){text-decoration:none;font-size:.875rem;line-height:1.35}
.brand{padding-inline:8px;gap:10px;color:var(--ink)}
.brand svg{fill:var(--accent);width:26px;height:26px}
.brand strong{font-size:1.0625rem;letter-spacing:.02em;font-weight:800}
.org,#account-link,#account-panel :is(a,button),.rail nav a,#more-trigger{
  display:flex;align-items:center;gap:12px;padding:8px 12px;border-radius:10px;font-weight:550;color:var(--ink);
  transition:background-color var(--time),color var(--time),box-shadow var(--time)}
.rail :where(.org,#account-link){justify-content:flex-start;text-align:left;min-width:0;width:100%}
.org{gap:10px;background:var(--paper);border:1px solid var(--line);border-radius:12px;min-height:54px}
.org-copy{display:grid;min-width:0;gap:1px}
.org-copy small{font-size:.75rem;font-weight:450}
.org>svg:last-child,#account-link>svg{margin-left:auto;color:var(--muted);width:17px}
#company{font-size:.8438rem;font-weight:700;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;overflow-wrap:anywhere}
.rail nav{overflow:auto;scrollbar-width:thin;scrollbar-color:var(--line) transparent;overscroll-behavior:contain;
  margin:0 -6px;padding:0 6px 6px}
.rail nav a{color:var(--muted);min-height:42px}
.rail nav a .ui-icon{width:18px;height:18px}
.rail nav a[data-count]:after{content:attr(data-count);margin-left:auto;padding:1px 8px;border-radius:999px;background:var(--accent);color:var(--light);font-size:.75rem;font-weight:700}
.nav-group{display:grid;gap:2px;grid-template-columns:minmax(0,1fr)}
.nav-label{font-size:.7188rem;letter-spacing:.08em;text-transform:uppercase;padding:14px 12px 4px;font-weight:700}
.nav-primary:not(:has(a:not([hidden]))){display:none}
.rail #more-trigger,.sheet-head,.sheet-foot{display:none}
.sheet-head{grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:8px}
.sheet-head:before{content:'';grid-column:1/-1;justify-self:center;width:40px;height:5px;border-radius:999px;background:var(--line)}
.sheet-head h2{font-size:1.25rem;font-weight:750}
.sheet-head button{display:grid;place-items:center;width:var(--hit);padding:0;background:var(--wash);color:var(--muted)}
.sheet-head .ui-icon{width:17px;height:17px}
.sheet-foot{gap:6px;margin-top:4px;padding-top:14px;border-top:1px solid var(--line)}
.sheet-foot>small{font-weight:700;letter-spacing:.08em;text-transform:uppercase;font-size:.7188rem}
.sheet-foot .appearance [data-mode]{min-height:var(--hit);font-size:.8438rem}
.rail .sheet-row{display:flex;align-items:center;gap:12px;width:100%;min-height:50px;padding:0;border:0;background:none;color:var(--ink);font-size:.9063rem;font-weight:600;text-align:left}
.sheet-row .ui-icon{width:18px;height:18px}.sheet-row small{margin-left:auto;font-weight:450;text-align:right;overflow-wrap:anywhere}
@media(hover:hover){
  .rail :is(nav a,.org,#account-link,#account-panel a,#account-panel form button):hover{background:var(--wash);color:var(--ink)}
  .finder-trigger:hover{border-color:var(--border);color:var(--ink)}
}
.rail nav a[aria-current],.rail #more-trigger:is(.here,[aria-expanded=true]){color:var(--accent);background:var(--soft);font-weight:650}
.rail #account-link[aria-expanded=true]{background:var(--wash)}
.rail footer{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;margin-top:auto}
#rail-reminder{display:flex;align-items:flex-start;gap:10px;padding:12px 14px;border-radius:12px;background:var(--soft);color:var(--accent)}
#rail-reminder .ui-icon{width:18px;height:18px}
#rail-reminder>span{display:grid;gap:2px;min-width:0}
#rail-reminder strong{font-size:.8125rem}#rail-reminder small{color:var(--ink);font-size:.75rem;font-weight:450}
#account-link{border:0;padding:6px 8px;gap:10px;background:transparent}
.account-copy,.profile{display:grid;gap:1px;min-width:0}
.account-copy strong{font-size:.8438rem}
.account-copy :is(strong,small){overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.account-copy small{font-size:.75rem;font-weight:450}
#account-panel,#more-trigger[aria-expanded=true]+div{
  padding:8px;max-height:calc(100dvh - 102px);border-radius:16px;background:var(--paper);box-shadow:var(--elevation);
  border:1px solid var(--line);overflow:auto;overscroll-behavior:contain}
#account-panel{position:fixed;bottom:14px;left:calc(var(--side) + 8px);width:min(320px,calc(100vw - 24px));z-index:5}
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
#compact-appearance{margin:6px 0}
@media(min-width:881px) and (max-height:820px){
 .rail{gap:10px;padding-block:14px}
 .nav-label{padding-top:8px}
 .rail nav a{min-height:38px;padding-block:6px}
}
@media(min-width:881px) and (max-height:640px){#rail-reminder{display:none}}
@media(min-width:881px) and (max-height:455px){
 .rail{display:block;overflow:auto}.rail .org{margin-bottom:8px}
}
@media(max-width:1300px){.bar .date{font-size:.8125rem}.date-zone{display:none}}
@media(max-width:960px){.bar .date:not(:has(.dir-crumb)){display:none}}
@media(max-width:1100px){
 :root{--side:220px;--gutter:24px}
 #dewee-trigger span,.finder-trigger kbd{display:none}
 .rail{padding-inline:12px}
 .rail nav a{gap:9px;padding-inline:10px}
}
@media(max-width:880px){
 :root{--foot:calc(68px + env(safe-area-inset-bottom))}
 html{scroll-padding-bottom:var(--foot)}
 /* One row on a phone: organization, quick find, Dewee, account. */
 body{grid-template-columns:minmax(0,1fr) auto auto;align-content:start;align-items:center;column-gap:8px;padding-top:env(safe-area-inset-top)}
 .rail,.stage{display:contents}
 .brand,.bar .date,.finder-trigger span,.finder-trigger kbd,.account-copy,#account-link>svg,#rail-reminder,.org-copy small{display:none}
 .rail .org{grid-row:1;grid-column:1;justify-self:start;width:auto;max-width:100%;min-height:var(--hit);margin:14px 0 0 var(--gutter);padding:5px 10px 5px 6px;gap:8px}
 #company{display:block;white-space:nowrap;text-overflow:ellipsis}
 .bar{grid-row:1;grid-column:2;width:auto;margin:14px 0 0;padding:0;gap:8px}
 .bar .finder-trigger,.bar #dewee-trigger{flex:none;min-width:0;width:var(--hit);padding:0;justify-content:center;margin:0;color:var(--ink)}
 .rail footer{position:relative;grid-row:1;grid-column:3;display:block;margin:14px var(--gutter) 0 0;z-index:4}
 #account-link{width:var(--hit);padding:0;justify-content:center}
 main{grid-row:2;grid-column:1/-1}
 #bar-actions:not(:has(.primary)){display:none}
 #account-panel{position:absolute;top:calc(100% + 6px);bottom:auto;left:auto;right:0;max-height:calc(100dvh - var(--foot) - 92px)}
 #compact-appearance{display:block;margin:10px 0}
 #account-panel .appearance button{flex-direction:column}
 .rail nav{position:fixed;inset:auto 0 0;z-index:3;display:flex;gap:2px;overflow:visible;
   padding:6px max(5px,env(safe-area-inset-left)) calc(6px + env(safe-area-inset-bottom));margin:0;
   border-top:1px solid var(--line);box-shadow:0 -3px 16px #0d332407;background:var(--paper)}
 .rail .nav-primary,.nav-more{display:contents}
 .rail nav .nav-primary a,.rail #more-trigger{display:flex;flex:1;min-width:0;flex-direction:column;justify-content:center;
   text-align:center;gap:4px;border:0;padding:4px 0;font-size:.7188rem;letter-spacing:-.01em;white-space:nowrap;color:var(--muted);font-weight:600;min-height:54px;background:transparent}
 .rail nav .nav-primary a[aria-current],.rail #more-trigger:is(.here,[aria-expanded=true]){color:var(--accent);font-weight:700;background:transparent}
 .rail nav .nav-primary a .ui-icon,.rail #more-trigger .ui-icon{box-sizing:content-box;padding:3px 14px;border-radius:999px}
 .rail nav .nav-primary a[aria-current] .ui-icon,.rail #more-trigger:is(.here,[aria-expanded=true]) .ui-icon{background:var(--soft)}
 .rail nav a[data-count]:after{content:'';position:absolute;top:6px;left:calc(50% + 10px);width:8px;height:8px;padding:0;margin:0}
 .rail nav .nav-primary a{position:relative}
 .rail nav .ui-icon{width:20px;height:20px}
 /* More is a bottom sheet over the page. The pseudo element is its backdrop. */
 #more-trigger[aria-expanded=false]+div{display:none}
 .rail nav:has(#more-trigger[aria-expanded=true]){z-index:7}
 body:has(#more-trigger[aria-expanded=true]){overflow:hidden}
 .nav-more:has(#more-trigger[aria-expanded=true]):before{content:'';position:fixed;inset:0;background:var(--overlay);animation:fade var(--time) ease-out}
 #more-trigger[aria-expanded=true]+div{position:fixed;inset:auto 0 0;z-index:1;display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-content:start;
   max-height:88dvh;padding:10px 18px calc(18px + env(safe-area-inset-bottom));border:0;border-radius:24px 24px 0 0}
 .nav-more-list>*{min-width:0}
 .nav-more-list>:is(.nav-label,.sheet-head,.sheet-foot){grid-column:1/-1}
 .rail .nav-more-list>.nav-label{display:none}
 .sheet-head,.sheet-foot{display:grid}
 .rail .nav-more-list>a{flex-direction:column;align-items:flex-start;gap:6px;min-height:92px;padding:14px;border-radius:14px;background:var(--wash);color:var(--ink);font-size:.9063rem;font-weight:700;overflow-wrap:anywhere}
 .rail .nav-more-list>a .ui-icon{color:var(--accent)}
 .rail .nav-more-list>a[data-about]:after{content:attr(data-about);color:var(--muted);font-size:.7813rem;font-weight:450;line-height:1.35}
 .rail .nav-more-list>a[aria-current]{background:var(--soft);box-shadow:inset 0 0 0 1.5px var(--accent)}
 main{padding-block:14px calc(96px + var(--foot))}
}
/* On a phone the one primary action floats above the navigation. A tablet keeps it in the bar. */
@media(max-width:680px){
 #bar-actions .primary{position:fixed;right:16px;bottom:calc(var(--foot) + 14px);z-index:2;width:56px;height:56px;padding:0;justify-content:center;font-size:0;gap:0;border-radius:18px;box-shadow:var(--elevation)}
 #bar-actions .primary .ui-icon{width:26px;height:26px;stroke-width:2.5}
 :root{--gutter:16px;--title:1.6875rem}
 .top{gap:10px;align-items:center}
 main>*+*{margin-top:16px}
}
@media(max-width:360px){
 :root{--gutter:12px}
 .top .primary{font-size:.85rem;padding-inline:10px;gap:5px}
 .top .with-icon svg{width:16px}
 .rail nav .nav-primary a,.rail #more-trigger{font-size:.66rem}
 .rail .nav-more-list>a{font-size:.8438rem;padding:12px}
}
`
