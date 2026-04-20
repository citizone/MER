<?php

namespace Botble\Mer\Http\Controllers;

use Botble\Base\Http\Controllers\BaseController;
use Botble\Mer\Models\MerAffiliateCommission;
use Botble\Mer\Models\MerAffiliateCommissionRate;
use Botble\Mer\Models\MerAffiliateLink;
use Botble\Mer\Models\MerAffiliatePayout;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Services\AffiliateService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Contracts\View\View;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;

class MerAffiliateController extends BaseController
{
    public function index(AffiliateService $affiliateService): View
    {
        $this->pageTitle('Affiliate Management');

        $program = $affiliateService->getProgramSettings();
        $stats = [
            'total_affiliates' => MerCustomer::query()->where('affiliate_status', 'active')->count(),
            'pending_applications' => MerCustomer::query()->where('affiliate_status', 'pending')->count(),
            'total_links' => MerAffiliateLink::query()->count(),
            'active_links' => MerAffiliateLink::query()->where('is_active', true)->count(),
            'pending_commissions' => (float) MerAffiliateCommission::query()->where('status', 'pending')->sum('commission_amount'),
            'approved_commissions' => (float) MerAffiliateCommission::query()->where('status', 'approved')->sum('commission_amount'),
            'pending_payouts' => (float) MerAffiliatePayout::query()->where('status', 'pending')->sum('amount'),
            'paid_payouts' => (float) MerAffiliatePayout::query()->where('status', 'paid')->sum('amount'),
            'downline_orders' => MerOrder::query()->whereNotNull('affiliate_referrer_id')->count(),
        ];

        $latestApplications = MerCustomer::query()
            ->whereIn('affiliate_status', ['pending', 'active', 'rejected'])
            ->latest('affiliate_requested_at')
            ->limit(8)
            ->get();

        $latestPayouts = MerAffiliatePayout::query()
            ->with('customer:id,first_name,last_name,email')
            ->latest()
            ->limit(8)
            ->get();

        return view('plugins/mer::affiliate.index', compact('program', 'stats', 'latestApplications', 'latestPayouts'));
    }

