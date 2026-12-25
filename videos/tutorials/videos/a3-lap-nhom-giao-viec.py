"""A3 · Lập nhóm, tạo dự án, giao việc. Persona: Minh, a company admin (only admins create teams and invite).
Labels follow src/ui/forms.ts, team-page.ts, day-work.ts and src/work/projects.ts."""

WHITE, SOFT = "#ffffff", "#dff3ea"

# Hero tile geometry per scene. A blank "ghost" tile carries the shape across each cut.
H1 = (96, 264, 1100, 644, WHITE)
H2 = (96, 264, 1100, 644, WHITE)
H3 = (96, 264, 1728, 644, WHITE)
H4 = (96, 264, 1000, 644, WHITE)
H5 = (96, 264, 1728, 644, WHITE)
H6 = (96, 264, 1100, 644, WHITE)
H7 = (96, 264, 1728, 270, SOFT)

MORPH_DEF = """
window.morph=(a,b,hero,T)=>{const g=document.createElement("div");g.className="tile";g.setAttribute("data-layout-ignore","");
 $("#root").insertBefore(g,$(".scene"));gsap.set(g,{autoAlpha:0});
 const css=(h)=>({left:h[0],top:h[1],width:h[2],height:h[3],backgroundColor:h[4],borderColor:h[4]==="#ffffff"?"#dbe6e0":h[4]});
 tl.set(g,{autoAlpha:1,...css(a)},T-.24);
 tl.fromTo(g,css(a),{...css(b),duration:.42,ease:"expo.inOut",immediateRender:false},T-.2);
 tl.fromTo(hero,{autoAlpha:0},{autoAlpha:1,duration:.2},T+.14);
 tl.set(g,{autoAlpha:0},T+.36);};
window.swap=(a,b,t)=>{out(a,t);tl.fromTo(b,{autoAlpha:0,y:30},{autoAlpha:1,y:0,duration:.45,ease:"power3.out",immediateRender:false},t+.18)};
"""


def morph(a, b, hero):
    return f'morph({list(a)},{list(b)},"{hero}",S);'


def box(g, extra=""):
    return f"left:{g[0]}px;top:{g[1]}px;width:{g[2]}px;height:{g[3]}px;{extra}"


def svg(path, size=56, stroke="currentColor", width=2.2):
    return (f'<svg viewBox="0 0 24 24" width="{size}" height="{size}" fill="none" stroke="{stroke}" '
            f'stroke-width="{width}" stroke-linecap="round" stroke-linejoin="round">{path}</svg>')


TEAM = '<circle cx="9" cy="8" r="3.5"/><path d="M3 20a6 6 0 0 1 12 0M16 5a3.5 3.5 0 0 1 0 6.6M18 14.5a6 6 0 0 1 3 5.5"/>'
FOLDER = '<path d="M3 6h6l2 3h10v10H3z"/>'
TASK = '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8 12l3 3 5-6"/>'
TICK = '<path d="M5 13l4 4L19 7"/>'
DOWN = '<path d="M6 9l6 6 6-6"/>'
DOTS = '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>'

