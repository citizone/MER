<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Base\Enums\BaseStatusEnum;
use Botble\Mer\Models\MerBlogCategory;
use Botble\Mer\Models\MerBlogPost;
use Botble\Mer\Models\MerBlogTag;
use Illuminate\Http\JsonResponse;

/**
 * @group MER
 * @subgroup Blogs
 * @authenticated
 */
class MerBlogReportApiController extends BaseApiController
{
    /**
     * Get blog reports
     */
    public function index(): JsonResponse
    {
        $totalPosts = MerBlogPost::query()->count();

        $stats = [
            'total_posts' => $totalPosts,
            'total_views' => (int) MerBlogPost::query()->sum('views'),
            'total_categories' => (int) MerBlogCategory::query()->count(),
            'total_tags' => (int) MerBlogTag::query()->count(),
            'published_posts' => (int) MerBlogPost::query()->where('status', BaseStatusEnum::PUBLISHED)->count(),
            'draft_posts' => (int) MerBlogPost::query()->where('status', BaseStatusEnum::DRAFT)->count(),
            'pending_posts' => (int) MerBlogPost::query()->where('status', BaseStatusEnum::PENDING)->count(),
            'featured_posts' => (int) MerBlogPost::query()->where('is_featured', true)->count(),
            'average_views_per_post' => $totalPosts > 0
                ? round((float) MerBlogPost::query()->sum('views') / $totalPosts, 2)
                : 0,
        ];

        $postsPerCategory = MerBlogCategory::query()
            ->withCount('posts')
            ->orderByDesc('posts_count')
            ->orderBy('name')
            ->limit(20)
            ->get()
            ->map(fn (MerBlogCategory $category): array => [
                'id' => (int) $category->id,
                'name' => (string) $category->name,
                'slug' => (string) $category->slug,
                'status' => (string) $category->status,
                'posts_count' => (int) ($category->posts_count ?? 0),
            ])
            ->values()
            ->all();

        $topViewedPosts = MerBlogPost::query()
            ->with(['categories', 'tags'])
            ->orderByDesc('views')
            ->orderByDesc('published_at')
            ->limit(12)
            ->get()
            ->map(fn (MerBlogPost $post): array => [
                'id' => (int) $post->id,
                'public_numeric_id' => (int) $post->public_id,
                'title' => (string) $post->title,
                'slug' => (string) $post->slug,
                'views' => (int) $post->views,
                'status' => (string) $post->status,
                'is_featured' => (bool) $post->is_featured,
                'categories' => $post->categories->pluck('name')->values()->all(),
                'tags' => $post->tags->pluck('name')->values()->all(),
                'published_at' => $post->published_at?->toIso8601String(),
            ])
            ->values()
            ->all();

        $recentPosts = MerBlogPost::query()
            ->with(['categories', 'tags'])
            ->orderByDesc('created_at')
            ->limit(12)
            ->get()
            ->map(fn (MerBlogPost $post): array => [
                'id' => (int) $post->id,
                'public_numeric_id' => (int) $post->public_id,
                'title' => (string) $post->title,
                'slug' => (string) $post->slug,
                'views' => (int) $post->views,
                'status' => (string) $post->status,
                'is_featured' => (bool) $post->is_featured,
                'categories' => $post->categories->pluck('name')->values()->all(),
                'tags' => $post->tags->pluck('name')->values()->all(),
                'created_at' => $post->created_at?->toIso8601String(),
            ])
            ->values()
            ->all();

        $tagsUsage = MerBlogTag::query()
            ->withCount('posts')
            ->orderByDesc('posts_count')
            ->orderBy('name')
            ->limit(30)
            ->get()
            ->map(fn (MerBlogTag $tag): array => [
                'id' => (int) $tag->id,
                'name' => (string) $tag->name,
                'slug' => (string) $tag->slug,
                'status' => (string) $tag->status,
                'posts_count' => (int) ($tag->posts_count ?? 0),
            ])
            ->values()
            ->all();

        return $this->apiSuccessResponse([
            'stats' => $stats,
            'posts_per_category' => $postsPerCategory,
            'top_viewed_posts' => $topViewedPosts,
            'recent_posts' => $recentPosts,
            'tags_usage' => $tagsUsage,
        ], 'Blog reports retrieved successfully');
    }
}
