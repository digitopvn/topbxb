# Product roadmap

The [pilot epic](https://github.com/digitopvn/topbxb/issues/1) targets **21 December 2026, 08:30 ICT**. Release gates and estimates are planning assumptions. Record measured effort and customer outcomes before expanding each area.

| Window | Outcome | Estimated coding-agent hours |
| --- | --- | ---: |
| 14–16 Dec | Identity, teams, customers, project templates, task hierarchy and client access | 68–98 |
| 17–18 Dec | MCP, CLI, private reporting, reminders, file and import workflows | 42–64 |
| 19–21 Dec | Restore, two-company channel acceptance, onboarding and controlled cutover | 26–38 |
| [Next](https://github.com/digitopvn/topbxb/issues/12) | Leads, lifecycle, custom fields, segments, deduplication, explainable scores and conversion gaps. Calendar, meetings, Google Workspace, AK Render timeline/Gantt, specialist coordination, Zernio, Studix and Multix. | 160–260 |
| [Sales](https://github.com/digitopvn/topbxb/issues/13) | Products, deals, quotations, contracts, orders, revenue, discounts, vouchers, loyalty tiers, documents, support tickets and surveys. | 200–340 |
| [Operations](https://github.com/digitopvn/topbxb/issues/14) | Cash, invoices, expenses, budgets, cost centers, financial planning, reporting, purchasing and vendors or partners. | 320–540 |
| [People and insight](https://github.com/digitopvn/topbxb/issues/15) | Attendance, payroll, KPIs, OKRs, signals, classifications and forecasts. | 200–340 |

## Bằng chứng triển khai hiện tại

Issue [#19](https://github.com/digitopvn/topbxb/issues/19) gom một đợt triển khai tương thích cho các phân hệ vận hành. Cây mã hiện có nguồn và bài kiểm tra cho các hành vi sau; đây là bằng chứng triển khai, **không phải** xác nhận đã merge, deploy hay nghiệm thu live:

- **CRM:** vòng đời lead/khách hàng, bước tiếp theo, trường có kiểu, phân khúc, điểm giải thích được, khoảng trống chuyển đổi, gợi ý trùng có thể hoàn tác và quan hệ công ty theo quyền xem. Xem [CRM operations](specs/operations.md#customer-care-crm).
- **Lịch và brief:** lịch hẹn cá nhân/dự án, lặp theo múi giờ, hạn việc nhìn thấy được, lịch nội dung, duyệt riêng, nhận việc một lần và biên nhận nhà cung cấp. Brief chỉ ghi kế hoạch; không tự đăng hay gửi ra ngoài.
- **Sales, finance, attendance và goals:** các hướng dẫn phân hệ hiện hành mô tả bản ghi nội bộ, phiên bản, duyệt và đối soát; xem [sales](specs/sales.md), [finance](specs/finance.md), [attendance](specs/attendance.md) và [team operations](specs/operations.md#goals-and-progress).

Các khoảng trống còn lại của đợt này: review độc lập, chạy trực tiếp trên hai công ty, kiểm tra quyền/kết nối bị thu hồi, phục hồi và nghiệm thu kênh; ủy quyền nhà cung cấp và biên nhận cho mọi handoff bên ngoài; và sign-off production/live. Không tuyên bố đã hoàn tất các bước đó từ source inspection hoặc test local. Tiền, hóa đơn chính thức, lương theo luật, khấu trừ, kê khai, chuyển tiền và đăng nội dung vẫn ngoài ranh giới đã chứng minh.

Parallel work can reduce elapsed time. Delivery still depends on customer decisions, data quality, access to providers and observed results. Review financial and payroll rules with qualified local specialists before enabling operational use.

Favor configurable templates and authorized reports. A team should get a useful view from current data without commissioning a separate dashboard. Keep identifiers, grant checks, state transitions, money and audit history in the service. Only generate presentation and suggestions from the data the requester can see.
