"""A2: today's work. Seven script beats in five scenes, so one tile can morph between states."""

CHECK = ('<svg viewBox="0 0 40 40" style="position:absolute;left:-4px;top:-4px;width:62px;height:62px">'
         '<path class="tick draw" pathLength="1" d="M9 21 L17 29 L32 12" fill="none" stroke="#fff" stroke-width="6" '
         'stroke-linecap="round" stroke-linejoin="round"/></svg>')

CSS = """
.pane{position:absolute;left:0;top:0;width:100%;height:100%;padding:40px 48px}
.hbtn{display:inline-block;font-size:34px;font-weight:700;border-radius:18px;padding:20px 36px;white-space:nowrap;background:rgba(255,255,255,.12);color:#fff}
.hbtn.main{background:#79dfb6;color:#06231a}
.dtrack{height:18px;border-radius:9px;background:rgba(255,255,255,.16);flex:1;overflow:hidden}.dtrack i{display:block;height:100%;background:#79dfb6;width:100%;transform-origin:0 50%}
.st{font-size:32px;font-weight:700;border-radius:18px;padding:18px 26px;background:#eef3f0;border:3px solid #dbe6e0;white-space:nowrap;position:relative}
.st b{position:absolute;left:-3px;top:-3px;right:-3px;bottom:-3px;border-radius:18px;background:#076b4d;color:#fff;display:flex;align-items:center;justify-content:center}
.st.warn b{background:#8c1d14}
.knob{position:absolute;left:-24px;top:-13px;width:48px;height:48px;border-radius:50%;background:#fff;border:8px solid #076b4d}
.toast{position:absolute;height:108px;border-radius:26px;background:#11362a;color:#fff;font-size:32px;font-weight:600;padding:0 24px 0 40px;display:flex;align-items:center;justify-content:space-between}
.toast span.u{font-size:32px;font-weight:800;color:#06231a;background:#79dfb6;border-radius:18px;padding:12px 30px}
.seg{position:absolute;display:flex;gap:10px;background:#eef3f0;border:2px solid #dbe6e0;border-radius:22px;padding:8px}
.seg span{position:relative;font-size:32px;font-weight:700;border-radius:16px;padding:12px 40px;white-space:nowrap}
.seg span b{position:absolute;left:0;top:0;right:0;bottom:0;border-radius:16px;background:#076b4d;color:#fff;display:flex;align-items:center;justify-content:center;opacity:0}
.line{display:flex;align-items:center;justify-content:space-between;height:112px;border-bottom:2px solid #e4ece8;font-size:36px;font-weight:700}
.line small{display:block;font-size:26px;color:#42564c;font-weight:600}
.colm{position:absolute;top:0;width:390px;height:440px;background:#f3f7f5;border-radius:24px;padding:22px}
.colm h3{margin:0 0 18px;font-size:30px}
.kard{background:#fff;border:2px solid #dbe6e0;border-radius:20px;padding:22px 24px;margin-bottom:16px;font-size:30px;font-weight:700;line-height:1.45}
.kard small{display:block;font-size:26px;color:#42564c;font-weight:600}
.day{position:absolute;top:0;font-size:28px;font-weight:700;color:#42564c;width:150px;text-align:center}
.plan{position:absolute;left:0;width:1632px;height:104px;border-top:2px solid #e4ece8;font-size:32px;font-weight:700;display:flex;align-items:center}
.plan small{display:block;font-size:26px;color:#42564c;font-weight:600}
.pbar{position:absolute;top:30px;height:44px;border-radius:14px;background:#076b4d;transform-origin:0 50%}
.mile{position:absolute;top:31px;font-size:30px;font-weight:700;color:#076b4d;white-space:nowrap}
.chip{display:inline-block;font-size:32px;font-weight:700;border-radius:999px;padding:16px 34px;border:3px solid #dbe6e0;background:#fff;white-space:nowrap;position:relative}
.chip b{position:absolute;left:-3px;top:-3px;right:-3px;bottom:-3px;border-radius:999px;background:#076b4d;color:#fff;display:flex;align-items:center;justify-content:center;opacity:0}
"""

