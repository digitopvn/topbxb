"""A1 · Vào TOPBXB lần đầu. Persona: an invited member (Lan). Labels follow src/auth/views.ts and src/ui/help.ts."""

DARK, WHITE, GREEN = "#11362a", "#ffffff", "#076b4d"

# Hero tile geometry per scene: x, y, width, height, colour. A blank "ghost" tile carries
# the shape from one scene's hero to the next, so the tile appears to morph across cuts.
H1 = (96, 264, 1100, 644, WHITE)
H2 = (96, 264, 1060, 644, WHITE)
H3 = (96, 264, 1100, 644, WHITE)
H4 = (430, 264, 1394, 644, WHITE)
H5 = (96, 264, 830, 644, WHITE)

MORPH_DEF = """
window.morph=(a,b,hero,T)=>{const g=document.createElement("div");g.className="tile";g.setAttribute("data-layout-ignore","");
 $("#root").insertBefore(g,$(".scene"));gsap.set(g,{autoAlpha:0});
 const css=(h)=>({left:h[0],top:h[1],width:h[2],height:h[3],backgroundColor:h[4],borderColor:h[4]===("#ffffff")?"#dbe6e0":h[4]});
 tl.set(g,{autoAlpha:1,...css(a)},T-.24);
 tl.fromTo(g,css(a),{...css(b),duration:.42,ease:"expo.inOut",immediateRender:false},T-.2);
 tl.fromTo(hero,{autoAlpha:0},{autoAlpha:1,duration:.2},T+.14);
 tl.set(g,{autoAlpha:0},T+.36);};
"""


def morph(a, b, hero):
    return f'morph({list(a)},{list(b)},"{hero}",S);'


def box(g, extra=""):
    return f"left:{g[0]}px;top:{g[1]}px;width:{g[2]}px;height:{g[3]}px;{extra}"


def svg(path, size=56, stroke="currentColor", width=2.2):
    return (f'<svg viewBox="0 0 24 24" width="{size}" height="{size}" fill="none" stroke="{stroke}" '
            f'stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round">{path}</svg>')


LOCK = '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 7.5-2"/>'
MAIL = '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 7 9-7"/>'
TICK = '<path d="M5 13l4 4L19 7"/>'
ARROW = '<path d="M5 12h14M13 6l6 6-6 6"/>'
CROSS = '<path d="M6 6l12 12M18 6L6 18"/>'

