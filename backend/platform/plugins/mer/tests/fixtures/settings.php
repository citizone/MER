<?php

namespace Botble\Mer\Http\Middleware;

function setting(string $key, mixed $default = null): mixed
{
    return $GLOBALS['mer_test_settings'][$key] ?? (in_array($key, ['api_enabled', 'mer_api_v2_enabled'], true) ? true : $default);
}
