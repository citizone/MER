# Customer CRM — CRM — Khách hàng

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `customer-crm` | D — Bán hàng & khách hàng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Quản lý hồ sơ khách hàng dùng chung cho mọi kênh bán, gồm liên hệ, phân khúc, điểm thưởng, hạng thành viên và lịch sử mua hàng.

## Chức năng chính

- Hồ sơ khách cá nhân/doanh nghiệp, mã số thuế và thông tin liên hệ
- Phân khúc khách hàng phục vụ giá bán và tiếp thị
- Tích, tiêu, điều chỉnh và hết hạn điểm theo sổ điểm hai chiều
- Hạng thành viên theo điểm và chi tiêu, kèm quyền lợi theo hạng
- Lịch sử mua hàng và gộp hồ sơ trùng mà vẫn giữ lịch sử, điểm
- Giá trị vòng đời khách hàng, khách có nguy cơ rời bỏ và chiến dịch winback

## API

**35 route**, base `/api/v1/orgs/:orgId/customers` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:customerId` | 19 | `GET /api/v1/orgs/:orgId/customers/:customerId` |
| `(gốc)` | 2 | `POST /api/v1/orgs/:orgId/customers` |
| `chains` | 4 | `POST /api/v1/orgs/:orgId/customers/chains` |
| `leads` | 3 | `GET /api/v1/orgs/:orgId/customers/leads` |
| `merge` | 1 | `POST /api/v1/orgs/:orgId/customers/merge` |
| `segments` | 2 | `POST /api/v1/orgs/:orgId/customers/segments` |
| `winback-campaigns` | 4 | `POST /api/v1/orgs/:orgId/customers/winback-campaigns` |

<details><summary>Toàn bộ 35 route</summary>

- `POST /api/v1/orgs/:orgId/customers`
- `GET /api/v1/orgs/:orgId/customers`
- `GET /api/v1/orgs/:orgId/customers/leads`
- `GET /api/v1/orgs/:orgId/customers/leads/:leadId`
- `PATCH /api/v1/orgs/:orgId/customers/leads/:leadId`
- `POST /api/v1/orgs/:orgId/customers/segments`
- `GET /api/v1/orgs/:orgId/customers/segments`
- `POST /api/v1/orgs/:orgId/customers/merge`
- `GET /api/v1/orgs/:orgId/customers/:customerId`
- `DELETE /api/v1/orgs/:orgId/customers/:customerId`
- `PATCH /api/v1/orgs/:orgId/customers/:customerId`
- `POST /api/v1/orgs/:orgId/customers/:customerId/segments`
- `GET /api/v1/orgs/:orgId/customers/:customerId/purchases`
- `GET /api/v1/orgs/:orgId/customers/:customerId/benefits`
- `POST /api/v1/orgs/:orgId/customers/:customerId/benefits/birthday-voucher`
- `GET /api/v1/orgs/:orgId/customers/:customerId/points`
- `GET /api/v1/orgs/:orgId/customers/:customerId/points/transactions`
- `POST /api/v1/orgs/:orgId/customers/:customerId/points/spend`
- `POST /api/v1/orgs/:orgId/customers/:customerId/points/adjust`
- `POST /api/v1/orgs/:orgId/customers/:customerId/points/expire`
- `GET /api/v1/orgs/:orgId/customers/:customerId/clv`
- `POST /api/v1/orgs/:orgId/customers/winback-campaigns`
- `GET /api/v1/orgs/:orgId/customers/winback-campaigns`
- `POST /api/v1/orgs/:orgId/customers/winback-campaigns/:campaignId/run`
- `GET /api/v1/orgs/:orgId/customers/winback-campaigns/:campaignId/outreaches`
- `POST /api/v1/orgs/:orgId/customers/chains`
- `GET /api/v1/orgs/:orgId/customers/chains/:chainId`
- `GET /api/v1/orgs/:orgId/customers/chains/:chainId/settlement`
- `GET /api/v1/orgs/:orgId/customers/chains/:chainId/transfers`
- `GET /api/v1/orgs/:orgId/customers/:customerId/chain-points`
- `POST /api/v1/orgs/:orgId/customers/:customerId/chain-points/transfer`
- `POST /api/v1/orgs/:orgId/customers/:customerId/chain-points/spend`
- `POST /api/v1/orgs/:orgId/customers/:customerId/chain-vouchers`
- `GET /api/v1/orgs/:orgId/customers/:customerId/voucher-wallet`
- `POST /api/v1/orgs/:orgId/customers/:customerId/voucher-wallet/:voucherId/redeem`

</details>

## Phụ thuộc

- Phụ thuộc: không có
- Module khác phụ thuộc vào module này: [pos-sales](pos-sales.md), [b2b-sales](b2b-sales.md), [services-booking](services-booking.md), [marketing-automation](marketing-automation.md), [support-warranty](support-warranty.md), [trade-in](trade-in.md), [social-live-commerce](social-live-commerce.md), [customer-self-service](customer-self-service.md), [commerce-orders](commerce-orders.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/sales/modules/customer-crm/`
- Admin: menu `/modules/customer-crm/customers` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/customer-crm/`, `tests/frontend-api/modules/customer-crm/`

[← Mục lục tài liệu](../index.md)
