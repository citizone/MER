# Support & Warranty — Hỗ trợ & Bảo hành

[← Mục lục tài liệu](../index.md) · Nhóm F — Vận hành & quản trị nội bộ

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `support-warranty` | F — Vận hành & quản trị nội bộ | core | starter, growth, business, enterprise |

## Nhiệm vụ

Nắm mọi thiết bị đã bán: sổ serial/IMEI ghi tại thời điểm bán, yêu cầu bảo hành với phân bổ chi phí theo tình trạng bảo hành lúc báo, đổi 1-1 trong cửa sổ cấu hình được, và gói bảo hành mở rộng bán kèm sản phẩm.

## Chức năng chính

- Đăng ký serial/IMEI đơn lẻ hoặc hàng loạt từ chứng từ bán, tra cứu bảo hành theo serial
- Yêu cầu bảo hành: báo, chẩn đoán, sửa chữa, hoàn tất hoặc từ chối, phân bổ chi phí
- Duyệt đổi 1-1 cho lỗi nhà sản xuất trong cửa sổ chính sách theo loại hàng
- Gói bảo hành mở rộng gia hạn cho serial, trung tâm bảo hành và chính sách bảo hành
- Phiếu hỗ trợ tạo từ hội thoại, cảnh báo SLA và gợi ý trả lời
- Khảo sát sau bảo hành và tổng hợp kết quả khảo sát

## API

**28 route**, base `/api/v1/orgs/:orgId/support` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `centers` | 2 | `POST /api/v1/orgs/:orgId/support/centers` |
| `claims` | 9 | `POST /api/v1/orgs/:orgId/support/claims` |
| `health` | 1 | `GET /api/v1/orgs/:orgId/integrations/health` |
| `lookup` | 2 | `GET /api/v1/orgs/:orgId/support/lookup/:serial` |
| `packs` | 1 | `GET /api/v1/orgs/:orgId/support/packs` |
| `policy` | 2 | `GET /api/v1/orgs/:orgId/support/policy` |
| `reply-suggestions` | 1 | `POST /api/v1/orgs/:orgId/support/reply-suggestions` |
| `serials` | 5 | `POST /api/v1/orgs/:orgId/support/serials` |
| `sla-alerts` | 1 | `GET /api/v1/orgs/:orgId/support/sla-alerts` |
| `surveys` | 2 | `POST /api/v1/orgs/:orgId/support/surveys/:surveyId/submit` |
| `tickets` | 2 | `POST /api/v1/orgs/:orgId/support/tickets/from-conversation` |

<details><summary>Toàn bộ 28 route</summary>

- `POST /api/v1/orgs/:orgId/support/centers`
- `GET /api/v1/orgs/:orgId/support/centers`
- `GET /api/v1/orgs/:orgId/support/policy`
- `PUT /api/v1/orgs/:orgId/support/policy`
- `POST /api/v1/orgs/:orgId/support/serials`
- `POST /api/v1/orgs/:orgId/support/serials/from-sale`
- `GET /api/v1/orgs/:orgId/support/serials`
- `GET /api/v1/orgs/:orgId/support/serials/:serialId`
- `GET /api/v1/orgs/:orgId/support/lookup/:serial`
- `POST /api/v1/orgs/:orgId/support/serials/:serialId/extended-warranty`
- `GET /api/v1/orgs/:orgId/support/packs`
- `POST /api/v1/orgs/:orgId/support/claims`
- `GET /api/v1/orgs/:orgId/support/claims`
- `GET /api/v1/orgs/:orgId/support/claims/:claimId`
- `POST /api/v1/orgs/:orgId/support/claims/:claimId/diagnose`
- `POST /api/v1/orgs/:orgId/support/claims/:claimId/start-repair`
- `POST /api/v1/orgs/:orgId/support/claims/:claimId/complete`
- `POST /api/v1/orgs/:orgId/support/claims/:claimId/reject`
- `POST /api/v1/orgs/:orgId/support/claims/:claimId/approve-exchange`
- `POST /api/v1/orgs/:orgId/support/tickets/from-conversation`
- `GET /api/v1/orgs/:orgId/support/tickets`
- `GET /api/v1/orgs/:orgId/integrations/health`
- `POST /api/v1/orgs/:orgId/support/lookup`
- `POST /api/v1/orgs/:orgId/support/reply-suggestions`
- `GET /api/v1/orgs/:orgId/support/sla-alerts`
- `POST /api/v1/orgs/:orgId/support/claims/:claimId/survey`
- `POST /api/v1/orgs/:orgId/support/surveys/:surveyId/submit`
- `GET /api/v1/orgs/:orgId/support/surveys/summary`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog-inventory](catalog-inventory.md), [customer-crm](customer-crm.md)
- Module khác phụ thuộc vào module này: [social-live-commerce](social-live-commerce.md), [customer-self-service](customer-self-service.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/operations/modules/support-warranty/`
- Admin: menu `/modules/support-warranty/claims` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/support-warranty/`, `tests/frontend-api/modules/support-warranty/`

[← Mục lục tài liệu](../index.md)
