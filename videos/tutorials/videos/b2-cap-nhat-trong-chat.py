# B2: update work from the private Dewee chat. Status names, the my_day summary line and the
# save summary follow origin/main 0.10.0; the chat sentences follow docs/acceptance.vi.md.
UPDATE = "Phông nền được 80%, đang chờ khách duyệt"
ASK = "Hôm nay tôi cần làm gì?"
WHICH = "Có hai việc “Đặt in phông nền”.<br>Bạn muốn cập nhật ở dự án nào?"
RESUME = "Khách duyệt rồi, làm tiếp nhé."
DONE = "Xong rồi."
SEND = ('<svg viewBox="0 0 24 24" width="34" height="34"><path d="M4 12h15M13 5l7 7-7 7" fill="none" stroke="#fff" '
        'stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"/></svg>')
CHECK = ('<svg viewBox="0 0 40 40" style="position:absolute;left:-4px;top:-4px;width:62px;height:62px"><path class="tick draw" '
         'pathLength="1" d="M9 21 L17 29 L32 12" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>')


def chat(key, body, left, top, width, height, typed=False):
    foot = (f'<span class="draft" id="{key}draft"></span><span class="hintx" id="{key}hint">Nhắn cho Dewee</span>'
            f'<span class="send" data-t="{key}send" id="{key}send">{SEND}</span>') if typed else 'Nhắn cho Dewee'
    return (f'<div class="chat" id="{key}" style="left:{left}px;top:{top}px;width:{width}px;height:{height}px">'
            '<div class="chat-bar"><span class="avatar">D</span>Dewee<span class="pill">Tin nhắn riêng</span></div>'
            f'<div class="chat-body">{body}</div><div class="composer">{foot}</div></div>')


def typing(key, text, at, send):
    return (f'tl.set("#{key}hint",{{autoAlpha:0}},{at});type("#{key}draft",{text!r},{at},{send}-({at})-.35);'
            f'cursorIn({send}-.85,at("{key}send")[0]-190,760);move(at("{key}send",.62,.62),{send}-.7,.6);click(at("{key}send",.62,.62),{send},"#{key}send");'
            f'tl.set("#{key}draft",{{textContent:""}},{send}+.12);tl.set("#{key}hint",{{autoAlpha:1}},{send}+.12);')


def swap(key, states):
    """Status chips stacked in one slot; scenes crossfade between them."""
    return '<span class="swap">' + "".join(f'<span class="pill {tone}" id="{key}{i}">{text}</span>' for i, (text, tone) in enumerate(states)) + '</span>'


def task(key, left, top, width, height, project, chips, pct, extra="", bar="", box=""):
    return (f'<div class="tile" id="{key}" style="left:{left}px;top:{top}px;width:{width}px;height:{height}px;padding:30px 44px">'
            f'<div class="row between"><span class="small">{project}</span>{chips}</div>'
            f'<div class="row" style="gap:26px;margin-top:8px">{box}<span class="big">Đặt in phông nền</span></div>'
            f'<div class="row" style="gap:26px;margin-top:14px"><div class="track {bar}" style="flex:1"><i id="{key}bar"></i></div>'
            f'<span class="text" id="{key}pct" style="min-width:110px;text-align:right">{pct}</span></div>{extra}</div>')


def due(name, project, when):
    return f'<div class="due"><span><b>{name}</b> <small>· {project}</small></span><span class="pill">{when}</span></div>'


CSS = """
.msg{font-size:34px;line-height:1.45;max-width:86%;padding:16px 28px}.chat-bar{font-size:36px;height:96px}.composer{font-size:34px;height:96px;justify-content:space-between;gap:20px}
.draft{color:#10201a;white-space:nowrap;overflow:hidden;flex:1}.hintx{position:absolute;left:34px}
.send{width:70px;height:70px;border-radius:22px;background:#076b4d;display:flex;align-items:center;justify-content:center;flex:none}
.swap{display:grid;justify-items:end}.swap>span{grid-area:1/1}
.amber i{background:#e8a13c}
.pill.done{background:#076b4d;color:#fff}
.why{display:flex;align-items:center;gap:18px;margin-top:16px;border-radius:18px;padding:8px 24px;background:#ffe0dd;color:#8c1d14;font-size:30px;font-weight:700;white-space:nowrap}
.due{display:flex;align-items:center;justify-content:space-between;gap:24px;height:70px;border-top:2px solid #e4ece8;white-space:nowrap}
.due b{font-size:32px}.due small{font-size:28px;color:#42564c}
.due .pill{font-size:26px;padding:6px 20px}
.field2{display:flex;align-items:center;justify-content:space-between;padding:0 40px 0 56px}
.key{margin-top:30px;border-radius:24px;background:#eef3f0;height:104px;display:flex;align-items:center;padding:0 36px;font-size:40px;font-weight:800;white-space:nowrap}
.note{margin-top:30px;border:3px dashed #8fa99d;border-radius:22px;padding:18px 28px;font-size:30px;font-weight:700;color:#2c3f36}
"""

