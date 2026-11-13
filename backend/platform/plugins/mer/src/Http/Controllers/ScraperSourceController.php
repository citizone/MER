<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Mer\Models\ScrapeLog;
use Botble\Mer\Models\ScrapeSource;
use Botble\Mer\Services\ContentScraperService;
use Botble\Mer\Services\ImageDownloaderService;
use Botble\Mer\Services\BlogPostCreatorService;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;

class ScraperSourceController extends BaseController
{
    public function index(Request $request): View
    {
        $this->pageTitle(__('cron_sources_panel_title'));

        $perPage = (int) $request->input('per_page', 20);
        if ($perPage < 5 || $perPage > 200) {
            $perPage = 20;
        }

        $sources = ScrapeSource::withCount(['logs as total_scraped' => fn($q) => $q->where('status', 'success')])
            ->orderByDesc('created_at')
            ->paginate($perPage)
            ->withQueryString();

        return view('plugins/mer::scraper.index', compact('sources'));
    }

    public function create(): View
    {
        $this->pageTitle(__('cron_source_add_title'));
        $categories = \Botble\Blog\Models\Category::where('status', 'published')->get();

        return view('plugins/mer::scraper.create', compact('categories'));
    }

    public function store(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $validated = $request->validate([
            'name'                    => ['required', 'string', 'max:255'],
            'url'                     => ['required', 'url', 'max:500'],
            'selector_list'           => ['nullable', 'string', 'max:500'],
            'selector_title'          => ['nullable', 'string', 'max:255'],
            'selector_content'        => ['nullable', 'string', 'max:255'],
            'selector_image'          => ['nullable', 'string', 'max:255'],
            'selector_description'    => ['nullable', 'string', 'max:255'],
            'category_id'             => ['nullable', 'integer'],
            'scrape_interval_minutes' => ['required', 'integer', 'min:1', 'max:10080'],
            'scrape_interval_hours'   => ['nullable', 'integer', 'min:1', 'max:168'],
            'max_posts_per_run'       => ['required', 'integer', 'min:1', 'max:50'],
            'is_active'               => ['nullable', 'boolean'],
        ]);

        $validated['is_active'] = $request->boolean('is_active');
        $validated['scrape_interval_hours'] = max(1, (int) ceil($validated['scrape_interval_minutes'] / 60));

        ScrapeSource::create($validated);

        return $response
            ->setNextUrl(route('mer.scraper.index'))
            ->setMessage(__('cron_source_created'));
    }

    public function edit(ScrapeSource $source): View
    {
        $this->pageTitle(__('scraper_edit_title', ['name' => $source->name]));
        $categories = \Botble\Blog\Models\Category::where('status', 'published')->get();

        return view('plugins/mer::scraper.edit', compact('source', 'categories'));
    }

    /**
     * Dọn dẹp xóa vĩnh viễn các bài viết không có ảnh hoặc ảnh lỗi.
     */
    public function cleanPosts(BaseHttpResponse $response): BaseHttpResponse
    {
        @set_time_limit(300);
        try {
            Artisan::call('mer:clean-posts', ['--force' => true]);
            $output = Artisan::output();

            return $response->setMessage(__('scraper_clean_done', ['output' => trim(strip_tags($output))]));
        } catch (\Throwable $e) {
            return $response->setError()->setMessage(__('scraper_clean_error', ['msg' => $e->getMessage()]));
        }
    }

    public function update(Request $request, ScrapeSource $source, BaseHttpResponse $response): BaseHttpResponse
    {
        $validated = $request->validate([
            'name'                    => ['required', 'string', 'max:255'],
            'url'                     => ['required', 'url', 'max:500'],
            'selector_list'           => ['nullable', 'string', 'max:500'],
            'selector_title'          => ['nullable', 'string', 'max:255'],
            'selector_content'        => ['nullable', 'string', 'max:255'],
            'selector_image'          => ['nullable', 'string', 'max:255'],
            'selector_description'    => ['nullable', 'string', 'max:255'],
            'category_id'             => ['nullable', 'integer'],
            'scrape_interval_minutes' => ['required', 'integer', 'min:1', 'max:10080'],
            'scrape_interval_hours'   => ['nullable', 'integer', 'min:1', 'max:168'],
            'max_posts_per_run'       => ['required', 'integer', 'min:1', 'max:50'],
            'is_active'               => ['nullable', 'boolean'],
        ]);

        $validated['is_active'] = $request->boolean('is_active');
        $validated['scrape_interval_hours'] = max(1, (int) ceil($validated['scrape_interval_minutes'] / 60));

        $source->update($validated);

        return $response
            ->setNextUrl(route('mer.scraper.index'))
            ->setMessage(__('scraper_update_success'));
    }

    public function destroy(ScrapeSource $source, BaseHttpResponse $response): BaseHttpResponse
    {
        $source->delete();

        return $response->setMessage(__('scraper_delete_success'));
    }