CSS = """
.pane{position:absolute;left:0;top:0;width:100%;height:100%;padding:40px 52px}
.h{font-size:56px;font-weight:800;line-height:1.35;letter-spacing:-.02em;white-space:nowrap}
.lead{font-size:30px;font-weight:600;color:#42564c;line-height:1.5}
.mid{display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;gap:30px}
.dark .lead{color:#bfe3d4}
.ic{width:120px;height:120px;border-radius:34px;background:#dff3ea;color:#076b4d;display:flex;align-items:center;justify-content:center;flex:none}
.dark .ic{background:#79dfb6;color:#06231a}
#s1addr{font-size:40px}
#s2code{display:flex;gap:18px;margin-top:4px}
#s2code b{width:108px;height:120px;border-radius:20px;border:3px solid #cddbd4;display:flex;align-items:center;justify-content:center;font-size:66px;font-weight:800;background:#fff}
#s2code b i{font-style:normal;opacity:0}
#s2msg{position:relative;display:inline-block;align-self:flex-start;margin-top:20px;font-size:38px;font-weight:700;background:#076b4d;color:#fff;border-radius:28px 28px 8px 28px;padding:18px 34px}
#s2x{position:absolute;right:-92px;top:6px;width:76px;height:76px;border-radius:50%;background:#ffe0dd;color:#8c1d14;display:flex;align-items:center;justify-content:center}
.co{display:flex;align-items:center;gap:28px;border:3px solid #dbe6e0;border-radius:26px;padding:52px 32px;margin-top:30px;background:#fff}
.co .logo{width:92px;height:92px;border-radius:24px;background:#dff3ea;color:#076b4d;display:flex;align-items:center;justify-content:center;font-size:36px;font-weight:800}
.co strong{display:block;font-size:44px;font-weight:800;line-height:1.35}
.co .go{margin-left:auto;color:#076b4d;display:flex}
.nav{font-size:30px;font-weight:700;color:#42564c;border-radius:16px;padding:15px 22px;margin-bottom:10px}
.nav.on{background:#dff3ea;color:#076b4d}
#s4intro{position:absolute;left:0;top:0;width:500px;height:642px;background:#dff3ea;padding:44px 40px}
#s4list{position:absolute;left:500px;top:0;width:892px;height:642px;padding:30px 36px}
.sr{position:relative;height:104px;border-bottom:2px solid #e4ece8;overflow:hidden}
.sr .line{display:flex;align-items:center;gap:22px;height:102px;font-size:36px;font-weight:800}
.num4{position:relative;width:56px;height:56px;border-radius:50%;background:#eef3f0;display:flex;align-items:center;justify-content:center;font-size:28px;font-weight:800;flex:none}
.ok{position:absolute;left:0;top:0;width:56px;height:56px;border-radius:50%;background:#076b4d;color:#fff;display:flex;align-items:center;justify-content:center}
.more{padding-left:78px}.more p{margin:0 0 20px;font-size:28px;font-weight:600;color:#42564c;line-height:1.5}
#s4a{height:294px}
.count{font-size:60px;font-weight:800;color:#076b4d;line-height:1.4;position:relative;height:84px;margin-top:24px}
.count span{position:absolute;left:0;top:0;white-space:nowrap}
#s4veil{position:absolute;left:430px;top:264px;width:1394px;height:644px;border-radius:32px;background:rgba(8,28,20,.55)}
#s4tour{left:840px;top:390px;width:700px;height:390px;z-index:6}
.topmock{display:flex;justify-content:space-between;align-items:center;font-size:34px;font-weight:800;border-bottom:2px solid #e4ece8;padding:0 0 22px}
#s5q{width:76px;height:76px;border-radius:22px;background:#eef3f0;border:3px solid #dbe6e0;display:flex;align-items:center;justify-content:center;font-size:40px;font-weight:800}
.stepline{display:flex;gap:20px;align-items:center;font-size:32px;font-weight:700;padding:19px 0;border-bottom:2px solid #e4ece8}
.stepline b{width:52px;height:52px;border-radius:50%;background:#dff3ea;color:#076b4d;display:flex;align-items:center;justify-content:center;font-size:26px;flex:none}
"""

