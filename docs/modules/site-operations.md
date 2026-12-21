# Site Operations — Vận hành site khách

[← Mục lục tài liệu](../index.md) · Nhóm H — MER Platform & Website

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `site-operations` | H — MER Platform & Website | extended | starter, growth, business, enterprise |

## Nhiệm vụ

Vận hành vòng đời site khách từ cấp phát theo blueprint, bàn giao theo checklist đến go-live, tạm dừng/khôi phục và nâng cấp theo đợt. Bảo đảm site chỉ lên sóng khi đủ điều kiện bàn giao.

## Chức năng chính

- Cấp phát site thật từ blueprint kèm bản ghi vận hành gắn khách hàng, mã site và phiên bản blueprint
- Checklist bàn giao 8 mục: domain, SSL, tài khoản admin khách, nội dung mẫu, theme Figma, API key frontend, sao lưu đầu tiên và đào tạo khách
- Go-live chỉ khi checklist hoàn tất; suspend/resume đồng bộ trạng thái site
- Nâng cấp theo đợt (upgrade wave) cho nhiều site: chụp snapshot tùy biến, hợp nhất mặc định lõi, kiểm tra nguyên vẹn từng site
- Kết quả nâng cấp từng site upgraded/conflict/failed và chặn chạy lại đợt đã hoàn tất

## API

**11 route**, base `/api/v1/orgs/:orgId/site-operations` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `operations` | 6 | `GET /api/v1/orgs/:orgId/site-operations/operations` |
| `provision` | 1 | `POST /api/v1/orgs/:orgId/site-operations/provision` |
| `upgrade-waves` | 4 | `POST /api/v1/orgs/:orgId/site-operations/upgrade-waves` |

<details><summary>Toàn bộ 11 route</summary>

- `POST /api/v1/orgs/:orgId/site-operations/provision`
- `GET /api/v1/orgs/:orgId/site-operations/operations`
- `GET /api/v1/orgs/:orgId/site-operations/operations/:id`
- `POST /api/v1/orgs/:orgId/site-operations/operations/:id/checklist/:key/complete`
- `POST /api/v1/orgs/:orgId/site-operations/operations/:id/go-live`
- `POST /api/v1/orgs/:orgId/site-operations/operations/:id/suspend`
- `POST /api/v1/orgs/:orgId/site-operations/operations/:id/resume`
- `POST /api/v1/orgs/:orgId/site-operations/upgrade-waves`
- `GET /api/v1/orgs/:orgId/site-operations/upgrade-waves`
- `GET /api/v1/orgs/:orgId/site-operations/upgrade-waves/:id`
- `POST /api/v1/orgs/:orgId/site-operations/upgrade-waves/:id/run`

</details>

## Phụ thuộc

- Phụ thuộc: [platform-core](platform-core.md), [site-builder](site-builder.md), [website-packs](website-packs.md), [customization-engine](customization-engine.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/site-operations/`
- Admin: menu `/modules/site-operations/operations` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/site-operations/`, `tests/frontend-api/modules/site-operations/`

[← Mục lục tài liệu](../index.md)
