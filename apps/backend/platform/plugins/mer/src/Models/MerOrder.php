<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Botble\Mer\Models\Concerns\HasMerExchangeScope;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Str;

class MerOrder extends BaseModel
{
    use HasMerExchangeScope;

    protected $table = 'mer_orders';

    protected $fillable = [
        'exchange_id',
        'order_code',
        'customer_id',
        'customer_name',
        'customer_phone',
        'customer_email',
        'shipping_address',
        'shipping_method',
        'payment_method',
        'coupon_code',
        'referral_code',
        'affiliate_referrer_id',
        'affiliate_link_id',
        'payment_status',
        'status',
        'sub_total',
        'shipping_fee',
        'discount',
        'total',
        'commission_status',
        'commission_notes',
        'note',
        'metadata',
        'confirmed_at',
        'completed_at',
        'canceled_at',
        'commission_synced_at',
    ];

    protected $casts = [
        'exchange_id' => 'integer',
        'metadata' => 'array',
        'sub_total' => 'decimal:2',
        'shipping_fee' => 'decimal:2',
        'discount' => 'decimal:2',
        'total' => 'decimal:2',
        'confirmed_at' => 'datetime',
        'completed_at' => 'datetime',
        'canceled_at' => 'datetime',
        'commission_synced_at' => 'datetime',
    ];

    protected static function boot()
    {
        parent::boot();

        static::creating(function ($order) {
            if (empty($order->order_code)) {
                $order->order_code = 'ORD-' . strtoupper(Str::random(8));
            }

            $order->status = $order->status ?: 'pending';
            $order->payment_status = $order->payment_status ?: 'unpaid';
            $order->commission_status = $order->commission_status ?: 'pending';
            $order->shipping_method = $order->shipping_method ?: 'delivery';
        });
    }

    public function customer(): BelongsTo
    {
        return $this->belongsTo(MerCustomer::class, 'customer_id');
    }

    public function exchange(): BelongsTo
    {
        return $this->belongsTo(MerExchange::class, 'exchange_id');
    }

    public function affiliateReferrer(): BelongsTo
    {
        return $this->belongsTo(MerCustomer::class, 'affiliate_referrer_id');
    }

    public function affiliateLink(): BelongsTo
    {
        return $this->belongsTo(MerAffiliateLink::class, 'affiliate_link_id');
    }

    public function items(): HasMany
    {
        return $this->hasMany(MerOrderItem::class, 'order_id');
    }

    public function logs(): HasMany
    {
        return $this->hasMany(MerOrderLog::class, 'order_id');
    }

    public function commissions(): HasMany
    {
        return $this->hasMany(MerAffiliateCommission::class, 'order_id');
    }

    public function getStatusLabelAttribute(): string
    {
        return match($this->status) {
            'pending' => 'Chờ xác nhận',
            'confirmed' => 'Đã xác nhận',
            'processing' => 'Đang xử lý',
            'shipping' => 'Đang giao hàng',
            'completed' => 'Hoàn thành',
            'canceled' => 'Đã hủy',
            default => $this->status ?: 'Chờ xác nhận',
        };
    }

    public function getPaymentStatusLabelAttribute(): string
    {
        return match($this->payment_status) {
            'unpaid' => 'Chưa thanh toán',
            'paid' => 'Đã thanh toán',
            'refunded' => 'Đã hoàn tiền',
            default => $this->payment_status ?: 'Chưa thanh toán',
        };
    }

    public function getShippingMethodLabelAttribute(): string
    {
        return match($this->shipping_method) {
            'delivery' => 'Giao hàng tận nơi',
            'store_pickup' => 'Nhận tại cửa hàng',
            default => $this->shipping_method ?: 'Giao hàng tận nơi',
        };
    }

    public function getCommissionStatusLabelAttribute(): string
    {
        return match ($this->commission_status) {
            'pending' => 'Pending Reconciliation',
            'approved' => 'Approved',
            'canceled' => 'Canceled',
            'not_applicable' => 'Not Applicable',
            default => $this->commission_status ?: 'Pending',
        };
    }
}