# ---------------------------------------------------------------- s1: invitation -> sign-in form
s1 = f"""
<div class="tile" id="s1hero" data-layout-allow-overflow style="{box(H1, 'padding:0')}">
 <div class="pane" id="s1mail">
  <div class="row" style="gap:30px"><span class="ic">{svg(MAIL, 68)}</span><div><div class="small">Thư mời</div><div class="h" style="font-size:46px">TOPBXB · Invitation / Lời mời</div></div></div>
  <div style="margin-top:56px;border-top:2px solid #e4ece8;padding-top:44px">
   <div class="big">DIGITOP</div>
   <div class="text" style="margin-top:14px">Đăng nhập bằng email này để tham gia<br>trong vòng 7 ngày.</div>
   <div style="margin-top:44px"><span class="pill mint" id="s1to">Gửi tới lan@vidu.vn</span></div>
  </div>
 </div>
 <div class="pane" id="s1login">
  <div class="h">Đăng nhập</div>
  <div class="lead" style="margin-top:8px">Dùng đúng email đã nhận lời mời.<br>Chúng tôi gửi mã 6 số, không cần mật khẩu.</div>
  <div class="label" style="margin-top:40px">Email công việc</div>
  <div class="field" data-t="s1field" id="s1field"><span id="s1email"></span></div>
  <div style="margin-top:36px"><span class="btn" id="s1send" data-t="s1send" style="display:block;text-align:center">Gửi mã đăng nhập</span></div>
 </div>
</div>
<div class="tile dark" id="s1side" style="left:1228px;top:264px;width:596px;height:644px;padding:0">
 <div class="pane mid" id="s1nopw"><span class="ic" id="s1lock">{svg(LOCK, 68)}</span><div class="h" style="font-size:52px">Không cần<br>mật khẩu</div></div>
 <div class="pane mid" id="s1url"><div class="lead">Mở trình duyệt, vào</div><span class="pill mint" id="s1addr">topbxb.digitop.vn</span>
  <div class="lead" style="margin-top:30px">Chưa có lời mời?<br>Hỏi quản trị viên công ty bạn.</div></div>
</div>
"""
j1 = MORPH_DEF + """
gsap.set("#s1login",{autoAlpha:0});gsap.set("#s1url",{autoAlpha:0});
pop("#s1lock",S+.45);tl.to("#s1lock",{y:-14,duration:.5,yoyo:true,repeat:1,ease:"sine.inOut"},P[0]+1.2);
pop("#s1to",P[0]+.9);
out("#s1mail",P[1]-.25);out("#s1nopw",P[1]-.25);
tl.fromTo("#s1login",{autoAlpha:0,y:30},{autoAlpha:1,y:0,duration:.5,ease:"power3.out",immediateRender:false},P[1]);
tl.fromTo("#s1url",{autoAlpha:0,y:30},{autoAlpha:1,y:0,duration:.5,ease:"power3.out",immediateRender:false},P[1]);
pop("#s1addr",P[1]+.35);
cursorIn(P[1],1150,860);move(at("s1field",.72,.7),C.focus-.65,.6);click(at("s1field",.72,.7),C.focus);
ring("#s1field",C.focus);type("#s1email","lan@vidu.vn",C.focus+.15,.8);
move(at("s1send",.86,.72),C.send-.6,.55);click(at("s1send",.86,.72),C.send,"#s1send");
"""

# ---------------------------------------------------------------- s2: 6-digit code
digits = "".join('<b><i>•</i></b>' for _ in range(6))
s2 = f"""
<div class="tile" id="s2hero" style="{box(H2)}">
 <div class="h">Kiểm tra hộp thư</div>
 <div class="lead" style="margin-top:6px">Nếu đã được mời, bạn sẽ nhận được mã tại lan@vidu.vn.</div>
 <div class="label" style="margin-top:44px">Mã 6 chữ số</div>
 <div id="s2code" data-t="s2code">{digits}</div>
 <div style="margin-top:46px"><span class="btn" id="s2go" data-t="s2go" style="display:block;text-align:center">Đăng nhập</span></div>
</div>
<div class="tile dark" id="s2ttl" style="left:1188px;top:264px;width:636px;height:300px">
 <div class="eyebrow">Mã hết hạn sau</div><div class="num" style="color:#79dfb6;margin-top:14px">10 phút</div>
</div>
<div class="tile" id="s2chat" style="left:1188px;top:588px;width:636px;height:320px;display:flex;flex-direction:column">
 <div class="eyebrow">Tin nhắn</div>
 <div id="s2msg">Mã: ••••••<span id="s2x">{svg(CROSS, 48, width=3)}</span></div>
 <div class="text" style="margin-top:34px;color:#8c1d14">Không gửi mã qua tin nhắn.</div>
</div>
"""
j2 = morph(H1, H2, "#s2hero") + """
inX("#s2ttl",S+.45);inX("#s2chat",S+.55);dim("#s2chat",S+1.2,.4);
cursorIn(S+.5,1140,860);move(at("s2code",.09,.8),P[0]-.1,.6);click(at("s2code",.09,.8),P[0]+.55);
$$("#s2code i").forEach((d,i)=>tl.fromTo(d,{opacity:0,scale:.3},{opacity:1,scale:1,duration:.2,ease:"back.out(3)"},P[0]+.75+i*.17));
move(at("s2go",.86,.72),C.sign-.65,.6);click(at("s2go",.86,.72),C.sign,"#s2go");
tl.to("#s2chat",{opacity:1,duration:.3},P[1]-.15);dim(["#s2hero","#s2ttl"],P[1]-.15,.4);ring("#s2chat",P[1]);
pop("#s2msg",P[1]+.05);pop("#s2x",P[1]+.7,{from:2.2});
tl.to("#s2msg",{x:14,duration:.08,yoyo:true,repeat:5},P[1]+.95);
"""