# ---- beats 1 and 2: the next-up card
S1 = """
<div class="tile dark" id="s1hero" style="left:96px;top:264px;width:1100px;height:644px;display:flex;flex-direction:column;justify-content:space-between;padding:48px 56px">
 <div class="row between" style="height:58px"><span class="eyebrow">Việc tiếp theo</span><span class="pill amber" id="s1due">Đến hạn hôm nay</span></div>
 <div><div class="title" style="font-size:92px">Đặt in phông nền</div>
 <div class="small" style="font-size:34px;margin-top:14px">Tiệc cuối năm · Khách hàng Cửa hàng Hoa Mai</div></div>
 <div class="row" style="gap:26px"><div class="dtrack"><i style="transform:scaleX(0)"></i></div><span class="eyebrow">0%</span></div>
 <div class="row" style="gap:22px"><span class="hbtn main" id="s1go" data-t="s1go">Cập nhật tiến độ</span><span class="hbtn">Hoàn tất</span><span class="hbtn">Mở dự án</span></div>
</div>
<div class="tile" id="s1hello" style="left:1220px;top:264px;width:604px;height:300px">
 <div class="big">Chào buổi sáng, Lan.</div><div class="text" style="margin-top:20px">Hôm nay có <b style="color:#076b4d">3 việc đến hạn</b>.</div>
</div>
<div class="tile" id="s1agenda" style="left:1220px;top:588px;width:604px;height:320px">
 <div class="eyebrow">Lịch hôm nay</div>
 <div class="row" style="gap:28px;margin-top:40px"><span class="big" style="color:#076b4d">08:30</span><div><div class="text" style="font-size:32px">Bản tin việc riêng</div><div class="small" style="font-size:26px">Nhắc việc · theo lịch của bạn</div></div></div>
</div>
<div class="tile" id="s1today" style="left:1220px;top:264px;width:604px;height:310px">
 <span class="pill green">Hôm nay</span><div class="big" style="margin-top:36px">Đến hạn hôm nay</div><div class="small" style="margin-top:10px">việc giao cho bạn</div>
</div>
<div class="tile" id="s1late" style="left:1220px;top:598px;width:604px;height:310px">
 <span class="pill amber">Quá hạn</span><div class="big" style="margin-top:36px">Trễ 1 ngày</div><div class="small" style="margin-top:10px">vẫn nằm trên thẻ này</div>
</div>
"""
J1 = """
inUp("#s1hero",S+.15,{y:70,d:.7});inUp("#s1hero>*",S+.35,{y:24,s:.07,d:.4});
inUp("#s1hello",S+.3,{y:60});inUp("#s1agenda",S+.45,{y:60});
dim("#s1hello",P[1]);dim("#s1agenda",P[1]);ring("#s1hero",P[1]+.05);
tl.to("#s1hero .dtrack i",{opacity:.6,duration:.25,yoyo:true,repeat:3},P[1]+.2);
out("#s1hello",P[2]);out("#s1agenda",P[2]);
inX("#s1today",P[2]+.15);inX("#s1late",P[2]+.4);
pop("#s1due",P[3],{from:.8});ring("#s1today",P[3]);
tl.to("#s1due",{scale:1.12,duration:.25,yoyo:true,repeat:1},P[3]+.9);
dim("#s1today",P[4]-.2);dim("#s1late",P[4]-.2);
cursorIn(P[4]-.3);move(at("s1go",.7,.65),P[4]-.1,.8);tl.to("#s1go",{scale:1.06,duration:.2},P[4]+.6);
click(at("s1go",.7,.65),C.tap,"#s1go");
"""

