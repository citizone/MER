<?php

namespace Botble\Mer\Console\Commands;

use Botble\Mer\Models\ScrapeLog;
use Botble\Mer\Models\ScrapeSource;
use Botble\Mer\Services\BlogPostCreatorService;
use Botble\Mer\Services\ContentScraperService;
use Botble\Mer\Services\ImageDownloaderService;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class ScrapeContentCommand extends Command
{
    protected $signature = 'mer:scrape
                            {--source=     : ID của source cụ thể (bỏ qua để chạy tất cả)}
                            {--force       : Bỏ qua interval, force scrape ngay}
                            {--reset-logs  : Xóa toàn bộ log cào cũ để cào lại từ đầu}
                            {--dry-run     : Chạy thử, không lưu vào DB}';

    protected ContentScraperService $scraper;
    protected ImageDownloaderService $imageDownloader;
    protected BlogPostCreatorService $postCreator;

    public function handle(
        ContentScraperService $scraper,
        ImageDownloaderService $imageDownloader,
        BlogPostCreatorService $postCreator
    ): int {
        $this->scraper = $scraper;
        $this->imageDownloader = $imageDownloader;
        $this->postCreator = $postCreator;

        if (! class_exists(\Symfony\Component\DomCrawler\Crawler::class)) {
            $this->error('Thư viện symfony/dom-crawler chưa được cài đặt. Vui lòng chạy: composer require symfony/dom-crawler symfony/css-selector --no-dev');

            return self::FAILURE;
        }

        if ($this->option('reset-logs')) {
            ScrapeLog::truncate();
            $this->warn('♻️ Đã làm sạch toàn bộ scrape log cũ!');
        }

        $this->info('🕷️  MER Content Scraper bắt đầu...');
        $isDryRun = $this->option('dry-run');
        $sourceId = $this->option('source');

        if ($isDryRun) {
            $this->warn('⚠ DRY RUN mode — không lưu dữ liệu');
        }

        $query = ScrapeSource::where('is_active', true);

        if ($sourceId) {
            $query->where('id', $sourceId);
        }

        $sources = $query->get();

        if ($sources->isEmpty()) {
            $this->warn('Không có source nào active.');

            return self::SUCCESS;
        }

        $totalCreated = 0;
        $totalFailed = 0;
        $totalSkipped = 0;

        foreach ($sources as $source) {
            // Kiểm tra đến giờ scrape chưa
            if (! $this->option('force') && ! $source->isDueForScrape()) {
                $this->line("  ⏭ [{$source->name}] Chưa đến giờ scrape (interval: {$source->scrape_interval_hours}h)");

                continue;
            }

            $this->info("\n📡 Đang scrape: [{$source->name}] {$source->url}");

            // Lấy danh sách bài viết (tự động nhận diện nếu selector_list để trống)
            $articleLinks = $this->scraper->getArticleLinks($source->url, $source->selector_list);

            if (empty($articleLinks)) {
                $this->warn("  ⚠ Không tìm thấy bài viết nào tại {$source->url}. Vui lòng cấu hình selector_list hoặc kiểm tra lại URL.");

                if (! $isDryRun) {
                    $source->update(['last_scraped_at' => now()]);
                }

                continue;
            }

            $maxPosts = (int) ($source->max_posts_per_run ?: 5);
            $this->line("  📋 Tìm thấy " . count($articleLinks) . " bài viết trên nguồn. Mục tiêu lấy tối đa: {$maxPosts} bài mới");

            $createdCount = 0;

            foreach ($articleLinks as $articleUrl) {
                // Nếu đã cào đủ số bài mới mục tiêu cho đợt này thì dừng lại
                if ($createdCount >= $maxPosts) {
                    $this->info("  🎯 Đã cào đủ chỉ tiêu {$maxPosts} bài mới cho [{$source->name}]. Chuyển sang nguồn khác.");
                    break;
                }

                // Kiểm tra 1: URL đã từng scrape thành công chưa (toàn hệ thống)
                $cleanUrl = strtok($articleUrl, '?#');
                $alreadyScraped = ScrapeLog::where(function ($q) use ($articleUrl, $cleanUrl) {
                    $q->where('url_scraped', $articleUrl)
                      ->orWhere('url_scraped', $cleanUrl);
                })->where('status', 'success')->exists();

                if ($alreadyScraped) {
                    $this->line("  ⏭ Bỏ qua (URL đã cào thành công trước đó, chuyển bài khác): {$articleUrl}");
                    $totalSkipped++;

                    continue;
                }

                $this->line("  🔍 Đang xử lý: {$articleUrl}");

                // Scrape bài viết
                $articleData = $this->scraper->scrapeArticle(
                    $articleUrl,
                    $source->selector_title,
                    $source->selector_content,
                    $source->selector_image,
                    $source->selector_description
                );

                if (! $articleData || empty($articleData['title'])) {
                    $this->error("     ✗ Không thể lấy nội dung bài viết");

                    if (! $isDryRun) {
                        ScrapeLog::create([
                            'source_id'   => $source->id,
                            'url_scraped' => $articleUrl,
                            'status'      => 'failed',
                            'message'     => 'Không parse được nội dung hoặc thiếu tiêu đề',
                            'scraped_at'  => now(),
                        ]);
                    }

                    $totalFailed++;

                    continue;
                }

                // Kiểm tra 2: Tiêu đề bài viết và Slug đã tồn tại trong Blog chưa (chống trùng lặp tuyệt đối)
                $targetSlug = \Illuminate\Support\Str::slug($articleData['title']);
                $cleanTitle = \Botble\Base\Facades\BaseHelper::clean($articleData['title']);
                $decodedTitle = html_entity_decode($articleData['title'], ENT_QUOTES | ENT_HTML5, 'UTF-8');

                $existingPost = \Botble\Blog\Models\Post::where('name', $articleData['title'])
                    ->orWhere('name', $cleanTitle)
                    ->orWhere('name', $decodedTitle)
                    ->first();

                $isDuplicateSlug = false;
                if (! $existingPost && class_exists(\Botble\Slug\Models\Slug::class)) {
                    $isDuplicateSlug = \Botble\Slug\Models\Slug::where('reference_type', \Botble\Blog\Models\Post::class)
                        ->where(function ($q) use ($targetSlug) {
                            $q->where('key', $targetSlug)
                              ->orWhere('key', 'like', $targetSlug . '-%');
                        })
                        ->exists();
                }

                if ($existingPost || $isDuplicateSlug) {
                    $reason = $existingPost ? "Trùng tiêu đề Blog #{$existingPost->id}" : "Trùng Slug \"{$targetSlug}\"";
                    $this->line("     ⏭ Bỏ qua ({$reason}): \"{$articleData['title']}\"");
                    $totalSkipped++;

                    if (! $isDryRun) {
                        ScrapeLog::create([
                            'source_id'   => $source->id,
                            'url_scraped' => $articleUrl,
                            'status'      => 'skipped',
                            'message'     => $reason,
                            'post_id'     => $existingPost?->id,
                            'scraped_at'  => now(),
                        ]);
                    }

                    continue;
                }

                if ($isDryRun) {
                    $this->line("     ✓ [DRY] Sẽ tạo post: \"{$articleData['title']}\" với " . count($articleData['images']) . " ảnh");
                    $createdCount++;
                    $totalCreated++;

                    continue;
                }

                // Download ảnh
                $downloadedImages = [];

                if (! empty($articleData['images'])) {
                    $this->line("     📷 Downloading " . count($articleData['images']) . " ảnh...");
                    $downloadedImages = $this->imageDownloader->downloadMultiple($articleData['images']);
                    $this->line("     📷 Downloaded " . count($downloadedImages) . "/" . count($articleData['images']) . " ảnh thành công");
                }

                // Bắt buộc phải có ít nhất 1 ảnh tải về thành công
                if (empty($downloadedImages)) {
                    $this->warn("     ⚠ Bỏ qua bài viết vì không tải được ảnh nào (bắt buộc phải có ảnh).");
                    $totalFailed++;

                    if (! $isDryRun) {
                        ScrapeLog::create([
                            'source_id'   => $source->id,
                            'url_scraped' => $articleUrl,
                            'status'      => 'failed',
                            'message'     => 'Không tải được ảnh nào cho bài viết',
                            'scraped_at'  => now(),
                        ]);
                    }

                    continue;
                }

                // Tạo blog post
                $post = $this->postCreator->create($articleData, $downloadedImages, $source);

                if (! $post) {
                    $this->error("     ✗ Không tạo được blog post");

                    ScrapeLog::create([
                        'source_id'   => $source->id,
                        'url_scraped' => $articleUrl,
                        'status'      => 'failed',
                        'message'     => 'Không tạo được blog post',
                        'scraped_at'  => now(),
                    ]);

                    $totalFailed++;

                    continue;
                }

                $this->info("     ✓ Tạo post #{$post->id}: \"{$post->name}\"");

                ScrapeLog::create([
                    'source_id'   => $source->id,
                    'url_scraped' => $articleUrl,
                    'status'      => 'success',
                    'post_id'     => $post->id,
                    'scraped_at'  => now(),
                ]);

                // Nghỉ ngắn giữa các bài để tránh bị rate limit (chỉ áp dụng khi chạy CLI)
                if (php_sapi_name() === 'cli') {
                    sleep(1);
                } else {
                    usleep(200000); // 0.2s khi gọi từ Web
                }
            }

            // Cập nhật last_scraped_at
            if (! $isDryRun) {
                $source->update(['last_scraped_at' => now()]);
            }

            $this->line("  ✅ [{$source->name}] Hoàn tất: {$createdCount} bài mới");
        }

        $this->info("\n==============================================");
        $this->info("✅ Tổng: {$totalCreated} tạo mới | {$totalSkipped} bỏ qua | {$totalFailed} lỗi");
        $this->info("==============================================");

        return self::SUCCESS;
    }
}
