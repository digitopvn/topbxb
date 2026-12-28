"""B4: private reminders through Dewee.

Command phrases come from docs/configuration.vi.md and docs/acceptance.vi.md; reminder texts follow
src/automation/reminder-candidates.ts and private-routes.ts. Dewee's free replies are illustrative.
"""

CSS = """
.send{margin-left:auto;width:66px;height:66px;border-radius:50%;background:#076b4d;color:#fff;display:flex;align-items:center;justify-content:center;font-size:32px;font-weight:800;flex:none}
.composer{position:relative;gap:20px}
.typed{position:absolute;left:34px;top:0;height:100%;display:flex;align-items:center;font-size:30px;font-weight:700;color:#10201a;white-space:nowrap}
.note{border-radius:26px;background:#f3f7f5;border:2px solid #dbe6e0;padding:28px 32px;font-size:32px;font-weight:700;line-height:1.55}
.note b{color:#076b4d}
.code{border-radius:24px;border:3px dashed #079467;background:#eef8f3;padding:26px 30px;font-size:36px;font-weight:800;line-height:1.6}
.quiet{position:absolute;top:0;height:74px;background:#11362a;color:#bfe3d4;font-size:28px;font-weight:700;display:flex;align-items:center;justify-content:center;white-space:nowrap}
.dchip{display:inline-flex;align-items:center;justify-content:center;width:92px;height:80px;border-radius:20px;background:#eef3f0;border:3px solid #dbe6e0;font-size:32px;font-weight:800;position:relative}
.dchip b{position:absolute;left:-3px;top:-3px;right:-3px;bottom:-3px;border-radius:20px;background:#076b4d;color:#fff;display:flex;align-items:center;justify-content:center;opacity:0}
#s5 .msg{font-size:29px;max-width:92%;padding:14px 26px}
"""


def chat(sid, left, width, messages, drafts):
    """A private Discord chat with Dewee; each draft is typed in the composer before it is sent."""
    typed = "".join(f'<span class="typed" id="{sid}d{i}"></span>' for i in range(drafts))
    return (f'<div class="chat" id="{sid}chat" style="left:{left}px;top:264px;width:{width}px;height:644px">'
            '<div class="chat-bar"><span class="avatar">D</span>Dewee<span class="pill">Tin riêng · Discord</span></div>'
            f'<div class="chat-body">{messages}</div>'
            f'<div class="composer"><span id="{sid}ph">Nhắn cho Dewee</span>{typed}<span class="send" id="{sid}send" data-t="{sid}send">➤</span></div></div>')


# type a draft, press send, and let the bubble take its place
SAY = """
const say=(sid,i,text,msg,t,d)=>{const box=sid+"d"+i,send=sid.slice(1)+"send";
 tl.to(sid+"ph",{autoAlpha:0,duration:.1},t-.05);type(box,text,t,d);
 move(at(send,.6,.65),t+d-.45,.5);click(at(send,.6,.65),t+d+.1,sid+"send");
 tl.to(box,{autoAlpha:0,duration:.1},t+d+.18);tl.to(sid+"ph",{autoAlpha:1,duration:.15},t+d+.3);bubble(msg,t+d+.2)};
"""

# ---- beat 1
S1 = """
<div class="tile dark" id="s1clock" style="left:96px;top:264px;width:764px;height:644px;display:flex;flex-direction:column;align-items:center;justify-content:center">
 <div id="s1time" style="font-size:220px;font-weight:800;letter-spacing:-.04em;line-height:1.2">08:30</div>
 <div class="big" style="color:#bfe3d4;margin-top:10px">Thứ Sáu · 25/12</div>
</div>
<div class="tile" id="s1msg" style="left:900px;top:364px;width:924px;height:444px;padding:48px 56px">
 <div class="row" style="gap:24px"><span class="avatar" style="background:#076b4d;color:#fff">D</span><div><div class="text">Dewee</div><div class="small">Tin riêng · Discord</div></div></div>
 <div class="big" style="margin-top:46px">DIGITOP</div>
 <div class="text" style="font-size:46px;margin-top:10px">Bạn còn 3 việc đang mở.</div>
</div>
"""
J1 = """
inUp("#s1clock",S+.08,{y:60});pop("#s1time",S+.3,{from:.6});
tl.fromTo("#s1msg",{autoAlpha:0,x:120},{autoAlpha:1,x:0,duration:.6,ease:"expo.out"},P[0]+1.0);
tl.to("#s1time",{scale:1.05,duration:.2,yoyo:true,repeat:1},P[0]+.9);ring("#s1msg",P[0]+1.5);
"""

