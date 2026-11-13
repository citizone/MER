<?php

use Botble\Mer\Http\Controllers\MerDailyReportController;
use Botble\Mer\Http\Controllers\MerShellController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER Daily Report & End-of-Day (EOD) Operations Routes
|--------------------------------------------------------------------------
*/

Route::get('daily-report', [MerShellController::class, 'dailyReport'])->name('daily-report.index');
Route::get('daily-report/data', [MerDailyReportController::class, 'data'])->name('daily-report.data');
Route::post('daily-report/approve-order', [MerDailyReportController::class, 'approveOrder'])->name('daily-report.approve-order');
Route::post('daily-report/send-customer-email', [MerDailyReportController::class, 'sendCustomerEmail'])->name('daily-report.send-customer-email');
Route::post('daily-report/send-zalo-message', [MerDailyReportController::class, 'sendZaloMessage'])->name('daily-report.send-zalo-message');
Route::post('daily-report/save-settings', [MerDailyReportController::class, 'saveSettings'])->name('daily-report.save-settings');
