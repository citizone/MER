<?php

return [
    'api_subdomain' => env('MER_API_SUBDOMAIN', 'api.linhkienanhmap.shop'),
    'storefront_url' => env('MER_STOREFRONT_URL', 'https://mercms.shop'),
    'anhmap_url' => env('MER_ANHMAP_URL', 'https://linhkienanhmap.shop'),
    'api_enabled' => env('MER_API_ENABLED', true),
    'api_rate_limit' => env('MER_API_RATE_LIMIT', 60), // requests per minute
    'api_secret_key' => env('MER_API_SECRET_KEY', 'mer_sk_' . md5('mer_secret_anhmap')),
    'log_enabled' => env('MER_LOG_ENABLED', true),
    'log_retention_days' => env('MER_LOG_RETENTION_DAYS', 30),
];