# ---- beats 2 and 3: connect, then confirm with the code
S2 = (chat("s2", 96, 1100,
           '<div class="msg me" id="s2m1">Kết nối nhắc việc TOPBXB tại đây</div>'
           '<div class="msg" id="s2m2">DIGITOP · Discord — Gõ “nhắc việc xác nhận ••••••••” trong tin riêng này hoặc xác nhận trên Dewee.</div>'
           '<div class="msg me" id="s2m3">nhắc việc xác nhận ••••••••</div>', 2)
      + '<div class="tile" id="s2side" style="left:1220px;top:264px;width:604px;height:644px">'
      '<div id="s2where" style="position:absolute;left:48px;right:48px;top:44px">'
      '<div class="eyebrow">Nhắn ở đâu?</div><div class="big" style="margin-top:30px">Tin nhắn riêng</div>'
      '<div class="row" style="gap:14px;margin-top:36px"><span class="pill green">Discord</span><span class="pill">Telegram</span><span class="pill">Zalo</span></div>'
      '<div class="note" style="margin-top:56px">Không làm việc này<br>trong <b>nhóm chat</b>.</div></div>'
      '<div id="s2how" style="position:absolute;left:48px;right:48px;top:44px">'
      '<div class="eyebrow">Bạn tự gõ</div><div class="code" style="margin-top:36px">nhắc việc xác nhận<br><span style="letter-spacing:.16em">••••••••</span></div>'
      '<div class="note" style="margin-top:44px">Cùng cuộc trò chuyện,<br>hoặc xác nhận trên <b>Dewee</b>.</div></div></div>')
J2 = SAY + """
inUp("#s2chat",S+.1,{y:60});inX("#s2side",S+.25);gsap.set("#s2how",{autoAlpha:0});
gsap.set(["#s2m1","#s2m2","#s2m3"],{autoAlpha:0});
inUp("#s2where>*",S+.45,{y:24,s:.1,d:.4});
cursorIn(S+.3,1060,760);say("#s2",0,"Kết nối nhắc việc TOPBXB tại đây","#s2m1",P[0]+.2,P[1]-P[0]-.3);
ring("#s2chat",P[1]);tl.to("#s2where .note",{scale:1.04,duration:.25,yoyo:true,repeat:1},P[1]+.8);
bubble("#s2m2",P[2]);
out("#s2where",P[2]+.1);inUp("#s2how",P[2]+.35,{y:30});
tl.to("#s2how .code",{scale:1.05,duration:.25,yoyo:true,repeat:1},P[3]);
say("#s2",1,"nhắc việc xác nhận ••••••••","#s2m3",P[3]+.35,P[4]-P[3]-.6);
ring("#s2side",P[3]);
"""

