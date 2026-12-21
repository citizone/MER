# AI Copilot — AI Copilot

[← Mục lục tài liệu](../index.md) · Nhóm G — Nền tảng hệ thống & tăng trưởng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `ai-copilot` | G — Nền tảng hệ thống & tăng trưởng | extended | growth, business, enterprise |

## Nhiệm vụ

Lớp trợ lý AI dùng chung, không sở hữu dữ liệu nghiệp vụ: trích xuất chứng từ, hỏi đáp, đề xuất và dự báo trên dữ liệu các module khác, mọi ghi dữ liệu đều qua quyết định của con người.

## Chức năng chính

- Trích xuất chứng từ hoá đơn/phiếu thu kèm độ tin cậy từng dòng và cảnh báo lệch tổng, trùng hoá đơn, thiếu mã số thuế
- Đề xuất bút toán kế toán từ chứng từ đã trích xuất, chờ phê duyệt/từ chối mới ghi sổ
- Hỏi đáp AI và tóm tắt hội thoại, kèm gợi ý hành động
- Chạy dự báo và xem cảnh báo bất thường
- Soạn bản nháp nội dung và phê duyệt bản nháp trước khi dùng
- Nhật ký truy vấn AI phục vụ kiểm toán, phạm vi dữ liệu nhạy cảm cần cấp quyền riêng

## API

**15 route**, base `/api/v1/orgs/:orgId/ai` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `accounting-proposals` | 2 | `POST /api/v1/orgs/:orgId/ai/accounting-proposals/:proposalId/approve` |
| `anomalies` | 1 | `GET /api/v1/orgs/:orgId/ai/anomalies` |
| `ask` | 1 | `POST /api/v1/orgs/:orgId/ai/ask` |
| `audit-log` | 1 | `GET /api/v1/orgs/:orgId/ai/audit-log` |
| `conversations` | 1 | `POST /api/v1/orgs/:orgId/ai/conversations/summarize` |
| `documents` | 3 | `POST /api/v1/orgs/:orgId/ai/documents/extract` |
| `drafts` | 3 | `POST /api/v1/orgs/:orgId/ai/drafts` |
| `forecasts` | 2 | `POST /api/v1/orgs/:orgId/ai/forecasts/run` |
| `suggestions` | 1 | `GET /api/v1/orgs/:orgId/ai/suggestions` |

<details><summary>Toàn bộ 15 route</summary>

- `POST /api/v1/orgs/:orgId/ai/documents/extract`
- `GET /api/v1/orgs/:orgId/ai/documents/:extractionId`
- `POST /api/v1/orgs/:orgId/ai/documents/:extractionId/accounting-proposal`
- `POST /api/v1/orgs/:orgId/ai/accounting-proposals/:proposalId/approve`
- `POST /api/v1/orgs/:orgId/ai/accounting-proposals/:proposalId/reject`
- `POST /api/v1/orgs/:orgId/ai/ask`
- `GET /api/v1/orgs/:orgId/ai/suggestions`
- `POST /api/v1/orgs/:orgId/ai/forecasts/run`
- `GET /api/v1/orgs/:orgId/ai/forecasts/:runId`
- `GET /api/v1/orgs/:orgId/ai/anomalies`
- `POST /api/v1/orgs/:orgId/ai/drafts`
- `GET /api/v1/orgs/:orgId/ai/drafts`
- `GET /api/v1/orgs/:orgId/ai/audit-log`
- `POST /api/v1/orgs/:orgId/ai/drafts/:draftId/approve`
- `POST /api/v1/orgs/:orgId/ai/conversations/summarize`

</details>

## Phụ thuộc

- Phụ thuộc: [accounting](accounting.md), [pos-sales](pos-sales.md), [catalog-inventory](catalog-inventory.md), [purchasing](purchasing.md)
- Module khác phụ thuộc vào module này: [growth-ai](growth-ai.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/ai-copilot/`
- Admin: menu `/modules/ai-copilot/ask` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/ai-copilot/`, `tests/frontend-api/modules/ai-copilot/`

[← Mục lục tài liệu](../index.md)
