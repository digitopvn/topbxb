export const helpStyles = String.raw`
/* First steps on Today: what is done, and the one step to take now. */
.start{grid-template-columns:minmax(0,1fr) minmax(0,1.5fr);gap:0;padding:0;overflow:clip}
.start-intro{position:relative;isolation:isolate;overflow:hidden;display:grid;align-content:start;gap:12px;padding:24px 26px;background:var(--soft)}
.start-intro:before,.start-intro:after{content:'';position:absolute;z-index:-1;border:1px solid color-mix(in srgb,var(--accent) 18%,transparent);border-radius:50%;pointer-events:none}
.start-intro:before{width:242px;height:242px;right:-70px;bottom:-110px}.start-intro:after{width:162px;height:162px;right:-30px;bottom:-70px}
.start-intro h2{font-size:1.375rem;font-weight:750;letter-spacing:-.02em}
.start-intro p{color:var(--ink);font-size:.875rem;max-width:46ch}
.start-intro .ui-actions{margin-inline:-12px}
.start-intro .ui-actions :is(a,button){padding-inline:12px;font-size:.875rem;color:var(--accent);background:transparent}
.start-count{display:flex;align-items:center;gap:14px;max-width:360px}
.start-count strong{font-size:.8438rem;white-space:nowrap}
.start-count .ui-bar{height:8px;background:color-mix(in srgb,var(--accent) 20%,transparent)}
.start-list{display:grid;align-content:center;margin:0;padding:10px;list-style:none}
.start-step+.start-step{border-top:1px solid var(--line)}
.start-line{display:flex;align-items:center;gap:14px;width:100%;min-height:52px;padding:8px 12px;border:0;border-radius:10px;background:transparent;text-align:left;font-size:.9063rem;font-weight:600}
.start-line>span:nth-child(2){flex:0 1 auto;min-width:0;overflow-wrap:anywhere}
.start-line .ui-step{flex:none;width:28px;height:28px}
.start-line>.ui-icon,.start-line>small{margin-left:auto}
.start-line>.ui-icon{width:17px;height:17px;color:var(--muted);transition:transform var(--time)}
.start-line[aria-expanded=true]>.ui-icon{transform:rotate(180deg)}
.start-line[aria-expanded=true] .ui-step{border-color:var(--accent);color:var(--accent)}
.start-step.done .start-line{color:var(--muted);font-weight:500}
.start-step.done .ui-step{background:var(--accent);border-color:var(--accent);color:var(--light)}
.start-step.done .ui-icon{width:14px;height:14px}
.start-more{display:grid;justify-items:start;gap:12px;padding:0 12px 16px 54px}
.start-more p{font-size:.875rem;max-width:60ch}
.start-ready{align-items:center}

/* The guide: a job per tile, then its steps with a picture beside each. */
.guide{display:grid;grid-template-columns:minmax(0,1fr);gap:20px}
.guide-search{max-width:420px}
.guide-grid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,300px),1fr));gap:14px}
.guide-tile{display:grid;grid-template-columns:auto minmax(0,1fr);align-content:start;gap:4px 16px;padding:18px;border:1px solid var(--line);border-radius:var(--radius);background:var(--paper);box-shadow:var(--shadow);color:var(--ink);
  transition:border-color var(--time),box-shadow var(--time)}
.guide-tile .ui-mark{align-self:start;width:44px;height:44px;border-radius:12px}.guide-tile .ui-mark .ui-icon{width:21px;height:21px}
.guide-tile-copy{display:grid;gap:4px;min-width:0}
.guide-tile strong{font-size:1rem;font-weight:700;line-height:1.35}
.guide-tile small{font-size:.8438rem;font-weight:450;line-height:1.5}
.guide-tile .guide-count{grid-column:2;margin-top:6px;color:var(--accent);font-size:.7813rem;font-weight:650}
@media(hover:hover){.guide-tile:hover{text-decoration:none;border-color:var(--accent);box-shadow:var(--shadow-focus)}}
.guide-none{display:grid;justify-items:start;gap:10px;grid-column:1/-1;padding:8px 0}
.guide-read{display:grid;grid-template-columns:minmax(0,1fr) minmax(240px,300px);gap:24px;align-items:start}
.guide-main,.guide-side,.guide-panel{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;min-width:0}
.guide-steps{display:grid;gap:14px;margin:0;padding:0;list-style:none;container:steps / inline-size}
.guide-step{display:grid;grid-template-columns:minmax(0,1fr);gap:16px;padding:20px;border:1px solid var(--line);border-radius:var(--radius);background:var(--paper);box-shadow:var(--shadow)}
.guide-copy{display:grid;grid-template-columns:auto minmax(0,1fr);gap:14px;align-content:start}
.guide-copy .ui-step{border-color:var(--accent);color:var(--accent)}
.guide-copy>div{display:grid;gap:5px;min-width:0}
.guide-copy :is(h2,h3){font-size:1.0625rem;font-weight:700;line-height:1.4;letter-spacing:-.01em}
.guide-copy p{font-size:.9063rem;line-height:1.6;max-width:56ch;text-wrap:pretty}
@container steps (min-width:680px){.guide-step{grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:24px;align-items:center}}
.guide-more{gap:2px}.guide-more h2{margin-bottom:6px;font-size:1.0625rem}
.guide-more a{gap:12px;padding:9px 10px;margin-inline:-10px;border-radius:10px;color:var(--ink);font-size:.875rem;font-weight:550;line-height:1.4}
.guide-more .ui-icon{width:18px;height:18px;color:var(--accent)}
@media(hover:hover){.guide-more a:hover{background:var(--wash);text-decoration:none}}
.guide-tips{display:grid;gap:10px;margin:0;padding-left:18px;font-size:.875rem;line-height:1.55}
.guide-tips li::marker{color:var(--accent)}
.guide-next{justify-content:space-between;padding:14px 20px;border:1px solid var(--line);border-radius:var(--radius);background:var(--paper)}
.guide-next .ui-two{color:var(--ink)}.guide-next strong{font-size:.8125rem;font-weight:500;color:var(--muted)}.guide-next small{font-size:.9688rem;font-weight:650;color:var(--ink)}
.guide-panel .guide-step{padding:16px;box-shadow:none}
.guide-panel .ui-actions{gap:10px}

/* Pictures use the workspace's own parts at a smaller size. They are never controls. */
.scene{display:grid;gap:12px;min-width:0;padding:20px;border-radius:14px;background:var(--wash);font-size:.8125rem;line-height:1.45;overflow:hidden;user-select:none;pointer-events:none}
.scene strong{font-weight:650}
.scene .day-check{width:25px;height:25px;margin:0}
.scene-paper,.scene-bar,.scene-search{display:grid;gap:10px;padding:14px;border:1px solid var(--line);border-radius:12px;background:var(--paper);box-shadow:var(--shadow);min-width:0}
.scene-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between}.scene-bar>strong{font-size:1.0625rem;overflow-wrap:normal}
.scene-search{display:flex;align-items:center;gap:10px;padding:10px 12px}.scene-search>.ui-icon:first-child{width:16px;height:16px;color:var(--muted)}.scene-search kbd{margin-left:auto}
.scene-line,.scene-row,.scene-pair,.scene-tabs,.scene-seg,.scene-tiles,.scene-lanes,.scene-week,.scene-toast{display:flex;align-items:center;flex-wrap:wrap;gap:12px;min-width:0}
.scene-row>.ui-two{flex:1 1 120px}.scene-row>b,.scene-line>b{white-space:nowrap}
.scene-pair>*{flex:1 1 110px}
.scene-button{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:36px;padding:0 13px;border:1px solid var(--line);border-radius:10px;background:var(--paper);font-weight:650;white-space:nowrap}
.scene-button .ui-icon{width:15px;height:15px}
.scene-button.primary{border-color:var(--accent);background:var(--accent);color:var(--light)}
.scene-button.bright{border-color:var(--heroaccent);background:var(--heroaccent);color:var(--heroon)}
.scene-button.tile{flex:1 1 84px;min-height:44px}.scene-button.tile.on{border-color:var(--accent);color:var(--accent)}
.scene-field{display:grid;gap:4px;min-width:0}.scene-field small{font-weight:600}
.scene-field>span{padding:7px 10px;border:1px solid var(--border);border-radius:9px;background:var(--paper);overflow-wrap:anywhere}
.scene-hero{display:grid;gap:9px;padding:16px;border-radius:14px;background:var(--hero);color:var(--heroink)}
.scene-hero>small{color:var(--heroaccent);font-weight:700}.scene-hero>strong{font-size:1.0625rem}
.scene-hero .ui-bar{flex:none;width:100%;background:color-mix(in srgb,var(--heroink) 18%,transparent)}.scene-hero .ui-bar>span{background:var(--heroaccent)}
.scene-hero .scene-button:not(.bright){border-color:color-mix(in srgb,var(--heroink) 30%,transparent);background:transparent}
.scene-seg{flex-wrap:nowrap;justify-self:start;gap:2px;padding:4px;border-radius:11px;background:var(--paper);max-width:100%}
.scene-seg>span{padding:7px 12px;border-radius:9px;color:var(--muted);font-weight:600}.scene-seg>.on{background:var(--soft);color:var(--accent)}
.scene-tabs{gap:4px 18px;border-bottom:1px solid var(--line)}.scene-tabs>span{padding:6px 0;color:var(--muted);font-weight:600}.scene-tabs>.on{color:var(--ink);box-shadow:inset 0 -2.5px 0 var(--accent)}
.scene-toast{gap:10px;padding:10px 14px;border-radius:12px;background:var(--hero);color:var(--heroink)}.scene-toast .ui-icon{width:16px;height:16px}.scene-toast b{margin-left:auto;padding:4px 10px;color:var(--heroaccent)}
.scene-week,.scene-lanes{flex-wrap:nowrap;align-items:stretch;gap:8px}.scene-week>div,.scene-lanes>div{flex:1;display:grid;align-content:start;gap:8px;min-width:0;padding:10px;border-radius:10px;background:var(--paper)}
.scene-week span{display:grid;place-items:center;height:32px;border-radius:8px;font-weight:650}.scene-week .blue{background:var(--infosoft);color:var(--info)}.scene-week .new{background:var(--soft);color:var(--accent)}
.scene-lanes span{min-height:40px;padding:10px;border:1px solid var(--line);border-radius:10px;font-weight:600}.scene-lanes .gone{border-style:dashed;border-color:var(--border)}
.scene-time{font-size:1.125rem;padding:4px 8px}
.scene-toggle{width:46px;height:26px;border-radius:999px;background:var(--border)}
.scene kbd{padding:3px 8px;border-radius:7px;background:var(--wash);font:inherit;font-weight:650}.scene-line>kbd{padding:6px 12px;background:var(--paper);border:1px solid var(--line)}
.hot{position:relative;outline:2.5px solid var(--focus);outline-offset:4px;border-radius:10px}
.scene .scene-tap{position:absolute;right:-9px;bottom:-13px;width:22px;height:22px;margin:0;fill:var(--ink);stroke:var(--paper);stroke-width:1.6;color:var(--paper)}

/* The tour lights one control and keeps its card beside it, or docked on a phone. */
dialog#tour,dialog#tour[open]{position:fixed;inset:0;width:100vw;max-width:none;height:100dvh;max-height:none;margin:0;padding:0;border:0;border-radius:0;background:transparent;box-shadow:none;overflow:hidden;animation:fade var(--time) ease-out}
#tour::backdrop{background:transparent;backdrop-filter:none}
.tour-spot{position:absolute;border-radius:14px;outline:3px solid var(--herowarn);box-shadow:0 0 0 200vmax var(--overlay);pointer-events:none;transition:left .2s ease-out,top .2s ease-out,width .2s ease-out,height .2s ease-out}
.tour-spot.none{outline-color:transparent}
.tour-card{position:absolute;display:grid;gap:16px;width:min(360px,calc(100vw - 24px));padding:20px;border:1px solid var(--line);border-radius:var(--radius);background:var(--paper);box-shadow:var(--elevation)}
.tour-copy{display:grid;gap:6px;padding-right:44px}
.tour-copy h2{font-size:1.125rem;font-weight:750;line-height:1.35}
.tour-copy p{font-size:.9063rem;line-height:1.55;color:var(--ink)}
.tour-skip{position:absolute;top:10px;right:10px;display:grid;place-items:center;width:var(--hit);padding:0;border:0;background:transparent;color:var(--muted)}
.tour-skip .ui-icon{width:17px;height:17px}
.tour-foot{display:flex;align-items:center;gap:8px}.tour-foot small{margin-right:auto;font-weight:650}
.tour-foot button{min-width:88px;font-size:.875rem}
#help-trigger{display:grid;place-items:center;flex:none;width:var(--hit);padding:0;color:var(--muted)}
@media(hover:hover){#help-trigger:hover{color:var(--ink)}}

@container day (max-width:820px){.start{grid-template-columns:minmax(0,1fr)}}
@media(max-width:1100px){.guide-read{grid-template-columns:minmax(0,1fr)}.guide .start,main>.start{grid-template-columns:minmax(0,1fr)}}
@media(max-width:880px){
 #help-trigger{display:none}
 .rail .nav-more-list>#nav-guide{grid-column:1/-1;min-height:0}
}
@media(max-width:680px){
 .start-intro{padding:18px}.start-list{padding:6px}.start-more{padding-left:12px}
 .guide-step{padding:16px}.scene{padding:16px 14px}
 .scene-tiles{gap:8px}.scene-button.tile{flex-direction:column;gap:3px;padding:8px 6px}
 .guide-tile{padding:16px}.guide-search{max-width:none}
}
@media(forced-colors:active){.hot,.tour-spot{outline-color:Highlight}.start-step.done .ui-step{forced-color-adjust:none;background:Highlight;color:HighlightText}}
`
