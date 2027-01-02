# HANDOFF — MER Dev Console (phiên Muse 002 → phiên tiếp theo)

Ngày ghi: 2027-01-01. Trạng thái tại thời điểm ghi:
`MER`=`ea1131a96`, `main`=`0e8072f3c`, `develop`=`2e529b49c`, cùng cây `f359168d6`.
74 backend module, OpenAPI 1.777 route / 1.369 path.

## Đã làm (đều đã push MER + main + develop, cây giống hệt)

### Chart/Calendar API (việc 001–006 của Muse 002, đã gom)
- `GET /orgs/:orgId/reporting/charts/time-series|breakdown|kpis` (day/week/month/quarter/year, compare, UTC)
- `GET /orgs/:orgId/projects/calendar/events`, `GET /orgs/:orgId/services/calendar/events` (FullCalendar)
- `GET /orgs/:orgId/inventory/movements/time-series`
- `GET /orgs/:orgId/customers/leads/charts/time-series|breakdown`
- `GET /orgs/:orgId/finance/charts/time-series|breakdown`
- `GET /orgs/:orgId/purchasing/charts/time-series|breakdown`
- i18n `mer.chart.*` en/vi, route inventory, OpenAPI/api-client đã regenerate. Không migration (read-only).

### Dev Console — 1 module riêng
- Backend module `dev-console` (system): `packages/backend-modules/src/groups/system/modules/dev-console/`
  (module/service/controller/domain/permission/public), catalog `module-catalog.ts`, barrel system, `apps/api/src/app.module.ts`.
- REST (platform session, quyền `platform.tenants.read` / `.manage`):
  `GET /api/v1/platform/dev-console/status|modules|routes|requests|insights|requests/export`,
  `POST /api/v1/platform/dev-console/requests/clear`.
  Routes: search chuẩn hoá dấu/hoa-thường, lọc method/module, phân trang. Requests: lọc method/statusClass/search.
- Trace: `packages/backend-platform/src/observability/request-trace.ts` (ring buffer 500, chỉ metadata,
  không body/query/header/secret) + interceptor `apps/api/src/request-trace.interceptor.ts`.
  Insights: throughput 30 phút, top routes, module stats, top slow, health score, alerts bất thường
  (error-rate/latency/failing-route/traffic-spike).
- WebSocket real-time: `apps/api/src/dev-console-stream.ts` (RFC6455, không thư viện),
  `wss://…/api/v1/platform/dev-console/stream?token=<session>`, auth session platform + `platform.tenants.read`,
  đẩy từng request + insights mỗi giây. Gắn trong `apps/api/src/main.ts`.
- Database RIÊNG: `packages/backend-platform/src/observability/dev-console-db.ts`,
  env `DEV_CONSOLE_DATABASE_URL`, bảng `dev_console_request_traces` + `dev_console_settings`
  (tự tạo khi kết nối). Không có URL thì chạy live tail RAM, status báo trung thực.
- Frontend: `frontend/src/app/(with-layout)/dev-console/page.tsx` + `frontend/src/lib/mer/devConsole.ts`
  (status cards, health/throughput chart, top routes/modules/slow, API explorer + Try it gửi request thật,
  request log lọc + live WebSocket + polling dự phòng, export CSV, banner alerts). i18n `mer.devConsole.*` en/vi.
- Docker: `compose.yaml` thêm service `dev-console-db` (Postgres riêng, volume `mer-dev-console-db`)
  + service `dev-console` profile opt-in, port localhost **13002**.
  `compose.dev-console.yaml` chạy độc lập (project `mer-dev-console`).
  Chạy: `docker compose --profile dev-console up -d dev-console`
  hoặc `docker compose -f compose.dev-console.yaml up -d` (cần `DATABASE_URL` chính).
- Subdomain/SSL riêng: nginx `infra/nginx/templates/mer.conf.template` vhost `dev.${DOMAIN}`,
  cert riêng `/etc/letsencrypt/live/dev.${DOMAIN}/`, noindex, WS upgrade, proxy `/api/` → `dev-console:3001`,
  `/` → web. Mẫu áp dụng cho REST: `api.`/`admin.`/`docs.`/`dev.` mỗi subdomain một cert.

## Cách vào Dev Console (platform operator, Muse 010 việc 002)

Dev Console chỉ nhận **platform session** (tenant scope `platform`, quyền
`platform.tenants.read` + `.manage`); tài khoản owner của tổ chức không thấy
menu và gọi API bị 403 — đúng thiết kế cách ly, không phải lỗi menu.

1. Trên VPS, đặt trong `.env` (cả hai, mật khẩu khác mật khẩu owner, đạt
   policy ≥10 ký tự, ≥3 nhóm ký tự, không chứa tên email):
   `PLATFORM_ADMIN_EMAIL=...`, `PLATFORM_ADMIN_PASSWORD=...`
   (tuỳ chọn `PLATFORM_ADMIN_NAME=...`). Thiếu một trong hai = không tạo
   tài khoản (fail-closed), log lỗi `[platform] ...`.
