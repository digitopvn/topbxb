export const searchStyles = String.raw`
/* Quick finder: local destinations, authorized actions and server-filtered records. */
kbd[data-key]:before{content:attr(data-key)}
kbd{display:inline-flex;align-items:center;justify-content:center;min-width:24px;min-height:24px;padding:2px 7px;border:1px solid var(--line);border-bottom-color:var(--border);border-radius:6px;background:var(--paper);color:var(--muted);font-size:.7188rem;font-weight:600;font-family:inherit;line-height:1}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
#finder[open]{width:min(682px,calc(100vw - 32px));margin:min(12dvh,110px) auto 0;padding:0;overflow:hidden;box-shadow:var(--elevation)}
#finder-form{display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;max-height:78dvh}
.finder-heading{display:flex;align-items:center;justify-content:space-between;gap:var(--s4);padding:18px 20px 10px}
.finder-heading small{font-weight:600}.finder-heading h2{font-size:1.125rem;font-weight:750}
#finder-close{display:grid;place-items:center;width:44px;padding:0;background:var(--wash);color:var(--muted)}
#finder-close .ui-icon{width:17px;height:17px}
.finder-input-wrap{display:flex;align-items:center;gap:var(--s3);min-height:56px;margin:0 20px 12px;padding:0 var(--s4);border:2px solid var(--accent);border-radius:var(--radius-md);background:var(--paper);box-shadow:var(--shadow-focus)}
.finder-input-wrap .ui-icon{color:var(--accent)}
.finder-input-wrap input{flex:1;width:100%;min-height:50px;padding-inline:0;border:0;background:transparent;outline:0;box-shadow:none;font-size:1.0625rem}
.finder-input-wrap input::-webkit-search-cancel-button{display:none}
#finder-status{flex:none;font-size:.7813rem;font-weight:450;color:var(--muted)}#finder-status:empty{display:none}
#finder-results{display:grid;align-content:start;grid-auto-rows:max-content;gap:10px;min-height:0;overflow-y:auto;overscroll-behavior:contain;scroll-padding:6px;padding:0 0 12px}
.finder-group{display:grid;grid-auto-rows:max-content}
.finder-label{padding:6px 20px;font-size:.7188rem;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:var(--muted)}
.finder-result{display:grid;grid-template-columns:34px minmax(0,1fr) auto;align-items:center;gap:var(--s3);width:100%;min-height:52px;padding:7px 20px;border:0;border-radius:0;background:transparent;text-align:left;font-weight:400}
.finder-result[aria-selected=true]{background:var(--soft);box-shadow:inset 3px 0 0 var(--accent)}
.finder-result__icon{display:grid;place-items:center;width:34px;height:34px;border-radius:10px;background:var(--wash);color:var(--muted)}
.finder-result__icon .ui-icon{width:16px;height:16px}
.finder-result[aria-selected=true] .finder-result__icon{background:var(--paper);color:var(--accent)}
.finder-result kbd{visibility:hidden}.finder-result[aria-selected=true] kbd{visibility:visible}
.finder-result__copy{display:grid;gap:1px;min-width:0}
.finder-result__copy strong{font-size:.9063rem;font-weight:650;overflow-wrap:anywhere}
.finder-result__copy small{font-size:.7813rem;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.finder-result mark{background:var(--warnsoft);color:inherit;border-radius:4px;box-shadow:0 0 0 2px var(--warnsoft)}
.finder-empty{padding:18px 20px}
.finder-hint{display:flex;align-items:center;flex-wrap:wrap;gap:6px;padding:10px 20px;border-top:1px solid var(--line);background:var(--wash);font-size:.7813rem;color:var(--muted)}
.finder-hint kbd+kbd{margin-left:-2px}.finder-hint kbd:nth-of-type(n+3){margin-left:10px}.finder-scope{margin-left:auto}
@media(max-width:680px),(max-height:600px){
 #finder[open]{margin-top:max(12px,env(safe-area-inset-top))}
 #finder-form{max-height:88dvh}
 .finder-hint,.finder-result kbd{display:none}
 .finder-heading{padding:14px 16px 10px}.finder-input-wrap{margin-inline:16px;padding-inline:12px}
 .finder-label,.finder-result,.finder-empty{padding-inline:16px}
 #finder-status{max-width:32%;line-height:1.25;text-align:right}
}
@media(max-height:460px){.finder-heading{padding-block:6px}.finder-heading h2{font-size:1rem}.finder-input-wrap{min-height:46px;margin-bottom:6px}}
`
