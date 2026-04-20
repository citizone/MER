<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Models\MerCustomerActivityLog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

class MerLogController extends BaseController
{
    public function customers(Request $request)
    {
        $this->pageTitle(trans('MER Customer Activity Logs'));

        $action = trim((string) $request->input('action', ''));
        $customerId = $request->input('customer_id');
        $dateFrom = $request->input('date_from');
        $dateTo = $request->input('date_to');
        $search = trim((string) $request->input('search', ''));

        $query = MerCustomerActivityLog::with('customer')
            ->orderByDesc('created_at');

        if ($action !== '') {
            $query->where('action', $action);
        }

        if ($customerId) {
            $query->where('customer_id', $customerId);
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
                    ->where('description', 'like', '%' . $search . '%')
                    ->orWhere('action', 'like', '%' . $search . '%')
                    ->orWhere('ip_address', 'like', '%' . $search . '%')
                    ->orWhereHas('customer', function (Builder $customerQuery) use ($search): void {
                        $customerQuery
                            ->where('email', 'like', '%' . $search . '%')
                            ->orWhere('first_name', 'like', '%' . $search . '%')
                            ->orWhere('last_name', 'like', '%' . $search . '%')
                            ->orWhere('phone_number', 'like', '%' . $search . '%');
                    });
            });
        }

        $totalLogs = (clone $query)->count();
        $perPage = $this->resolvePerPage($request, $totalLogs);
        $logs = $query->paginate($perPage)->withQueryString();

        $actions = MerCustomerActivityLog::select('action')
            ->distinct()
            ->orderBy('action')
            ->pluck('action');

        $merPage = [
            'title' => 'Customer Activity Logs',
            'subtitle' => 'Theo dõi toàn bộ hành vi khách hàng, đối soát sự kiện đăng ký/đăng nhập và các thao tác nghiệp vụ.',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'CRM Hub'],
                ['label' => 'Customer Activity Logs'],
            ],
            'stats' => [
                [
                    'label' => 'Total logs',
                    'value' => number_format((int) MerCustomerActivityLog::query()->count()),
                    'icon' => 'ti ti-history',
                    'tone' => 'primary',
                ],
                [
                    'label' => 'Today',
                    'value' => number_format((int) MerCustomerActivityLog::query()->whereDate('created_at', today())->count()),
                    'icon' => 'ti ti-calendar-event',
                    'tone' => 'info',
                ],
                [
                    'label' => 'Last 7 days',
                    'value' => number_format((int) MerCustomerActivityLog::query()->where('created_at', '>=', now()->subDays(7))->count()),
                    'icon' => 'ti ti-trending-up',
                    'tone' => 'success',
                ],
                [
                    'label' => 'Distinct actions',
                    'value' => number_format((int) MerCustomerActivityLog::query()->distinct('action')->count('action')),
                    'icon' => 'ti ti-list-check',
                    'tone' => 'warning',
                ],
            ],
            'filter_title' => 'Log filters',
            'filter_hint' => 'Lọc theo action, thời gian, và từ khóa để truy vết nhanh hành vi khách hàng.',
        ];

        return view('plugins/mer::customers-logs', compact('logs', 'actions', 'totalLogs', 'merPage'));
    }

    public function destroy($id)
    {
        $log = MerCustomerActivityLog::findOrFail($id);
        $log->delete();

        return redirect()
            ->back()
            ->with('success', 'Log deleted successfully');
    }

    public function deleteAll()
    {
        MerCustomerActivityLog::query()->delete();

        return redirect()
            ->route('mer.logs.customers')
            ->with('success', 'All logs deleted successfully');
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
