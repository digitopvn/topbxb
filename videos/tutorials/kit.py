"""Shared engine for the TOPBXB tutorial videos (light bento look).

A video is one Python file in videos/ that defines VIDEO. See videos/README.md.
Usage: python3 -B kit.py videos/<file>.py [--sheet] [--render] [--transcribe]
"""
import hashlib, json, pathlib, re, runpy, shutil, subprocess, sys, tempfile

ROOT = pathlib.Path(__file__).parent.resolve()
ASSETS = ROOT / "assets"
VOICE_CACHE = ROOT / "voice"
HF = ["npx", "-y", "hyperframes@0.8.77"]
GATE = ["ak", "host", "gate", "--"]
MODEL, VOICE = "gemini-3.8-flash-tts", "Kore"
STYLE = "Giọng nữ tiếng Việt chuẩn, thân thiện, rõ ràng, nhịp vừa phải như người hướng dẫn đồng nghiệp"
LEAD, TAIL = 0.45, 0.9

RANGES = {
    "latin": "U+0000-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2000-206F,U+2122,U+2191,U+2193,U+2212",
    "vietnamese": "U+0102-0103,U+0110-0111,U+0128-0129,U+0168-0169,U+01A0-01A1,U+01AF-01B0,U+0300-0301,U+0303-0304,U+0308-0309,U+0323,U+1EA0-1EF9,U+20AB",
}
FACE = "".join(
    f'@font-face{{font-family:"Be Vietnam Pro";font-weight:{w};font-display:block;'
    f'src:url("assets/{s}-{w}.woff2") format("woff2");unicode-range:{RANGES[s]}}}'
    for w in (400, 500, 600, 700, 800) for s in RANGES)

