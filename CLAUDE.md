# SmartPOS — hướng dẫn cho Claude

Phần mềm bán hàng của một chuỗi tiệm kính mắt, 3 cơ sở: CS1, CS2, CS3. **Trang đang chạy là trang thật,
có dữ liệu và tiền thật.** Chủ dự án không phải lập trình viên.

## Cách làm việc

- Trả lời bằng **tiếng Việt**, ngắn gọn, ít thuật ngữ. Nói rõ phần nào chưa làm hoặc chưa kiểm tra.
- **Không đẩy thẳng lên `main`** khi chưa được chủ dự án đồng ý rõ ràng. Đẩy lên `main` là tự deploy cả
  web lẫn API và **đăng xuất mọi người dùng**, kể cả khi chỉ sửa tài liệu.
- Mặc định: làm trên nhánh riêng, build thử, tạo pull request, mô tả thay đổi bằng tiếng Việt, rồi chờ
  chủ dự án tự merge hoặc bảo merge.
- Lời duyệt cho một thay đổi không áp dụng cho thay đổi sau.
- Được nhờ **sửa dữ liệu** (thu tiền, đổi khách, sửa đơn) thì chỉ sửa dữ liệu, **đừng tự thêm tính năng**.

## Cấu trúc

Monorepo npm workspaces:

- `apps/api` — Fastify + Prisma + TypeScript, chia theo `src/modules/*`.
- `apps/web` — React + Vite + Tailwind. Trang trong `src/pages`, gọi API trong `src/features`.
- `packages/shared` — Zod schema và kiểu dùng chung.

Triển khai: API trên Render (`render.yaml`, khi build sẽ chạy `prisma migrate deploy` vào database thật),
web trên Vercel, database là Postgres trên Neon.

## Kiểm tra trước khi báo xong

Chạy theo đúng thứ tự (`packages/shared` phải build trước):

```bash
npm install
npm run build --workspace=packages/shared
npm run prisma:generate --workspace=apps/api
npm run build --workspace=apps/api
npm run build --workspace=apps/web
```

- Dùng `npm run build`, không chỉ `tsc --noEmit`.
- Hiện chưa có file test, nên build thành công **không** có nghĩa là tính năng chạy đúng.
- Đổi `schema.prisma` thì phải có migration. Migration xóa hoặc đổi cột có thể mất dữ liệu thật: hỏi trước.

## Dữ liệu thật

- Không có sẵn kết nối tới database thật. **Đừng xin** mật khẩu hay chuỗi kết nối qua khung chat.
- File `.env` trên máy phát triển trỏ tới database thử, không phải database thật.
- Ưu tiên sửa dữ liệu bằng chức năng có sẵn trên trang (có ghi nhật ký).
- Buộc phải sửa bằng SQL thì: đưa câu `SELECT` để xem trước, rồi câu sửa chạy trong một transaction,
  điều kiện hẹp, chạy lại không tạo trùng. Chủ dự án tự chạy trong Neon SQL Editor.
- Bản xem trước (preview) của web có thể nối tới API thật. Coi mọi thao tác trên đó là thật.
- Không đưa tên, số điện thoại khách hàng, mật khẩu hay khóa bí mật vào repo, commit hoặc pull request.

## Quy tắc tiền và hóa đơn (đọc trước khi sửa)

- **Doanh số** = tổng `totalAmount` của hóa đơn `COMPLETED`, tính theo ngày `completedAt`. Hủy đơn làm
  giảm doanh số và trả hàng về kho.
- Đơn khách cọc là hóa đơn `COMPLETED` có `paymentStatus = PARTIAL`. Mặt sau tờ thu chi liệt kê các đơn
  này theo cơ sở.
- **Thu thêm** (`addInvoicePayment`) ghi tiền vào **hôm nay**.
- **Sửa thanh toán** (`confirmInvoicePayment`) ghi dòng mới hoặc dòng bị đổi vào **ngày lập hóa đơn**.
- Hủy đơn không ghi lại ai đã hủy. Không có chức năng khôi phục đơn hủy (chủ dự án đã yêu cầu gỡ,
  đừng thêm lại nếu không được nhờ).
- `listInvoices` trả **đủ mọi đơn** khi có cả ngày bắt đầu và ngày kết thúc (trang Đơn hàng cộng tổng từ
  danh sách này, đừng cắt bớt). Không lọc ngày thì chỉ trả **200 đơn mới nhất**.
- Ngày giờ tính theo giờ Việt Nam (UTC+7).

## Lỗi hay gặp

- Không tải được dữ liệu, API trả 503 `DatabaseUnavailable`: thường do Neon hết hạn mức.
- Lần mở đầu chậm 15–30 giây: Render gói miễn phí đang khởi động lại.
- Bị đăng xuất sau khi deploy, hoặc nhân viên bị đăng xuất sau khi admin đổi tài khoản/quyền: đúng thiết
  kế (`apps/api/src/lib/session-state.ts`).
