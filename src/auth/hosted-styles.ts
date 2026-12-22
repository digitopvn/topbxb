import { fontStyles } from '../ui/fonts.js'
import { tokens } from '../ui/styles.js'

// Hosted pages share the workspace tokens and same-origin fonts. They must stay usable without scripts.
export const hostedStyles =
  fontStyles +
  tokens +
  String.raw`
*{box-sizing:border-box;-webkit-tap-highlight-color:transparent}
html{background:var(--base);-webkit-text-size-adjust:100%}
body{margin:0;color:var(--ink);font:var(--body)/1.55 var(--font);-webkit-font-smoothing:antialiased;overflow-wrap:anywhere}
h1,h2,p,ul,ol,fieldset,legend{margin:0;padding:0}
h1{font-size:2rem;line-height:1.15;letter-spacing:-.03em;font-weight:800;text-wrap:balance}
h2{font-size:var(--heading);line-height:1.3;letter-spacing:-.015em;font-weight:700}
p,small{color:var(--muted)}p{text-wrap:pretty}small{font-size:var(--tiny)}
bdi{color:var(--ink);font-weight:600}
svg{flex:none}
.ui-icon{width:18px;height:18px;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round;fill:none}
.sr-only{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%);white-space:nowrap}
button,input{font:inherit;color:inherit;min-width:0;max-width:100%;min-height:var(--hit);border-radius:var(--radius-sm);
  border:1px solid var(--line);background:var(--paper);padding:var(--s2) var(--s4)}
input{border-color:var(--border);font-size:var(--input)}
button,a,summary,.choice,.company{transition:background-color var(--time),border-color var(--time),color var(--time),box-shadow var(--time)}
button{cursor:pointer;font-weight:600;line-height:1.35}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--light);font-weight:700}
button.quiet{background:transparent;border-color:transparent;color:var(--muted)}
button.danger{background:transparent;border-color:var(--danger);color:var(--danger)}
button:disabled{opacity:.6;cursor:default}
a{color:var(--accent);font-weight:600;text-decoration:none;display:inline-flex;align-items:center;gap:var(--s2);min-height:var(--hit)}
a.button{padding:var(--s2) var(--s4);border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--wash);color:var(--ink)}
@media(hover:hover){
  a:hover{text-decoration:underline;text-underline-offset:.2em}a.button:hover{text-decoration:none;border-color:var(--border)}
  button:not(:disabled):hover{border-color:var(--border);background:var(--wash)}
  button.primary:not(:disabled):hover{background:var(--press);border-color:var(--press);box-shadow:var(--shadow-focus)}
  button.danger:not(:disabled):hover{background:var(--dangersoft);border-color:var(--danger)}
}
:focus-visible{outline:3px solid var(--focus);outline-offset:2px;box-shadow:var(--shadow-focus)}
label,legend{font-size:.8125rem;font-weight:700}
form{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--s2)}
.brand{display:flex;align-items:center;gap:var(--s3);font-weight:800;font-size:1.125rem;letter-spacing:.02em}
.brand svg{color:var(--accent)}
[role=alert]{display:flex;gap:var(--s2);padding:10px 12px;border-radius:var(--radius-sm);background:var(--dangersoft);color:var(--danger);font-size:.8438rem;font-weight:550}
.hint{font-size:.8125rem}
.chip{display:inline-flex;align-items:center;gap:6px;flex:none;padding:3px 10px;border-radius:999px;background:var(--paper);color:var(--accent);font-size:.7813rem;font-weight:700}
.chip .ui-icon{width:14px;height:14px}
.mark{display:grid;place-items:center;flex:none;width:44px;height:44px;border-radius:50%;background:var(--accent);color:var(--light);font-weight:700}
.mark.small{width:30px;height:30px;font-size:.75rem}

/* Sign in: the brand beside one short form. */
.split{min-height:100vh;min-height:100dvh;display:grid;grid-template-columns:minmax(0,1.05fr) minmax(0,1fr)}
.pitch{position:relative;overflow:hidden;display:flex;flex-direction:column;gap:var(--s5);padding:56px 64px;background:var(--hero);color:var(--heroink)}
.pitch:before,.pitch:after{content:'';position:absolute;border-radius:50%;border:1px solid color-mix(in srgb,var(--heroaccent) 16%,transparent)}
.pitch:before{right:-140px;bottom:-130px;width:520px;height:520px}.pitch:after{right:-60px;bottom:-50px;width:360px;height:360px}
.pitch>*{position:relative;z-index:1;max-width:522px}
.pitch .brand{margin-bottom:auto}.pitch .brand svg{color:var(--heroaccent)}
.pitch .claim{font-size:clamp(2rem,3.3vw,3rem);line-height:1.08;letter-spacing:-.035em;font-weight:800;color:inherit}
.pitch p{color:var(--heromuted);font-size:1.0625rem}
.pitch .ask{display:grid;gap:6px;padding:16px 20px;border:1px solid color-mix(in srgb,var(--heroink) 14%,transparent);border-radius:var(--radius-md);
  background:color-mix(in srgb,var(--heroink) 6%,var(--hero))}
.pitch .ask *{font-size:.9063rem}.pitch .ask small{font-size:.75rem;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:var(--heroaccent)}
.pitch .ask strong{font-weight:500;color:var(--heroink)}
.pitch>small{color:var(--heromuted)}
.split main{display:grid;place-items:center;align-content:center;padding:var(--s7) var(--s6)}
.split main>section{width:min(100%,420px);display:grid;gap:var(--s2);grid-template-columns:minmax(0,1fr)}
.split main .brand{display:none}
.split section>form,.sheet{margin-top:var(--s4)}
.split form button.primary{margin-top:var(--s3)}
.with-icon{position:relative}.with-icon .ui-icon{position:absolute;left:14px;top:50%;transform:translateY(-50%);color:var(--muted);pointer-events:none}
.with-icon input{width:100%;min-height:48px;padding-left:42px}
input:focus{border-color:var(--accent)}
.divider{display:flex;gap:var(--s3);align-items:center;font-size:.8125rem;margin-top:var(--s4)}
.divider:before,.divider:after{content:'';flex:1;border-top:1px solid var(--line)}
.providers form{margin-top:var(--s3);grid-template-columns:repeat(auto-fit,minmax(130px,1fr));gap:10px}
.foot{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0 var(--s4);margin-top:var(--s3);font-size:.8125rem;color:var(--muted)}
.foot a{color:var(--muted)}
/* One real input over six drawn cells, so paste and one-time-code autofill work without scripts.
   Every digit needs the same width to stay centered, hence the monospace stack. */
.sheet{padding:16px;border-radius:var(--radius-md);background:var(--wash)}
.code{--cell:54px;--gap:8px;position:relative;width:calc(var(--cell)*6 + var(--gap)*5);max-width:100%;height:58px;overflow:clip}
.code span{position:absolute;top:0;bottom:0;width:var(--cell);left:calc((var(--cell) + var(--gap))*var(--n));border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--paper)}
.code input{position:absolute;inset:0;z-index:1;width:calc(100% + var(--cell) + var(--gap));max-width:none;height:100%;border:0;background:transparent;
  font-size:1.5rem;font-weight:700;font-variant-numeric:tabular-nums;
  font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;letter-spacing:calc(var(--cell) + var(--gap) - 1ch);padding:0 0 0 calc((var(--cell) - 1ch)/2)}
.code input:focus{outline:0;box-shadow:none}
.code:has(input[aria-invalid=true]) span{border-color:var(--danger)}
.code:has(input:focus:not([data-count])) span,.code span.now{border:2px solid var(--accent)}
.resend{display:flex;flex-wrap:wrap;align-items:center;gap:0 var(--s2);margin-top:var(--s2);font-size:.8125rem}
.resend button{padding-inline:var(--s2);color:var(--accent);font-size:.8125rem}
.resend button:disabled{color:var(--muted);opacity:1}

/* Companies, consent and connections: one readable column. */
.column{width:min(100% - 40px,760px);margin:0 auto;padding:44px 0 64px;display:grid;gap:var(--s5);grid-template-columns:minmax(0,1fr)}
.column.narrow{width:min(100% - 40px,540px)}
.column>header{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:var(--s3)}
.account{display:flex;align-items:center;gap:10px;font-size:.875rem;min-width:0}
.intro{display:grid;gap:6px}
.companies{gap:10px}
.company{display:flex;align-items:center;gap:14px;width:100%;padding:16px 18px;text-align:left;border-radius:var(--radius-md);background:var(--paper)}
.company>.copy,.card .copy{display:grid;gap:1px;min-width:0;flex:1}
.company strong{font-size:1rem;font-weight:700}
.company small{font-weight:450}
.company.current,.company.current:hover{background:var(--soft);border:2px solid var(--accent)}
.company>.ui-icon{color:var(--muted)}
.cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:12px}
.card{display:grid;gap:var(--s2);align-content:start;justify-items:start;padding:18px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--paper);box-shadow:var(--shadow)}
.card p{font-size:.8438rem}.card>form{display:flex;flex-wrap:wrap;width:100%}
.card a.button,.card>form button{font-size:.8438rem;background:var(--wash)}
.empty{justify-items:center;text-align:center;padding:36px 24px}
.request{display:grid;gap:var(--s3);padding:18px;border:1px solid var(--line);border-radius:var(--radius-md);background:var(--paper)}
.request ul{padding-left:20px}.request li+li{margin-top:4px}
fieldset{border:0;min-inline-size:0;display:grid;gap:var(--s2)}legend{margin-bottom:var(--s2)}
.choice{display:flex;align-items:center;gap:var(--s3);min-height:48px;padding:10px 14px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--paper);cursor:pointer;font-size:.9063rem;font-weight:550}
.choice .copy{display:grid;min-width:0;flex:1}
.choice:has(:checked){background:var(--soft);border-color:var(--accent)}
.choice:has(:focus-visible){outline:3px solid var(--focus);outline-offset:2px}.choice :focus-visible{outline:0;box-shadow:none}
.choice input{flex:none;width:20px;min-height:20px;height:20px;margin:0;padding:0;accent-color:var(--accent)}
.choice .chip{display:none}.choice:has(:checked) .chip{display:inline-flex}
.consent{gap:var(--s4)}.consent .actions{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px}
.grant{gap:var(--s3);justify-items:stretch}
.grant .title{display:flex;align-items:center;gap:14px}
details{border-top:1px solid var(--line);padding-top:4px}
summary{cursor:pointer;min-height:var(--hit);display:flex;align-items:center;gap:var(--s2);font-size:.8438rem;font-weight:650;color:var(--accent);border-radius:8px;list-style:none}
summary::-webkit-details-marker{display:none}
details[open]>summary .ui-icon{transform:rotate(180deg)}
details ul{padding:0 0 var(--s2) 20px;font-size:.8438rem}
summary.danger{color:var(--danger)}details form{padding-bottom:4px;justify-items:start}
@media(max-width:900px){
  .split{grid-template-columns:minmax(0,1fr)}.pitch{display:none}
  .split main .brand{display:flex;margin-bottom:var(--s6)}
}
@media(max-width:520px){
  .split main{align-content:start;padding:clamp(28px,9dvh,72px) 20px 32px}
  .column,.column.narrow{width:min(100% - 32px,760px);padding-top:24px}
  h1{font-size:1.6875rem}
  .code{--gap:6px;--cell:min(54px,calc((100vw - 104px)/6))}
  .company{padding:14px}
}
@media(prefers-reduced-motion:reduce){*{transition:none!important}}
@media(forced-colors:active){.company.current,.choice:has(:checked){outline:2px solid Highlight;outline-offset:-4px}}
`
