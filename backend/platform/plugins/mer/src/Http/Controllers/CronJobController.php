<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Facades\PageTitle;
use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Mer\Models\ScrapeSource;
use Botble\Mer\Services\CronManagerService;
use Botble\Mer\Traits\LaunchesBackgroundProcess;
use Botble\Setting\Supports\SettingStore;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Log;

class CronJobController extends BaseController
{
    use LaunchesBackgroundProcess;

    public function __construct(
        protected CronManagerService $cronManager
    ) {
    }

    protected function getCronJobConfigs(): array
    {
        return $this->cronManager->getConfigs();
    }

    protected function getIntervalOptions(): array
    {
        return $this->cronManager->getIntervalOptions();
    }

    public function index(Request $request): View
    {
        PageTitle::setTitle(trans('plugins/mer::mer.cron_title'));

        $cronJobs        = $this->getCronJobConfigs();
        $intervalOptions = $this->getIntervalOptions();

        // Content scraper sources
        $perPage = (int) $request->input('sources_per_page', 10);
        if ($perPage < 5 || $perPage > 100) {
            $perPage = 10;
        }
        $scraperSources = ScrapeSource::withCount(['logs as total_scraped' => fn($q) => $q->where('status', 'success')])
            ->orderByDesc('is_active')
            ->orderByDesc('created_at')
            ->paginate($perPage, ['*'], 'sources_page')
            ->withQueryString();

        $categories = \Botble\Blog\Models\Category::where('status', 'published')->orderBy('name')->get();

        $artisanPath      = base_path('artisan');
        $phpBinary        = PHP_BINARY ?: 'php';
        $cronCommandLinux = '* * * * * cd ' . base_path() . " && {$phpBinary} artisan schedule:run >> /dev/null 2>&1";
        $cronCommandWindows = "schtasks /create /tn \"MER_Cron\" /tr \"{$phpBinary} {$artisanPath} schedule:run\" /sc minute /mo 1";

        $totalWifiproProducts = \Botble\Ecommerce\Models\Product::query()
            ->where('sku', 'LIKE', 'LKAM-WF-%')
            ->orWhere('name', 'LIKE', '%tại Linh Kiện Anh Mập!%')
            ->count();

        $latestWifiproProducts = \Botble\Ecommerce\Models\Product::query()
            ->where('sku', 'LIKE', 'LKAM-WF-%')
            ->orderByDesc('id')
            ->take(10)
            ->get();

        $totalShopcomProducts = \Botble\Ecommerce\Models\Product::query()
            ->where('sku', 'LIKE', 'LKAM-SC-%')
            ->orWhere('sku', 'LIKE', 'SC-%')
            ->count();

        $latestShopcomProducts = \Botble\Ecommerce\Models\Product::query()
            ->where('sku', 'LIKE', 'LKAM-SC-%')
            ->orWhere('sku', 'LIKE', 'SC-%')
            ->orderByDesc('id')
            ->take(10)
            ->get();

        $activeTab = $request->input('tab', 'overview');

        return view('plugins/mer::cron.index', compact(
            'cronJobs',
            'intervalOptions',
            'cronCommandLinux',
            'cronCommandWindows',
            'scraperSources',
            'categories',
            'totalWifiproProducts',
            'latestWifiproProducts',
            'totalShopcomProducts',
            'latestShopcomProducts',
            'activeTab'
        ));
    }

    /**
     * Toggle bật/tắt 1 scraper source từ trang Cron.
     */
    public function toggleSource(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $source = ScrapeSource::findOrFail($request->input('id'));
        $source->update(['is_active' => ! $source->is_active]);

        $status = $source->is_active ? __('cron_source_enabled') : __('cron_source_disabled');

        return $response->setMessage(__('cron_source_toggle_success', ['name' => $source->name, 'status' => $status]));
    }

    /**
     * Chạy scrape ngay 1 source từ trang Cron (dùng background process).
     */
    public function runSource(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $source = ScrapeSource::findOrFail($request->input('id'));
        $logFileName = 'mer_cron_source_' . $source->id . '.log';
        $logPath = storage_path('logs/' . $logFileName);

        @file_put_contents(
            $logPath,
            '[' . date('Y-m-d H:i:s') . "] " . __('cron_source_run_started', ['name' => $source->name]) . "\n----\n"
        );

        return $this->executeArtisanCommand(
            $request,
            $response,
            'mer:scrape',
            ['--source' => $source->id, '--force' => true],
            $logFileName,
            __('cron_source_run_success', ['name' => $source->name])
        );
    }

    /**
     * Xem log của 1 scraper source từ trang Cron.
     */
    public function getSourceLog(Request $request): \Illuminate\Http\JsonResponse
    {
        $sourceId = (int) $request->input('id');
        $logFile  = storage_path('logs/mer_cron_source_' . $sourceId . '.log');

        if (! file_exists($logFile)) {
            return response()->json([
                'error'      => false,
                'content'    => __('cron_log_preparing'),
                'is_running' => true,
            ]);
        }

        $content   = (string) @file_get_contents($logFile);
        $isRunning = ! $this->isLogCompleted($content);

        return response()->json([
            'error'      => false,
            'content'    => $content ?: __('cron_log_starting'),
            'is_running' => $isRunning,
        ]);
    }

