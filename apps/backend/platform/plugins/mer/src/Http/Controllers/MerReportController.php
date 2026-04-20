<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerCustomerActivityLog;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class MerReportController extends BaseController
{
    public function customers(Request $request)
    {
        $this->pageTitle(trans('MER Customer Reports'));

        $period = (int) $request->get('period', 30);
        if (! in_array($period, [7, 30, 90, 365], true)) {
            $period = 30;
        }

        $startDate = now()->subDays($period)->startOfDay();

        $totalCustomers = MerCustomer::count();
        $activeCustomers = MerCustomer::where('status', 'active')->count();
        $inactiveCustomers = MerCustomer::where('status', 'inactive')->count();
        $verifiedCustomers = MerCustomer::whereNotNull('email_verified_at')->count();
        $newCustomers = MerCustomer::where('created_at', '>=', $startDate)->count();

        $customersByCity = MerCustomer::select('city', DB::raw('count(*) as total'))
            ->whereNotNull('city')
            ->where('city', '!=', '')
            ->groupBy('city')
            ->orderByDesc('total')
            ->limit(8)
            ->get();

        $customersByCountry = MerCustomer::select('country', DB::raw('count(*) as total'))
            ->whereNotNull('country')
            ->where('country', '!=', '')
            ->groupBy('country')
            ->orderByDesc('total')
            ->limit(8)
            ->get();

        $registrationTrend = MerCustomer::select(
                DB::raw('DATE(created_at) as date'),
                DB::raw('count(*) as total')
            )
            ->where('created_at', '>=', $startDate)
            ->groupBy('date')
            ->orderBy('date')
            ->get();

        $activitySummary = MerCustomerActivityLog::select('action', DB::raw('count(*) as total'))
            ->where('created_at', '>=', $startDate)
            ->groupBy('action')
            ->orderByDesc('total')
            ->get();

        $recentCustomers = MerCustomer::query()
            ->select([
                'id',
                'first_name',
                'last_name',
                'email',
                'city',
                'country',
                'status',
                'created_at',
            ])
            ->orderByDesc('created_at')
            ->limit(8)
            ->get();

        return view('plugins/mer::reports.customers', compact(
            'totalCustomers',
            'activeCustomers',
            'inactiveCustomers',
            'verifiedCustomers',
            'newCustomers',
            'customersByCity',
            'customersByCountry',
            'registrationTrend',
            'activitySummary',
            'recentCustomers',
            'period'
        ));
    }
}
