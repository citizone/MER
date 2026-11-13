<?php

namespace Botble\Mer\Console\Commands;

use Botble\Blog\Models\Category;
use Botble\Blog\Models\Post;
use Botble\Mer\Models\ScrapeLog;
use Botble\Slug\Models\Slug;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class PurgeBrokenPostsCommand extends Command
{
    protected $signature = 'mer:clean-posts {--force : Tự động xóa vĩnh viễn không cần hỏi xác nhận}';

    protected $description = 'Quét và xóa vĩnh viễn các bài viết trùng lặp, bài không có ảnh, dọn dẹp danh mục nguồn cũ';

    public function __construct()
    {
        $this->description = (string) trans('plugins/mer::mer.cmd_purge_broken_posts');
        parent::__construct();
    }

    public function handle(): int
    {
        $this->info('🚀 Bắt đầu quá trình dọn dẹp hệ thống bài viết...');

        // 1. Dọn dẹp bài viết trùng lặp (Duplicates)
        $duplicateDeleted = $this->purgeDuplicates();

        // 2. Dọn dẹp bài viết không có ảnh hoặc ảnh bị lỗi
        $brokenDeleted = $this->purgeImagelessPosts();

        // 3. Dọn dẹp các danh mục cũ mang tên nguồn (genk.vn, vnexpress...)
        $this->cleanupSourceCategories();

        // 4. Tự động sinh thumbnail cho toàn bộ bài viết còn lại để không bị 404
        $this->ensureAllPostThumbnails();

        $this->info("\n==============================================");
        $this->info("✅ Đã dọn dẹp: {$duplicateDeleted} bài trùng lặp | {$brokenDeleted} bài lỗi ảnh | Đã đồng bộ Thumbnail hiển thị web");
        $this->info("==============================================");

        return self::SUCCESS;
    }

    /**
     * Đồng bộ thumbnail cho tất cả các bài viết hiện có trên hệ thống.
     */
    protected function ensureAllPostThumbnails(): void
    {
        $this->line("\n4. 🖼 Đang đồng bộ ảnh Thumbnail (150x150, 300x300, 790x510...) cho tất cả bài viết...");

        $posts = Post::whereNotNull('image')->where('image', '!=', '')->get();
        $count = 0;

        foreach ($posts as $post) {
            \Botble\Mer\Services\ImageDownloaderService::ensureThumbnails($post->image);
            $count++;
        }

        $this->line("  ✓ Đã đồng bộ Thumbnail cho {$count} bài viết.");
    }

    /**
     * Tìm và xóa các bài viết bị trùng lặp tiêu đề hoặc slug.
     */
    protected function purgeDuplicates(): int
    {
        $this->line("\n1. 🔍 Đang quét bài viết trùng lặp...");

        $deletedCount = 0;
        $posts = Post::orderBy('id', 'asc')->get();
        $seenTitles = [];

        foreach ($posts as $post) {
            // Chuẩn hóa tiêu đề: loại bỏ khoảng trắng thừa, chữ thường, bỏ dấu ngoặc đơn/kép
            $normTitle = mb_strtolower(trim(preg_replace('/[\s\'"“”‘’]+/u', ' ', strip_tags($post->name))));
            $baseSlug = preg_replace('/-\d+$/', '', Str::slug($post->name));

            if (isset($seenTitles[$normTitle]) || isset($seenTitles[$baseSlug])) {
                $origId = $seenTitles[$normTitle] ?? $seenTitles[$baseSlug];
                $this->warn("  🗑 Xóa bài trùng lặp #{$post->id}: \"{$post->name}\" (Trùng với bài gốc #{$origId})");

                $this->deletePostCompletely($post, 'Bài viết bị xóa do trùng lặp nội dung với #' . $origId);
                $deletedCount++;
            } else {
                $seenTitles[$normTitle] = $post->id;
                $seenTitles[$baseSlug] = $post->id;
            }
        }

        return $deletedCount;
    }

    /**
     * Quét và xóa các bài viết không có hình ảnh hoặc ảnh bị hỏng.
     */
    protected function purgeImagelessPosts(): int
    {
        $this->line("\n2. 🔍 Đang quét bài viết không có ảnh hoặc ảnh lỗi...");

        $posts = Post::all();
        $deletedCount = 0;

        foreach ($posts as $post) {
            if ($this->isImageBroken($post->image)) {
                $this->warn("  🗑 Xóa bài thiếu ảnh #{$post->id}: \"{$post->name}\"");
                $this->deletePostCompletely($post, 'Đã bị xóa do không có hình ảnh hoặc ảnh bị lỗi');
                $deletedCount++;
            }
        }

        return $deletedCount;
    }

    /**
     * Dọn dẹp các danh mục cũ do scraper tạo theo tên nguồn (genk.vn, vnexpress...)
     */
    protected function cleanupSourceCategories(): void
    {
        $this->line("\n3. 📂 Đang dọn dẹp các danh mục mang tên nguồn...");

        // Tìm danh mục mặc định của dự án để chuyển bài sang
        $projectCategory = Category::where('is_default', 1)->first()
            ?? Category::where('status', 'published')
                ->whereNotIn('name', ['genk.vn', 'vnexpress', 'vnexpress.net', 'tuoitre.vn', 'thanhnien.vn', 'dantri.com.vn', 'vietnamnet.vn'])
                ->first();

        $sourceNames = ['genk.vn', 'vnexpress', 'vnexpress.net', 'tuoitre.vn', 'thanhnien.vn', 'dantri.com.vn', 'vietnamnet.vn'];
        $categories = Category::whereIn('name', $sourceNames)->get();

        foreach ($categories as $cat) {
            $postCount = $cat->posts()->count();

            if ($projectCategory && $postCount > 0) {
                // Chuyển bài sang danh mục dự án
                foreach ($cat->posts as $p) {
                    $p->categories()->syncWithoutDetaching([$projectCategory->id]);
                }
            }

            $cat->posts()->detach();
            $cat->delete();
            $this->line("  ✓ Đã xóa danh mục nguồn [{$cat->name}]" . ($projectCategory ? " (chuyển bài sang [{$projectCategory->name}])" : ''));
        }
    }

    /**
     * Xóa sạch sẽ toàn bộ dữ liệu liên quan đến 1 bài viết.
     */
    protected function deletePostCompletely(Post $post, string $reason): void
    {
        DB::transaction(function () use ($post): void {
            // 1. Xóa slug liên quan trong bảng slugs
            if (class_exists(Slug::class)) {
                Slug::where('reference_type', Post::class)
                    ->where('reference_id', $post->id)
                    ->delete();
            }

            // 2. Gỡ liên kết categories & tags
            if (method_exists($post, 'categories')) {
                $post->categories()->detach();
            }
            if (method_exists($post, 'tags')) {
                $post->tags()->detach();
            }

            // 3. Xóa bản ghi trong scrape log để có thể cào lại nếu cần
            ScrapeLog::where('post_id', $post->id)->delete();

            // 4. Xóa vĩnh viễn bài viết
            $post->forceDelete();
        });
    }

    /**
     * Kiểm tra xem đường dẫn ảnh có bị trống, không tồn tại hoặc lỗi hay không.
     */
    public function isImageBroken(?string $image): bool
    {
        if (empty($image) || trim($image) === '') {
            return true;
        }

        // Nếu là URL bên ngoài (http:// hoặc https://)
        if (filter_var($image, FILTER_VALIDATE_URL)) {
            return false;
        }

        $cleanPath = ltrim($image, '/');

        // Kiểm tra qua Storage::disk('public')
        try {
            if (Storage::disk('public')->exists($cleanPath)) {
                $size = Storage::disk('public')->size($cleanPath);
                if ($size > 100) {
                    return false;
                }
            }
        } catch (\Throwable) {
        }

        // Kiểm tra các đường dẫn vật lý thực tế trên server
        $pathsToCheck = [
            storage_path('app/public/' . $cleanPath),
            public_path('storage/' . $cleanPath),
            public_path($cleanPath),
        ];

        foreach ($pathsToCheck as $path) {
            if (file_exists($path) && is_file($path)) {
                $size = @filesize($path);
                if ($size !== false && $size > 100) {
                    return false;
                }
            }
        }

        return true;
    }
}
