<?php

use Botble\Mer\Http\Controllers\API\ApiPluginExtensionsController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER API v2 - 26 Plugins Integration Engine Routes
|--------------------------------------------------------------------------
| RESTful endpoints connecting:
| - Analytics (Google Analytics GA4 Metrics, Page Views, Referrers, Browsers)
| - Captcha (reCAPTCHA, Turnstile, Math Captcha API)
| - Social Login (OAuth Providers, Client IDs, Auth URLs, Callbacks)
| - Language Advanced (Per-model Translation Attributes)
| - Backup Enhanced (Restore, Download, Delete)
| - Audit Log Enhanced (Details, Bulk Purge)
| - Contact Enhanced (Mark Read/Unread, Email Reply)
| - Custom Fields Enhanced (Field Groups & Items CRUD)
*/

// 1. Google Analytics Engine
Route::prefix('analytics')->as('analytics.')->group(function (): void {
    Route::get('general', [ApiPluginExtensionsController::class, 'getAnalyticsGeneral'])->name('general');
    Route::get('top-pages', [ApiPluginExtensionsController::class, 'getAnalyticsTopPages'])->name('top-pages');
    Route::get('referrers', [ApiPluginExtensionsController::class, 'getAnalyticsReferrers'])->name('referrers');
    Route::get('browsers', [ApiPluginExtensionsController::class, 'getAnalyticsBrowsers'])->name('browsers');
    Route::get('settings', [ApiPluginExtensionsController::class, 'getAnalyticsSettings'])->name('settings.get');
    Route::post('settings', [ApiPluginExtensionsController::class, 'saveAnalyticsSettings'])->name('settings.save');
});

// 2. Captcha & Anti-Spam Security Engine
Route::prefix('captcha')->as('captcha.')->group(function (): void {
    Route::get('settings', [ApiPluginExtensionsController::class, 'getCaptchaSettings'])->name('settings.get');
    Route::post('settings', [ApiPluginExtensionsController::class, 'saveCaptchaSettings'])->name('settings.save');
    Route::get('math', [ApiPluginExtensionsController::class, 'getMathCaptcha'])->name('math');
    Route::post('verify', [ApiPluginExtensionsController::class, 'verifyCaptcha'])->name('verify');
});

// 3. Social Login OAuth Engine
Route::prefix('social-login')->as('social-login.')->group(function (): void {
    Route::get('providers', [ApiPluginExtensionsController::class, 'getSocialLoginProviders'])->name('providers');
    Route::get('settings', [ApiPluginExtensionsController::class, 'getSocialLoginSettings'])->name('settings.get');
    Route::post('settings', [ApiPluginExtensionsController::class, 'saveSocialLoginSettings'])->name('settings.save');
    Route::get('auth-url/{provider}', [ApiPluginExtensionsController::class, 'getSocialLoginAuthUrl'])->name('auth-url');
    Route::post('callback/{provider}', [ApiPluginExtensionsController::class, 'handleSocialLoginCallback'])->name('callback');
});

// 4. Language Advanced (Model Field Translation Engine)
Route::prefix('language-advanced')->as('language-advanced.')->group(function (): void {
    Route::get('translations', [ApiPluginExtensionsController::class, 'getLanguageAdvancedTranslations'])->name('translations.get');
    Route::post('translations', [ApiPluginExtensionsController::class, 'saveLanguageAdvancedTranslations'])->name('translations.save');
});

// 5. System Backups Enhanced Operations
Route::prefix('backups')->as('backups.')->group(function (): void {
    Route::post('{folder}/restore', [ApiPluginExtensionsController::class, 'restoreBackup'])->name('restore');
    Route::delete('{folder}', [ApiPluginExtensionsController::class, 'deleteBackup'])->name('destroy');
    Route::get('{folder}/download', [ApiPluginExtensionsController::class, 'downloadBackup'])->name('download');
});

// 6. Audit Log Enhanced Operations
Route::prefix('audit-logs')->as('audit-logs.')->group(function (): void {
    Route::get('{id}', [ApiPluginExtensionsController::class, 'getAuditLog'])->name('show');
    Route::delete('/', [ApiPluginExtensionsController::class, 'clearAuditLogs'])->name('clear');
});

// 7. Contact CRM Enhanced Operations
Route::prefix('contacts')->as('contacts.')->group(function (): void {
    Route::put('{id}/status', [ApiPluginExtensionsController::class, 'updateContactStatus'])->name('status');
    Route::post('{id}/reply', [ApiPluginExtensionsController::class, 'replyContact'])->name('reply');
});

