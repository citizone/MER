<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Setting\Facades\Setting;
use Illuminate\Http\Request;

class SettingsController extends BaseController
{
    public function update(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        $validated = $request->validate([
            'api_enabled' => ['nullable'],
            'api_subdomain' => ['nullable', 'string', 'max:255'],
            'api_rate_limit' => ['nullable', 'integer', 'min:1'],
            'api_secret_key' => ['nullable', 'string', 'max:128'],
            'log_enabled' => ['nullable'],
            'log_retention_days' => ['nullable', 'integer', 'min:1'],
            'cors_allowed_origins' => ['nullable', 'string', 'max:500'],
            'cors_allowed_methods' => ['nullable', 'string', 'max:255'],
            'default_items_per_page' => ['nullable', 'integer', 'min:5', 'max:500'],
            'max_query_limit' => ['nullable', 'integer', 'min:10', 'max:5000'],
            'api_default_limit' => ['nullable', 'integer', 'min:1', 'max:500'],
            'api_max_limit' => ['nullable', 'integer', 'min:5', 'max:5000'],
            'affiliate_enabled' => ['nullable'],
            'fast_import_enabled' => ['nullable'],
            'scrape_content_enabled' => ['nullable'],
            'scrape_shopcom_enabled' => ['nullable'],
            'scrape_wifipro_enabled' => ['nullable'],
            'organize_categories_enabled' => ['nullable'],
            'organize_products_enabled' => ['nullable'],
            'deduplicate_collections_enabled' => ['nullable'],
        ]);

        // API & Core
        Setting::set('mer_api_enabled', $request->boolean('api_enabled', true));
        Setting::set('mer_api_v2_enabled', $request->boolean('api_enabled', true));
        Setting::set('mer_api_subdomain', $request->input('api_subdomain') ?: config('plugins.mer.general.api_subdomain'));
        Setting::set('mer_api_rate_limit', (int) $request->input('api_rate_limit', 60));
        Setting::set('mer_api_secret_key', $request->input('api_secret_key', ''));

        // Phân trang & Giới hạn truy vấn (Bảng Admin & API Engine)
        $defaultItems = (int) $request->input('default_items_per_page', 15);
        $maxQuery = (int) $request->input('max_query_limit', 200);
        Setting::set('mer_default_items_per_page', $defaultItems);
        Setting::set('mer_max_query_limit', $maxQuery);
        Setting::set('mer_api_default_limit', (int) $request->input('api_default_limit', $defaultItems));
        Setting::set('mer_api_max_limit', (int) $request->input('api_max_limit', $maxQuery));

        // Bật / tắt các module trong plugin MER
        Setting::set('mer_affiliate_enabled', $request->boolean('affiliate_enabled', true));
        Setting::set('mer_fast_import_enabled', $request->boolean('fast_import_enabled', true));
        Setting::set('mer_cron_scrape_content_enabled', $request->boolean('scrape_content_enabled', true));
        Setting::set('mer_cron_scrape_shopcom_enabled', $request->boolean('scrape_shopcom_enabled', true));
        Setting::set('mer_scrape_wifipro_enabled', $request->boolean('scrape_wifipro_enabled', true));
        Setting::set('mer_cron_organize_categories_enabled', $request->boolean('organize_categories_enabled', true));
        Setting::set('mer_cron_organize_products_enabled', $request->boolean('organize_products_enabled', true));
        Setting::set('mer_cron_deduplicate_collections_enabled', $request->boolean('deduplicate_collections_enabled', true));

        // Logs & CORS
        Setting::set('mer_log_enabled', $request->boolean('log_enabled', true));
        Setting::set('mer_log_retention_days', (int) $request->input('log_retention_days', 30));
        Setting::set('mer_cors_allowed_origins', $request->input('cors_allowed_origins') ?: '*');
        Setting::set('mer_cors_allowed_methods', $request->input('cors_allowed_methods') ?: 'GET, POST, PUT, DELETE, OPTIONS');

        Setting::save();

        return $response
            ->setMessage(trans('plugins/mer::mer.settings_saved_success'));
    }
}
