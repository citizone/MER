# Classifieds — Đăng tin rao vặt

[← Mục lục tài liệu](../index.md) · Nhóm H — MER Platform & Website

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `classifieds` | H — MER Platform & Website | industry | starter, growth, business, enterprise |

## Nhiệm vụ

Nghiệp vụ chợ đăng tin/rao vặt: danh mục có thuộc tính riêng, tin người dùng đăng với kiểm duyệt và chống spam. Kèm blueprint gói đăng tin để dựng site cộng đồng.

## Chức năng chính

- Danh mục tin dạng cây với thuộc tính tùy biến theo danh mục (text/number/select/boolean, bắt buộc và lựa chọn)
- Đăng tin theo danh mục với vòng đời pending → approved/rejected, ẩn/hiện, gia hạn và làm mới (refresh) có giãn cách tối thiểu
- Chống spam: chặn tin trùng nội dung trong 7 ngày và giới hạn số tin chờ duyệt của mỗi người đăng
- Báo cáo tin vi phạm và xử lý báo cáo (resolved/dismissed) kèm ghi chú
- Chặn/bỏ chặn người đăng vi phạm
- Blueprint gói website đăng tin đăng ký vào thư viện gói

## API

**20 route**, base `/api/v1/orgs/:orgId/classifieds` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `categories` | 3 | `POST /api/v1/orgs/:orgId/classifieds/categories` |
| `listings` | 10 | `POST /api/v1/orgs/:orgId/classifieds/listings` |
| `posters` | 4 | `GET /api/v1/orgs/:orgId/classifieds/posters` |
| `reports` | 3 | `POST /api/v1/orgs/:orgId/classifieds/reports` |

<details><summary>Toàn bộ 20 route</summary>

- `POST /api/v1/orgs/:orgId/classifieds/categories`
- `GET /api/v1/orgs/:orgId/classifieds/categories`
- `GET /api/v1/orgs/:orgId/classifieds/categories/:code`
- `POST /api/v1/orgs/:orgId/classifieds/listings`
- `GET /api/v1/orgs/:orgId/classifieds/listings`
- `GET /api/v1/orgs/:orgId/classifieds/listings/:listingId`
- `PATCH /api/v1/orgs/:orgId/classifieds/listings/:listingId`
- `POST /api/v1/orgs/:orgId/classifieds/listings/:listingId/approve`
- `POST /api/v1/orgs/:orgId/classifieds/listings/:listingId/reject`
- `POST /api/v1/orgs/:orgId/classifieds/listings/:listingId/renew`
- `POST /api/v1/orgs/:orgId/classifieds/listings/:listingId/refresh`
- `POST /api/v1/orgs/:orgId/classifieds/listings/:listingId/hide`
- `POST /api/v1/orgs/:orgId/classifieds/listings/:listingId/show`
- `POST /api/v1/orgs/:orgId/classifieds/reports`
- `GET /api/v1/orgs/:orgId/classifieds/reports`
- `POST /api/v1/orgs/:orgId/classifieds/reports/:reportId/resolve`
- `GET /api/v1/orgs/:orgId/classifieds/posters`
- `POST /api/v1/orgs/:orgId/classifieds/posters/:posterId/block`
- `POST /api/v1/orgs/:orgId/classifieds/posters/:posterId/unblock`
- `GET /api/v1/orgs/:orgId/classifieds/posters/:posterId/block`

</details>

## Phụ thuộc

- Phụ thuộc: [platform-core](platform-core.md), [site-builder](site-builder.md), [content-cms](content-cms.md), [headless-api](headless-api.md), [website-packs](website-packs.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/classifieds/`
- Admin: menu `/modules/classifieds/listings` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/classifieds/`, `tests/frontend-api/modules/classifieds/`

[← Mục lục tài liệu](../index.md)