CSS = """
.pane{position:absolute;left:0;top:0;width:100%;height:100%;padding:38px 48px}
.h{font-size:52px;font-weight:800;line-height:1.35;letter-spacing:-.02em;white-space:nowrap}
.lead{font-size:30px;font-weight:600;color:#42564c;line-height:1.5}
.dark .lead{color:#bfe3d4}
.field{font-size:34px;min-height:90px;padding:18px 28px}
.sel{display:flex;justify-content:space-between;align-items:center;overflow:visible}
.full{display:block;text-align:center}
.foot{display:flex;justify-content:flex-end;margin-top:34px}
.ic{width:110px;height:110px;border-radius:30px;background:#dff3ea;color:#076b4d;display:flex;align-items:center;justify-content:center;flex:none}
.dark .ic{background:#79dfb6;color:#06231a}
.side{display:flex;flex-direction:column;justify-content:center;gap:28px}
.toast{display:flex;align-items:center;gap:18px;font-size:30px;font-weight:700;background:#11362a;color:#fff;border-radius:20px;padding:20px 28px}
.trow{display:grid;grid-template-columns:1.6fr 1.1fr 1fr 90px;align-items:center;min-height:150px;border-bottom:2px solid #e4ece8;font-size:34px;font-weight:700}
.trow.th{min-height:60px;font-size:28px;color:#42564c}
.who{display:flex;align-items:center;gap:22px}
.dots{width:72px;height:72px;border-radius:18px;background:#eef3f0;display:flex;align-items:center;justify-content:center}
.cell{position:relative;height:60px}.cell>*{position:absolute;left:0;top:0;white-space:nowrap}
.menu{position:absolute;right:60px;top:392px;width:430px;background:#fff;border:2px solid #dbe6e0;border-radius:22px;box-shadow:0 24px 56px rgba(16,32,26,.18);padding:16px}
.menu div{font-size:32px;font-weight:700;padding:18px 22px;border-radius:14px;white-space:nowrap}
#s3dlg{left:540px;top:330px;width:840px;height:430px;z-index:6}
#s3veil{position:absolute;left:96px;top:264px;width:1728px;height:644px;border-radius:32px;background:rgba(8,28,20,.5)}
.tpl{flex:1;height:136px;border:3px solid #dbe6e0;border-radius:24px;padding:8px 24px;position:relative}
.tpl strong{display:block;font-size:34px;font-weight:800;line-height:1.4}
.tpl span{display:block;font-size:26px;font-weight:600;color:#42564c;line-height:1.45}
.tpl em{position:absolute;right:18px;top:16px;width:44px;height:44px;border-radius:50%;background:#076b4d;color:#fff;display:flex;align-items:center;justify-content:center}
#s5dlg .field{min-height:76px;padding:11px 26px}#s5dlg .label{margin-bottom:6px}
.chk{display:flex;align-items:center;gap:12px;font-size:28px;font-weight:700;background:#eef3f0;border-radius:16px;padding:14px 18px;white-space:nowrap}
.chk i{width:38px;height:38px;border-radius:10px;background:#076b4d;color:#fff;display:flex;align-items:center;justify-content:center}
.opt{position:absolute;left:0;right:0;top:96px;background:#fff;border:2px solid #cddbd4;border-radius:18px;box-shadow:0 18px 40px rgba(16,32,26,.18);padding:10px;z-index:5}
.opt div{font-size:32px;font-weight:700;padding:14px 20px;border-radius:12px}
.val{position:relative;height:50px;flex:1}.val span{position:absolute;left:0;top:0;white-space:nowrap}
.task{display:flex;align-items:center;gap:24px;min-height:92px;font-size:34px;font-weight:700;border-bottom:2px solid #e4ece8}
.task .box{width:50px;height:50px;border-radius:14px}
.grp{font-size:28px;font-weight:800;color:#42564c;padding:14px 0 4px}
.tile.note{background:#dff3ea;border-color:#dff3ea}
"""

