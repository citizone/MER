<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Models\MerPaymentMethod;
use Botble\Mer\Models\MerPaymentTransaction;
use Botble\Mer\Models\MerPaymentLog;
use Botble\Mer\Models\MerPaymentSetting;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;

class MerPaymentController extends BaseController
{
    public function index(): View
    {
        $this->pageTitle('Payment Management');

        $stats = [
            'total_transactions' => MerPaymentTransaction::count(),
            'completed_transactions' => MerPaymentTransaction::where('status', 'completed')->count(),
            'pending_transactions' => MerPaymentTransaction::where('status', 'pending')->count(),
            'total_amount' => MerPaymentTransaction::where('status', 'completed')->sum('amount'),
            'payment_methods' => MerPaymentMethod::where('is_enabled', true)->count(),
        ];

        return view('plugins/mer::payments.index', compact('stats'));
    }

    public function paymentMethods(Request $request): View
    {
        $this->pageTitle('Payment Methods');

        $query = MerPaymentMethod::query()
            ->orderBy('order')
            ->orderBy('name');

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('name', 'like', '%' . $search . '%')
                    ->orWhere('code', 'like', '%' . $search . '%')
                    ->orWhere('description', 'like', '%' . $search . '%');
            });
        }

        if ($status = trim((string) $request->input('status', ''))) {
            if ($status === 'enabled') {
                $query->where('is_enabled', true);
            }

            if ($status === 'disabled') {
                $query->where('is_enabled', false);
            }
        }

        if ($default = trim((string) $request->input('is_default', ''))) {
            $query->where('is_default', $default === '1');
        }

        $totalMethods = (clone $query)->count();
        $perPage = $this->resolvePerPage($request, $totalMethods);
        $methods = $query->paginate($perPage)->withQueryString();

        $merPage = [
            'title' => 'Payment Methods',
            'subtitle' => 'Chuẩn hóa cổng thanh toán đang bật, cấu hình mặc định và thứ tự hiển thị trong checkout.',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Payment Ops'],
                ['label' => 'Payment Methods'],
            ],
            'stats' => [
                [
                    'label' => 'Total methods',
                    'value' => number_format((int) MerPaymentMethod::query()->count()),
                    'icon' => 'ti ti-credit-card',
                    'tone' => 'primary',
                ],
                [
                    'label' => 'Enabled',
                    'value' => number_format((int) MerPaymentMethod::query()->where('is_enabled', true)->count()),
                    'icon' => 'ti ti-circle-check',
                    'tone' => 'success',
                ],
                [
                    'label' => 'Default',
                    'value' => number_format((int) MerPaymentMethod::query()->where('is_default', true)->count()),
                    'icon' => 'ti ti-star',
                    'tone' => 'info',
                ],
                [
                    'label' => 'Disabled',
                    'value' => number_format((int) MerPaymentMethod::query()->where('is_enabled', false)->count()),
                    'icon' => 'ti ti-ban',
                    'tone' => 'warning',
                ],
            ],
            'filter_title' => 'Method filters',
            'filter_hint' => 'Lọc theo trạng thái, mặc định và từ khóa để quản trị phương thức thanh toán nhanh hơn.',
        ];

        return view('plugins/mer::payments.methods', compact('methods', 'merPage', 'totalMethods'));
    }

    public function transactions(Request $request): View
    {
        $this->pageTitle('Payment Transactions');

        $query = MerPaymentTransaction::query()
            ->with('paymentMethod')
            ->orderByDesc('created_at');

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('order_code', 'like', '%' . $search . '%')
                    ->orWhere('transaction_id', 'like', '%' . $search . '%')
                    ->orWhere('currency', 'like', '%' . $search . '%')
                    ->orWhereHas('paymentMethod', function (Builder $methodQuery) use ($search): void {
                        $methodQuery
                            ->where('name', 'like', '%' . $search . '%')
                            ->orWhere('code', 'like', '%' . $search . '%');
                    });
            });
        }

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

        if ($request->filled('payment_method_id')) {
            $query->where('payment_method_id', (int) $request->input('payment_method_id'));
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $totalTransactions = (clone $query)->count();
        $perPage = $this->resolvePerPage($request, $totalTransactions);
        $transactions = $query->paginate($perPage)->withQueryString();

        $methods = MerPaymentMethod::query()
            ->orderBy('name')
            ->get(['id', 'name', 'code']);

        $merPage = [
            'title' => 'Payment Transactions',
            'subtitle' => 'Theo dõi luồng thanh toán theo đơn hàng, trạng thái giao dịch và cổng xử lý để xử lý lỗi nhanh.',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Payment Ops'],
                ['label' => 'Transactions'],
            ],
            'stats' => [
                [
                    'label' => 'Total transactions',
                    'value' => number_format((int) MerPaymentTransaction::query()->count()),
                    'icon' => 'ti ti-receipt',
                    'tone' => 'primary',
                ],
                [
                    'label' => 'Completed/Paid',
                    'value' => number_format((int) MerPaymentTransaction::query()->whereIn('status', ['completed', 'paid'])->count()),
                    'icon' => 'ti ti-circle-check',
                    'tone' => 'success',
                ],
                [
                    'label' => 'Pending/Processing',
                    'value' => number_format((int) MerPaymentTransaction::query()->whereIn('status', ['pending', 'processing'])->count()),
                    'icon' => 'ti ti-loader',
                    'tone' => 'warning',
                ],
                [
                    'label' => 'Failed/Cancelled',
                    'value' => number_format((int) MerPaymentTransaction::query()->whereIn('status', ['failed', 'cancelled'])->count()),
                    'icon' => 'ti ti-alert-circle',
                    'tone' => 'danger',
                ],
            ],
            'filter_title' => 'Transaction filters',
            'filter_hint' => 'Lọc theo trạng thái, phương thức, ngày và mã đơn để kiểm tra giao dịch theo ngữ cảnh.',
        ];

        return view('plugins/mer::payments.transactions', compact('transactions', 'methods', 'totalTransactions', 'merPage'));
    }

    public function logs(Request $request): View
    {
        $this->pageTitle('Payment Activity Logs');

        $query = MerPaymentLog::query()
            ->with('transaction:id,order_code,status,payment_method_id')
            ->orderByDesc('created_at');

        if ($action = trim((string) $request->input('action', ''))) {
            $query->where('action', $action);
        }

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('message', 'like', '%' . $search . '%')
                    ->orWhere('action', 'like', '%' . $search . '%')
                    ->orWhere('ip_address', 'like', '%' . $search . '%')
                    ->orWhereHas('transaction', function (Builder $transactionQuery) use ($search): void {
                        $transactionQuery
                            ->where('order_code', 'like', '%' . $search . '%')
                            ->orWhere('transaction_id', 'like', '%' . $search . '%');
                    });
            });
        }

        if ($request->filled('date_from')) {
            $query->whereDate('created_at', '>=', $request->input('date_from'));
        }

        if ($request->filled('date_to')) {
            $query->whereDate('created_at', '<=', $request->input('date_to'));
        }

        $totalLogs = (clone $query)->count();
        $perPage = $this->resolvePerPage($request, $totalLogs);
        $logs = $query->paginate($perPage)->withQueryString();

        $actions = MerPaymentLog::query()
            ->select('action')
            ->distinct()
            ->orderBy('action')
            ->pluck('action');

        $merPage = [
            'title' => 'Payment Activity Logs',
            'subtitle' => 'Giám sát sự kiện thanh toán theo action/status để phát hiện sớm giao dịch lỗi hoặc bất thường.',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Payment Ops'],
                ['label' => 'Payment Logs'],
            ],
            'stats' => [
                [
                    'label' => 'Total logs',
                    'value' => number_format((int) MerPaymentLog::query()->count()),
                    'icon' => 'ti ti-history',
                    'tone' => 'primary',
                ],
                [
                    'label' => 'Success',
                    'value' => number_format((int) MerPaymentLog::query()->where('status', 'success')->count()),
                    'icon' => 'ti ti-circle-check',
                    'tone' => 'success',
                ],
                [
                    'label' => 'Warning',
                    'value' => number_format((int) MerPaymentLog::query()->where('status', 'warning')->count()),
                    'icon' => 'ti ti-alert-triangle',
                    'tone' => 'warning',
                ],
                [
                    'label' => 'Error',
                    'value' => number_format((int) MerPaymentLog::query()->where('status', 'error')->count()),
                    'icon' => 'ti ti-alert-circle',
                    'tone' => 'danger',
                ],
            ],
            'filter_title' => 'Payment log filters',
            'filter_hint' => 'Khoanh vùng nhanh lỗi cổng thanh toán bằng bộ lọc action, status, thời gian và keyword.',
        ];

        return view('plugins/mer::payments.logs', compact('logs', 'actions', 'totalLogs', 'merPage'));
    }

    public function reports(): View
    {
        $this->pageTitle('Payment Reports');

        $period = (int) request()->get('period', 30);
        if (! in_array($period, [7, 30, 90, 365], true)) {
            $period = 30;
        }

        $startDate = now()->subDays($period)->startOfDay();
        $successfulStatuses = ['completed', 'paid'];
        $processingStatuses = ['pending', 'processing'];
        $failedStatuses = ['failed', 'cancelled'];

        $transactionsQuery = MerPaymentTransaction::query()
            ->where('created_at', '>=', $startDate);

        $stats = [
            'transactions' => (clone $transactionsQuery)->count(),
            'successful' => (clone $transactionsQuery)->whereIn('status', $successfulStatuses)->count(),
            'processing' => (clone $transactionsQuery)->whereIn('status', $processingStatuses)->count(),
            'failed' => (clone $transactionsQuery)->whereIn('status', $failedStatuses)->count(),
            'gross_amount' => (clone $transactionsQuery)->whereIn('status', $successfulStatuses)->sum('amount'),
            'average_amount' => (float) ((clone $transactionsQuery)->avg('amount') ?: 0),
            'active_methods' => MerPaymentMethod::where('is_enabled', true)->count(),
        ];

        $dailyStats = MerPaymentTransaction::query()
            ->selectRaw('DATE(created_at) as date, COUNT(*) as count, SUM(amount) as total')
            ->where('created_at', '>=', $startDate)
            ->groupBy('date')
            ->orderBy('date')
            ->get();

        $methodStats = MerPaymentTransaction::query()
            ->selectRaw('payment_method_id, COUNT(*) as count, SUM(amount) as total')
            ->with('paymentMethod')
            ->where('created_at', '>=', $startDate)
            ->groupBy('payment_method_id')
            ->orderByDesc('count')
            ->get();

        $statusSummary = MerPaymentTransaction::query()
            ->selectRaw('status, COUNT(*) as total')
            ->where('created_at', '>=', $startDate)
            ->groupBy('status')
            ->orderByDesc('total')
            ->get();

        $recentTransactions = MerPaymentTransaction::query()
            ->with('paymentMethod:id,name')
            ->select([
                'id',
                'order_code',
                'payment_method_id',
                'amount',
                'currency',
                'status',
                'created_at',
                'paid_at',
            ])
            ->orderByDesc('created_at')
            ->limit(8)
            ->get();

        return view('plugins/mer::payments.reports', compact(
            'stats',
            'dailyStats',
            'methodStats',
            'statusSummary',
            'recentTransactions',
            'period'
        ));
    }

    public function settings(): View
    {
        $this->pageTitle('Payment Settings');

        $bankInfo = MerPaymentSetting::get('bank_info', []);

        return view('plugins/mer::payments.settings', compact('bankInfo'));
    }

    public function updateSettings(Request $request): RedirectResponse
    {
        $validated = $request->validate([
            'bank_id' => 'required|string',
            'bank_name' => 'required|string',
            'account_name' => 'required|string',
            'account_number' => 'required|string',
            'branch' => 'nullable|string',
        ]);

        MerPaymentSetting::set('bank_info', $validated, 'Bank account information for payments');

        return redirect()
            ->route('mer.payment-settings.index')
            ->with('success', 'Payment settings updated successfully');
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
