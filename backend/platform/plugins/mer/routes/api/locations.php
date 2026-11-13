<?php

use Botble\Mer\Http\Controllers\API\ApiContentExtensionController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER API v2 - Locations (Địa giới hành chính) Routes
|--------------------------------------------------------------------------
| Quốc gia, Tỉnh / Thành phố, Quận / Huyện phục vụ vận chuyển & Dropdown Checkout
*/

Route::prefix('locations')->name('locations.')->group(function (): void {
    Route::get('countries', [ApiContentExtensionController::class, 'getCountries'])->name('countries');
    Route::get('states', [ApiContentExtensionController::class, 'getStates'])->name('states');
    Route::get('states/{id}', [ApiContentExtensionController::class, 'getState'])->name('states.show');
    Route::get('cities', [ApiContentExtensionController::class, 'getCities'])->name('cities');
    Route::get('cities/{id}', [ApiContentExtensionController::class, 'getCity'])->name('cities.show');
    Route::get('tree', [ApiContentExtensionController::class, 'getLocationTree'])->name('tree');
});
