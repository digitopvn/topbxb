# Cấu hình Dewee, nhắc việc và đăng nhập cho TOPBXB

Dành cho quản trị viên. Nếu chỉ cần giao việc và nhận bản tin qua email, bắt đầu với [phiếu nghiệm thu](acceptance.vi.md). Đăng nhập Google và GitHub là tùy chọn. Không cần chúng để cấp quyền cho Dewee.

| Muốn làm gì | Nơi cấu hình | Bằng chứng cần có |
| --- | --- | --- |
| Hỏi và cập nhật việc trong chat | Máy chủ MCP trong Dewee và quyền của từng người trong TOPBXB | Agent đọc đúng công ty, sửa đúng việc và ngừng truy cập khi bị thu hồi. |
| Nhận lời nhắc chủ động | Lịch cá nhân trong TOPBXB; chọn email hoặc kênh riêng đã được duyệt trong chat riêng | Có biên nhận của bộ chuyển tin; người nhận tự xác nhận đã thấy tin. |
| Dùng Google hoặc GitHub thay cho mã email | Ứng dụng OAuth của nhà cung cấp và bí mật của Worker | Đăng nhập lại thấy đúng tài khoản và các công ty đã có. |

## 1. Kết nối một agent thử nghiệm

Chọn đúng không gian làm việc Dewee và một agent chỉ dùng cho người thử. Kiểm tra trước xem đã có máy chủ tên `topbxb` hay chưa. Dùng một kết nối riêng cho mỗi công ty nếu cùng một người làm ở cả hai bên. Có thể đặt tên `topbxb-events` và `topbxb-media` trong cùng không gian nếu bản Dewee đang dùng cho phép. Tên gọi giúp phân biệt, quyền thực tế do người dùng chọn khi đăng nhập.

**Nếu đã có máy chủ**, bỏ qua cả hai cách thêm bên dưới. Kiểm tra địa chỉ và chế độ đăng nhập cá nhân, rồi mở **Quản lý quyền** trên máy chủ đó. Quyền của một agent khác không áp dụng cho agent đang trả lời trên Telegram. Nếu đã gửi yêu cầu cấp quyền cho đúng agent, chủ không gian làm việc duyệt yêu cầu trong Hộp thư phê duyệt.

**Cách nhanh qua tin nhắn riêng** khi chưa có máy chủ và agent có công cụ cài MCP. Gửi yêu cầu sau cho agent đích.

> Thêm máy chủ MCP tên topbxb, URL https://topbxb.digitop.vn/mcp, giao thức Streamable HTTP. Chia sẻ cấu hình máy chủ trong workspace và yêu cầu từng thành viên đăng nhập OAuth riêng. Không sử dụng tài khoản dùng chung.

Chủ hoặc quản trị viên kiểm tra địa chỉ, chế độ đăng nhập cá nhân và agent được cấp quyền trước khi phê duyệt. Nếu dùng `mcp_install`, kiểm tra `private=false` và `user_credentials=true`.

**Cách thủ công** khi chưa có máy chủ và không thể cài từ chat. Trong bảng quản trị Gateway của Dewee (RGD), mở **MCP Servers**, chọn **Thêm máy chủ**. Chọn `streamable-http`, điền tên và URL như trên, bật **Yêu cầu Credentials riêng** (`require_user_credentials=true`). Để trống API key và header xác thực dùng chung. Chế độ `identity.scope=principal` có hợp đồng xác thực khác. Không chọn nó cho luồng OAuth này.

Sau khi lưu, mở lại máy chủ trong RGD. Ở **OAuth 2.1**, chọn **Đăng ký động**, điền **Scopes yêu cầu** là `work:read work:write` cho bài thử cập nhật rồi lưu. Nếu cần duy trì kết nối qua lần đăng xuất, thêm `offline_access`. Không đăng nhập tài khoản chủ công ty ở chế độ dùng chung. Trong **Quản lý quyền**, kiểm tra **Quyền hiện tại**. Nếu thiếu agent thử, chọn **Thêm quyền agent**, chọn đúng agent rồi **Cấp quyền**.

