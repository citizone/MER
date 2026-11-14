<?php

use Botble\Base\Facades\BaseHelper;
use Illuminate\Support\Facades\Route;

// Đảm bảo routes quản trị Admin (access.login, access.logout, dashboard.index) luôn tồn tại 100%
Route::get('admin/login', fn () => redirect()->route('access.login'));
Route::get('admin', fn () => redirect('/'));

Route::group(['middleware' => ['web', 'core']], function (): void {
    Route::group(['middleware' => 'guest'], function (): void {
        Route::get('login', [\Botble\ACL\Http\Controllers\Auth\LoginController::class, 'showLoginForm'])->name('access.login');
        Route::post('login', [\Botble\ACL\Http\Controllers\Auth\LoginController::class, 'login'])->name('access.login.post');

        Route::get('password/reset', [\Botble\ACL\Http\Controllers\Auth\ForgotPasswordController::class, 'showLinkRequestForm'])
            ->name('access.password.request');
        Route::post('password/email', [\Botble\ACL\Http\Controllers\Auth\ForgotPasswordController::class, 'sendResetLinkEmail'])
            ->name('access.password.email');

        Route::get('password/reset/{token}', [\Botble\ACL\Http\Controllers\Auth\ResetPasswordController::class, 'showResetForm'])
            ->name('access.password.reset');
        Route::post('password/reset', [\Botble\ACL\Http\Controllers\Auth\ResetPasswordController::class, 'reset'])
            ->name('access.password.reset.post');
    });

    Route::get('logout', [
        'as' => 'access.logout',
        'uses' => '\Botble\ACL\Http\Controllers\Auth\LoginController@logout',
        'permission' => false,
    ]);
});

// Chạy sau khi các plugin (như Ecommerce) đã nạp xong để bảo đảm route login của ACL Admin không bị ghi đè
app()->booted(function (): void {
    Route::group(['middleware' => ['web', 'core']], function (): void {
        Route::group(['middleware' => 'guest'], function (): void {
            Route::get('login', [\Botble\ACL\Http\Controllers\Auth\LoginController::class, 'showLoginForm'])->name('access.login');
            Route::post('login', [\Botble\ACL\Http\Controllers\Auth\LoginController::class, 'login'])->name('access.login.post');

            Route::get('password/reset', [\Botble\ACL\Http\Controllers\Auth\ForgotPasswordController::class, 'showLinkRequestForm'])
                ->name('access.password.request');
            Route::post('password/email', [\Botble\ACL\Http\Controllers\Auth\ForgotPasswordController::class, 'sendResetLinkEmail'])
                ->name('access.password.email');

            Route::get('password/reset/{token}', [\Botble\ACL\Http\Controllers\Auth\ResetPasswordController::class, 'showResetForm'])
                ->name('access.password.reset');
            Route::post('password/reset', [\Botble\ACL\Http\Controllers\Auth\ResetPasswordController::class, 'reset'])
                ->name('access.password.reset.post');
        });

        Route::get('logout', [
            'as' => 'access.logout',
            'uses' => '\Botble\ACL\Http\Controllers\Auth\LoginController@logout',
            'permission' => false,
        ]);
    });
    Route::getRoutes()->refreshNameLookups();
});

if (! empty(BaseHelper::getAdminPrefix())) {
    Route::get('/', function () {
        return redirect('/' . BaseHelper::getAdminPrefix());
    });
} else {
    Route::group(['middleware' => ['web', 'core', 'auth']], function (): void {
        Route::get('', [
            'as' => 'dashboard.index',
            'uses' => '\Botble\Dashboard\Http\Controllers\DashboardController@getDashboard',
            'permission' => false,
        ]);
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
