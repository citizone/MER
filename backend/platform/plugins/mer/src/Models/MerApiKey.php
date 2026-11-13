<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;

class MerApiKey extends BaseModel
{
    protected $table = 'mer_api_keys';

    protected $fillable = [
        'name',
        'key',
        'secret',
        'permissions',
        'status',
        'last_used_at',
    ];

    protected $casts = [
        'permissions' => 'array',
        'last_used_at' => 'datetime',
    ];
}