# ---- beats 3 and 4: the editor, and what the card shows afterwards
S2 = """
<div class="tile" id="s2edit" style="left:96px;top:264px;width:1100px;height:644px;padding:34px 48px">
 <div class="big" style="line-height:1.35">Đặt in phông nền</div><div class="small" style="font-size:26px">Tiệc cuối năm · hạn hôm nay</div>
 <div class="row" style="gap:14px;margin-top:22px">
  <span class="st">Chưa bắt đầu<b id="s2todoon">Chưa bắt đầu</b></span><span class="st" id="s2doing" data-t="s2doing">Đang làm<b id="s2doingon">Đang làm</b></span><span class="st warn" id="s2stuck" data-t="s2stuck">Bị kẹt<b id="s2stuckon">Bị kẹt</b></span><span class="st">Đã xong</span>
 </div>
 <div id="s2prog" style="margin-top:22px">
  <div class="row between"><span class="label">Tiến độ</span><span class="big" id="s2pct" style="color:#076b4d">0%</span></div>
  <div id="s2trk" data-t="s2trk" style="position:relative;height:22px;border-radius:11px;background:#e1ebe6">
   <div id="s2fill" style="position:absolute;left:0;top:0;width:100%;height:22px;border-radius:11px;background:#076b4d;transform-origin:0 50%"></div>
   <div class="knob" id="s2knob" data-layout-allow-overflow></div></div>
 </div>
 <div id="s2block" style="margin-top:14px"><div class="label">Vướng mắc</div><div class="field" id="s2field" data-t="s2field" style="min-height:80px;height:80px;padding:12px 28px;font-size:32px"><span id="s2why"></span></div></div>
 <span class="btn" id="s2save" data-t="s2save" style="position:absolute;right:48px;bottom:34px;font-size:32px;padding:18px 38px">Lưu thay đổi</span>
 <div class="toast" id="s2toast" style="right:40px;top:34px;width:390px;height:84px"><span>Đã lưu thay đổi.</span></div>
</div>
<div class="tile dark" id="s2card" style="left:1220px;top:264px;width:604px;height:644px;padding:40px 44px">
 <div class="eyebrow">Trên thẻ việc</div><div class="big" style="margin-top:36px">Đặt in phông nền</div>
 <div id="s2tag" style="margin-top:22px;height:58px;position:relative"><span class="pill mint" id="s2tagdo" style="position:absolute;left:0;top:0">Đang làm</span><span class="pill red" id="s2tagst" style="position:absolute;left:0;top:0">Bị kẹt</span></div>
 <div class="row" style="gap:22px;margin-top:42px"><div class="dtrack"><i id="s2mini"></i></div><span class="big" id="s2minipct">0%</span></div>
 <div id="s2note" style="margin-top:44px;border-radius:22px;background:#ffe0dd;color:#8c1d14;padding:26px 30px"><div style="font-size:28px;font-weight:700">Vướng mắc</div><div class="text">Chờ khách duyệt</div></div>
</div>
"""
J2 = """
gsap.set(["#s2prog","#s2block","#s2toast","#s2tagdo","#s2tagst","#s2note","#s2doingon","#s2stuckon"],{autoAlpha:0});
gsap.set(["#s2fill","#s2mini"],{scaleX:0});
const tx=BOX.s2trk.x,tw=BOX.s2trk.w,ty=BOX.s2trk.y+14;gsap.set("#s2knob",{x:0});
inUp("#s2edit",S+.1,{y:60});inX("#s2card",S+.25);
cursorIn(S+.2);move(at("s2doing",.6,.65),S+.25,.55);click(at("s2doing",.6,.65),C.doing,"#s2doing");
tl.to("#s2todoon",{autoAlpha:0,duration:.15},C.doing+.05);tl.to("#s2doingon",{autoAlpha:1,duration:.15},C.doing+.05);
inUp("#s2prog",C.doing+.15,{y:20,d:.35});move([tx,ty],P[1]-.2,.4);tl.to("#s2knob",{scale:1.2,duration:.15},P[1]+.2);
const drag={duration:.7,ease:"power2.inOut"},a=P[1]+.3;
tl.to("#cursor",{x:tx+tw*.6,...drag},a);tl.to("#s2knob",{x:tw*.6,...drag},a);tl.to("#s2fill",{scaleX:.6,...drag},a);
const n={v:0};tl.to(n,{v:60,...drag,onUpdate:()=>{$("#s2pct").textContent=Math.round(n.v)+"%"}},a);
tl.to("#s2knob",{scale:1,duration:.2},a+.72);move(at("s2save",.6,.65),a+.72,.36);click(at("s2save",.6,.65),C.save,"#s2save");
inUp("#s2toast",C.save+.2,{y:-30,d:.4});ring("#s2card",C.save+.3);
bar("#s2mini",0,.6,C.save+.25,.7);tl.to("#s2tagdo",{autoAlpha:1,duration:.3},C.save+.25);
const m={v:0};tl.to(m,{v:60,duration:.7,ease:"power2.inOut",onUpdate:()=>$("#s2minipct").textContent=Math.round(m.v)+"%"},C.save+.25);
out("#s2toast",C.save+1.2);
move(at("s2stuck",.6,.65),P[2]+.1,.7);click(at("s2stuck",.6,.65),C.stuck,"#s2stuck");
tl.to("#s2doingon",{autoAlpha:0,duration:.15},C.stuck+.05);tl.to("#s2stuckon",{autoAlpha:1,duration:.15},C.stuck+.05);
inUp("#s2block",C.stuck+.15,{y:20,d:.35});
move(at("s2field",.5,.6),P[4]-.15,.4);click(at("s2field",.5,.6),P[4]+.25,"#s2field");
type("#s2why","Chờ khách duyệt",P[4]+.3,.8);
move(at("s2save",.6,.65),P[4]+1.15,.45);click(at("s2save",.6,.65),C.save2,"#s2save");
inUp("#s2note",C.save2+.15,{y:30});tl.to("#s2tagdo",{autoAlpha:0,duration:.2},C.save2+.15);tl.to("#s2tagst",{autoAlpha:1,duration:.2},C.save2+.25);
tl.fromTo("#s2toast",{autoAlpha:0,y:-30},{autoAlpha:1,y:0,duration:.4,immediateRender:false},C.save2+.2);
"""

