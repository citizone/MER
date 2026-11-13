<?php

namespace Botble\Mer\Listeners;

use Botble\Ecommerce\Events\OrderCancelledEvent;
use Botble\Ecommerce\Events\OrderCompletedEvent;
use Botble\Ecommerce\Events\OrderCreated;
use Botble\Mer\Services\AffiliateCommissionService;
use Illuminate\Support\Facades\Cookie;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Schema;

class OrderEventListener
{
    public function __construct(protected AffiliateCommissionService $affiliateService)
    {
    }

    /**
     * Khi đơn hàng vừa tạo, kiểm tra cookie giới thiệu để liên kết người bảo trợ.
     */
    public function handleOrderCreated(OrderCreated $event): void
    {
        try {
            $order = $event->order;
            if (! $order) {
                return;
            }

            $ref = request()?->cookie('mer_ref') ?? Cookie::get('mer_ref');
            if (! $ref || ! $order->user_id || ! Schema::hasTable('ec_customers')) {
                return;
            }

            $customer = DB::table('ec_customers')->where('id', $order->user_id)->first();
            if ($customer && empty($customer->parent_id)) {
                $referrer = DB::table('ec_customers')
                    ->where('id', is_numeric($ref) ? (int) $ref : 0)
                    ->orWhere('affiliate_code', $ref)
                    ->first(['id', 'path']);

                if ($referrer && $referrer->id != $customer->id) {
                    $newPath = $referrer->path ? ($referrer->path . '/' . $referrer->id) : (string) $referrer->id;
                    DB::table('ec_customers')->where('id', $customer->id)->update([
                        'parent_id' => $referrer->id,
                        'path' => $newPath,
                    ]);
                }
            }
        } catch (\Throwable $e) {
            Log::warning('[OrderEventListener] handleOrderCreated error: ' . $e->getMessage());
        }
    }

    /**
     * Khi đơn hàng hoàn thành (completed), tự động kích hoạt tính hoa hồng Affiliate.
     */
    public function handleOrderCompleted(OrderCompletedEvent $event): void
    {
        try {
            $order = $event->order;
            if (! $order || ! $order->id || (float) $order->amount <= 0) {
                return;
            }

            $referrerId = null;
            $ref = request()?->cookie('mer_ref') ?? Cookie::get('mer_ref');
            if ($ref && Schema::hasTable('ec_customers')) {
                $refCustomer = DB::table('ec_customers')
                    ->where('id', is_numeric($ref) ? (int) $ref : 0)
                    ->orWhere('affiliate_code', $ref)
                    ->first(['id']);
                $referrerId = $refCustomer?->id;
            }

            $this->affiliateService->calculateForOrder(
                orderId: (int) $order->id,
                orderTotal: (float) $order->amount,
                customerId: $order->user_id ? (int) $order->user_id : null,
                affiliateReferrerId: $referrerId,
                affiliateLinkId: null,
                tenantId: 1
            );
        } catch (\Throwable $e) {
            Log::error('[OrderEventListener] handleOrderCompleted error: ' . $e->getMessage());
        }
    }

    /**
     * Khi đơn hàng bị hủy (cancelled), cập nhật trạng thái hoa hồng pending thành cancelled.
     */
    public function handleOrderCancelled(OrderCancelledEvent $event): void
    {
        try {
            $order = $event->order;
            if (! $order || ! $order->id || ! Schema::hasTable('mer_affiliate_commissions')) {
                return;
            }

            DB::table('mer_affiliate_commissions')
                ->where('order_id', $order->id)
                ->where('status', 'pending')
                ->update([
                    'status' => 'cancelled',
                    'updated_at' => now(),
                ]);
        } catch (\Throwable $e) {
            Log::warning('[OrderEventListener] handleOrderCancelled error: ' . $e->getMessage());
        }
    }
}
