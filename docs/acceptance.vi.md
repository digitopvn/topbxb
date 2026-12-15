# Cấu hình và nghiệm thu TOPBXB cho hai công ty

**Bắt đầu bằng một công việc thật nhỏ.** Chủ công ty giao việc, người nhận cập nhật, trưởng nhóm đối chiếu kết quả. Lặp lại riêng cho từng công ty. Khi đăng nhập và giao việc đã ổn, thử Dewee trong tin nhắn riêng rồi mới thử nhóm.

Dùng dữ liệu giả lập có tiền tố **[THỬ]**. Mỗi bên chọn một trưởng nhóm và một thành viên đã đồng ý tham gia. Nên có ít nhất một người chỉ thuộc một công ty. Mỗi người dùng trình duyệt hoặc hồ sơ riêng. Không mời toàn bộ nhân viên trong lần thử đầu.

## 1. Chủ công ty đăng nhập và mời người thử

1. Mở [Đăng nhập](https://topbxb.digitop.vn/login) bằng email chủ công ty đã thiết lập. Bấm **Gửi mã đăng nhập**. Nhập mã sáu chữ số trong vòng 10 phút trên trang đó. Không chuyển mã cho agent.
2. Chọn công ty và bấm **Tiếp tục**. Nếu chỉ có một công ty, hệ thống có thể mở thẳng trang công việc. Kiểm tra tên công ty trước mỗi lần mời. Có thể [đổi công ty](https://topbxb.digitop.vn/organizations?manage=1) trong **Cài đặt**.
3. Vào **Nhóm**, chọn **Mời thành viên**. Nhập email, chọn **Trưởng nhóm** hoặc **Thành viên**, bấm **Xem trước**, kiểm tra lại rồi bấm **Gửi lời mời**. Lời mời có hạn bảy ngày.
4. Từng người mở thư, đăng nhập bằng đúng địa chỉ được mời và chọn công ty. Quản trị viên tải lại **Nhóm**, bấm **Thêm thành viên** bên cạnh đúng nhóm, chọn từng người và lưu. Kiểm tra cả trưởng nhóm lẫn người nhận đã vào nhóm.
5. Lặp lại ở công ty thứ hai. Nếu muốn một người làm ở cả hai nơi, mời họ riêng ở từng công ty và kiểm tra vai trò ở mỗi nơi.

**Nếu không nhận được thư**, kiểm tra Spam, địa chỉ đã nhập và hiệu lực lời mời. Tìm thư có tiêu đề **Mã đăng nhập TOPBXB** hoặc **Your TOPBXB sign-in code**. Chờ ít nhất một phút trước khi chọn **Đổi email hoặc gửi lại**. Màn hình yêu cầu mã không xác nhận địa chỉ đó đã được mời. Nếu vẫn thiếu thư, ghi giờ và múi giờ để quản trị viên kiểm tra dịch vụ gửi thư. Chưa tính là đạt cho đến khi đúng người đăng nhập được.

## 2. Chạy hai bài thử công việc

| Công ty mẫu | Khách hàng và dự án thử | Mẫu công việc | Việc mới giao cho thành viên |
| --- | --- | --- | --- |
| Sự kiện | [THỬ] Sao Mai, [THỬ] Gala | Sự kiện | [THỬ] Chốt sân khấu |
| Truyền thông | [THỬ] Ngày Mới, [THỬ] Chiến dịch hè | Mạng xã hội | [THỬ] Duyệt video |

1. Chủ công ty vào **Khách hàng**, bấm **Thêm khách hàng** và lưu tên mẫu. Không nhập thông tin liên hệ thật.
2. Vào **Dự án**, bấm **Tạo dự án**. Chọn đúng nhóm, khách hàng và mẫu ở bảng trên. Kiểm tra các công việc mẫu xuất hiện.
3. Trong **Công việc**, bấm **Tạo công việc**. Điền tên việc mới, dự án, người phụ trách và hạn là ngày làm việc tiếp theo. Giữ việc mở để thử bản tin.
4. Người nhận mở **Công việc**, chọn **Việc của tôi**, bấm vào việc vừa nhận, chọn **Đang làm**, nhập **80** vào **Tiến độ (%)**, ghi chú rồi lưu. Tải lại để kiểm tra. Thử chuyển sang **Bị kẹt** với lý do “Chờ duyệt”.
5. Trưởng nhóm tải lại, lọc đúng dự án, xem cùng việc ở **Danh sách** và **Bảng**. Kiểm tra người phụ trách, hạn, trạng thái và lý do. Xem báo cáo của đúng dự án qua trợ lý nếu đã kết nối.

**Cách đọc số liệu.** 80% là tiến độ tự báo của một việc chưa có việc con. Báo cáo tính tỷ lệ các việc ở cấp cuối đã hoàn tất trong phạm vi người xem. Một việc đạt 80% vẫn chưa được tính là hoàn tất. Đối chiếu cùng dự án, cùng vai trò và cùng thời điểm. [Quy tắc tính](specs/work.md#task-rules-and-reports).

## 3. Kiểm tra nhắc việc

**Thử trong tin nhắn riêng với trợ lý trước.** Mỗi người tự đăng ký nơi nhận. Nếu làm ở hai công ty, giữ riêng hai kết nối và làm lần lượt cho từng bên.

1. Nhắn “Tôi đang làm ở công ty nào? Kết nối nhắc việc TOPBXB vào tin riêng này cho tôi.” Nếu được yêu cầu xác minh, mở trang trong tin riêng, kiểm tra đúng tài khoản rồi quay lại nhắn **Tiếp tục**.
2. Đối chiếu công ty, tên miền và kênh nhận. Gửi lệnh xác nhận hiện trong tin riêng. Nếu lỡ đóng tin, nhắn **nhắc việc danh sách**. Mỗi công ty có một dòng riêng.
3. Nhắn “Bật nhắc việc công ty này qua Discord riêng. Báo việc lúc 8 giờ 30 các ngày trong tuần, giữ yên lặng từ 18 giờ 30 đến 8 giờ sáng theo giờ Việt Nam.” Kiểm tra cả công ty, kênh, giờ và ngày nhận trong câu trả lời.
4. Nhắn “Tạo một việc [THỬ] chỉ giao cho tôi, đặt hạn sau một giờ.” Thử trong giờ làm việc. Chờ TOPBXB tự gửi lời nhắc. Ghi nhận một tin đúng công ty và đúng việc. Một hẹn giờ do trợ lý tự đặt chỉ kiểm tra được kênh chat.
5. Tạm dừng lịch của một công ty rồi tạo việc thử khác sắp đến hạn. Kiểm tra bên đó không gửi tin và bên còn lại vẫn hoạt động. Bật lại lịch trong lúc việc còn đến hạn, chờ một tin rồi kiểm tra không có bản thứ hai qua các lần chạy tiếp theo. Lưu trữ riêng công việc thử.

Nếu dùng web, vào **Cài đặt**, mục **Nhắc việc**, chọn **Bật nhắc việc**, đặt giờ và ngày làm việc rồi xác nhận. Xem thêm [cách kết nối và khôi phục trong tin riêng](configuration.vi.md#tự-kết-nối-trong-tin-riêng).

- Bản tin mặc định lúc **08:30**, thứ Hai đến thứ Sáu, giờ Việt Nam. Để thử trong ngày, chọn giờ sau hiện tại khoảng 3–5 phút và trước 18:30. Nếu đã vào giờ yên lặng từ 18:30 đến 08:00, hẹn sáng ngày làm việc kế tiếp.
- Dùng một việc mở, giao đúng người và chưa hoãn nhắc. Một người chỉ nhận một bản tin mỗi ngày trong mỗi công ty. Nếu đã nhận, đổi giờ trong cùng ngày sẽ không tạo bản tin thứ hai.
- Kiểm tra đúng hộp thư hoặc đúng tin nhắn riêng. Khi chưa có đích Dewee được duyệt, dùng email. Một email nhận được chưa chứng minh kênh Dewee hoạt động.
- Bấm **Tạm dừng** trước lần nhắc kế tiếp và xác nhận không có tin mới của lần đó. Bật lại rồi thử một lần nhắc mới. Trả lịch về giờ làm việc mong muốn.
- Để thử nhắc sắp đến hạn, dùng trợ lý đặt một việc khác với **giờ cụ thể** trong hai giờ tới, ngoài giờ yên lặng. Việc chỉ có ngày hạn xuất hiện trong bản tin và chỉ tính quá hạn từ ngày kế tiếp.

## 4. Nghiệm thu cùng Dewee

Sau khi quản trị viên [cấu hình Dewee và đường gửi nhắc](configuration.vi.md), mở **tin nhắn riêng** với agent. Mỗi người tự chọn đúng công ty trên màn hình **Cho phép kết nối?**. Đọc tên ứng dụng và quyền yêu cầu trước khi bấm **Cho phép**. Nếu công ty hiển thị sai, dừng trước khi sửa dữ liệu.

**Thử với một tài khoản Telegram chưa liên kết.** Nhắn riêng “Dùng kết nối topbxb có sẵn, cho tôi đăng nhập tài khoản của mình”. Agent phải hướng dẫn xác minh người gửi, không yêu cầu tạo máy chủ trùng, không tiết lộ dữ liệu công ty. [Liên kết đúng thành viên](configuration.vi.md#2-từng-người-đăng-nhập-và-xác-minh-tài-khoản-chat), rồi gửi lại câu trên cho cùng agent. Mở thẻ **Đăng nhập**, hoàn tất cấp quyền trong trình duyệt. Chỉ đánh dấu đạt sau khi đối chiếu công ty, vai trò và việc trong ngày với tài khoản đó.

Thử lần lượt các câu sau. Thay tên mẫu bằng tên vừa tạo.

> Tôi đang làm việc trong công ty nào, với vai trò gì? Hãy kiểm tra trực tiếp bằng TOPBXB.
>
> Hôm nay tôi cần làm gì? Cho biết tên dự án, người phụ trách và hạn của từng việc.
>
> Cập nhật “[THỬ] Chốt sân khấu” trong “[THỬ] Gala” thành đang làm 80%, ghi chú “Đã nhận phản hồi”. Đọc lại kết quả cho tôi.
>
> Tóm tắt riêng dự án “[THỬ] Gala”. Ai đang phụ trách, việc nào bị kẹt, việc nào đã xong?

Trưởng nhóm có thể thử thêm “Tạo việc con [THỬ] Kiểm tra âm thanh dưới [THỬ] Chốt sân khấu, giao cho tôi”. Kiểm tra quan hệ cha con trước khi diễn giải lại phần trăm. Nếu tên trùng, agent cần hỏi chọn đúng bản ghi.

Chỉ thử trong nhóm riêng dành cho người kiểm tra. Zalo cá nhân dùng một agent đại diện. Khi chưa chứng minh được quyền của người nói và phạm vi người xem, agent chỉ hướng dẫn tiếp tục trong tin riêng. Không đưa báo cáo, thông tin khách hàng, tệp hay mã xác minh vào nhóm.

### Thử một ca làm việc qua chat riêng

Dùng hai dự án cùng có việc **Duyệt kịch bản**. Chỉ gửi lời nhắc thử đến người đã đồng ý. Đổi vai giữa người nhận và trưởng nhóm.

| Người nói | Tin nhắn | Kết quả cần thấy |
|---|---|---|
| Trưởng nhóm | “Họp nhanh nhé, ba việc nào cần hỗ trợ trước?” | Hiện tên dự án, người phụ trách, vướng mắc và bước tiếp theo. Việc đã xong không che việc đang kẹt. |
| Người nhận | “Duyệt kịch bản được 80%, đang chờ khách duyệt.” | Nếu còn hai việc cùng tên, agent hỏi một câu để chọn dự án. Chỉ việc đã chọn ghi 80% và lý do. |
| Trưởng nhóm | “Ai đang phải chờ khâu này?” | Chỉ hiện phụ thuộc được phép xem. Không tiết lộ tên hay số việc riêng của người khác. |
| Người nhận | “Khách duyệt rồi, làm tiếp nhé.” | Giữ 80% và gỡ trạng thái bị kẹt. |
| Người nhận trả lời tin nhắc | “Nhắc lại sau 30 phút.” | Nhắc lại một lần trong khung giờ làm việc trên kênh riêng đã chọn. “Tạm im lặng 30 phút” chỉ tạm dừng. |
| Người nhận | “Xong rồi.” | Đối chiếu đúng công ty và lời nhắc. Nếu còn mơ hồ, hỏi lại trước khi hoàn tất đúng một việc. |
| Hai người sửa cùng lúc | Người thứ nhất đổi hạn, người thứ hai cập nhật tiến độ. | Người lưu sau xem được thay đổi, giữ phần đang gõ, kiểm tra lại rồi lưu. |

Sau khi thử, kiểm tra lại từng công ty, lưu trữ dữ liệu thử và giữ nguyên lịch của người dùng. Biên nhận gửi chỉ chứng minh hệ thống đã tiếp nhận. Ghi riêng xác nhận trên thiết bị của người nhận.

## 5. Phiếu nghiệm thu

Sao chép bảng vào nơi lưu nội bộ. Ghi **Đạt**, **Chưa đạt** hoặc **Chưa thử** cho từng công ty. Với kênh chat, ghi riêng Zalo và Discord. Mỗi dòng cần người thử, giờ Việt Nam, kết quả thực tế và bằng chứng đã che thông tin cá nhân. Không đăng ảnh hộp thư hay nội dung khách hàng lên GitHub công khai.

| Bài thử | Kết quả cần thấy | Sự kiện | Truyền thông |
| --- | --- | --- | --- |
| Đăng nhập và lời mời | Chủ công ty và hai vai trò đăng nhập đúng nơi. Nhân viên tự tìm và cập nhật việc trong 10 phút, không nhập mã định danh nội bộ. | □ | □ |
| Quyền của nhóm | Thành viên sửa được việc mình phụ trách, không tự nâng quyền hoặc mời quản trị viên. Trưởng nhóm thấy đúng dự án. | □ | □ |
| Tách hai công ty | Người chỉ thuộc một bên không thấy dự án hay tải được tệp thử của bên kia. Sau khi đổi công ty ở tab mới, tab cũ không ghi nhầm dữ liệu. | □ | □ |
| Tiến độ và báo cáo | Lưu rồi tải lại vẫn thấy cập nhật. Đếm đúng việc con hoàn tất, việc bị kẹt và người phụ trách. | □ | □ |
| Tranh chấp | Hai người có quyền cùng mở một việc. Người thứ nhất lưu. Người thứ hai nhận yêu cầu đọc lại khi lưu bản cũ. | □ | □ |
| Tin riêng | Cùng một người trên hai kênh đã xác minh có đúng tài khoản TOPBXB và công ty. Người khác không dùng được quyền của họ. | □ | □ |
| Nhóm Zalo và Discord | Hai vai trò thực hiện đúng quyền, kết quả riêng không lộ trong nhóm. Nếu chỉ chuyển sang tin riêng, ghi **chưa đạt thao tác trực tiếp trong nhóm**. | □ | □ |
| Thu hồi | Người thử vào [Ứng dụng đã kết nối](https://topbxb.digitop.vn/connections), ngắt đúng ứng dụng thử. Lệnh kế tiếp bằng kết nối cũ không được trả dữ liệu mới. Kết nối lại đúng công ty. | □ | □ |
| Nhắc việc | Đúng người thực nhận, đúng kênh, không trùng khi kết nối lại. Tạm dừng có hiệu lực. Kiểm tra riêng email và tin nhắn Dewee. | □ | □ |
| Tệp và chuyển dữ liệu | Tệp thử chỉ mở được khi có quyền. Xem trước CSV, nhập lại cùng nguồn không tạo bản ghi trùng. [Quy trình](specs/automation.md). | □ | □ |
| Vận hành | Quản trị viên ghi nhận tải thực tế, sao lưu cả dữ liệu và tệp, thử phục hồi ở môi trường tách biệt theo [hướng dẫn vận hành](deployment.md). | □ | □ |

**Mốc đề xuất cho lần mở rộng.** Ghi số người tự hoàn tất đăng nhập, tìm và cập nhật việc trong 10 phút chia cho tổng số người thử. Mục tiêu từ 90% ở từng công ty. Đo riêng với 50 phiên trong 10 phút trên môi trường thử tương đương, gồm 80% lượt đọc và 20% lượt ghi. Mục tiêu là 95% lượt đọc trong một giây, 95% lượt ghi trong hai giây và lỗi hệ thống dưới 1%. Ghi riêng thời gian chờ mô hình và bên thứ ba. Không suy rộng từ 50 lệnh chạy bằng một tài khoản.

## Quyết định mở dùng

- **Dừng ngay luồng liên quan** nếu sai công ty, sai người nhận hoặc lộ dữ liệu. Ngắt kết nối thử, tạm dừng nhắc việc, giữ bằng chứng đã che thông tin riêng. Không gửi lại khi chưa rõ kết quả lần trước.
- **Thử giới hạn** nếu đăng nhập, phân quyền và giao việc đã đạt nhưng kênh chat còn thiếu bằng chứng. Chỉ dùng các kênh đã kiểm chứng. Giữ một nguồn nhắc việc duy nhất.
- **Mở cho cả đội** khi từng công ty xác nhận số liệu, các luồng dự kiến sử dụng đã đạt, người vận hành đã thử khôi phục và đã thống nhất thời điểm chuyển dữ liệu. Thu dọn dữ liệu thử theo quyền hiện có. Tránh xóa hàng loạt hoặc khôi phục đè môi trường thật.

## Kiểm tra nhanh trong Discord

1. Trong nhóm thử, nhờ agent hướng dẫn kết nối qua tin riêng. Nhóm chỉ nhận lời hướng dẫn. Duyệt ghép nối mới cho phép nhắn tin. Hãy xác minh tài khoản riêng với Dewee trước khi dùng quyền của thành viên.
2. Nhắn riêng “Kết nối TOPBXB cho tôi. Sau khi đăng nhập, cho biết công ty, vai trò và số việc đang mở.” Kiểm tra tên ứng dụng, công ty và quyền. Để cập nhật việc, giữ quyền tạo và sửa. Bỏ chọn quyền bổ sung không cần thiết.
3. Với công ty thứ hai, yêu cầu một kết nối cá nhân khác và giữ công ty đầu tiên. Nhờ agent kiểm tra từng công ty trước khi ghi. Mỗi người thử phải tự xác minh tài khoản của mình.
4. Tạo một việc thử chỉ giao cho mình. Cập nhật lên 60%, kiểm tra trong **Hôm nay**, rồi hoàn tất và lưu trữ. Tìm theo tên không dấu bằng **Tìm nhanh**. Kiểm tra lại ở công ty còn lại.
5. Trong **Cài đặt**, kiểm tra kênh nhận trước khi bật nhắc. Chỉ chọn Discord khi đã có kênh riêng được duyệt. Lịch đã bật chưa chứng minh tin đã đến. Đối chiếu tin riêng thật rồi thử tạm dừng.
