# Growth AI & Smart Commerce — Growth AI — Tăng trưởng

[← Mục lục tài liệu](../index.md) · Nhóm G — Nền tảng hệ thống & tăng trưởng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `growth-ai` | G — Nền tảng hệ thống & tăng trưởng | extended | growth, business, enterprise |

## Nhiệm vụ

Lớp tăng trưởng trên nền AI Copilot: biến đầu ra AI thành hành động kinh doanh có kiểm soát xuyên module, luôn qua dịch vụ của module chủ quản, sau khi con người phê duyệt và có ghi audit.

## Chức năng chính

- Hàng đợi hành động AI chờ phê duyệt/từ chối trước khi thực thi, kèm chính sách an toàn, công tắc ngắt khẩn cấp và đo chi phí model AI
- Dự báo nhu cầu theo SKU/kho và đề xuất đặt hàng lại, lệnh nhập hàng bằng ngôn ngữ tự nhiên tiếng Việt
- Hộp thư AI phân loại và soạn nháp trả lời tin nhắn, tin nhạy cảm luôn chờ người xử lý
- Tiếp nhận chứng từ nhà cung cấp, định giá thông minh có chặn bán dưới giá vốn
- Đối soát sao kê ngân hàng, kiểm tra hoá đơn điện tử và gợi ý bút toán chờ duyệt
- Phân tích khách hàng RFM/nguy cơ rời bỏ, đối tác Open API và chuẩn so sánh ngành ẩn danh

## API

**72 route**, base `/api/v1/orgs/:orgId/growth-ai` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `actions` | 5 | `POST /api/v1/orgs/:orgId/growth-ai/actions` |
| `benchmarks` | 4 | `POST /api/v1/orgs/:orgId/growth-ai/benchmarks/opt-in` |
| `cdp` | 4 | `POST /api/v1/orgs/:orgId/growth-ai/cdp/refresh` |
| `commands` | 1 | `POST /api/v1/orgs/:orgId/growth-ai/commands` |
| `delivery` | 1 | `POST /api/v1/orgs/:orgId/growth-ai/delivery/route-plan` |
| `documents` | 3 | `POST /api/v1/orgs/:orgId/growth-ai/documents/intake` |
| `forecasts` | 3 | `POST /api/v1/orgs/:orgId/growth-ai/forecasts/run` |
| `inbox` | 3 | `POST /api/v1/orgs/:orgId/growth-ai/inbox/messages` |
| `incidents` | 2 | `POST /api/v1/orgs/:orgId/growth-ai/incidents` |
| `models` | 2 | `POST /api/v1/orgs/:orgId/growth-ai/models` |
| `offline` | 4 | `POST /api/v1/orgs/:orgId/growth-ai/offline/batches` |
| `owner` | 6 | `GET /api/v1/orgs/:orgId/growth-ai/owner/overview` |
| `partners` | 7 | `POST /api/v1/orgs/:orgId/growth-ai/partners/apps` |
| `payments` | 4 | `POST /api/v1/orgs/:orgId/growth-ai/payments/qr` |
| `policy` | 2 | `GET /api/v1/orgs/:orgId/growth-ai/policy` |
| `pricing` | 3 | `POST /api/v1/orgs/:orgId/growth-ai/pricing/simulate` |
| `prompts` | 2 | `POST /api/v1/orgs/:orgId/growth-ai/prompts` |
| `reconciliation` | 2 | `POST /api/v1/orgs/:orgId/growth-ai/reconciliation/run` |
| `seasonal-events` | 3 | `GET /api/v1/orgs/:orgId/growth-ai/seasonal-events` |
| `social` | 6 | `POST /api/v1/orgs/:orgId/growth-ai/social/listings` |
| `tax` | 2 | `POST /api/v1/orgs/:orgId/growth-ai/tax/checks` |
| `transfers` | 1 | `POST /api/v1/orgs/:orgId/growth-ai/transfers/recommendations` |
| `usage` | 2 | `POST /api/v1/orgs/:orgId/growth-ai/usage` |

<details><summary>Toàn bộ 72 route</summary>