# ---------------------------------------------------------------- s3: choose the company
s3 = f"""
<div class="tile" id="s3hero" style="{box(H3)}">
 <div class="h">Chọn công ty để làm việc</div>
 <div style="margin-top:20px">
  <div class="co" id="s3a" data-t="s3a"><span class="logo">DI</span><div><strong>DIGITOP</strong><span class="small">Thành viên · 6 người</span></div><span class="go">{svg(ARROW, 56)}</span></div>
  <div class="co" id="s3b"><span class="logo">TO</span><div><strong>TOPGROUP</strong><span class="small">Thành viên · 9 người</span></div><span class="go">{svg(ARROW, 56)}</span></div>
 </div>
</div>
<div class="tile dark" id="s3side" style="left:1228px;top:264px;width:596px;height:644px;display:flex;flex-direction:column;justify-content:center;gap:30px">
 <div class="lead">Mỗi công ty có</div>
 <div class="big" id="s3w1">Dữ liệu riêng</div><div class="big" id="s3w2">Quyền riêng</div><div class="big" id="s3w3">Nhắc việc riêng</div>
</div>
"""
j3 = morph(H2, H3, "#s3hero") + """
inX("#s3side",S+.45);
inUp("#s3a",S+.55,{y:40});inUp("#s3b",S+.7,{y:40});
inX("#s3w1",P[0]+.3,{x:60});inX("#s3w2",P[0]+.75,{x:60});inX("#s3w3",P[0]+1.2,{x:60});
cursorIn(P[1]-.5,1190,860);move(at("s3a",.82,.7),P[1]-.3,.8);
ring("#s3a",P[1]+.3);dim("#s3b",P[1]+.3,.4);click(at("s3a",.82,.7),C.pick,"#s3a");
tl.to("#s3a",{backgroundColor:"#dff3ea",borderColor:"#076b4d",duration:.25},C.pick+.08);
"""

# ---------------------------------------------------------------- s4: Today with the first steps
nav = "".join(f'<div class="nav{" on" if i == 0 else ""}">{n}</div>'
              for i, n in enumerate(["Hôm nay", "Dự án", "Khách hàng", "Nhóm", "Lịch", "Hướng dẫn"]))


def step_row(i, name, extra_id="", more="", done=False):
    mark = f'<span class="num4">{i}{f"""<span class="ok" id="s4ok">{svg(TICK, 36, width=3.4)}</span>""" if done else ""}</span>'
    return f'<div class="sr" {extra_id}><div class="line">{mark}<span>{name}</span></div>{more}</div>'