# ---- beat 4: turn reminders on, with hours
BAR_W = 1632
X = lambda hours: round(BAR_W * hours / 24)
S3 = ('<div class="tile" id="s3ask" style="left:96px;top:264px;width:1728px;height:250px;padding:34px 48px">'
      '<div class="row" style="gap:20px"><span class="avatar" style="background:#076b4d;color:#fff">D</span><span class="eyebrow">Bạn nhắn Dewee</span></div>'
      '<span class="send" id="s3send" data-t="s3send" style="position:absolute;right:40px;top:30px">➤</span>'
      '<div style="margin-top:20px;font-size:34px;font-weight:700;line-height:1.6;color:#076b4d">'
      '<div id="s3l1" style="height:55px;white-space:nowrap"></div><div id="s3l2" style="height:55px;white-space:nowrap"></div></div></div>'
      '<div class="tile" id="s3clock" style="left:96px;top:538px;width:1728px;height:370px;padding:34px 48px">'
      '<div class="row between"><div class="row" style="gap:14px">'
      + "".join(f'<span class="dchip">{d}<b class="on">{d}</b></span>' for d in ("T2", "T3", "T4", "T5", "T6"))
      + '<span class="dchip" style="color:#5c7267">T7</span><span class="dchip" style="color:#5c7267">CN</span></div>'
      '<span class="pill">Giờ Việt Nam</span></div>'
      f'<div style="position:relative;width:{BAR_W}px;height:74px;margin-top:100px;border-radius:20px;background:#cfe5da">'
      f'<div class="quiet" id="s3q1" style="left:0;width:{X(8)}px;border-radius:20px 0 0 20px;transform-origin:0 50%">Yên lặng</div>'
      f'<div class="quiet" id="s3q2" style="left:{X(18.5)}px;width:{BAR_W - X(18.5)}px;border-radius:0 20px 20px 0;transform-origin:100% 50%">Yên lặng</div>'
      f'<div id="s3brief" style="position:absolute;left:{X(8.5) - 4}px;top:-66px;height:140px;border-left:8px solid #d9822b;padding-left:16px;font-size:32px;font-weight:800;white-space:nowrap">08:30 · Bản tin</div>'
      f'<div class="small" data-layout-allow-overflow style="position:absolute;left:{X(8) - 36}px;top:86px">08:00</div><div class="small" data-layout-allow-overflow style="position:absolute;left:{X(18.5) - 40}px;top:86px">18:30</div>'
      '</div></div>')
J3 = """
inUp("#s3ask",S+.1,{y:50});inUp("#s3clock",S+.25,{y:60});gsap.set(["#s3brief"],{autoAlpha:0});
gsap.set(["#s3q1","#s3q2"],{scaleX:0});
const d=(P[2]-P[0]-.4)/2;
type("#s3l1","Bật nhắc việc công ty này qua Discord riêng. Báo việc lúc 8 giờ 30 các ngày trong tuần,",P[0],d);
type("#s3l2","giữ yên lặng từ 18 giờ 30 đến 8 giờ sáng theo giờ Việt Nam.",P[0]+d,d*.75);
ring("#s3ask",P[0]);
cursorIn(P[1],1500,640);move(at("s3send",.6,.65),P[2]-.9,.7);click(at("s3send",.6,.65),P[2]-.1,"#s3send");
pop("#s3brief",P[1]+.1,{from:.8});
tl.to("#s3clock .on",{autoAlpha:1,duration:.2,stagger:.14},P[1]+.7);
tl.to("#s3q2",{scaleX:1,duration:.6,ease:"expo.out"},P[2]+.2);
tl.to("#s3q1",{scaleX:1,duration:.6,ease:"expo.out"},P[3]+.1);
tl.to("#s3brief",{scale:1.08,transformOrigin:"0% 0%",duration:.3,yoyo:true,repeat:1},P[3]+.9);
"""

