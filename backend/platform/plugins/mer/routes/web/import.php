<?php

use Botble\Mer\Http\Controllers\ImportController;
use Botble\Mer\Http\Controllers\MerAdminDataController;
use Botble\Mer\Http\Controllers\MerShellController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER Web Routes - Import & Đồng Bộ Dữ Liệu
|--------------------------------------------------------------------------
*/

Route::get('import', [MerShellController::class, 'import'])->name('import.index');
Route::get('import/stats', [MerAdminDataController::class, 'importStats'])->name('import.stats');
Route::post('import/run', [ImportController::class, 'run'])->name('import.run');