# ---- beat 5: tick, then undo
ITEM = '<div class="line" id="{i}"><span class="row" style="gap:28px"><span class="box" id="{i}box" data-t="{i}box">{check}</span><span>{name}<small>{sub}</small></span></span><span class="pill" id="{i}pill">Đang làm</span></div>'
S3 = ('<div class="tile" id="s3list" style="left:96px;top:264px;width:1100px;height:644px">'
      '<div class="row between"><span class="big">Công việc</span><span class="text" style="color:#42564c">Hôm nay · 3</span></div>'
      '<div style="margin-top:20px">'
      + ITEM.format(i="s3a", check=CHECK, name="Gọi chốt thực đơn", sub="Tiệc cuối năm")
      + ITEM.format(i="s3b", check=CHECK, name="Gửi báo giá âm thanh", sub="Tiệc cuối năm")
      + ITEM.format(i="s3c", check=CHECK, name="Đặt in phông nền", sub="Tiệc cuối năm").replace('<span class="pill" id="s3cpill">Đang làm</span>', '<span class="pill red">Bị kẹt</span>')
      + '</div><div class="toast" id="s3toast" style="left:40px;bottom:30px;width:1018px"><span>Đã hoàn tất “Gọi chốt thực đơn”</span><span class="u" id="s3undo" data-t="s3undo">Hoàn tác</span></div></div>'
      '<div class="tile" id="s3side" style="left:1220px;top:264px;width:604px;height:644px">'
      '<div class="eyebrow">Gọi chốt thực đơn</div>'
      '<div style="position:relative;height:470px;margin-top:40px">'
      '<div class="pane" id="s3do" style="padding:0"><div class="num" style="font-size:150px">40%</div><div class="track" style="margin:14px 0 36px"><i style="transform:scaleX(.4)"></i></div><span class="pill">Đang làm</span></div>'
      '<div class="pane" id="s3done" style="padding:0"><div class="num" style="font-size:150px">100%</div><div class="track" style="margin:14px 0 36px"><i style="transform:scaleX(1)"></i></div><span class="pill green">Đã xong</span></div>'
      '<div class="pane" id="s3back" style="padding:0"><div class="num" style="font-size:150px">40%</div><div class="track" style="margin:14px 0 36px"><i style="transform:scaleX(.4)"></i></div><span class="pill mint">Đang làm</span><div class="text" style="margin-top:36px;font-size:32px">Đã khôi phục “Gọi chốt thực đơn” · Đang làm · 40%.</div></div>'
      '</div></div>')
