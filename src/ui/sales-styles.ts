// Sales and finance pages: board tiles, the deal panel, the outlook and the monthly check.
export const salesStyles = String.raw`
.sl-check{display:grid;gap:5px;padding:14px;background:var(--wash);border-radius:12px;font-variant-numeric:tabular-nums}
.sl-choice{height:auto;white-space:normal;text-align:left;overflow-wrap:anywhere}
.sl-nav{display:flex;align-items:center;flex-wrap:wrap;gap:12px 20px;min-width:0}
.sl-nav .ui-tabs{flex:1 1 auto;max-width:100%}
.sl-tools{display:flex;align-items:center;flex-wrap:wrap;gap:10px}.sl-tools:empty{display:none}
@media(max-width:760px){.sl-tools{flex-wrap:nowrap}.sl-tools>select{flex:1 1 0;min-width:0}}
.sl-tools :is(select,input){max-width:190px;font-size:.8125rem;font-weight:600}
.sl-block{display:grid;grid-template-columns:minmax(0,1fr);align-content:start;gap:var(--s4);min-width:0}
.sl-title{display:flex;align-items:center;flex-wrap:wrap;gap:6px 12px;min-width:0}
.sl-late,.ui-facts .amber,.fin-used .amber{color:var(--warning);font-weight:600}
.ui-facts .green{color:var(--accent)}.ui-facts .red,.fin-used .red{color:var(--danger)}
.sl-row-actions{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:4px;min-width:0}
.sl-stack{display:grid;gap:6px;min-width:0}
.sl-pad{padding:0 18px 14px}.fin-foot{padding-block:14px;border-top:1px solid var(--line)}

.ui-board.sl-board{grid-auto-columns:minmax(212px,1fr);gap:12px}
.sl-board .ui-lane{padding:10px}
.sl-board .ui-lane-head{align-items:flex-start;flex-wrap:nowrap;padding:4px}
.sl-dot{flex:none;width:8px;height:8px;margin-top:6px;border-radius:50%;background:var(--muted)}
.sl-dot:is(.qualified,.proposal){background:var(--info)}.sl-dot.won{background:var(--accent)}.sl-dot.lost{background:var(--danger)}
.sl-lane-title{display:grid;flex:1;min-width:0}.sl-lane-title small{font-weight:450}.sl-count{color:var(--muted)}
.sl-tile{display:grid;gap:8px;padding:12px;cursor:pointer;min-width:0}
.sl-tile.compact{gap:3px}
.sl-client,.sl-amount{display:flex;align-items:center;gap:8px;min-width:0}
.sl-client small{flex:1;min-width:0;overflow-wrap:anywhere}
.sl-client .ui-menu{margin:-8px -8px -8px 0}
.sl-client .ui-menu>summary{width:44px;height:44px}
.sl-amount strong{flex:1;min-width:0;font-size:.9063rem;font-weight:700;overflow-wrap:anywhere}
.sl-open{min-height:0;padding:0;border:0;background:transparent;text-align:left;font-size:.875rem;font-weight:700;line-height:1.4;border-radius:6px}
@media(hover:hover){.sl-open:not(:disabled):hover{background:transparent;color:var(--accent)}}
.sl-when{display:flex;align-items:flex-start;gap:6px;color:var(--muted);font-size:.7813rem}
.sl-when.sl-late{color:var(--warning)}
.sl-when .ui-icon{width:14px;height:14px;margin-top:2px}

.ui-facts{display:grid;margin:0;min-width:0}
.ui-facts>div{display:flex;flex-wrap:wrap;justify-content:space-between;align-items:baseline;gap:4px 14px;padding:8px 0;border-top:1px dashed var(--line);font-size:.8438rem;min-width:0}
.ui-facts dt{color:var(--muted);min-width:0}
.ui-facts dd{margin:0 0 0 auto;font-weight:600;text-align:right;min-width:0;overflow-wrap:anywhere}
.ui-facts dd.total{font-size:1.0625rem;font-weight:750}
.ui-facts.pair{grid-template-columns:repeat(2,minmax(0,1fr));column-gap:20px}
.sl-chain{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:4px;margin:0;padding:0;list-style:none}
.sl-chain li{position:relative;display:grid;justify-items:center;align-content:start;gap:3px;text-align:center;min-width:0}
.sl-chain li+li:before{content:'';position:absolute;top:16px;right:calc(50% + 20px);width:calc(100% - 36px);height:2px;background:var(--line)}
.sl-chain strong{font-size:.8125rem}.sl-chain small{overflow-wrap:anywhere}
.sl-chain .done{color:var(--ink)}
.sl-chain li:not(.done,.now,.lost) strong{color:var(--muted)}
.sl-chain .done .ui-step{background:var(--accent);border-color:var(--accent);color:var(--light)}
.sl-chain .now .ui-step{border-color:var(--accent);color:var(--accent)}
.sl-chain .lost .ui-step{border-color:var(--danger);color:var(--danger)}
.sl-lines{margin:0;padding:0;list-style:none}
.sl-lines li{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(96px,auto);align-items:center;gap:14px;padding:9px 0;border-top:1px solid var(--line);font-size:.8438rem}
.sl-lines li>strong{text-align:right}
.sl-body{white-space:pre-wrap;color:var(--ink);font-size:var(--body)}
.sl-copied:empty{display:none}
.sl-history{display:grid;gap:12px;margin:0;padding:0;list-style:none}
.sl-history li{display:flex;gap:10px}.sl-history li>div{min-width:0}
.sl-history p{color:var(--ink);font-size:.8438rem}
dialog.side :is(h3){margin:0;font-size:.9375rem}
.sl-copied{flex-basis:100%}

.sl-forecast{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,300px),1fr));gap:20px;align-items:start}
.sl-big{font-size:1.875rem;font-weight:800;letter-spacing:-.03em;line-height:1.2}
.sl-big.muted{font-size:1.25rem}
.sl-need{display:grid;gap:6px;color:var(--ink)}
.sl-range{position:relative;height:12px;border-radius:4px;background:var(--soft)}
.sl-range span{position:absolute;top:-4px;width:4px;height:20px;margin-left:-2px;border-radius:2px;background:var(--accent)}
.sl-range-ends{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 10px;font-size:.7813rem}
.sl-chart{display:grid;gap:10px;margin:0}
.sl-chart figcaption{font-size:.7813rem;color:var(--muted)}
.sl-bars{display:grid;grid-template-columns:repeat(4,minmax(0,1fr))}
.sl-column{position:relative;display:grid;gap:8px;text-align:center;border-radius:8px;min-width:0}
.sl-column small{font-size:.75rem;overflow-wrap:normal;margin-inline:-3px}
.sl-plot{position:relative;height:150px;margin-block:24px 18px;background:linear-gradient(var(--border),var(--border)) 0 calc(100% - var(--zero)) / 100% 1px no-repeat}
.sl-bar{position:absolute;left:50%;width:24px;margin-left:-12px;border-radius:4px 4px 0 0;background:var(--accent)}
.sl-bar.down{border-radius:0 0 4px 4px}
.sl-bar.now{background:repeating-linear-gradient(135deg,var(--accent) 0 3px,var(--paper) 3px 6px);box-shadow:inset 0 0 0 1.5px var(--accent)}
.sl-plot strong{position:absolute;inset-inline:0;font-size:.7813rem}
.sl-tip{position:absolute;bottom:calc(100% - 14px);left:50%;transform:translateX(-50%);z-index:2;width:max-content;max-width:180px;padding:6px 10px;border-radius:9px;background:var(--hero);color:var(--heroink);font-size:.75rem;opacity:0;visibility:hidden;pointer-events:none}
.sl-column:first-child .sl-tip{left:0;transform:none}.sl-column:last-child .sl-tip{left:auto;right:0;transform:none}
.sl-column:is(:hover,:focus-visible) .sl-tip{opacity:1;visibility:visible}
@media(hover:hover){.sl-column:hover .sl-bar{filter:brightness(1.12)}}
.sl-inputs{border:1px solid var(--line);border-radius:var(--radius-md);background:var(--paper)}
.sl-inputs>summary{padding:12px 18px;min-height:var(--hit);cursor:pointer;font-size:.875rem;font-weight:600}

.fin-due{display:grid;grid-template-columns:minmax(0,1.75fr) minmax(0,1fr);gap:20px;align-items:start}
.fin-line{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px 14px;min-width:0;font-size:.875rem}
.fin-line>.ui-two{flex:1 1 130px}
.fin-request{display:grid;gap:10px;padding-top:12px;border-top:1px solid var(--line)}
.fin-request .ui-actions{margin-left:auto;gap:8px}
.fin-used{display:grid;gap:5px;flex:0 1 160px;min-width:0;font-size:.8125rem;font-weight:600}
.fin-line .fin-used{text-align:right}
.fin-in{color:var(--accent)}
.fin-check{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:start}
.fin-check label{font-size:.8125rem;font-weight:600}
.fin-figure{display:grid;gap:7px;font-size:.8125rem;font-weight:600;min-width:0}
.fin-figure strong{display:flex;align-items:center;min-height:46px;font-size:1rem;overflow-wrap:anywhere}
.fin-figure strong.green{color:var(--accent)}
.fin-close{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:10px 14px}
.fin-period{padding-top:10px;border-top:1px solid var(--line);flex-wrap:nowrap}
.fin-period>.ui-icon{width:17px;height:17px;color:var(--muted)}
@media(max-width:1180px){.fin-due{grid-template-columns:minmax(0,1fr)}}
@media(max-width:760px){
 .ui-board.sl-board{grid-auto-columns:minmax(260px,84%)}
 .sl-nav{gap:10px}.sl-nav>.sl-tools{flex:1 1 100%;min-width:0}.sl-nav .ui-tabs{flex-basis:100%}
 .sl-tools :is(select,input){font-size:1rem;max-width:100%}
 .ui-td button:not(.ui-row-open,.ui-toggle),.ui-menu>summary{min-height:44px}.ui-menu>summary{width:44px}
 .fin-check{grid-template-columns:minmax(0,1fr)}
}
@media(max-width:560px){
 .ui-facts.pair{grid-template-columns:minmax(0,1fr)}
 .sl-chain{grid-template-columns:minmax(0,1fr);gap:8px}
 .sl-chain li{grid-template-columns:32px minmax(0,1fr) minmax(0,1.2fr);align-items:center;justify-items:start;text-align:left;gap:10px}
 .sl-chain li+li:before{display:none}
}
@media(forced-colors:active){.sl-bar,.sl-range span{forced-color-adjust:none}}
`
