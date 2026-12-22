export const settingsStyles = String.raw`
.set-grid{display:grid;gap:20px;align-items:start;grid-template-columns:minmax(0,.82fr) minmax(0,1.25fr) minmax(0,.94fr)}
.set-grid.two{grid-template-columns:repeat(2,minmax(0,1fr))}
.set-grid>*{min-width:0}
.set-field{display:grid;gap:7px;min-width:0}
.set-field>strong{font-size:.8125rem;font-weight:700}
.set-value{display:flex;align-items:center;min-height:46px;padding:8px 14px;border:1px solid var(--line);border-radius:var(--radius-sm);font-size:1rem;font-weight:550}
.set-grid .appearance [data-mode]{flex:1 1 auto;gap:5px;padding-inline:4px;font-size:.8125rem;white-space:nowrap}.set-grid .appearance .ui-icon{width:16px;height:16px}
.set-languages a{flex:1;justify-content:center;min-height:var(--hit);padding:6px;border-radius:9px;color:var(--muted);font-size:var(--tiny);font-weight:560;text-decoration:none}
.set-languages a[aria-current]{background:var(--paper);color:var(--accent);box-shadow:0 1px 4px #142c2226}
.set-banner{display:flex;align-items:center;gap:14px;padding:12px 14px;border-radius:14px;background:var(--wash)}
.set-banner>.ui-two{flex:1}.set-banner .ui-icon{color:var(--muted)}
.set-banner.on{background:var(--soft)}.set-banner.on .ui-icon{color:var(--accent)}
.set-times{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px}
.set-tools{display:flex;flex-wrap:wrap;align-items:center;gap:8px 12px}
.set-tools :is(a,button){font-size:.8438rem}
.set-divided{border-top:1px solid var(--line);padding-top:14px}
.set-channels{display:grid;gap:8px}
.set-channel{display:flex;align-items:center;gap:14px;width:100%;min-height:62px;padding:12px 14px;border-radius:14px;text-align:left;font-weight:450}
.set-channel>.ui-two{flex:1}.set-channel>.ui-chip{flex:none}
.set-channel[aria-pressed=true]{border:2px solid var(--accent);padding:11px 13px}
.set-channel:disabled{opacity:1;color:var(--muted)}
.set-dot{flex:none;width:22px;height:22px;border-radius:50%;border:2px solid var(--border)}
[aria-pressed=true]>.set-dot{border:7px solid var(--accent)}
.set-deliveries{display:grid;min-width:0}
.set-delivery{display:grid;gap:4px;padding:12px 0;border-top:1px solid var(--line);min-width:0}
.set-deliveries>:first-child{border-top:0;padding-top:0}
.set-delivery .spread{align-items:flex-start}.set-delivery strong{font-size:.875rem;font-weight:650;min-width:0;overflow-wrap:anywhere}
.set-delivery .ui-chip{flex:none}
.set-app{grid-template-columns:minmax(0,1fr) auto;align-items:center;gap:12px}
.set-copy{display:flex;flex-wrap:wrap;gap:10px}
.set-copy code{flex:1 1 220px;display:flex;align-items:center;min-height:46px;padding:8px 14px;border:1px solid var(--line);border-radius:var(--radius-sm);background:var(--wash);font-size:.875rem;overflow-wrap:anywhere;user-select:all}
.set-steps,.set-side ul{margin:0;padding-left:20px;display:grid;gap:8px;font-size:.875rem}
.set-features{display:grid;grid-template-columns:minmax(0,1fr) minmax(260px,324px);gap:20px;align-items:start}
.set-side{display:grid;gap:20px;min-width:0}
.set-flags{columns:2;column-gap:20px}.set-flags>.ui-card{break-inside:avoid;margin-bottom:20px}
.set-flag{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:14px 18px;border-top:1px solid var(--line)}
.set-flag>.ui-two{gap:3px}
.set-flag.off{background:var(--warnsoft)}.set-flag.off small{color:var(--ink)}
.set-flag.off .set-paused{color:var(--warning);font-weight:700}
@media(max-width:1280px){.set-grid:not(.two){grid-template-columns:repeat(2,minmax(0,1fr))}.set-grid:not(.two)>:nth-child(2){grid-row:span 2}.set-flags{columns:1}}
@media(max-width:900px){.set-grid,.set-grid.two,.set-grid:not(.two),.set-features{grid-template-columns:minmax(0,1fr)}.set-grid:not(.two)>:nth-child(2){grid-row:auto}}
@media(max-width:480px){
 .set-channel{flex-wrap:wrap}.set-channel>.ui-two{flex:1 1 calc(100% - 60px)}.set-channel>.ui-chip{margin-left:36px}
 .set-delivery .spread{flex-wrap:wrap;gap:6px}
}
`
