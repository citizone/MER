<?php

use Botble\Mer\Http\Controllers\ApiEndpointController;
use Botble\Mer\Http\Controllers\MerAdminDataController;
use Botble\Mer\Http\Controllers\MerShellController;
use Illuminate\Support\Facades\Route;

// Quản lý RESTful API Engine (Vue shell & Actions)
Route::get('apis', [MerShellController::class, 'endpoints'])->name('apis.index');
Route::get('apis/data', [MerAdminDataController::class, 'endpoints'])->name('apis.data');
Route::get('apis/create', fn () => redirect()->route('mer.apis.index', ['action' => 'create']))->name('apis.create');
Route::post('apis', [ApiEndpointController::class, 'store'])->name('apis.store');
Route::get('apis/{id}/edit', fn (int $id) => redirect()->route('mer.apis.index', ['edit' => $id]))->name('apis.edit');
Route::put('apis/{id}', [ApiEndpointController::class, 'update'])->name('apis.update');
Route::delete('apis/{id}', [ApiEndpointController::class, 'destroy'])->name('apis.destroy');
Route::post('apis/{id}/toggle', [ApiEndpointController::class, 'toggle'])->name('apis.toggle');
Route::post('apis/toggle-global', [ApiEndpointController::class, 'toggleGlobal'])->name('apis.toggle-global');
Route::post('apis/sync-defaults', [ApiEndpointController::class, 'syncDefaults'])->name('apis.sync-defaults');
Route::post('apis/scan-system', [ApiEndpointController::class, 'scanSystemRoutes'])->name('apis.scan-system');
Route::post('apis/test', [ApiEndpointController::class, 'test'])->name('apis.test');
Route::get('apis/export', [ApiEndpointController::class, 'export'])->name('apis.export');
Route::post('apis/import', [ApiEndpointController::class, 'import'])->name('apis.import');
