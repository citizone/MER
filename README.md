# MER ERP
Khung pnpm workspace theo [Engineering Blueprint](https://app.notion.com/p/42841fcca4dc81d18a34c7ac9929ebd8).

## Chạy trên máy phát triển
Sao chép `.env.example` thành `.env`, đặt POSTGRES_PASSWORD bằng chuỗi hex ngẫu nhiên rồi chạy `docker compose -f compose.yaml -f compose.dev.yaml up --build`. Mở http://localhost:3000 và http://localhost:3001/api/v1/health. Migration chạy trước API và worker. Dùng database mới riêng cho bộ khung.
## Phát triển
Dùng phiên bản Node trong .nvmrc và pnpm trong package.json. Chạy `pnpm install --frozen-lockfile`, `pnpm test`, `pnpm build`. Khi sửa hợp đồng trong packages/contracts/openapi, chạy `pnpm client:generate` và commit schema sinh ra. Khi chạy ngoài Docker, export DATABASE_URL rồi chạy `pnpm migrate`, `pnpm dev:api` và `pnpm dev:web` ở hai terminal.
## Module mẫu
Catalog đọc tối đa 50 sản phẩm của tổ chức, sắp xếp theo SKU. API kiểm tra phiên, tổ chức và quyền catalog.product.read. Kịch bản tests/e2e/smoke.sh tạo dữ liệu kiểm thử trong DB dùng một lần. Chỉ chạy kịch bản này trên stack test mới.
## Phạm vi
apps chứa API, web và worker. packages chứa module, platform, hợp đồng, client, UI, i18n và tooling. database/migrations dùng transaction và advisory lock. Xem docs/adr/0001-foundation.md. CI kiểm build, hợp đồng, scope và kết nối web/API. Trước khi triển khai thực tế cần hoàn thiện cấp phiên, phân quyền nghiệp vụ, TLS, telemetry, backup/restore và kiểm thử vận hành.