VIDEO = {
    "file": "b2-cap-nhat-trong-chat",
    "org": "TOPGROUP",
    "steps": ["Hỏi việc", "Báo tiến độ", "Hoàn tất"],
    "css": CSS,
    "end": {"headline": "Cập nhật việc bằng một câu trong chat", "url": "topbxb.digitop.vn", "at": (1, 1.5)},
    "scenes": [
        {
            "id": "s1", "step": 0, "title": "Cập nhật bằng một câu", "tail": 2.2,
            "phrases": ["Cập nhật tiến độ", "bằng một câu."],
            "html": '<div class="tile field2" id="s1f" style="left:96px;top:284px;width:1728px;height:170px;border-radius:44px">'
            f'<span class="big" id="s1draft" style="white-space:nowrap"></span><span class="send" id="s1send" data-t="s1send" style="width:100px;height:100px;border-radius:30px">{SEND}</span></div>'
            + task("s1t", 96, 510, 1728, 340, "Tiệc cuối năm · Cửa hàng Hoa Mai", swap("s1c", [("Đang làm", "mint"), ("Bị kẹt", "red")]), "0%",
                   '<div class="why" id="s1why">Đang chờ khách duyệt</div>'),
            "cues": {"send": ("click", 1, 0.5)},
            "js": 'gsap.set("#s1c1,#s1why",{autoAlpha:0});gsap.set("#s1tbar",{scaleX:0});cursorIn(S+.6,1500,620);'
                  f'type("#s1draft",{UPDATE!r},S+.3,C.send-S-.8);move(at("s1send",.62,.62),C.send-.7,.6);click(at("s1send",.62,.62),C.send,"#s1send");'
                  'bar("#s1tbar",0,.8,C.send+.15,.7);tl.set("#s1tpct",{textContent:"80%"},C.send+.5);'
                  'out("#s1c0",C.send+.2);pop("#s1c1",C.send+.4);inUp("#s1why",C.send+.5);ring("#s1t",C.send+.2);',
        },
        {
            "id": "s2", "step": 0, "title": ASK, "tail": 2.0,
            "phrases": ["Hỏi: hôm nay tôi cần làm gì?", "Dewee trả lời tên việc, dự án và hạn."],
            "html": chat("s2c", f'<div class="msg me" id="s2q">{ASK}</div><div class="msg" id="s2a" style="width:900px;max-width:none">Bạn còn 3 việc đang mở.'
                         + due("Đặt in phông nền", "Tiệc cuối năm", "Hôm nay") + due("Gọi chốt thực đơn", "Tiệc cuối năm", "Ngày mai")
                         + due("Đặt in phông nền", "Ra mắt", "Thứ Sáu") + '</div>', 96, 264, 1100, 644, typed=True)
            + '<div class="tile" id="s2r" style="left:1232px;top:264px;width:592px;height:644px"><div class="eyebrow">Mỗi việc có đủ</div>'
            '<div class="key" id="s2k1">Tên việc</div><div class="key" id="s2k2">Dự án</div><div class="key" id="s2k3">Hạn</div>'
            '<div class="small" id="s2n" style="margin-top:44px">Hạn gần nhất xếp trước</div></div>',
            "cues": {"send": ("click", 0, 1.5), "ans": ("done", 1, 0.1)},
            "js": typing("s2c", ASK, "S+.35", "C.send")
                  + 'bubble("#s2q",C.send+.15);cursorOut(C.send+.5);bubble("#s2a",C.ans);inX("#s2a .due",C.ans+.3,{x:60,s:.3});'
                  '["#s2k1","#s2k2","#s2k3"].forEach((k,i)=>{const t=P[1]+.9+i*.55;tl.to(k,{backgroundColor:"#076b4d",color:"#fff",duration:.25},t);pop(k+"",S+.3+i*.15,{from:.9});});'
                  'inUp("#s2n",Q[1]+.3);',
        },
        {
            "id": "s3", "step": 1, "title": "Nhắn một câu tiến độ", "tail": 1.6,
            "phrases": ["Nhắn: phông nền được 80%,", "đang chờ khách duyệt."],
            "html": chat("s3c", f'<div class="msg me">{ASK}</div><div class="msg">Bạn còn 3 việc đang mở.</div><div class="msg me" id="s3m">{UPDATE}</div>', 96, 264, 1100, 644, typed=True)
            + '<div class="tile" id="s3r" style="left:1232px;top:264px;width:592px;height:644px"><div class="eyebrow">Một câu, hai ý</div>'
            '<div class="label" style="margin-top:44px">Tiến độ</div><div class="num" id="s3p" style="font-size:150px">80%</div>'
            '<div class="label" style="margin-top:34px">Đang chờ gì</div><div class="why" id="s3w" style="font-size:36px;padding:22px 28px">Khách duyệt</div></div>',
            "cues": {"send": ("click", 1, 1.6)},
            "js": typing("s3c", UPDATE, "P[0]", "C.send")
                  + 'bubble("#s3m",C.send+.15);pop("#s3p",P[0]+1.0);inUp("#s3w",P[1]+.3);ring("#s3r",C.send+.2);',
        },
        {
            "id": "s4", "step": 1, "title": "Dewee hỏi lại cho đúng", "own_entrance": True, "tail": 4.4,
            "phrases": ["Có hai việc trùng tên,", "Dewee hỏi lại để bạn chọn."],
            "html": chat("s4c", f'<div class="msg me">{UPDATE}</div><div class="msg" id="s4q">{WHICH}</div><div class="msg me" id="s4m">Tiệc cuối năm</div>', 96, 264, 900, 644, typed=True)
            + task("s4a", 1032, 264, 792, 356, "Tiệc cuối năm", swap("s4c_", [("Đang làm", "mint"), ("Bị kẹt", "red")]), "0%",
                   '<div class="why" id="s4why">Đang chờ khách duyệt</div>', bar="amber")
            + task("s4b", 1032, 644, 792, 264, "Ra mắt", '<span class="pill">Chưa bắt đầu</span>', "0%"),
            "cues": {"send": ("click", 1, 2.9), "saved": ("done", 1, 3.7)},
            "js": 'gsap.set("#s4c_1,#s4why",{autoAlpha:0});gsap.set("#s4abar,#s4bbar",{scaleX:0});tl.fromTo("#s4c",{autoAlpha:0},{autoAlpha:1,duration:.3},S);'
                  'inX("#s4a",P[0]);inX("#s4b",P[0]+.25);bubble("#s4q",P[1]);'
                  ''
                  + typing("s4c", "Tiệc cuối năm", "P[1]+1.5", "C.send")
                  + 'bubble("#s4m",C.send+.15);cursorOut(C.send+.5);ring("#s4a",C.send+.3);dim("#s4b",C.send+.3);'
                  'bar("#s4abar",0,.8,C.saved-.3,.6);tl.set("#s4apct",{textContent:"80%"},C.saved);out("#s4c_0",C.saved-.2);pop("#s4c_1",C.saved);inUp("#s4why",C.saved+.15);',
        },
        {
            "id": "s5", "step": 1, "title": "Khách duyệt rồi, làm tiếp", "own_entrance": True, "tail": 2.6,
            "phrases": ["Khách duyệt rồi thì nhắn:", "làm tiếp nhé."],
            "html": task("s5a", 96, 264, 900, 392, "Tiệc cuối năm", swap("s5c_", [("Bị kẹt", "red"), ("Đang làm", "mint")]), "80%",
                         '<div class="why" id="s5why">Đang chờ khách duyệt</div>', bar="amber")
            + '<div class="tile green" id="s5k" style="left:96px;top:688px;width:900px;height:220px"><div class="small">Tiến độ giữ nguyên</div><div class="title">80%</div></div>'
            + chat("s5c", f'<div class="msg">Đã lưu “Đặt in phông nền” trong Tiệc cuối năm (80%).</div><div class="msg me" id="s5m">{RESUME}</div><div class="msg" id="s5r">Đã gỡ bị kẹt, việc đang làm tiếp.</div>', 1032, 264, 792, 644, typed=True),
            "cues": {"send": ("click", 1, 0.9), "saved": ("done", 1, 1.8)},
            "js": 'gsap.set("#s5c_1",{autoAlpha:0});gsap.set("#s5abar",{scaleX:.8});tl.fromTo("#s5a",{autoAlpha:0,x:520},{autoAlpha:1,x:0,duration:.6,ease:"expo.out"},S+.05);'
                  'inX("#s5c",S+.15);' + typing("s5c", RESUME, "P[0]+.4", "C.send")
                  + 'bubble("#s5m",C.send+.15);cursorOut(C.send+.5);bubble("#s5r",C.saved);ring("#s5a",C.saved);'
                  'out("#s5why",C.saved+.1);out("#s5c_0",C.saved+.1);pop("#s5c_1",C.saved+.3);tl.to("#s5abar",{backgroundColor:"#076b4d",duration:.4},C.saved+.3);'
                  'inUp("#s5k",S+.3);ring("#s5k",C.saved+.9);',
        },
        {
            "id": "s6", "step": 2, "title": "Xong việc thì nhắn một câu", "tail": 1.8,
            "phrases": ["Xong việc, chỉ cần nhắn: xong rồi.", "Nếu chưa rõ việc nào, Dewee sẽ hỏi."],
            "html": chat("s6c", f'<div class="msg me">{RESUME}</div><div class="msg me" id="s6m">{DONE}</div><div class="msg" id="s6r">Đã lưu “Đặt in phông nền” trong Tiệc cuối năm (100%).</div>', 96, 264, 832, 644, typed=True)
            + task("s6a", 964, 264, 860, 372, "Tiệc cuối năm", swap("s6c_", [("Đang làm", "mint"), ("Đã xong", "done")]), "80%",
                   box=f'<span class="box" id="s6bx">{CHECK}</span>')
            + '<div class="tile" id="s6n" style="left:964px;top:668px;width:860px;height:240px;padding:34px 44px"><div class="eyebrow">Chưa rõ việc nào?</div>'
            '<div class="small" style="margin-top:14px;font-size:34px">Dewee hỏi một câu ngắn trước khi lưu.</div></div>',
            "cues": {"send": ("click", 0, 1.3), "saved": ("done", 0, 1.9)},
            "js": 'gsap.set("#s6c_1",{autoAlpha:0});gsap.set("#s6abar",{scaleX:.8});'
                  + typing("s6c", DONE, "P[0]+.2", "C.send")
                  + 'bubble("#s6m",C.send+.15);cursorOut(C.send+.5);bubble("#s6r",C.saved);tick("#s6bx",C.saved);bar("#s6abar",.8,1,C.saved,.7);'
                  'tl.set("#s6apct",{textContent:"100%"},C.saved+.5);out("#s6c_0",C.saved);pop("#s6c_1",C.saved+.2);ring("#s6a",C.saved);'
                  'ring("#s6n",P[1]+.2);tl.to("#s6a",{boxShadow:"0 24px 56px rgba(16,32,26,.10)",duration:.3},P[1]+.2);',
        },
        {
            "id": "s7", "step": 2, "title": "Trưởng nhóm thấy trên web", "own_entrance": True, "tail": 3.5,
            "phrases": ["Trên web, trưởng nhóm thấy đúng cập nhật đó.", "Thử nhắn Dewee một câu ngay hôm nay."],
            "html": chat("s7c", f'<div class="msg me">{DONE}</div><div class="msg">Đã lưu “Đặt in phông nền” trong Tiệc cuối năm (100%).</div>', 96, 264, 640, 644)
            + '<div class="tile" id="s7w" style="left:772px;top:264px;width:1052px;height:644px;padding:40px 48px">'
            '<div class="row between"><span class="big">Hôm nay</span><span class="pill">Minh · Trưởng nhóm</span></div>'
            '<div class="eyebrow" style="margin-top:40px">Đã xong · 1</div>'
            '<div class="item" id="s7i" style="min-height:150px;margin-top:10px"><span class="box" style="background:#076b4d;border-color:#076b4d">'
            + CHECK.replace('class="tick draw"', 'class="tick"') +
            '</span><span style="flex:1">Đặt in phông nền<br><span class="small">Tiệc cuối năm · Lan</span></span><span class="pill done">Đã xong</span></div>'
            '<div class="label" style="margin-top:46px">Tiến độ</div><div class="row" style="gap:26px"><div class="track" style="flex:1"><i id="s7bar"></i></div><span class="text">100%</span></div></div>',
            "js": 'tl.fromTo("#s7c",{autoAlpha:0,x:0},{autoAlpha:1,duration:.3},S+.05);inX("#s7w",S+.3);dim("#s7c",P[0]+.9,.55);ring("#s7w",P[0]+1.0);'
                  'inUp("#s7i",P[0]+1.2);bar("#s7bar",0,1,P[0]+1.6,1);',
        },
    ],
}
