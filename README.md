# MER Monorepo

Dự án MER được tổ chức theo mô hình monorepo.

## Cấu trúc

```
MER/
├── apps/
│   ├── backend/          # Laravel Botble (RESTful API)
│   ├── frontend/         # Next.js + TypeScript (sẽ tạo)
│   └── admin/            # Vue.js + TypeScript (sẽ tạo)
├── packages/
│   ├── shared-types/     # Shared TypeScript types
│   ├── typescript-config/# Shared TS config
│   └── eslint-config/    # Shared ESLint config
└── package.json
```

## Backend (Laravel Botble)

**Vị trí**: `apps/backend/`

Code Laravel Botble đã được di chuyển vào đây, không thay đổi logic.

## Cài đặt

```bash
# Root - cài dependencies cho monorepo
pnpm install

# Backend - cài Laravel dependencies
cd apps/backend
composer install
php artisan key:generate
php artisan migrate
```

## Phát triển

Frontend (Next.js) và Admin (Vue.js) sẽ được tạo sau, giao tiếp với backend qua RESTful API.
