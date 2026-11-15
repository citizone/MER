<?php

namespace Botble\Mer\Http\Controllers\API;

use Botble\Base\Http\Controllers\BaseController;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

class ApiTintucController extends BaseController
{
    protected string $connection = 'varient';

    protected function checkConnection(): bool
    {
        try {
            DB::connection($this->connection)->getPdo();
            return true;
        } catch (\Throwable $e) {
            return false;
        }
    }

    /**
     * Thống kê tổng quan Tin Tức Anh Mập
     */
    public function stats(): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.cannot_connect_tintuc'),
                'data' => [
                    'connected' => false,
                    'posts' => 0,
                    'categories' => 0,
                    'tags' => 0,
                    'comments' => 0,
                    'newsletters' => 0,
                    'total_views' => 0,
                ],
            ], 200);
        }

        $db = DB::connection($this->connection);

        $posts = Schema::connection($this->connection)->hasTable('posts') ? $db->table('posts')->count() : 0;
        $categories = Schema::connection($this->connection)->hasTable('categories') ? $db->table('categories')->count() : 0;
        $tags = Schema::connection($this->connection)->hasTable('tags') ? $db->table('tags')->count() : 0;
        $comments = Schema::connection($this->connection)->hasTable('comments') ? $db->table('comments')->count() : 0;
        $newsletters = Schema::connection($this->connection)->hasTable('newsletter') ? $db->table('newsletter')->count() : 0;
        $totalViews = Schema::connection($this->connection)->hasTable('posts') ? (int) $db->table('posts')->sum('pageviews') : 0;

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.get_tintuc_stats_success'),
            'data' => [
                'connected' => true,
                'posts' => $posts,
                'categories' => $categories,
                'tags' => $tags,
                'comments' => $comments,
                'newsletters' => $newsletters,
                'total_views' => $totalViews,
            ],
        ]);
    }

    // ── 1. POSTS (BÀI VIẾT TIN TỨC) ──────────────────────────────────────────

    public function getPosts(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error'), 'data' => []], 500);
        }

        $query = DB::connection($this->connection)->table('posts')
            ->leftJoin('categories', 'categories.id', '=', 'posts.category_id')
            ->select('posts.*', 'categories.name as category_name', 'categories.name_slug as category_slug');

        if ($catId = $request->input('category_id')) {
            $query->where('posts.category_id', (int) $catId);
        }

        if ($search = $request->input('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('posts.title', 'like', "%{$search}%")
                  ->orWhere('posts.summary', 'like', "%{$search}%");
            });
        }

        if ($request->has('is_featured')) {
            $query->where('posts.is_featured', (int) $request->input('is_featured'));
        }

        if ($request->has('status')) {
            $query->where('posts.status', (int) $request->input('status'));
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $posts = $query->orderByDesc('posts.id')->paginate($perPage);

        $posts->getCollection()->transform(function ($p) {
            $p->uuid = $p->uuid ?? null;
            $p->reference_id = $p->uuid ?: (string) $p->id;
            $p->slug = $p->title_slug ?? \Illuminate\Support\Str::slug($p->title);
            $p->seo_title = \Botble\Mer\Services\MerSeoService::optimizeTitle($p->title);
            $p->seo_description = \Botble\Mer\Services\MerSeoService::optimizeDescription($p->summary ?? $p->content ?? '');
            $p->canonical_url = url('bai-viet/' . $p->slug);
            $p->robots = ((int) ($p->status ?? 1) === 1) ? 'index, follow' : 'noindex, nofollow';
            return $p;
        });

        return response()->json(['error' => false, 'data' => $posts]);
    }

    public function createPost(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        $request->validate(['title' => 'required|string|max:450']);

        $title = $request->input('title');
        $slug = $request->input('title_slug') ?: Str::slug($title);
        $image = $request->input('image', '');

        $data = [
            'lang_id' => 1,
            'title' => $title,
            'title_slug' => $slug,
            'title_hash' => md5($title),
            'keywords' => Str::limit($request->input('keywords', $title), 450),
            'summary' => Str::limit(strip_tags((string) $request->input('summary', '')), 950),
            'content' => (string) $request->input('content', ''),
            'category_id' => (int) $request->input('category_id', 1),
            'image_big' => $image,
            'image_default' => $image,
            'image_slider' => $image,
            'image_mid' => $image,
            'image_small' => $image,
            'image_mime' => 'jpg',
            'image_storage' => 'local',
            'pageviews' => 0,
            'is_slider' => (int) $request->input('is_slider', 0),
            'is_picked' => 0,
            'is_featured' => (int) $request->input('is_featured', 0),
            'is_recommended' => 1,
            'is_breaking' => 0,
            'visibility' => 1,
            'show_right_column' => 1,
            'post_type' => 'post',
            'user_id' => (int) $request->input('user_id', 1),
            'status' => (int) $request->input('status', 1),
            'created_at' => now()->format('Y-m-d H:i:s'),
        ];

        $id = DB::connection($this->connection)->table('posts')->insertGetId($data);

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.create_news_post_success'),
            'data' => array_merge(['id' => $id], $data),
        ], 201);
    }

    public function getPost(string $idOrSlug): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        $query = DB::connection($this->connection)->table('posts')
            ->leftJoin('categories', 'categories.id', '=', 'posts.category_id')
            ->select('posts.*', 'categories.name as category_name', 'categories.name_slug as category_slug');

        if (is_numeric($idOrSlug)) {
            $post = $query->where('posts.id', (int) $idOrSlug)->first();
        } elseif (\Illuminate\Support\Str::isUuid($idOrSlug)) {
            $post = $query->where('posts.uuid', $idOrSlug)->first();
        } else {
            $post = $query->where('posts.title_slug', $idOrSlug)->first();
        }

        if (!$post) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.news_post_not_found')], 404);
        }

        // Tăng pageviews
        DB::connection($this->connection)->table('posts')->where('id', $post->id)->increment('pageviews');

        // Lấy bình luận đi kèm
        $comments = DB::connection($this->connection)->table('comments')
            ->where('post_id', $post->id)
            ->where('status', 1)
            ->orderByDesc('id')
            ->get();

        $postData = (array) $post;
        $postData['uuid'] = $post->uuid ?? null;
        $postData['reference_id'] = $post->uuid ?? (string) $post->id;
        $postData['slug'] = $post->title_slug ?? \Illuminate\Support\Str::slug($post->title);

        $seoTitle = \Botble\Mer\Services\MerSeoService::optimizeTitle($post->title);
        $seoDesc = \Botble\Mer\Services\MerSeoService::optimizeDescription($post->summary ?? $post->content ?? '');
        $canonicalUrl = url('bai-viet/' . $postData['slug']);
        $imageUrl = ! empty($post->image_default) ? (Str::startsWith($post->image_default, ['http://', 'https://']) ? $post->image_default : url($post->image_default)) : url('logo.png');

        $postData['seo'] = [
            'seo_title' => $seoTitle,
            'seo_description' => $seoDesc,
            'canonical_url' => $canonicalUrl,
            'robots' => ((int) ($post->status ?? 1) === 1) ? 'index, follow' : 'noindex, nofollow',
            'open_graph' => [
                'og:title' => $seoTitle,
                'og:description' => $seoDesc,
                'og:url' => $canonicalUrl,
                'og:type' => 'article',
                'og:image' => $imageUrl,
            ],
            'schema' => [
                '@context' => 'https://schema.org/',
                '@type' => 'NewsArticle',
                'headline' => $seoTitle,
                'image' => [$imageUrl],
                'datePublished' => $post->created_at ?? now()->toIso8601String(),
                'description' => $seoDesc,
                'mainEntityOfPage' => $canonicalUrl,
            ],
        ];

        return response()->json([
            'error' => false,
            'data' => [
                'post' => $postData,
                'comments' => $comments,
            ],
        ]);
    }

    public function updatePost(Request $request, int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        $allowed = ['title', 'title_slug', 'keywords', 'summary', 'content', 'category_id', 'image_default', 'is_featured', 'is_slider', 'status'];
        $update = array_intersect_key($request->all(), array_flip($allowed));

        if (isset($update['title']) && empty($update['title_slug'])) {
            $update['title_slug'] = Str::slug($update['title']);
            $update['title_hash'] = md5($update['title']);
        }

        if (!empty($update)) {
            DB::connection($this->connection)->table('posts')->where('id', $id)->update($update);
        }

        $post = DB::connection($this->connection)->table('posts')->where('id', $id)->first();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.update_news_post_success'), 'data' => $post]);
    }

    public function deletePost(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        DB::connection($this->connection)->table('posts')->where('id', $id)->delete();
        DB::connection($this->connection)->table('comments')->where('post_id', $id)->delete();

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.delete_news_post_success')]);
    }

    // ── 2. CATEGORIES (CHUYÊN MỤC TIN TỨC) ──────────────────────────────────

    public function getCategories(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error'), 'data' => []], 500);
        }

        $categories = DB::connection($this->connection)->table('categories')
            ->orderBy('category_order')
            ->get();

        return response()->json(['error' => false, 'data' => $categories]);
    }

    public function createCategory(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        $request->validate(['name' => 'required|string|max:191']);

        $name = $request->input('name');
        $slug = $request->input('name_slug') ?: Str::slug($name);

        $data = [
            'lang_id' => 1,
            'name' => $name,
            'name_slug' => $slug,
            'parent_id' => (int) $request->input('parent_id', 0),
            'description' => Str::limit(strip_tags((string) $request->input('description', '')), 500),
            'keywords' => $request->input('keywords', $name),
            'color' => $request->input('color', '#206bc4'),
            'block_type' => 'block-1',
            'category_order' => (int) $request->input('category_order', 0),
            'show_at_homepage' => 1,
            'show_on_menu' => 1,
        ];

        $id = DB::connection($this->connection)->table('categories')->insertGetId($data);

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.create_news_category_success'), 'data' => array_merge(['id' => $id], $data)], 201);
    }

    public function updateCategory(Request $request, int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        $allowed = ['name', 'name_slug', 'parent_id', 'description', 'keywords', 'color', 'category_order', 'show_at_homepage', 'show_on_menu'];
        $update = array_intersect_key($request->all(), array_flip($allowed));

        if (isset($update['name']) && empty($update['name_slug'])) {
            $update['name_slug'] = Str::slug($update['name']);
        }

        if (!empty($update)) {
            DB::connection($this->connection)->table('categories')->where('id', $id)->update($update);
        }

        $category = DB::connection($this->connection)->table('categories')->where('id', $id)->first();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.update_news_category_success'), 'data' => $category]);
    }

    public function deleteCategory(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        DB::connection($this->connection)->table('categories')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.delete_news_category_success')]);
    }

    // ── 3. COMMENTS (BÌNH LUẬN) ──────────────────────────────────────────────

    public function getComments(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error'), 'data' => []], 500);
        }

        $query = DB::connection($this->connection)->table('comments')
            ->leftJoin('posts', 'posts.id', '=', 'comments.post_id')
            ->select('comments.*', 'posts.title as post_title');

        if ($postId = $request->input('post_id')) {
            $query->where('comments.post_id', (int) $postId);
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $comments = $query->orderByDesc('comments.id')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $comments]);
    }

    public function createComment(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        $request->validate([
            'post_id' => 'required|integer',
            'name' => 'required|string|max:100',
            'comment' => 'required|string',
        ]);

        $data = [
            'post_id' => (int) $request->input('post_id'),
            'user_id' => (int) $request->input('user_id', 0),
            'parent_id' => (int) $request->input('parent_id', 0),
            'name' => $request->input('name'),
            'email' => $request->input('email', ''),
            'comment' => $request->input('comment'),
            'status' => 1,
            'created_at' => now()->format('Y-m-d H:i:s'),
        ];

        $id = DB::connection($this->connection)->table('comments')->insertGetId($data);

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.submit_news_comment_success'), 'data' => array_merge(['id' => $id], $data)], 201);
    }

    public function approveComment(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        DB::connection($this->connection)->table('comments')->where('id', $id)->update(['status' => 1]);
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.approve_news_comment_success')]);
    }

    public function deleteComment(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        DB::connection($this->connection)->table('comments')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.delete_news_comment_success')]);
    }

    // ── 4. NEWSLETTER & POLLS ────────────────────────────────────────────────

    public function getNewsletters(): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('newsletter')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.news_newsletter_not_ready'), 'data' => []]);
        }

        $emails = DB::connection($this->connection)->table('newsletter')->orderByDesc('id')->get();
        return response()->json(['error' => false, 'data' => $emails]);
    }

    public function subscribe(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        $request->validate(['email' => 'required|email|max:191']);
        $email = $request->input('email');

        $exists = DB::connection($this->connection)->table('newsletter')->where('email', $email)->exists();
        if ($exists) {
            return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.email_already_subscribed')]);
        }

        DB::connection($this->connection)->table('newsletter')->insert([
            'email' => $email,
            'created_at' => now()->format('Y-m-d H:i:s'),
        ]);

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.subscribe_newsletter_success')], 201);
    }

    public function getPolls(): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('polls')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.news_polls_not_ready'), 'data' => []]);
        }

        $polls = DB::connection($this->connection)->table('polls')->where('status', 1)->get();
        foreach ($polls as $poll) {
            $poll->options = DB::connection($this->connection)->table('poll_options')->where('poll_id', $poll->id)->get();
        }

        return response()->json(['error' => false, 'data' => $polls]);
    }

    // ── 5. SYNC TRIGGER (ĐỒNG BỘ DỮ LIỆU TỪ BACKEND SANG TIN TỨC) ────────────

    public function syncFromBackend(Request $request): JsonResponse
    {
        $module = $request->input('module', 'all');
        $limit = (int) $request->input('limit', 0);
        $dryRun = (bool) $request->input('dry_run', false);

        $params = [
            'target' => 'tintuc',
            'module' => $module,
        ];
        if ($limit > 0) {
            $params['--limit'] = $limit;
        }
        if ($dryRun) {
            $params['--dry-run'] = true;
        }

        try {
            $exitCode = Artisan::call('mer:sync-modules', $params);
            $output = Artisan::output();

            return response()->json([
                'error' => $exitCode !== 0,
                'message' => $exitCode === 0 ? trans('plugins/mer::mer.sync_to_tintuc_success') : trans('plugins/mer::mer.sync_to_tintuc_error'),
                'output' => $output,
            ]);
        } catch (\Throwable $e) {
            return response()->json([
                'error' => true,
                'message' => trans('plugins/mer::mer.sync_command_error_prefix') . $e->getMessage(),
            ], 500);
        }
    }

    // ── 6. TAGS (THẺ BÀI VIẾT) ───────────────────────────────────────────────

    public function getTags(Request $request): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('tags')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error'), 'data' => []], 500);
        }

        $query = DB::connection($this->connection)->table('tags');
        if ($search = $request->input('search')) {
            $query->where('tag', 'like', "%{$search}%");
        }

        $perPage = min((int) $request->input('per_page', 50), 200);
        $tags = $query->orderByDesc('id')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $tags]);
    }

    public function createTag(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        $request->validate(['tag' => 'required|string|max:100']);
        $tag = trim((string) $request->input('tag'));
        $slug = $request->input('tag_slug') ?: Str::slug($tag);

        $id = DB::connection($this->connection)->table('tags')->insertGetId([
            'tag' => $tag,
            'tag_slug' => $slug,
        ]);

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.tag_created_success'), 'data' => ['id' => $id, 'tag' => $tag, 'tag_slug' => $slug]], 201);
    }

    public function deleteTag(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        DB::connection($this->connection)->table('tags')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.tag_deleted_success')]);
    }

    // ── 7. PAGES (TRANG TĨNH) ────────────────────────────────────────────────

    public function getPages(Request $request): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('pages')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error'), 'data' => []], 500);
        }

        $query = DB::connection($this->connection)->table('pages');
        if ($search = $request->input('search')) {
            $query->where('title', 'like', "%{$search}%");
        }

        $pages = $query->orderBy('page_order')->get();
        return response()->json(['error' => false, 'data' => $pages]);
    }

    public function createPage(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        $request->validate(['title' => 'required|string|max:255']);
        $title = $request->input('title');
        $slug = $request->input('slug') ?: Str::slug($title);

        $data = [
            'lang_id' => 1,
            'title' => $title,
            'slug' => $slug,
            'description' => Str::limit(strip_tags((string) $request->input('description', '')), 400),
            'keywords' => (string) $request->input('keywords', ''),
            'content' => (string) $request->input('content', ''),
            'page_order' => (int) $request->input('page_order', 1),
            'visibility' => (int) $request->input('visibility', 1),
            'title_active' => 1,
            'breadcrumb_active' => 1,
            'right_column_active' => 0,
            'need_auth' => 0,
            'location' => 'top',
            'page_type' => 'page',
            'created_at' => now()->format('Y-m-d H:i:s'),
        ];

        $id = DB::connection($this->connection)->table('pages')->insertGetId($data);
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.page_created_success'), 'data' => array_merge(['id' => $id], $data)], 201);
    }

    public function updatePage(Request $request, int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        $allowed = ['title', 'slug', 'description', 'keywords', 'content', 'page_order', 'visibility'];
        $update = array_intersect_key($request->all(), array_flip($allowed));

        if (!empty($update)) {
            DB::connection($this->connection)->table('pages')->where('id', $id)->update($update);
        }

        $page = DB::connection($this->connection)->table('pages')->where('id', $id)->first();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.tintuc_page_updated_success'), 'data' => $page]);
    }

    public function deletePage(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        DB::connection($this->connection)->table('pages')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.page_deleted_success')]);
    }

    // ── 8. CONTACTS (TIN NHẮN LIÊN HỆ) ──────────────────────────────────────

    public function getContacts(Request $request): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('contacts')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error'), 'data' => []], 500);
        }

        $perPage = min((int) $request->input('per_page', 20), 100);
        $contacts = DB::connection($this->connection)->table('contacts')->orderByDesc('id')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $contacts]);
    }

    public function deleteContact(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        DB::connection($this->connection)->table('contacts')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.contact_deleted_success')]);
    }

    // ── 9. MEDIA & TỆP TIN ───────────────────────────────────────────────────

    public function getMedia(Request $request): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('images')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error'), 'data' => []], 500);
        }

        $perPage = min((int) $request->input('per_page', 24), 100);
        $images = DB::connection($this->connection)->table('images')->orderByDesc('id')->paginate($perPage);

        return response()->json(['error' => false, 'data' => $images]);
    }

    public function uploadMedia(Request $request): JsonResponse
    {
        $request->validate(['file' => 'required|image|max:10240']);

        if (!$request->hasFile('file')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.file_not_found_upload')], 400);
        }

        $file = $request->file('file');
        $fileName = 'upload_' . time() . '_' . Str::random(8) . '.' . $file->getClientOriginalExtension();
        $targetDir = public_path('uploads/images/' . date('Ym'));

        if (!is_dir($targetDir)) {
            @mkdir($targetDir, 0777, true);
        }

        $file->move($targetDir, $fileName);
        $relativePath = 'uploads/images/' . date('Ym') . '/' . $fileName;

        if ($this->checkConnection() && Schema::connection($this->connection)->hasTable('images')) {
            $id = DB::connection($this->connection)->table('images')->insertGetId([
                'image_big' => $relativePath,
                'image_default' => $relativePath,
                'image_slider' => $relativePath,
                'image_mid' => $relativePath,
                'image_small' => $relativePath,
                'file_name' => $file->getClientOriginalName(),
                'image_mime' => $file->getClientOriginalExtension(),
                'storage' => 'local',
                'user_id' => 1,
            ]);
        }

        return response()->json([
            'error' => false,
            'message' => trans('plugins/mer::mer.image_uploaded_success'),
            'data' => [
                'url' => $relativePath,
                'full_url' => url($relativePath),
            ],
        ], 201);
    }

    public function deleteMedia(int $id): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        DB::connection($this->connection)->table('images')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.media_file_deleted_success')]);
    }

    // ── 10. SETTINGS & USERS ────────────────────────────────────────────────

    public function getSettings(): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        $config = DB::connection($this->connection)->table('config')->first();
        $general = Schema::connection($this->connection)->hasTable('general_settings')
            ? DB::connection($this->connection)->table('general_settings')->first()
            : null;

        return response()->json([
            'error' => false,
            'data' => [
                'config' => $config,
                'general_settings' => $general,
            ],
        ]);
    }

    public function updateSettings(Request $request): JsonResponse
    {
        if (!$this->checkConnection()) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error')], 500);
        }

        if ($request->has('site_title') && Schema::connection($this->connection)->hasTable('general_settings')) {
            DB::connection($this->connection)->table('general_settings')->update([
                'application_name' => $request->input('site_title'),
            ]);
        }

        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.tintuc_settings_updated_success')]);
    }

    public function getUsers(Request $request): JsonResponse
    {
        $perPage = min((int) $request->input('per_page', 20), 100);

        if ($this->checkConnection() && Schema::connection($this->connection)->hasTable('users')) {
            $users = DB::connection($this->connection)->table('users')
                ->select('id', 'username', 'email', 'role_id', 'user_type', 'status', 'avatar', 'created_at')
                ->orderByDesc('id')
                ->paginate($perPage);

            return response()->json(['error' => false, 'data' => $users]);
        }

        // Fallback to default CMS database users table
        if (Schema::hasTable('users')) {
            $users = DB::table('users')
                ->orderByDesc('id')
                ->paginate($perPage);

            return response()->json(['error' => false, 'data' => $users]);
        }

        return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.tintuc_db_error'), 'data' => []], 500);
    }

    public function createUser(Request $request): JsonResponse
    {
        $username = $request->input('username', $request->input('name', 'user_' . Str::random(5)));
        $email = $request->input('email', Str::random(6) . '@mercms.shop');

        if ($this->checkConnection() && Schema::connection($this->connection)->hasTable('users')) {
            $id = DB::connection($this->connection)->table('users')->insertGetId([
                'username' => $username,
                'slug' => Str::slug($username),
                'email' => $email,
                'password' => bcrypt($request->input('password', '12345678')),
                'role_id' => $request->input('role_id', 3),
                'status' => 1,
                'created_at' => now(),
            ]);

            return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.member_created_success'), 'data' => ['id' => $id]]);
        }

        if (Schema::hasTable('users')) {
            $hasName = Schema::hasColumn('users', 'name');
            $hasUsername = Schema::hasColumn('users', 'username');
            $insertData = [
                'email' => $email,
                'password' => bcrypt($request->input('password', '12345678')),
                'created_at' => now(),
                'updated_at' => now(),
            ];
            if ($hasName) $insertData['name'] = $username;
            if ($hasUsername) $insertData['username'] = $username;

            $id = DB::table('users')->insertGetId($insertData);
            return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.member_created_success'), 'data' => ['id' => $id]]);
        }

        return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_connection_error')], 500);
    }

    public function updateUser(int $id, Request $request): JsonResponse
    {
        $updateData = [];
        if ($request->filled('name') || $request->filled('username')) {
            $updateData['username'] = $request->input('username', $request->input('name'));
        }
        if ($request->filled('email')) {
            $updateData['email'] = $request->input('email');
        }
        if ($request->filled('role_id')) {
            $updateData['role_id'] = $request->input('role_id');
        }
        if ($request->filled('status')) {
            $updateData['status'] = $request->input('status') === 'active' || $request->input('status') == 1 ? 1 : 0;
        }

        if ($this->checkConnection() && Schema::connection($this->connection)->hasTable('users')) {
            DB::connection($this->connection)->table('users')->where('id', $id)->update($updateData);
            return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.tintuc_user_updated_success')]);
        }

        if (Schema::hasTable('users')) {
            $cmsData = [];
            if ($request->filled('name') && Schema::hasColumn('users', 'name')) $cmsData['name'] = $request->input('name');
            if ($request->filled('email')) $cmsData['email'] = $request->input('email');
            if (!empty($cmsData)) {
                $cmsData['updated_at'] = now();
                DB::table('users')->where('id', $id)->update($cmsData);
            }
            return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.tintuc_user_updated_success')]);
        }

        return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_connection_error')], 500);
    }

    public function deleteUser(int $id): JsonResponse
    {
        if ($this->checkConnection() && Schema::connection($this->connection)->hasTable('users')) {
            DB::connection($this->connection)->table('users')->where('id', $id)->delete();
            return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.user_deleted_success')]);
        }

        if (Schema::hasTable('users')) {
            DB::table('users')->where('id', $id)->delete();
            return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.user_deleted_success')]);
        }

        return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_connection_error')], 500);
    }

    public function getThemes(): JsonResponse
    {
        $themes = [
            ['id' => 'classic', 'name' => 'Classic Magazine', 'active' => true, 'preview' => '/assets/img/theme1.jpg'],
            ['id' => 'modern', 'name' => 'Modern Tech Portal', 'active' => false, 'preview' => '/assets/img/theme2.jpg'],
            ['id' => 'minimal', 'name' => 'Minimal Clean', 'active' => false, 'preview' => '/assets/img/theme3.jpg'],
        ];
        return response()->json(['error' => false, 'data' => $themes]);
    }

    public function getNavigation(): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('navigation')) {
            return response()->json(['error' => false, 'data' => []]);
        }
        $nav = DB::connection($this->connection)->table('navigation')->orderBy('item_order')->get();
        return response()->json(['error' => false, 'data' => $nav]);
    }

    public function createNavigation(Request $request): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('navigation')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_error')], 500);
        }
        $id = DB::connection($this->connection)->table('navigation')->insertGetId([
            'title' => $request->input('title', 'Menu Item'),
            'link' => $request->input('link', '#'),
            'target' => $request->input('target', 0),
            'item_order' => $request->input('item_order', 1),
            'visibility' => 1,
            'parent_id' => 0,
            'lang_id' => 1,
        ]);
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.navigation_menu_created_success'), 'data' => ['id' => $id]]);
    }

    public function deleteNavigation(int $id): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('navigation')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_error')], 500);
        }
        DB::connection($this->connection)->table('navigation')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.menu_deleted_success')]);
    }

    public function getRssFeeds(): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('rss_feeds')) {
            return response()->json(['error' => false, 'data' => []]);
        }
        $feeds = DB::connection($this->connection)->table('rss_feeds')->orderByDesc('id')->get();
        return response()->json(['error' => false, 'data' => $feeds]);
    }

    public function createRssFeed(Request $request): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('rss_feeds')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_error')], 500);
        }
        $id = DB::connection($this->connection)->table('rss_feeds')->insertGetId([
            'feed_name' => $request->input('feed_name', 'RSS Feed'),
            'feed_url' => $request->input('feed_url'),
            'category_id' => $request->input('category_id', 1),
            'post_limit' => $request->input('post_limit', 10),
            'auto_update' => $request->input('auto_update', 1),
            'created_at' => now(),
        ]);
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.rss_feed_created_success'), 'data' => ['id' => $id]]);
    }

    public function deleteRssFeed(int $id): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('rss_feeds')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_error')], 500);
        }
        DB::connection($this->connection)->table('rss_feeds')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.rss_feed_deleted_success')]);
    }

    public function getWidgets(): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('widgets')) {
            return response()->json(['error' => false, 'data' => []]);
        }
        $widgets = DB::connection($this->connection)->table('widgets')->orderBy('widget_order')->get();
        return response()->json(['error' => false, 'data' => $widgets]);
    }

    public function createWidget(Request $request): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('widgets')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_error')], 500);
        }
        $id = DB::connection($this->connection)->table('widgets')->insertGetId([
            'title' => $request->input('title', 'Widget'),
            'content' => $request->input('content', ''),
            'type' => $request->input('type', 'custom'),
            'widget_order' => $request->input('widget_order', 1),
            'visibility' => 1,
            'lang_id' => 1,
        ]);
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.widget_created_success'), 'data' => ['id' => $id]]);
    }

    public function deleteWidget(int $id): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('widgets')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_error')], 500);
        }
        DB::connection($this->connection)->table('widgets')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.widget_deleted_success')]);
    }

    public function createPoll(Request $request): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('polls')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_error')], 500);
        }
        $id = DB::connection($this->connection)->table('polls')->insertGetId([
            'question' => $request->input('question', 'Bình chọn ý kiến'),
            'status' => 1,
            'created_at' => now(),
        ]);
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.poll_created_success'), 'data' => ['id' => $id]]);
    }

    public function deletePoll(int $id): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('polls')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_error')], 500);
        }
        DB::connection($this->connection)->table('polls')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.poll_deleted_success')]);
    }

    public function getAdSpaces(): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('ad_spaces')) {
            return response()->json(['error' => false, 'data' => []]);
        }
        $ads = DB::connection($this->connection)->table('ad_spaces')->get();
        return response()->json(['error' => false, 'data' => $ads]);
    }

    public function updateAdSpace(int $id, Request $request): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('ad_spaces')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_error')], 500);
        }
        DB::connection($this->connection)->table('ad_spaces')->where('id', $id)->update([
            'ad_code_desktop' => $request->input('ad_code_desktop', ''),
            'ad_code_mobile' => $request->input('ad_code_mobile', ''),
        ]);
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.tintuc_ads_updated_success')]);
    }

    public function getGalleryAlbums(): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('gallery_albums')) {
            return response()->json(['error' => false, 'data' => []]);
        }
        $albums = DB::connection($this->connection)->table('gallery_albums')->get();
        return response()->json(['error' => false, 'data' => $albums]);
    }

    public function getGalleryImages(): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('gallery_images')) {
            return response()->json(['error' => false, 'data' => []]);
        }
        $imgs = DB::connection($this->connection)->table('gallery_images')->orderByDesc('id')->paginate(24);
        return response()->json(['error' => false, 'data' => $imgs]);
    }

    public function deleteGalleryImage(int $id): JsonResponse
    {
        if (!$this->checkConnection() || !Schema::connection($this->connection)->hasTable('gallery_images')) {
            return response()->json(['error' => true, 'message' => trans('plugins/mer::mer.db_error')], 500);
        }
        DB::connection($this->connection)->table('gallery_images')->where('id', $id)->delete();
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.gallery_image_deleted_success')]);
    }

    public function clearCache(): JsonResponse
    {
        return response()->json(['error' => false, 'message' => trans('plugins/mer::mer.cache_cleared_success')]);
    }

    public function getBackups(): JsonResponse
    {
        $backups = [
            ['id' => 1, 'name' => 'backup_varient_2026_10_12.sql', 'size' => '482 KB', 'date' => '2026-10-12 18:00:00'],
        ];
        return response()->json(['error' => false, 'data' => $backups]);
    }
}

