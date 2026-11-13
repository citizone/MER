<?php

namespace Botble\Mer\Models;

use Botble\Base\Models\BaseModel;

class MerApiLog extends BaseModel
{
    protected $table = 'mer_api_logs';

    protected $fillable = [
        'method',
        'path',
        'url',
        'ip_address',
        'status_code',
        'response_time',
        'request_headers',
        'request_body',
        'response_body',
        'user_agent',
    ];

    protected $casts = [
        'status_code' => 'integer',
        'response_time' => 'float',
    ];
}
