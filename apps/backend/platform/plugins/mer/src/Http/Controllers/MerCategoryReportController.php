<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Models\MerCategory;
use Botble\Mer\Models\MerCategoryActivityLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MerCategoryReportController extends BaseController
{
    public function index(Request $request)
    {
        $this->pageTitle('MER: Category Reports');

        $period = (int) $request->get('period', 30);
        if (! in_array($period, [7, 30, 90, 365], true)) {
            $period = 30;
        }

        $startDate = now()->subDays($period);

        $total       = MerCategory::count();
        $active      = MerCategory::where('status', 'active')->count();
        $inactive    = MerCategory::where('status', 'inactive')->count();
        $newInPeriod = MerCategory::where('created_at', '>=', $startDate)->count();
        $ordered     = MerCategory::where('order', '>', 0)->count();

        $creationTrend = MerCategory::select(
                DB::raw('DATE(created_at) as date'),
                DB::raw('count(*) as total')
            )
            ->where('created_at', '>=', $startDate)
            ->groupBy('date')
            ->orderBy('date')
            ->get();

        $activitySummary = MerCategoryActivityLog::select('action', DB::raw('count(*) as total'))
            ->where('created_at', '>=', $startDate)
            ->groupBy('action')
            ->orderByDesc('total')
            ->get();

        $recentCategories = MerCategory::query()
            ->select([
                'id',
                'name',
                'slug',
                'status',
                'order',
                'created_at',
                'updated_at',
            ])
            ->orderByDesc('created_at')
            ->limit(8)
            ->get();

        return view('plugins/mer::categories.reports', compact(
            'total',
            'active',
            'inactive',
            'newInPeriod',
            'ordered',
            'creationTrend',
            'activitySummary',
            'recentCategories',
            'period'
        ));
    }
}
