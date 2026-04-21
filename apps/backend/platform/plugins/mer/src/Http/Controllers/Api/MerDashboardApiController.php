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
        $now = Carbon::now();
        $lastMonth = $now->copy()->subMonth();

        $currentRevenue = MerOrder::where('status', 'completed')
            ->whereMonth('created_at', $now->month)
            ->sum('total');

        $lastMonthRevenue = MerOrder::where('status', 'completed')
            ->whereMonth('created_at', $lastMonth->month)
            ->sum('total');

        $currentOrders = MerOrder::whereMonth('created_at', $now->month)->count();
        $lastMonthOrders = MerOrder::whereMonth('created_at', $lastMonth->month)->count();

        $currentCustomers = MerCustomer::whereMonth('created_at', $now->month)->count();
        $lastMonthCustomers = MerCustomer::whereMonth('created_at', $lastMonth->month)->count();

        $totalProducts = MerProduct::count();
        $lastMonthProducts = MerProduct::whereMonth('created_at', $lastMonth->month)->count();

        return $this->success([
            'total_revenue' => $currentRevenue,
            'total_orders' => MerOrder::count(),
            'total_customers' => MerCustomer::count(),
            'total_products' => $totalProducts,
            'revenue_change' => $lastMonthRevenue > 0 ? (($currentRevenue - $lastMonthRevenue) / $lastMonthRevenue) * 100 : 0,
            'orders_change' => $lastMonthOrders > 0 ? (($currentOrders - $lastMonthOrders) / $lastMonthOrders) * 100 : 0,
            'customers_change' => $lastMonthCustomers > 0 ? (($currentCustomers - $lastMonthCustomers) / $lastMonthCustomers) * 100 : 0,
            'products_change' => $lastMonthProducts > 0 ? (($totalProducts - $lastMonthProducts) / $lastMonthProducts) * 100 : 0,
        ]);
    }

    public function revenueChart(Request $request): JsonResponse
    {
        $period = $request->get('period', 'month');
        $now = Carbon::now();

        switch ($period) {
            case 'week':
                $startDate = $now->copy()->subDays(7);
                $format = 'Y-m-d';
                $groupBy = DB::raw('DATE(created_at)');
                break;
            case 'year':
                $startDate = $now->copy()->subMonths(12);
                $format = 'Y-m';
                $groupBy = DB::raw('DATE_FORMAT(created_at, "%Y-%m")');
                break;
            default: // month
                $startDate = $now->copy()->subDays(30);
                $format = 'Y-m-d';
                $groupBy = DB::raw('DATE(created_at)');
                break;
        }

        $data = MerOrder::where('status', 'completed')
            ->where('created_at', '>=', $startDate)
            ->select($groupBy . ' as date', DB::raw('SUM(total) as revenue'))
            ->groupBy('date')
            ->orderBy('date')
            ->get();

        $labels = $data->pluck('date')->map(fn($date) => Carbon::parse($date)->format('d/m'))->toArray();
        $values = $data->pluck('revenue')->toArray();

        return $this->success([
            'labels' => $labels,
            'data' => $values,
        ]);
    }

    public function topProducts(Request $request): JsonResponse
    {
        $limit = $request->get('limit', 10);

        $products = DB::table('mer_order_items')
            ->join('mer_products', 'mer_order_items.product_id', '=', 'mer_products.id')
            ->select(
                'mer_products.id',
                'mer_products.name',
                'mer_products.image_url',
                DB::raw('SUM(mer_order_items.quantity) as sales'),
                DB::raw('SUM(mer_order_items.quantity * mer_order_items.price) as revenue')
            )
            ->groupBy('mer_products.id', 'mer_products.name', 'mer_products.image_url')
            ->orderBy('sales', 'desc')
            ->limit($limit)
            ->get();

        return $this->success($products);
    }

    public function recentOrders(Request $request): JsonResponse
    {
        $limit = $request->get('limit', 10);

        $orders = MerOrder::with('customer')
            ->orderBy('created_at', 'desc')
            ->limit($limit)
            ->get()
            ->map(function ($order) {
                return [
                    'id' => $order->id,
                    'order_number' => $order->order_number,
                    'customer_name' => $order->customer->name ?? 'Guest',
                    'total' => $order->total,
                    'status' => $order->status,
                    'created_at' => $order->created_at->toISOString(),
                ];
            });

        return $this->success($orders);
    }
}