J3 = """
inUp("#s3list",S+.1,{y:60});inX("#s3side",S+.25);gsap.set(["#s3done","#s3back"],{autoAlpha:0});
inUp("#s3list .line",S+.35,{y:24,s:.1,d:.4});
dim("#s3b",S+1.1);dim("#s3c",S+1.1);
cursorIn(S+.3);move(at("s3abox",.6,.6),S+.5,.7);click(at("s3abox",.6,.6),C.tick,"#s3abox");
tick("#s3abox",C.tick+.05);tl.to("#s3apill",{opacity:0,duration:.3},C.tick+.2);
tl.fromTo("#s3toast",{autoAlpha:0,y:80},{autoAlpha:1,y:0,duration:.5,ease:"back.out(1.5)"},C.tick+.3);
tl.to("#s3do",{autoAlpha:0,duration:.2},C.tick+.2);inUp("#s3done",C.tick+.35,{y:30});
move(at("s3undo",.6,.65),P[1]+.2,.8);click(at("s3undo",.6,.65),C.undo,"#s3undo");
out("#s3toast",C.undo+.35,{y:60});
tl.to("#s3abox",{backgroundColor:"#ffffff",borderColor:"#8fa99d",duration:.2},C.undo+.15);
tl.to("#s3abox .tick",{strokeDashoffset:1,duration:.25},C.undo+.15);
tl.to("#s3apill",{opacity:1,duration:.3},C.undo+.3);
tl.to("#s3done",{autoAlpha:0,duration:.2},C.undo+.2);inUp("#s3back",C.undo+.35,{y:30});ring("#s3side",C.undo+.4);
"""

# ---- beat 6: the same tasks in three layouts
def card(title, sub):
    return f'<div class="kard">{title}<small>{sub}</small></div>'


ROWS = [("Gọi chốt thực đơn", "Tiệc cuối năm · Minh", "Đang làm", ""), ("Đặt in phông nền", "Tiệc cuối năm · Lan", "Bị kẹt", "red"),
        ("Gửi báo giá âm thanh", "Tiệc cuối năm · Minh", "Chưa bắt đầu", ""), ("Chốt danh sách khách mời", "Tiệc cuối năm · Lan", "Đã xong", "green")]
S4_LIST = "".join(f'<div class="line" style="height:108px"><span>{a}<small>{b}</small></span><span class="pill {d}">{c}</span></div>' for a, b, c, d in ROWS)
S4_BOARD = "".join(
    f'<div class="colm" style="left:{i * 414}px"><h3>{h}</h3>{card(t, s)}</div>'
    for i, (h, t, s) in enumerate([("Chưa bắt đầu", "Gửi báo giá âm thanh", "Minh"), ("Đang làm", "Gọi chốt thực đơn", "Minh · 40%"),
                                   ("Bị kẹt", "Đặt in phông nền", "Lan · Chờ khách duyệt"), ("Đã xong", "Chốt danh sách khách mời", "Lan")]))
DAYS = ["T2 21/12", "T3 22/12", "T4 23/12", "T5 24/12", "T6 25/12", "T7 26/12", "CN 27/12"]
S4_PLAN = ('<div class="small" style="position:absolute;left:0;top:0">Việc · phụ trách</div>'
           + "".join(f'<div class="day" style="left:{500 + i * 158}px">{d}</div>' for i, d in enumerate(DAYS))
           + '<div class="plan" style="top:60px"><span>Gửi báo giá âm thanh<small>Minh</small></span><div class="pbar" style="left:666px;width:450px"></div></div>'
           + '<div class="plan" style="top:164px"><span>Đặt in phông nền<small>Lan</small></span><span class="mile" style="left:1180px">◆ Hạn T6</span></div>'
           + '<div class="plan" style="top:268px"><span>Gọi chốt thực đơn<small>Minh</small></span><div class="pbar" style="left:824px;width:450px"></div></div>'
           + '<div style="position:absolute;left:1204px;top:44px;width:5px;height:18px;background:#d9822b"></div>')
