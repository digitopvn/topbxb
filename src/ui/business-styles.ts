export const businessStyles = String.raw`
.biz,.b-section,.b-list,.b-detail{min-width:0;display:grid;grid-template-columns:minmax(0,1fr);gap:var(--s5)}
.biz .actions,.biz .spread,.b-row,.b-tabs,.b-tools,.b-tail{flex-wrap:wrap}
.b-tabs,.b-tools,.b-tail,.b-row{display:flex;align-items:center;gap:var(--s2)}
.b-tabs{gap:var(--s1);border-bottom:1px solid var(--line);padding-bottom:var(--s2)}
.b-tabs button{font-size:.875rem;border-color:transparent;background:transparent;color:var(--muted);font-weight:570}
@media(hover:hover){.b-tabs button:hover{background:var(--wash);color:var(--ink)}}
.b-tabs button[aria-pressed=true]{background:var(--soft);color:var(--accent)}
.b-stats{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(180px,100%),1fr));border:1px solid var(--line);border-radius:var(--radius);overflow:hidden;background:var(--paper)}
.b-stat{padding:var(--s5);min-width:0;box-shadow:1px 0 var(--line),0 1px var(--line);display:grid;gap:var(--s1);align-content:start}
.b-stat strong{font-size:clamp(1.1rem,1.6vw,1.55rem);letter-spacing:-.03em;line-height:1.35;overflow-wrap:anywhere}
.b-stat:first-child{color:var(--accent)}
.b-section{gap:0}
.b-section>h2{padding:var(--s2) 0 var(--s4);border-bottom:1px solid var(--line)}
.b-row{border-bottom:1px solid var(--line);padding:var(--s4) var(--s2);gap:var(--s3);border-radius:var(--radius-sm)}
.b-row:last-child{border-bottom:none}
@media(hover:hover){.b-row:has(button,a):hover{background:var(--wash)}}
.b-copy{display:grid;gap:var(--s1);flex:1 1 210px;min-width:0}
.b-copy strong{font-weight:600}
.b-tail{min-width:0;margin-left:auto}
.b-tail:empty{display:none}
.b-tail button,.b-tools button,.b-tools select{font-size:var(--tiny)}
.b-tools input[type=search]{flex:1 0 min(240px,100%)}
.b-detail{gap:var(--s3);white-space:pre-wrap}
.b-detail p{color:var(--ink);font-size:var(--body)}
.b-detail button,.b-empty button{justify-self:start}
.b-pill{display:inline-flex;max-width:100%;align-items:center;min-height:28px;padding:var(--s1) var(--s3);background:var(--wash);border-radius:100px;color:var(--muted);font-size:var(--tiny);font-weight:600}
.b-pill.green{background:var(--soft);color:var(--accent)}
.b-pill.amber{color:var(--warning);background:color-mix(in srgb,var(--warning) 9%,var(--base))}
.b-empty{display:grid;gap:var(--s4);padding:var(--s7) var(--s5);background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);margin-block:var(--s2)}
.b-empty p{font-size:var(--body)}
.biz :is(button,small,strong,span),.b-detail,.b-copy{overflow-wrap:anywhere;min-width:0}
.b-week{display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:var(--s2)}
.b-week button{display:grid;justify-items:center;gap:var(--s1);padding:var(--s3) 0;line-height:1.3}
.b-week button strong{font-size:var(--heading)}
.b-week [aria-pressed=true]{background:var(--soft);border-color:var(--accent);color:var(--accent)}
.b-week button[data-count]::after{content:"";width:6px;height:6px;background:var(--accent);border-radius:100%}
.b-week button:not([data-count])::after{content:"";height:6px}
.b-chart{display:grid;gap:var(--s3);grid-template-columns:repeat(6,minmax(0,1fr))}
.b-chart button{display:grid;text-align:left;gap:var(--s1);padding:var(--s3);border:1px solid transparent;background:var(--wash)}
.b-chart button:hover,.b-chart button[aria-pressed=true]{background:var(--soft);color:var(--accent)}
.b-chart strong{font-size:var(--heading)}
.b-chart progress,.b-copy progress{height:6px;display:block;width:100%;accent-color:var(--accent)}
.b-copy progress{max-width:240px}
#fields textarea{font:inherit;min-height:125px;width:100%;resize:vertical;background:var(--paper);color:var(--ink);padding:var(--s3);border:1px solid var(--border);border-radius:var(--radius-sm)}
@media(max-width:1100px){.b-chart{grid-template-columns:repeat(3,minmax(0,1fr))}}
@media(max-width:640px){
.b-row{display:grid;grid-template-columns:minmax(0,1fr);gap:var(--s2)}
.b-tail{margin:0}.b-tools>*{flex:1 1 auto}
.b-week,.b-chart{gap:var(--s1)}
.b-week button small{font-size:.7rem}.b-chart button{padding:var(--s2)}
.b-stats{grid-template-columns:repeat(2,minmax(0,1fr))}.b-stat{padding:var(--s3)}.b-stat:last-child:nth-child(odd){grid-column:1/-1}
.b-tabs{gap:2px}.b-tabs button{padding-inline:var(--s2);flex:auto}
}
`
