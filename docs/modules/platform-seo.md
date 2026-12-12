# Platform SEO — SEO nền tảng & Google

[← Mục lục tài liệu](../index.md) · Nhóm G — Nền tảng hệ thống & tăng trưởng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `platform-seo` | G — Nền tảng hệ thống & tăng trưởng | extended | growth, business, enterprise |

## Nhiệm vụ

Nền tảng SEO dùng chung cho toàn bộ dự án theo chuẩn Google: mọi bề mặt công khai của mọi module phân giải metadata, canonical, redirect, sitemap và dữ liệu cấu trúc qua đây.

## Chức năng chính

- Cài đặt site, domain và xác minh domain bằng bản ghi DNS TXT
- Mẫu title/description theo loại trang và phân giải đủ meta, Open Graph, Twitter card, hreflang
- Đăng ký slug và redirect, chặn chuỗi/vòng lặp redirect, trả đúng mã 200/301/410/404
- Gộp sitemap từ các module, sinh robots.txt và đăng ký/kiểm tra dữ liệu cấu trúc JSON-LD
- Hồ sơ doanh nghiệp địa phương và chi nhánh, đồng bộ Google Business Profile qua adapter
- Kiểm toán SEO toàn site, cổng chất lượng SEO (SEO gate), ngân sách Core Web Vitals, gợi ý liên kết nội bộ và theo dõi lập chỉ mục/Search Console qua adapter

## API

**76 route**, base `/api/v1/orgs/:orgId/seo` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `audits` | 3 | `POST /api/v1/orgs/:orgId/seo/audits/run` |
| `branches` | 7 | `POST /api/v1/orgs/:orgId/seo/branches` |
| `clusters` | 3 | `POST /api/v1/orgs/:orgId/seo/clusters` |
| `cwv` | 4 | `GET /api/v1/orgs/:orgId/seo/cwv/budgets` |
| `entities` | 2 | `POST /api/v1/orgs/:orgId/seo/entities` |
| `gate` | 1 | `GET /api/v1/orgs/:orgId/seo/gate` |
| `gbp` | 2 | `GET /api/v1/orgs/:orgId/seo/gbp/consistency` |
| `health` | 5 | `GET /api/v1/orgs/:orgId/seo/health/pages` |
| `indexation` | 3 | `POST /api/v1/orgs/:orgId/seo/indexation/urls` |
| `links` | 2 | `GET /api/v1/orgs/:orgId/seo/links/suggestions` |
| `local` | 2 | `GET /api/v1/orgs/:orgId/seo/local/business` |
| `metadata` | 3 | `GET /api/v1/orgs/:orgId/seo/metadata/templates` |
| `pages` | 1 | `POST /api/v1/orgs/:orgId/seo/pages/provision` |
| `redirects` | 4 | `POST /api/v1/orgs/:orgId/seo/redirects` |
| `regions` | 5 | `POST /api/v1/orgs/:orgId/seo/regions` |
| `rendering` | 2 | `GET /api/v1/orgs/:orgId/seo/rendering/rules` |
| `schema` | 4 | `GET /api/v1/orgs/:orgId/seo/schema/registry` |
| `search-console` | 7 | `GET /api/v1/orgs/:orgId/seo/search-console/status` |
| `searchbox` | 4 | `GET /api/v1/orgs/:orgId/seo/searchbox/config` |
| `settings` | 4 | `GET /api/v1/orgs/:orgId/seo/settings` |
| `sitelinks` | 1 | `GET /api/v1/orgs/:orgId/seo/sitelinks/readiness` |
| `sitemaps` | 4 | `POST /api/v1/orgs/:orgId/seo/sitemaps/providers` |
| `slugs` | 3 | `POST /api/v1/orgs/:orgId/seo/slugs` |

<details><summary>Toàn bộ 76 route</summary>

