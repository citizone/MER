<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerOrderLog extends BaseModel
{
    protected $table = 'mer_order_logs';

    protected $fillable = [
        'order_id',
        'action',
        'status',
        'message',
        'metadata',
        'ip_address',
        'user_agent',
        'user_id',
    ];

    protected $casts = [
        'metadata' => 'array',
    ];

    public function order(): BelongsTo
    {
        return $this->belongsTo(MerOrder::class, 'order_id');
    }

    public static function log(?int $orderId, string $action, string $status, string $message, ?array $metadata = null): void
    {
        self::create([
            'order_id' => $orderId,
            'action' => $action,
            'status' => $status,
            'message' => $message,
            'metadata' => $metadata,
            'ip_address' => request()->ip(),
            'user_agent' => request()->userAgent(),
            'user_id' => auth()->id(),
        ]);
    }
}
