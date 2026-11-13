<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Facades\PageTitle;
use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Ecommerce\Models\Product;
use Botble\Ecommerce\Models\ProductCategory;
use Botble\Mer\Traits\LaunchesBackgroundProcess;
use Botble\Setting\Supports\SettingStore;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;

class ScrapeWifiproController extends BaseController
{
    use LaunchesBackgroundProcess;

    public function index(): View
    {
        PageTitle::setTitle(trans('plugins/mer::mer.scrape_wifipro_title'));

        $totalWifiproProducts = Product::query()
            ->where('sku', 'LIKE', 'LKAM-WF-%')
            ->orWhere('name', 'LIKE', '%tại Linh Kiện Anh Mập!%')
            ->count();

        $latestProducts = Product::query()
            ->where('sku', 'LIKE', 'LKAM-WF-%')
            ->orderByDesc('id')
            ->take(10)
            ->get();

        return view('plugins/mer::scrape-wifipro', compact('totalWifiproProducts', 'latestProducts'));
    }

    public function update(Request $request, BaseHttpResponse $response, SettingStore $settingStore): BaseHttpResponse
    {
        $settingStore
            ->set('mer_scrape_wifipro_enabled', (int) $request->input('mer_scrape_wifipro_enabled', 0))
            ->set('mer_scrape_wifipro_interval', $request->input('mer_scrape_wifipro_interval', 'hourly'))
            ->set('mer_scrape_wifipro_limit', (int) $request->input('mer_scrape_wifipro_limit', 0))
            ->set('mer_scrape_auto_inventory', (int) $request->input('mer_scrape_auto_inventory', 1))
            ->set('mer_scrape_auto_collection', (int) $request->input('mer_scrape_auto_collection', 1))
            ->set('mer_scrape_auto_tags', (int) $request->input('mer_scrape_auto_tags', 1))
            ->set('mer_scrape_auto_labels', (int) $request->input('mer_scrape_auto_labels', 1))
            ->save();

        return $response
            ->setPreviousUrl(route('mer.scrape-wifipro.index'))
            ->setMessage(trans('core/base::notices.update_success_message'));
    }

    public function runNow(Request $request, BaseHttpResponse $response)
    {
        $limit = (int) $request->input('limit', setting('mer_scrape_wifipro_limit', 0));
        if ($limit < 0) {
            $limit = 0;
        }

        $params = ['--force' => true];
        if ($limit > 0) {
            $params['--limit'] = $limit;
        }

        $limitMsg = $limit > 0
            ? trans('plugins/mer::mer.scrape_limit_sp', ['limit' => $limit])
            : trans('plugins/mer::mer.scrape_all_sp');

        return $this->executeArtisanCommand(
            $request,
            $response,
            'mer:scrape-wifipro',
            $params,
            'wifipro_scraper.log',
            trans('plugins/mer::mer.scrape_wifipro_started_msg', ['limit' => $limitMsg])
        );
    }

    public function syncCategories(Request $request, BaseHttpResponse $response)
    {
        return $this->executeArtisanCommand(
            $request,
            $response,
            'mer:scrape-wifipro',
            ['--force' => true, '--sync-categories-only' => true],
            'wifipro_scraper.log',
            trans('plugins/mer::mer.scrape_wifipro_sync_cat_success')
        );
    }

    /**
     * API đọc file log realtime của tiến trình cào Wifipro
     */
    public function getLog(): \Illuminate\Http\JsonResponse
    {
        $logFile = storage_path('logs/wifipro_scraper.log');
        if (! file_exists($logFile)) {
            return response()->json([
                'error' => false,
                'content' => trans('plugins/mer::mer.scrape_wifipro_no_logs'),
            ]);
        }

        $content = @file_get_contents($logFile);
        if (empty($content)) {
            return response()->json([
                'error' => false,
                'content' => trans('plugins/mer::mer.scrape_wifipro_starting'),
            ]);
        }

        $lines = explode("\n", trim($content));
        $tail = array_slice($lines, -80);

        return response()->json([
            'error' => false,
            'content' => implode("\n", $tail),
        ]);
    }
}

