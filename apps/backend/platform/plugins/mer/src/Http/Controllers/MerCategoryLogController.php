<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Models\MerCategoryActivityLog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;

class MerCategoryLogController extends BaseController
{
    public function index(Request $request)
    {
        $this->pageTitle('MER: Category Activity Logs');

        $query = MerCategoryActivityLog::with('category')->orderByDesc('created_at');

        if ($action = trim((string) $request->get('action'))) {
            $query->where('action', $action);
        }

        if ($dateFrom = $request->get('date_from')) {
            $query->whereDate('created_at', '>=', $dateFrom);
        }

        if ($dateTo = $request->get('date_to')) {
            $query->whereDate('created_at', '<=', $dateTo);
        }

        if ($search = trim((string) $request->get('search'))) {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('description', 'like', '%' . $search . '%')
                    ->orWhere('action', 'like', '%' . $search . '%')
                    ->orWhere('ip_address', 'like', '%' . $search . '%')
                    ->orWhereHas('category', function (Builder $categoryQuery) use ($search): void {
                        $categoryQuery
                            ->where('name', 'like', '%' . $search . '%')
                            ->orWhere('slug', 'like', '%' . $search . '%');
                    });
            });
        }

        $totalLogs = (clone $query)->count();
        $logs = $query->paginate($this->resolvePerPage($request, $totalLogs))->withQueryString();
        $actions = MerCategoryActivityLog::select('action')->distinct()->orderBy('action')->pluck('action');

        $merPage = [
            'title' => 'Category Activity Logs',
            'subtitle' => 'Theo dõi lịch sử thay đổi danh mục, giúp audit thao tác tạo/sửa/xóa theo thời gian thực.',
            'breadcrumbs' => [
                ['label' => 'MER', 'url' => route('mer.index')],
                ['label' => 'Catalog Hub'],
                ['label' => 'Category Activity Logs'],
            ],
            'stats' => [
                [
                    'label' => 'Total logs',
                    'value' => number_format((int) MerCategoryActivityLog::query()->count()),
                    'icon' => 'ti ti-history',
                    'tone' => 'primary',
                ],
                [
                    'label' => 'Created',
                    'value' => number_format((int) MerCategoryActivityLog::query()->where('action', 'created')->count()),
                    'icon' => 'ti ti-plus',
                    'tone' => 'success',
                ],
                [
                    'label' => 'Updated',
                    'value' => number_format((int) MerCategoryActivityLog::query()->where('action', 'updated')->count()),
                    'icon' => 'ti ti-edit',
                    'tone' => 'info',
                ],
                [
                    'label' => 'Deleted',
                    'value' => number_format((int) MerCategoryActivityLog::query()->where('action', 'deleted')->count()),
                    'icon' => 'ti ti-trash',
                    'tone' => 'danger',
                ],
            ],
            'filter_title' => 'Category log filters',
            'filter_hint' => 'Lọc theo action, khoảng ngày và từ khóa category để khoanh vùng nhanh bản ghi.',
        ];

        return view('plugins/mer::categories.logs', compact('logs', 'actions', 'totalLogs', 'merPage'));
    }

    public function destroy(int $id)
    {
        MerCategoryActivityLog::findOrFail($id)->delete();
        return redirect()->back()->with('success_msg', 'Log deleted.');
    }

    public function deleteAll()
    {
        MerCategoryActivityLog::query()->delete();
        return redirect()->route('mer.categories.logs')->with('success_msg', 'All logs deleted.');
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