2. Deploy/restart API (`./menu.sh vps auto`): bootstrap
   `apps/api/src/bootstrap/platform-operator-bootstrap.service.ts` tạo hoặc
   re-assert tài khoản operator mỗi lần API start (idempotent; đổi mật khẩu
   trong `.env` = xoay credential ở lần start sau; việc cấp quyền ghi audit
   `permission.change`, không log secret). Giữ nguyên các biến này trong `.env`.
3. Đăng nhập tại `https://admin.mercms.shop/login?org=platform` bằng
   email/mật khẩu trên (hoặc bấm link "Đăng nhập Platform operator" ở màn
   login thường) → vào thẳng `/dev-console`, menu Dev Console + platform-admin
   hiện, các menu tổ chức ẩn vì session không thuộc tổ chức nào.
4. Muốn quay lại tài khoản tổ chức: đăng xuất rồi đăng nhập `/login` thường.

## Dev Console trên dev.mercms.shop + dev.mercms.com (Muse 010 việc 005)

Peter chốt: giao diện Dev Console chạy **tương tự nhau trên cả hai domain**
`https://dev.mercms.shop` và `https://dev.mercms.com` (root `/` redirect
302 vào `/dev-console`; đăng nhập platform tại `/login?org=platform` trên
chính domain đó, xong vào thẳng `/dev-console` cùng domain).

- nginx `infra/nginx/templates/mer.conf.template`: hai vhost dev giống hệt
  nhau — UI proxy `frontend:3000` (admin frontend), `/api/` + WebSocket
  proxy **api chính** `api:3001` (module dev-console + trace buffer + stream
  nằm ở đó; profile `dev-console` riêng chỉ còn cho chạy cô lập, production
  không cần bật). noindex cả hai.
- Cert: `dev.mercms.shop` dùng luôn lineage wildcard `mercms.shop`
  (`*.mercms.shop` đã phủ). `dev.mercms.com` cần lineage riêng
  `dev.mercms.com`; biến `DOMAIN_ALIAS` (mặc định `mercms.com`) trong
  `.env`. Chưa có cert alias thì nginx render bỏ vhost alias (không chặn
  stack chính), health chỉ cảnh báo.
- CORS API mặc định gồm `https://dev.mercms.shop` +
  `https://dev.mercms.com` (suy từ `DOMAIN`/`DOMAIN_ALIAS`, không hardcode
  trong code nghiệp vụ; `CORS_ALLOWED_ORIGINS` đặt tay thì ghi đè toàn bộ).
- DNS cần có: A record `dev.mercms.shop` và `dev.mercms.com` trỏ về VPS
  (cùng IP với apex), panel gateway forward hai host này về cổng nginx MER
  như các subdomain khác.

Lệnh VPS một dòng (cấp cert alias + deploy + health; chạy sau khi DNS
`dev.mercms.com` đã trỏ về VPS):

```bash
cd /www/wwwroot/MER; chmod +x menu.sh manage.sh scripts/manage.sh; docker compose -f compose.yaml -f compose.prod.yaml run --rm --entrypoint certbot certbot certonly --webroot -w /var/www/certbot -d dev.mercms.com; ./menu.sh vps auto; ./menu.sh vps health
```

Chưa có DNS/cert alias thì bỏ đoạn certbot, deploy vẫn chạy, health cảnh
báo riêng dòng dev.mercms.com.

## Kiểm chứng đã chạy
- `tsc -p tsconfig.build.json --noEmit` sạch; test dev-console + contract 12/12 (lát cuối);
  trước đó platform-admin + dev-console + contract 18/18; module chart/calendar 83/83.
- YAML compose parse ok. Máy Muse không có docker.

## Chưa kiểm chứng / việc tiếp theo (ưu tiên)
1. Deploy production, DNS + cert `dev.mercms.com`, click-test live Dev Console trên cả hai domain dev bằng platform session.
2. Build frontend (máy này chưa cài frontend deps) + kiểm tra trang `/dev-console` thật.
3. Lịch sử trace từ database riêng: `GET history?from&to&granularity` + biểu đồ ngày/giờ từ DB.
4. Saved try-it requests + settings (ngưỡng alert, retention) lưu `dev_console_settings`.
5. Audit log ngay trong Dev Console (tái dùng audit-activity), liên kết trace ↔ audit theo requestId.
6. Menu admin trỏ `/dev-console`; restart/bật-tắt service từ console (cần Peter chốt phạm vi).
7. Múi giờ Việt Nam cho chart/calendar (hiện UTC); nối component dashboard template_admin vào chart/calendar API.
8. Peter tự xoá 12 nhánh rác trên GitHub (`MER-001-001-116d5d8`, `MER-002-001..006-116d5d8`,
   `MER-003-001..005-116d5d8`) — khi Peter báo xong, verify `git ls-remote`.