S4 = ('<div class="tile" id="s4tile" style="left:96px;top:264px;width:1728px;height:644px">'
      '<div class="row between"><span class="big">Công việc</span></div>'
      '<div class="seg" style="right:48px;top:34px">'
      + "".join(f'<span id="s4{k}" data-t="s4{k}">{v}<b id="s4{k}on">{v}</b></span>' for k, v in (("list", "Danh sách"), ("board", "Bảng"), ("plan", "Tiến độ")))
      + '</div><div style="position:absolute;left:48px;top:150px;width:1632px;height:460px">'
      f'<div id="s4vlist" style="position:absolute;width:100%">{S4_LIST}</div>'
      f'<div id="s4vboard" style="position:absolute;width:100%;height:440px">{S4_BOARD}</div>'
      f'<div id="s4vplan" style="position:absolute;width:100%;height:440px">{S4_PLAN}</div></div></div>')
J4 = """
inUp("#s4tile",S+.1,{y:60});gsap.set(["#s4vboard","#s4vplan"],{autoAlpha:0});
inUp("#s4vlist .line",S+.3,{y:30,s:.1,d:.4});
cursorIn(S+.2);move(at("s4list",.7,.7),S+.4,.8);click(at("s4list",.7,.7),C.list,"#s4list");
tl.to("#s4liston",{autoAlpha:1,duration:.2},C.list);
tl.to("#s4vlist .line",{x:14,duration:.25,stagger:.25,yoyo:true,repeat:1},P[1]+.6);
move(at("s4board",.7,.7),P[2]-.6,.5);click(at("s4board",.7,.7),C.board,"#s4board");
tl.to("#s4liston",{autoAlpha:0,duration:.15},C.board);tl.to("#s4boardon",{autoAlpha:1,duration:.15},C.board);
tl.to("#s4vlist",{autoAlpha:0,duration:.2},C.board+.05);tl.set("#s4vboard",{autoAlpha:1},C.board+.2);
inUp("#s4vboard .colm",C.board+.2,{y:60,s:.12});pop("#s4vboard .kard",C.board+.6,{s:.15});
move(at("s4plan",.7,.7),P[3]-.6,.5);click(at("s4plan",.7,.7),C.plan,"#s4plan");
tl.to("#s4boardon",{autoAlpha:0,duration:.15},C.plan);tl.to("#s4planon",{autoAlpha:1,duration:.15},C.plan);
tl.to("#s4vboard",{autoAlpha:0,duration:.2},C.plan+.05);tl.set("#s4vplan",{autoAlpha:1},C.plan+.2);
inUp("#s4vplan>.plan",C.plan+.2,{y:40,s:.12});
tl.fromTo("#s4vplan .pbar",{scaleX:0},{scaleX:1,duration:.8,stagger:.2,ease:"power2.out"},C.plan+.5);
pop("#s4vplan .mile",C.plan+1.0);
"""

# ---- beat 7: my tasks, update one
def mine(key, title, who, other=False):
    # same states as the list in the previous scene
    state, tone = {"s5a": ("Bị kẹt", "red"), "s5b": ("Đang làm", ""), "s5c": ("Đã xong", "green")}.get(key, ("Chưa bắt đầu", ""))
    status = f'<span class="pill {tone}">{state}</span>'
    extra = ' data-t="s5row"' if key == "s5a" else ""
    return f'<div class="line {"other" if other else ""}" id="{key}"{extra} style="height:96px"><span>{title}<small>Tiệc cuối năm · {who}</small></span>{status}</div>'