# ---- beat 5: what arrives
S4 = """
<div class="tile" id="s4brief" style="left:96px;top:264px;width:852px;height:644px">
 <div class="row between"><span class="eyebrow">Bản tin buổi sáng</span><span class="pill">08:30</span></div>
 <div class="note" id="s4m1" style="margin-top:40px;font-size:34px;line-height:1.9">DIGITOP<br>Bạn còn 3 việc đang mở.<br>• Đặt in phông nền · Tiệc cuối năm<br>• Gọi chốt thực đơn · Tiệc cuối năm<br>• Gửi báo giá âm thanh · Tiệc cuối năm</div>
 <div class="small" id="s4only" style="margin-top:30px">Chỉ gửi vào tin riêng của bạn</div>
</div>
<div class="tile dark" id="s4soon" style="left:972px;top:264px;width:852px;height:644px">
 <div class="eyebrow">Việc có giờ hạn</div>
 <div class="row between" style="margin-top:40px">
  <div><div id="s4t1" style="font-size:96px;font-weight:800;line-height:1.3;color:#79dfb6">09:00</div><div class="small">tin nhắc đến</div></div>
  <div style="font-size:64px;font-weight:800">→</div>
  <div><div style="font-size:96px;font-weight:800;line-height:1.3">11:00</div><div class="small">hạn của việc</div></div>
 </div>
 <div class="note" id="s4m2" style="margin-top:44px;color:#10201a">DIGITOP<br>Sắp đến hạn · Tiệc cuối năm ·<br>Đặt in phông nền · 11:00 25/12/26</div>
</div>
"""
J4 = """
inUp("#s4brief",S+.1,{y:60});inUp("#s4soon",S+.25,{y:60});
inUp("#s4m1",S+.45,{y:30});inUp("#s4only",P[0]+.9,{y:20});ring("#s4brief",P[0]);dim("#s4soon",P[0],.45);
dim("#s4soon",P[1]-.1,1);dim("#s4brief",P[1]-.1,.45);ring("#s4soon",P[1]);
pop("#s4t1",P[1]+.3,{from:.6});inUp("#s4m2",P[2]+.1,{y:30});
tl.to("#s4m2",{scale:1.04,duration:.25,yoyo:true,repeat:1},P[2]+1.0);
"""

# ---- beat 6: snooze the one task the reminder was about
S5 = (chat("s5", 96, 1100,
           '<div class="msg" id="s5m1">DIGITOP<br>Sắp đến hạn · Tiệc cuối năm ·<br>Đặt in phông nền · 11:00 25/12/26</div>'
           '<div class="msg me" id="s5m2">Nhắc lại sau 30 phút</div>'
           '<div class="msg" id="s5m3">Được, mình sẽ nhắc lại việc này lúc 9 giờ 30.</div>', 1)
      + '<div class="tile" id="s5side" style="left:1220px;top:264px;width:604px;height:644px">'
      '<div class="eyebrow">Hẹn nhắc lại</div>'
      '<div style="position:relative;height:150px;margin-top:30px">'
      '<div id="s5a" style="position:absolute;font-size:120px;font-weight:800;line-height:1.25">09:00</div>'
      '<div id="s5b" style="position:absolute;font-size:120px;font-weight:800;line-height:1.25;color:#076b4d">09:30</div></div>'
      '<div class="small" style="margin-top:6px">một lần, trong giờ làm việc</div>'
      '<div class="note" id="s5again" style="margin-top:40px">DIGITOP<br>Nhắc lại · Tiệc cuối năm ·<br>Đặt in phông nền ·<br>11:00 25/12/26</div></div>')
J5 = SAY + """
inUp("#s5chat",S+.1,{y:60});inX("#s5side",S+.25);gsap.set(["#s5b","#s5again"],{autoAlpha:0});
gsap.set(["#s5m2","#s5m3"],{autoAlpha:0});bubble("#s5m1",S+.4);
ring("#s5chat",P[0]);cursorIn(S+.4,1060,760);
say("#s5",0,"Nhắc lại sau 30 phút","#s5m2",P[0]+.4,P[1]-P[0]-.4);
bubble("#s5m3",P[1]+1.1);
out("#s5a",P[1]+1.0);inUp("#s5b",P[1]+1.2,{y:40});ring("#s5side",P[1]+1.0);
inUp("#s5again",P[2]+.2,{y:40});dim("#s5chat",P[2]+.9,.7);
"""