# ---------------------------------------------------------------- s1: team, project, task -> create the team
s1 = f"""
<div class="tile" id="s1hero" data-layout-allow-overflow style="{box(H1, 'padding:0')}">
 <div class="pane" id="s1step" style="width:552px">
  <span class="ic">{svg(TEAM, 64)}</span>
  <div class="h" style="margin-top:36px">Nhóm</div>
  <div class="lead" style="margin-top:14px">Mỗi dự án<br>thuộc về một nhóm.</div>
  <div style="margin-top:56px"><span class="btn" id="s1new" data-t="s1new">Tạo nhóm</span></div>
 </div>
 <div class="pane" id="s1dlg" style="width:1098px">
  <div class="h">Tạo nhóm</div>
  <div class="label" style="margin-top:56px">Tên nhóm</div>
  <div class="field" id="s1field" data-t="s1field"><span id="s1name"></span></div>
  <div class="foot" style="margin-top:64px"><span class="btn" id="s1save" data-t="s1save">Lưu</span></div>
  <div style="margin-top:56px;height:90px"><div class="toast" id="s1ok">{svg(TICK, 40, "#79dfb6", 3.4)}Nhóm Sự kiện · 0 người · 0 dự án</div></div>
 </div>
</div>
<div class="tile" id="s1p" style="left:684px;top:264px;width:552px;height:644px">
 <span class="ic">{svg(FOLDER, 64)}</span><div class="h" style="margin-top:36px">Dự án</div>
 <div class="lead" style="margin-top:14px">Gom việc, tệp<br>và người tham gia.</div>
</div>
<div class="tile" id="s1t" style="left:1272px;top:264px;width:552px;height:644px">
 <span class="ic">{svg(TASK, 64)}</span><div class="h" style="margin-top:36px">Công việc</div>
 <div class="lead" style="margin-top:14px">Có người phụ trách<br>và hạn chót.</div>
</div>
<div class="tile dark side" id="s1side" data-layout-allow-overlap style="left:1228px;top:264px;width:596px;height:644px">
 <span class="ic">{svg(FOLDER, 64)}</span>
 <div class="big" id="s1w">Mỗi dự án<br>thuộc về<br>một nhóm</div>
 <div class="lead">Quản trị viên tạo nhóm.</div>
</div>
"""
j1 = MORPH_DEF + """
gsap.set(["#s1dlg","#s1side","#s1ok","#s1w"],{autoAlpha:0});gsap.set("#s1hero",{width:552});
inUp(["#s1hero","#s1p","#s1t"],S+.1,{s:.1,y:50});ring("#s1hero",P[0]+.5);
tl.to("#s1p",{y:-18,duration:.3,yoyo:true,repeat:1,ease:"sine.inOut"},P[0]+1.2);
tl.to("#s1t",{y:-18,duration:.3,yoyo:true,repeat:1,ease:"sine.inOut"},P[0]+1.8);
cursorIn(P[0]+1.4,900,850);move(at("s1new",.92,.75),P[1]-.75,.7);click(at("s1new",.92,.75),P[1]+.1,"#s1new");
out(["#s1p","#s1t"],P[1]+.2,{y:40});tl.to("#s1hero",{width:1100,duration:.6,ease:"expo.inOut"},P[1]+.2);
tl.to("#s1hero",{boxShadow:"0 24px 56px rgba(16,32,26,.10)",duration:.2},P[1]+.2);
swap("#s1step","#s1dlg",P[1]+.3);
move(at("s1field",.6,.7),P[1]+.6,.45);click(at("s1field",.6,.7),P[1]+1.1);ring("#s1field",P[1]+1.1);
type("#s1name","Sự kiện",P[1]+1.2,.7);
move(at("s1save",.9,.75),P[1]+1.9,.5);click(at("s1save",.9,.75),C.save,"#s1save");
pop("#s1ok",C.save+.25);
tl.fromTo("#s1side",{autoAlpha:0,x:120},{autoAlpha:1,x:0,duration:.6,ease:"expo.out",immediateRender:false},P[1]+.55);
pop("#s1w",P[2]+.1,{from:.85});
"""

