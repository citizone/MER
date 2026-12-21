# Audit SEO theo Ahrefs Site Audit (mercms.shop)

Nền: commit luồng H `d926c46` (OG PNG, article meta, ItemList, schema,
title, sitemap image, next/font) trên `origin/develop` `5142116`.
Đợt này xử lý phần Ahrefs còn báo ngày 2026-12-12. Số "trước" là crawl
tương đương Ahrefs trên HTML prerender của nền H (khớp Ahrefs: 327
trang indexable, 45 trang chỉ 1 incoming dofollow, 59 lỗi rich
results); số "sau" là crawl cùng script trên build mới. Chưa chạy lại
Ahrefs thật — cần deploy rồi chạy lại Site Audit mới kết luận được
điểm Ahrefs.

Kiểm chứng lại bất cứ lúc nào:

```bash
cd apps/web && node node_modules/next/dist/bin/next build --webpack
python3 scripts/seo-audit-crawl.py apps/web/.next/server/app
```

## Kết quả từng nhóm

| Nhóm Ahrefs                                               |                  Trước (nền H) |                        Sau | Cách xử lý                                                                                                                                                                     |
| --------------------------------------------------------- | -----------------------------: | -------------------------: | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Title too long (>60)                                      |                             22 |                          0 | `fitTitle` siết trần 60 ký tự                                                                                                                                                  |
| Meta description too short (<110)                         |                             35 |                          0 | Bổ sung câu kết đúng sự thật, xoay theo path; trần 160                                                                                                                         |
| Product page missing Product schema                       |                          59/59 |                          0 | `Product` + `AggregateOffer` khoảng ngân sách dự án thật từ bảng giá (3 triệu–2 tỷ VND, hiện rõ trên trang module, link `/bang-gia`); không bịa giá module/rating/review       |
| Structured data rich results error                        |                             59 |                          0 | Nguyên nhân: `SoftwareApplication` thiếu offers/review/aggregateRating                                                                                                         |
| Article missing machine-readable dates                    | 117 trang bài/hướng dẫn/module |                          0 | `<time dateTime>` + ngày hiển thị; JSON-LD `datePublished`/`dateModified` ISO; meta `article:*_time`                                                                           |
| Article missing Article schema                            |               0 (H đã bổ sung) |                          0 | Giữ nguyên, thêm `@id`                                                                                                                                                         |
| Category missing ItemList                                 |   giải pháp/tags/ví dụ chưa đủ |                          0 | ItemList module cho `/giai-phap/[slug]`, CollectionPage cho `/tags/[slug]`, Service+ItemList cho `/vi-du/[slug]`, WebPage cho chính sách                                       |
| Only one dofollow incoming (indexable)                    |                             45 |           0 (mọi trang ≥3) | Mục lục đầy đủ ở hub bài module + dự án, chip bài module theo ngành, related cùng nhóm 6 bài, related dự án xoay vòng 6, bài viết link 2 chiều tới bài module                  |
| Noindex / noindex-follow                                  |                  1 (`/da-luu`) |          1 (đúng chủ đích) | Trang nội dung đã lưu cá nhân: giữ noindex,follow, ngoài sitemap, không canonical sang trang khác. Đây là thông báo đúng, không phải lỗi                                       |
| Canonical URL changed / 3XX / HTTP→HTTPS                  |                          1/1/1 |                          — | Canonical tự tham chiếu tuyệt đối HTTPS cho 327/327 trang; không link nội bộ http:// hay trailing-slash. 308 trailing-slash và redirect HTTP→HTTPS là đúng chuẩn ở tầng server |
| Changed H1/title/meta/word count, pages added to sitemaps |                     2 mỗi loại |                          — | Thông tin tracking của Ahrefs khi nội dung đổi giữa hai lần crawl, không phải lỗi; sitemap 327 URL indexable, lastmod thật                                                     |
| Slow page / slow for AI crawlers                          |                            3/1 |      TTFB local 0,01–0,04s | Toàn site static HTML, gtag chuyển `afterInteractive`, cache sitemap/robots/ảnh/OG, robots khai báo rõ AI crawler allow-all. Phần còn lại là TTFB VPS/nginx khi deploy         |
| IndexNow chưa submit                                      |                            327 | Sẵn sàng submit sau deploy | Xem mục dưới                                                                                                                                                                   |

## IndexNow

- Key file công khai theo chuẩn: `apps/web/public/<key>.txt`
  (phục vụ tại `https://mercms.shop/<key>.txt` sau deploy).
- Submit sau mỗi deploy có đổi trang công khai:

    ```bash
    node scripts/indexnow-submit.mjs --soft   # toàn bộ URL trong sitemap
    node scripts/indexnow-submit.mjs /bang-gia /san-pham/pos-sales
    ```

- Bật/tắt: `MER_INDEXNOW_ENABLED=0` tắt hẳn; `MER_INDEXNOW_KEY` ghi
  đè key khi xoay key (nhớ đổi cả file trong `apps/web/public/`).
- Điểm nối module MER Platform (luồng I, commit `11b26e3`): setting
  admin nên ghi cùng hai biến trên (`indexnow.enabled`,
  `indexnow.key`) và nút "Submit IndexNow" gọi
  `scripts/indexnow-submit.mjs --soft`; env trên VPS thắng setting.
- Chỉ submit được sau khi bản mới lên production (key file phải
  truy cập được trên mercms.shop); submit trước deploy sẽ bị
  IndexNow từ chối vì không kiểm chứng được key.

## Sau deploy cần làm

1. `bash manage.sh update` trên VPS.
2. `node scripts/indexnow-submit.mjs --soft` trên VPS.
3. Chạy lại Ahrefs Site Audit; nhóm "changed/added" sẽ hiện lại một
   lần do nội dung vừa đổi — đó là tracking, không phải lỗi mới.
