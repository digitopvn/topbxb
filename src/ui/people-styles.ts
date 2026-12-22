// Attendance, pay statements and goals.
export const peopleStyles = `
.ui-tr.own{background:color-mix(in srgb,var(--wash) 70%,transparent)}
.pay-lines{grid-template-columns:minmax(0,1fr);gap:0}
.pay-lines>div{display:flex;align-items:baseline;justify-content:space-between;gap:16px;padding:9px 0;border-top:1px dashed var(--line)}
.pay-lines dt{font-size:.8438rem}.pay-lines dd{margin:0;text-align:right;flex:none;max-width:60%}
.pay-lines>div:last-child dd{font-size:1.125rem;letter-spacing:-.02em}
.ui-td .ui-actions{gap:6px}
.pay-own{max-width:560px}
.goals-split{grid-template-columns:minmax(0,1.7fr) minmax(320px,1fr)}
.goal-line{display:grid;gap:8px;padding-top:14px;border-top:1px solid var(--line)}
.goal-top,.goal-progress{display:flex;align-items:center;flex-wrap:wrap;gap:6px 10px;min-width:0}
.goal-who{margin-left:auto}
.goal-name{min-height:36px;padding:0;border:0;background:transparent;text-align:left;font-size:.9063rem;font-weight:650;overflow-wrap:anywhere}
@media(hover:hover){.goal-name.goal-name:hover{background:transparent;color:var(--accent);text-decoration:underline}}
.goal-progress{flex-wrap:nowrap}.goal-progress strong{font-size:.875rem;font-weight:700;overflow-wrap:anywhere}
.goal-line .spread{min-height:28px}
.goal-review{display:grid;gap:12px;padding-top:14px;border-top:1px solid var(--line)}
.ui-card-head+.goal-review{padding-top:0;border:0}
.goal-compare{display:grid;grid-template-columns:minmax(0,1fr) 20px minmax(0,1fr);align-items:center;gap:12px}
.goal-side{display:grid;justify-items:center;gap:2px;padding:12px;border-radius:12px;background:var(--wash)}
.goal-side span{font-size:.7813rem;color:var(--muted)}.goal-side strong{font-size:1.5rem;font-weight:800;overflow-wrap:anywhere}
.goal-side.new{background:var(--warnsoft)}.goal-side.new span{color:var(--warning);font-weight:700}
.goal-quote{margin:0;padding:8px 14px;border-left:3px solid var(--line);font-size:.8438rem;white-space:pre-wrap;overflow-wrap:anywhere}
.goal-rules{display:grid;gap:4px;margin:0;padding-left:20px;font-size:.8125rem;color:var(--muted)}
.goal-log{display:grid;gap:10px}
@media(max-width:1100px){.goals-split{grid-template-columns:minmax(0,1fr)}}
`