# ---------------------------------------------------------------- s2: invite, review, send
s2 = f"""
<div class="tile" id="s2hero" style="{box(H2, 'padding:0')}">
 <div class="pane" id="s2form">
  <div class="h">Mời thành viên</div>
  <div class="label" style="margin-top:30px">Email</div>
  <div class="field" id="s2field" data-t="s2field"><span id="s2email"></span></div>
  <div class="label" style="margin-top:26px">Vai trò</div>
  <div class="field sel" id="s2role" data-t="s2role">Thành viên {svg(DOWN, 40)}</div>
  <div class="foot"><span class="btn" id="s2review" data-t="s2review">Xem trước</span></div>
 </div>
 <div class="pane" id="s2confirm">
  <div class="h">Gửi lời mời?</div>
  <div class="big" id="s2who" style="margin-top:80px">lan@vidu.vn · Thành viên</div>
  <div class="lead" style="margin-top:18px">Dự án của nhóm, việc được giao hoặc chia sẻ.</div>
  <div class="foot" style="margin-top:130px"><span class="btn" id="s2send" data-t="s2send">Gửi lời mời</span></div>
 </div>
 <div class="pane" id="s2done">
  <div class="toast" id="s2toast">{svg(TICK, 40, "#79dfb6", 3.4)}Đã gửi lời mời tới lan@vidu.vn.</div>
  <div class="h" style="margin-top:60px">Lời mời đang chờ · 1</div>
  <div class="row between" style="margin-top:34px;border:3px solid #dbe6e0;border-radius:24px;padding:28px 32px" id="s2pend">
   <div><div class="text" style="font-weight:800">lan@vidu.vn</div><div class="small">Thành viên · hết hạn sau 7 ngày</div></div>
   <div class="row" style="gap:16px"><span class="pill">Gửi lại</span><span class="pill">Hủy</span></div>
  </div>
 </div>
</div>
<div class="tile dark side" id="s2side" style="left:1228px;top:264px;width:596px;height:644px">
 <div class="lead">Lời mời có hạn</div>
 <div class="num" id="s2seven" style="color:#79dfb6;font-size:150px">7 ngày</div>
 <div id="s2days" class="row" style="gap:12px">{"".join('<span style="width:58px;height:58px;border-radius:14px;background:#79dfb6;display:block"></span>' for _ in range(7))}</div>
 <div class="lead">Người được mời đăng nhập<br>bằng đúng email đó.</div>
</div>
"""
j2 = morph(H1, H2, "#s2hero") + """
inX("#s2side",S+.45);dim("#s2side",S+1.2,.65);gsap.set(["#s2confirm","#s2done"],{autoAlpha:0});
cursorIn(S+.5,1180,850);move(at("s2field",.6,.7),P[0]-.05,.5);click(at("s2field",.6,.7),P[0]+.5);ring("#s2field",P[0]+.5);
type("#s2email","lan@vidu.vn",P[0]+.6,1);
move(at("s2role",.93,.7),P[0]+1.8,.55);click(at("s2role",.93,.7),P[0]+2.4,"#s2role");ring("#s2role",P[0]+2.4);
move(at("s2review",.9,.75),P[1]-.3,.5);click(at("s2review",.9,.75),C.review,"#s2review");
swap("#s2form","#s2confirm",C.review+.15);
move(at("s2send",.9,.75),C.review+.6,.55);click(at("s2send",.9,.75),C.send,"#s2send");
swap("#s2confirm","#s2done",C.send+.15);cursorOut(C.send+.5);pop("#s2pend",C.send+.6,{from:.9});
tl.to("#s2side",{opacity:1,duration:.3},P[2]-.2);dim("#s2hero",C.send+.9,.45);
pop("#s2seven",P[2]+.1,{from:.5});pop("#s2days span",P[2]+.4,{s:.1,from:.2});
"""

# ---------------------------------------------------------------- s3: add Lan to the team
s3 = f"""
<div class="tile" id="s3hero" style="{box(H3)}">
 <div class="row between"><div class="h">Tất cả thành viên</div><span class="pill">2 thành viên · 1 nhóm</span></div>
 <div class="trow th" style="margin-top:24px"><span>Thành viên</span><span data-layout-allow-overlap>Vai trò</span><span data-layout-allow-overlap>Nhóm</span><span></span></div>
 <div class="trow"><span class="who"><span class="avatar">M</span>Minh · Bạn</span><span>Chủ công ty</span><span>—</span><span></span></div>
 <div class="trow" id="s3lan"><span class="who"><span class="avatar">L</span>Lan</span><span>Thành viên</span>
  <span class="cell"><span id="s3none" data-layout-allow-overlap>—</span><span id="s3chip" class="pill mint">Sự kiện</span></span>
  <span class="dots" id="s3dots" data-t="s3dots">{svg(DOTS, 40, width=4)}</span></div>
</div>
<div class="menu" id="s3menu" data-layout-allow-overlap style="right:auto;left:1320px;top:750px"><div id="s3add" data-t="s3add">Thêm vào nhóm</div></div>
<div id="s3veil" data-layout-allow-overlap></div>
<div class="tile" id="s3dlg" data-layout-allow-overlap>
 <div class="h" style="font-size:44px">Thêm vào nhóm · Lan</div>
 <div class="label" style="margin-top:32px">Nhóm</div>
 <div class="field sel">Sự kiện {svg(DOWN, 40)}</div>
 <div class="foot"><span class="btn" id="s3save" data-t="s3save">Lưu</span></div>
</div>
"""
j3 = morph(H2, H3, "#s3hero") + """
gsap.set(["#s3menu","#s3veil","#s3dlg","#s3chip"],{autoAlpha:0});
inUp("#s3hero .trow",S+.55,{s:.1,y:24});
cursorIn(S+.6,1400,850);ring("#s3lan",P[0]+.4);
move(at("s3dots",.72,.72),P[0]+.3,.7);click(at("s3dots",.72,.72),C.menu,"#s3dots");
pop("#s3menu",C.menu+.1,{from:.85});
move(at("s3add",.93,.75),C.pick-.5,.45);click(at("s3add",.93,.75),C.pick,"#s3add");
tl.to("#s3menu",{autoAlpha:0,duration:.15},C.pick+.15);tl.to("#s3veil",{autoAlpha:1,duration:.25},C.pick+.15);pop("#s3dlg",C.pick+.2,{from:.85});
move(at("s3save",.88,.75),C.pick+.5,.55);click(at("s3save",.88,.75),C.save,"#s3save");
out(["#s3dlg","#s3veil"],C.save+.15,{y:0});cursorOut(C.save+.5);
tl.to("#s3none",{autoAlpha:0,duration:.15},C.save+.35);pop("#s3chip",C.save+.45,{from:2});
tl.to("#s3lan",{backgroundColor:"#eef8f3",duration:.3},P[1]);
tl.to("#s3chip",{scale:1.14,duration:.3,yoyo:true,repeat:3,ease:"sine.inOut"},P[1]+.4);
"""

