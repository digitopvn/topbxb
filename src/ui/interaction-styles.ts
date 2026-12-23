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
dialog:not(#finder){padding:0;max-height:min(92dvh,940px);width:min(600px,calc(100vw - 32px));overscroll-behavior:contain;
  box-shadow:var(--elevation);scroll-padding-block:76px 108px}
dialog[open] #edit{gap:0}
#fields{padding:20px 24px;gap:18px;overflow-wrap:anywhere}
#fields:empty{padding:0}
#fields label{font-size:.875rem;gap:7px;font-weight:570}
#fields :is(input:not([type=checkbox]),select,textarea){min-width:0;max-width:100%;font-size:1rem;min-height:46px;font-weight:420}
.modal-head,#edit>.actions{position:sticky;z-index:5;isolation:isolate;padding:20px 24px 16px;background:var(--paper)}
.modal-head{top:0;display:flex;align-items:flex-start;gap:12px;border-bottom:1px solid var(--line)}
.modal-head>div{display:grid;gap:4px;min-width:0;flex:1}
#modal-title{font-size:1.25rem;font-weight:750}
#modal-hint:empty,#modal-extra:empty{display:none}
#modal-close{flex:none;display:grid;place-items:center;width:var(--hit);padding:0;background:var(--wash);color:var(--muted)}
#modal-close .ui-icon{width:17px;height:17px}
#edit>.actions{bottom:0;padding-block:14px;border-top:1px solid var(--line);gap:10px;background:var(--wash)}
#edit>.actions>button{min-width:92px;overflow-wrap:anywhere}
#modal-extra{display:flex;flex-wrap:wrap;gap:8px;margin-right:auto}
dialog.side[open]:not(#finder){margin:0 0 0 auto;width:min(622px,100vw);height:100dvh;max-height:100dvh;border:0;border-left:1px solid var(--line);border-radius:0}
dialog.side[open] #edit{min-height:100%;grid-template-rows:auto 1fr auto auto}
dialog.side #fields{align-content:start}
dialog.side[open]{animation:slide-in var(--time) cubic-bezier(.23,1,.32,1)}
.form-pair{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:18px 14px;align-items:start}
#modal-title:focus{outline:0}
.field-problem{color:var(--danger);font-size:.8125rem;font-weight:550}
#fields [aria-invalid=true]{border-color:var(--danger)}
#problem:not(:empty){display:block;padding:12px 16px;background:var(--dangersoft);margin:0 22px 18px;border-radius:10px;font-size:var(--body)}
#notice{position:fixed;z-index:6;right:var(--gutter);bottom:20px;padding:5px 5px 5px 15px;display:flex;
  align-items:center;gap:10px;background:var(--hero);color:var(--heroink);box-shadow:var(--elevation);border:1px solid color-mix(in srgb,var(--heroink) 12%,transparent);border-radius:14px;max-width:min(520px,calc(100vw - 24px))}
#notice-text button{flex:none;padding:0 14px;border:1px solid color-mix(in srgb,currentColor 35%,transparent);border-radius:10px;background:transparent;color:var(--heroaccent);font-size:.8438rem}
#notice-text{display:flex;align-items:center;gap:10px;overflow-wrap:anywhere;font-size:.875rem;font-weight:550}
#notice>button{background:transparent;border:0;flex:none;padding:0;width:var(--hit);display:grid;place-items:center}
#notice button:hover{background:color-mix(in srgb,currentColor 12%,transparent)}
#notice[data-tone=success] svg:first-child:not(button svg){color:var(--heroaccent);border-radius:50%;padding:3px;stroke-width:2.5}
#notice[data-tone=error]{background:var(--danger);color:var(--paper)}
#notice[data-tone=error] #notice-text button{color:inherit}
#notice button:focus-visible{outline-color:currentColor;outline-offset:-2px}
/* The placeholder keeps the shape of Today: heading, sentence, next task, then list rows. */
.skeleton{display:grid;gap:18px;grid-template-columns:minmax(0,1fr);animation:wait 1.35s ease-in-out infinite alternate}
.skeleton div{height:52px;border-radius:12px;background:linear-gradient(var(--line) 0 0) 0 50%/24px 24px no-repeat,linear-gradient(var(--line) 0 0) 42px 50%/min(52%,420px) 14px no-repeat,linear-gradient(var(--line) 0 0) 100% 50%/72px 14px no-repeat}
.top~.skeleton{position:absolute;inset-inline:var(--gutter)}
.skeleton div:nth-of-type(-n+3){background:var(--line)}
.skeleton div:nth-of-type(1){width:min(62%,420px);height:42px}
.skeleton div:nth-of-type(2){width:min(88%,560px);height:14px;border-radius:999px}
.skeleton div:nth-of-type(3){height:200px;border-radius:var(--radius)}
main[aria-busy=true]::before{content:'';position:fixed;top:0;left:0;height:3px;width:100%;background:var(--accent);z-index:7;
  transform:scaleX(.2);transform-origin:left;animation:loading 3s cubic-bezier(.2,.7,.05,1) both}
button[aria-busy=true],.busy{cursor:progress}
button[aria-busy=true]::before,.busy::before{content:'';display:inline-block;margin-inline-end:7px;width:13px;height:13px;vertical-align:-2px;
  border:2px solid currentColor;border-right-color:transparent;border-radius:100%;animation:spin .8s linear infinite}
@keyframes loading{from{transform:scaleX(.08)}to{transform:scaleX(.95)}}
@keyframes wait{from{opacity:.45}to{opacity:.92}}
@keyframes fade{from{opacity:0}}
@keyframes slide-in{from{opacity:.4;transform:translateX(28px)}}
@keyframes appear{from{opacity:0;transform:translateY(5px)}}
@keyframes confirm{from{opacity:.5;transform:scale(.8)}60%{transform:scale(1.08)}}
@keyframes spin{to{transform:rotate(1turn)}}
@media(max-width:880px){
 #notice{right:12px;bottom:calc(var(--foot) + 10px)}
 body:has(#bar-actions .primary) #notice{bottom:calc(var(--foot) + 80px)}
 main :is(input:not([type=checkbox]),textarea,select){font-size:1rem}
}
@media(max-width:560px){
 dialog:not(#finder),dialog.side[open]:not(#finder){margin:auto auto 0;max-width:100vw;width:100%;height:fit-content;max-height:95dvh;border:0;border-radius:20px 20px 0 0}
 .form-pair{grid-template-columns:minmax(0,1fr)}
 #fields,.modal-head{padding:16px 18px}
 #edit>.actions{padding:12px 18px calc(12px + env(safe-area-inset-bottom))}
 #edit>.actions{flex-wrap:wrap}#edit>.actions>button{flex:1;min-width:0}#modal-extra:not(:empty){flex:1 0 100%}
 #notice{width:calc(100vw - 24px);justify-content:space-between}
}
@media(prefers-reduced-motion:reduce){
 *,*::before,*::after,dialog::backdrop{animation:none!important;transition:none!important;scroll-behavior:auto!important}
 button:not(:disabled):active,.rail a:active{transform:none}
}
@media(forced-colors:active){
 :is([aria-pressed=true],[aria-current=page],[aria-current=true],[aria-selected=true],[aria-checked=true]){outline:2px solid Highlight;outline-offset:-4px}
}
`
