<?php

namespace Botble\Mer\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerPaymentLog extends Model
{
    protected $table = 'mer_payment_logs';

    protected $fillable = [
        'transaction_id',
        'action',
        'status',
        'message',
        'request_data',
        'response_data',
        'ip_address',
    ];

    protected $casts = [
        'request_data' => 'array',
        'response_data' => 'array',
    ];

    public function transaction(): BelongsTo
    {
        return $this->belongsTo(MerPaymentTransaction::class, 'transaction_id');
    }

    public static function log(
        ?int $transactionId,
        string $action,
        string $status,
        ?string $message = null,
        ?array $requestData = null,
        ?array $responseData = null
    ): void {
        self::create([
            'transaction_id' => $transactionId,
            'action' => $action,
            'status' => $status,
            'message' => $message,
            'request_data' => $requestData,
            'response_data' => $responseData,
            'ip_address' => request()->ip(),
        ]);
    }
}