CSS = """
*{box-sizing:border-box}html,body{margin:0}
#root{position:relative;width:1920px;height:1080px;overflow:hidden;font-family:"Be Vietnam Pro",sans-serif;color:#10201a;background:#eef3f0 url("assets/bg.png")}
.abs{position:absolute}.draw{stroke-dasharray:1;stroke-dashoffset:1}
.scene{position:absolute;left:0;top:0;width:1920px;height:1080px;opacity:0;visibility:hidden}
#top{position:absolute;left:96px;top:42px;width:1728px;height:68px;display:flex;align-items:center;justify-content:space-between;z-index:5}
.brand{display:flex;align-items:center;gap:18px;font-size:34px;font-weight:800;letter-spacing:-.01em}
.mark{width:60px;height:60px;border-radius:17px;background:#076b4d;color:#fff;display:flex;align-items:center;justify-content:center;font-size:32px}
.org{font-size:24px;font-weight:600;color:#42564c;background:#fff;border:1px solid #dbe6e0;border-radius:999px;padding:9px 22px;margin-left:6px}
.steps{display:flex;gap:14px}.step{position:relative;min-width:236px;background:#fff;border:1px solid #dbe6e0;border-radius:16px;padding:13px 20px 17px;font-size:25px;font-weight:700;color:#3f5349;white-space:nowrap}
.step i{position:absolute;left:20px;right:20px;bottom:8px;height:5px;border-radius:3px;background:#076b4d;transform-origin:0 50%}
h1.head{position:absolute;left:96px;top:146px;margin:0;font-size:68px;line-height:1.35;font-weight:800;letter-spacing:-.03em;white-space:nowrap}
.tile{position:absolute;background:#fff;border:1px solid #dbe6e0;border-radius:32px;box-shadow:0 2px 4px rgba(16,32,26,.04),0 24px 56px rgba(16,32,26,.10);padding:40px 48px;overflow:hidden}
.tile.dark{background:#11362a;border-color:#11362a;color:#fff}.tile.green{background:#076b4d;border-color:#076b4d;color:#fff}
.row{display:flex;align-items:center}.between{justify-content:space-between}.col{display:flex;flex-direction:column}
.eyebrow{font-size:32px;font-weight:700}.title{font-size:76px;font-weight:800;letter-spacing:-.025em;line-height:1.3}
.big{font-size:52px;font-weight:800;line-height:1.4}.text{font-size:36px;font-weight:600;line-height:1.5}.small{font-size:28px;color:#42564c;font-weight:600}
.dark .small,.green .small{color:#bfe3d4}
.num{font-size:112px;font-weight:800;color:#076b4d;line-height:1.25;letter-spacing:-.03em}
.pill{display:inline-block;font-size:28px;font-weight:700;border-radius:999px;padding:10px 26px;background:#eef3f0;color:#2c3f36;white-space:nowrap}
.pill.amber{background:#ffcb7e;color:#33230a}.pill.mint{background:#79dfb6;color:#06231a}.pill.green{background:#076b4d;color:#fff}.pill.red{background:#ffe0dd;color:#8c1d14}
.btn{display:inline-block;font-size:36px;font-weight:700;border-radius:20px;padding:22px 42px;background:#076b4d;color:#fff;white-space:nowrap}
.btn.mint{background:#79dfb6;color:#06231a}.btn.ghost{background:#eef3f0;color:#10201a;border:2px solid #dbe6e0}
.field{font-size:36px;font-weight:600;border:3px solid #cddbd4;border-radius:20px;padding:22px 30px;background:#fff;color:#10201a;min-height:104px;white-space:nowrap;overflow:hidden}
.label{font-size:28px;font-weight:700;color:#42564c;margin-bottom:12px}
.track{height:24px;border-radius:12px;background:#e1ebe6;overflow:hidden}.track i{display:block;height:100%;width:100%;background:#076b4d;transform-origin:0 50%}
.item{position:relative;display:flex;gap:28px;align-items:center;min-height:108px;border-bottom:2px solid #e4ece8;font-size:38px;font-weight:700}
.box{position:relative;width:62px;height:62px;border-radius:17px;border:4px solid #8fa99d;flex:none;background:#fff}
.avatar{width:72px;height:72px;border-radius:50%;background:#cfe5da;color:#0b4b37;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:800;flex:none}
/* chat window: every Dewee video uses these */
.chat{position:absolute;background:#fff;border:1px solid #dbe6e0;border-radius:36px;box-shadow:0 24px 56px rgba(16,32,26,.12);overflow:hidden;display:flex;flex-direction:column}
.chat-bar{display:flex;align-items:center;gap:20px;height:108px;flex:none;padding:0 34px;border-bottom:2px solid #e4ece8;font-size:32px;font-weight:800}
.chat-bar .avatar{width:64px;height:64px;background:#076b4d;color:#fff}
.chat-body{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:flex-end;gap:18px;padding:26px 34px;background:#f7faf8;overflow:hidden}
.msg{max-width:78%;font-size:31px;font-weight:600;line-height:1.5;padding:18px 28px;border-radius:28px;background:#fff;border:2px solid #e1ebe6;align-self:flex-start;border-bottom-left-radius:8px}
.msg.me{align-self:flex-end;background:#076b4d;border-color:#076b4d;color:#fff;border-bottom-left-radius:28px;border-bottom-right-radius:8px}
.composer{height:100px;flex:none;border-top:2px solid #e4ece8;display:flex;align-items:center;padding:0 34px;font-size:29px;font-weight:600;color:#5c7267}
#cap{position:absolute;left:130px;top:948px;width:1660px;height:96px;z-index:30}
.cap{position:absolute;left:0;top:0;width:1660px;display:flex;justify-content:center;opacity:0}
.cap span{font-size:40px;font-weight:700;background:#fff;border:1px solid #dbe6e0;border-radius:22px;padding:14px 38px;box-shadow:0 14px 36px rgba(16,32,26,.14);color:#66776f;white-space:nowrap}
.cap em{font-style:normal}
#cursor{position:absolute;left:0;top:0;z-index:40;opacity:0}
.ripple{position:absolute;width:110px;height:110px;margin:-55px;border-radius:50%;border:6px solid #2bb78a;opacity:0;z-index:39}
#end{position:absolute;left:0;top:0;width:1920px;height:1080px;background:#0f2f24;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:40px;z-index:20;opacity:0;visibility:hidden}
#end .mark{width:112px;height:112px;border-radius:30px;font-size:60px;background:#79dfb6;color:#06231a}
#end .h{font-size:76px;font-weight:800;letter-spacing:-.025em;line-height:1.4;max-width:1600px;text-align:center}
#end .url{font-size:40px;font-weight:700;color:#06231a;background:#79dfb6;border-radius:999px;padding:18px 48px}
"""