// 8. Custom Fields Management Engine
Route::prefix('custom-fields')->as('custom-fields.')->group(function (): void {
    Route::get('groups', [ApiPluginExtensionsController::class, 'getFieldGroups'])->name('groups.index');
    Route::get('groups/{id}', [ApiPluginExtensionsController::class, 'getFieldGroup'])->name('groups.show');
    Route::post('groups', [ApiPluginExtensionsController::class, 'createFieldGroup'])->name('groups.store');
    Route::put('groups/{id}', [ApiPluginExtensionsController::class, 'updateFieldGroup'])->name('groups.update');
    Route::delete('groups/{id}', [ApiPluginExtensionsController::class, 'deleteFieldGroup'])->name('groups.destroy');
    Route::post('groups/{id}/items', [ApiPluginExtensionsController::class, 'saveFieldItems'])->name('groups.items.save');
});

// 9. Career & Recruitment Engine
Route::prefix('careers')->as('careers.')->group(function (): void {
    Route::get('/', [ApiPluginExtensionsController::class, 'getCareers'])->name('index');
    Route::post('/', [ApiPluginExtensionsController::class, 'createCareer'])->name('store');
    Route::get('{id}', [ApiPluginExtensionsController::class, 'getCareer'])->name('show');
    Route::put('{id}', [ApiPluginExtensionsController::class, 'updateCareer'])->name('update');
    Route::delete('{id}', [ApiPluginExtensionsController::class, 'deleteCareer'])->name('destroy');
    Route::post('{id}/apply', [ApiPluginExtensionsController::class, 'applyCareer'])->name('apply');
});

// 10. Announcements Notification Engine
Route::prefix('announcements')->as('announcements.')->group(function (): void {
    Route::get('active', [ApiPluginExtensionsController::class, 'getActiveAnnouncements'])->name('active');
    Route::get('settings', [ApiPluginExtensionsController::class, 'getAnnouncementSettings'])->name('settings.get');
    Route::post('settings', [ApiPluginExtensionsController::class, 'saveAnnouncementSettings'])->name('settings.save');
    Route::get('/', [ApiPluginExtensionsController::class, 'getAnnouncements'])->name('index');
    Route::post('/', [ApiPluginExtensionsController::class, 'createAnnouncement'])->name('store');
    Route::get('{id}', [ApiPluginExtensionsController::class, 'getAnnouncement'])->name('show');
    Route::put('{id}', [ApiPluginExtensionsController::class, 'updateAnnouncement'])->name('update');
    Route::delete('{id}', [ApiPluginExtensionsController::class, 'deleteAnnouncement'])->name('destroy');
});

// 11. Cookie Consent Engine
Route::prefix('cookie-consent')->as('cookie-consent.')->group(function (): void {
    Route::get('settings', [ApiPluginExtensionsController::class, 'getCookieConsentSettings'])->name('settings.get');
    Route::post('settings', [ApiPluginExtensionsController::class, 'saveCookieConsentSettings'])->name('settings.save');
});

// 12. AI Writer Engine
Route::prefix('ai-writer')->as('ai-writer.')->group(function (): void {
    Route::get('settings', [ApiPluginExtensionsController::class, 'getAiWriterSettings'])->name('settings.get');
    Route::post('settings', [ApiPluginExtensionsController::class, 'saveAiWriterSettings'])->name('settings.save');
    Route::post('generate', [ApiPluginExtensionsController::class, 'generateAiContent'])->name('generate');
});

// 13. Shippo Logistics Engine
Route::prefix('shippo')->as('shippo.')->group(function (): void {
    Route::get('settings', [ApiPluginExtensionsController::class, 'getShippoSettings'])->name('settings.get');
    Route::post('settings', [ApiPluginExtensionsController::class, 'saveShippoSettings'])->name('settings.save');
    Route::post('rates', [ApiPluginExtensionsController::class, 'calculateShippoRates'])->name('rates');
});

// 14. RSS Feeds Engine
Route::prefix('rss-feeds')->as('rss-feeds.')->group(function (): void {
    Route::get('/', [ApiPluginExtensionsController::class, 'getRssFeeds'])->name('index');
});

// 15. Additional Payment Gateways Engine (Mollie, Paystack, Razorpay, SslCommerz)
Route::prefix('payments/gateways')->as('payments.gateways.')->group(function (): void {
    Route::post('mollie', [ApiPluginExtensionsController::class, 'saveMollieSettings'])->name('mollie');
    Route::post('paystack', [ApiPluginExtensionsController::class, 'savePaystackSettings'])->name('paystack');
    Route::post('razorpay', [ApiPluginExtensionsController::class, 'saveRazorpaySettings'])->name('razorpay');
    Route::post('sslcommerz', [ApiPluginExtensionsController::class, 'saveSslCommerzSettings'])->name('sslcommerz');
});
