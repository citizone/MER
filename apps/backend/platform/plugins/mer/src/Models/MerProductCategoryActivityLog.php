<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;

class MerProductCategoryActivityLog extends BaseModel
{
    protected $table = 'mer_product_category_activity_logs';

    protected $fillable = [
        'category_id',
        'action',
        'description',
        'ip_address',
        'user_agent',
    ];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function category()
    {
        return $this->belongsTo(MerProductCategory::class, 'category_id');
    }

    public static function log(string $action, int $categoryId, string $description = ''): void
    {
        self::create([
            'category_id' => $categoryId,
            'action' => $action,
            'description' => $description,
            'ip_address' => request()->ip(),
            'user_agent' => request()->userAgent(),
        ]);
    }
}
