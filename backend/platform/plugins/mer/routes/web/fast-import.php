<?php

use Botble\Mer\Http\Controllers\FastProductImportController;
use Botble\Mer\Http\Controllers\MerShellController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER Web Routes - Đăng Nhanh Sản Phẩm Bằng AI & Dữ Liệu Thô (Fast Importer)
|--------------------------------------------------------------------------
*/

Route::get('fast-import', [MerShellController::class, 'fastImport'])->name('fast-import.index');
Route::post('fast-import/preview', [FastProductImportController::class, 'preview'])->name('fast-import.preview');
Route::post('fast-import/process', [FastProductImportController::class, 'process'])->name('fast-import.process');