# ---------------------------------------------------------------- s4: add the customer
s4 = f"""
<div class="tile" id="s4hero" style="{box(H4, 'padding:0')}">
 <div class="pane" id="s4page">
  <div class="h">Khách hàng</div>
  <div style="margin-top:120px;text-align:center"><span class="btn" id="s4new" data-t="s4new">Thêm khách hàng</span></div>
 </div>
 <div class="pane" id="s4dlg" style="padding-top:28px">
  <div class="h">Thêm khách hàng</div>
  <div class="label" style="margin-top:16px">Tên khách hàng</div>
  <div class="field" id="s4field" data-t="s4field"><span id="s4name"></span></div>
  <div class="label" style="margin-top:18px">Loại khách</div>
  <div class="field sel">Công ty {svg(DOWN, 40)}</div>
  <div class="small" style="margin-top:22px">Điện thoại, email, bước tiếp theo: không bắt buộc</div>
  <div class="foot" style="margin-top:14px"><span class="btn" id="s4save" data-t="s4save" style="padding:16px 56px">Lưu</span></div>
 </div>
</div>
<div class="tile" id="s4side" style="left:1128px;top:264px;width:696px;height:644px">
 <div class="eyebrow">Danh sách khách hàng</div>
 <div class="item" id="s4row" style="margin-top:30px;border:3px solid #dbe6e0;border-radius:24px;padding:26px 28px"><span class="avatar">HM</span><div><div>Cửa hàng Hoa Mai</div><div class="small">Công ty</div></div></div>
 <div style="height:20px;border-radius:10px;background:#eef3f0;margin-top:40px;width:80%"></div>
 <div style="height:20px;border-radius:10px;background:#eef3f0;margin-top:26px;width:60%"></div>
</div>
"""
j4 = morph(H3, H4, "#s4hero") + """
inX("#s4side",S+.45);dim("#s4side",S+1,.4);gsap.set(["#s4dlg","#s4row"],{autoAlpha:0});
cursorIn(S+.45,1000,850);ring("#s4new",S+.6);move(at("s4new",.92,.75),S+.5,.55);click(at("s4new",.92,.75),C.open,"#s4new");
swap("#s4page","#s4dlg",C.open+.1);
move(at("s4field",.85,.7),C.open+.45,.4);ring("#s4field",C.open+.9);
type("#s4name","Cửa hàng Hoa Mai",P[1]-.1,1);
move(at("s4save",.82,.75),P[1]+1,.5);click(at("s4save",.82,.75),C.save,"#s4save");
tl.to("#s4side",{opacity:1,duration:.3},C.save);dim("#s4hero",C.save+.2,.5);
pop("#s4row",C.save+.25,{from:.6});ring("#s4row",C.save+.6);
"""

# ---------------------------------------------------------------- s5: project from a template
checks = "".join(f'<span class="chk"><i>{svg(TICK, 28, width=4)}</i>{n}</span>'
                 for n in ["Nhận yêu cầu", "Duyệt kế hoạch", "Sản xuất", "Tổng duyệt", "Nghiệm thu"])
