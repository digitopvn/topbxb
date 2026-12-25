# B1: connect Dewee to TOPBXB. Labels follow the consent and connections pages of origin/main 0.10.0.
MSG = "Kết nối tài khoản TOPBXB của tôi bằng OAuth"
ASK = "Tôi đang làm ở công ty nào, với vai trò gì?"
SEND = ('<svg viewBox="0 0 24 24" width="34" height="34"><path d="M4 12h15M13 5l7 7-7 7" fill="none" stroke="#fff" '
        'stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>')
TICK = ('<svg viewBox="0 0 40 40" width="40" height="40"><path d="M9 21 L17 29 L32 12" fill="none" stroke="currentColor" '
        'stroke-width="5.5" stroke-linecap="round" stroke-linejoin="round"/></svg>')


def chat(key, body, left, top, width, height, typed=None):
    foot = (f'<span class="draft" id="{key}draft"></span><span class="hintx" id="{key}hint">Nhắn cho Dewee</span>'
            f'<span class="send" data-t="{key}send" id="{key}send">{SEND}</span>') if typed is not None else 'Nhắn cho Dewee'
    return (f'<div class="chat" id="{key}" style="left:{left}px;top:{top}px;width:{width}px;height:{height}px">'
            '<div class="chat-bar"><span class="avatar">D</span>Dewee<span class="pill">Tin nhắn riêng</span></div>'
            f'<div class="chat-body">{body}</div><div class="composer">{foot}</div></div>')


def typing(key, text, at, send):
    return (f'tl.set("#{key}hint",{{autoAlpha:0}},{at});type("#{key}draft",{text!r},{at},{send}-{at}-.3);'
            f'cursorIn({send}-.85,at("{key}send")[0]-190,760);move(at("{key}send",.62,.62),{send}-.7,.6);click(at("{key}send",.62,.62),{send},"#{key}send");'
            f'tl.set("#{key}draft",{{textContent:""}},{send}+.12);tl.set("#{key}hint",{{autoAlpha:1}},{send}+.12);')


def channel(key, name, letter, top):
    return (f'<div class="tile ch" id="{key}" style="left:96px;top:{top}px;width:470px;height:190px">'
            f'<span class="avatar">{letter}</span><span class="big">{name}</span></div>')


CSS = """
.msg{font-size:34px;line-height:1.45;max-width:86%;padding:16px 28px}.chat-bar{font-size:36px}.composer{font-size:34px}
.q{opacity:.45}
.ch{display:flex;align-items:center;gap:34px;padding:0 48px}.ch .avatar{width:96px;height:96px;font-size:44px}
.composer{justify-content:space-between;gap:20px}.draft{color:#10201a;white-space:nowrap;overflow:hidden;flex:1}
.hintx{position:absolute;left:34px}.send{width:70px;height:70px;border-radius:22px;background:#076b4d;display:flex;align-items:center;justify-content:center;flex:none}
.rule{display:flex;align-items:center;gap:26px;border-radius:28px;padding:0 34px;height:150px;font-size:40px;font-weight:800;margin-top:34px;white-space:nowrap}
.rule.ok{background:#dff5ea;color:#06402c}.rule.no{background:#ffe0dd;color:#8c1d14}
.ic{width:66px;height:66px;border-radius:50%;background:#fff;display:flex;align-items:center;justify-content:center;flex:none;font-size:40px}
.url{height:86px;border-bottom:2px solid #e4ece8;display:flex;align-items:center;gap:20px;padding:0 34px;font-size:28px;font-weight:600;color:#42564c;white-space:nowrap}
.url b{flex:1;background:#eef3f0;border-radius:999px;padding:9px 28px;font-weight:600;color:#10201a}
.dot{width:20px;height:20px;border-radius:50%;background:#cddbd4;flex:none}
.card{margin-top:22px;border:2px solid #dbe6e0;border-radius:24px;padding:24px 28px}
.perm{display:flex;align-items:center;gap:22px;font-size:32px;font-weight:600;min-height:88px;border-bottom:2px solid #e4ece8;white-space:nowrap}
.sq{width:50px;height:50px;border-radius:14px;background:#076b4d;color:#fff;display:flex;align-items:center;justify-content:center;flex:none}
.sq.pt{background:#eef3f0;color:#076b4d}
.co{position:relative;display:flex;align-items:center;gap:26px;border:3px solid #dbe6e0;border-radius:24px;padding:0 30px;height:124px;margin-top:18px}
.radio{width:44px;height:44px;border-radius:50%;border:4px solid #8fa99d;flex:none;background:#fff}
.co strong{display:block;font-size:38px;line-height:1.35}.co small{display:block;font-size:28px;color:#42564c;font-weight:600}
.co .pill{position:absolute;right:26px;top:34px}
"""

