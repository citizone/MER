# Extension SDK — SDK mở rộng (plugin)

[← Mục lục tài liệu](../index.md) · Nhóm H — MER Platform & Website

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `extension-sdk` | H — MER Platform & Website | extended | starter, growth, business, enterprise |

## Nhiệm vụ

Cách tùy biến sâu cho một khách khi cấu hình không đủ, bằng plugin đăng ký theo site thay vì fork lõi. Plugin gắn hook sự kiện và điểm mở rộng admin dùng chung, theo chính sách phiên bản API công khai.

## Chức năng chính

- Chính sách phiên bản API công khai: bản hiện tại/được hỗ trợ/deprecated kèm ngày ngừng hỗ trợ, kiểm tra tương thích chặn khác major
- Đăng ký plugin bằng manifest (mã, phiên bản, apiVersion, hook, điểm mở rộng, quyền) với validate báo mọi lỗi cùng lúc
- Vòng đời plugin theo site: cài, tắt/bật lại, gỡ (giữ đăng ký và dữ liệu, cài lại dùng tiếp), cách ly giữa các site
- Hook chuẩn before/after tạo–sửa–xóa, đơn hàng, xuất bản nội dung và cấp phát site; hook before chặn được thao tác, handler lỗi được cách ly không làm vỡ chuỗi
- Điểm mở rộng admin menu/screen/action/widget render bằng component template_admin trong admin dùng chung
- Extension mẫu hoàn chỉnh đăng ký và cài được ngay theo chính sách hiện hành

## API

**10 route**, base `/api/v1/orgs/:orgId/extension-sdk` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `admin-extensions` | 1 | `GET /api/v1/orgs/:orgId/extension-sdk/admin-extensions` |
| `hooks` | 1 | `GET /api/v1/orgs/:orgId/extension-sdk/hooks` |
| `installed` | 1 | `GET /api/v1/orgs/:orgId/extension-sdk/installed` |
| `plugins` | 6 | `POST /api/v1/orgs/:orgId/extension-sdk/plugins` |
| `policy` | 1 | `GET /api/v1/orgs/:orgId/extension-sdk/policy` |

<details><summary>Toàn bộ 10 route</summary>

- `GET /api/v1/orgs/:orgId/extension-sdk/policy`
- `GET /api/v1/orgs/:orgId/extension-sdk/hooks`
- `POST /api/v1/orgs/:orgId/extension-sdk/plugins`
- `GET /api/v1/orgs/:orgId/extension-sdk/plugins`
- `POST /api/v1/orgs/:orgId/extension-sdk/plugins/:code/install`
- `POST /api/v1/orgs/:orgId/extension-sdk/plugins/:code/uninstall`
- `POST /api/v1/orgs/:orgId/extension-sdk/plugins/:code/disable`
- `POST /api/v1/orgs/:orgId/extension-sdk/plugins/:code/enable`
- `GET /api/v1/orgs/:orgId/extension-sdk/installed`
- `GET /api/v1/orgs/:orgId/extension-sdk/admin-extensions`

</details>

## Phụ thuộc

- Phụ thuộc: [platform-core](platform-core.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/extension-sdk/`
- Admin: menu `/modules/extension-sdk/plugins` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/extension-sdk/`, `tests/frontend-api/modules/extension-sdk/`

[← Mục lục tài liệu](../index.md)
