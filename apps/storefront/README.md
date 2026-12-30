# @mer/storefront — MER Frontend (Nuxt)

Frontend khach hang cua MER Platform theo Phuong an A
(`docs/mer-phuong-an-a-nuxt-admin-next.md`): admin Next.js tu
`template_admin`, frontend Nuxt, cung doc/ghi qua API MER + PostgreSQL.

Chay dev: `pnpm --filter @mer/storefront dev` (cong 13000).
API mac dinh `https://api.mercms.shop/api/v1`, ghi de bang
`NUXT_PUBLIC_API_BASE`.

Trang khung: `/`, `/mer-tech`, `/mer-market`, `/gio-hang`, `/tra-cuu`.
Cai dat lien he (Zalo/Facebook/Messenger/Telegram/TikTok/YouTube) doc tu
API `/public/settings`, fallback gia tri MER that; kenh trong thi nut an.
Chua co hang that thi hien trang thai trong that, khong bia san pham/gia.
