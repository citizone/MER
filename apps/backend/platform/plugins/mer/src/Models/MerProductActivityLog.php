<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class MerProductActivityLog extends BaseModel
{
    protected $table = 'mer_product_activity_logs';

    protected $fillable = [
        'product_id',
        'action',
        'description',
        'user_type',
        'user_id',
    ];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function product(): BelongsTo
    {
        return $this->belongsTo(MerProduct::class, 'product_id');
    }

    public static function log(string $action, int $productId, ?string $description = null): void
    {
        self::create([
            'product_id' => $productId,
            'action' => $action,
            'description' => $description,
            'user_type' => auth()->check() ? get_class(auth()->user()) : null,
            'user_id' => auth()->id(),
        ]);
    }
}
