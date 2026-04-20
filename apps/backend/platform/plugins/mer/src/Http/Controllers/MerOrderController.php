<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderLog;
use Botble\Mer\Models\MerOrderSetting;
use Botble\Mer\Models\MerProduct;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Services\AffiliateService;
use Illuminate\Http\Request;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;

class MerOrderController extends BaseController
{
    public function index()
    {
        $this->pageTitle('Order Dashboard');

        $todayStart = now()->startOfDay();
        $todayEnd = (clone $todayStart)->addDay();
        $monthStart = now()->startOfMonth();
        $monthEnd = (clone $monthStart)->addMonth();

        $summary = MerOrder::query()
            ->selectRaw('COUNT(*) as aggregate_total')
            ->selectRaw("SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as aggregate_pending")
            ->selectRaw("SUM(CASE WHEN status IN ('confirmed', 'processing', 'shipping') THEN 1 ELSE 0 END) as aggregate_processing")
            ->selectRaw("SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as aggregate_completed")
            ->selectRaw("SUM(CASE WHEN status = 'canceled' THEN 1 ELSE 0 END) as aggregate_canceled")
            ->selectRaw("SUM(CASE WHEN payment_status = 'unpaid' THEN 1 ELSE 0 END) as aggregate_unpaid")
            ->selectRaw('SUM(CASE WHEN created_at >= ? AND created_at < ? THEN total ELSE 0 END) as aggregate_revenue_today', [
                $todayStart,
                $todayEnd,
            ])
            ->selectRaw('SUM(CASE WHEN created_at >= ? AND created_at < ? THEN total ELSE 0 END) as aggregate_revenue_month', [
                $monthStart,
                $monthEnd,
            ])
            ->first();

        $stats = [
            'total' => (int) ($summary?->aggregate_total ?? 0),
            'pending' => (int) ($summary?->aggregate_pending ?? 0),
            'processing' => (int) ($summary?->aggregate_processing ?? 0),
            'completed' => (int) ($summary?->aggregate_completed ?? 0),
            'canceled' => (int) ($summary?->aggregate_canceled ?? 0),
            'unpaid' => (int) ($summary?->aggregate_unpaid ?? 0),
            'revenue_today' => (float) ($summary?->aggregate_revenue_today ?? 0),
            'revenue_month' => (float) ($summary?->aggregate_revenue_month ?? 0),
        ];

        return view('plugins/mer::orders.index', compact('stats'));
    }

    public function orders()
    {
        $this->pageTitle('Danh sách đơn hàng');

        return view('plugins/mer::orders.list');
    }

    public function edit(int $id)
    {
        $order = MerOrder::with(['items', 'customer'])->findOrFail($id);
        $products = MerProduct::orderBy('name')->get(['id', 'name', 'price']);
        $customers = MerCustomer::orderBy('first_name')->get(['id', 'first_name', 'last_name', 'phone_number', 'email', 'address']);
        return view('plugins/mer::orders.edit', compact('order', 'products', 'customers'));
    }

