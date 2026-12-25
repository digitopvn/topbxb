export const deweeStyles = String.raw`
dialog#dewee{width:min(500px,100vw);max-width:none;height:100dvh;max-height:100dvh;margin:0 0 0 auto;padding:0;border:0;border-left:1px solid var(--line);border-radius:0;overflow:hidden}
dialog#dewee[open]{display:grid;grid-template-rows:auto minmax(0,1fr) auto;animation:slide-in var(--time) cubic-bezier(.23,1,.32,1)}
.dw-head{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:18px 24px 14px;border-bottom:1px solid var(--line)}
.dw-head>div{flex:1;min-width:0}.dw-swap{flex:none}
.dw-chat{display:none;min-height:0;grid-row:2/4}.dw-chat>p{margin:16px 24px}
.dw-chat dewee-chat{display:block;width:100%;height:100%;--dw-radius:0px}
dialog#dewee.chatting .dw-chat{display:block}
dialog#dewee.chatting :is(.dw-log,.dw-foot,.dw-head p){display:none}
.dw-head h2{font-size:1.25rem}.dw-head p{margin:2px 0 0;color:var(--muted);font-size:var(--tiny)}
.dw-close{width:var(--hit);height:var(--hit);padding:0;display:grid;place-items:center;flex:none;background:var(--wash)}
.dw-log{display:flex;flex-direction:column;gap:14px;overflow-y:auto;overscroll-behavior:contain;padding:16px 24px 24px;min-width:0}
.dw-log:focus-visible{outline-offset:-3px}
.dw-log>*{flex:none}
.dw-context{display:flex;flex-wrap:wrap;gap:8px}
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
@media(max-width:700px){
 dialog#dewee,dialog#dewee[open]{width:100vw;height:var(--dw-height,100dvh);max-height:none;margin:0;border:0;border-radius:0}
 .dw-head{flex-direction:row-reverse;justify-content:flex-end;padding:calc(12px + env(safe-area-inset-top)) 16px 12px}
 .dw-log{padding:14px 16px 20px}.dw-foot{padding-inline:16px;gap:8px}
 .dw-tips{flex-wrap:nowrap;overflow-x:auto;scrollbar-width:none}.dw-tips .dw-tip{flex:none;white-space:nowrap}
}
`