S5 = ('<div class="tile" id="s5tile" style="left:96px;top:264px;width:1728px;height:644px">'
      '<div class="row between"><span class="big">Công việc</span><span class="chip" id="s5mine" data-t="s5mine">Việc của tôi<b id="s5mineon">✓ Việc của tôi</b></span></div>'
      '<div style="margin-top:26px">'
      + mine("s5a", "Đặt in phông nền", "Lan") + mine("s5b", "Gọi chốt thực đơn", "Minh", True)
      + mine("s5c", "Chốt danh sách khách mời", "Lan") + mine("s5d", "Gửi báo giá âm thanh", "Minh", True)
      + mine("s5e", "Gửi thư mời khách", "Lan")
      + '</div></div>')
J5 = """
inUp("#s5tile",S+.1,{y:60});inUp("#s5tile .line",S+.3,{y:30,s:.08,d:.4});
cursorIn(S+.2);move(at("s5mine",.7,.7),S+.3,.6);click(at("s5mine",.7,.7),C.mine,"#s5mine");
tl.to("#s5mineon",{autoAlpha:1,duration:.2},C.mine+.05);
tl.to("#s5tile .other",{autoAlpha:0,x:80,duration:.3},C.mine+.2);
tl.to("#s5c",{y:-96,duration:.45,ease:"expo.inOut"},C.mine+.4);tl.to("#s5e",{y:-192,duration:.45,ease:"expo.inOut"},C.mine+.4);
move(at("s5row",.45,.6),P[1]+.1,.7);click(at("s5row",.45,.6),C.go);
tl.to("#s5a",{backgroundColor:"#e3f4ec",boxShadow:"0 0 0 6px #3fbf93",borderRadius:18,duration:.3},C.go+.05);
"""

VIDEO = {
    "file": "a2-viec-hom-nay",
    "org": "DIGITOP",
    "steps": ["Xem việc", "Cập nhật", "Hoàn tất", "Cách xem"],
    "css": CSS,
    "end": {"headline": "Cập nhật một việc ngay bây giờ", "url": "topbxb.digitop.vn", "at": (1, 2.55)},
    "scenes": [
        {"id": "s1", "step": 0, "title": "Sáng nay làm gì trước?", "own_entrance": True, "tail": .7,
         "phrases": ["Sáng nay làm gì trước?", "Nhìn một thẻ là biết.", "Thẻ xanh đậm là việc của bạn,",
                     "đến hạn hôm nay hoặc đã quá hạn.", "Bấm Cập nhật tiến độ."],
         "html": S1, "cues": {"tap": ("click", 4, 1.0)}, "js": J1},
        {"id": "s2", "step": 1, "title": "Cập nhật tiến độ", "own_entrance": True, "tail": 1.4,
         "phrases": ["Chọn Đang làm,", "kéo thanh tiến độ rồi lưu.", "Vướng việc?", "Chọn Bị kẹt,", "và ghi rõ đang vướng gì."],
         "html": S2, "js": J2,
         "cues": {"doing": ("click", 0, .65), "save": ("click", 1, 1.4), "stuck": ("click", 3, .35), "save2": ("click", 4, 1.65)}},
        {"id": "s3", "step": 2, "title": "Xong thì đánh dấu", "own_entrance": True, "tail": 1.4,
         "phrases": ["Xong thì tích vào ô vuông.", "Bấm nhầm, chọn Hoàn tác."],
         "html": S3, "js": J3, "cues": {"tick": ("click", 0, 1.3), "undo": ("click", 1, 1.15)}},
        {"id": "s4", "step": 3, "title": "Đổi cách xem", "own_entrance": True, "tail": 1.3,
         "phrases": ["Đổi cách xem khi cần:", "Danh sách để làm lần lượt,", "Bảng để xem theo trạng thái,", "Tiến độ để xem theo ngày."],
         "html": S4, "js": J4, "cues": {"list": ("click", 1, .1), "board": ("click", 2, .05), "plan": ("click", 3, .05)}},
        {"id": "s5", "step": 3, "title": "Việc của riêng bạn", "own_entrance": True, "tail": 3.0,
         "phrases": ["Bấm Việc của tôi,", "rồi cập nhật một việc ngay bây giờ."],
         "html": S5, "js": J5, "cues": {"mine": ("click", 0, 1.0), "go": ("click", 1, 1.4)}},
    ],
}