**Chọn quyền khi đăng nhập.** Nếu ứng dụng hỏi nhiều quyền, TOPBXB cho bạn chọn quyền bổ sung ngay trên trang chọn công ty khi có quyền đọc công việc. Để cập nhật việc, giữ quyền tạo và sửa. Để chỉ xem trong lần đăng nhập này, bỏ chọn tất cả quyền bổ sung. Chỉ chọn duy trì kết nối nếu muốn tiếp tục dùng sau khi đăng xuất. Quyền quản lý công ty và đọc hoạt động cần được chọn rõ ràng khi ứng dụng yêu cầu. Kiểm tra lại bằng cách nhắn riêng “Tôi đang làm việc cho công ty nào và có thể làm gì?”. Chọn sai công ty thì thu hồi đúng kết nối trong **Ứng dụng đã kết nối** rồi mở lại từ tin riêng.

**Quyền của agent.** Trong ứng dụng Dewee, mở **Agent**, chọn đúng agent, vào **Kỹ năng & ứng dụng** rồi **Phân quyền**. Trong bảng quản trị Gateway, các lựa chọn này nằm ở **Tổng quan** của agent. Bật lần lượt **Xin thông tin xác thực từ mọi người**, **Xin key riêng của từng người** và **Mời từng người đăng nhập**. Nút thứ hai là điều kiện để bật nút thứ ba. Chỉ dùng thẻ **Đăng nhập** của Dewee, không yêu cầu thành viên gửi khóa bí mật qua chat.

Nếu dùng CLI thay cho bước cấu hình OAuth và cấp quyền trong RGD, dùng phiên Dewee đã đăng nhập đúng Gateway và workspace. Ví dụ sau có duy trì kết nối. Thay `agent-thu` bằng tên định danh của agent. Nếu agent đã có quyền, bỏ qua lệnh cấp quyền. Đặt phạm vi trước khi người đầu tiên đăng nhập.

```sh
dewee mcp oauth config topbxb --registration-mode dynamic --scope work:read --scope work:write --scope offline_access
dewee mcp grant agent topbxb agent-thu
dewee agent credential-policy mcp-chat-readiness agent-thu -o json
```

Kiểm tra `personal_sign_in.available`. Nếu chưa sẵn sàng, xử lý lý do Dewee trả về. Với trợ lý chỉ xem báo cáo, chỉ chọn `work:read`. Thêm `work:write` cho cập nhật. Chỉ thêm `offline_access` khi muốn duy trì kết nối sau đăng xuất. Khai báo rõ từng quyền vì một số bản Dewee tự lấy mọi quyền máy chủ công bố nếu danh sách trống. Tách quyền quản trị khỏi agent dùng chung.

## 2. Từng người đăng nhập và xác minh tài khoản chat

**Nếu Telegram báo `mcp_requester_not_linked`**, Dewee chưa xác định được thành viên đang nhắn. Đừng thêm lại máy chủ hay gửi lại yêu cầu duyệt cài đặt.

- Nếu nhận được liên kết xác minh riêng từ Dewee, mở liên kết và làm theo hướng dẫn. Nếu đã xác minh và Dewee yêu cầu ghép thành viên, mở **Tài khoản tôi đã liên kết** trong đúng không gian làm việc.
- Nếu kênh chưa hỗ trợ xác minh riêng, quản trị viên cần xác minh người nhắn qua một kênh tin cậy. Trong bảng quản trị Gateway, mở **Hội thoại** rồi **Liên hệ**, lọc Telegram và **Trực tiếp**. Chọn riêng liên hệ đã xác minh, bấm **Gộp**, chọn **Liên kết với người dùng có sẵn**, chọn đúng thành viên rồi bấm **Gộp**. Không dựa vào tên hiển thị và không tạo tài khoản mới.
- Sau khi liên kết, gửi tin mới trong cùng cuộc trò chuyện. Nếu chưa có thẻ **Đăng nhập**, kiểm tra quyền của đúng agent và ba tùy chọn ở mục 1. Để làm việc trong lúc chờ liên kết Telegram, có thể nhắn cho agent trong ứng dụng Dewee đã đăng nhập. Quyền của agent và sự đồng ý của từng người vẫn cần thiết.