s5 = f"""
<div class="tile" id="s5hero" style="{box(H5, 'padding:0')}">
 <div class="pane" id="s5page" style="text-align:center">
  <span class="ic" style="margin-top:40px">{svg(FOLDER, 64)}</span>
  <div class="h" style="margin-top:30px">Chưa có dự án</div>
  <div class="lead" style="margin-top:14px">Dùng mẫu Sự kiện hoặc Social để có sẵn 5 việc khởi đầu.</div>
  <div style="margin-top:46px"><span class="btn" id="s5new" data-t="s5new">Tạo dự án</span></div>
 </div>
 <div class="pane" id="s5dlg" style="padding-top:16px;padding-bottom:12px">
  <div class="h" style="font-size:46px">Tạo dự án</div>
  <div class="row" style="gap:24px;margin-top:12px;align-items:stretch">
   <div class="tpl" id="s5ev" data-t="s5ev"><strong>Sự kiện</strong><span>Nhận yêu cầu, Duyệt kế hoạch, Sản xuất, Tổng duyệt, Nghiệm thu</span><em id="s5on">{svg(TICK, 30, width=4)}</em></div>
   <div class="tpl" id="s5so" data-t="s5so"><strong>Social</strong><span>Lên ý tưởng, Viết bản nháp, Duyệt nội dung, Lên lịch đăng, Tổng kết</span></div>
   <div class="tpl" id="s5bl"><strong>Trống</strong><span>Tự thêm việc từ đầu</span></div>
  </div>
  <div class="row" style="gap:24px;margin-top:12px;align-items:flex-start">
   <div style="flex:1"><div class="label">Tên dự án</div><div class="field" id="s5field" data-t="s5field"><span id="s5name"></span></div></div>
   <div style="flex:1"><div class="label">Khách hàng</div><div class="field sel" id="s5cus">Cửa hàng Hoa Mai {svg(DOWN, 36)}</div></div>
   <div style="flex:1"><div class="label">Nhóm</div><div class="field sel" id="s5team">Sự kiện {svg(DOWN, 36)}</div></div>
  </div>
  <div class="label" style="margin-top:12px">Việc tạo sẵn</div>
  <div class="row between" id="s5checks">{checks}</div>
  <div class="row between" style="margin-top:14px"><div style="height:80px"><div class="toast" id="s5ok" style="padding:18px 28px">{svg(TICK, 40, "#79dfb6", 3.4)}Đã tạo dự án “Tiệc cuối năm” với 5 việc.</div></div>
   <span class="btn" id="s5save" data-t="s5save" style="padding:18px 46px">Tạo dự án</span></div>
 </div>
</div>
"""
j5 = morph(H4, H5, "#s5hero") + """
gsap.set(["#s5dlg","#s5ok"],{autoAlpha:0});
cursorIn(S+.45,1300,850);ring("#s5new",S+.6);move(at("s5new",.92,.75),S+.5,.55);click(at("s5new",.92,.75),C.open,"#s5new");
swap("#s5page","#s5dlg",C.open+.1);
move(at("s5so",.88,.82),P[1]-.1,.6);ring("#s5so",P[1]+.45);
tl.to("#s5so",{boxShadow:"0 0 0 0 rgba(0,0,0,0)",duration:.25},P[1]+1.05);
move(at("s5ev",.9,.84),P[1]+.9,.55);click(at("s5ev",.9,.84),C.event,"#s5ev");
gsap.set("#s5ev",{backgroundColor:"#dff3ea",borderColor:"#076b4d"});pop("#s5on",C.event+.05,{from:.2});
move(at("s5field",.9,.7),C.event+.25,.4);type("#s5name","Tiệc cuối năm",C.event+.5,.8);
tl.to("#s5checks .chk",{scale:1.1,duration:.18,yoyo:true,repeat:1,stagger:.16},P[2]+.1);
move(at("s5save",.9,.75),C.save-.7,.6);click(at("s5save",.9,.75),C.save,"#s5save");
pop("#s5ok",C.save+.25);
"""

