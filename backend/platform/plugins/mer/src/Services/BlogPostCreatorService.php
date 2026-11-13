<?php

namespace Botble\Mer\Services;

use Botble\ACL\Models\User;
use Botble\Blog\Enums\PostStatusEnum;
use Botble\Blog\Models\Category;
use Botble\Blog\Models\Post;
use Botble\Blog\Models\Tag;
use Botble\Mer\Models\ScrapeSource;
use Exception;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class BlogPostCreatorService
{
    /**
     * Tạo Blog Post từ dữ liệu đã scrape.
     *
     * @param  array  $articleData  Dữ liệu từ ContentScraperService::scrapeArticle()
     * @param  array  $downloadedImages  Map [originalUrl => storagePath] từ ImageDownloaderService
     * @param  ScrapeSource  $source  Source config
     * @return Post|null
     */
    public function create(array $articleData, array $downloadedImages, ScrapeSource $source): ?Post
    {
        try {
            // Featured image: ảnh đầu tiên download được
            $featuredImage = null;

            if (! empty($articleData['images'])) {
                foreach ($articleData['images'] as $imgUrl) {
                    if (isset($downloadedImages[$imgUrl])) {
                        $featuredImage = $downloadedImages[$imgUrl];
                        break;
                    }
                }
            }

            // Bắt buộc bài viết phải có ảnh đại diện hợp lệ (không tạo bài không có ảnh hoặc ảnh lỗi)
            if (empty($featuredImage)) {
                Log::info('[MER Scraper] Bỏ qua bài viết "' . ($articleData['title'] ?? '') . '" do không có hình ảnh hoặc tải ảnh thất bại.');
                return null;
            }

            // Thay thế src ảnh trong content bằng đường dẫn local
            $content = $articleData['content'] ?? '';

            foreach ($downloadedImages as $originalUrl => $localPath) {
                $localUrl = Storage::disk('public')->url($localPath);
                $content = str_replace($originalUrl, $localUrl, $content);
            }

            // Tìm author mặc định (admin đầu tiên)
            $author = User::first();

            // Tạo Post
            $post = new Post();
            $post->name = $articleData['title'];
            $post->description = Str::limit(strip_tags($articleData['description'] ?? ''), 300);
            $post->content = $content;
            $post->image = $featuredImage;
            $post->status = PostStatusEnum::PUBLISHED;
            $post->author_id = $author?->id ?? 1;
            $post->author_type = User::class;
            $post->format_type = 'article';
            $post->save();

            // Tạo Slug trong bảng slugs để Botble CMS nhận diện bài viết và hiển thị URL
            try {
                if (class_exists(\Botble\Slug\Services\SlugService::class) && class_exists(\Botble\Slug\Models\Slug::class)) {
                    $slugService = new \Botble\Slug\Services\SlugService();
                    $slugKey = $slugService->create($post->name, 0, Post::class);
                    \Botble\Slug\Models\Slug::query()->firstOrCreate(
                        [
                            'reference_type' => Post::class,
                            'reference_id'   => $post->getKey(),
                        ],
                        [
                            'key'            => $slugKey,
                            'prefix'         => \Botble\Slug\Facades\SlugHelper::getPrefix(Post::class, '', false),
                        ]
                    );
                }
            } catch (Exception $e) {
                Log::warning('[MER Scraper] Failed to create slug for post #' . $post->id . ': ' . $e->getMessage());
            }

            // Gán Category: chỉ dùng danh mục của dự án, tuyệt đối không tạo danh mục theo nguồn bên ngoài
            $categoryId = $source->category_id;

            if (! $categoryId || ! Category::where('id', $categoryId)->exists()) {
                $defaultCategory = Category::where('is_default', 1)->first()
                    ?? Category::where('status', 'published')->first()
                    ?? Category::first();

                $categoryId = $defaultCategory?->id;
            }

            if ($categoryId) {
                $post->categories()->sync([$categoryId]);
            }

            // Tự động tạo Tags từ keywords trong title
            $tags = $this->extractTags($articleData['title']);

            if (! empty($tags)) {
                $tagIds = [];

                foreach ($tags as $tagName) {
                    $tag = Tag::firstOrCreate(
                        ['name' => $tagName],
                        ['slug' => Str::slug($tagName)]
                    );
                    $tagIds[] = $tag->id;
                }

                $post->tags()->sync($tagIds);
            }

            return $post;
        } catch (Exception $e) {
            Log::error('[MER Scraper] Failed to create blog post: ' . $e->getMessage());

            return null;
        }
    }

    protected function extractTags(string $title): array
    {
        // Lấy các từ khóa quan trọng từ title (loại từ dừng phổ biến)
        $stopWords = ['và', 'của', 'là', 'có', 'được', 'cho', 'với', 'từ', 'trong', 'trên', 'về', 'tại', 'the', 'a', 'an', 'is', 'are', 'was', 'to', 'of', 'in', 'for', 'on', 'at'];

        $words = preg_split('/\s+/', strip_tags($title));
        $tags = [];

        foreach ($words as $word) {
            $word = preg_replace('/[^a-zA-ZÀ-ỹ0-9\s]/u', '', $word);
            $word = trim($word);

            if (mb_strlen($word) >= 3 && ! in_array(mb_strtolower($word), $stopWords)) {
                $tags[] = $word;
            }
        }

        // Tối đa 5 tags
        return array_slice(array_unique($tags), 0, 5);
    }
}
