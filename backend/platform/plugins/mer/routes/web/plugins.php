<?php

use Botble\Mer\Http\Controllers\MerShellController;
use Botble\Mer\Http\Controllers\PluginManagerController;
use Illuminate\Support\Facades\Route;

// Quản lý & Cấu hình Plugins hệ sinh thái MER
Route::get('plugins', [MerShellController::class, 'plugins'])->name('plugins.index');
Route::get('plugins/data', [PluginManagerController::class, 'data'])->name('plugins.data');
Route::post('plugins/toggle', [PluginManagerController::class, 'toggle'])->name('plugins.toggle');