    public function applications(Request $request): View
    {
        $this->pageTitle('Affiliate Applications');

        $query = MerCustomer::query()
            ->whereIn('affiliate_status', ['pending', 'active', 'rejected', 'inactive'])
            ->orderByRaw("CASE affiliate_status WHEN 'pending' THEN 1 WHEN 'active' THEN 2 WHEN 'rejected' THEN 3 ELSE 4 END")
            ->latest('updated_at');

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('affiliate_status', $status);
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($builder) use ($search): void {
                $builder
                    ->where('email', 'like', "%{$search}%")
                    ->orWhere('first_name', 'like', "%{$search}%")
                    ->orWhere('last_name', 'like', "%{$search}%")
                    ->orWhere('referral_code', 'like', "%{$search}%");
            });
        }

        $totalApplications = (clone $query)->count();
        $perPage = $this->resolvePerPage($request, $totalApplications);
        $applications = $query->paginate($perPage)->appends($request->query());

        return view('plugins/mer::affiliate.applications', compact('applications', 'totalApplications'));
    }

    public function approveApplication(Request $request, MerCustomer $customer, AffiliateService $affiliateService): RedirectResponse
    {
        $affiliateService->approveAffiliate($customer, $request->input('note'));

        return redirect()
            ->route('mer-affiliate-applications.index')
            ->with('success', 'Affiliate application approved successfully.');
    }

    public function rejectApplication(Request $request, MerCustomer $customer, AffiliateService $affiliateService): RedirectResponse
    {
        $affiliateService->rejectAffiliate($customer, $request->input('note'));

        return redirect()
            ->route('mer-affiliate-applications.index')
            ->with('success', 'Affiliate application rejected successfully.');
    }

    public function links(Request $request): View
    {
        $this->pageTitle('Affiliate Links');

        $query = MerAffiliateLink::query()
            ->with('customer:id,first_name,last_name,email,affiliate_status')
            ->latest();

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('is_active', $status === 'active');
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function ($builder) use ($search): void {
                $builder
                    ->where('name', 'like', "%{$search}%")
                    ->orWhere('short_code', 'like', "%{$search}%")
                    ->orWhere('coupon_code', 'like', "%{$search}%")
                    ->orWhereHas('customer', function ($customerQuery) use ($search): void {
                        $customerQuery
                            ->where('email', 'like', "%{$search}%")
                            ->orWhere('first_name', 'like', "%{$search}%")
                            ->orWhere('last_name', 'like', "%{$search}%");
                    });
            });
        }

        $totalLinks = (clone $query)->count();
        $perPage = $this->resolvePerPage($request, $totalLinks);
        $links = $query->paginate($perPage)->appends($request->query());
        $affiliates = MerCustomer::query()
            ->whereIn('affiliate_status', ['active', 'pending'])
            ->orderBy('first_name')
            ->limit(200)
            ->get(['id', 'first_name', 'last_name', 'email', 'affiliate_status']);

        return view('plugins/mer::affiliate.links', compact('links', 'affiliates', 'totalLinks'));
    }

    public function storeLink(Request $request, AffiliateService $affiliateService): RedirectResponse
    {
        $validated = $request->validate([
            'customer_id' => 'required|exists:mer_customers,id',
            'name' => 'required|string|max:255',
            'slug' => 'nullable|string|max:255',
            'destination_url' => 'nullable|url|max:500',
            'coupon_code' => 'nullable|string|max:50',
            'is_active' => 'nullable|boolean',
        ]);

        $customer = MerCustomer::query()->findOrFail($validated['customer_id']);
        $affiliateService->createLink($customer, $validated);

        return redirect()
            ->route('mer-affiliate-links.index')
            ->with('success', 'Affiliate link created successfully.');
    }

    public function updateLink(Request $request, MerAffiliateLink $link): RedirectResponse
    {
        $validated = $request->validate([
            'name' => 'required|string|max:255',
            'slug' => 'nullable|string|max:255',
            'destination_url' => 'nullable|url|max:500',
            'coupon_code' => 'nullable|string|max:50',
            'is_active' => 'nullable|boolean',
        ]);

        $link->update([
            'name' => $validated['name'],
            'slug' => $validated['slug'] ?? $link->slug,
            'destination_url' => $validated['destination_url'] ?? $link->destination_url,
            'coupon_code' => $validated['coupon_code'] ?? null,
            'is_active' => (bool) ($validated['is_active'] ?? false),
        ]);

        return redirect()
            ->route('mer-affiliate-links.index')
            ->with('success', 'Affiliate link updated successfully.');
    }

    public function commissions(Request $request): View
    {
        $this->pageTitle('Affiliate Commissions');

        $query = MerAffiliateCommission::query()
            ->with([
                'beneficiary:id,first_name,last_name,email',
                'buyer:id,first_name,last_name,email',
                'order:id,order_code,total,status,payment_status',
                'affiliateLink:id,name,short_code',
            ])
            ->latest();

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

        if ($level = (int) $request->input('level')) {
            $query->where('level_distance', $level);
        }

        if ($commissionType = trim((string) $request->input('commission_type', ''))) {
            $query->where('commission_type', $commissionType);
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->whereHas('order', function (Builder $orderQuery) use ($search): void {
                        $orderQuery
                            ->where('order_code', 'like', '%' . $search . '%')
                            ->orWhere('customer_name', 'like', '%' . $search . '%')
                            ->orWhere('customer_phone', 'like', '%' . $search . '%');
                    })
                    ->orWhereHas('beneficiary', function (Builder $beneficiaryQuery) use ($search): void {
                        $beneficiaryQuery
                            ->where('email', 'like', '%' . $search . '%')
                            ->orWhere('first_name', 'like', '%' . $search . '%')
                            ->orWhere('last_name', 'like', '%' . $search . '%')
                            ->orWhere('referral_code', 'like', '%' . $search . '%');
                    })
                    ->orWhereHas('buyer', function (Builder $buyerQuery) use ($search): void {
                        $buyerQuery
                            ->where('email', 'like', '%' . $search . '%')
                            ->orWhere('first_name', 'like', '%' . $search . '%')
                            ->orWhere('last_name', 'like', '%' . $search . '%');
                    })
                    ->orWhereHas('affiliateLink', function (Builder $linkQuery) use ($search): void {
                        $linkQuery
                            ->where('name', 'like', '%' . $search . '%')
                            ->orWhere('short_code', 'like', '%' . $search . '%')
                            ->orWhere('coupon_code', 'like', '%' . $search . '%');
                    });
            });
        }

        $totalCommissions = (clone $query)->count();
        $perPage = $this->resolvePerPage($request, $totalCommissions);
        $commissions = $query->paginate($perPage)->appends($request->query());

        return view('plugins/mer::affiliate.commissions', compact('commissions', 'totalCommissions'));
    }

    public function approveCommission(MerAffiliateCommission $commission, AffiliateService $affiliateService): RedirectResponse
    {
        $affiliateService->approveCommission($commission);

        return redirect()
            ->route('mer-affiliate-commissions.index')
            ->with('success', 'Commission approved successfully.');
    }

    public function cancelCommission(Request $request, MerAffiliateCommission $commission, AffiliateService $affiliateService): RedirectResponse
    {
        $affiliateService->cancelCommission($commission, $request->input('note'));

        return redirect()
            ->route('mer-affiliate-commissions.index')
            ->with('success', 'Commission canceled successfully.');
    }

    public function payouts(Request $request): View
    {
        $this->pageTitle('Affiliate Payouts');

        $query = MerAffiliatePayout::query()
            ->with('customer:id,first_name,last_name,email,commission_balance')
            ->latest();

        if ($status = trim((string) $request->input('status', ''))) {
            $query->where('status', $status);
        }

        if ($search = trim((string) $request->input('search', ''))) {
            $query->where(function (Builder $builder) use ($search): void {
                $builder
                    ->where('payment_method', 'like', '%' . $search . '%')
                    ->orWhere('note', 'like', '%' . $search . '%')
                    ->orWhereHas('customer', function (Builder $customerQuery) use ($search): void {
                        $customerQuery
                            ->where('email', 'like', '%' . $search . '%')
                            ->orWhere('first_name', 'like', '%' . $search . '%')
                            ->orWhere('last_name', 'like', '%' . $search . '%')
                            ->orWhere('referral_code', 'like', '%' . $search . '%');
                    });
            });
        }

        $totalPayouts = (clone $query)->count();
        $perPage = $this->resolvePerPage($request, $totalPayouts);
        $payouts = $query->paginate($perPage)->appends($request->query());

        return view('plugins/mer::affiliate.payouts', compact('payouts', 'totalPayouts'));
    }

    public function updatePayout(Request $request, MerAffiliatePayout $payout, AffiliateService $affiliateService): RedirectResponse
    {
        $validated = $request->validate([
            'status' => 'required|in:pending,approved,paid,rejected',
            'note' => 'nullable|string|max:1000',
        ]);

        $affiliateService->updatePayoutStatus($payout, $validated['status'], $validated['note'] ?? null);

        return redirect()
            ->route('mer-affiliate-payouts.index')
            ->with('success', 'Payout status updated successfully.');
    }

    public function reports(Request $request, AffiliateService $affiliateService): View
    {
        $this->pageTitle('Affiliate Reports');

        $period = (int) $request->get('period', 30);
        if (! in_array($period, [7, 30, 90, 365], true)) {
            $period = 30;
        }

        $startDate = now()->subDays($period)->startOfDay();
        $program = $affiliateService->getProgramSettings();
        $rates = MerAffiliateCommissionRate::query()->where('is_active', true)->orderBy('level')->get();
        $commissionWindow = MerAffiliateCommission::query()->where('created_at', '>=', $startDate);
        $payoutWindow = MerAffiliatePayout::query()->where('created_at', '>=', $startDate);

        $stats = [
            'applications' => MerCustomer::query()->where('affiliate_requested_at', '>=', $startDate)->count(),
            'new_active_affiliates' => MerCustomer::query()->where('affiliate_approved_at', '>=', $startDate)->count(),
            'pending_commissions' => (float) (clone $commissionWindow)->where('status', 'pending')->sum('commission_amount'),
            'approved_commissions' => (float) (clone $commissionWindow)->where('status', 'approved')->sum('commission_amount'),
            'commission_records' => (clone $commissionWindow)->count(),
            'requested_payouts' => (float) (clone $payoutWindow)->sum('amount'),
            'paid_payouts' => (float) (clone $payoutWindow)->where('status', 'paid')->sum('amount'),
            'direct_commissions' => (float) (clone $commissionWindow)->where('commission_type', AffiliateService::COMMISSION_TYPE_DIRECT)->sum('commission_amount'),
            'indirect_commissions' => (float) (clone $commissionWindow)->where('commission_type', AffiliateService::COMMISSION_TYPE_INDIRECT)->sum('commission_amount'),
            'risk_total_rate' => (float) $rates->sum('percentage'),
            'estimated_margin_percentage' => (float) ($program['estimated_margin_percentage'] ?? 0),
        ];

        $levelSummary = MerAffiliateCommission::query()
            ->selectRaw('level_distance, COUNT(*) as total_records, SUM(commission_amount) as total_amount')
            ->where('created_at', '>=', $startDate)
            ->groupBy('level_distance')
            ->orderBy('level_distance')
            ->get();

        $topAffiliates = MerCustomer::query()
            ->where('affiliate_status', 'active')
            ->orderByDesc('commission_balance')
            ->orderByDesc('lifetime_commission_earned')
            ->limit(10)
            ->get();

        $recentOrders = MerOrder::query()
            ->whereNotNull('affiliate_referrer_id')
            ->latest()
            ->limit(10)
            ->get(['id', 'order_code', 'customer_name', 'total', 'status', 'payment_status', 'commission_status', 'created_at']);

        return view('plugins/mer::affiliate.reports', compact(
            'period',
            'stats',
            'program',
            'rates',
            'levelSummary',
            'topAffiliates',
            'recentOrders'
        ));
    }

    public function calculator(Request $request, AffiliateService $affiliateService): View
    {
        $this->pageTitle('Affiliate Commission Calculator');

        $orderAmount = round((float) $request->input('order_amount', 2400000), 2);
        $orderAmount = max(0, $orderAmount);
        $startCustomerId = (int) $request->input('start_customer_id', 0);
        $directAtLevelOne = $request->boolean('direct_at_level_one', true);

        $startCustomer = null;

        if ($startCustomerId > 0) {
            $startCustomer = MerCustomer::query()->find($startCustomerId);
        }

        $simulation = $affiliateService->simulateCommissionBreakdown(
            $orderAmount,
            $startCustomer,
            $directAtLevelOne
        );

        $affiliateCandidates = MerCustomer::query()
            ->where('affiliate_status', 'active')
            ->whereIn('role', ['affiliate', 'admin'])
            ->orderBy('id')
            ->limit(200)
            ->get(['id', 'first_name', 'last_name', 'email', 'referral_code', 'affiliate_status']);

        return view('plugins/mer::affiliate.calculator', compact(
            'orderAmount',
            'startCustomerId',
            'directAtLevelOne',
            'simulation',
            'affiliateCandidates'
        ));
    }

    public function settings(AffiliateService $affiliateService): View
    {
        $this->pageTitle('Affiliate Settings');

        $program = $affiliateService->getProgramSettings();
        $rates = MerAffiliateCommissionRate::query()->orderBy('level')->get();

        return view('plugins/mer::affiliate.settings', compact('program', 'rates'));
    }

    public function updateSettings(Request $request, AffiliateService $affiliateService): RedirectResponse
    {
        $validated = $request->validate([
            'max_levels' => 'required|integer|min:1|max:35',
            'minimum_payout_amount' => 'required|numeric|min:0',
            'minimum_order_amount_for_commission' => 'required|numeric|min:0',
            'estimated_margin_percentage' => 'required|numeric|min:0|max:100',
            'default_destination_url' => 'required|url|max:500',
            'allow_customer_application' => 'nullable|boolean',
            'rates' => 'required|array|min:1',
            'rates.*.level' => 'required|integer|min:1|max:35',
            'rates.*.percentage' => 'required|numeric|min:0|max:100',
            'rates.*.description' => 'nullable|string|max:255',
            'rates.*.is_active' => 'nullable|boolean',
        ]);

        $this->assertRatesDescending($validated['rates']);

        $affiliateService->setProgramSettings([
            'max_levels' => $validated['max_levels'],
            'minimum_payout_amount' => $validated['minimum_payout_amount'],
            'minimum_order_amount_for_commission' => $validated['minimum_order_amount_for_commission'],
            'estimated_margin_percentage' => $validated['estimated_margin_percentage'],
            'default_destination_url' => $validated['default_destination_url'],
            'allow_customer_application' => (bool) ($validated['allow_customer_application'] ?? false),
        ]);

        foreach ($validated['rates'] as $ratePayload) {
            MerAffiliateCommissionRate::query()->updateOrCreate(
                ['level' => $ratePayload['level']],
                [
                    'percentage' => $ratePayload['percentage'],
                    'description' => $ratePayload['description'] ?? null,
                    'is_active' => (bool) ($ratePayload['is_active'] ?? false),
                ]
            );
        }

        MerAffiliateCommissionRate::query()
            ->whereNotIn('level', collect($validated['rates'])->pluck('level')->all())
            ->delete();

        return redirect()
            ->route('mer-affiliate-settings.index')
            ->with('success', 'Affiliate settings updated successfully.');
    }

    protected function assertRatesDescending(array $rates): void
    {
        $activeRates = collect($rates)
            ->filter(fn (array $rate): bool => (bool) ($rate['is_active'] ?? false))
            ->sortBy('level')
            ->values();

        $previous = null;

        foreach ($activeRates as $item) {
            $current = (float) $item['percentage'];

            if ($previous !== null && $current > $previous) {
                throw ValidationException::withMessages([
                    'rates' => ['Commission rates must be descending by level so upper levels do not exceed lower levels.'],
                ]);
            }

            $previous = $current;
        }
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
