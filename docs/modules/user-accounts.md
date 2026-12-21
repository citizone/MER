# User Accounts — Người dùng & phân quyền

[← Mục lục tài liệu](../index.md) · Nhóm G — Nền tảng hệ thống & tăng trưởng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `user-accounts` | G — Nền tảng hệ thống & tăng trưởng | core | starter, growth, business, enterprise |

## Nhiệm vụ

Quản lý tài khoản nhân viên và khách hàng trong một tenant: vòng đời tài khoản, xác thực, phiên/thiết bị và gán vai trò theo hệ phân quyền RBAC của nền tảng.

## Chức năng chính

- Mời nhân viên, khách tự đăng ký và xác minh email, kích hoạt/tạm khoá/đóng/gộp tài khoản trùng
- Chính sách mật khẩu, quên/đặt lại mật khẩu và đăng nhập bằng OTP
- MFA TOTP tự nguyện kèm mã khôi phục dùng một lần, passkey và xác nhận đổi thiết bị
- Quản lý phiên đăng nhập, thu hồi phiên và đánh dấu thiết bị tin cậy
- Gán vai trò, vai trò công việc, mẫu vai trò (role template), phạm vi dữ liệu và mô phỏng quyền hiệu lực
- Lưu tiến độ onboarding theo người dùng và luồng thiết lập

## API

**50 route**, base `/api/v1/orgs/:orgId/user-accounts` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `:accountId` | 30 | `GET /api/v1/orgs/:orgId/user-accounts/:accountId` |
| `(gốc)` | 1 | `GET /api/v1/orgs/:orgId/user-accounts` |
| `accept-invite` | 1 | `POST /api/v1/orgs/:orgId/user-accounts/accept-invite` |
| `auth` | 8 | `POST /api/v1/orgs/:orgId/user-accounts/auth/verify-credentials` |
| `invite` | 1 | `POST /api/v1/orgs/:orgId/user-accounts/invite` |
| `job-roles` | 1 | `GET /api/v1/orgs/:orgId/user-accounts/job-roles` |
| `permissions` | 1 | `POST /api/v1/orgs/:orgId/user-accounts/permissions/simulate` |
| `progress` | 3 | `GET /api/v1/orgs/:orgId/onboarding/progress` |
| `register` | 1 | `POST /api/v1/orgs/:orgId/user-accounts/register` |
| `role-templates` | 1 | `GET /api/v1/orgs/:orgId/user-accounts/role-templates` |
| `roles` | 1 | `GET /api/v1/orgs/:orgId/user-accounts/roles` |
| `verify-email` | 1 | `POST /api/v1/orgs/:orgId/user-accounts/verify-email` |

<details><summary>Toàn bộ 50 route</summary>

- `GET /api/v1/orgs/:orgId/user-accounts`
- `POST /api/v1/orgs/:orgId/user-accounts/invite`
- `POST /api/v1/orgs/:orgId/user-accounts/register`
- `POST /api/v1/orgs/:orgId/user-accounts/accept-invite`
- `POST /api/v1/orgs/:orgId/user-accounts/verify-email`
- `GET /api/v1/orgs/:orgId/user-accounts/:accountId`
- `PATCH /api/v1/orgs/:orgId/user-accounts/:accountId/profile`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/activate`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/suspend`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/close`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/merge`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/change-password`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/assign-role`
- `GET /api/v1/orgs/:orgId/user-accounts/:accountId/sessions`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/sessions`
- `DELETE /api/v1/orgs/:orgId/user-accounts/:accountId/sessions/:sessionId`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/sessions/revoke-all`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/sessions/:sessionId/trust`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/mfa/enroll`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/mfa/verify`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/mfa/challenge`
- `POST /api/v1/orgs/:orgId/user-accounts/auth/verify-credentials`
- `POST /api/v1/orgs/:orgId/user-accounts/auth/demo-ticket`
- `POST /api/v1/orgs/:orgId/user-accounts/auth/demo-session`
- `POST /api/v1/orgs/:orgId/user-accounts/auth/register`
- `POST /api/v1/orgs/:orgId/user-accounts/auth/forgot-password`
- `POST /api/v1/orgs/:orgId/user-accounts/auth/reset-password`
- `GET /api/v1/orgs/:orgId/user-accounts/roles`
- `GET /api/v1/orgs/:orgId/user-accounts/job-roles`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/job-roles`
- `DELETE /api/v1/orgs/:orgId/user-accounts/:accountId/job-roles/:jobRole`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/role-context`
- `GET /api/v1/orgs/:orgId/user-accounts/:accountId/effective-permissions`
- `GET /api/v1/orgs/:orgId/onboarding/progress`
- `PUT /api/v1/orgs/:orgId/onboarding/progress/:flowId`
- `DELETE /api/v1/orgs/:orgId/onboarding/progress/:flowId`
- `GET /api/v1/orgs/:orgId/user-accounts/role-templates`
- `POST /api/v1/orgs/:orgId/user-accounts/permissions/simulate`
- `POST /api/v1/orgs/:orgId/user-accounts/auth/otp/request`
- `POST /api/v1/orgs/:orgId/user-accounts/auth/otp/verify`
- `PUT /api/v1/orgs/:orgId/user-accounts/:accountId/data-scope`
- `GET /api/v1/orgs/:orgId/user-accounts/:accountId/data-scope`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/apply-role-template`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/device-change/request`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/device-change/confirm`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/passkeys/challenge`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/passkeys`
- `GET /api/v1/orgs/:orgId/user-accounts/:accountId/passkeys`
- `GET /api/v1/orgs/:orgId/user-accounts/:accountId/devices`
- `POST /api/v1/orgs/:orgId/user-accounts/:accountId/devices/revoke`

</details>

## Phụ thuộc

- Phụ thuộc: [audit-activity](audit-activity.md)
- Module khác phụ thuộc vào module này: [hrm-payroll](hrm-payroll.md), [platform-admin](platform-admin.md), [notifications](notifications.md)

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/system/modules/user-accounts/`
- Admin: menu `/modules/user-accounts/user-accounts` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/user-accounts/`, `tests/frontend-api/modules/user-accounts/`

[← Mục lục tài liệu](../index.md)
