# Writing a video for kit.py

One file `videos/<id>-<slug>.py` defines `VIDEO`. Build and check it with
`python3 -B kit.py videos/<file>.py --sheet`, then `--render --transcribe`.
Do not edit `kit.py` or `assets/`; add per-video CSS in `VIDEO["css"]`.

```python
VIDEO = {
  "file": "a1-vao-topbxb",              # output name
  "org": "DIGITOP",                     # chip next to the logo
  "steps": ["Đăng nhập", "Chọn công ty", "Bắt đầu"],   # 3 or 4 short labels in the top bar
  "css": "",                            # extra rules; prefix ids with the scene id
  "end": {"headline": "...", "url": "topbxb.digitop.vn/login"},  # full-screen card, appears at the last phrase of the last scene (override: "at": (phrase, offset))
  "scenes": [
    {
      "id": "s1", "step": 0,            # step = which top-bar segment this scene belongs to
      "title": "Headline at top left",  # short, at most ~30 characters
      "phrases": ["Câu một,", "vế hai."],   # voice and captions; one TTS take per scene; each phrase <= 66 characters
      "html": '<div class="tile" data-t="s1card" style="left:96px;top:264px;width:1100px;height:644px">...</div>',
      "cues": {"tap": ("click", 1, 0.3)},   # name: (sfx "click"|"done"|"" , phrase index, offset s); exposed as C.tap
      "js": 'cursorIn(S+.5); move(at("s1btn"), P[1]-.6); click(at("s1btn"), C.tap, "#s1btn");',
      # optional: "tail": 1.2 (seconds after the voice), "min": 6, "own_entrance": True
    },
  ],
}
```

## Canvas
1920x1080. Top bar y 42-110 and headline y 146-240 are drawn by the kit.
Scene content lives in x 96-1824, y 264-908. Captions own y 940-1044; nothing
else may enter that band. Children of a scene section (except the headline)
rise in automatically unless `own_entrance` is set.

## JS available inside `js`
Times: `S`, `E` (scene start/end), `P[i]`, `Q[i]` (phrase i start/end), `C.name` (cue).
Never use a time before `S` or after `E-.3`. Every reveal should land on the
phrase that names it.

- `cursorIn(t,x,y)`, `move(at(k,fx,fy), t, d)`, `click(at(k), t, "#el")`, `cursorOut(t)`.
  `at(k)` needs `data-t="k"` on an element (unique across the video). It is
  measured before any tween, so it is the element's resting place.
- `inUp(sel,t,{y,d,s})`, `inX`, `pop`, `out(sel,t)`, `ring(sel,t)`, `dim(sel,t,opacity)`.
- `type("#el", "text", t, dur)` types text into an element (leave it empty in html).
- `bubble("#msg", t)` for chat messages. `tick("#box", t)` ticks a `.box` that
  contains the `CHECK` svg (copy the svg from kit.py's CHECK constant).
- `bar("#id i", from, to, t, d)` for `.track i`.
- `tl` is the GSAP timeline for anything else. Seek-safe only: no CSS
  animations, no Date, no Math.random, no CSS `transform` on an element GSAP scales
  (use `gsap.set` for its initial state).

## CSS components
`.tile(.dark|.green)`, `.pill(.amber|.mint|.green|.red)`, `.btn(.mint|.ghost)`,
`.field`, `.label`, `.track > i`, `.item`, `.box`, `.avatar`, `.eyebrow`, `.title`,
`.big`, `.text`, `.small`, `.num`, `.row`, `.col`, `.between`, and the chat window:

```html
<div class="chat" style="left:96px;top:264px;width:900px;height:644px">
  <div class="chat-bar"><span class="avatar">D</span>Dewee<span class="pill">Tin riêng · Discord</span></div>
  <div class="chat-body"><div class="msg me" id="m1">...</div><div class="msg" id="m2">...</div></div>
  <div class="composer">Nhắn cho Dewee</div>
</div>
```
`.chat-body` is bottom-aligned: hidden bubbles (before their `bubble()` time) still take their space.

## Quality bar (what the user approved)
Light bento: a few large tiles, big type (nothing under 26px), one focal point at
a time (dim or ring the rest), the pointer shows every action, something moves in
every phrase, no frame left empty, no framing held unchanged for more than ~8 s.
Vary layouts between neighbouring scenes. Do not draw over other text.
