# Automation & API — Tự động hoá & API

[← Mục lục tài liệu](../index.md) · Nhóm G — Nền tảng hệ thống & tăng trưởng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `automation-api` | G — Nền tảng hệ thống & tăng trưởng | extended | growth, business, enterprise |

## Nhiệm vụ

Mở ERP cho máy móc một cách an toàn: API key theo tenant, đăng ký webhook từ outbox sự kiện và luật tự động hoá phản ứng theo sự kiện, mọi lần phát đều có ghi vết.

## Chức năng chính

- Tạo, xác minh và thu hồi API key; khoá chỉ hiện một lần và lưu dưới dạng hash kèm phạm vi quyền
- Đăng ký webhook theo loại sự kiện, tạm dừng/tiếp tục và xem sổ giao webhook
- Luật tự động hoá theo sự kiện kèm điều kiện trên dữ liệu, hành động nội bộ như tạo thông báo hoặc tạo công việc
- Chạy thử luật (dry-run) và xem nhật ký thực thi thành công/bỏ qua/thất bại
- Mẫu tự động hoá có sẵn để khởi tạo nhanh và đăng ký sự kiện cho đối tác

## API

**24 route**, base `/api/v1/orgs/:orgId/automation` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `api-keys` | 4 | `POST /api/v1/orgs/:orgId/automation/api-keys` |
| `events` | 1 | `POST /api/v1/orgs/:orgId/automation/events/handle` |
| `executions` | 1 | `GET /api/v1/orgs/:orgId/automation/executions` |
| `partner-events` | 1 | `GET /api/v1/orgs/:orgId/automation/partner-events` |
| `partner-subscriptions` | 2 | `POST /api/v1/orgs/:orgId/automation/partner-subscriptions` |
| `rules` | 6 | `POST /api/v1/orgs/:orgId/automation/rules` |
| `templates` | 3 | `GET /api/v1/orgs/:orgId/automation/templates` |
| `webhook-deliveries` | 1 | `GET /api/v1/orgs/:orgId/automation/webhook-deliveries` |
| `webhooks` | 5 | `POST /api/v1/orgs/:orgId/automation/webhooks` |

<details><summary>Toàn bộ 24 route</summary>

- `POST /api/v1/orgs/:orgId/automation/api-keys`
- `GET /api/v1/orgs/:orgId/automation/api-keys`
- `POST /api/v1/orgs/:orgId/automation/api-keys/verify`
- `POST /api/v1/orgs/:orgId/automation/api-keys/:keyId/revoke`
- `POST /api/v1/orgs/:orgId/automation/webhooks`
- `GET /api/v1/orgs/:orgId/automation/webhooks`
- `GET /api/v1/orgs/:orgId/automation/webhooks/:subscriptionId`
- `POST /api/v1/orgs/:orgId/automation/webhooks/:subscriptionId/pause`
- `POST /api/v1/orgs/:orgId/automation/webhooks/:subscriptionId/resume`
- `GET /api/v1/orgs/:orgId/automation/webhook-deliveries`
- `POST /api/v1/orgs/:orgId/automation/events/handle`
- `POST /api/v1/orgs/:orgId/automation/rules`
- `GET /api/v1/orgs/:orgId/automation/rules`
- `GET /api/v1/orgs/:orgId/automation/rules/:ruleId`
- `POST /api/v1/orgs/:orgId/automation/rules/:ruleId/pause`
- `POST /api/v1/orgs/:orgId/automation/rules/:ruleId/resume`
- `GET /api/v1/orgs/:orgId/automation/executions`
- `GET /api/v1/orgs/:orgId/automation/templates`
- `GET /api/v1/orgs/:orgId/automation/templates/:templateId`
- `POST /api/v1/orgs/:orgId/automation/templates/:templateId/instantiate`
- `GET /api/v1/orgs/:orgId/automation/partner-events`
- `POST /api/v1/orgs/:orgId/automation/partner-subscriptions`
- `GET /api/v1/orgs/:orgId/automation/partner-subscriptions`
- `POST /api/v1/orgs/:orgId/automation/rules/dry-run`

</details>

## Phụ thuộc

- Phụ thuộc: [audit-activity](audit-activity.md)
- Module khác phụ thuộc vào module này: [growth-ai](growth-ai.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/automation-api/`
- Admin: menu `/modules/automation-api/rules` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/automation-api/`, `tests/frontend-api/modules/automation-api/`

[← Mục lục tài liệu](../index.md)
