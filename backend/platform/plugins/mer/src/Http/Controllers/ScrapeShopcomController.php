<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Facades\PageTitle;
use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Mer\Traits\LaunchesBackgroundProcess;
use Botble\Setting\Supports\SettingStore;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;

class ScrapeShopcomController extends BaseController
{
    use LaunchesBackgroundProcess;

    public function index(): View
    {
        PageTitle::setTitle(trans('plugins/mer::mer.scrape_shopcom_title'));

        return view('plugins/mer::scrape-shopcom');
    }

    public function update(Request $request, BaseHttpResponse $response, SettingStore $settingStore)
    {
        $settingStore
            ->set('mer_scrape_shopcom_enabled', $request->input('mer_scrape_shopcom_enabled', 0))
            ->set('mer_scrape_shopcom_interval', $request->input('mer_scrape_shopcom_interval', 'hourly'))
            ->set('mer_scrape_auto_brand', $request->input('mer_scrape_auto_brand', 0))
            ->set('mer_scrape_auto_collection', $request->input('mer_scrape_auto_collection', 0))
            ->set('mer_scrape_auto_tags', $request->input('mer_scrape_auto_tags', 0))
            ->set('mer_scrape_auto_labels', $request->input('mer_scrape_auto_labels', 0))
            ->set('mer_scrape_auto_inventory', $request->input('mer_scrape_auto_inventory', 0))
            ->save();

        return $response
            ->setPreviousUrl(route('mer.scrape-shopcom.index'))
            ->setMessage(trans('core/base::notices.update_success_message'));
    }

    public function runNow(Request $request, BaseHttpResponse $response)
    {
        return $this->executeArtisanCommand(
            $request,
            $response,
            'mer:scrape-shopcom',
            ['--force' => true],
            'shopcom_scraper.log',
            trans('plugins/mer::mer.scrape_shopcom_started')
        );
    }

    public function syncExistingProducts(Request $request, BaseHttpResponse $response)
    {
        return $this->executeArtisanCommand(
            $request,
            $response,
            'mer:sync-products',
            [],
            'shopcom_sync.log',
            trans('plugins/mer::mer.sync_shopcom_all_success')
        );
    }

    public function fixPrices(Request $request, BaseHttpResponse $response)
    {
        return $this->executeArtisanCommand(
            $request,
            $response,
            'mer:fix-prices',
            ['--force' => true],
            'fix_prices.log',
            trans('plugins/mer::mer.normalize_shopcom_prices_success')
        );
    }

    public function updateAllInventory(Request $request, BaseHttpResponse $response)
    {
        $quantity = (int) $request->input('quantity', 1000000);
        $backorder = $request->boolean('backorder', false);

        $params = ['--quantity' => $quantity];
        if ($backorder) {
            $params['--backorder'] = true;
        }

        return $this->executeArtisanCommand(
            $request,
            $response,
            'mer:update-all-inventory',
            $params,
            'inventory_update.log',
            trans('plugins/mer::mer.update_inventory_shopcom_success')
        );
    }
}
