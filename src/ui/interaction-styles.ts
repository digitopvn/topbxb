export const interactionStyles = String.raw`
button,a,input,textarea,select{touch-action:manipulation}
:where(input,select,textarea):focus{border-color:var(--accent)}
:where(input,textarea)::placeholder{color:var(--muted);opacity:1}
:where(button,a):focus-visible{position:relative;z-index:1}
button:not(:disabled):active,.rail a:active{transform:translateY(1px);opacity:.84}
:where(button,a,.b-row){transition:background-color var(--time),box-shadow var(--time),color var(--time),transform var(--time)}
.top .primary{box-shadow:0 2px 3px #09372912}
.top .primary .ui-icon{stroke-width:2}
.rail nav [aria-current] svg,.appearance [aria-checked=true] svg,#notice-text svg{animation:confirm .22s ease-out}
.rail nav a,.dir-project-link,.day-work button{scroll-margin-block:6px}
#account-panel:not([hidden]),#more-trigger[aria-expanded=true]+div,dialog[open],#notice:not([hidden]){
  animation:appear var(--time) cubic-bezier(.23,1,.32,1)}
dialog::backdrop{backdrop-filter:blur(3px);animation:fade var(--time) ease-out}
dialog:not(#finder){padding:0;max-height:min(92dvh,940px);width:min(530px,calc(100vw - 32px));overscroll-behavior:contain;
  box-shadow:var(--elevation);scroll-padding-block:76px 108px}
dialog[open] #edit{gap:0}
#fields{padding:20px 24px;gap:18px;overflow-wrap:anywhere}
#fields:empty{padding:0}
#fields label{font-size:.875rem;gap:7px;font-weight:570}
#fields :is(input:not([type=checkbox]),select,textarea){min-width:0;max-width:100%;font-size:1rem;min-height:46px;font-weight:420}
#modal-title,#edit>.actions{position:sticky;z-index:3;isolation:isolate;padding:18px 24px;background:var(--paper)}
#modal-title{top:0;border-bottom:1px solid var(--line)}
#edit>.actions{bottom:0;padding-block:14px;border-top:1px solid var(--line);gap:10px}
#edit>.actions button{min-width:92px;overflow-wrap:anywhere}
#problem:not(:empty){display:block;padding:12px 16px;background:color-mix(in srgb,var(--danger) 8%,var(--paper));margin:0 22px 18px;border-radius:10px;font-size:var(--body)}
#notice{position:fixed;z-index:6;right:var(--gutter);bottom:20px;padding:5px 5px 5px 15px;display:flex;
  align-items:center;gap:10px;background:var(--ink);color:var(--paper);box-shadow:var(--elevation);border-radius:14px;max-width:min(450px,calc(100vw - 24px))}
#notice-text{display:flex;align-items:center;gap:10px;overflow-wrap:anywhere;font-size:.875rem;font-weight:550}
#notice button{background:transparent;border:0;flex:none;padding:0;width:var(--hit);display:grid;place-items:center}
#notice button:hover{background:color-mix(in srgb,currentColor 12%,transparent)}
#notice[data-tone=success] svg:first-child:not(button svg){color:var(--accent);background:var(--soft);border-radius:50%;padding:3px;stroke-width:2.5}
#notice[data-tone=error]{background:var(--danger);color:var(--paper)}
#notice button:focus-visible{outline-color:currentColor;outline-offset:-2px}
.skeleton{display:grid;gap:18px;grid-template-columns:minmax(0,1fr) minmax(0,1fr);animation:wait 1.35s ease-in-out infinite alternate}
.skeleton div{background:var(--line);border-radius:var(--radius);height:70px;grid-column:1/-1}
.skeleton div:nth-of-type(1){max-width:184px;height:44px}
.skeleton div:nth-of-type(2){height:110px}
.skeleton div:nth-of-type(3),.skeleton div:nth-of-type(4){grid-column:auto;height:45px}
.skeleton div:nth-of-type(6){height:200px}
main[aria-busy=true]::before{content:'';position:fixed;top:0;left:0;height:3px;width:100%;background:var(--accent);z-index:7;
  transform:scaleX(.2);transform-origin:left;animation:loading 3s cubic-bezier(.2,.7,.05,1) both}
button[aria-busy=true],.busy{cursor:progress}
button[aria-busy=true]::before,.busy::before{content:'';display:inline-block;margin-inline-end:7px;width:13px;height:13px;vertical-align:-2px;
  border:2px solid currentColor;border-right-color:transparent;border-radius:100%;animation:spin .8s linear infinite}
@keyframes loading{from{transform:scaleX(.08)}to{transform:scaleX(.95)}}
@keyframes wait{from{opacity:.45}to{opacity:.92}}
@keyframes fade{from{opacity:0}}
@keyframes appear{from{opacity:0;transform:translateY(5px)}}
@keyframes confirm{from{opacity:.5;transform:scale(.8)}60%{transform:scale(1.08)}}
@keyframes spin{to{transform:rotate(1turn)}}
@media(max-width:880px){
 #notice{right:12px;bottom:calc(var(--foot) + 10px)}
 main :is(input:not([type=checkbox]),textarea,select){font-size:1rem}
}
@media(max-width:560px){
 dialog:not(#finder){margin:auto auto 0;max-width:100vw;width:100%;max-height:95dvh;border:0;border-radius:20px 20px 0 0}
 #fields,#modal-title{padding:16px 18px}
 #edit>.actions{padding:12px 18px calc(12px + env(safe-area-inset-bottom))}
 #edit>.actions button{flex:1;min-width:0}
 #notice{width:calc(100vw - 24px);justify-content:space-between}
}
@media(prefers-reduced-motion:reduce){
 *,*::before,*::after,dialog::backdrop{animation:none!important;transition:none!important;scroll-behavior:auto!important}
 button:not(:disabled):active,.rail a:active{transform:none}
}
@media(forced-colors:active){
 :is([aria-pressed=true],[aria-current=page],[aria-selected=true],[aria-checked=true]){outline:2px solid Highlight;outline-offset:-4px}
}
`
