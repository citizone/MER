# Social & Live Commerce — Social & Livestream

[← Mục lục tài liệu](../index.md) · Nhóm D — Bán hàng & khách hàng

| Slug | Nhóm | Tier | Gói (package tiers) |
| --- | --- | --- | --- |
| `social-live-commerce` | D — Bán hàng & khách hàng | extended | growth, business, enterprise |

## Nhiệm vụ

Tập trung hội thoại từ mạng xã hội, sàn, livechat và livestream vào một hộp thư để tư vấn, chốt đơn nháp và chăm sóc khách hàng.

## Chức năng chính

- Kết nối kênh Facebook, Zalo, Instagram, TikTok, Shopee, Lazada và livechat
- Hộp thư hội thoại thống nhất, gắn nhãn, phân công nhân viên và theo dõi SLA phản hồi đầu tiên
- Chatbot trả lời theo từ khóa và chuyển cho nhân viên khi không khớp
- Phiên livestream với quy tắc bình luận tự tạo đơn nháp, che số điện thoại trong bình luận công khai
- Tạo đơn nháp từ hội thoại và xác nhận thành đơn đa kênh thật
- Chiến dịch chăm sóc tự động theo trạng thái đơn hàng

## API

**30 route**, base `/api/v1/orgs/:orgId/social` (nguồn: `ROUTE_INVENTORY` trong `tests/contract/module-groups.test.ts`; đường dẫn dưới đây đã gồm tiền tố `/api/v1`).

| Nhóm endpoint | Số route | Ví dụ |
| --- | ---: | --- |
| `assignments` | 1 | `GET /api/v1/orgs/:orgId/social/assignments/stats` |
| `care-campaigns` | 3 | `POST /api/v1/orgs/:orgId/social/care-campaigns` |
| `channels` | 5 | `POST /api/v1/orgs/:orgId/social/channels` |
| `chatbot-flows` | 5 | `POST /api/v1/orgs/:orgId/social/chatbot-flows` |
| `conversations` | 7 | `GET /api/v1/orgs/:orgId/social/conversations` |
| `draft-orders` | 1 | `GET /api/v1/orgs/:orgId/social/draft-orders` |
| `live-sessions` | 7 | `POST /api/v1/orgs/:orgId/social/live-sessions` |
| `webhooks` | 1 | `POST /api/v1/orgs/:orgId/social/webhooks/:channelId` |

<details><summary>Toàn bộ 30 route</summary>

- `POST /api/v1/orgs/:orgId/social/channels`
- `GET /api/v1/orgs/:orgId/social/channels`
- `GET /api/v1/orgs/:orgId/social/channels/:channelId`
- `PATCH /api/v1/orgs/:orgId/social/channels/:channelId`
- `DELETE /api/v1/orgs/:orgId/social/channels/:channelId`
- `POST /api/v1/orgs/:orgId/social/webhooks/:channelId`
- `GET /api/v1/orgs/:orgId/social/conversations`
- `GET /api/v1/orgs/:orgId/social/conversations/:conversationId`
- `POST /api/v1/orgs/:orgId/social/conversations/:conversationId/messages`
- `POST /api/v1/orgs/:orgId/social/conversations/:conversationId/assign`
- `POST /api/v1/orgs/:orgId/social/conversations/:conversationId/draft-orders`
- `POST /api/v1/orgs/:orgId/social/conversations/:conversationId/request-ticket`
- `POST /api/v1/orgs/:orgId/social/chatbot-flows`
- `GET /api/v1/orgs/:orgId/social/chatbot-flows`
- `PATCH /api/v1/orgs/:orgId/social/chatbot-flows/:flowId`
- `DELETE /api/v1/orgs/:orgId/social/chatbot-flows/:flowId`
- `POST /api/v1/orgs/:orgId/social/chatbot-flows/:flowId/evaluate`
- `POST /api/v1/orgs/:orgId/social/live-sessions`
- `GET /api/v1/orgs/:orgId/social/live-sessions`
- `PATCH /api/v1/orgs/:orgId/social/live-sessions/:sessionId`
- `DELETE /api/v1/orgs/:orgId/social/live-sessions/:sessionId`
- `POST /api/v1/orgs/:orgId/social/live-sessions/:sessionId/comment-rules`
- `GET /api/v1/orgs/:orgId/social/live-sessions/:sessionId/comment-rules`
- `POST /api/v1/orgs/:orgId/social/live-sessions/:sessionId/comments/simulate`
- `POST /api/v1/orgs/:orgId/social/care-campaigns`
- `GET /api/v1/orgs/:orgId/social/care-campaigns`
- `POST /api/v1/orgs/:orgId/social/conversations/:conversationId/resolve`
- `GET /api/v1/orgs/:orgId/social/assignments/stats`
- `GET /api/v1/orgs/:orgId/social/draft-orders`
- `GET /api/v1/orgs/:orgId/social/care-campaigns/logs`

</details>

## Phụ thuộc

- Phụ thuộc: [customer-crm](customer-crm.md), [omnichannel](omnichannel.md), [support-warranty](support-warranty.md)
- Module khác phụ thuộc vào module này: không có

## Vị trí code & test

- Backend: `packages/backend-modules/src/groups/sales/modules/social-live-commerce/`
- Admin: menu `/modules/social-live-commerce/conversations` (khai báo trong `frontend/src/config/module-menus.ts`)
- Test: `tests/backend/modules/social-live-commerce/`, `tests/frontend-api/modules/social-live-commerce/`

[← Mục lục tài liệu](../index.md)
