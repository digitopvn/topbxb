export const searchStyles = String.raw`
/* Quick finder: local destinations, authorized actions and server-filtered records. */
kbd{display:inline-flex;align-items:center;justify-content:center;min-width:24px;min-height:24px;padding:2px 6px;border:1px solid var(--line);border-bottom-color:var(--border);border-radius:6px;background:var(--paper);color:var(--muted);font-size:.7rem;font-family:inherit;line-height:1}
.sr-only{position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0}
#finder[open]{width:min(620px,calc(100vw - 32px));margin:12vh auto 0;padding:0;overflow:hidden}
#finder-form{display:grid;gap:var(--s4);padding:var(--s5)}
.finder-heading{display:flex;align-items:flex-start;justify-content:space-between;gap:var(--s4)}
.finder-heading h2{margin-top:var(--s1)}
#finder-close{width:44px;padding:0;border-color:transparent;background:transparent;color:var(--muted);font-size:1.6rem;line-height:1}
#finder-close:hover{background:var(--wash);color:var(--ink)}
.finder-input-wrap{position:relative;display:flex;align-items:center;gap:var(--s2);min-height:var(--hit);padding:0 var(--s3);border:1px solid var(--border);border-radius:var(--radius-sm);background:var(--base)}
.finder-input-wrap:focus-within{border-color:var(--accent);box-shadow:var(--shadow-focus)}
.finder-input-wrap svg{width:18px;height:18px;stroke:var(--muted);stroke-width:1.8;fill:none;flex:none}
.finder-input-wrap input{width:100%;min-height:42px;padding-inline:0;border:0;background:transparent;outline:0;box-shadow:none}
#finder-results:empty{display:none}
#finder-results{display:grid;gap:var(--s1);max-height:min(56dvh,430px);overflow-y:auto;padding:0 var(--s2)}
.finder-result{display:grid;grid-template-columns:32px minmax(0,1fr);align-items:center;gap:var(--s3);width:100%;padding:var(--s2) var(--s3);border-color:transparent;background:transparent;text-align:left;font-weight:400}
.finder-result:hover,.finder-result[aria-selected=true]{background:var(--soft);border-color:transparent;color:var(--ink)}
.finder-result__icon{display:grid;place-items:center;width:32px;height:32px;border-radius:8px;background:var(--wash);color:var(--accent);font-weight:700}
.finder-result__glyph{display:block;width:16px;height:16px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.finder-result__copy{display:grid;gap:2px;min-width:0}
.finder-result__copy strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:600}
.finder-result__copy small{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.finder-empty{padding:var(--s5) var(--s3);text-align:center;color:var(--muted)}
.finder-hint{display:flex;align-items:center;justify-content:flex-end;flex-wrap:wrap;gap:var(--s2);font-size:.72rem;color:var(--muted)}
@media(max-width:680px){#finder[open]{margin-top:8vh}#finder-form{padding:var(--s4)}.finder-hint{justify-content:center}}
`
