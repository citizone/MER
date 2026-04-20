<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;

class MerFrontendPage extends BaseModel
{
    protected $table = 'mer_frontend_pages';

    protected $fillable = [
        'page_key',
        'group_key',
        'name',
        'route_path',
        'status',
        'sort_order',
        'preview_image',
        'config',
        'meta',
        'notes',
        'created_by',
        'updated_by',
    ];

    protected $casts = [
        'sort_order' => 'integer',
        'config' => 'array',
        'meta' => 'array',
        'created_by' => 'integer',
        'updated_by' => 'integer',
        'created_at' => 'datetime',
        'updated_at' => 'datetime',
    ];
}