    public function update(Request $request, int $id, AffiliateService $affiliateService)
    {
        $order = MerOrder::with('items')->findOrFail($id);
        
        $validated = $request->validate([
            'customer_id' => 'required|exists:mer_customers,id',
            'customer_name' => 'required|string|max:255',
            'customer_phone' => 'required|string|max:20',
            'customer_email' => 'nullable|email',
            'shipping_address' => 'required|string',
            'shipping_fee' => 'required|numeric',
            'discount' => 'required|numeric|min:0',
            'status' => 'required|in:pending,confirmed,processing,shipping,completed,canceled',
            'payment_status' => 'required|in:unpaid,paid,refunded',
            'note' => 'nullable|string',
            'items' => 'required|array|min:1',
            'items.*.id' => 'nullable|integer|exists:mer_order_items,id',
            'items.*.product_id' => 'required|exists:mer_products,id',
            'items.*.product_name' => 'required|string',
            'items.*.qty' => 'required|integer|min:1',
            'items.*.price' => 'required|numeric|min:0',
        ]);

        // Calculate totals
        $subTotal = 0;
        foreach ($validated['items'] as $item) {
            $subTotal += $item['qty'] * $item['price'];
        }
        $total = $subTotal + $validated['shipping_fee'] - $validated['discount'];

        $oldStatus = $order->status;
        
        // Update order
        $order->update([
            'customer_id' => $validated['customer_id'],
            'customer_name' => $validated['customer_name'],
            'customer_phone' => $validated['customer_phone'],
            'customer_email' => $validated['customer_email'],
            'shipping_address' => $validated['shipping_address'],
            'shipping_fee' => $validated['shipping_fee'],
            'discount' => $validated['discount'],
            'sub_total' => $subTotal,
            'total' => $total,
            'status' => $validated['status'],
            'payment_status' => $validated['payment_status'],
            'note' => $validated['note'],
        ]);

        // Update items
        $existingItemIds = [];
        foreach ($validated['items'] as $itemData) {
            if (isset($itemData['id'])) {
                // Update existing
                $item = $order->items()->find($itemData['id']);
                if ($item) {
                    $item->update([
                        'product_id' => $itemData['product_id'],
                        'product_name' => $itemData['product_name'],
                        'qty' => $itemData['qty'],
                        'price' => $itemData['price'],
                        'sub_total' => $itemData['qty'] * $itemData['price'],
                    ]);
                    $existingItemIds[] = $item->id;
                }
            } else {
                // Create new
                $newItem = $order->items()->create([
                    'product_id' => $itemData['product_id'],
                    'product_name' => $itemData['product_name'],
                    'qty' => $itemData['qty'],
                    'price' => $itemData['price'],
                    'sub_total' => $itemData['qty'] * $itemData['price'],
                ]);
                $existingItemIds[] = $newItem->id;
            }
        }

        // Delete removed items
        $order->items()->whereNotIn('id', $existingItemIds)->delete();

        // Update timestamps
        if ($validated['status'] === 'confirmed' && !$order->confirmed_at) {
            $order->update(['confirmed_at' => now()]);
        }
        if ($validated['status'] === 'completed' && !$order->completed_at) {
            $order->update(['completed_at' => now()]);
        }
        if ($validated['status'] === 'canceled' && !$order->canceled_at) {
            $order->update(['canceled_at' => now()]);
        }

        // Log activity
        MerOrderLog::log($order->id, 'order_updated', 'success', "Order updated from {$oldStatus} to {$validated['status']}");

        $freshOrder = $affiliateService->syncOrderAffiliateMapping($order->fresh());

        if ($affiliateService->shouldProcessOrderCommission($freshOrder)) {
            $affiliateService->syncCommissionsForOrder($freshOrder);
        }

        if ($freshOrder->status === 'canceled' || $validated['payment_status'] === 'refunded') {
            $affiliateService->cancelCommissionsForOrder($freshOrder, 'Order updated from admin form caused commission cancellation.');
        }

        if ($request->input('submit') === 'save_exit') {
            return redirect()->route('mer-order-list.index')->with('success', 'Cập nhật đơn hàng thành công!');
        }

        return redirect()->route('mer-order-list.edit', $order->id)->with('success', 'Cập nhật đơn hàng thành công!');
    }

    public function reports(Request $request)
    {
        $period = (int) $request->get('period', 30);
        if (! in_array($period, [7, 30, 90, 365], true)) {
            $period = 30;
        }

        $startDate = now()->subDays($period)->startOfDay();

        $ordersInPeriod = MerOrder::query()
            ->where('created_at', '>=', $startDate);

        $dailyStats = MerOrder::select(
            DB::raw('DATE(created_at) as date'),
            DB::raw('COUNT(*) as total_orders'),
            DB::raw('SUM(total) as total_revenue')
        )
        ->where('created_at', '>=', $startDate)
        ->groupBy('date')
        ->orderBy('date')
        ->get();

        $stats = [
            'total' => MerOrder::count(),
            'new_in_period' => (clone $ordersInPeriod)->count(),
            'completed' => MerOrder::where('status', 'completed')->count(),
            'processing' => MerOrder::whereIn('status', ['confirmed', 'processing', 'shipping'])->count(),
            'canceled' => MerOrder::where('status', 'canceled')->count(),
            'pending' => MerOrder::where('status', 'pending')->count(),
            'shipping' => MerOrder::where('status', 'shipping')->count(),
            'revenue' => MerOrder::where('status', 'completed')->sum('total'),
            'period_revenue' => (clone $ordersInPeriod)->where('status', 'completed')->sum('total'),
            'average_order_value' => (float) ((clone $ordersInPeriod)->avg('total') ?: 0),
        ];

        $statusSummary = MerOrder::query()
            ->selectRaw('status, COUNT(*) as total, SUM(total) as revenue')
            ->where('created_at', '>=', $startDate)
            ->groupBy('status')
            ->orderByDesc('total')
            ->get();

        $paymentSummary = MerOrder::query()
            ->selectRaw('payment_status, COUNT(*) as total')
            ->where('created_at', '>=', $startDate)
            ->groupBy('payment_status')
            ->orderByDesc('total')
            ->get();

        $recentOrders = MerOrder::query()
            ->select([
                'id',
                'order_code',
                'customer_name',
                'status',
                'payment_status',
                'total',
                'created_at',
            ])
            ->orderByDesc('created_at')
            ->limit(8)
            ->get();

        return view('plugins/mer::orders.reports', compact(
            'dailyStats',
            'stats',
            'statusSummary',
            'paymentSummary',
            'recentOrders',
            'period'
        ));
    }

