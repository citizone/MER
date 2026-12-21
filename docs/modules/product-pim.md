# Product PIM — PIM — Thuộc tính & nội dung

[← Mục lục tài liệu](../index.md) · Nhóm E — Sản phẩm, kho & chuỗi cung ứng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `product-pim` | E — Sản phẩm, kho & chuỗi cung ứng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Quản lý mọi nội dung khách hàng đọc về sản phẩm: mô tả ngắn/dài, thuộc tính có cấu trúc theo danh mục và tham chiếu media, được kiểm soát bằng điểm đầy đủ và quy trình biên tập để chỉ nội dung đã duyệt mới ra storefront.

## Chức năng chính

- Bộ thuộc tính theo danh mục với kiểu dữ liệu (văn bản, số, đúng/sai, lựa chọn), đánh dấu bắt buộc/tùy chọn
- Hồ sơ nội dung cho từng sản phẩm trong danh mục, kiểm tra giá trị thuộc tính theo bộ thuộc tính, chấm điểm đầy đủ nội dung
- Quy trình biên tập nháp → chờ duyệt → đã duyệt/bị từ chối, mở lại hồ sơ đã duyệt; chỉ hồ sơ đã duyệt mới được xuất bản
- Hồ sơ theo kênh bán (tiêu đề, mô tả, thuộc tính, media ghi đè), lịch sử phiên bản và ánh xạ SKU theo kênh
- Bảng giá theo kênh/chi nhánh/phân khúc khách hàng với cửa sổ hiệu lực, chặn xung đột lịch giá và tra cứu giá thắng
- Xuất bản hàng loạt lên kênh: xem trước lỗi theo SKU/kênh/trường, chạy xuất bản, gửi lại chỉ các mục thất bại; kèm kiểm tra chất lượng dữ liệu và sinh nội dung kênh

## API

**41 route**, base `/api/v1/orgs/:orgId/pim` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `attribute-sets` | 4 | `POST /api/v1/orgs/:orgId/pim/attribute-sets` |
| `channel-rule-sets` | 3 | `PUT /api/v1/orgs/:orgId/pim/channel-rule-sets/:channel` |
| `channel-sku-mappings` | 2 | `POST /api/v1/orgs/:orgId/pim/channel-sku-mappings` |
| `price-lists` | 5 | `POST /api/v1/orgs/:orgId/pim/price-lists` |
| `price-resolution` | 1 | `GET /api/v1/orgs/:orgId/pim/price-resolution` |
| `profiles` | 14 | `POST /api/v1/orgs/:orgId/pim/profiles` |
| `publish-batches` | 6 | `POST /api/v1/orgs/:orgId/pim/publish-batches/preview` |
| `variants` | 6 | `POST /api/v1/orgs/:orgId/pim/variants` |

<details><summary>Toàn bộ 41 route</summary>

- `POST /api/v1/orgs/:orgId/pim/attribute-sets`
- `GET /api/v1/orgs/:orgId/pim/attribute-sets`
- `GET /api/v1/orgs/:orgId/pim/attribute-sets/:setId`
- `PATCH /api/v1/orgs/:orgId/pim/attribute-sets/:setId`
- `POST /api/v1/orgs/:orgId/pim/profiles`
- `GET /api/v1/orgs/:orgId/pim/profiles`
- `GET /api/v1/orgs/:orgId/pim/profiles/by-product/:productId`
- `GET /api/v1/orgs/:orgId/pim/profiles/:profileId`
- `PATCH /api/v1/orgs/:orgId/pim/profiles/:profileId`
- `POST /api/v1/orgs/:orgId/pim/profiles/:profileId/submit`
- `POST /api/v1/orgs/:orgId/pim/profiles/:profileId/approve`
- `POST /api/v1/orgs/:orgId/pim/profiles/:profileId/reject`
- `POST /api/v1/orgs/:orgId/pim/profiles/:profileId/reopen`
- `PUT /api/v1/orgs/:orgId/pim/profiles/:profileId/channels/:channel`
- `GET /api/v1/orgs/:orgId/pim/profiles/:profileId/channels/:channel`
- `GET /api/v1/orgs/:orgId/pim/profiles/:profileId/versions`
- `POST /api/v1/orgs/:orgId/pim/channel-sku-mappings`
- `GET /api/v1/orgs/:orgId/pim/channel-sku-mappings`
- `POST /api/v1/orgs/:orgId/pim/price-lists`
- `GET /api/v1/orgs/:orgId/pim/price-lists`
- `GET /api/v1/orgs/:orgId/pim/price-lists/:listId`
- `PATCH /api/v1/orgs/:orgId/pim/price-lists/:listId`
- `DELETE /api/v1/orgs/:orgId/pim/price-lists/:listId`
- `GET /api/v1/orgs/:orgId/pim/price-resolution`
- `PUT /api/v1/orgs/:orgId/pim/channel-rule-sets/:channel`
- `GET /api/v1/orgs/:orgId/pim/channel-rule-sets`
- `GET /api/v1/orgs/:orgId/pim/channel-rule-sets/:channel`
- `POST /api/v1/orgs/:orgId/pim/publish-batches/preview`
- `POST /api/v1/orgs/:orgId/pim/publish-batches`
- `GET /api/v1/orgs/:orgId/pim/publish-batches`
- `GET /api/v1/orgs/:orgId/pim/publish-batches/:batchId`
- `POST /api/v1/orgs/:orgId/pim/publish-batches/:batchId/publish`
- `POST /api/v1/orgs/:orgId/pim/publish-batches/:batchId/resend`
- `POST /api/v1/orgs/:orgId/pim/profiles/:profileId/generate-channel-content`
- `GET /api/v1/orgs/:orgId/pim/profiles/:profileId/data-quality`
- `POST /api/v1/orgs/:orgId/pim/variants`
- `GET /api/v1/orgs/:orgId/pim/variants`
- `GET /api/v1/orgs/:orgId/pim/variants/:variantId`
- `POST /api/v1/orgs/:orgId/pim/variants/:variantId/sync`
- `POST /api/v1/orgs/:orgId/pim/variants/:variantId/convert-quantity`
- `GET /api/v1/orgs/:orgId/pim/variants/:variantId/price`

</details>

## Phụ thuộc

- Phụ thuộc: [catalog](catalog.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/ecommerce/modules/product-pim/`
- Admin: menu `/modules/product-pim/profiles` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/product-pim/`, `tests/frontend-api/modules/product-pim/`

[← Mục lục tài liệu](../index.md)