    /**
     * Chạy scrape ngay cho 1 source cụ thể (qua AJAX).
     */
    public function runNow(ScrapeSource $source, BaseHttpResponse $response): BaseHttpResponse
    {
        if (! class_exists(\Symfony\Component\DomCrawler\Crawler::class)) {
            return $response->setError()->setMessage(trans('plugins/mer::mer.dom_crawler_missing_error'));
        }

        @set_time_limit(300);
        @ini_set('memory_limit', '512M');

        try {
            Artisan::call('mer:scrape', [
                '--source' => $source->id,
                '--force'  => true,
            ]);

            $output = Artisan::output();
            preg_match('/Tổng:\s*(\d+)\s*tạo mới\s*\|\s*(\d+)\s*bỏ qua\s*\|\s*(\d+)\s*lỗi/u', $output, $matches);

            $created = (int) ($matches[1] ?? 0);
            $skipped = (int) ($matches[2] ?? 0);

            if ($created > 0) {
                return $response->setMessage(__('scraper_run_created', ['name' => $source->name, 'count' => $created]));
            }

            if ($skipped > 0) {
                return $response->setMessage(__('scraper_run_skipped', ['name' => $source->name, 'skipped' => $skipped]));
            }

            return $response->setMessage(__('scraper_run_none', ['name' => $source->name]));
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('[MER Scraper runNow Error] ' . $e->getMessage(), ['trace' => $e->getTraceAsString()]);
            return $response->setError()->setMessage(__('scraper_run_error', ['msg' => $e->getMessage()]));
        }
    }

    /**
     * Chạy scrape ngay cho TẤT CẢ các nguồn active (qua AJAX).
     */
    public function runAll(BaseHttpResponse $response): BaseHttpResponse
    {
        if (! class_exists(\Symfony\Component\DomCrawler\Crawler::class)) {
            return $response->setError()->setMessage(trans('plugins/mer::mer.dom_crawler_missing_error'));
        }

        @set_time_limit(300);
        @ini_set('memory_limit', '512M');

        try {
            Artisan::call('mer:scrape', [
                '--force' => true,
            ]);

            $output = Artisan::output();
            preg_match('/Tổng:\s*(\d+)\s*tạo mới\s*\|\s*(\d+)\s*bỏ qua\s*\|\s*(\d+)\s*lỗi/u', $output, $matches);

            $created = (int) ($matches[1] ?? 0);
            $skipped = (int) ($matches[2] ?? 0);

            if ($created > 0) {
                return $response->setMessage(__('scraper_run_all_created', ['count' => $created, 'skipped' => $skipped]));
            }

            if ($skipped > 0) {
                return $response->setMessage(__('scraper_run_all_skipped', ['skipped' => $skipped]));
            }

            return $response->setMessage(__('scraper_run_all_none'));
        } catch (\Throwable $e) {
            \Illuminate\Support\Facades\Log::error('[MER Scraper runAll Error] ' . $e->getMessage(), ['trace' => $e->getTraceAsString()]);
            return $response->setError()->setMessage(__('scraper_run_all_error', ['msg' => $e->getMessage()]));
        }
    }

    /**
     * Test scrape thử 1 URL để kiểm tra selectors.
     */
    public function test(Request $request, ContentScraperService $scraper, BaseHttpResponse $response): BaseHttpResponse
    {
        $request->validate([
            'url'                  => ['required', 'url'],
            'selector_list'        => ['nullable', 'string'],
            'selector_title'       => ['nullable', 'string'],
            'selector_content'     => ['nullable', 'string'],
            'selector_image'       => ['nullable', 'string'],
            'selector_description' => ['nullable', 'string'],
        ]);

        if (! class_exists(\Symfony\Component\DomCrawler\Crawler::class)) {
            return $response->setError()->setMessage(trans('plugins/mer::mer.dom_crawler_not_installed'));
        }

        $url = $request->input('url');

        // Test lấy danh sách link (nếu có selector_list)
        $links = [];

        if ($request->input('selector_list')) {
            $links = $scraper->getArticleLinks($url, $request->input('selector_list'));
            $testUrl = $links[0] ?? $url;
        } else {
            $testUrl = $url;
        }

        $articleData = $scraper->scrapeArticle(
            $testUrl,
            $request->input('selector_title'),
            $request->input('selector_content'),
            $request->input('selector_image'),
            $request->input('selector_description')
        );

        return $response->setData([
            'links_found'   => count($links),
            'first_link'    => $links[0] ?? null,
            'title'         => $articleData['title'] ?? null,
            'description'   => $articleData['description'] ?? null,
            'images_found'  => count($articleData['images'] ?? []),
            'images'        => array_slice($articleData['images'] ?? [], 0, 3),
            'content_length' => strlen($articleData['content'] ?? ''),
            'status'        => $articleData ? 'success' : 'failed',
        ]);
    }

    /**
     * Xem logs của 1 source.
     */
    public function logs(Request $request, ScrapeSource $source): View
    {
        $this->pageTitle(__('scraper_logs_title', ['name' => $source->name]));

        $perPage = (int) $request->input('per_page', 30);
        if ($perPage < 5 || $perPage > 200) {
            $perPage = 30;
        }

        $logs = $source->logs()
            ->orderByDesc('scraped_at')
            ->paginate($perPage)
            ->withQueryString();

        return view('plugins/mer::scraper.logs', compact('source', 'logs'));
    }
}
