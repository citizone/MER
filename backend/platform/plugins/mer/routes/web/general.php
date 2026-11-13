<?php

use Botble\Mer\Http\Controllers\LogController;
use Botble\Mer\Http\Controllers\MerAdminDataController;
use Botble\Mer\Http\Controllers\MerShellController;
use Botble\Mer\Http\Controllers\PermissionController;
use Botble\Mer\Http\Controllers\SettingsController;
use Illuminate\Support\Facades\Route;

// Cài đặt hệ thống MER
Route::get('settings', [MerShellController::class, 'settings'])->name('settings');
Route::put('settings', [SettingsController::class, 'update'])->name('settings.update');

// Quản lý vai trò & Phân quyền API
Route::get('permissions', [MerShellController::class, 'permissions'])->name('permissions');
Route::get('permissions/data', [MerAdminDataController::class, 'keysAndLogs'])->name('permissions.data');
Route::post('permissions', [PermissionController::class, 'store'])->name('permissions.store');
Route::delete('permissions/{id}', [PermissionController::class, 'destroy'])->name('permissions.destroy');

// API Logs & System Logs
Route::get('logs', fn () => redirect()->route('mer.apis.index', ['tab' => 'logs']))->name('logs');
Route::delete('logs/{id}', [LogController::class, 'destroy'])->name('logs.destroy');
Route::post('logs/clear-all', [LogController::class, 'clear'])->name('logs.clear');
Route::get('project-logs', fn () => redirect()->route('mer.apis.index', ['tab' => 'logs']))->name('project-logs');
