<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;

class MerCategoryActivityLog extends BaseModel
{
    protected $table = 'mer_category_activity_logs';

    protected $fillable = [
        'category_id',
        'action',
        'description',
        'ip_address',
        'performed_by',
    ];

    protected $casts = [
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];

    public function category()
    {
        return $this->belongsTo(MerCategory::class, 'category_id');
    }
}