## Quy tắc làm việc của Peter (tóm tắt, bản đầy đủ trong MEMORY của Muse)
- Ngắn gọn/trực diện, chỉ diff/snippet, không tạo file rác, cảnh báo context sắp đầy, checklist done/running/blocked.
- Frontend kế thừa `template_admin`, admin không popup (detail riêng URL/breadcrumb);
  backend RESTful đủ CRUD + validation chặt; FK `ID`/`idd4`, select có default seeded;
  chỉ vi/en qua file ngôn ngữ; search chuẩn hoá dấu; dữ liệu thật, không mock;
  catalog nguồn chuẩn, public fail-closed; SEO Google từ đầu; audit logs append-only before/after.
- `pnpm` (không npm/yarn), Docker Compose qua `menu.sh`/`manage.sh`; không `git clean -fdx`,
  không xoá volume/`docker compose down -v`. Commit English Conventional Commits.
- Không công khai tên/ảnh thật chủ dự án (chỉ "Leader team dev MER"/"MER Team").
- Phiên Muse 002 chưa được cấp dải migration — hỏi Peter trước khi làm migration.
- Cách push hiện tại: GitHub connector snapshot push (máy không có git credential trực tiếp),
  file lớn (OpenAPI/api-client) push riêng từng file, đồng bộ MER/main/develop cùng cây.

## Domain chính mercms.com (SEO Google, Peter chốt 2027-01-02)

`mercms.com` là mặt chính chuyên nghiệp/quốc tế: canonical, sitemap,
robots, OG/Twitter, Schema.org, hreflang vi/en + x-default và
IndexNow đều trỏ `.com` (`NEXT_PUBLIC_SITE_URL`, mặc định
`https://mercms.com`). `mercms.shop` KHÔNG bị bỏ rơi: apex/www
301 sang `mercms.com` giữ path+query, còn `admin`/`api`/`docs`/`dev`
chạy giống hệt nhau trên CẢ hai domain (không redirect phá
session/API), GA tracking cả hai domain.

### SSL hai domain một lệnh (011-003)

```bash
cd /www/wwwroot/MER; ./menu.sh vps ssl-auto
```

Lệnh này tự: kiểm tra DNS đủ 12 host (apex/www/admin/api/docs/dev ×
`mercms.shop` + `mercms.com`) → probe ACME qua HTTP public để biết
panel đã forward host nào → cấp/gia hạn cert HTTP-01 webroot cho từng
lineage (6 host/lineage, còn hạn >30 ngày thì bỏ qua, idempotent,
không xoá volume; cần `SSL_EMAIL` trong `.env`) → force-recreate MER
nginx + reload panel nginx → health đủ 12 host + hạn cert từng lineage.
Panel chưa forward `.com` thì lệnh sinh sẵn `panel-vhost-mercms.com.conf`
ở gốc repo: aaPanel → Website → Add site `mercms.com` (+ www/admin/
api/docs/dev) → Config dán toàn bộ file → Save → chạy lại đúng
`./menu.sh vps ssl-auto`. Không cần DNS-01/token nhà cung cấp nữa.

Tự động cài vhost panel (011-008): `./menu.sh vps ssl-auto
--panel-install` tự thêm 7 host thiếu (6 host `.com` +
`dev.mercms.shop`) vào đúng vhost panel đang giữ `mercms.shop` +
proxy MER — chỉ khi tìm thấy đúng một vhost khớp và không host nào
thuộc site khác; backup file gốc kèm timestamp
(`*.mer-backup-YYYYMMDDHHMMSS`), panel `nginx -t` fail hoặc reload
fail thì khôi phục backup, đạt thì reload panel rồi tiếp tục
probe/cấp cert. Idempotent: đủ host thì không sửa. Không chắc chắn
thì dừng, in bước aaPanel tay, không sửa mù.

Việc Peter cần làm trên DNS/panel/VPS trước/sau deploy:

1. DNS A record trỏ về VPS cho: `mercms.com`, `www.mercms.com`,
   `admin.mercms.com`, `api.mercms.com`, `docs.mercms.com`,
   `dev.mercms.com` (các host `.shop` giữ nguyên).
2. Panel forward cả 6 host `.com` về cổng nginx MER giống các host
   `.shop` hiện tại.
3. Cấp cert wildcard lineage `mercms.com` (apex + `*.mercms.com`,
   DNS-01) vào volume letsencrypt; thiếu cert này thì chỉ handshake
   `.com` lỗi, `.shop` vẫn chạy. Lệnh một dòng trên VPS (điền token
   DNS của nhà cung cấp vào `.env` trước nếu script yêu cầu):

```bash
cd /www/wwwroot/MER; DOMAIN=mercms.com bash infra/scripts/init-ssl-wildcard.sh; ./menu.sh vps auto; ./menu.sh vps health
```

4. Google Search Console: thêm Domain Property `mercms.com` (giữ
   property `mercms.shop`), submit `https://mercms.com/sitemap.xml`,
   dùng Change of Address từ `.shop` sang `.com` nếu đủ điều kiện.
5. Google Analytics: property hiện tại dùng chung, kiểm tra data
   stream nhận cả hai domain sau deploy.