# ---------------------------------------------------------------- s6: assign the first task
loose = "".join(f'<div class="task"><span class="box"></span>{n}</div>' for n in ["Nhận yêu cầu", "Duyệt kế hoạch", "Sản xuất"])
s6 = f"""
<div class="tile" id="s6hero" style="{box(H6, 'padding:0')}">
 <div class="pane" id="s6page">
  <div class="row between"><div class="h">Hôm nay</div><span class="btn" id="s6new" data-t="s6new">Tạo công việc</span></div>
  <div class="grp" style="margin-top:24px">Chưa có hạn · 5</div>{loose}
 </div>
 <div class="pane" id="s6dlg" style="padding-top:28px">
  <div class="h">Tạo công việc</div>
  <div class="label" style="margin-top:14px">Tên công việc</div>
  <div class="field" id="s6field" data-t="s6field"><span id="s6name"></span></div>
  <div class="row" style="gap:24px;margin-top:18px;align-items:flex-start">
   <div style="flex:1"><div class="label">Dự án</div><div class="field sel">Tiệc cuối năm {svg(DOWN, 36)}</div></div>
   <div style="flex:1;position:relative"><div class="label">Phụ trách</div>
    <div class="field sel" id="s6who" data-t="s6who"><span class="val"><span id="s6me">Minh</span><span id="s6lan">Lan</span></span>{svg(DOWN, 36)}</div>
    <div class="opt" id="s6opt" data-layout-allow-overlap style="top:136px"><div id="s6pick" data-t="s6pick" style="background:#dff3ea">Lan</div><div>Minh</div></div></div>
  </div>
  <div class="row" style="gap:24px;margin-top:18px;align-items:flex-start">
   <div style="flex:1"><div class="label">Hạn chót</div><div class="field" id="s6due" data-t="s6due"><span id="s6date"></span></div></div>
   <div style="flex:1;padding-top:62px;text-align:right"><span class="btn" id="s6save" data-t="s6save" style="padding:20px 40px">Tạo công việc</span></div>
  </div>
 </div>
</div>
<div class="tile dark side" id="s6side" style="left:1228px;top:264px;width:596px;height:644px">
 <span class="ic">{svg(TASK, 64)}</span>
 <div class="big" style="font-size:46px">Đặt in phông nền</div>
 <div class="row" id="s6a" style="gap:20px"><span class="avatar">L</span><span class="big" style="font-size:44px">Lan</span></div>
 <div id="s6b"><span class="pill amber" style="font-size:34px">Thứ Sáu, 18/12</span></div>
</div>
"""
j6 = morph(H5, H6, "#s6hero") + """
inX("#s6side",S+.45);gsap.set(["#s6dlg","#s6opt","#s6lan"],{autoAlpha:0});gsap.set(["#s6a","#s6b"],{autoAlpha:0});dim("#s6side",S+1,.4);
cursorIn(S+.45,1150,850);ring("#s6new",S+.6);move(at("s6new",.92,.75),S+.5,.55);click(at("s6new",.92,.75),C.open,"#s6new");
swap("#s6page","#s6dlg",C.open+.1);
type("#s6name","Đặt in phông nền",C.open+.55,.8);
move(at("s6who",.92,.72),P[1]-.35,.6);click(at("s6who",.92,.72),C.who,"#s6who");ring("#s6who",C.who);
pop("#s6opt",C.who+.08,{from:.9});
move(at("s6pick",.8,.7),C.who+.3,.4);click(at("s6pick",.8,.7),C.lan);
tl.to("#s6opt",{autoAlpha:0,duration:.15},C.lan+.12);tl.to("#s6me",{autoAlpha:0,duration:.1},C.lan+.12);tl.to("#s6lan",{autoAlpha:1,duration:.2},C.lan+.2);
tl.to("#s6side",{opacity:1,duration:.3},C.lan+.2);pop("#s6a",C.lan+.3,{from:.6});
move(at("s6due",.85,.7),C.due-.55,.5);click(at("s6due",.85,.7),C.due);ring("#s6due",C.due);
type("#s6date","18/12/2026",C.due+.1,.5);pop("#s6b",C.due+.55,{from:.6});
move(at("s6save",.9,.75),C.due+.75,.5);click(at("s6save",.9,.75),C.save,"#s6save");
"""