VIDEO = {
    "file": "b1-ket-noi-dewee",
    "org": "TOPGROUP",
    "steps": ["Nhắn riêng", "Cho phép", "Dùng và ngắt"],
    "css": CSS,
    "end": {"headline": "Kết nối một lần, rồi hỏi việc trong chat", "url": "topbxb.digitop.vn/connections", "at": (1, 1.5)},
    "scenes": [
        {
            "id": "s1", "step": 0, "title": "Hỏi việc ngay trong chat", "own_entrance": True, "tail": 0.8,
            "phrases": ["Hỏi công việc ngay trong chat,", "chỉ cần kết nối một lần."],
            "html": channel("s1a", "Zalo", "Z", 264) + channel("s1b", "Discord", "Di", 491) + channel("s1c", "Telegram", "Te", 718)
            + '<svg class="abs" style="left:0;top:0" width="1920" height="1080" viewBox="0 0 1920 1080">'
            '<g fill="none" stroke="#2bb78a" stroke-width="8" stroke-linecap="round">'
            '<path class="draw l1" pathLength="1" d="M566 359 C670 359 660 586 760 586"/><path class="draw l1" pathLength="1" d="M566 586 L760 586"/>'
            '<path class="draw l1" pathLength="1" d="M566 813 C670 813 660 586 760 586"/><path class="draw l2" pathLength="1" d="M1140 586 L1324 586"/></g></svg>'
            '<div class="tile" id="s1d" style="left:760px;top:446px;width:380px;height:280px;text-align:center"><div class="avatar" style="margin:0 auto 16px;width:104px;height:104px;font-size:48px;background:#076b4d;color:#fff">D</div><div class="big">Dewee</div></div>'
            '<div class="tile dark" id="s1e" style="left:1324px;top:346px;width:500px;height:480px;text-align:center">'
            '<div style="width:112px;height:112px;border-radius:30px;background:#79dfb6;color:#06231a;font-size:60px;font-weight:800;display:flex;align-items:center;justify-content:center;margin:26px auto 24px">T</div>'
            '<div class="title">TOPBXB</div><div class="small">việc của bạn</div><div style="margin-top:34px"><span class="pill mint" id="s1once">Kết nối một lần</span></div></div>',
            "js": 'inX("#s1a,#s1b,#s1c",S+.1,{x:-90,s:.12});pop("#s1d",P[0]+.5);'
                  'tl.to(".l1",{strokeDashoffset:0,duration:.6,stagger:.1},P[0]+.9);'
                  'inX("#s1e",P[1]-.3);tl.to(".l2",{strokeDashoffset:0,duration:.5},P[1]+.2);pop("#s1once",P[1]+.7);ring("#s1e",P[1]+.8);',
        },
        {
            "id": "s2", "step": 0, "title": "Nhắn riêng cho Dewee", "tail": 1.0,
            "phrases": ["Nhắn riêng cho Dewee.", "Không làm việc này trong nhóm."],
            "html": chat("s2c", f'<div class="msg me" id="s2m">{MSG}</div>', 96, 264, 1064, 644, typed=True)
            + '<div class="tile" id="s2r" style="left:1196px;top:264px;width:628px;height:644px"><div class="big">Kết nối ở đâu?</div>'
            '<div class="rule ok" id="s2ok"><span class="ic">✓</span>Tin nhắn riêng</div>'
            '<div class="rule no" id="s2no"><span class="ic">✕</span>Nhóm chat</div>'
            '<div class="small" style="margin-top:44px" id="s2n">Quản trị viên đã thêm<br>TOPBXB vào Dewee.</div></div>',
            "cues": {"send": ("click", 0, 1.6)},
            "js": typing("s2c", MSG, "(S+.3)", "C.send")
                  + 'bubble("#s2m",C.send+.15);inUp("#s2ok",P[0]+.5);ring("#s2c",S+.5);'
                  'cursorOut(C.send+.7);inUp("#s2no",P[1]);inUp("#s2n",P[1]+.8);',
        },
        {
            "id": "s3", "step": 1, "title": "Mở thẻ Đăng nhập", "own_entrance": True, "tail": 1.5,
            "phrases": ["Mở thẻ Đăng nhập", "trong trình duyệt của bạn."],
            "html": chat("s3c", f'<div class="msg me">{MSG}</div><div class="msg" id="s3card" style="width:600px">Đăng nhập để Dewee dùng TOPBXB của bạn.'
                         '<div style="margin-top:20px"><span class="btn" data-t="s3btn" id="s3btn">Đăng nhập</span></div></div>', 96, 264, 800, 644)
            + '<div class="tile" id="s3w" style="left:932px;top:264px;width:892px;height:644px;padding:0">'
            '<div class="url"><span class="dot"></span><span class="dot"></span><b>topbxb.digitop.vn</b></div>'
            '<div style="padding:40px 48px"><div class="big">Cho phép kết nối?</div><div class="small" style="margin-top:6px">lan@vidu.vn</div>'
            '<div class="s3sk" style="height:40px;width:620px;border-radius:14px;background:#e1ebe6;margin-top:40px"></div>'
            '<div class="s3sk" style="height:96px;border-radius:22px;background:#eef3f0;margin-top:30px"></div>'
            '<div class="s3sk" style="height:96px;border-radius:22px;background:#eef3f0;margin-top:20px"></div></div></div>'
            '<div class="tile dark" id="s3n" style="left:932px;top:264px;width:892px;height:644px;display:flex;flex-direction:column;justify-content:center;text-align:center">'
            '<div class="big">Dùng đúng trình duyệt</div><div class="small" style="margin-top:20px">đang đăng nhập Dewee của chính bạn</div></div>',
            "cues": {"tap": ("click", 0, 1.3)},
            "js": 'tl.fromTo("#s3c",{autoAlpha:0},{autoAlpha:1,duration:.3},S);bubble("#s3card",S+.35);inX("#s3n",S+.3);'
                  'cursorIn(S+.4,820,840);move(at("s3btn",.7,.65),C.tap-.8,.7);click(at("s3btn",.7,.65),C.tap,"#s3btn");'
                  'out("#s3n",C.tap+.2);tl.fromTo("#s3w",{autoAlpha:0,x:-420,scale:.5},{autoAlpha:1,x:0,scale:1,duration:.7,ease:"expo.out"},C.tap+.25);'
                  'cursorOut(C.tap+.7);inUp("#s3w .s3sk",C.tap+.6,{s:.15});ring("#s3w",P[1]+.4);dim("#s3c",P[1]+.4);',
        },
        {
            "id": "s4", "step": 1, "title": "Chọn công ty, xem quyền", "tail": 1.4,
            "phrases": ["Chọn đúng công ty, xem kỹ quyền,", "rồi bấm Cho phép kết nối."],
            "html": '<div class="tile" id="s4a" style="left:96px;top:264px;width:852px;height:644px"><div class="eyebrow">Chọn công ty để kết nối</div>'
            '<div class="co" id="s4g" data-t="s4g"><span class="radio" id="s4rad"></span><div><strong>TOPGROUP</strong><small>Thành viên</small></div><span class="pill green" id="s4sel">✓ Đã chọn</span></div>'
            '<div class="co" id="s4d"><span class="radio"></span><div><strong>DIGITOP</strong><small>Thành viên</small></div></div>'
            '<div class="row between" style="margin-top:64px"><span class="btn ghost">Từ chối</span><span class="btn" id="s4ok" data-t="s4ok">Cho phép kết nối</span></div></div>'
            '<div class="tile" id="s4b" style="left:980px;top:264px;width:844px;height:644px"><div class="eyebrow">Dewee cần quyền sau để kết nối</div>'
            f'<div class="perm s4p" style="margin-top:14px"><span class="sq pt">•</span>Xem công việc, khách hàng và báo cáo</div>'
            '<div class="small s4p" style="margin-top:44px">Quyền bổ sung · bạn có thể bỏ chọn</div>'
            f'<div class="perm s4p"><span class="sq">{TICK}</span>Tạo và cập nhật công việc, khách hàng</div>'
            f'<div class="perm s4p"><span class="sq">{TICK}</span>Duy trì kết nối khi bạn đăng xuất</div></div>',
            "cues": {"pick": ("click", 0, 0.9), "allow": ("done", 1, 1.3)},
            "js": 'gsap.set("#s4sel",{autoAlpha:0});cursorIn(S+.2,840,820);move(at("s4g",.3,.6),C.pick-.65,.6);click(at("s4g",.3,.6),C.pick);'
                  'tl.to("#s4rad",{borderWidth:14,borderColor:"#076b4d",duration:.2},C.pick);tl.to("#s4g",{borderColor:"#076b4d",backgroundColor:"#eef8f3",duration:.2},C.pick);'
                  'pop("#s4sel",C.pick+.1);dim("#s4d",C.pick+.2);'
                  'ring("#s4b",P[0]+1.6);tl.to("#s4b .sq",{scale:1.25,duration:.18,yoyo:true,repeat:1,stagger:.22},P[0]+1.8);'
                  'move(at("s4ok",.75,.66),P[1],.8);click(at("s4ok",.75,.66),C.allow,"#s4ok");ring("#s4ok",C.allow+.1);dim("#s4b",C.allow);',
        },
        {
            "id": "s5", "step": 2, "title": "Hỏi lại cho chắc", "tail": 2.2,
            "phrases": ["Hỏi lại: tôi đang làm ở công ty nào,", "với vai trò gì?"],
            "html": chat("s5c", f'<div class="msg me">{MSG}</div><div class="msg me" id="s5q">{ASK}</div><div class="msg" id="s5a">Bạn đang làm ở <b>TOPGROUP</b>,<br>với vai trò <b>Thành viên</b>.</div>', 96, 264, 1100, 644, typed=True)
            + '<div class="tile green" id="s5r" style="left:1232px;top:264px;width:592px;height:644px;display:flex;flex-direction:column;justify-content:center">'
            '<div class="small">Công ty</div><div style="position:relative"><div class="title q" id="s5oq">?</div><div class="title abs" id="s5o" style="left:0;top:0">TOPGROUP</div></div>'
            '<div class="small" style="margin-top:52px">Vai trò</div><div style="position:relative"><div class="title q" id="s5vq">?</div><div class="title abs" id="s5v" style="left:0;top:0">Thành viên</div></div></div>',
            "cues": {"send": ("click", 0, 1.7), "ans": ("done", 1, 1.3)},
            "js": 'gsap.set("#s5o,#s5v",{autoAlpha:0});' + typing("s5c", ASK, "(P[0])", "C.send")
                  + 'bubble("#s5q",C.send+.15);cursorOut(C.send+.5);bubble("#s5a",C.ans);out("#s5oq",C.ans+.1);inUp("#s5o",C.ans+.2);out("#s5vq",C.ans+.35);inUp("#s5v",C.ans+.45);ring("#s5r",C.ans+.3);',
        },
        {
            "id": "s6", "step": 2, "title": "Hai công ty, hai kết nối", "own_entrance": True, "tail": 1.3,
            "phrases": ["Hai công ty thì", "kết nối riêng từng bên."],
            "html": "".join(
                f'<div class="tile{cls}" id="{key}" style="left:{x}px;top:300px;width:846px;height:568px;text-align:center">'
                f'<div class="title" style="margin-top:34px">{name}</div><div class="small">{note}</div>'
                f'<div class="row" style="justify-content:center;gap:30px;margin-top:70px"><span class="avatar" style="width:120px;height:120px;font-size:54px;background:#076b4d;color:#fff">D</span>'
                f'<span style="width:150px;height:10px;border-radius:5px;background:#2bb78a"></span><span class="avatar" style="width:120px;height:120px;font-size:54px">T</span></div>'
                f'<div style="margin-top:60px"><span class="pill mint">{chip}</span></div></div>'
                for key, cls, x, name, note, chip in (
                    ("s6a", "", 96, "TOPGROUP", "Đăng nhập và cho phép", "Kết nối số 1"),
                    ("s6b", " dark", 978, "DIGITOP", "Đăng nhập và cho phép lần nữa", "Kết nối số 2"))),
            "cues": {"two": ("done", 1, 0.4)},
            "js": 'inX("#s6a",S+.15,{x:-120});inX("#s6b",P[1]-.2,{x:120});ring("#s6a",P[0]+.5);'
                  'tl.to("#s6a",{boxShadow:"0 24px 56px rgba(16,32,26,.10)",duration:.3},C.two);ring("#s6b",C.two);',
        },
        {
            "id": "s7", "step": 2, "title": "Muốn ngắt kết nối?", "own_entrance": True, "tail": 3.5,
            "phrases": ["Muốn ngắt, mở Ứng dụng đã kết nối.", "Kết nối một lần, rồi hỏi công việc trong chat."],
            "html": '<div class="tile" id="s7w" style="left:96px;top:264px;width:1728px;height:644px;padding:0">'
            '<div class="url"><span class="dot"></span><span class="dot"></span><b>topbxb.digitop.vn/connections</b></div>'
            '<div style="padding:22px 56px"><div class="row between"><div class="big">Ứng dụng đã kết nối</div><span class="pill">TOPGROUP</span></div>'
            '<div class="card" style="margin-top:14px;padding:20px 28px"><div class="row" style="gap:26px"><span class="avatar" style="background:#076b4d;color:#fff">D</span><div><div class="text" style="font-weight:800">Dewee</div><div class="small">Đã kết nối</div></div></div>'
            '<div class="row between" style="margin-top:22px"><span class="text">Xem quyền đã cấp (3)</span><span class="btn ghost" id="s7dis" data-t="s7dis" style="color:#8c1d14">Ngắt kết nối ⌄</span></div></div>'
            '<div class="row between" id="s7more" style="margin-top:16px;background:#ffe0dd;border-radius:24px;padding:18px 30px">'
            '<span class="small" style="color:#8c1d14">Ứng dụng mất quyền truy cập ngay.<br>Muốn dùng lại, bạn phải cho phép từ đầu.</span>'
            '<span class="btn" id="s7go" style="background:#8c1d14">Ngắt kết nối Dewee</span></div></div></div>',
            "cues": {"open": ("click", 0, 1.7)},
            "js": 'tl.fromTo("#s7w",{autoAlpha:0,y:60,scale:.96},{autoAlpha:1,y:0,scale:1,duration:.6,ease:"expo.out"},S+.1);'
                  'cursorIn(S+.4,1500,840);move(at("s7dis",.75,.66),C.open-.9,.8);click(at("s7dis",.75,.66),C.open,"#s7dis");'
                  'inUp("#s7more",C.open+.15);ring("#s7more",C.open+.6);cursorOut(Q[0]+.6);',
        },
    ],
}