rows = (
    step_row(1, "Làm quen màn hình", 'id="s4a"',
             '<div class="more" id="s4amore"><p data-layout-allow-overlap>Xem các nút chính nằm ở đâu,<br>trong khoảng 1 phút.</p>'
             '<span class="btn" id="s4tourbtn" data-t="s4tourbtn" data-layout-allow-overlap style="font-size:32px;padding:16px 38px">Xem giới thiệu</span></div>', True)
    + step_row(2, "Cập nhật một việc của bạn", 'id="s4b"',
               '<div class="more" id="s4bmore"><p>Mở việc, chọn “Đang làm”,<br>kéo thanh tiến độ rồi lưu.</p>'
               '<span class="btn" style="font-size:32px;padding:16px 38px">Mở việc của tôi</span></div>')
    + step_row(3, "Hoàn tất một việc")
    + step_row(4, "Bật nhắc việc buổi sáng")
)
s4 = f"""
<div class="tile" id="s4rail" style="left:96px;top:264px;width:310px;height:644px;padding:30px 24px">{nav}</div>
<div class="tile" id="s4hero" data-layout-allow-overflow style="{box(H4, 'padding:0')}">
 <div id="s4intro">
  <div class="big">Bắt đầu<br>với TOPBXB</div>
  <div class="lead" style="margin-top:24px">Bước nào xong<br>sẽ tự đánh dấu.</div>
  <div class="count"><span id="s4c0">0 / 4 bước</span><span id="s4c1">1 / 4 bước</span></div>
  <div class="track" style="background:#fff;margin-top:14px"><i id="s4bar"></i></div>
 </div>
 <div id="s4list" data-layout-allow-overlap>{rows}</div>
</div>
<div id="s4veil" data-layout-allow-overlap></div>
<div class="tile" id="s4tour" data-layout-allow-overlap>
 <div class="big">Khi cần giúp</div>
 <div class="lead" style="margin-top:18px">Bấm dấu hỏi để xem hướng dẫn<br>của trang bạn đang mở.</div>
 <div style="margin-top:42px;text-align:right"><span class="btn" id="s4done" data-t="s4done">Xong</span></div>
</div>
"""
j4 = morph(H3, H4, "#s4hero") + """
gsap.set(["#s4veil","#s4tour","#s4bmore","#s4ok","#s4c1"],{autoAlpha:0});gsap.set("#s4bar",{scaleX:0});
inX("#s4rail",S+.3,{x:-80});
inUp("#s4intro>*",S+.55,{s:.1,y:30});inUp("#s4list>.sr",S+.6,{s:.12,y:30});
cursorIn(S+1,1760,860);ring("#s4tourbtn",P[0]+1);
move(at("s4tourbtn",.9,.75),C.open-.9,.8);click(at("s4tourbtn",.9,.75),C.open,"#s4tourbtn");
tl.to("#s4veil",{autoAlpha:1,duration:.25},C.open+.15);pop("#s4tour",C.open+.2,{from:.85});
move(at("s4done",.82,.75),C.finish-.85,.8);click(at("s4done",.82,.75),C.finish,"#s4done");
out(["#s4tour","#s4veil"],C.finish+.15,{y:0});cursorOut(C.finish+.5);
pop("#s4ok",P[1]+.35,{from:2.4});tl.set("#s4c0",{autoAlpha:0},P[1]+.55);
pop("#s4c1",P[1]+.56,{from:1.4});bar("#s4bar",0,.25,P[1]+.6,.8);
tl.to("#s4amore",{autoAlpha:0,duration:.2},P[2]-.1);
tl.to("#s4a",{height:104,duration:.5,ease:"expo.inOut"},P[2]);tl.to("#s4b",{height:294,duration:.5,ease:"expo.inOut"},P[2]);
inUp("#s4bmore",P[2]+.3,{y:20});ring("#s4b",P[2]+.5);
"""

# ---------------------------------------------------------------- s5: where help lives
steps5 = "".join(f'<div class="stepline"><b>{i}</b>{t}</div>' for i, t in enumerate(
    ["Chọn trạng thái, rồi kéo tiến độ", "Xong việc thì đánh dấu", "Đổi cách xem"], 1))