    public function update(Request $request, BaseHttpResponse $response, SettingStore $settingStore): BaseHttpResponse
    {
        $settingStore
            ->set('mer_scrape_shopcom_enabled',           $request->input('mer_scrape_shopcom_enabled', 0))
            ->set('mer_scrape_shopcom_interval',           $request->input('mer_scrape_shopcom_interval', 'hourly'))
            ->set('mer_scrape_auto_brand',                 $request->input('mer_scrape_auto_brand', 0))
            ->set('mer_scrape_auto_collection',            $request->input('mer_scrape_auto_collection', 0))
            ->set('mer_scrape_auto_tags',                  $request->input('mer_scrape_auto_tags', 0))
            ->set('mer_scrape_auto_labels',                $request->input('mer_scrape_auto_labels', 0))
            ->set('mer_scrape_auto_inventory',             $request->input('mer_scrape_auto_inventory', 0))
            ->set('mer_scrape_wifipro_enabled',            (int) $request->input('mer_scrape_wifipro_enabled', 0))
            ->set('mer_scrape_wifipro_interval',           $request->input('mer_scrape_wifipro_interval', 'hourly'))
            ->set('mer_cron_scrape_content_enabled',       $request->input('mer_cron_scrape_content_enabled', 0))
            ->set('mer_cron_scrape_content_interval',      $request->input('mer_cron_scrape_content_interval', 'everyMinute'))
            ->set('mer_cron_clean_posts_enabled',          $request->input('mer_cron_clean_posts_enabled', 0))
            ->set('mer_cron_clean_posts_interval',         $request->input('mer_cron_clean_posts_interval', 'hourly'))
            ->set('mer_cron_sync_products_enabled',        $request->input('mer_cron_sync_products_enabled', 0))
            ->set('mer_cron_sync_products_interval',       $request->input('mer_cron_sync_products_interval', 'daily'))
            ->set('mer_cron_optimize_speed_enabled',       $request->input('mer_cron_optimize_speed_enabled', 0))
            ->set('mer_cron_optimize_speed_interval',      $request->input('mer_cron_optimize_speed_interval', 'weekly'))
            ->set('mer_cron_organize_categories_enabled',  $request->input('mer_cron_organize_categories_enabled', 0))
            ->set('mer_cron_organize_categories_interval', $request->input('mer_cron_organize_categories_interval', 'daily'))
            ->set('mer_cron_organize_products_enabled',    $request->input('mer_cron_organize_products_enabled', 0))
            ->set('mer_cron_organize_products_interval',   $request->input('mer_cron_organize_products_interval', 'daily'))
            ->set('mer_cron_deduplicate_collections_enabled',  $request->input('mer_cron_deduplicate_collections_enabled', 0))
            ->set('mer_cron_deduplicate_collections_interval', $request->input('mer_cron_deduplicate_collections_interval', 'daily'))
            ->set('mer_cron_comprehensive_organize_enabled',   $request->input('mer_cron_comprehensive_organize_enabled', 0))
            ->set('mer_cron_comprehensive_organize_interval',  $request->input('mer_cron_comprehensive_organize_interval', 'daily'))
            ->save();

        return $response
            ->setPreviousUrl(route('mer.cron.index'))
            ->setMessage(trans('core/base::notices.update_success_message'));
    }

    public function run(Request $request, BaseHttpResponse $response): BaseHttpResponse|\Illuminate\Http\JsonResponse
    {
        $jobId = (string) $request->input('job_id');

        // Build runtime config from getCronJobConfigs
        $jobConfigs = [];
        foreach ($this->getCronJobConfigs() as $job) {
            $jobConfigs[$job['id']] = [
                'command' => $job['command'],
                'params'  => in_array($job['id'], ['shopcom', 'wifipro', 'content_scraper', 'clean_posts', 'organize_products', 'comprehensive_organize'])
                    ? ['--force' => true] : [],
                'title'   => $job['name'],
            ];
        }

        if (! isset($jobConfigs[$jobId])) {
            if ($request->ajax() || $request->expectsJson()) {
                return response()->json(['error' => true, 'message' => __('cron_job_not_found')], 400);
            }

            return $response->setError()->setMessage(__('cron_job_not_found'));
        }

        $config      = $jobConfigs[$jobId];
        $logFileName = "mer_cron_{$jobId}.log";
        $logPath     = storage_path("logs/{$logFileName}");

        @file_put_contents(
            $logPath,
            '[' . date('Y-m-d H:i:s') . "] " . __('cron_job_run_started', ['title' => $config['title']]) . "\n----\n"
        );

        return $this->executeArtisanCommand(
            $request,
            $response,
            $config['command'],
            $config['params'],
            $logFileName,
            __('cron_job_run_success', ['title' => $config['title']])
        );
    }

    public function getLog(Request $request): \Illuminate\Http\JsonResponse
    {
        $jobId   = (string) $request->input('job_id', 'organize_products');
        $logFile = storage_path("logs/mer_cron_{$jobId}.log");

        if (! file_exists($logFile)) {
            return response()->json([
                'error'      => false,
                'content'    => __('cron_log_preparing'),
                'is_running' => true,
            ]);
        }

        $content   = (string) @file_get_contents($logFile);
        $isRunning = ! $this->isLogCompleted($content);

        return response()->json([
            'error'      => false,
            'content'    => $content ?: __('cron_log_starting'),
            'is_running' => $isRunning,
        ]);
    }

    /**
     * Kiểm tra log đã hoàn tất chưa dựa trên các marker chuẩn.
     */
    protected function isLogCompleted(string $content): bool
    {
        $completionMarkers = [
            'COMPLETED', 'DONE', 'Command completed',
            'HOÀN THÀNH', 'HOÀN TẤT',
            '🎉', '✅',
        ];
        $errorMarkers = [
            'FATAL ERROR', 'Lỗi nghiêm trọng', 'CRITICAL',
        ];

        foreach (array_merge($completionMarkers, $errorMarkers) as $marker) {
            if (str_contains($content, $marker)) {
                return true;
            }
        }

        return false;
    }
}