CHECK = '<svg viewBox="0 0 40 40" style="position:absolute;left:-4px;top:-4px;width:62px;height:62px"><path class="tick draw" pathLength="1" d="M9 21 L17 29 L32 12" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>'

CURSOR = ('<svg id="cursor" data-layout-allow-overlap viewBox="0 0 32 40" width="58" height="72">'
          '<path d="M3 2 L3 30 L11 23 L17 37 L23 34 L17 21 L28 21 Z" fill="#10201a" stroke="#fff" stroke-width="2.6" stroke-linejoin="round"/></svg>')

JS = """
const tl=gsap.timeline({paused:true});window.__timelines={main:tl};
const $=(s)=>document.querySelector(s),$$=(s)=>Array.from(document.querySelectorAll(s));
// every [data-t] is measured once, before any tween offsets it
const R=$("#root").getBoundingClientRect(),BOX={};
$$("[data-t]").forEach(e=>{const r=e.getBoundingClientRect();BOX[e.dataset.t]={x:r.left-R.left,y:r.top-R.top,w:r.width,h:r.height}});
const at=(k,fx=.8,fy=.68)=>{if(!BOX[k])throw new Error("no data-t "+k);return[BOX[k].x+BOX[k].w*fx,BOX[k].y+BOX[k].h*fy]};
const move=(p,t,d=.8)=>{tl.to("#cursor",{x:p[0],duration:d,ease:"power2.inOut"},t);tl.to("#cursor",{y:p[1],duration:d,ease:"power3.out"},t)};
const cursorIn=(t,x=1560,y=1000)=>{tl.set("#cursor",{x,y},t);tl.to("#cursor",{autoAlpha:1,duration:.2},t)};
const cursorOut=(t)=>tl.to("#cursor",{autoAlpha:0,duration:.2},t);
const click=(p,t,el)=>{const r=document.createElement("div");r.className="ripple";r.style.left=p[0]+"px";r.style.top=p[1]+"px";$("#root").append(r);
 tl.fromTo(r,{autoAlpha:1,scale:.25},{autoAlpha:0,scale:1.4,duration:.5,ease:"power2.out",immediateRender:false},t);
 tl.to("#cursor",{scale:.84,duration:.08},t);tl.to("#cursor",{scale:1,duration:.2,ease:"back.out(3)"},t+.08);
 if(el){tl.to(el,{scale:.94,duration:.08},t);tl.to(el,{scale:1,duration:.35,ease:"back.out(3)"},t+.08)}};
const inUp=(e,t,o={})=>tl.fromTo(e,{autoAlpha:0,y:o.y??36},{autoAlpha:1,y:0,duration:o.d??.55,ease:"power3.out",stagger:o.s??0},t);
const inX=(e,t,o={})=>tl.fromTo(e,{autoAlpha:0,x:o.x??100},{autoAlpha:1,x:0,duration:o.d??.6,ease:"expo.out",stagger:o.s??0},t);
const pop=(e,t,o={})=>tl.fromTo(e,{autoAlpha:0,scale:o.from??.7},{autoAlpha:1,scale:1,duration:o.d??.45,ease:"back.out(2)",stagger:o.s??0},t);
const out=(e,t,o={})=>tl.to(e,{autoAlpha:0,y:o.y??-18,duration:o.d??.22,ease:"power2.in",stagger:o.s??0},t);
const ring=(e,t)=>tl.to(e,{boxShadow:"0 0 0 7px #3fbf93,0 30px 70px rgba(16,32,26,.22)",duration:.35},t);
const dim=(e,t,o=.45)=>tl.to(e,{opacity:o,duration:.4},t);
// type text into an element, character by character
const type=(sel,text,t,d)=>{const el=$(sel),n={v:0};d=d??Math.min(1.8,text.length*.045);
 tl.to(n,{v:text.length,duration:d,ease:"none",onUpdate:()=>el.textContent=text.slice(0,Math.round(n.v))},t)};
// a chat bubble rises into place (earlier bubbles stay where the layout put them)
const bubble=(e,t)=>tl.fromTo(e,{autoAlpha:0,y:30,scale:.94},{autoAlpha:1,y:0,scale:1,duration:.4,ease:"back.out(1.6)"},t);
const tick=(box,t)=>{tl.to(box,{backgroundColor:"#076b4d",borderColor:"#076b4d",duration:.15},t);tl.to(box+" .tick",{strokeDashoffset:0,duration:.35,ease:"power2.out"},t+.05)};
const bar=(e,from,to,t,d=1)=>tl.fromTo(e,{scaleX:from},{scaleX:to,duration:d,ease:"power2.inOut",immediateRender:false},t);
"""

