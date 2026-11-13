<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Facades\PageTitle;
use Botble\Base\Http\Controllers\BaseController;
use Botble\Base\Http\Responses\BaseHttpResponse;
use Botble\Ecommerce\Models\Product;
use Botble\Ecommerce\Models\ProductCategory;
use Illuminate\Contracts\View\View;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Log;

class ImportController extends BaseController
{
    public function index(): View
    {
        $this->pageTitle(trans('plugins/mer::mer.import_title'));

        $totalCategories = 0;
        $totalProducts = 0;
        $inStockProducts = 0;

        try {
            if (class_exists(ProductCategory::class)) {
                $totalCategories = (int) ProductCategory::query()->count();
            }
        } catch (\Throwable $e) {
            Log::warning('MER Import count categories error: ' . $e->getMessage());
        }

        try {
            if (class_exists(Product::class)) {
                $totalProducts = (int) Product::query()->count();
                $inStockProducts = (int) Product::query()->where('quantity', '>', 0)->count();
            }
        } catch (\Throwable $e) {
            Log::warning('MER Import count products error: ' . $e->getMessage());
        }

        return view('plugins/mer::import.index', compact(
            'totalCategories',
            'totalProducts',
            'inStockProducts'
        ));
    }

    public function run(Request $request, BaseHttpResponse $response): BaseHttpResponse
    {
        @set_time_limit(0);
        @ini_set('memory_limit', '-1');

        $action = $request->input('action');

        try {
            $output = '';

            switch ($action) {
                case 'import_categories':
                    $params = [];
                    if ($request->boolean('dump_db')) {
                        $params['--dump-db'] = true;
                    }
                    Artisan::call('mer:import-categories', $params);
                    $output = Artisan::output();
                    $message = trans('plugins/mer::mer.import_categories_success');
                    break;

                case 'scrape_shopcom':
                    $params = ['--force' => true];
                    Artisan::call('mer:scrape-shopcom', $params);
                    $output = Artisan::output();
                    $message = trans('plugins/mer::mer.import_shopcom_success');
                    break;

                case 'scrape_wifipro':
                    $params = ['--force' => true];
                    if ($request->boolean('sync_categories_only')) {
                        $params['--sync-categories-only'] = true;
                    }
                    $limit = (int) $request->input('limit', 50);
                    $params['--limit'] = $limit;

                    Artisan::call('mer:scrape-wifipro', $params);
                    $output = Artisan::output();
                    $message = trans('plugins/mer::mer.import_wifipro_success');
                    break;

                case 'sync_products':
                    $params = [];
                    if ($request->boolean('force_image')) {
                        $params['--force-image'] = true;
                    }
                    if ($request->boolean('all')) {
                        $params['--all'] = true;
                    }
                    Artisan::call('mer:sync-products', $params);
                    $output = Artisan::output();
                    $message = trans('plugins/mer::mer.sync_media_success');
                    break;

                case 'update_inventory':
                    $quantity = (int) $request->input('quantity', 1000000);
                    $status = $request->input('status', 'in_stock');
                    $params = [
                        '--quantity' => $quantity,
                        '--status' => $status,
                    ];
                    if ($request->boolean('backorder') || $status === 'on_backorder') {
                        $params['--backorder'] = true;
                    }
                    Artisan::call('mer:update-all-inventory', $params);
                    $output = Artisan::output();
                    $message = trans('plugins/mer::mer.sync_inventory_success', ['quantity' => $quantity]);
                    break;

                case 'fix_prices':
                    Artisan::call('mer:fix-prices', ['--force' => true]);
                    $output = Artisan::output();
                    $message = trans('plugins/mer::mer.fix_prices_success');
                    break;

                case 'clean_posts':
                    Artisan::call('mer:clean-posts', ['--force' => true]);
                    $output = Artisan::output();
                    $message = trans('plugins/mer::mer.clean_posts_success');
                    break;

                case 'optimize_speed':
                    $params = [];
                    if ($request->boolean('rebuild_thumbs')) {
                        $params['--rebuild-thumbs'] = true;
                    }
                    Artisan::call('mer:optimize-speed', $params);
                    $output = Artisan::output();
                    $message = trans('plugins/mer::mer.optimize_speed_success');
                    break;

                default:
                    return $response->setError()->setMessage(trans('plugins/mer::mer.invalid_action'));
            }

            return $response
                ->setData([
                    'output' => $output,
                    'action' => $action,
                ])
                ->setMessage($message);
        } catch (\Throwable $e) {
            Log::error("[MER Import Controller Error] action: {$action} - " . $e->getMessage(), [
                'trace' => $e->getTraceAsString(),
            ]);

            return $response->setError()->setMessage(trans('plugins/mer::mer.execution_error', ['msg' => $e->getMessage()]));
        }
    }
}