- `POST /api/v1/orgs/:orgId/growth-ai/models`
- `GET /api/v1/orgs/:orgId/growth-ai/models`
- `POST /api/v1/orgs/:orgId/growth-ai/prompts`
- `GET /api/v1/orgs/:orgId/growth-ai/prompts`
- `POST /api/v1/orgs/:orgId/growth-ai/usage`
- `GET /api/v1/orgs/:orgId/growth-ai/usage/summary`
- `GET /api/v1/orgs/:orgId/growth-ai/policy`
- `PUT /api/v1/orgs/:orgId/growth-ai/policy`
- `POST /api/v1/orgs/:orgId/growth-ai/incidents`
- `GET /api/v1/orgs/:orgId/growth-ai/incidents`
- `POST /api/v1/orgs/:orgId/growth-ai/actions`
- `GET /api/v1/orgs/:orgId/growth-ai/actions`
- `GET /api/v1/orgs/:orgId/growth-ai/actions/:actionId`
- `POST /api/v1/orgs/:orgId/growth-ai/actions/:actionId/approve`
- `POST /api/v1/orgs/:orgId/growth-ai/actions/:actionId/reject`
- `POST /api/v1/orgs/:orgId/growth-ai/commands`
- `GET /api/v1/orgs/:orgId/growth-ai/seasonal-events`
- `POST /api/v1/orgs/:orgId/growth-ai/seasonal-events`
- `DELETE /api/v1/orgs/:orgId/growth-ai/seasonal-events/:eventId`
- `POST /api/v1/orgs/:orgId/growth-ai/forecasts/run`
- `GET /api/v1/orgs/:orgId/growth-ai/forecasts/:runId`
- `POST /api/v1/orgs/:orgId/growth-ai/forecasts/:runId/reorder-proposals`
- `POST /api/v1/orgs/:orgId/growth-ai/inbox/messages`
- `GET /api/v1/orgs/:orgId/growth-ai/inbox/messages`
- `GET /api/v1/orgs/:orgId/growth-ai/inbox/stats`
- `POST /api/v1/orgs/:orgId/growth-ai/cdp/refresh`
- `GET /api/v1/orgs/:orgId/growth-ai/cdp/customers`
- `GET /api/v1/orgs/:orgId/growth-ai/cdp/segments`
- `POST /api/v1/orgs/:orgId/growth-ai/documents/intake`
- `GET /api/v1/orgs/:orgId/growth-ai/documents/drafts`
- `GET /api/v1/orgs/:orgId/growth-ai/documents/drafts/:draftId`
- `POST /api/v1/orgs/:orgId/growth-ai/pricing/simulate`
- `POST /api/v1/orgs/:orgId/growth-ai/pricing/recommendations`
- `POST /api/v1/orgs/:orgId/growth-ai/offline/batches`
- `GET /api/v1/orgs/:orgId/growth-ai/offline/batches`
- `GET /api/v1/orgs/:orgId/growth-ai/offline/conflicts`
- `POST /api/v1/orgs/:orgId/growth-ai/offline/conflicts/:conflictId/resolve`
- `POST /api/v1/orgs/:orgId/growth-ai/transfers/recommendations`
- `POST /api/v1/orgs/:orgId/growth-ai/delivery/route-plan`
- `POST /api/v1/orgs/:orgId/growth-ai/reconciliation/run`
- `GET /api/v1/orgs/:orgId/growth-ai/reconciliation/runs`
- `POST /api/v1/orgs/:orgId/growth-ai/tax/checks`
- `GET /api/v1/orgs/:orgId/growth-ai/tax/alerts`
- `POST /api/v1/orgs/:orgId/growth-ai/partners/apps`
- `GET /api/v1/orgs/:orgId/growth-ai/partners/apps`
- `POST /api/v1/orgs/:orgId/growth-ai/partners/apps/:appId/review`
- `POST /api/v1/orgs/:orgId/growth-ai/partners/apps/:appId/keys`
- `POST /api/v1/orgs/:orgId/growth-ai/partners/apps/:appId/revoke`
- `POST /api/v1/orgs/:orgId/growth-ai/partners/access-check`
- `GET /api/v1/orgs/:orgId/growth-ai/partners/access-log`
- `POST /api/v1/orgs/:orgId/growth-ai/benchmarks/opt-in`
- `DELETE /api/v1/orgs/:orgId/growth-ai/benchmarks/opt-in`
- `POST /api/v1/orgs/:orgId/growth-ai/benchmarks/snapshots`
- `GET /api/v1/orgs/:orgId/growth-ai/benchmarks/report`
- `GET /api/v1/orgs/:orgId/growth-ai/owner/overview`
- `POST /api/v1/orgs/:orgId/growth-ai/owner/alert-rules`
- `GET /api/v1/orgs/:orgId/growth-ai/owner/alert-rules`
- `DELETE /api/v1/orgs/:orgId/growth-ai/owner/alert-rules/:ruleId`
- `POST /api/v1/orgs/:orgId/growth-ai/owner/alerts/evaluate`
- `GET /api/v1/orgs/:orgId/growth-ai/owner/alerts`
- `POST /api/v1/orgs/:orgId/growth-ai/social/listings`
- `POST /api/v1/orgs/:orgId/growth-ai/social/listings/:listingId/variants`
- `POST /api/v1/orgs/:orgId/growth-ai/social/variants/:variantId/approve`
- `POST /api/v1/orgs/:orgId/growth-ai/social/variants/:variantId/publish`
- `POST /api/v1/orgs/:orgId/growth-ai/social/attributions`
- `GET /api/v1/orgs/:orgId/growth-ai/social/performance`
- `POST /api/v1/orgs/:orgId/growth-ai/payments/qr`
- `POST /api/v1/orgs/:orgId/growth-ai/payments/installments/quote`
- `POST /api/v1/orgs/:orgId/growth-ai/payments/reconcile`
- `GET /api/v1/orgs/:orgId/growth-ai/payments`
- `POST /api/v1/orgs/:orgId/growth-ai/cdp/customers/:customerId/winback-offer`
- `POST /api/v1/orgs/:orgId/growth-ai/pricing/auto`

</details>

## Phụ thuộc

- Phụ thuộc: [ai-copilot](ai-copilot.md), [automation-api](automation-api.md), [audit-activity](audit-activity.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/growth-ai/`
- Admin: menu `/modules/growth-ai/owner` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/growth-ai/`, `tests/frontend-api/modules/growth-ai/`

[← Mục lục tài liệu](../index.md)