PAGE = """<!DOCTYPE html>
<html lang="vi" data-resolution="landscape" data-ratio="16x9"><head><meta charset="UTF-8"><meta name="viewport" content="width=1920, height=1080">
<title>{title}</title><script src="https://cdn.jsdelivr.net/npm/gsap@3.14.2/dist/gsap.min.js"></script>
<style>{face}{css}{own}</style></head><body>
<div id="root" data-composition-id="main" data-start="0" data-duration="{dur}" data-width="1920" data-height="1080">
<div id="top"><div class="brand"><span class="mark">T</span>TOPBXB<span class="org">{org}</span></div><div class="steps">{steps}</div></div>
{sections}
{end}
<div id="cap">{caps}</div>
{cursor}
<audio id="mix" src="assets/mix.m4a" data-start="0" data-duration="{dur}" data-track-index="10" data-volume="1"></audio>
</div>
<script>(()=>{{
{js}
{body}
tl.set({{}},{{}},{dur});
}})();</script></body></html>
"""


def run(cmd, **kw):
    return subprocess.run([str(c) for c in cmd], check=True, capture_output=True, text=True, **kw)


def ff(*args):
    run(["ffmpeg", "-v", "error", "-y", *args])


def duration(path):
    return float(run(["ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", path]).stdout)


def speak(text):
    """One cached TTS take per scene text."""
    VOICE_CACHE.mkdir(exist_ok=True)
    out = VOICE_CACHE / (hashlib.sha1(f"{MODEL}|{VOICE}|{STYLE}|{text}".encode()).hexdigest()[:16] + ".wav")
    if not out.exists():
        with tempfile.TemporaryDirectory() as tmp:
            run(["multix", "gemini", "generate-speech", "--model", MODEL, "--voice", VOICE, "--style", STYLE,
                 "--text", text, "--output", out], cwd=tmp, timeout=240)
    return out