s5 = f"""
<div class="tile" id="s5hero" style="{box(H5)}">
 <div class="eyebrow" style="color:#076b4d">Trang Hướng dẫn</div>
 <div class="h" style="margin-top:26px">Bạn muốn làm gì?</div>
 <div class="lead" style="margin-top:16px">Chọn một việc để xem từng bước có hình,<br>rồi làm thử ngay.</div>
 <div style="margin-top:50px"><span class="btn" id="s5tour" data-t="s5tour">Xem giới thiệu 1 phút</span></div>
 <div style="margin-top:60px;display:flex;gap:18px"><span class="pill">Công việc</span><span class="pill">Dự án</span><span class="pill">Nhóm</span></div>
</div>
<div class="tile" id="s5page" style="left:958px;top:264px;width:866px;height:644px;padding:34px 44px">
 <div class="topmock"><span>Hôm nay</span><span id="s5q" data-t="s5q">?</span></div>
 <div id="s5today" style="margin-top:30px">
  <div class="h" style="font-size:44px">Chào buổi sáng, Lan.</div>
  <div style="margin-top:30px;background:#11362a;border-radius:24px;padding:30px 34px;color:#fff"><div class="small" style="color:#bfe3d4">Việc tiếp theo</div><div class="big" style="font-size:42px">Đặt in phông nền</div></div>
  <div class="stepline" style="margin-top:20px"><b></b>Công việc hôm nay</div>
 </div>
 <div id="s5panel" data-layout-allow-overlap style="position:absolute;left:0;top:130px;width:864px;height:512px;background:#fff;padding:24px 44px;border-top:2px solid #e4ece8">
  <div class="text" style="font-size:40px;font-weight:800">Xem và cập nhật việc hôm nay</div>
  <div style="margin:18px 0 8px"><span class="pill green">Xem ngay trên trang</span></div>
  {steps5}
 </div>
</div>
"""
j5 = morph(H4, H5, "#s5hero") + """
inX("#s5page",S+.45);gsap.set("#s5panel",{autoAlpha:0});
inUp("#s5hero>*",S+.55,{s:.06,y:24});dim("#s5page",S+1.1,.4);
cursorIn(S+.8,860,860);move(at("s5tour",.9,.75),C.tour-.9,.8);ring("#s5tour",C.tour-.4);click(at("s5tour",.9,.75),C.tour,"#s5tour");
tl.to("#s5page",{opacity:1,duration:.3},P[1]-.2);dim("#s5hero",P[1]-.2,.4);
move(at("s5q",.72,.72),P[1]-.1,.75);ring("#s5q",P[1]+.4);click(at("s5q",.72,.72),C.ask,"#s5q");
tl.fromTo("#s5panel",{autoAlpha:0,x:90},{autoAlpha:1,x:0,duration:.55,ease:"expo.out",immediateRender:false},C.ask+.1);
tl.to("#s5today",{autoAlpha:0,duration:.25},C.ask+.1);inUp("#s5panel .stepline",C.ask+.3,{s:.12,y:20});
"""

VIDEO = {
    "file": "a1-vao-topbxb",
    "org": "DIGITOP",
    "steps": ["Đăng nhập", "Chọn công ty", "Bắt đầu"],
    "css": CSS,
    "end": {"headline": "Đăng nhập, chọn công ty,<br>làm bước đầu tiên", "url": "topbxb.digitop.vn/login"},
    "scenes": [
        {"id": "s1", "step": 0, "title": "Vào TOPBXB lần đầu", "tail": .9,
         "phrases": ["Một email mời là đủ để bắt đầu.", "Mở trang đăng nhập,", "và nhập email được mời."],
         "html": s1, "cues": {"focus": ("click", 2, -.3), "send": ("click", 2, 1.1)},
         "js": j1.replace("P[1]", "P[1]")},
        {"id": "s2", "step": 0, "title": "Nhập mã trong 10 phút", "own_entrance": True, "tail": .6,
         "phrases": ["Nhập mã sáu số ngay trên trang.", "Đừng gửi mã vào chat."],
         "html": s2, "cues": {"sign": ("click", 0, 1.9)}, "js": j2},
        {"id": "s3", "step": 1, "title": "Chọn đúng công ty", "own_entrance": True, "tail": .8,
         "phrases": ["Làm ở hai công ty?", "Chọn đúng công ty trước."],
         "html": s3, "cues": {"pick": ("click", 1, 1.0)}, "js": j3},
        {"id": "s4", "step": 2, "title": "Chào buổi sáng, Lan.", "own_entrance": True, "tail": 1.0,
         "phrases": ["Vào trang Hôm nay, bạn thấy các bước đầu tiên.", "Làm xong bước nào,", "bước đó tự đánh dấu."],
         "html": s4, "cues": {"open": ("click", 0, 2.0), "finish": ("click", 1, -.1), "tick": ("done", 1, .4)}, "js": j4},
        {"id": "s5", "step": 2, "title": "Khi cần giúp", "own_entrance": True, "tail": 1.6,
         "phrases": ["Cần giúp, mở Hướng dẫn rồi bấm Xem giới thiệu,", "hoặc bấm dấu hỏi trên từng trang.",
                     "Đăng nhập, chọn công ty, rồi làm bước đầu tiên."],
         "html": s5, "cues": {"tour": ("click", 0, 2.1), "ask": ("click", 1, 1.0)}, "js": j5},
    ],
}
