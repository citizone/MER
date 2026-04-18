<?php

namespace Botble\Mer\Models;

use Illuminate\Database\Eloquent\Model;

class MerCustomerActivityLog extends Model
{
    protected $table = 'mer_customer_activity_logs';

    public $timestamps = false;

    protected $fillable = [
        'customer_id',
        'action',
        'ip_address',
        'user_agent',
        'description',
        'metadata',
        'created_at',
    ];

    protected $casts = [
        'metadata' => 'array',
        'created_at' => 'datetime',
    ];

    public function customer()
    {
        return $this->belongsTo(MerCustomer::class, 'customer_id');
    }

    public static function log(string $action, ?int $customerId = null, ?string $description = null, array $metadata = []): void
    {
        static::create([
            'customer_id' => $customerId,
            'action' => $action,
            'ip_address' => request()->ip(),
            'user_agent' => request()->userAgent(),
            'description' => $description,
            'metadata' => $metadata,
            'created_at' => now(),
        ]);
    }

    public static function cleanOldLogs(int $daysToKeep = 90): int
    {
        return static::where('created_at', '<', now()->subDays($daysToKeep))->delete();
    }
}
