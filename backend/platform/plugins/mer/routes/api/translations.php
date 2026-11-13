<?php

use Botble\Mer\Http\Controllers\API\ApiContentExtensionController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER API v2 - Translations & i18n Dictionary Routes
|--------------------------------------------------------------------------
| Tải file từ điển ngôn ngữ theo locale (vi, en) phục vụ đa ngôn ngữ Frontend
*/

Route::prefix('translations')->name('translations.')->group(function (): void {
    Route::get('locales', [ApiContentExtensionController::class, 'getLocales'])->name('locales');
    Route::get('{locale}', [ApiContentExtensionController::class, 'getTranslations'])->name('get');
    Route::post('{locale}', [ApiContentExtensionController::class, 'updateTranslations'])->name('update');
});