    public function logs(Request $request)
    {
        $this->pageTitle('Order Activity Logs');

        $action = trim((string) $request->input('action', ''));
        $status = trim((string) $request->input('status', ''));
        $search = trim((string) $request->input('search', ''));
        $dateFrom = $request->input('date_from');
        $dateTo = $request->input('date_to');

        $query = MerOrderLog::query()
            ->with('order:id,order_code,customer_name,status,payment_status')
            ->orderByDesc('created_at');

        if ($action !== '') {
            $query->where('action', $action);
        }

        if ($status !== '') {
            $query->where('status', $status);
        }

        if ($dateFrom) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }

        if ($dateTo) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        if ($search !== '') {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('message', 'like', '%' . $search . '%')
                    ->orWhere('action', 'like', '%' . $search . '%')
                    ->orWhere('ip_address', 'like', '%' . $search . '%')
                    ->orWhereHas('order', function (Builder $orderQuery) use ($search): void {
                        $orderQuery
                            ->where('order_code', 'like', '%' . $search . '%')
                            ->orWhere('customer_name', 'like', '%' . $search . '%')
                            ->orWhere('customer_phone', 'like', '%' . $search . '%');
                    });
            });
        }

        $totalLogs = (clone $query)->count();
        $perPage = $this->resolvePerPage($request, $totalLogs);
        $logs = $query->paginate($perPage)->withQueryString();

        $actions = MerOrderLog::query()
            ->select('action')
            ->distinct()
            ->orderBy('action')
            ->pluck('action');

        $merPage = [
            'title' => 'Order Activity Logs',
            'subtitle' => 'Giám sát vòng đời đơn hàng, theo dõi thao tác trạng thái và điều tra sự cố vận hành theo thời gian.',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Sales Orders'],
                ['label' => 'Order Activity Logs'],
            ],
            'stats' => [
                [
                    'label' => 'Total logs',
                    'value' => number_format((int) MerOrderLog::query()->count()),
                    'icon' => 'ti ti-history',
                    'tone' => 'primary',
                ],
                [
                    'label' => 'Success',
                    'value' => number_format((int) MerOrderLog::query()->where('status', 'success')->count()),
                    'icon' => 'ti ti-circle-check',
                    'tone' => 'success',
                ],
                [
                    'label' => 'Warnings',
                    'value' => number_format((int) MerOrderLog::query()->where('status', 'warning')->count()),
                    'icon' => 'ti ti-alert-triangle',
                    'tone' => 'warning',
                ],
                [
                    'label' => 'Errors',
                    'value' => number_format((int) MerOrderLog::query()->where('status', 'error')->count()),
                    'icon' => 'ti ti-alert-circle',
                    'tone' => 'danger',
                ],
            ],
            'filter_title' => 'Order log filters',
            'filter_hint' => 'Lọc theo action, trạng thái log và từ khóa order/customer để truy vết chính xác.',
        ];

        return view('plugins/mer::orders.logs', compact('logs', 'actions', 'totalLogs', 'merPage'));
    }

    public function settings()
    {
        $this->pageTitle('Order Settings');

        $settings = MerOrderSetting::query()
            ->pluck('value', 'key')
            ->toArray();

        $defaults = [
            'default_shipping_fee' => 20000,
            'free_shipping_threshold' => 500000,
            'table_default_per_page' => 10,
            'table_available_per_page' => [10, 20, 30, 50, 100, 'all'],
            'page_title' => 'Orders Management',
            'page_meta_title' => 'Orders - Admin',
            'page_meta_description' => 'Quản lý và theo dõi đơn hàng từ hệ thống API',
            'auto_sync_api' => true,
            'show_order_logs' => true,
        ];

        $resolved = [];
        foreach ($defaults as $key => $defaultValue) {
            $resolved[$key] = array_key_exists($key, $settings) ? $settings[$key] : $defaultValue;
        }

        return view('plugins/mer::orders.settings', [
            'settings' => $resolved,
            'orderApiEndpoint' => url('/api/v1/mer/orders'),
            'orderLogApiEndpoint' => url('/api/v1/mer/order-logs'),
            'orderSettingApiEndpoint' => url('/api/v1/mer/order-settings'),
        ]);
    }

    public function updateSettings(Request $request)
    {
        $validated = $request->validate([
            'default_shipping_fee' => 'required|numeric|min:0',
            'free_shipping_threshold' => 'required|numeric|min:0',
            'table_default_per_page' => 'required|integer|min:10|max:500',
            'table_available_per_page' => 'required|string|max:255',
            'page_title' => 'required|string|max:255',
            'page_meta_title' => 'nullable|string|max:255',
            'page_meta_description' => 'nullable|string|max:1000',
            'auto_sync_api' => 'nullable|boolean',
            'show_order_logs' => 'nullable|boolean',
        ]);

        $perPageValues = collect(explode(',', (string) $validated['table_available_per_page']))
            ->map(static function (string $value): string {
                return trim($value);
            })
            ->filter()
            ->map(static function (string $value): string|int {
                return strtolower($value) === 'all' ? 'all' : (int) $value;
            })
            ->filter(static function (string|int $value): bool {
                if ($value === 'all') {
                    return true;
                }

                return is_int($value) && $value > 0;
            })
            ->unique()
            ->values()
            ->all();

        if (! in_array((int) $validated['table_default_per_page'], array_filter($perPageValues, 'is_int'), true)) {
            $perPageValues[] = (int) $validated['table_default_per_page'];
        }

        $payload = [
            'default_shipping_fee' => (float) $validated['default_shipping_fee'],
            'free_shipping_threshold' => (float) $validated['free_shipping_threshold'],
            'table_default_per_page' => (int) $validated['table_default_per_page'],
            'table_available_per_page' => $perPageValues,
            'page_title' => (string) $validated['page_title'],
            'page_meta_title' => (string) ($validated['page_meta_title'] ?? ''),
            'page_meta_description' => (string) ($validated['page_meta_description'] ?? ''),
            'auto_sync_api' => (bool) ($validated['auto_sync_api'] ?? false),
            'show_order_logs' => (bool) ($validated['show_order_logs'] ?? false),
        ];

        foreach ($payload as $key => $value) {
            MerOrderSetting::set($key, $value, 'Order setting: ' . $key);
        }

        MerOrderLog::log(
            null,
            'order_settings_updated',
            'success',
            'Order settings updated from admin screen.',
            ['keys' => array_keys($payload)]
        );

        return redirect()->route('mer-order-settings.index')->with('success', 'Order settings updated successfully');
    }

    public function destroy(int $id)
    {
        $order = MerOrder::query()->findOrFail($id);
        $orderCode = (string) $order->order_code;

        $order->delete();

        MerOrderLog::log(null, 'order_deleted', 'warning', 'Order deleted from admin table: ' . $orderCode);

        return $this
            ->httpResponse()
            ->setMessage('Xóa đơn hàng thành công.');
    }

    protected function resolvePerPage(Request $request, int $total, int $default = 10, int $max = 500): int
    {
        $raw = strtolower(trim((string) $request->input('per_page', $default)));

        if ($raw === 'all') {
            return max(1, $total);
        }

        $perPage = (int) $raw;

        if ($perPage <= 0) {
            return $default;
        }

        return min($perPage, $max);
    }
}
