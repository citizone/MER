<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerProduct;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Carbon\Carbon;

class MerDashboardApiController extends BaseApiController
{
    public function stats(): JsonResponse
    {
        // Mock data for testing
        return response()->json([
            'success' => true,
            'data' => [
                'total_revenue' => 150000000,
                'total_orders' => 1250,
                'total_customers' => 850,
                'total_products' => 320,
                'revenue_change' => 15.5,
                'orders_change' => 12.3,
                'customers_change' => 8.7,
                'products_change' => 5.2
            ]
        ]);
    }

    public function revenueChart(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => [
                'labels' => ['01/04', '02/04', '03/04', '04/04', '05/04', '06/04', '07/04'],
                'data' => [5000000, 6500000, 5500000, 7200000, 6800000, 8100000, 7500000]
            ]
        ]);
    }

    public function topProducts(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => []
        ]);
    }

    public function recentOrders(Request $request): JsonResponse
    {
        return response()->json([
            'success' => true,
            'data' => []
        ]);
    }
}
