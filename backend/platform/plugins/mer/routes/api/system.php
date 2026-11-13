<?php

use Botble\Mer\Http\Controllers\API\ApiContentExtensionController;
use Botble\Mer\Http\Controllers\API\ApiV2Controller;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER API v2 - System & Management Routes
|--------------------------------------------------------------------------
| Discovery, Dashboard, Crons, Settings, Audit Logs & Database Backups
*/

// Discovery (Trả về JSON khi gọi API, hoặc mở trang Docs nếu truy cập bằng trình duyệt)
Route::get('/', function (Request $request) {
    if (! $request->wantsJson() && str_contains($request->header('Accept', ''), 'text/html')) {
        return redirect()->route('mer.docs.v2');
    }
    return app(ApiV2Controller::class)->index();
})->name('index');

// Dashboard stats & Store Info
Route::get('dashboard', [ApiV2Controller::class, 'dashboard'])->name('dashboard');
Route::get('store-info', [ApiV2Controller::class, 'getStoreInfo'])->name('store-info');

// 1. Cron Jobs API
Route::get('crons', [ApiV2Controller::class, 'getCrons'])->name('crons.index');
Route::post('crons/{id}/run', [ApiV2Controller::class, 'runCron'])->name('crons.run');
Route::put('crons/{id}/toggle', [ApiV2Controller::class, 'toggleCron'])->name('crons.toggle');

// 2. Settings & Permissions API
Route::get('settings', [ApiV2Controller::class, 'getSettings'])->name('settings.get');
Route::post('settings', [ApiV2Controller::class, 'saveSettings'])->name('settings.save');
Route::get('permissions', [ApiV2Controller::class, 'permissions'])->name('permissions');

// 3. Logs & Audit API
Route::get('logs', [ApiV2Controller::class, 'logs'])->name('logs.index');
Route::delete('logs', [ApiV2Controller::class, 'clearLogs'])->name('logs.clear');
Route::get('project-logs', [ApiV2Controller::class, 'projectLogs'])->name('project-logs.index');
Route::delete('project-logs', [ApiV2Controller::class, 'clearProjectLogs'])->name('project-logs.clear');
Route::get('audit-logs', [ApiV2Controller::class, 'getAuditLogs'])->name('audit-logs.index');
Route::get('request-logs', [ApiContentExtensionController::class, 'getRequestLogs'])->name('request-logs.index');
Route::delete('request-logs', [ApiContentExtensionController::class, 'clearRequestLogs'])->name('request-logs.clear');

// 4. Geographic & Location API
Route::get('locations/states', [ApiV2Controller::class, 'getStates'])->name('locations.states');
Route::get('locations/cities', [ApiV2Controller::class, 'getCities'])->name('locations.cities');

// 5. System Backup API
Route::get('backups', [ApiV2Controller::class, 'getBackups'])->name('backups.index');
Route::post('backups/run', [ApiV2Controller::class, 'createBackup'])->name('backups.store');
Route::post('backups/database', function (Request $request) {
    $target = $request->input('target', 'all');
    $keepDays = (int) $request->input('keep_days', 7);
    $exitCode = Artisan::call('mer:backup-db', ['target' => $target, '--keep-days' => $keepDays]);
    return response()->json([
        'error' => $exitCode !== 0,
        'message' => $exitCode === 0 ? trans('plugins/mer::mer.backup_database_success') : trans('plugins/mer::mer.backup_database_error'),
        'output' => Artisan::output(),
    ]);
})->name('backups.database');

// 6. MER RESTful API Engine Management Routes
Route::prefix('mer')->name('mer.')->group(function (): void {
    // API Endpoints Registry
    Route::get('api-endpoints', [ApiV2Controller::class, 'getApiEndpoints'])->name('api-endpoints.index');
    Route::post('api-endpoints', [ApiV2Controller::class, 'createApiEndpoint'])->name('api-endpoints.store');
    Route::put('api-endpoints/{id}', [ApiV2Controller::class, 'updateApiEndpoint'])->name('api-endpoints.update');
    Route::delete('api-endpoints/{id}', [ApiV2Controller::class, 'deleteApiEndpoint'])->name('api-endpoints.destroy');
    Route::post('api-endpoints/{id}/toggle', [ApiV2Controller::class, 'toggleApiEndpoint'])->name('api-endpoints.toggle');
    Route::post('api-endpoints/sync-defaults', [ApiV2Controller::class, 'syncDefaultApiEndpoints'])->name('api-endpoints.sync');

    // API Keys Management
    Route::get('api-keys', [ApiV2Controller::class, 'getApiKeys'])->name('api-keys.index');
    Route::post('api-keys', [ApiV2Controller::class, 'createApiKey'])->name('api-keys.store');
    Route::delete('api-keys/{id}', [ApiV2Controller::class, 'deleteApiKey'])->name('api-keys.destroy');

    // API Logs
    Route::get('api-logs', [ApiV2Controller::class, 'getApiLogs'])->name('api-logs.index');
    Route::delete('api-logs', [ApiV2Controller::class, 'clearApiLogs'])->name('api-logs.clear');
});

