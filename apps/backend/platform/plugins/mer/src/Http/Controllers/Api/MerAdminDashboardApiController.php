<?php

namespace Botble\Mer\Http\Controllers\Api;

use App\Http\Controllers\API\BaseApiController;
use Botble\Contact\Enums\ContactStatusEnum;
use Botble\Contact\Models\Contact;
use Botble\Mer\Models\MerAffiliateCommission;
use Botble\Mer\Models\MerAffiliatePayout;
use Botble\Mer\Models\MerBlogPost;
use Botble\Mer\Models\MerCustomer;
use Botble\Mer\Models\MerOrder;
use Botble\Mer\Models\MerOrderLog;
use Botble\Mer\Models\MerPaymentLog;
use Botble\Mer\Models\MerPaymentTransaction;
use Botble\Mer\Models\MerProduct;
use Illuminate\Http\JsonResponse;
use Throwable;

class MerAdminDashboardApiController extends BaseApiController
{
    public function index(): JsonResponse
    {
        [$contactsTotal, $contactsUnread] = $this->resolveContactsSummary();

        $orderSummary = MerOrder::query()
            ->selectRaw('COUNT(*) as aggregate_total')
            ->selectRaw("SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as aggregate_pending")
            ->selectRaw("SUM(CASE WHEN status IN ('confirmed', 'processing', 'shipping') THEN 1 ELSE 0 END) as aggregate_processing")
            ->selectRaw("SUM(CASE WHEN status = 'completed' THEN 1 ELSE 0 END) as aggregate_completed")
            ->selectRaw("SUM(CASE WHEN status = 'completed' THEN total ELSE 0 END) as aggregate_completed_revenue")
            ->first();

        $customerSummary = MerCustomer::query()
            ->selectRaw('COUNT(*) as aggregate_total')
            ->selectRaw("SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) as aggregate_active")
            ->first();

        $paymentSummary = MerPaymentTransaction::query()
            ->selectRaw('COUNT(*) as aggregate_total')
            ->selectRaw("SUM(CASE WHEN status IN ('pending', 'processing') THEN 1 ELSE 0 END) as aggregate_pending")
            ->first();

        $stats = [
            'orders_total' => (int) ($orderSummary?->aggregate_total ?? 0),
            'orders_pending' => (int) ($orderSummary?->aggregate_pending ?? 0),
            'orders_processing' => (int) ($orderSummary?->aggregate_processing ?? 0),
            'orders_completed' => (int) ($orderSummary?->aggregate_completed ?? 0),
            'revenue_completed' => (float) ($orderSummary?->aggregate_completed_revenue ?? 0),
            'customers_total' => (int) ($customerSummary?->aggregate_total ?? 0),
            'customers_active' => (int) ($customerSummary?->aggregate_active ?? 0),
            'payments_total' => (int) ($paymentSummary?->aggregate_total ?? 0),
            'payments_pending' => (int) ($paymentSummary?->aggregate_pending ?? 0),
            'products_total' => (int) MerProduct::query()->count(),
            'blogs_total' => (int) MerBlogPost::query()->count(),
            'contacts_total' => $contactsTotal,
            'contacts_unread' => $contactsUnread,
            'affiliate_pending_payouts' => (float) MerAffiliatePayout::query()->where('status', 'pending')->sum('amount'),
            'affiliate_pending_commissions' => (float) MerAffiliateCommission::query()->where('status', 'pending')->sum('commission_amount'),
        ];

        $orderLogs = MerOrderLog::query()
            ->with(['order:id,order_code,customer_name,status,total,updated_at'])
            ->latest()
            ->limit(12)
            ->get(['id', 'order_id', 'action', 'status', 'message', 'created_at'])
            ->map(function (MerOrderLog $log): array {
                return [
                    'id' => (int) $log->id,
                    'type' => 'order',
                    'action' => (string) $log->action,
                    'status' => (string) $log->status,
                    'message' => (string) $log->message,
                    'order_code' => (string) optional($log->order)->order_code,
                    'created_at' => optional($log->created_at)->toIso8601String(),
                ];
            });

        $paymentLogs = MerPaymentLog::query()
            ->with(['transaction:id,order_code,status,amount,currency'])
            ->latest()
            ->limit(12)
            ->get(['id', 'transaction_id', 'action', 'status', 'message', 'created_at'])
            ->map(function (MerPaymentLog $log): array {
                return [
                    'id' => (int) $log->id,
                    'type' => 'payment',
                    'action' => (string) $log->action,
                    'status' => (string) $log->status,
                    'message' => (string) ($log->message ?? ''),
                    'order_code' => (string) optional($log->transaction)->order_code,
                    'created_at' => optional($log->created_at)->toIso8601String(),
                ];
            });

        $recentTimeline = $orderLogs
            ->concat($paymentLogs)
            ->sortByDesc(fn (array $item): int => (int) strtotime((string) ($item['created_at'] ?? now()->toIso8601String())))
            ->take(12)
            ->values()
            ->all();

        return $this->apiSuccessResponse([
            'stats' => $stats,
            'recent_timeline' => $recentTimeline,
            'quick_links' => [
                ['key' => 'dashboard', 'label' => 'Dashboard', 'url' => route('mer.index')],
                ['key' => 'blogs', 'label' => 'Blogs API', 'url' => route('mer.blogs')],
                ['key' => 'blog_posts', 'label' => 'Blog Posts', 'url' => route('mer.blog-posts.index')],
                ['key' => 'blog_categories', 'label' => 'Blog Categories', 'url' => route('mer.blog-categories.index')],
                ['key' => 'blog_tags', 'label' => 'Blog Tags', 'url' => route('mer.blog-tags.index')],
                ['key' => 'orders', 'label' => 'Orders', 'url' => route('mer-order-list.index')],
                ['key' => 'products', 'label' => 'Products', 'url' => route('mer.products.index')],
                ['key' => 'customers', 'label' => 'Customers', 'url' => route('mer.customers.index')],
            ],
            'api_contract' => [
                'blogs' => url('/api/v1/mer/blogs'),
                'blogs_all' => url('/api/v1/mer/blogs/all'),
                'admin_hub_resources' => url('/api/v1/mer/admin-hub/resources'),
                'admin_auth_login' => url('/api/v1/mer/admin/auth/login'),
            ],
        ], 'MER admin dashboard data retrieved successfully');
    }

    protected function resolveContactsSummary(): array
    {
        if (! class_exists(Contact::class) || ! class_exists(ContactStatusEnum::class)) {
            return [0, 0];
        }

        try {
            $summary = Contact::query()
                ->selectRaw('COUNT(*) as aggregate_total')
                ->selectRaw(
                    'SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as aggregate_unread',
                    [(string) ContactStatusEnum::UNREAD]
                )
                ->first();

            return [
                (int) ($summary?->aggregate_total ?? 0),
                (int) ($summary?->aggregate_unread ?? 0),
            ];
        } catch (Throwable) {
            return [0, 0];
        }
    }
}
