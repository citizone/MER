<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderItem;
use Botble\Mer\Models\MerProduct;
use Carbon\Carbon;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class MerDashboardApiController extends BaseApiController
{
    public function stats(): JsonResponse
    {
        $now = now();
        $currentStart = $now->copy()->subDays(30)->startOfDay();
        $previousStart = $currentStart->copy()->subDays(30);
        $previousEnd = $currentStart->copy()->subSecond();

        $totalRevenue = $this->baseCompletedOrPaidOrdersQuery()->sum('total');
        $totalOrders = MerOrder::query()->count();
        $totalCustomers = MerCustomer::query()->count();
        $totalProducts = MerProduct::query()->count();

        $currentRevenue = $this->baseCompletedOrPaidOrdersQuery()
            ->whereBetween('created_at', [$currentStart, $now])
            ->sum('total');
        $previousRevenue = $this->baseCompletedOrPaidOrdersQuery()
            ->whereBetween('created_at', [$previousStart, $previousEnd])
            ->sum('total');

        $currentOrders = MerOrder::query()->whereBetween('created_at', [$currentStart, $now])->count();
        $previousOrders = MerOrder::query()->whereBetween('created_at', [$previousStart, $previousEnd])->count();

        $currentCustomers = MerCustomer::query()->whereBetween('created_at', [$currentStart, $now])->count();
        $previousCustomers = MerCustomer::query()->whereBetween('created_at', [$previousStart, $previousEnd])->count();

        $currentProducts = MerProduct::query()->whereBetween('created_at', [$currentStart, $now])->count();
        $previousProducts = MerProduct::query()->whereBetween('created_at', [$previousStart, $previousEnd])->count();

        return $this->apiSuccessResponse([
            'total_revenue' => (float) $totalRevenue,
            'total_orders' => (int) $totalOrders,
            'total_customers' => (int) $totalCustomers,
            'total_products' => (int) $totalProducts,
            'revenue_change' => $this->calculatePercentageChange((float) $currentRevenue, (float) $previousRevenue),
            'orders_change' => $this->calculatePercentageChange((float) $currentOrders, (float) $previousOrders),
            'customers_change' => $this->calculatePercentageChange((float) $currentCustomers, (float) $previousCustomers),
            'products_change' => $this->calculatePercentageChange((float) $currentProducts, (float) $previousProducts),
        ], 'Dashboard stats retrieved successfully');
    }

    public function revenueChart(Request $request): JsonResponse
    {
        $period = strtolower((string) $request->input('period', 'month'));

        if (! in_array($period, ['week', 'month', 'year'], true)) {
            $period = 'month';
        }

        if ($period === 'year') {
            $start = now()->copy()->startOfMonth()->subMonths(11);
            $end = now()->copy()->endOfMonth();

            $records = $this->baseCompletedOrPaidOrdersQuery()
                ->whereBetween('created_at', [$start, $end])
                ->selectRaw("DATE_FORMAT(created_at, '%Y-%m') as bucket, SUM(total) as amount")
                ->groupBy('bucket')
                ->pluck('amount', 'bucket');

            $labels = [];
            $values = [];

            $cursor = $start->copy();
            while ($cursor->lte($end)) {
                $bucket = $cursor->format('Y-m');
                $labels[] = $cursor->format('m/Y');
                $values[] = (float) ($records[$bucket] ?? 0);
                $cursor->addMonth();
            }

            return $this->apiSuccessResponse([
                'labels' => $labels,
                'data' => $values,
            ], 'Revenue chart retrieved successfully');
        }

        $days = $period === 'week' ? 7 : 30;
        $start = now()->copy()->subDays($days - 1)->startOfDay();
        $end = now()->copy()->endOfDay();

        $records = $this->baseCompletedOrPaidOrdersQuery()
            ->whereBetween('created_at', [$start, $end])
            ->selectRaw('DATE(created_at) as bucket, SUM(total) as amount')
            ->groupBy('bucket')
            ->pluck('amount', 'bucket');

        $labels = [];
        $values = [];

        $cursor = $start->copy();
        while ($cursor->lte($end)) {
            $bucket = $cursor->toDateString();
            $labels[] = $cursor->format('d/m');
            $values[] = (float) ($records[$bucket] ?? 0);
            $cursor->addDay();
        }

        return $this->apiSuccessResponse([
            'labels' => $labels,
            'data' => $values,
        ], 'Revenue chart retrieved successfully');
    }

    public function topProducts(Request $request): JsonResponse
    {
        $limit = (int) $request->input('limit', 8);
        $limit = max(1, min(20, $limit));

        $rows = MerOrderItem::query()
            ->selectRaw('product_id, product_name, SUM(qty) as sales, SUM(sub_total) as revenue')
            ->whereHas('order', function (Builder $query): void {
                $query->where('status', '!=', 'canceled');
            })
            ->groupBy('product_id', 'product_name')
            ->orderByDesc('revenue')
            ->limit($limit)
            ->get();

        $productIds = $rows->pluck('product_id')
            ->filter(fn ($id) => is_numeric($id))
            ->map(fn ($id) => (int) $id)
            ->values()
            ->all();

        $products = MerProduct::query()
            ->whereIn('id', $productIds)
            ->get(['id', 'name', 'image'])
            ->keyBy('id');

        $data = $rows->map(function ($row, $index) use ($products): array {
            $productId = is_numeric($row->product_id) ? (int) $row->product_id : 0;
            $product = $productId > 0 ? $products->get($productId) : null;
            $name = trim((string) ($row->product_name ?: $product?->name));

            return [
                'id' => $productId > 0 ? $productId : ((int) $index + 1),
                'name' => $name !== '' ? $name : ('Product #' . ((int) $index + 1)),
                'sales' => (int) ($row->sales ?? 0),
                'revenue' => (float) ($row->revenue ?? 0),
                'image_url' => $this->resolveMediaUrl($product?->image),
            ];
        })->values();

        return $this->apiSuccessResponse($data, 'Top products retrieved successfully');
    }

    public function recentOrders(Request $request): JsonResponse
    {
        $limit = (int) $request->input('limit', 8);
        $limit = max(1, min(20, $limit));

        $data = MerOrder::query()
            ->latest('created_at')
            ->limit($limit)
            ->get(['id', 'order_code', 'customer_name', 'total', 'status', 'created_at'])
            ->map(fn (MerOrder $order): array => [
                'id' => (int) $order->id,
                'order_code' => (string) $order->order_code,
                'customer_name' => (string) ($order->customer_name ?: '-'),
                'total' => (float) ($order->total ?? 0),
                'status' => (string) ($order->status ?? 'pending'),
                'created_at' => optional($order->created_at)->toIso8601String(),
            ])
            ->values();

        return $this->apiSuccessResponse($data, 'Recent orders retrieved successfully');
    }

    protected function baseCompletedOrPaidOrdersQuery(): Builder
    {
        return MerOrder::query()->where(function (Builder $query): void {
            $query
                ->where('status', 'completed')
                ->orWhere('payment_status', 'paid');
        });
    }

    protected function calculatePercentageChange(float $current, float $previous): float
    {
        if ($previous <= 0) {
            return $current > 0 ? 100.0 : 0.0;
        }

        return round((($current - $previous) / $previous) * 100, 1);
    }

    protected function resolveMediaUrl(?string $rawValue): ?string
    {
        $value = trim((string) $rawValue);

        if ($value === '') {
            return null;
        }

        if (preg_match('/^https?:\/\//i', $value)) {
            return $value;
        }

        return url('/' . ltrim($value, '/'));
    }
}
