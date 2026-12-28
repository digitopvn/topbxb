export const deweeStyles = String.raw`
/* Keep the document's native scroll and give the assistant its own reading area. */
#dewee-trigger[aria-expanded=true]{background:var(--soft);border-color:var(--soft);color:var(--accent)}
body:has(#dewee:not([hidden])) main{isolation:isolate}
#dewee{position:fixed;z-index:2;display:grid;grid-template-columns:minmax(0,1fr);grid-template-rows:auto minmax(0,1fr) auto;
  background:var(--paper);color:var(--ink);overflow:hidden;container:dock / size;isolation:isolate}
.dw-resize{position:absolute;z-index:2;touch-action:none;user-select:none;display:grid;place-items:center;outline-offset:-2px}
.dw-resize::before{content:"";width:4px;height:46px;border-radius:4px;background:var(--muted)}
.dw-resize:is(:hover,:focus-visible,[data-dragging]){background:var(--soft);outline:2px solid var(--accent)}
.dw-resize:is(:hover,:focus-visible,[data-dragging])::before{background:var(--accent)}
@media(min-width:1280px){
  .dw-resize{inset:0 auto 0 0;width:12px;cursor:ew-resize}
  body:has(#dewee:not([hidden])){--dock-width:var(--dw-width,clamp(360px,28vw,456px));padding-right:var(--dock-width)}
  #dewee{inset:0 0 0 auto;width:var(--dock-width);border-left:1px solid var(--line)}
  body:has(#dewee:not([hidden])) #notice{right:calc(var(--dock-width) + var(--gutter))}
}
@media(min-width:1280px) and (max-width:1599px){
  body:has(#dewee:not([hidden])) :is(.bar .date:not(:has(.dir-crumb)),.finder-trigger kbd){display:none}
  body:has(#dewee:not([hidden])) .bar .finder-trigger{margin-left:0;margin-right:auto}
  body:has(#dewee:not([hidden])) .day-date-line{display:block}
}
/* The lower pane leaves the navigation, page action and notices in the workspace. */
@media(width < 1280px){
  .dw-resize{inset:0 0 auto;height:14px;cursor:ns-resize}
  .dw-resize::before{width:46px;height:4px}
  #dewee .dw-head{padding-top:14px}
  html:has(#dewee:not([hidden])){--dock-height:var(--dw-height,min(46dvh,440px));scroll-padding-bottom:calc(var(--dock-height) + var(--foot,0px) + var(--s4))}
  body:has(#dewee:not([hidden])) main{padding-bottom:calc(var(--dock-height) + 56px)}
  body:has(#dewee:not([hidden])) #notice{bottom:calc(var(--dock-height) + var(--s4))}
  #dewee{inset:auto 0 max(var(--foot,0px),var(--dw-keyboard,0px)) var(--side);
    height:min(var(--dock-height),max(132px,calc(var(--dw-visible,100dvh) - 96px)));border-top:1px solid var(--border)}
}
@media(max-width:880px){
  #dewee{left:0}
  html:has(#dewee:not([hidden])){--dock-height:var(--dw-height,min(48dvh,480px))}
  body:has(#dewee:not([hidden])) main{padding-bottom:calc(var(--dock-height) + var(--foot) + 96px)}
  body:has(#dewee:not([hidden])) #notice{bottom:calc(var(--dock-height) + var(--foot) + var(--s2))}
}
@media(max-width:680px){
  /* Floating above the chat would cover the progress and controls in the remaining half-screen. */
  body:has(#dewee:not([hidden])) .bar{gap:4px}
  body:has(#dewee:not([hidden])) #bar-actions .primary{position:static;width:var(--hit);height:var(--hit);border-radius:var(--radius-sm);box-shadow:none}
}
.dw-head{display:flex;align-items:center;gap:var(--s2);padding:var(--s3) var(--s4);background:var(--side-bg);border-bottom:1px solid var(--line)}
.dw-topic{flex:1;min-width:0}
.dw-heading,.dw-context{display:flex;align-items:center;gap:var(--s2)}
.dw-heading .ui-icon{color:var(--accent)}
.dw-context{margin-top:var(--s1);color:var(--muted);font-size:var(--tiny);font-weight:550}
.dw-context span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.dw-context .ui-icon{width:16px;height:16px}
.dw-swap,.dw-close{flex:none}
button.dw-swap{padding-inline:var(--s3);font-size:.875rem;background:var(--soft)}
.dw-close{width:var(--hit);height:var(--hit);padding:0;display:grid;place-items:center;color:var(--muted)}
@media(hover:hover){.dw-close:hover{color:var(--ink)}button.dw-swap:hover{background:var(--wash)}}
.dw-chat{display:none;min-height:0;grid-row:2/4}
.dw-chat>p{margin:var(--s3) var(--s4)}
#dewee.chatting .dw-chat{display:flex;flex-direction:column}
#dewee.chatting :is(.dw-log,.dw-foot),#dewee.chatting:has(dewee-chat) .dw-heading{display:none}
#dewee.chatting:has(dewee-chat) .dw-context{margin:0;color:var(--ink);font-size:var(--body);font-weight:650}
#dewee.chatting .dw-context .ui-icon{color:var(--accent);width:18px;height:18px}
/* Public widget tokens cross the shadow boundary and follow the workspace's current palette. */
.dw-chat dewee-chat{display:block;flex:1;min-height:0;width:100%;height:100%;color-scheme:inherit;
  --dw-bg:var(--paper);--dw-surface:var(--wash);--dw-fg:var(--ink);--dw-muted:var(--muted);--dw-border:var(--line);
  --dw-accent:var(--accent);--dw-accent-contrast:var(--light);--dw-font:var(--font);--dw-radius:0px;--dw-z:auto}
.dw-chat dewee-chat::part(panel){min-height:0;border:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin}
.dw-chat dewee-chat::part(header){flex:none;background:var(--paper);padding:var(--s3) var(--s4)}
.dw-chat dewee-chat::part(log){min-height:64px;padding:var(--s4);scroll-behavior:auto}
.dw-chat dewee-chat::part(composer){flex:none;background:var(--wash);padding:var(--s3) var(--s4) calc(var(--s3) + env(safe-area-inset-bottom))}
.dw-chat dewee-chat::part(cooldown){color:var(--warning);font-size:var(--tiny)}
.dw-log{display:flex;flex-direction:column;gap:14px;overflow-y:auto;overscroll-behavior:contain;padding:16px 24px 24px;min-width:0}
.dw-log:focus-visible{outline-offset:-3px}
.dw-log>*{flex:none}
.dw-ask{align-self:flex-end;max-width:86%;margin:0;padding:10px 14px;border-radius:14px 14px 4px 14px;background:var(--accent);color:var(--light);overflow-wrap:anywhere;font-size:.9375rem}
.dw-reply{display:grid;grid-template-columns:28px minmax(0,1fr);gap:10px;min-width:0}
.dw-mark{display:grid;place-items:center;width:28px;height:28px;border-radius:9px;background:var(--soft);color:var(--accent)}.dw-mark .ui-icon{width:16px;height:16px}
.dw-body{display:grid;gap:10px;min-width:0;justify-items:start}
.dw-body>p{margin:4px 0 0;color:var(--ink);overflow-wrap:anywhere;font-size:.9375rem}
.dw-body>:is(.dw-rows,.dw-options,.dw-card){width:100%}
.dw-body small{color:var(--muted)}
.dw-rows{border:1px solid var(--line);border-radius:var(--radius-sm);overflow:hidden}
.dw-row{display:grid;grid-template-columns:auto minmax(0,1fr) auto;align-items:center;gap:10px;width:100%;min-height:58px;padding:9px 12px;border:0;border-radius:0;background:transparent;color:var(--ink);text-align:left;text-decoration:none;font-weight:450}
.dw-row+.dw-row{border-top:1px solid var(--line)}
:is(button,a).dw-row:hover{background:var(--wash)}.dw-row:focus-visible{outline-offset:-3px}
.dw-row .ui-two{overflow-wrap:anywhere}
.dw-kind{display:grid;place-items:center;width:28px;height:28px;border-radius:8px;background:var(--wash);color:var(--muted)}.dw-kind .ui-icon{width:15px;height:15px}
.dw-right{max-width:130px;text-align:right;font-size:var(--tiny);font-weight:650}
.dw-go{display:inline-flex;align-items:center;gap:6px;min-height:var(--hit);font-size:.875rem;font-weight:650;color:var(--accent);text-decoration:none}.dw-go .ui-icon{width:15px;height:15px}
.dw-options{display:grid;gap:8px}
.dw-options button{justify-content:flex-start;text-align:left;min-height:52px;padding:8px 14px;font-weight:450}
.dw-options [aria-pressed=true]{border-color:var(--accent);opacity:1}
.dw-set{display:flex;flex-wrap:wrap;gap:8px}.dw-set>strong{width:100%;font-size:.8125rem}
.dw-tip{max-width:100%;padding:6px 14px;border-radius:99px;font-size:.8125rem;font-weight:600;text-align:left;white-space:normal;overflow-wrap:anywhere}
.dw-card{border:1.5px solid var(--accent);border-radius:var(--radius-sm);overflow:hidden;background:var(--paper)}
.dw-card-head{display:flex;align-items:center;gap:10px;padding:11px 14px;background:var(--soft);color:var(--accent);font-size:.8125rem;text-transform:uppercase;letter-spacing:.02em}.dw-card-head .ui-icon{width:16px;height:16px;flex:none}
.dw-card-body{display:grid;gap:12px;padding:14px}
.dw-card h3{margin:0;font-size:1rem;overflow-wrap:anywhere}
.dw-card dl{display:grid;grid-template-columns:minmax(72px,auto) minmax(0,1fr);gap:8px 14px;margin:0;font-size:.875rem}
.dw-card dt{color:var(--muted)}.dw-card dd{margin:0;overflow-wrap:anywhere}.dw-card del{color:var(--muted)}
.dw-card p{margin:0;font-size:.875rem}.dw-card p:empty{display:none}
.dw-actions{display:flex;flex-wrap:wrap;gap:8px}.dw-actions button{display:inline-flex;align-items:center;gap:8px}.dw-actions .ui-icon{width:16px;height:16px}
.dw-card.settled{border-color:var(--line)}.dw-card.settled .dw-card-head{background:var(--wash);color:var(--muted)}
.dw-card.saved .dw-card-head{background:var(--soft);color:var(--accent)}
.dw-foot{display:grid;gap:10px;padding:14px 24px calc(14px + env(safe-area-inset-bottom));border-top:1px solid var(--line);background:var(--wash)}
.dw-tips{display:flex;flex-wrap:wrap;gap:8px}
.dw-form{display:flex;align-items:center;gap:8px;padding:6px;border:1.5px solid var(--border);border-radius:14px;background:var(--paper)}
.dw-form:focus-within{border-color:var(--accent);outline:2px solid var(--accent);outline-offset:1px}
.dw-form input{flex:1;min-width:0;min-height:var(--hit);padding:0 8px;border:0;background:transparent;font-size:1rem}
.dw-form input:is(:focus,:focus-visible){outline:0;box-shadow:none}
:is(.dw-card,.dw-options):focus{outline:0;box-shadow:none}
.dw-send{width:var(--hit);height:var(--hit);padding:0;display:grid;place-items:center;flex:none}
.dw-foot small{color:var(--muted)}
@container dock (width < 480px){
  .dw-head{padding-inline:var(--s3)}
  .dw-log{padding:var(--s4)}
  .dw-foot{padding-inline:var(--s4);gap:var(--s2)}
  .dw-tips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:thin}
  .dw-tips .dw-tip{flex:none;white-space:nowrap}
  .dw-right{max-width:88px;overflow-wrap:anywhere}
}
@container dock (height < 560px){
  .dw-head{padding-block:var(--s1)}
  .dw-chat dewee-chat::part(header){padding-block:var(--s2)}
  .dw-chat dewee-chat::part(composer),.dw-foot{padding-block:var(--s2)}
  .dw-log,.dw-chat dewee-chat::part(log){padding-block:var(--s2)}
  .dw-tips{display:none}
}
@container dock (height < 320px){
  .dw-foot small,.dw-heading+.dw-context{display:none}
  #dewee.chatting:has(dewee-chat) .dw-context{display:flex}
}
`
