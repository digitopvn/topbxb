// Shared layout of the operations pages, the week calendar, content review, CSV import and files.
export const calendarStyles = `
.ops-bar{display:flex;align-items:flex-end;justify-content:space-between;flex-wrap:wrap;gap:12px 20px}
.ops-bar>.ui-tabs{min-width:0;max-width:100%}
.ops-nav{display:flex;gap:6px}.ops-icon{display:grid;place-items:center;width:var(--hit);padding:0}.ops-icon .ui-icon{width:18px;height:18px}
.ops-month{width:auto}
.ops-stack{display:grid;grid-template-columns:minmax(0,1fr);gap:20px;align-content:start;min-width:0}
.ops-split{display:grid;grid-template-columns:minmax(0,2fr) minmax(320px,1fr);gap:20px;align-items:start}
.ops-pad{padding:4px 18px 18px;font-size:.8438rem}.ops-foot{padding:12px 18px;border-top:1px solid var(--line)}
.ops-track{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(0,1fr);gap:6px;margin:0;padding:0;list-style:none}
.ops-track li{padding-top:7px;border-top:5px solid var(--wash);color:var(--muted);font-size:.75rem;line-height:1.35;overflow-wrap:anywhere}
.ops-track .done{border-color:var(--accent)}.ops-track [aria-current]{color:var(--ink);font-weight:700}
.ops-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:12px 16px;margin:0}
.ops-facts dt{font-size:.7813rem;color:var(--muted)}.ops-facts dd{margin:2px 0 0;font-size:.875rem;font-weight:600;overflow-wrap:anywhere}

.cal-legend{display:flex;flex-wrap:wrap;gap:6px 18px;font-size:.8125rem;color:var(--muted)}
.cal-legend span{display:flex;align-items:center;gap:7px}
.cal-legend i{width:12px;height:13px;border-radius:4px;background:var(--fill,var(--wash));border-left:3px solid var(--edge,var(--muted))}
.cal-legend i,.cal-item,.cal-row{--edge:var(--muted);--fill:var(--wash)}
.cal-legend .blue,.cal-item.blue,.cal-row.blue{--edge:var(--info);--fill:var(--infosoft)}
.cal-legend .green,.cal-item.green,.cal-row.green{--edge:var(--accent);--fill:var(--soft)}
.cal-legend .plum,.cal-item.plum,.cal-row.plum{--edge:var(--plum);--fill:var(--plumsoft)}
.cal-grid{position:relative;display:grid;grid-template-columns:56px repeat(7,minmax(0,1fr));background:var(--paper);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);overflow:clip}
.cal-day{display:grid;justify-items:center;align-content:start;gap:3px;padding:10px 4px;min-height:70px}
.cal-day small{font-weight:600;font-size:.75rem}.cal-day strong{display:grid;place-items:center;width:34px;height:32px;font-size:1.125rem;font-weight:750}
.cal-day.today small{color:var(--accent)}.cal-day.today strong{border-radius:50%;height:34px;background:var(--accent);color:var(--light)}
.cal-all-label,.cal-all{border-top:1px solid var(--line);border-bottom:1px solid var(--line)}
.cal-all-label{display:grid;place-items:center;padding:4px;font-size:.7188rem;color:var(--muted);text-align:center}
.cal-all{position:relative;display:grid;align-content:center;gap:4px;padding:8px 3px;min-height:52px}
.cal-axis{display:grid;grid-auto-rows:56px;padding-top:0}
.cal-axis span{padding:0 8px;text-align:right;font-size:.75rem;color:var(--muted);transform:translateY(-.55em)}
.cal-axis span:first-child{transform:translateY(2px)}
.cal-column{position:relative;border-left:1px solid var(--line);display:grid;grid-auto-rows:56px;min-width:0}
.cal-cell{min-height:0;padding:0;border:0;border-radius:0;background:transparent;box-shadow:inset 0 1px 0 var(--line)}
.cal-column .cal-cell:first-of-type{box-shadow:none}
.cal-all .cal-cell{position:absolute;inset:0;box-shadow:none}.cal-cell[aria-disabled]{cursor:default}
.cal-cell:focus-visible{outline-offset:-3px;z-index:3;box-shadow:none}
.cal-item{display:flex;flex-direction:column;align-items:stretch;justify-content:flex-start;min-height:0;padding:5px 7px;border:0;border-left:3px solid var(--edge);border-radius:9px;background:var(--fill);text-align:left;font-weight:400;line-height:1.3;overflow:hidden;z-index:1}
.cal-column .cal-item{position:absolute;padding-block:4px;box-shadow:0 0 0 1px var(--paper)}
.cal-all .cal-item,.cal-choose .cal-item{position:relative;width:100%}
.cal-item strong{display:block;font-size:.7813rem;font-weight:700;overflow:hidden;text-overflow:ellipsis}
.cal-item small{display:block;font-size:.7188rem;color:var(--muted);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.cal-column .cal-item strong{white-space:nowrap}.cal-all .cal-item strong{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow-wrap:anywhere}
.cal-item .ui-icon{position:absolute;right:5px;top:5px;width:13px;height:13px;color:var(--accent)}.cal-item.done strong{color:var(--muted)}
.cal-item:focus-visible{z-index:4;outline-offset:0}
@media(hover:hover){.cal-item:hover small{color:var(--ink)}.cal-cell:not([aria-disabled],:disabled):hover{background:color-mix(in srgb,var(--wash) 55%,transparent)}.cal-item.cal-item:hover{background:color-mix(in srgb,var(--edge) 12%,var(--fill));z-index:2}}
.cal-now{position:absolute;left:0;right:0;height:2px;background:var(--danger);z-index:2;pointer-events:none}
.cal-now:before{content:'';position:absolute;left:-4px;top:-3px;width:8px;height:8px;border-radius:50%;background:var(--danger)}
.cal-choose{display:grid;gap:8px}.cal-choose .cal-item{min-height:var(--hit)}.cal-choose .cal-item strong{white-space:normal;font-size:.875rem}
.cal-list{display:none;gap:14px}
.cal-list>.ui-card.free{grid-template-columns:auto minmax(0,1fr);align-items:center}.cal-list>.ui-card.free>.cal-free{padding:0 18px;text-align:right}.cal-list>.ui-card.free>.ui-card-head{padding-block:10px}.cal-list>.ui-card.free h2{font-size:.9375rem;font-weight:600;color:var(--muted)}
.cal-strip{position:sticky;top:0;z-index:2;display:grid;grid-template-columns:repeat(7,minmax(0,1fr));gap:4px;padding:6px 0;background:var(--base)}
.cal-strip button{position:relative;display:grid;justify-items:center;gap:0;min-height:56px;padding:6px 0 12px;line-height:1.3}
.cal-strip .today{border-color:var(--accent);color:var(--accent)}.cal-strip i{position:absolute;bottom:5px;width:6px;height:6px;border-radius:50%;background:var(--accent)}
.cal-list h2{scroll-margin-top:76px;outline:0}
.cal-row{display:grid;grid-template-columns:96px minmax(0,1fr);gap:12px;width:100%;padding:12px 16px;border:0;border-top:1px solid var(--line);border-radius:0;background:transparent;text-align:left;font-weight:400;box-shadow:inset 4px 0 0 var(--edge)}
.cal-when{font-size:.8125rem;font-weight:600}.cal-free{padding:0 16px 14px}

.brief-split{display:grid;grid-template-columns:minmax(300px,380px) minmax(0,1fr);gap:20px;align-items:start}
.brief-group{display:grid;gap:10px}.brief-group h3{margin:0;font-size:.8125rem;font-weight:650;color:var(--muted)}
.brief-tile{display:grid;gap:5px;width:100%;padding:13px 14px;border-radius:var(--radius-md);text-align:left;font-weight:400;overflow-wrap:anywhere}
.brief-tile strong{font-size:.9063rem;font-weight:650}.brief-tile[aria-current]{border-color:var(--accent);box-shadow:inset 0 0 0 1px var(--accent)}
.brief-main{display:grid;gap:12px;min-width:0}.brief-back{display:none;justify-self:start}
.brief-digest{overflow-wrap:anywhere}
.brief-body{padding:16px;border-radius:12px;background:var(--wash);color:var(--ink);font-size:.9063rem;line-height:1.65;white-space:pre-wrap;overflow-wrap:anywhere}
.brief-decide{display:grid;gap:10px}.brief-decide label{font-size:.8438rem;font-weight:650}
.brief-decide textarea{width:100%;min-height:86px;padding:12px;border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--paper);color:var(--ink);font:inherit;font-size:1rem;font-weight:400;resize:vertical}
.brief-count{flex:none}.brief-main .b-detail>:empty{display:none}.brief-main .ui-actions{align-items:flex-start}

dialog.csv-wide:not(#finder){width:min(1080px,calc(100vw - 32px))}
.csv-panel,.csv-body{display:grid;grid-template-columns:minmax(0,1fr);gap:18px;min-width:0}
.csv-panel :is(.busy,.b-detail):empty{display:none}.csv-panel .busy{padding:0}
.csv-body h3{margin:0;font-size:1.0625rem}.csv-body h3:focus{outline:0}
.csv-foot{justify-content:flex-end}
/* A card has no heading row, so the line number needs its own label. */
@media(max-width:760px){.csv-table .ui-td:first-child:before{content:attr(data-label) ' '}}
@media(min-width:761px){@container table (width < 860px){.csv-table .ui-table.wide .ui-td:first-child:before{content:attr(data-label) ' '}}}
#fields .csv-panel .ui-td select{min-height:var(--hit)}
.file-list{display:grid}.file-line{display:flex;align-items:center;flex-wrap:wrap;gap:10px 12px;padding:12px 0;border-top:1px solid var(--line)}
.file-line .ui-two{flex:1 1 180px;overflow-wrap:anywhere}
@media(max-width:1100px){.ops-split{grid-template-columns:minmax(0,1fr)}}
@media(max-width:960px){
 .brief-split{grid-template-columns:minmax(0,1fr)}.brief-split:not(.chosen)>.brief-main,.brief-split.chosen>.ui-card{display:none}.brief-back{display:inline-flex}
}
@media(max-width:900px){.cal-grid,.cal-legend{display:none}.cal-list{display:grid}}
@media(max-width:760px){
 .ops-bar>.ui-actions{width:100%}.ops-bar .ui-seg,.ops-bar select{order:1}
 .ops-stack .ui-td button:not(.ui-row-open){min-height:var(--hit)}.ops-bar select{flex:1 1 140px}
 .ops-month{flex:1 1 140px;font-size:1rem}
 .csv-foot button{flex:1 1 auto}.csv-panel .ui-steps{gap:8px 14px;padding:12px}
}
`