- `GET /api/v1/orgs/:orgId/seo/settings`
- `PUT /api/v1/orgs/:orgId/seo/settings`
- `POST /api/v1/orgs/:orgId/seo/settings/domains`
- `POST /api/v1/orgs/:orgId/seo/settings/domains/:domain/verify`
- `GET /api/v1/orgs/:orgId/seo/metadata/templates`
- `PUT /api/v1/orgs/:orgId/seo/metadata/templates/:pageType`
- `POST /api/v1/orgs/:orgId/seo/metadata/resolve`
- `GET /api/v1/orgs/:orgId/seo/rendering/rules`
- `POST /api/v1/orgs/:orgId/seo/rendering/evaluate`
- `POST /api/v1/orgs/:orgId/seo/entities`
- `GET /api/v1/orgs/:orgId/seo/entities`
- `POST /api/v1/orgs/:orgId/seo/slugs`
- `GET /api/v1/orgs/:orgId/seo/slugs`
- `POST /api/v1/orgs/:orgId/seo/slugs/gone`
- `POST /api/v1/orgs/:orgId/seo/redirects`
- `GET /api/v1/orgs/:orgId/seo/redirects`
- `DELETE /api/v1/orgs/:orgId/seo/redirects/:redirectId`
- `GET /api/v1/orgs/:orgId/seo/redirects/resolve`
- `POST /api/v1/orgs/:orgId/seo/sitemaps/providers`
- `GET /api/v1/orgs/:orgId/seo/sitemaps/providers`
- `GET /api/v1/orgs/:orgId/seo/sitemaps/index`
- `GET /api/v1/orgs/:orgId/seo/sitemaps/robots`
- `GET /api/v1/orgs/:orgId/seo/schema/registry`
- `POST /api/v1/orgs/:orgId/seo/schema/registry`
- `POST /api/v1/orgs/:orgId/seo/schema/validate`
- `POST /api/v1/orgs/:orgId/seo/schema/render`
- `GET /api/v1/orgs/:orgId/seo/local/business`
- `PUT /api/v1/orgs/:orgId/seo/local/business`
- `GET /api/v1/orgs/:orgId/seo/cwv/budgets`
- `PUT /api/v1/orgs/:orgId/seo/cwv/budgets/:pageType`
- `POST /api/v1/orgs/:orgId/seo/cwv/measurements`
- `GET /api/v1/orgs/:orgId/seo/cwv/breaches`
- `GET /api/v1/orgs/:orgId/seo/links/suggestions`
- `GET /api/v1/orgs/:orgId/seo/links/graph`
- `POST /api/v1/orgs/:orgId/seo/indexation/urls`
- `GET /api/v1/orgs/:orgId/seo/indexation/urls`
- `POST /api/v1/orgs/:orgId/seo/indexation/crawl`
- `GET /api/v1/orgs/:orgId/seo/search-console/status`
- `POST /api/v1/orgs/:orgId/seo/search-console/sync`
- `GET /api/v1/orgs/:orgId/seo/search-console/metrics`
- `POST /api/v1/orgs/:orgId/seo/audits/run`
- `GET /api/v1/orgs/:orgId/seo/audits`
- `GET /api/v1/orgs/:orgId/seo/audits/:auditId`
- `GET /api/v1/orgs/:orgId/seo/gate`
- `GET /api/v1/orgs/:orgId/seo/sitelinks/readiness`
- `GET /api/v1/orgs/:orgId/seo/searchbox/config`
- `PUT /api/v1/orgs/:orgId/seo/searchbox/config`
- `GET /api/v1/orgs/:orgId/seo/searchbox/schema`
- `POST /api/v1/orgs/:orgId/seo/searchbox/validate`
- `POST /api/v1/orgs/:orgId/seo/branches`
- `GET /api/v1/orgs/:orgId/seo/branches`
- `GET /api/v1/orgs/:orgId/seo/branches/:branchId`
- `GET /api/v1/orgs/:orgId/seo/branches/:branchId/schema`
- `POST /api/v1/orgs/:orgId/seo/branches/:branchId/gbp/sync`
- `GET /api/v1/orgs/:orgId/seo/branches/:branchId/gbp`
- `POST /api/v1/orgs/:orgId/seo/branches/:branchId/gbp/review-response`
- `GET /api/v1/orgs/:orgId/seo/gbp/consistency`
- `GET /api/v1/orgs/:orgId/seo/gbp/export`
- `POST /api/v1/orgs/:orgId/seo/regions`
- `GET /api/v1/orgs/:orgId/seo/regions`
- `GET /api/v1/orgs/:orgId/seo/regions/:regionCode`
- `POST /api/v1/orgs/:orgId/seo/regions/selection`
- `GET /api/v1/orgs/:orgId/seo/regions/selection/:visitorId`
- `POST /api/v1/orgs/:orgId/seo/clusters`
- `GET /api/v1/orgs/:orgId/seo/clusters`
- `GET /api/v1/orgs/:orgId/seo/clusters/:clusterId/evaluate`
- `POST /api/v1/orgs/:orgId/seo/search-console/serp/sync`
- `GET /api/v1/orgs/:orgId/seo/search-console/serp`
- `GET /api/v1/orgs/:orgId/seo/search-console/serp/trends`
- `POST /api/v1/orgs/:orgId/seo/search-console/serp/alerts/evaluate`
- `GET /api/v1/orgs/:orgId/seo/health/pages`
- `POST /api/v1/orgs/:orgId/seo/health/snapshots/import`
- `GET /api/v1/orgs/:orgId/seo/health/snapshots`
- `GET /api/v1/orgs/:orgId/seo/health/alerts`
- `POST /api/v1/orgs/:orgId/seo/health/alerts/:alertId/acknowledge`
- `POST /api/v1/orgs/:orgId/seo/pages/provision`

</details>

## Phụ thuộc

- Phụ thuộc: [product-seo](product-seo.md), [audit-activity](audit-activity.md)
- Module khác phụ thuộc vào module này: [mer-platform](mer-platform.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/platform-seo/`
- Admin: menu `/modules/platform-seo/settings` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/platform-seo/`, `tests/frontend-api/modules/platform-seo/`

[← Mục lục tài liệu](../index.md)
