# Quyết định nền tảng
Dùng Next.js App Router, NestJS Express và một PostgreSQL. API và worker là hai entry point của modular monolith. Domain độc lập với HTTP và TypeORM. Frontend dùng client sinh từ OpenAPI.
Phiên opaque lưu SHA-256 trong DB, có hạn dùng và gắn một tenant. Từng handler khai báo quyền. Chỉ health công khai. Cấp và thu hồi phiên qua hệ thống identity sẽ xây ở CORE.
Worker chưa đăng ký job. Bổ sung outbox giao dịch, Redis/BullMQ và S3 khi có nghiệp vụ đầu tiên. Storefront công khai có phạm vi SEO riêng; giao diện ERP đặt noindex.