# ---------------------------------------------------------------- s7: Lan's Today page
s7 = f"""
<div class="tile note" id="s7hero" style="{box(H7)}">
 <div class="row between"><div class="big">Hôm nay bạn không có việc đến hạn.</div><span class="pill green">Tài khoản của Lan</span></div>
 <div class="text" id="s7next" style="margin-top:14px">Tiếp theo: Đặt in phông nền · T6, 18/12</div>
 <div style="margin-top:18px"><span class="pill" style="background:#fff">Mở việc</span></div>
</div>
<div class="tile" id="s7list" style="left:96px;top:558px;width:1728px;height:350px;padding:24px 48px">
 <div class="eyebrow">Công việc</div>
 <div class="grp">Tuần này · 1</div>
 <div class="task" id="s7row" data-t="s7row" style="min-height:120px;border:3px solid #dbe6e0;border-radius:22px;padding:0 28px">
  <span class="box"></span><div style="flex:1"><div>Đặt in phông nền</div><div class="small">Tiệc cuối năm</div></div>
  <span class="pill">Chưa bắt đầu</span><span class="pill amber">T6, 18/12</span></div>
 <div class="grp" style="margin-top:8px">Chưa có hạn · 5</div>
</div>
"""
j7 = morph(H6, H7, "#s7hero") + """
inUp("#s7list",S+.45,{y:60});gsap.set("#s7row",{autoAlpha:0});
inX("#s7row",P[0]+.3,{x:220});ring("#s7row",P[0]+.9);dim("#s7hero",P[0]+1,.75);
tl.to("#s7hero",{opacity:1,duration:.3},P[0]+2.2);
cursorIn(P[0]+1,1500,850);move(at("s7row",.55,.62),P[0]+1.2,.9);
"""

VIDEO = {
    "file": "a3-lap-nhom-giao-viec",
    "org": "DIGITOP",
    "steps": ["Lập nhóm", "Khách hàng", "Dự án", "Giao việc"],
    "css": CSS,
    "end": {"headline": "Lập nhóm, tạo dự án,<br>giao việc đầu tiên", "url": "topbxb.digitop.vn", "at": (0, 4.2)},
    "scenes": [
        {"id": "s1", "step": 0, "title": "Tạo nhóm trước", "own_entrance": True, "tail": .6,
         "phrases": ["Từ con số không đến việc đầu tiên, trong ít phút.", "Tạo nhóm trước, ví dụ Sự kiện.",
                     "Mỗi dự án thuộc về một nhóm."],
         "html": s1, "cues": {"save": ("click", 1, 2.5)}, "js": j1},
        {"id": "s2", "step": 0, "title": "Mời đồng nghiệp", "own_entrance": True, "tail": .6,
         "phrases": ["Mời đồng nghiệp bằng email, chọn vai trò,", "xem trước rồi gửi.", "Lời mời có hạn bảy ngày."],
         "html": s2, "cues": {"review": ("click", 1, .25), "send": ("click", 1, 1.55)}, "js": j2},
        {"id": "s3", "step": 0, "title": "Thêm vào nhóm", "own_entrance": True, "tail": .6,
         "phrases": ["Họ đăng nhập xong, bạn thêm vào nhóm.", "Vào nhóm rồi, họ mới nhận được việc."],
         "html": s3, "cues": {"menu": ("click", 0, 1.05), "pick": ("click", 0, 1.75), "save": ("click", 0, 2.85)}, "js": j3},
        {"id": "s4", "step": 1, "title": "Thêm khách hàng", "own_entrance": True, "tail": 1.9,
         "phrases": ["Thêm khách hàng,", "chỉ cần tên."],
         "html": s4, "cues": {"open": ("click", 0, .7), "save": ("click", 1, 1.55)}, "js": j4},
        {"id": "s5", "step": 2, "title": "Tạo dự án từ mẫu", "own_entrance": True, "tail": 1.6,
         "phrases": ["Bấm Tạo dự án,", "chọn mẫu Sự kiện hoặc Social.", "Mỗi mẫu có năm việc sẵn."],
         "html": s5, "cues": {"open": ("click", 0, .7), "event": ("click", 1, 1.6), "save": ("click", 2, 1.7),
                              "made": ("done", 2, 2.0)}, "js": j5},
        {"id": "s6", "step": 3, "title": "Giao việc đầu tiên", "own_entrance": True, "tail": 2.4,
         "phrases": ["Bấm Tạo công việc,", "chọn người phụ trách và hạn chót."],
         "html": s6, "cues": {"open": ("click", 0, .7), "who": ("click", 1, .3), "lan": ("click", 1, 1.05),
                              "due": ("click", 1, 1.8), "save": ("click", 1, 3.15)}, "js": j6},
        {"id": "s7", "step": 3, "title": "Chào buổi sáng, Lan.", "own_entrance": True, "tail": 6.5,
         "phrases": ["Việc hiện ngay trên trang Hôm nay của Lan."],
         "html": s7, "cues": {"arrive": ("done", 0, .5)}, "js": j7},
    ],
}
