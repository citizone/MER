<?php

use Botble\Base\Facades\BaseHelper;
use Illuminate\Support\Facades\Route;

if (! empty(BaseHelper::getAdminPrefix())) {
    Route::get('/', function () {
        return redirect('/' . BaseHelper::getAdminPrefix());
    });
}

Route::get('/debug-routes', function () {
    $routes = collect(\Illuminate\Support\Facades\Route::getRoutes())->map(fn ($r) => [
        'uri' => $r->uri(),
        'methods' => $r->methods(),
        'name' => $r->getName(),
        'action' => $r->getActionName(),
    ]);
    return response()->json($routes->values());
});

Route::get('/debug-error-log', function () {
    $out = [];
    $logFiles = glob(storage_path('logs/*.log')) ?: [];
    $allFiles = array_merge([
        '/var/log/nginx/php-fpm-error.log',
        '/var/log/nginx/error.log',
    ], $logFiles);

    foreach ($allFiles as $file) {
        if (file_exists($file)) {
            $lines = file($file);
            $out[] = "=== " . $file . " ===\n" . implode('', array_slice($lines, -150));
        } else {
            $out[] = "=== " . $file . " (NOT FOUND) ===";
        }
    }
    return response(implode("\n\n", $out), 200, ['Content-Type' => 'text/plain']);
});

Route::get('/debug-login-trace', function () {
    try {
        $controller = app(\Botble\ACL\Http\Controllers\Auth\LoginController::class);
        $res = $controller->showLoginForm();
        if ($res instanceof \Illuminate\Contracts\View\View) {
            return response($res->render(), 200, ['Content-Type' => 'text/html']);
        }
        return response((string) $res, 200);
    } catch (\Throwable $e) {
        return response(
            "Exception: " . $e->getMessage() . "\n" .
            "File: " . $e->getFile() . ":" . $e->getLine() . "\n\n" .
            "Trace:\n" . $e->getTraceAsString(),
            200,
            ['Content-Type' => 'text/plain']
        );
    }
});