def phrase_windows(wav, phrases, total):
    """Phrase start/end inside a take, split at its longest pauses."""
    log = subprocess.run(["ffmpeg", "-hide_banner", "-i", str(wav), "-af", "silencedetect=noise=-35dB:d=0.12", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    gaps = [(float(a), float(b)) for a, b in zip(re.findall(r"silence_start: ([\d.]+)", log), re.findall(r"silence_end: ([\d.]+)", log))]
    gaps = [g for g in gaps if g[0] > 0.2 and g[1] < total - 0.15]
    chars = [len(p) for p in phrases]
    cuts = []
    # for each expected boundary take the pause nearest to its share of the text, favouring long pauses
    for i in range(1, len(phrases)):
        guess = total * sum(chars[:i]) / sum(chars)
        free = [g for g in gaps if g not in cuts and (not cuts or g[0] > cuts[-1][1])]
        good = [g for g in free if abs((g[0] + g[1]) / 2 - guess) < 1.3]
        cuts.append(max(good, key=lambda g: (g[1] - g[0]) - 0.25 * abs((g[0] + g[1]) / 2 - guess)) if good else (guess, guess))
    edges = [0.0] + [x for g in cuts for x in g] + [total]
    return [(edges[2 * i], edges[2 * i + 1]) for i in range(len(phrases))]


def plan(video):
    t, scenes = 0.0, []
    for sc in video["scenes"]:
        wav = speak(" ".join(sc["phrases"]))
        d = duration(wav)
        lead = sc.get("lead", LEAD)
        length = max(sc.get("min", 0), lead + d + sc.get("tail", TAIL))
        length = round(length * 30) / 30
        ph = [(round(t + lead + a, 3), round(t + lead + b, 3)) for a, b in phrase_windows(wav, sc["phrases"], d)]
        scenes.append({**sc, "S": round(t, 3), "E": round(t + length, 3), "wav": wav, "vo_at": t + lead, "P": ph})
        t += length
    return scenes, round(t, 3)


def cue_time(sc, spec):
    phrase, offset = spec
    return round(sc["P"][phrase][0] + offset, 3)


def build(video, scenes, total):
    d = ROOT / "build" / video["file"]
    shutil.rmtree(d, ignore_errors=True)
    shutil.copytree(ASSETS, d / "assets", ignore=shutil.ignore_patterns("*.mp3", "*.wav", "*.json"))
    shutil.copy(ASSETS / "hyperframes.json", d / "hyperframes.json")
    steps = "".join(f'<div class="step">{i + 1} · {s}<i></i></div>' for i, s in enumerate(video["steps"]))
    sections, caps, body = [], [], ['gsap.set(".step i",{scaleX:0});', 'inUp("#top",0,{y:-30});']
    all_phr = [(a, b, text) for sc in scenes for (a, b), text in zip(sc["P"], sc["phrases"])]
    for i, (a, b, text) in enumerate(all_phr):
        caps.append('<div class="cap"><span>' + " ".join(f"<em>{w}</em>" for w in text.split()) + "</span></div>")
        if len(text) > 66:
            print(f"WARN caption too long ({len(text)}): {text}")
    for i, sc in enumerate(scenes):
        head = f'<h1 class="head">{sc["title"]}</h1>' if sc.get("title") else ""
        sections.append(f'<section class="scene" id="{sc["id"]}">{head}{sc.get("html", "")}</section>')
        sid, S, E, last = "#" + sc["id"], sc["S"], sc["E"], i == len(scenes) - 1
        body.append(f'tl.set("{sid}",{{autoAlpha:1}},{S});')
        if head:
            body.append(f'inUp("{sid} h1.head",{round(S + .05, 3)},{{y:30,d:.45}});')
        if not sc.get("own_entrance"):
            body.append(f'tl.fromTo("{sid}>:not(h1)",{{autoAlpha:0,y:50,scale:.97}},{{autoAlpha:1,y:0,scale:1,duration:.55,ease:"expo.out",stagger:.08}},{round(S + .08, 3)});')
        if not last:
            body.append(f'tl.to("{sid}",{{autoAlpha:0,duration:.22,ease:"power2.in"}},{round(E - .22, 3)});cursorOut({round(E - .3, 3)});')
        cues = {name: cue_time(sc, spec[1:]) for name, spec in sc.get("cues", {}).items()}
        body.append(f'{{const S={S},E={E},P={json.dumps([p[0] for p in sc["P"]])},Q={json.dumps([p[1] for p in sc["P"]])},C={json.dumps(cues)};\n{sc.get("js", "")}\n}}')
    for i, step in enumerate(range(len(video["steps"]))):
        mine = [s for s in scenes if s.get("step") == step]
        if mine:
            a, b = mine[0]["S"], mine[-1]["E"]
            body.append(f'tl.to($$(".step i")[{i}],{{scaleX:1,duration:{round(b - a - .2, 3)},ease:"none"}},{a});')
    end_html = ""
    if video.get("end"):
        e, last = video["end"], scenes[-1]
        t = cue_time(last, e.get("at", (len(last["phrases"]) - 1, 0.0)))
        end_html = f'<div id="end" data-layout-allow-overlap><span class="mark">T</span><div class="h">{e["headline"]}</div><span class="url">{e["url"]}</span></div>'
        body.append(f'cursorOut({t});tl.fromTo("#end",{{autoAlpha:1,clipPath:"circle(0% at 50% 50%)"}},{{autoAlpha:1,clipPath:"circle(75% at 50% 50%)",duration:.7,ease:"expo.inOut",immediateRender:false}},{t});')
        body.append(f'tl.fromTo("#end>*",{{autoAlpha:0,y:44}},{{autoAlpha:1,y:0,duration:.6,ease:"power3.out",stagger:.14}},{round(t + .35, 3)});')
        body.append(f'tl.set(["#top","#{last["id"]}"],{{autoAlpha:0}},{round(t + .75, 3)});')
    body.append("const CAPS=" + json.dumps([{"a": a, "b": b} for a, b, _ in all_phr]) + """;
CAPS.forEach((c,i)=>{const el=$$(".cap")[i],words=Array.from(el.querySelectorAll("em"));
 tl.fromTo(el,{autoAlpha:0,y:16},{autoAlpha:1,y:0,duration:.18},Math.max(0,c.a-.08));
 const next=CAPS[i+1],off=Math.min(next?next.a-.14:1e9,c.b+.7);tl.to(el,{autoAlpha:0,duration:.12},off);
 const total=words.reduce((s,w)=>s+w.textContent.length+1,0);let t=c.a;
 words.forEach(w=>{tl.to(w,{color:"#10201a",duration:.08},t);t+=(c.b-c.a)*(w.textContent.length+1)/total})});""")
    (d / "index.html").write_text(PAGE.format(
        title=video["file"], face=FACE, css=CSS, own=video.get("css", ""), dur=total, org=video.get("org", "DIGITOP"),
        steps=steps, sections="\n".join(sections), end=end_html, caps="".join(caps), cursor=CURSOR, js=JS, body="\n".join(body)))
    mix(d / "assets/mix.m4a", scenes, total)
    return d


def mix(out, scenes, total):
    cues = [("whoosh", max(0, sc["S"] - 0.15)) for sc in scenes[1:]]
    for sc in scenes:
        for spec in sc.get("cues", {}).values():
            if spec[0]:
                cues.append((spec[0], cue_time(sc, spec[1:])))
    inputs, chains, voices, fx = [], [], [], []
    for i, sc in enumerate(scenes):
        inputs += ["-i", sc["wav"]]
        chains.append(f"[{i}]aresample=48000,aformat=channel_layouts=stereo,adelay={int(sc['vo_at'] * 1000)}:all=1[v{i}]")
        voices.append(f"[v{i}]")
    n = len(scenes)
    for j, (name, t) in enumerate(cues):
        inputs += ["-i", ASSETS / f"{name}.wav"]
        chains.append(f"[{n + j}]aresample=48000,aformat=channel_layouts=stereo,adelay={int(t * 1000)}:all=1[s{j}]")
        fx.append(f"[s{j}]")
    m = n + len(cues)
    inputs += ["-stream_loop", "-1", "-i", ASSETS / "music.mp3"]
    graph = ";".join(chains) + (
        f";{''.join(voices)}amix=inputs={n}:normalize=0,apad=whole_dur={total},asplit=2[voice][key]"
        f";[{m}]atrim=0:{total},aresample=48000,aformat=channel_layouts=stereo,loudnorm=I=-25:TP=-3,aresample=48000,afade=t=in:d=0.6,afade=t=out:st={total - 1.8}:d=1.8[mus]"
        f";[mus][key]sidechaincompress=threshold=0.03:ratio=4:attack=20:release=350[duck]"
        f";[voice][duck]{''.join(fx)}amix=inputs={2 + len(fx)}:normalize=0:duration=longest,atrim=0:{total}[raw]")
    raw = out.with_suffix(".wav")
    ff(*inputs, "-filter_complex", graph, "-map", "[raw]", "-ar", "48000", raw)
    log = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(raw), "-af", "ebur128=framelog=quiet", "-f", "null", "-"],
                         capture_output=True, text=True).stderr
    gain = -14 - float(re.findall(r"I:\s+(-?[\d.]+) LUFS", log)[-1])
    ff("-i", raw, "-af", f"volume={gain:.2f}dB,alimiter=limit=0.84:level=false,aresample=48000", "-c:a", "aac", "-b:a", "192k", out)
    raw.unlink()


