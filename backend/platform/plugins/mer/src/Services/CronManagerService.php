<?php

namespace Botble\Mer\Services;

use Botble\Mer\Models\ScrapeSource;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Facades\Log;

class CronManagerService
{
    public function __construct(
        protected BackgroundProcessService $backgroundProcessService
    ) {
    }

    /**
     * Danh sách định nghĩa toàn bộ Cron Jobs của Plugin MER
     */
    public function getConfigs(): array
    {
        return [
            [
                'id'               => 'shopcom',
                'name'             => __('cron_shopcom_title'),
                'command'          => 'mer:scrape-shopcom',
                'enabled_key'      => 'mer_scrape_shopcom_enabled',
                'interval_key'     => 'mer_scrape_shopcom_interval',
                'description'      => __('cron_shopcom_desc'),
                'default_interval' => 'hourly',
                'icon'             => 'ti ti-download',
            ],
            [
                'id'               => 'wifipro',
                'name'             => __('cron_wifipro_title'),
                'command'          => 'mer:scrape-wifipro',
                'enabled_key'      => 'mer_scrape_wifipro_enabled',
                'interval_key'     => 'mer_scrape_wifipro_interval',
                'description'      => __('cron_wifipro_desc'),
                'default_interval' => 'hourly',
                'icon'             => 'ti ti-wifi',
            ],
            [
                'id'               => 'content_scraper',
                'name'             => __('cron_content_scraper_title'),
                'command'          => 'mer:scrape',
                'enabled_key'      => 'mer_cron_scrape_content_enabled',
                'interval_key'     => 'mer_cron_scrape_content_interval',
                'description'      => __('cron_content_scraper_desc'),
                'default_interval' => 'everyMinute',
                'icon'             => 'ti ti-spider',
            ],
            [
                'id'               => 'clean_posts',
                'name'             => __('cron_clean_posts_title'),
                'command'          => 'mer:clean-posts',
                'enabled_key'      => 'mer_cron_clean_posts_enabled',
                'interval_key'     => 'mer_cron_clean_posts_interval',
                'description'      => __('cron_clean_posts_desc'),
                'default_interval' => 'hourly',
                'icon'             => 'ti ti-trash',
            ],
            [
                'id'               => 'sync_products',
                'name'             => __('cron_sync_products_title'),
                'command'          => 'mer:sync-products',
                'enabled_key'      => 'mer_cron_sync_products_enabled',
                'interval_key'     => 'mer_cron_sync_products_interval',
                'description'      => __('cron_sync_products_desc'),
                'default_interval' => 'daily',
                'icon'             => 'ti ti-refresh',
            ],
            [
                'id'               => 'optimize_speed',
                'name'             => __('cron_optimize_speed_title'),
                'command'          => 'mer:optimize-speed',
                'enabled_key'      => 'mer_cron_optimize_speed_enabled',
                'interval_key'     => 'mer_cron_optimize_speed_interval',
                'description'      => __('cron_optimize_speed_desc'),
                'default_interval' => 'weekly',
                'icon'             => 'ti ti-bolt',
            ],
            [
                'id'               => 'organize_categories',
                'name'             => __('cron_organize_categories_title'),
                'command'          => 'mer:organize-categories',
                'enabled_key'      => 'mer_cron_organize_categories_enabled',
                'interval_key'     => 'mer_cron_organize_categories_interval',
                'description'      => __('cron_organize_categories_desc'),
                'default_interval' => 'daily',
                'icon'             => 'ti ti-category',
            ],
            [
                'id'               => 'organize_products',
                'name'             => __('cron_organize_products_title'),
                'command'          => 'mer:organize-products',
                'enabled_key'      => 'mer_cron_organize_products_enabled',
                'interval_key'     => 'mer_cron_organize_products_interval',
                'description'      => __('cron_organize_products_desc'),
                'default_interval' => 'daily',
                'icon'             => 'ti ti-package',
            ],
            [
                'id'               => 'deduplicate_collections',
                'name'             => __('cron_deduplicate_collections_title'),
                'command'          => 'mer:deduplicate-collections',
                'enabled_key'      => 'mer_cron_deduplicate_collections_enabled',
                'interval_key'     => 'mer_cron_deduplicate_collections_interval',
                'description'      => __('cron_deduplicate_collections_desc'),
                'default_interval' => 'daily',
                'icon'             => 'ti ti-folders',
            ],
            [
                'id'               => 'comprehensive_organize',
                'name'             => __('cron_comprehensive_organize_title'),
                'command'          => 'mer:comprehensive-organize',
                'enabled_key'      => 'mer_cron_comprehensive_organize_enabled',
                'interval_key'     => 'mer_cron_comprehensive_organize_interval',
                'description'      => __('cron_comprehensive_organize_desc'),
                'default_interval' => 'daily',
                'icon'             => 'ti ti-wand',
            ],
        ];
    }

    /**
     * Danh sách tùy chọn chu kỳ chạy cron
     */
    public function getIntervalOptions(): array
    {
        return [
            'everyMinute'         => __('interval_every_minute'),
            'everyFiveMinutes'    => __('interval_every_5_minutes'),
            'everyFifteenMinutes' => __('interval_every_15_minutes'),
            'everyThirtyMinutes'  => __('interval_every_30_minutes'),
            'hourly'              => __('interval_hourly'),
            'everyTwoHours'       => __('interval_every_2_hours'),
            'everySixHours'       => __('interval_every_6_hours'),
            'twiceDaily'          => __('interval_twice_daily'),
            'daily'               => __('interval_daily'),
            'weekly'              => __('interval_weekly'),
        ];
    }

    /**
     * Lấy chi tiết một cron job theo ID
     */
    public function getJobById(string $id): ?array
    {
        foreach ($this->getConfigs() as $job) {
            if ($job['id'] === $id) {
                return $job;
            }
        }

        return null;
    }

    /**
     * Kích hoạt chạy một cron job (chạy ngầm hoặc chạy đồng bộ)
     */
    public function runJob(string $id, bool $background = true): array
    {
        $job = $this->getJobById($id);
        if (! $job) {
            return [
                'success' => false,
                'message' => trans('plugins/mer::mer.cron_job_not_found'),
            ];
        }

        $logFile = storage_path("logs/cron_{$id}.log");

        if ($background) {
            $cmd = $job['command'];
            $this->backgroundProcessService->launchCommand($cmd, $logFile);

            return [
                'success'  => true,
                'message'  => trans('plugins/mer::mer.cron_job_triggered_success', ['name' => $job['name']]),
                'log_file' => $logFile,
            ];
        }

        try {
            @set_time_limit(0);
            Artisan::call($job['command'], ['--force' => true]);
            $output = Artisan::output();

            return [
                'success' => true,
                'message' => trans('plugins/mer::mer.cron_job_completed', ['name' => $job['name']]),
                'output'  => $output,
            ];
        } catch (\Throwable $e) {
            Log::error("[CronManagerService] Lỗi chạy {$id}: " . $e->getMessage());

            return [
                'success' => false,
                'message' => trans('plugins/mer::mer.error') . ': ' . $e->getMessage(),
            ];
        }
    }

    /**
     * Lấy nội dung file log của cron job
     */
    public function getLog(string $id, int $lines = 100): string
    {
        $logFile = storage_path("logs/cron_{$id}.log");
        if (! File::exists($logFile)) {
            return trans('plugins/mer::mer.cron_job_no_log');
        }

        $content = File::get($logFile);
        $allLines = explode("\n", $content);
        if (count($allLines) > $lines) {
            $slice = array_slice($allLines, -$lines);
            return implode("\n", $slice);
        }

        return $content;
    }
}
