# Documents & Approvals — Tài liệu & Phê duyệt

[← Mục lục tài liệu](../index.md) · Nhóm F — Vận hành & quản trị nội bộ

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `documents-approvals` | F — Vận hành & quản trị nội bộ | core | starter, growth, business, enterprise |

## Nhiệm vụ

Giữ vết giấy tờ của doanh nghiệp: hồ sơ tài liệu tham chiếu chứng từ gốc, nội dung có phiên bản kèm mã băm, quy trình phê duyệt nhiều bước tuần tự. Mỗi phê duyệt hoàn tất đều có bản ghi chữ ký trong hệ thống.

## Chức năng chính

- Tài liệu theo loại, tham chiếu nguồn (loại và mã chứng từ gốc)
- Phiên bản nội dung có mã băm, đóng băng khi đang phê duyệt
- Luồng phê duyệt tuần tự theo người duyệt/vai trò, duyệt hoặc từ chối kèm ghi chú
- Hộp thư phê duyệt và duyệt một chạm (one-tap)
- Bản ghi chữ ký khi hoàn tất: người ký, thời gian, mã băm phiên bản đã duyệt
- Lô ký số và tác vụ OCR qua nhà cung cấp, nhận kết quả trả về

## API

**19 route**, base `/api/v1/orgs/:orgId/documents` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:documentId` | 6 | `GET /api/v1/orgs/:orgId/documents/:documentId` |
| `(gốc)` | 2 | `POST /api/v1/orgs/:orgId/documents` |
| `approval-inbox` | 1 | `GET /api/v1/orgs/:orgId/documents/approval-inbox` |
| `approvals` | 4 | `GET /api/v1/orgs/:orgId/documents/approvals` |
| `ocr-jobs` | 3 | `POST /api/v1/orgs/:orgId/documents/ocr-jobs` |
| `signing-batches` | 3 | `POST /api/v1/orgs/:orgId/documents/signing-batches` |

<details><summary>Toàn bộ 19 route</summary>

- `POST /api/v1/orgs/:orgId/documents`
- `GET /api/v1/orgs/:orgId/documents`
- `GET /api/v1/orgs/:orgId/documents/approvals`
- `GET /api/v1/orgs/:orgId/documents/approvals/:workflowId`
- `POST /api/v1/orgs/:orgId/documents/approvals/:workflowId/decide`
- `GET /api/v1/orgs/:orgId/documents/:documentId`
- `POST /api/v1/orgs/:orgId/documents/:documentId/versions`
- `GET /api/v1/orgs/:orgId/documents/:documentId/versions`
- `GET /api/v1/orgs/:orgId/documents/:documentId/versions/:versionNumber`
- `POST /api/v1/orgs/:orgId/documents/:documentId/approvals`
- `GET /api/v1/orgs/:orgId/documents/:documentId/signatures`
- `GET /api/v1/orgs/:orgId/documents/approval-inbox`
- `POST /api/v1/orgs/:orgId/documents/approvals/:workflowId/decide-one-tap`
- `POST /api/v1/orgs/:orgId/documents/signing-batches`
- `GET /api/v1/orgs/:orgId/documents/signing-batches`
- `POST /api/v1/orgs/:orgId/documents/signing-batches/:batchId/provider-result`
- `POST /api/v1/orgs/:orgId/documents/ocr-jobs`
- `GET /api/v1/orgs/:orgId/documents/ocr-jobs`
- `POST /api/v1/orgs/:orgId/documents/ocr-jobs/:jobId/provider-result`

</details>

## Phụ thuộc

- Phụ thuộc: không có
- Module khác phụ thuộc vào module này: [executive-workspace](executive-workspace.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/operations/modules/documents-approvals/`
- Admin: menu `/modules/documents-approvals/documents` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/documents-approvals/`, `tests/frontend-api/modules/documents-approvals/`

[← Mục lục tài liệu](../index.md)