def sheet(video, d, scenes):
    times = sorted({round((a + b) / 2 + 0.25, 2) for sc in scenes for a, b in sc["P"]} | {round(scenes[-1]["E"] - 0.2, 2)})
    shutil.rmtree(d / "snapshots", ignore_errors=True)
    run(GATE + HF + ["snapshot", d, "--at", ",".join(map(str, times))], timeout=900)
    from PIL import Image, ImageDraw
    files = sorted((d / "snapshots").glob("frame-*.png"), key=lambda p: int(p.name.split("-")[1]))
    w, h = 480, 270
    canvas = Image.new("RGB", (w * 3 + 20, (h + 10) * ((len(files) + 2) // 3)), "red")
    for i, p in enumerate(files):
        im = Image.open(p).convert("RGB").resize((w, h))
        ImageDraw.Draw(im).text((6, h - 16), p.stem.split("at-")[-1], fill="red")
        canvas.paste(im, ((w + 10) * (i % 3), (h + 10) * (i // 3)))
    out = ROOT / "build" / f"{video['file']}-sheet.jpg"
    canvas.save(out, quality=85)
    print("sheet", out)


def main():
    video = runpy.run_path(sys.argv[1])["VIDEO"]
    scenes, total = plan(video)
    d = build(video, scenes, total)
    print(f"{video['file']}: {total}s")
    for sc in scenes:
        print(f"  {sc['id']} {sc['S']}-{sc['E']} phrases {[p[0] for p in sc['P']]}")
    res = subprocess.run(HF + ["check", str(d)], capture_output=True, text=True, timeout=900)
    text = res.stdout + res.stderr
    for line in text.splitlines():
        if re.search(r"✗|⚠|error\(s\)|Check (passed|failed)", line):
            print(line.strip()[:220])
    if "Check passed" not in text:
        sys.exit("check failed")
    if "--sheet" in sys.argv:
        sheet(video, d, scenes)
    if "--render" in sys.argv:
        (ROOT / "renders").mkdir(exist_ok=True)
        mp4 = ROOT / "renders" / f"{video['file']}.mp4"
        run(GATE + HF + ["render", d, "--output", mp4, "--fps", "30", "--quality", "high"], timeout=3600)
        log = subprocess.run(["ffmpeg", "-hide_banner", "-nostats", "-i", str(mp4), "-af", "ebur128=peak=true:framelog=quiet", "-vf", "blackdetect=d=0.2", "-f", "null", "-"],
                             capture_output=True, text=True).stderr
        print("render", mp4, f"{duration(mp4):.1f}s", "LUFS", re.findall(r"I:\s+(-?[\d.]+) LUFS", log)[-1],
              "peak", re.findall(r"Peak:\s+(-?[\d.]+) dBFS", log)[-1], "black", re.findall(r"black_start:[\d.]+", log))
        if "--transcribe" in sys.argv:
            with tempfile.TemporaryDirectory() as tmp:
                ff("-i", mp4, "-vn", "-ac", "1", f"{tmp}/a.mp3")
                run(["multix", "gemini", "transcribe", "--files", f"{tmp}/a.mp3", "--output", f"{tmp}/t.md"], cwd=tmp, timeout=600)
                print(pathlib.Path(f"{tmp}/t.md").read_text())


if __name__ == "__main__":
    main()