# ---- beat 7: pause, this company only
S6 = (chat("s6", 96, 1100,
           '<div class="msg me" id="s6m1">Tạm dừng nhắc việc</div>'
           '<div class="msg" id="s6m2">Đã tạm dừng lịch nhắc của bạn ở DIGITOP.</div>', 1)
      + '<div class="tile" id="s6side" style="left:1220px;top:264px;width:604px;height:644px;text-align:center">'
      '<div class="eyebrow">Lịch nhắc · DIGITOP</div>'
      '<div id="s6icon" style="width:230px;height:230px;border-radius:50%;background:#eef3f0;margin:56px auto 0;display:flex;align-items:center;justify-content:center;gap:30px">'
      '<i style="width:34px;height:104px;border-radius:12px;background:#076b4d"></i><i style="width:34px;height:104px;border-radius:12px;background:#076b4d"></i></div>'
      '<div style="position:relative;height:80px;margin-top:46px">'
      '<span class="pill mint" id="s6on" style="position:absolute;left:50%;transform:translateX(-50%)">Đang bật</span>'
      '<span class="pill amber" id="s6off" style="position:absolute;left:50%;transform:translateX(-50%)">Đã tạm dừng</span></div>'
      '<div class="small" id="s6only" style="margin-top:26px">Công ty khác vẫn nhắc như cũ</div></div>')
J6 = SAY + """
inUp("#s6chat",S+.1,{y:60});inX("#s6side",S+.25);gsap.set(["#s6off","#s6only"],{autoAlpha:0});
gsap.set(["#s6m1","#s6m2"],{autoAlpha:0});
cursorIn(S+.3,1060,760);say("#s6",0,"Tạm dừng nhắc việc","#s6m1",P[0]+.2,P[1]-P[0]);
bubble("#s6m2",P[1]+1.0);
tl.to("#s6on",{autoAlpha:0,duration:.2},P[1]+1.0);tl.to("#s6off",{autoAlpha:1,duration:.3},P[1]+1.15);
ring("#s6side",P[1]+1.0);tl.to("#s6icon",{scale:1.1,duration:.25,yoyo:true,repeat:1},P[1]+1.1);
inUp("#s6only",P[1]+1.4,{y:20});
"""

VIDEO = {
    "file": "b4-dewee-nhac-viec",
    "org": "DIGITOP",
    "steps": ["Kết nối", "Chọn giờ", "Nhận tin", "Điều khiển"],
    "css": CSS,
    "end": {"headline": "Để Dewee nhắc bạn đúng lúc", "url": "topbxb.digitop.vn", "at": (1, 2.6)},
    "scenes": [
        {"id": "s1", "step": 0, "title": "Tin nhắc đúng lúc", "own_entrance": True, "min": 3.8, "tail": 1.2,
         "phrases": ["Việc đến hạn, bạn sẽ được nhắc."], "html": S1, "js": J1},
        {"id": "s2", "step": 0, "title": "Kết nối ngay trong tin riêng", "own_entrance": True, "tail": 1.4,
         "phrases": ["Trong tin riêng với Dewee, nhắn:", "Kết nối nhắc việc TOPBXB tại đây.", "Dewee hiện một mã xác nhận.",
                     "Tự gõ nhắc việc xác nhận kèm mã,", "đúng trong cuộc trò chuyện đó."],
         "html": S2, "js": J2},
        {"id": "s3", "step": 1, "title": "Bật nhắc việc và chọn giờ", "own_entrance": True, "tail": 1.2,
         "phrases": ["Tiếp theo, bảo Dewee bật nhắc việc:", "tám giờ rưỡi các ngày trong tuần,",
                     "yên lặng từ sáu giờ rưỡi tối", "đến tám giờ sáng."],
         "html": S3, "js": J3},
        {"id": "s4", "step": 2, "title": "Tin nhắc chỉ đến bạn", "own_entrance": True, "tail": 1.2,
         "phrases": ["Bản tin chỉ gửi riêng cho bạn.", "Việc có giờ được nhắc", "trước hạn hai tiếng."],
         "html": S4, "js": J4},
        {"id": "s5", "step": 3, "title": "Bận thì hẹn lại", "own_entrance": True, "tail": 1.3,
         "phrases": ["Bận thì trả lời ngay tin đó:", "nhắc lại sau ba mươi phút.", "Đến hẹn, Dewee nhắc lại cho bạn."],
         "html": S5, "js": J5},
        {"id": "s6", "step": 3, "title": "Muốn nghỉ thì tạm dừng", "own_entrance": True, "tail": 3.0,
         "phrases": ["Muốn nghỉ, nhắn:", "tạm dừng nhắc việc."], "html": S6, "js": J6},
    ],
}
