# First-run bootstrap — tạo tổ chức & tài khoản admin đầu tiên

Áp dụng cho một deployment MỚI (chưa có tổ chức nào). Sau khi làm xong,
hệ thống có đúng một tổ chức (tenant) và một tài khoản chủ sở hữu
(owner) đăng nhập bằng mật khẩu bạn tự chọn — không có tài khoản mặc
định nào được đóng gói sẵn trong code.

Cơ chế: service `FirstRunBootstrapService` trong `apps/api` chạy lúc
API khởi động. Nó chỉ hành động khi **cả ba** biến `BOOTSTRAP_*` bắt
buộc được đặt **và** registry tổ chức đang trống; thiếu biến → bỏ qua
hoàn toàn, đã có tổ chức → từ chối chạy. Tổ chức được tạo qua đúng
service layer của platform-admin (kèm branding mặc định), tài khoản
owner qua user-accounts (mật khẩu lưu dạng hash scrypt), rồi mật khẩu
owner được đổi thành mật khẩu trong `BOOTSTRAP_ADMIN_PASSWORD`.

> Vì sao không phải một script CLI riêng? Store của tenant/account
> hiện là in-memory trong tiến trình API, nên một tiến trình ngoài
> không thể tạo dữ liệu mà API đang chạy nhìn thấy được. Bootstrap
> phải chạy ngay trong tiến trình API — và vì cùng lý do đó, **phải
> giữ nguyên các biến `BOOTSTRAP_*` trong `.env`**: mỗi lần API khởi
> động lại, tổ chức được tạo lại với **cùng một org id** (id được suy
> ra xác định từ slug tổ chức), nên `NEXT_PUBLIC_MER_ORG_ID` đã build
> vào frontend vẫn đúng. Chỉ gỡ các biến này khi store bền (PostgreSQL)
> cho tenant/account đã land.

## Điều kiện mật khẩu (USR-04)

`BOOTSTRAP_ADMIN_PASSWORD` phải thỏa: tối thiểu 10 ký tự; trộn ít
nhất 3 trong 4 nhóm: chữ thường / chữ HOA / số / ký tự đặc biệt;
không thuộc danh sách mật khẩu phổ biến; không chứa phần tên của
email (trước dấu `@`). Ví dụ đạt: `Bootstrap#2026` (chỉ là ví dụ —
hãy tự đặt mật khẩu của bạn và không chia sẻ nó qua chat/ticket).

## Các bước trên VPS (thư mục `/www/wwwroot/MER`)

### 1. Đặt ba biến bắt buộc trong `.env`

Mở `.env` và điền (hai biến tùy chọn có thể để trống):

```ini
BOOTSTRAP_ORG_NAME=<Tên tổ chức của bạn>
BOOTSTRAP_ORG_SLUG=
BOOTSTRAP_ADMIN_NAME=
BOOTSTRAP_ADMIN_EMAIL=<email đăng nhập admin>
BOOTSTRAP_ADMIN_PASSWORD=<mật khẩu theo điều kiện ở trên>
BOOTSTRAP_PACKAGE_TIER=
```

`BOOTSTRAP_ORG_SLUG` để trống thì hệ thống tự suy ra từ tên tổ chức
(bỏ dấu tiếng Việt, chữ thường, nối bằng `-`).

### 2. Tạo lại container api để bootstrap chạy

```bash
docker compose -f compose.yaml -f compose.prod.yaml up -d --force-recreate api
docker compose -f compose.yaml -f compose.prod.yaml logs api | grep bootstrap
```

Kỳ vọng thấy hai dòng:

```text
[bootstrap] Organisation created: <uuid> (slug: <slug>)
[bootstrap] Admin account: <email của bạn>
```

Nếu thấy `[bootstrap] First-run bootstrap failed: ...` thì đọc thông
báo lỗi ngay sau dấu `:` (thường là mật khẩu chưa đạt policy), sửa
`.env` rồi chạy lại bước 2. Nếu không thấy dòng nào: kiểm tra lại ba
biến đã điền đủ chưa — thiếu một biến là bootstrap tự bỏ qua.

### 3. Gắn org id vào frontend và build lại

Mở `.env`, đặt:

```ini
NEXT_PUBLIC_MER_ORG_ID=<uuid ở bước 2>
```

Rồi build lại frontend (biến `NEXT_PUBLIC_*` được nhúng lúc build):

```bash
docker compose -f compose.yaml -f compose.prod.yaml up -d --build frontend
```

### 4. Kiểm tra

- Mở `https://admin.mercms.shop/login` — lỗi “Chưa cấu hình tổ chức
  (NEXT_PUBLIC_MER_ORG_ID)” phải biến mất.
- Tài khoản admin là `BOOTSTRAP_ADMIN_EMAIL` + mật khẩu đã đặt ở
  bước 1, với vai trò **owner**.

## Lưu ý vận hành

- Bootstrap chỉ tạo tổ chức khi registry trống. Muốn tạo thêm tổ
  chức khác, dùng API platform-admin (`POST /api/v1/platform/tenants`)
  bằng một phiên platform — không dùng lại bootstrap.
- Đổi mật khẩu admin về sau: dùng chức năng đổi mật khẩu trong admin
  (user-accounts), không cần sửa `BOOTSTRAP_ADMIN_PASSWORD` — nhưng
  nếu API khởi động lại trong lúc store còn in-memory, bootstrap sẽ
  tạo lại owner với mật khẩu trong `.env`, vì vậy hãy cập nhật cả
  biến này khi đổi mật khẩu.
- Vai trò owner bắt buộc enrol MFA (TOTP) trước khi hệ thống cấp
  phiên làm việc (USR-05/USR-06) — đây là hành vi theo thiết kế của
  user-accounts, không phải lỗi của bootstrap.

## Reset database về trống rồi tạo lại admin

Khi cần làm lại từ đầu (môi trường dev/pilot): `pnpm db:reset` xoá
schema `public`, tạo lại và chạy toàn bộ migration, để lại database
trống. Đây là thao tác phá huỷ dữ liệu nên script từ chối chạy nếu
thiếu xác nhận tường minh:

```bash
DATABASE_URL=<url> MER_RESET_CONFIRM=reset-mer-database pnpm db:reset
# production còn cần thêm: NODE_ENV=production MER_RESET_ALLOW_PRODUCTION=yes
```

Sau reset, khởi động API với ba biến `BOOTSTRAP_*` như trên để tạo tổ
chức và tài khoản admin đầu tiên. Không có tài khoản/mật khẩu mặc định
nào trong code.