1. Người dùng đăng nhập ứng dụng Dewee bằng tài khoản của mình. Trong chat riêng, nhắn “Kết nối tài khoản TOPBXB của tôi bằng OAuth”. Mở thẻ **Đăng nhập** trong trình duyệt có đúng phiên Dewee. Trình duyệt cần quay lại ứng dụng Dewee bằng phiên của chính người đã mở yêu cầu.
2. Trên TOPBXB, kiểm tra ứng dụng xin quyền, danh sách quyền và tên công ty. Bấm **Cho phép**. Trở lại tin riêng và hỏi “Dùng `whoami` để cho tôi biết công ty và vai trò của tôi, sau đó dùng `my_day` để liệt kê việc đang mở”.
3. Đối chiếu với **Cài đặt** và **Việc của tôi** trong TOPBXB. Đổi công ty trong trình duyệt không tự chuyển công ty của agent. Nếu chọn nhầm, [ngắt đúng kết nối](https://topbxb.digitop.vn/connections) ở công ty đã cấp quyền rồi đăng nhập lại.
4. Nhắn riêng cho cùng agent từ Zalo và Discord. Trong Dewee, xác minh từng người gửi trước khi vào **Liên hệ**, chọn đúng liên hệ, bấm **Gộp** và **Liên kết với người dùng có sẵn**. Liên kết hai tài khoản đã xác minh với cùng một thành viên Dewee. Không gộp liên hệ nhóm hoặc suy ra danh tính từ tên hiển thị. Nếu chưa xác minh được, để liên hệ tách rời.
5. Cập nhật một việc trên kênh thứ nhất rồi đọc lại trên kênh thứ hai. Đối chiếu tài khoản, công ty và lịch sử đóng góp. Lặp lại bằng người thứ hai có quyền khác. Một người chưa liên kết không được dùng tài khoản của thành viên khác.

**Khi thử nhóm**, kết quả công cụ có thể vào lịch sử chung. Dùng dữ liệu thử có thể công khai với mọi người trong nhóm. Tách agent có quyền xem dữ liệu riêng khỏi nhóm nếu hệ thống chưa giới hạn được người xem. Zalo cá nhân dùng một agent phát ngôn. Khi bật `inbound_guard` trên Zalo cá nhân, Dewee bỏ qua tin nhắn nhóm. Giữ nguyên cơ chế kiểm soát và ghi rõ giới hạn khi nghiệm thu. Trên Discord, kiểm tra người dùng đã mở nhận tin riêng từ bot.

## 3. Nhắc việc qua email hoặc tin nhắn riêng

### Tự kết nối trong tin riêng

1. Trong tin riêng Discord, Telegram hoặc Zalo cá nhân đã xác minh với Dewee, đăng nhập bằng tài khoản của mình và kiểm tra đúng công ty. Nhắn “Kết nối nhắc việc TOPBXB tại đây”. Agent gọi `reminders_connect` mà không cần bạn nhập thông tin kỹ thuật.
2. Kiểm tra tên công ty và kênh nhận. Tự gõ **nhắc việc xác nhận** kèm mã được hiển thị trong chính cuộc trò chuyện đó, hoặc xác nhận trên Dewee. Nếu mất tin xác nhận, gõ **nhắc việc danh sách** trong cùng cuộc trò chuyện để xem lại mã. Yêu cầu đang chờ giữ nguyên kênh hiện tại.
3. Nhắn “Bật nhắc việc qua Discord đã xác nhận, gửi bản tin lúc 8 giờ 30 từ thứ Hai đến thứ Sáu”. Agent kiểm tra đúng công ty và gọi `schedules_set` với `private_channel` để lưu kênh đã xác nhận và lịch cùng lúc. Nếu chưa kết nối được, TOPBXB giữ nguyên lịch và kênh cũ. Nếu bạn chỉ muốn đổi kênh, agent dùng `delivery_targets_choose`. Kiểm tra tin nhắc đầu tiên có đúng tên công ty và đến đúng cuộc trò chuyện.
4. Muốn dừng, nhắn “Tạm dừng nhắc việc” để gọi `schedules_pause`. Để ngắt riêng một kênh và hủy yêu cầu đang chờ, dùng **Cài đặt** rồi chọn **Ngắt kết nối** bên cạnh tên kênh hoặc yêu cầu agent gọi `reminders_unlink`. Nếu Dewee chưa phản hồi, TOPBXB ngừng gửi ngay. Thử ngắt lại để hoàn tất.

Khi bạn bật lại kênh trên Dewee, TOPBXB tự kiểm tra trạng thái vào lần nhắc kế tiếp. Kênh bạn tự kết nối **không chuyển sang email** khi bị từ chối, tạm dừng hay mất kết nối. Khi kết quả là `unknown`, đối chiếu với Dewee trước khi gửi lại. Nếu muốn nhận qua email, chọn email và kiểm tra dịch vụ gửi thư.

**Nếu Discord không hiện nút xác minh.** Bạn có thể xem được công việc nhưng vẫn cần xác minh nơi nhận lời nhắc. Nhắn lại trong cuộc trò chuyện riêng sau khi bot đã trực tuyến. Bạn không cần gộp danh bạ, tạo lại kết nối hay gửi khóa cho agent.

Quản trị viên đặt `DEWEE_CCP_URL` trên **Dewee Gateway** bằng địa chỉ HTTPS công khai của ứng dụng Dewee. Kiểm tra công ty đã liên kết với đúng một không gian làm việc đang hoạt động trên Dewee. Sau khi khởi động lại Gateway, chờ bot Discord kết nối xong trước khi thử. Nếu TOPBXB báo lỗi kết nối với Dewee, kiểm tra cấu hình và trạng thái gửi trước khi thử lại.

**Cấu hình một lần cho bản triển khai.** Sao lưu cơ sở dữ liệu trước khi áp dụng [migration cho tin riêng](../migrations/0017-private-reminder-routes.sql). Đặt `DEWEE_REMINDER_ORIGIN` là địa chỉ gốc HTTPS của Gateway, không thêm đường dẫn hoặc tham số. Lưu `DEWEE_REMINDER_KEY` là chuỗi ngẫu nhiên riêng dài ít nhất 32 ký tự trong kho bí mật. Giữ nguyên khóa, địa chỉ Gateway và `PUBLIC_URL` để đọc được các kết nối đã mã hóa. Không đưa khóa vào chat, tham số công cụ hay nhật ký. Với luồng này, quản trị viên không phải tạo webhook cho từng người.

### Khi Dewee kiểm tra tiến độ trước khi nhắc

Nhắn riêng “Lịch của tôi ở công ty này có kiểm tra tiến độ trước khi nhắc không?”. Agent xem `schedules_list` và báo lại theo từng công ty. Với kết nối đã cấu hình, agent kiểm tra việc sắp đến hạn, quá hạn và bản tin đầu ngày. Agent chọn câu hỏi theo tình trạng công việc. TOPBXB gửi tên công ty và nội dung vào đúng cuộc trò chuyện riêng đã xác nhận.

Nếu vừa cập nhật tiến độ, bạn có thể hỏi “Việc nào vừa được nhắc và lúc nào?”. Khi lời nhắc còn chờ, không gửi thêm bằng tay. Sau năm phút, nếu agent chưa nhận gửi, TOPBXB kiểm tra lại và có thể chuyển lời nhắc qua chính kênh riêng đó. Bạn có thể nhắn “Hoãn việc này một giờ” hoặc “Tạm dừng lịch nhắc của tôi ở công ty này”. Xem [hướng dẫn cấu hình dịch vụ](specs/automation.md#agent-review-via-mcp-events).

### Webhook đã được quản trị viên thiết lập

Giữ cách này cho những kết nối cũ. Nếu webhook chưa sẵn sàng hoặc từ chối dứt khoát, TOPBXB có thể dùng email đã kết nối. Khi không nhận được phản hồi, TOPBXB ghi `unknown` và không tự chuyển kênh hay gửi lại.

1. Xác minh kênh trong đúng workspace Dewee. Người nhận chủ động nhắn riêng với bot. Nếu dùng CLI, chạy `dewee channels list`, `dewee channels test <id>` và `dewee channels verify-inbound <id> start`. Gửi mã thử theo chỉ dẫn trong tin riêng rồi chạy `dewee channels verify-inbound <id> check`. Kiểm tra cả chiều nhận và trả lời.
2. Trên Dewee Standard, tạo webhook riêng loại `message` qua `POST /v1/webhooks`. Đặt `name` riêng và ghim `channel_id` đúng kênh. TOPBXB dùng HTTPS và Bearer, nên cần webhook cho phép phương thức này và nhận yêu cầu từ Worker bên ngoài. Nếu chính sách chỉ cho phép HMAC hoặc kết nối nội bộ, giữ email và không nới chính sách hiện có.
3. Quản trị viên giữ bí mật webhook được cấp một lần trong kho bí mật đã duyệt. Cấu hình `DEWEE_DESTINATIONS` theo [cấu trúc đích gửi](specs/automation.md#reminders) trên đúng Worker. Khóa ngoài là ID tổ chức TOPBXB, khóa trong là ID thành viên TOPBXB; người dùng cuối không cần biết hoặc nhập các mã này. Người vận hành có quyền đọc D1 đối chiếu đúng thành viên bằng truy vấn bên dưới. Không dùng tên công ty, email hoặc ID Dewee thay cho hai khóa này.
4. Một thành viên có thể có các đích riêng được đặt tên `dewee`, `zalo_personal` và `discord`. Mỗi đích phải là tin nhắn riêng đã xác minh, có `kind` là `dm`, `url` HTTPS kết thúc bằng `/v1/webhooks/message`, `channel` đúng kênh và `chatId` đúng cuộc trò chuyện. Giữ `token` trong kho bí mật, không dán vào chat, lệnh CLI hay issue. Giữ lại các đích khác khi cập nhật cấu hình. Trong lúc nâng cấp, object cũ chỉ chứa một route vẫn được hiểu là route `dewee`; không cần đổi ngay nếu chưa muốn thêm kênh khác.
5. Quản trị viên TOPBXB có quyền `org:admin` kiểm tra từng đích rồi gọi `delivery_targets_set` với `member_email`, `channel` và `enabled=true`. Bỏ qua `channel` để giữ cách duyệt route `dewee` cũ. Yêu cầu người nhận tự chọn nơi nhận trong chat riêng và bật **Nhắc việc**. Nhãn `dm` không tự chứng minh người nhận. Xác minh lại sau khi kết nối lại hoặc chuyển kênh, và phê duyệt lại khi đổi đích.
6. Người nhận xem `deliveries_status` trong phiên riêng. `accepted` chỉ nghĩa là TOPBXB hoặc gateway đã nhận biên nhận, không phải bằng chứng tin đã đến hoặc đã được đọc. Với `unknown`, kiểm tra biên nhận trước khi gửi lại. Khi có sai lệch, tạm dừng lịch và thu hồi đích bằng `enabled=false`.

**Đối chiếu trước khi duyệt đích gửi.** Trong D1 mà Worker đang dùng, chỉ người có quyền dữ liệu tương ứng chạy truy vấn đọc sau. Thay hai chuỗi mẫu bằng tên công ty và email đã xác minh, trong công cụ quản trị riêng. Dừng nếu kết quả không phải đúng một dòng. Thành viên có thể đối chiếu mã của mình bằng trường `member_ref` của `whoami` trong phiên riêng.

```sql
SELECT m.org_id, m.user_id
FROM memberships m
JOIN organizations o ON o.id = m.org_id
JOIN users u ON u.id = m.user_id
WHERE m.active = 1 AND o.name = 'Tên công ty thử' AND u.email = 'person@example.org';
```

Ví dụ cấu trúc JSON cho **một** người. Tất cả giá trị trong dấu ngoặc nhọn phải được thay trong kho bí mật. Đây chỉ là mẫu cấu trúc.

```json
{
  "<org_id>": {
    "<user_id>": {
      "dewee": {
        "kind": "dm",
        "url": "https://gateway.example.org/v1/webhooks/message",
        "channel": "<tên kênh đã ghim>",
        "chatId": "<đích tin riêng đã xác minh>",
        "token": "<bí mật webhook>"
      },
      "zalo_personal": { "kind": "dm", "url": "<HTTPS webhook>", "channel": "<Zalo>", "chatId": "<chat riêng>", "token": "<bí mật>" },
      "discord": { "kind": "dm", "url": "<HTTPS webhook>", "channel": "<Discord>", "chatId": "<chat riêng>", "token": "<bí mật>" }
    }
  }
}
```

Sau khi quản trị viên đã xác nhận đúng đích, có thể dùng CLI từ thư mục dự án. Dùng phiên cá nhân trong môi trường không đặt `TOPBXB_TOKEN` vì CLI ưu tiên biến này. Chọn đúng công ty và kiểm tra `whoami` trước khi chạy lệnh cuối. Thay email ví dụ bằng địa chỉ của người thử. Đổi `true` thành `false` để thu hồi đích.

```sh
export TOPBXB_URL=https://topbxb.digitop.vn
node scripts/topbxb.mjs login --scope "work:read org:admin"
node scripts/topbxb.mjs whoami
node scripts/topbxb.mjs delivery_targets_set '{"member_email":"person@example.org","enabled":true}'
```

Dùng `node scripts/topbxb.mjs logout` để ngắt phiên CLI sau khi thử.

## 4. Bật đăng nhập bằng Google hoặc GitHub khi cần

Tạo ứng dụng riêng cho môi trường này và đăng ký chính xác địa chỉ quay lại. Nếu tự triển khai ở tên miền khác, thay phần tên miền bằng `PUBLIC_URL` của bản đó.

| Nhà cung cấp | Thao tác | Địa chỉ quay lại |
| --- | --- | --- |
| [Google](https://developers.google.com/identity/protocols/oauth2/web-server) | Vào **Clients**, chọn **Create Client**, loại **Web application**, điền **Authorized redirect URIs**. | `https://topbxb.digitop.vn/api/auth/callback/google` |
| [GitHub](https://docs.github.com/en/apps/oauth-apps/building-oauth-apps/creating-an-oauth-app) | Vào **Developer settings**, chọn **OAuth apps**, **New OAuth App**, điền **Authorization callback URL**. | `https://topbxb.digitop.vn/api/auth/callback/github` |

Trong tài khoản Cloudflare sở hữu bản triển khai, chọn đúng Worker TOPBXB, mở **Settings**, **Variables and Secrets**, **Add**, chọn **Secret**. Thêm đúng cặp tên trong [cấu hình đăng nhập](specs/auth.md#configure-the-installation) cho từng nhà cung cấp, rồi chọn **Deploy** theo [hướng dẫn Cloudflare](https://developers.cloudflare.com/workers/configuration/secrets/). Giữ nguyên các bí mật khác.

Đăng nhập bằng mã email trước. Mở [quản lý công ty](https://topbxb.digitop.vn/organizations?manage=1), chọn **Liên kết Google** hoặc **Liên kết GitHub**. Dùng cửa sổ riêng để đăng nhập lại và đối chiếu đúng thành viên, công ty và vai trò. Hai địa chỉ email trùng nhau không đủ để tự động liên kết danh tính.

## 5. Khoanh vùng lỗi

| Dấu hiệu | Thao tác tiếp theo |
| --- | --- |
| Không thấy thẻ đăng nhập Dewee | Kiểm tra agent được cấp đúng máy chủ, chế độ từng thành viên và ba công tắc. Đăng nhập lại đúng tài khoản Dewee trước khi mở thẻ mới. |
| Agent không thấy việc mà web thấy | So sánh công ty qua `whoami`, quyền đã cấp, nhóm của người nhận và tính năng đang bật. Không cấp thêm quyền quản trị chỉ để thử. |
| `CONNECT_REQUIRED` khi tự kết nối | Đăng nhập OAuth cá nhân với quyền cập nhật, xác minh tin riêng và kiểm tra cấu hình Gateway ở mục 3. |
| Discord không có nút xác minh dù `whoami` chạy được | Kiểm tra địa chỉ ứng dụng Dewee, liên kết không gian làm việc và trạng thái bot theo [hướng dẫn nhắc việc](#3-nhắc-việc-qua-email-hoặc-tin-nhắn-riêng). |
| `CONNECT_REQUIRED` khi duyệt người nhận | Đối chiếu cặp ID nội bộ, cấu trúc đích gửi và địa chỉ webhook trên đúng bản triển khai. |
| Không có tin nhắc | Kiểm tra lịch cá nhân, việc mở, ngày làm việc, giờ yên lặng, bản tin đã gửi hôm nay và `deliveries_status`. Kiểm tra lịch chạy ở Worker nếu không thấy lần xử lý nào. |
| Nghi lỗi kết nối MCP | Kiểm tra [trạng thái dịch vụ](https://topbxb.digitop.vn/health) và [thông tin OAuth](https://topbxb.digitop.vn/.well-known/oauth-protected-resource/mcp). Mở `/mcp` mà chưa đăng nhập có thể trả 401. Để kiểm tra dữ liệu, dùng [CLI đã đăng nhập](specs/agents.md#rest-and-cli) với đúng công ty. |

Ghi kết quả vào [phiếu nghiệm thu](acceptance.vi.md). Phân biệt rõ đăng nhập thành công, đọc được dữ liệu, cập nhật đúng quyền và tin đã đến người nhận. Không ghi mã xác minh, khóa, nội dung khách hàng hay liên kết đăng nhập cá nhân vào biên bản.
