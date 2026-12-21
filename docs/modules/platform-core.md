# MER Platform Core — Lõi nền tảng

[← Mục lục tài liệu](../index.md) · Nhóm H — MER Platform & Website

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `platform-core` | H — MER Platform & Website | core | starter, growth, business, enterprise |

## Nhiệm vụ

Kernel của MER Platform: quản lý registry module và trạng thái bật/tắt theo từng site mà không cần deploy lại hay mất dữ liệu. Đây là lớp CORE bắt buộc để ghép module thành website cho từng khách.

## Chức năng chính

- Registry manifest chuẩn cho mọi module: mã, phiên bản semver, nhóm, cờ CORE, gói dịch vụ, phụ thuộc kèm khoảng phiên bản, quyền và tiền tố route
- Giải quyết phụ thuộc theo thứ tự topo, báo cùng lúc mọi lỗi (module/phụ thuộc không tồn tại, phiên bản không tương thích, gói không chứa module, vòng phụ thuộc)
- Bật/tắt module theo site không deploy lại, không mất dữ liệu; module CORE không tắt được và chặn tắt khi còn module đang bật phụ thuộc vào nó, kèm lịch sử và audit
- Vòng đời module install/upgrade/uninstall/rollback có ghi vết từng bước
- Cấu hình module hợp nhất mặc định → gói dịch vụ → tenant, kèm nguồn của từng giá trị hiệu lực
- Feature flag với override theo tenant và rollout theo phần trăm bằng bucket ổn định

## API

**29 route**, base `/api/v1/orgs/:orgId/platform-core` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `config` | 2 | `GET /api/v1/orgs/:orgId/platform-core/config/:slug` |
| `enable` | 1 | `POST /api/v1/orgs/:orgId/platform-core/enable` |
| `entitlements` | 3 | `GET /api/v1/orgs/:orgId/platform-core/entitlements` |
| `feature-flags` | 2 | `POST /api/v1/platform/feature-flags` |
| `flags` | 3 | `GET /api/v1/orgs/:orgId/platform-core/flags` |
| `history` | 1 | `GET /api/v1/orgs/:orgId/platform-core/history` |
| `lifecycle` | 5 | `GET /api/v1/orgs/:orgId/platform-core/lifecycle` |
| `modules` | 3 | `GET /api/v1/orgs/:orgId/platform-core/modules` |
| `openapi` | 1 | `GET /api/v1/orgs/:orgId/platform-core/openapi` |
| `resolve` | 1 | `POST /api/v1/orgs/:orgId/platform-core/resolve` |
| `site-modules` | 1 | `GET /api/v1/orgs/:orgId/platform-core/site-modules` |
| `solution-composer` | 6 | `GET /api/v1/orgs/:orgId/platform-core/solution-composer/options` |

<details><summary>Toàn bộ 29 route</summary>

- `GET /api/v1/orgs/:orgId/platform-core/modules`
- `GET /api/v1/orgs/:orgId/platform-core/modules/:slug`
- `POST /api/v1/orgs/:orgId/platform-core/resolve`
- `GET /api/v1/orgs/:orgId/platform-core/site-modules`
- `GET /api/v1/orgs/:orgId/platform-core/history`
- `POST /api/v1/orgs/:orgId/platform-core/enable`
- `POST /api/v1/orgs/:orgId/platform-core/modules/:slug/disable`
- `GET /api/v1/orgs/:orgId/platform-core/lifecycle`
- `POST /api/v1/orgs/:orgId/platform-core/lifecycle/install`
- `POST /api/v1/orgs/:orgId/platform-core/lifecycle/upgrade`
- `POST /api/v1/orgs/:orgId/platform-core/lifecycle/uninstall`
- `POST /api/v1/orgs/:orgId/platform-core/lifecycle/rollback`
- `GET /api/v1/orgs/:orgId/platform-core/config/:slug`
- `PUT /api/v1/orgs/:orgId/platform-core/config/:slug`
- `GET /api/v1/orgs/:orgId/platform-core/flags`
- `POST /api/v1/platform/feature-flags`
- `PUT /api/v1/platform/feature-flags/:key`
- `PUT /api/v1/orgs/:orgId/platform-core/flags/:key`
- `GET /api/v1/orgs/:orgId/platform-core/flags/:key/evaluate`
- `GET /api/v1/orgs/:orgId/platform-core/entitlements`
- `PUT /api/v1/orgs/:orgId/platform-core/entitlements`
- `POST /api/v1/orgs/:orgId/platform-core/entitlements/check`
- `GET /api/v1/orgs/:orgId/platform-core/solution-composer/options`
- `POST /api/v1/orgs/:orgId/platform-core/solution-composer/compose`
- `POST /api/v1/orgs/:orgId/platform-core/solution-composer/solutions`
- `GET /api/v1/orgs/:orgId/platform-core/solution-composer/solutions`
- `GET /api/v1/orgs/:orgId/platform-core/solution-composer/solutions/:solutionId`
- `DELETE /api/v1/orgs/:orgId/platform-core/solution-composer/solutions/:solutionId`
- `GET /api/v1/orgs/:orgId/platform-core/openapi`

</details>

## Phụ thuộc

- Phụ thuộc: không có
- Module khác phụ thuộc vào module này: [site-builder](site-builder.md), [content-cms](content-cms.md), [headless-api](headless-api.md), [website-packs](website-packs.md), [customization-engine](customization-engine.md), [site-operations](site-operations.md), [media-publishing](media-publishing.md), [real-estate](real-estate.md), [classifieds](classifieds.md), [extension-sdk](extension-sdk.md), [mer-platform](mer-platform.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/platform-core/`
- Admin: menu `/modules/platform-core/modules` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/platform-core/`, `tests/frontend-api/modules/platform-core/`

[← Mục lục tài liệu](../index.md)
