// Hosted pages must render without scripts, remote fonts or other external assets.
export const hostedStyles = String.raw`
:root {
  color-scheme:light dark;
  --canvas:#f5f7f9;--paper:#fff;--ink:#192a33;--muted:#52636e;--line:#dce3e7;--outline:#85939c;
  --accent:#086749;--press:#04543b;--on-accent:#fff;--soft:#edf8f3;--danger:#ac2920;--warn:#fff1ef;
  --s1:4px;--s2:8px;--s3:12px;--s4:16px;--s5:20px;--s6:24px;--s7:32px;--s8:40px;
  --radius:8px;--panel:16px;--hit:44px;--field:48px;--time:160ms;
  --small:.875rem;--body:.9375rem;--input:1rem;--brand:1.125rem;--code:1.375rem;--title:1.75rem;
}
@media(prefers-color-scheme:dark) {
  :root {
    --canvas:#10171c;--paper:#182228;--ink:#edf4f6;--muted:#b0c0c9;--line:#35444c;--outline:#788c96;
    --accent:#77e2b8;--press:#9ceecf;--on-accent:#0c3125;--soft:#1a3833;--danger:#ffaba1;--warn:#402629;
  }
}
*{box-sizing:border-box}
body{margin:0}
main {
  display:grid;place-items:center;grid-template-columns:minmax(0,1fr);
  min-height:100vh;min-height:100svh;padding:var(--s7) var(--s5);
  background:var(--canvas);color:var(--ink);overflow-wrap:anywhere;
  font:var(--body)/1.55 'Be Vietnam Pro','Noto Sans',system-ui,sans-serif;
}
main>section {
  width:min(100%,29rem);padding:var(--s8);border:1px solid var(--line);
  border-radius:var(--panel);background:var(--paper);
}
.brand {
  display:flex;align-items:center;gap:var(--s3);margin-bottom:var(--s7);letter-spacing:.09em;
  font-weight:800;font-size:var(--brand);
}
.brand svg{color:var(--accent)}
h1,p,ul,fieldset,legend{margin:0;padding:0}
h1{font-size:var(--title);line-height:1.25;letter-spacing:-.025em;text-wrap:balance}
p{color:var(--muted);text-wrap:pretty}
h1+p{margin-top:var(--s2)}
bdi{color:var(--ink);font-weight:500}
main>section>form,.request,.providers{margin-top:var(--s6)}
form{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--s2)}
label,legend{font-size:var(--small);font-weight:600}
input,button,a,.choice{transition:background-color var(--time),border-color var(--time),color var(--time)}
input,button,.choice {
  font:inherit;min-width:0;border:1px solid var(--outline);border-radius:var(--radius);
  background:var(--paper);color:var(--ink);
}
input:not([type=radio]):not([type=checkbox]),button,.choice{width:100%;min-height:var(--field);padding:var(--s2) var(--s3)}
input:not([type=radio]):not([type=checkbox]){font-size:var(--input)}
input#otp {
  text-align:center;font-size:var(--code);font-weight:600;font-variant-numeric:tabular-nums;
  letter-spacing:.45em;text-indent:.45em;
}
input:focus{border-color:var(--accent)}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
button,a{font-weight:600;cursor:pointer}
button {
  background:var(--accent);color:var(--on-accent);border-color:transparent;line-height:1.35;
  overflow-wrap:anywhere;
}
button:not(.alt,.quiet,[name=connection_ref]){margin-top:var(--s3)}
button:hover,button:active{background:var(--press)}
button.alt,button[name=connection_ref]{background:transparent;border-color:var(--line);color:var(--ink)}
button.alt:hover,.choice:hover{background:var(--canvas);border-color:var(--outline)}
button:active{opacity:.8}
button:disabled{opacity:.55;cursor:default}
a,.quiet {
  min-height:var(--hit);display:flex;align-items:center;justify-content:center;
  text-decoration:none;color:var(--accent);font-size:var(--small);text-align:center;
}
a:hover,.quiet:hover{text-decoration:underline;text-underline-offset:.2em}
.retry,.hint:not(#expiry){margin-top:var(--s3)}
.hint,.divider,[role=alert]{font-size:var(--small)}
[role=alert]{padding:var(--s3);border-radius:var(--radius);background:var(--warn);color:var(--danger)}
.divider{display:flex;gap:var(--s3);align-items:center;margin-bottom:var(--s3)}
.divider::before,.divider::after{content:'';flex:1;border-top:1px solid var(--line)}
.providers form+form,.choice+.choice{margin-top:var(--s2)}
.request bdi{font-weight:600}
ul{margin:var(--s3) 0 0 var(--s5)}
li+li{margin-top:var(--s1)}
li::marker{color:var(--muted)}
fieldset{border:0;min-inline-size:0}
legend{margin-bottom:var(--s2)}
.choice-hint,.connection-date{font-size:var(--small);color:var(--muted);margin-bottom:var(--s3)}
.selected-org{display:none;color:var(--accent);font-size:var(--small);margin-left:auto;white-space:nowrap}
.choice:has(:checked) .selected-org{display:inline}
.connection-grant summary{cursor:pointer;color:var(--accent);display:flex;align-items:center;min-height:var(--hit)}
.connection-grant summary:before{content:"+";margin-right:var(--s2)}
.connection-grant[open] summary:before{content:"−"}
.choice{display:flex;align-items:center;gap:var(--s3);cursor:pointer;border-color:var(--line)}
.choice:has(:checked){background:var(--soft);border-color:var(--accent)}
.choice:has(:focus-visible){outline:3px solid var(--accent);outline-offset:2px}
.choice:has(:focus-visible) input{outline:0}
.request fieldset{margin-top:var(--s4);margin-bottom:var(--s3)}
.request .choice{font-weight:500;line-height:1.45}
input[type=checkbox]{flex:none;appearance:auto;accent-color:var(--accent);width:var(--s5);height:var(--s5);margin:0}
input[type=radio] {
  flex:none;cursor:pointer;appearance:none;display:grid;place-items:center;
  width:var(--hit);height:var(--hit);margin:calc(-1 * var(--s3));border:0;background:transparent;
}
input[type=radio]::before {
  content:'';box-sizing:border-box;width:var(--s5);height:var(--s5);border-radius:50%;border:1.5px solid var(--outline);
}
input[type=radio]:checked::before{border:6px solid var(--accent);background:var(--paper)}
@media(forced-colors:active) {
  input[type=radio]{appearance:auto}
  input[type=radio]::before{display:none}
}
form[action="/logout"]{border-top:1px solid var(--line);padding-top:var(--s2);margin-bottom:calc(-1 * var(--s3))}
button.quiet,button.quiet:hover{background:transparent;color:var(--muted)}
.connections hr{border:0;border-top:1px solid var(--line);margin:var(--s5) 0}
.connections p+p,.connections p+form{margin-top:var(--s4)}
.connections hr+p{font-size:var(--small)}
.connections hr+p::first-line{font-size:var(--input);font-weight:600;color:var(--ink)}
button[name=connection_ref]{color:var(--danger);min-height:var(--hit)}
button[name=connection_ref]:hover{border-color:var(--danger);background:var(--warn)}
.connections p:last-child{margin-top:var(--s6)}
.connections a{border-radius:var(--radius);color:var(--on-accent);background:var(--accent);padding:var(--s2) var(--s3)}
.connections a:hover{background:var(--press);text-decoration:none}
@media(max-width:32rem) {
  main{background:var(--paper);padding:0;align-items:start}
  main>section{border:0;padding:clamp(var(--s7),8svh,5rem) clamp(var(--s5),6vw,var(--s7)) var(--s7)}
  .brand{margin-bottom:var(--s8)}
}
@media(max-height:40rem) {
  main>section{padding-block:var(--s6)}
  .brand{margin-bottom:var(--s5)}
}
@media(prefers-reduced-motion:reduce){:root{--time:0s}}
`
