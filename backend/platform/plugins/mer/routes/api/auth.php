<?php

use Botble\Mer\Http\Controllers\API\MerAuthController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER API v2 - Sanctum Authentication Routes
|--------------------------------------------------------------------------
| Đăng ký, Đăng nhập, Profile (Me), Đăng xuất qua Laravel Sanctum & SSO Social Login
*/

Route::prefix('auth')->name('auth.')->group(function (): void {
    Route::post('login', [MerAuthController::class, 'login'])->middleware('throttle:mer-auth')->name('login');
    Route::post('register', [MerAuthController::class, 'register'])->middleware('throttle:mer-auth')->name('register');
    Route::get('me', [MerAuthController::class, 'me'])->name('me');
    Route::post('logout', [MerAuthController::class, 'logout'])->name('logout');

    // Social Login SSO (Google, Facebook, Apple, X)
    Route::post('social/callback', [MerAuthController::class, 'socialCallback'])->middleware('throttle:mer-auth')->name('social.callback');
    Route::post('social/{provider}', [MerAuthController::class, 'socialLogin'])->middleware('throttle:mer-auth')->name('social.provider');
});
