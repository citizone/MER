<?php

use Illuminate\Support\Facades\Route;
use Botble\Mer\Http\Controllers\Api\ProfileApiController;
use Botble\Mer\Http\Controllers\Api\LogApiController;
use Botble\Mer\Http\Controllers\Api\CategoryApiController;
use Botble\Mer\Http\Controllers\Api\ProductCategoryApiController;
use Botble\Mer\Http\Controllers\Api\MerProductApiController;
use Botble\Mer\Http\Controllers\Api\MerPaymentMethodApiController;
use Botble\Mer\Http\Controllers\Api\MerPaymentTransactionApiController;
use Botble\Mer\Http\Controllers\Api\MerPaymentSettingApiController;
use Botble\Mer\Http\Controllers\Api\MerPaymentLogApiController;
use Botble\Mer\Http\Controllers\Api\MerAffiliateApiController;
use Botble\Mer\Http\Controllers\Api\MerCustomerAffiliateApiController;
use Botble\Mer\Http\Controllers\Api\MerBlogsApiController;
use Botble\Mer\Http\Controllers\Api\MerContactPageApiController;
use Botble\Mer\Http\Controllers\Api\MerFrontendPageApiController;
use Botble\Mer\Http\Controllers\Api\MerHomeDataApiController;
use Botble\Mer\Http\Controllers\Api\MerAdminHubApiController;
use Botble\Mer\Http\Controllers\Api\MerDashboardApiController;
use Botble\Mer\Http\Controllers\Api\MerAdminDashboardApiController;
use Botble\Mer\Http\Controllers\Api\MerAdminAuthController;
use Botble\Mer\Http\Controllers\Api\MerCartApiController;
use Botble\Mer\Http\Controllers\Api\MerCustomerAdminController;
use Botble\Mer\Http\Controllers\Api\MerDiscountAdminController;
use Botble\Mer\Http\Controllers\Api\MerEcommerceCompatApiController;
use Botble\Mer\Http\Controllers\Api\MerMediaApiController;
use Botble\Mer\Http\Controllers\Api\MerIamAdminController;
use Botble\Mer\Http\Controllers\Api\MerOrderReturnApiController;
use Botble\Mer\Http\Controllers\Api\MerInvoiceApiController;
use Botble\Mer\Http\Controllers\Api\MerBlogCategoryApiController;
use Botble\Mer\Http\Controllers\Api\MerBlogTagApiController;
use Botble\Mer\Http\Controllers\Api\MerBlogReportApiController;
use Botble\Mer\Http\Middleware\AuthenticateMerApiToken;
use Botble\Mer\Http\Middleware\OptionalMerApiKeyAccess;
use Botble\Mer\Http\Middleware\EnsureApiTokenAccess;
use Botble\Mer\Http\Middleware\EnsureAdminApiAccess;

// Backward-compatible MER admin auth login alias (legacy clients may omit /mer prefix)
Route::prefix('api/v1')->middleware('api')->group(function (): void {
    Route::post('admin/auth/login', [MerAdminAuthController::class, 'login']);
});

// Ecommerce compatibility APIs backed entirely by MER domain/service code.
Route::prefix('api/v1/ecommerce')->middleware('api')->group(function (): void {
    $merTokenMiddleware = [AuthenticateMerApiToken::class, EnsureApiTokenAccess::class];

    // Customer Auth (Public)
    Route::post('customer/register', [ProfileApiController::class, 'register']);
    Route::post('customer/login', [ProfileApiController::class, 'login']);

    // Catalog
    Route::get('products', [MerProductApiController::class, 'indexLegacy']);
    Route::get('products/{slug}/related', [MerEcommerceCompatApiController::class, 'productsRelated']);
    Route::get('products/{slug}/cross-sale', [MerEcommerceCompatApiController::class, 'productsCrossSale']);
    Route::get('products/{slug}/reviews', [MerEcommerceCompatApiController::class, 'productReviews']);
    Route::get('products/{slug}', [MerProductApiController::class, 'showLegacy']);
    Route::get('product-variation/{id}', [MerEcommerceCompatApiController::class, 'productVariation']);

    Route::get('product-categories', [ProductCategoryApiController::class, 'index']);
    Route::get('product-categories/{id}/products', [MerEcommerceCompatApiController::class, 'productCategoryProducts']);
    Route::get('product-categories/{slug}', [ProductCategoryApiController::class, 'show']);

    Route::get('brands', [MerEcommerceCompatApiController::class, 'brandsIndex']);
    Route::get('brands/{id}/products', [MerEcommerceCompatApiController::class, 'brandProducts']);
    Route::get('brands/{slug}', [MerEcommerceCompatApiController::class, 'brandShow']);

    Route::get('filters', [MerEcommerceCompatApiController::class, 'filters']);
    Route::get('flash-sales', [MerEcommerceCompatApiController::class, 'flashSales']);

    // Orders tracking (Public)
    Route::post('orders/tracking', [MerEcommerceCompatApiController::class, 'ordersTracking']);
    Route::get('download/{token}/{order_id}', [MerEcommerceCompatApiController::class, 'downloadFile']);
    Route::get('orders/download-proof/{token}/{order_id}', [MerEcommerceCompatApiController::class, 'downloadProofFile']);
    Route::get('checkout/cart/{id}', [MerEcommerceCompatApiController::class, 'checkoutCartProcess']);

    // Cart + coupon + list-like features (Guest or customer token)
    Route::group(['middleware' => [OptionalMerApiKeyAccess::class]], function (): void {
        Route::post('cart/refresh', [MerEcommerceCompatApiController::class, 'cartRefresh']);
        Route::post('cart', [MerEcommerceCompatApiController::class, 'cartStore']);
        Route::post('cart/{id}', [MerEcommerceCompatApiController::class, 'cartStore']);
        Route::put('cart/{id}', [MerEcommerceCompatApiController::class, 'cartUpdate']);
        Route::delete('cart/{id}', [MerEcommerceCompatApiController::class, 'cartDestroy']);
        Route::get('cart/{id}', [MerEcommerceCompatApiController::class, 'cartIndex']);

        Route::get('coupons', [MerEcommerceCompatApiController::class, 'couponsIndex']);
        Route::post('coupon/apply', [MerEcommerceCompatApiController::class, 'couponApply']);
        Route::post('coupon/remove', [MerEcommerceCompatApiController::class, 'couponRemove']);

        Route::post('wishlist', [MerEcommerceCompatApiController::class, 'wishlistStore']);
        Route::put('wishlist/{id}', [MerEcommerceCompatApiController::class, 'wishlistUpdate']);
        Route::delete('wishlist/{id}', [MerEcommerceCompatApiController::class, 'wishlistDestroy']);
        Route::get('wishlist/{id}', [MerEcommerceCompatApiController::class, 'wishlistIndex']);

        Route::post('compare', [MerEcommerceCompatApiController::class, 'compareStore']);
        Route::put('compare/{id}', [MerEcommerceCompatApiController::class, 'compareUpdate']);
        Route::delete('compare/{id}', [MerEcommerceCompatApiController::class, 'compareDestroy']);
        Route::get('compare/{id}', [MerEcommerceCompatApiController::class, 'compareIndex']);
    });

    // Store metadata
    Route::get('countries', [MerEcommerceCompatApiController::class, 'countries']);
    Route::get('currencies', [MerEcommerceCompatApiController::class, 'currencies']);
    Route::get('currencies/current', [MerEcommerceCompatApiController::class, 'currentCurrency']);
    Route::post('checkout/taxes/calculate', [MerEcommerceCompatApiController::class, 'checkoutTaxesCalculate']);

    // Customer protected endpoints
    Route::middleware($merTokenMiddleware)->group(function (): void {
        Route::get('customer/profile', [ProfileApiController::class, 'getProfile']);
        Route::post('customer/logout', [ProfileApiController::class, 'logout']);

        Route::get('orders', [\Botble\Mer\Http\Controllers\Api\MerOrderApiController::class, 'index']);
        Route::get('orders/{id}', [\Botble\Mer\Http\Controllers\Api\MerOrderApiController::class, 'show']);
        Route::post('orders/{id}/cancel', [MerEcommerceCompatApiController::class, 'cancelOrder']);
        Route::get('orders/{id}/invoice', [MerEcommerceCompatApiController::class, 'orderInvoice']);
        Route::post('orders/{id}/upload-proof', [MerEcommerceCompatApiController::class, 'orderUploadProof']);
        Route::get('orders/{id}/download-proof', [MerEcommerceCompatApiController::class, 'orderDownloadProof']);
        Route::post('orders/{id}/confirm-delivery', [MerEcommerceCompatApiController::class, 'confirmDelivery']);

        Route::get('addresses', [MerEcommerceCompatApiController::class, 'addressesIndex']);
        Route::post('addresses', [MerEcommerceCompatApiController::class, 'addressesStore']);
        Route::put('addresses/{id}', [MerEcommerceCompatApiController::class, 'addressesUpdate']);
        Route::delete('addresses/{id}', [MerEcommerceCompatApiController::class, 'addressesDestroy']);

        Route::get('reviews', [MerEcommerceCompatApiController::class, 'reviewsIndex']);
        Route::post('reviews', [MerEcommerceCompatApiController::class, 'reviewsStore']);
        Route::delete('reviews/{id}', [MerEcommerceCompatApiController::class, 'reviewsDestroy']);

        Route::get('order-returns', [MerEcommerceCompatApiController::class, 'orderReturnsIndex']);
        Route::get('order-returns/{id}', [MerEcommerceCompatApiController::class, 'orderReturnsShow']);
        Route::post('order-returns', [MerEcommerceCompatApiController::class, 'orderReturnsStore']);
        Route::get('orders/{order_id}/returns', [MerEcommerceCompatApiController::class, 'orderReturnsByOrder']);

        Route::get('downloads', [MerEcommerceCompatApiController::class, 'downloadsIndex']);
        Route::get('downloads/{id}', [MerEcommerceCompatApiController::class, 'downloadsShow']);

        Route::post('delete-account', [MerEcommerceCompatApiController::class, 'deleteAccountStore']);
        Route::post('delete-account/verify', [MerEcommerceCompatApiController::class, 'deleteAccountVerify']);
    });
});

// All Mer APIs under /api/v1/mer prefix
Route::prefix('api/v1/mer')->middleware('api')->group(function () {
    $merTokenMiddleware = [AuthenticateMerApiToken::class, EnsureApiTokenAccess::class, 'mer.exchange.context'];
    $adminApiMiddleware = [...$merTokenMiddleware, EnsureAdminApiAccess::class];
    $customersAdminMiddleware = [...$adminApiMiddleware, 'mer.api.permission:mer.customers.manage', 'mer.feature.enabled:mer.customers'];
    $iamAdminMiddleware = [...$adminApiMiddleware, 'mer.api.permission:mer.admin.access', 'mer.feature.enabled:mer.iam'];
    $discountsAdminMiddleware = [...$adminApiMiddleware, 'mer.api.permission:mer.orders.manage', 'mer.feature.enabled:mer.orders'];
    $contentAdminMiddleware = [...$adminApiMiddleware, 'mer.api.permission:mer.content.manage', 'mer.feature.enabled:mer.content'];
    $catalogAdminMiddleware = [...$adminApiMiddleware, 'mer.api.permission:mer.catalog.manage', 'mer.feature.enabled:mer.catalog'];
    $paymentsAdminMiddleware = [...$adminApiMiddleware, 'mer.api.permission:mer.payments.manage', 'mer.feature.enabled:mer.payments'];
    $ordersAdminMiddleware = [...$adminApiMiddleware, 'mer.api.permission:mer.orders.manage', 'mer.feature.enabled:mer.orders'];
    $affiliateAdminCustomerApiMiddleware = [...$adminApiMiddleware, 'mer.api.permission:mer.affiliate.manage', 'mer.feature.enabled:mer.affiliate'];

    // Customer Auth (Public)
    Route::post('customer/register', [ProfileApiController::class, 'register']);
    Route::post('customer/login', [ProfileApiController::class, 'login']);

    // MER public content APIs (namespace-safe)
    Route::get('contact-page', [MerContactPageApiController::class, 'index']);
    Route::post('contact-page', [MerContactPageApiController::class, 'submit']);

    Route::get('home-data', [MerHomeDataApiController::class, 'index']);

    Route::get('blogs', [MerBlogsApiController::class, 'index']);
    
    // Customer Profile (Authenticated)
    Route::middleware($merTokenMiddleware)->group(function (): void {
        Route::get('customer/profile', [ProfileApiController::class, 'getProfile']);
        Route::put('customer/profile', [ProfileApiController::class, 'updateProfile']);
        Route::match(['put', 'patch'], 'customer/profile/password', [ProfileApiController::class, 'changePassword']);
        Route::get('customer/profile/login-logs', [ProfileApiController::class, 'loginLogs']);
        Route::post('customer/profile/avatar-upload', [ProfileApiController::class, 'uploadAvatar']);
        Route::post('customer/logout', [ProfileApiController::class, 'logout']);
        Route::get('customer/bank-account', [ProfileApiController::class, 'getBankAccount']);
        Route::put('customer/bank-account', [ProfileApiController::class, 'updateBankAccount']);
        Route::get('reviews', [MerEcommerceCompatApiController::class, 'reviewsIndex']);

        // Affiliate API - Submenu #1: Affiliate Customer (Customer-facing)
        Route::prefix('customer/affiliate')->group(function (): void {
            Route::post('apply', [MerCustomerAffiliateApiController::class, 'apply']);
            Route::get('dashboard', [MerCustomerAffiliateApiController::class, 'dashboard']);
            Route::get('network', [MerCustomerAffiliateApiController::class, 'network']);
            Route::get('network/tree', [MerCustomerAffiliateApiController::class, 'networkTree']);
            Route::get('upline', [MerCustomerAffiliateApiController::class, 'upline']);
            Route::get('applications', [MerCustomerAffiliateApiController::class, 'applications']);
            Route::get('links', [MerCustomerAffiliateApiController::class, 'links']);
            Route::post('links', [MerCustomerAffiliateApiController::class, 'storeLink']);
            Route::get('links/{id}', [MerCustomerAffiliateApiController::class, 'link'])->where('id', '[0-9]+');
            Route::put('links/{id}', [MerCustomerAffiliateApiController::class, 'updateLink'])->where('id', '[0-9]+');
            Route::delete('links/{id}', [MerCustomerAffiliateApiController::class, 'destroyLink'])->where('id', '[0-9]+');
            Route::get('commissions', [MerCustomerAffiliateApiController::class, 'commissions']);
            Route::get('payouts', [MerCustomerAffiliateApiController::class, 'payouts']);
            Route::post('payouts', [MerCustomerAffiliateApiController::class, 'createPayout']);
            Route::get('payouts/{id}', [MerCustomerAffiliateApiController::class, 'payout'])->where('id', '[0-9]+');
            Route::get('reports', [MerCustomerAffiliateApiController::class, 'reports']);
            Route::get('rates', [MerCustomerAffiliateApiController::class, 'rates']);
            Route::get('settings', [MerCustomerAffiliateApiController::class, 'settings']);
            Route::post('settings', [MerCustomerAffiliateApiController::class, 'updateSettings']);
            Route::put('settings', [MerCustomerAffiliateApiController::class, 'updateSettings']);
        });
    });

    // Admin Auth (MER only)
    Route::post('admin/auth/login', [MerAdminAuthController::class, 'login']);
    Route::middleware($adminApiMiddleware)->prefix('admin/auth')->group(function (): void {
        Route::get('me', [MerAdminAuthController::class, 'me']);
        Route::post('logout', [MerAdminAuthController::class, 'logout']);
    });

    // Dashboard APIs (Admin access - temporarily public for testing)
    Route::prefix('dashboard')->group(function (): void {
        Route::get('stats', [MerDashboardApiController::class, 'stats']);
        Route::get('revenue-chart', [MerDashboardApiController::class, 'revenueChart']);
        Route::get('top-products', [MerDashboardApiController::class, 'topProducts']);
        Route::get('recent-orders', [MerDashboardApiController::class, 'recentOrders']);
    });
    
    // Customers Management (MER admin access)
    Route::middleware($customersAdminMiddleware)->group(function (): void {
        // Preferred endpoint namespace for admin-main
        Route::prefix('admin/customers')->group(function (): void {
            Route::get('stats', [MerCustomerAdminController::class, 'stats']);
            Route::get('options', [MerCustomerAdminController::class, 'options']);
            Route::post('bulk', [MerCustomerAdminController::class, 'bulk']);
            Route::get('', [MerCustomerAdminController::class, 'index']);
            Route::post('', [MerCustomerAdminController::class, 'store']);
            Route::get('{id}', [MerCustomerAdminController::class, 'show'])->whereNumber('id');
            Route::match(['put', 'patch'], '{id}', [MerCustomerAdminController::class, 'update'])->whereNumber('id');
            Route::delete('{id}', [MerCustomerAdminController::class, 'destroy'])->whereNumber('id');
        });

        // Backward-compatible aliases
        Route::get('customers/stats', [MerCustomerAdminController::class, 'stats']);
        Route::get('customers/options', [MerCustomerAdminController::class, 'options']);
        Route::post('customers/bulk', [MerCustomerAdminController::class, 'bulk']);
        Route::get('customers', [MerCustomerAdminController::class, 'index']);
        Route::post('customers', [MerCustomerAdminController::class, 'store']);
        Route::get('customers/{id}', [MerCustomerAdminController::class, 'show'])->whereNumber('id');
        Route::match(['put', 'patch'], 'customers/{id}', [MerCustomerAdminController::class, 'update'])->whereNumber('id');
        Route::delete('customers/{id}', [MerCustomerAdminController::class, 'destroy'])->whereNumber('id');
    });

    // MER IAM (Admin access, independent from Botble ACL)
    Route::middleware($iamAdminMiddleware)->prefix('admin')->group(function (): void {
        Route::get('roles', [MerIamAdminController::class, 'roles']);
        Route::post('roles', [MerIamAdminController::class, 'storeRole']);
        Route::get('roles/{id}', [MerIamAdminController::class, 'showRole'])->whereNumber('id');
        Route::match(['put', 'patch'], 'roles/{id}', [MerIamAdminController::class, 'updateRole'])->whereNumber('id');
        Route::get('roles/{id}/permissions', [MerIamAdminController::class, 'rolePermissions'])->whereNumber('id');
        Route::match(['put', 'patch'], 'roles/{id}/permissions', [MerIamAdminController::class, 'updateRolePermissions'])->whereNumber('id');
        Route::delete('roles/{id}', [MerIamAdminController::class, 'destroyRole'])->whereNumber('id');

        Route::get('permissions', [MerIamAdminController::class, 'permissions']);
        Route::post('permissions', [MerIamAdminController::class, 'storePermission']);
        Route::get('permissions/{flag}/roles', [MerIamAdminController::class, 'permissionRolesByFlag'])->where('flag', '[A-Za-z0-9._\-]+');
        Route::get('permissions/{flag}', [MerIamAdminController::class, 'showPermissionByFlag'])->where('flag', '[A-Za-z0-9._\-]+');
        Route::match(['put', 'patch'], 'permissions/{flag}', [MerIamAdminController::class, 'updatePermissionByFlag'])->where('flag', '[A-Za-z0-9._\-]+');
        Route::delete('permissions/{flag}', [MerIamAdminController::class, 'destroyPermissionByFlag'])->where('flag', '[A-Za-z0-9._\-]+');

        Route::match(['put', 'patch'], 'users/{id}/roles', [MerIamAdminController::class, 'updateUserRoles'])->whereNumber('id');
        Route::match(['put', 'patch'], 'users/{id}/permissions', [MerIamAdminController::class, 'updateUserPermissions'])->whereNumber('id');
        Route::get('users/{id}/permissions/effective', [MerIamAdminController::class, 'effectiveUserPermissions'])->whereNumber('id');
    });

    // Public checkout discount read APIs (admin token still receives full admin payload)
    Route::get('discounts', [MerDiscountAdminController::class, 'index']);
    Route::get('discounts/{id}', [MerDiscountAdminController::class, 'show'])->whereNumber('id');

    // Discounts Management (MER admin access)
    Route::middleware($discountsAdminMiddleware)->group(function (): void {
        // Preferred endpoint namespace for admin-main
        Route::prefix('admin/discounts')->group(function (): void {
            Route::get('stats', [MerDiscountAdminController::class, 'stats']);
            Route::get('options', [MerDiscountAdminController::class, 'options']);
            Route::post('bulk', [MerDiscountAdminController::class, 'bulk']);
            Route::get('', [MerDiscountAdminController::class, 'index']);
            Route::post('', [MerDiscountAdminController::class, 'store']);
            Route::get('{id}', [MerDiscountAdminController::class, 'show'])->whereNumber('id');
            Route::match(['put', 'patch'], '{id}', [MerDiscountAdminController::class, 'update'])->whereNumber('id');
            Route::delete('{id}', [MerDiscountAdminController::class, 'destroy'])->whereNumber('id');
        });

        // Backward-compatible aliases
        Route::get('discounts/stats', [MerDiscountAdminController::class, 'stats']);
        Route::get('discounts/options', [MerDiscountAdminController::class, 'options']);
        Route::post('discounts/bulk', [MerDiscountAdminController::class, 'bulk']);
        Route::post('discounts', [MerDiscountAdminController::class, 'store']);
        Route::match(['put', 'patch'], 'discounts/{id}', [MerDiscountAdminController::class, 'update'])->whereNumber('id');
        Route::delete('discounts/{id}', [MerDiscountAdminController::class, 'destroy'])->whereNumber('id');
    });

    // Activity Logs (Admin)
    Route::middleware($contentAdminMiddleware)->group(function (): void {
        Route::put('contact-page', [MerContactPageApiController::class, 'update']);
        Route::get('contact-submissions', [MerContactPageApiController::class, 'submissions']);

        Route::put('home-data', [MerHomeDataApiController::class, 'update']);

        Route::get('blogs/settings', [MerBlogsApiController::class, 'settings']);
        Route::put('blogs', [MerBlogsApiController::class, 'update']);
        Route::get('blogs/all', [MerBlogsApiController::class, 'getAll']);
        Route::get('blogs/slug/{slug}', [MerBlogsApiController::class, 'getBySlug']);
        Route::get('blogs/id/{id}', [MerBlogsApiController::class, 'getById'])->whereNumber('id');
        Route::post('blogs/post', [MerBlogsApiController::class, 'store']);
        Route::put('blogs/post/{id}', [MerBlogsApiController::class, 'updatePost'])->whereNumber('id');
        Route::delete('blogs/post/{id}', [MerBlogsApiController::class, 'deletePost'])->whereNumber('id');

        Route::get('blog-categories', [MerBlogCategoryApiController::class, 'index']);
        Route::post('blog-categories', [MerBlogCategoryApiController::class, 'store']);
        Route::get('blog-categories/{id}', [MerBlogCategoryApiController::class, 'show'])->whereNumber('id');
        Route::match(['put', 'patch'], 'blog-categories/{id}', [MerBlogCategoryApiController::class, 'update'])->whereNumber('id');
        Route::delete('blog-categories/{id}', [MerBlogCategoryApiController::class, 'destroy'])->whereNumber('id');

        Route::get('blog-tags', [MerBlogTagApiController::class, 'index']);
        Route::post('blog-tags', [MerBlogTagApiController::class, 'store']);
        Route::get('blog-tags/{id}', [MerBlogTagApiController::class, 'show'])->whereNumber('id');
        Route::match(['put', 'patch'], 'blog-tags/{id}', [MerBlogTagApiController::class, 'update'])->whereNumber('id');
        Route::delete('blog-tags/{id}', [MerBlogTagApiController::class, 'destroy'])->whereNumber('id');

        Route::get('blog-reports', [MerBlogReportApiController::class, 'index']);

        Route::get('admin/dashboard', [MerAdminDashboardApiController::class, 'index']);
        Route::get('logs', [LogApiController::class, 'index']);
        Route::delete('logs/{id}', [LogApiController::class, 'destroy']);
        Route::delete('logs', [LogApiController::class, 'deleteAll']);
    });
    
    // Categories (Public read)
    Route::get('categories', [CategoryApiController::class, 'index']);
    Route::get('categories/{id}', [CategoryApiController::class, 'show']);

    // Categories (Admin write)
    Route::middleware($catalogAdminMiddleware)->group(function (): void {
        Route::post('categories', [CategoryApiController::class, 'store']);
        Route::put('categories/{id}', [CategoryApiController::class, 'update']);
        Route::delete('categories/{id}', [CategoryApiController::class, 'destroy']);
    });

    // Product Categories (Public read)
    Route::get('product-categories', [ProductCategoryApiController::class, 'index']);
    Route::get('product-categories/{id}', [ProductCategoryApiController::class, 'show']);

    // Product Categories (Admin write)
    Route::middleware($catalogAdminMiddleware)->group(function (): void {
        Route::post('product-categories', [ProductCategoryApiController::class, 'store']);
        Route::put('product-categories/{id}', [ProductCategoryApiController::class, 'update']);
        Route::delete('product-categories/{id}', [ProductCategoryApiController::class, 'destroy']);
    });
    
    // Product (Public read)
    Route::get('product', [MerProductApiController::class, 'index']);
    Route::get('product/{id}', [MerProductApiController::class, 'show']);

    // Product (Admin write)
    Route::middleware($catalogAdminMiddleware)->group(function (): void {
        Route::post('product', [MerProductApiController::class, 'store']);
        Route::put('product/{id}', [MerProductApiController::class, 'update']);
        Route::delete('product/{id}', [MerProductApiController::class, 'destroy']);
    });

    // Products (legacy alias - kept for backward compatibility)
    Route::get('products', [MerProductApiController::class, 'indexLegacy']);
    Route::get('products/{id}', [MerProductApiController::class, 'showLegacy']);

    // Products (legacy write aliases - Admin write)
    Route::middleware($catalogAdminMiddleware)->group(function (): void {
        Route::post('products', [MerProductApiController::class, 'storeLegacy']);
        Route::put('products/{id}', [MerProductApiController::class, 'updateLegacy']);
        Route::delete('products/{id}', [MerProductApiController::class, 'destroyLegacy']);
    });

    // Mer Media (Authenticated: customer or Mer admin)
    Route::middleware($merTokenMiddleware)->prefix('media')->group(function (): void {
        Route::get('albums', [MerMediaApiController::class, 'albums']);
        Route::post('albums', [MerMediaApiController::class, 'storeAlbum']);
        Route::post('albums/{albumId}/items', [MerMediaApiController::class, 'attachAlbumItems'])->whereNumber('albumId');
        Route::get('files', [MerMediaApiController::class, 'files']);
        Route::post('files/upload', [MerMediaApiController::class, 'upload']);
    });

    // Cart (Mer custom cart APIs)
    Route::group(['middleware' => [OptionalMerApiKeyAccess::class]], function (): void {
        Route::get('cart', [MerCartApiController::class, 'index']);
        Route::post('cart', [MerCartApiController::class, 'store']);
        Route::match(['put', 'patch'], 'cart/items/{productId}', [MerCartApiController::class, 'updateItem'])->whereNumber('productId');
        Route::delete('cart/items/{productId}', [MerCartApiController::class, 'destroyItem'])->whereNumber('productId');
        Route::post('cart/coupon', [MerCartApiController::class, 'applyCoupon']);
        Route::delete('cart/coupon', [MerCartApiController::class, 'removeCoupon']);
        Route::post('cart/merge', [MerCartApiController::class, 'merge']);
        Route::post('cart/checkout', [MerCartApiController::class, 'checkout']);
    });

    // Frontend page settings (Public read)
    Route::get('frontend-pages', [MerFrontendPageApiController::class, 'index']);
    Route::get('frontend-pages/route-map', [MerFrontendPageApiController::class, 'routeMap']);
    Route::get('frontend-pages/{pageKey}', [MerFrontendPageApiController::class, 'show'])->where('pageKey', '[A-Za-z0-9\-]+');

    // Frontend page settings (Admin write)
    Route::middleware($contentAdminMiddleware)->group(function (): void {
        Route::put('frontend-pages/{pageKey}', [MerFrontendPageApiController::class, 'update'])->where('pageKey', '[A-Za-z0-9\-]+');
    });
    
    // Payment Methods (Public read)
    Route::get('payment-methods', [MerPaymentMethodApiController::class, 'index']);
    Route::get('payment-method/{id}', [MerPaymentMethodApiController::class, 'show'])->where('id', '[0-9]+');
    Route::get('payment-methods/{id}', [MerPaymentMethodApiController::class, 'show'])->where('id', '[0-9]+');

    // Payment Methods / Transactions / Settings / Logs (Admin)
    Route::middleware($paymentsAdminMiddleware)->group(function (): void {
        Route::post('payment-methods', [MerPaymentMethodApiController::class, 'store']);
        Route::put('payment-method/{id}', [MerPaymentMethodApiController::class, 'update'])->where('id', '[0-9]+');
        Route::put('payment-methods/{id}', [MerPaymentMethodApiController::class, 'update'])->where('id', '[0-9]+');
        Route::delete('payment-method/{id}', [MerPaymentMethodApiController::class, 'destroy'])->where('id', '[0-9]+');
        Route::delete('payment-methods/{id}', [MerPaymentMethodApiController::class, 'destroy'])->where('id', '[0-9]+');

        Route::get('payment-transactions', [MerPaymentTransactionApiController::class, 'index']);
        Route::get('payment-transaction/{id}', [MerPaymentTransactionApiController::class, 'show'])->where('id', '[0-9]+');
        Route::get('payment-transactions/{id}', [MerPaymentTransactionApiController::class, 'show'])->where('id', '[0-9]+');
        Route::post('payment-transactions', [MerPaymentTransactionApiController::class, 'store']);
        Route::put('payment-transaction/{id}/status', [MerPaymentTransactionApiController::class, 'updateStatus'])->where('id', '[0-9]+');
        Route::put('payment-transactions/{id}/status', [MerPaymentTransactionApiController::class, 'updateStatus'])->where('id', '[0-9]+');

        Route::get('payment-settings', [MerPaymentSettingApiController::class, 'index']);
        Route::get('payment-setting/{key}', [MerPaymentSettingApiController::class, 'show']);
        Route::get('payment-settings/{key}', [MerPaymentSettingApiController::class, 'show']);
        Route::post('payment-settings', [MerPaymentSettingApiController::class, 'store']);

        Route::get('payment-logs', [MerPaymentLogApiController::class, 'index']);
        Route::delete('payment-log/{id}', [MerPaymentLogApiController::class, 'destroy'])->where('id', '[0-9]+');
        Route::delete('payment-logs/{id}', [MerPaymentLogApiController::class, 'destroy'])->where('id', '[0-9]+');
    });
    
    // Payment Info for Orders
    Route::get('orders/{order_code}/payment-info', [MerPaymentTransactionApiController::class, 'getPaymentInfo']);
    
    // Orders Management (MER admin access)
    Route::middleware($ordersAdminMiddleware)->group(function (): void {
        Route::get('orders/stats', [\Botble\Mer\Http\Controllers\Api\MerOrderApiController::class, 'stats']);
        Route::get('orders', [\Botble\Mer\Http\Controllers\Api\MerOrderApiController::class, 'index']);
        Route::get('order/{id}', [\Botble\Mer\Http\Controllers\Api\MerOrderApiController::class, 'show']);
        Route::get('orders/{id}', [\Botble\Mer\Http\Controllers\Api\MerOrderApiController::class, 'show']);
        Route::put('order/{id}/status', [\Botble\Mer\Http\Controllers\Api\MerOrderApiController::class, 'updateStatus']);
        Route::put('orders/{id}/status', [\Botble\Mer\Http\Controllers\Api\MerOrderApiController::class, 'updateStatus']);
        Route::delete('order/{id}', [\Botble\Mer\Http\Controllers\Api\MerOrderApiController::class, 'destroy']);
        Route::delete('orders/{id}', [\Botble\Mer\Http\Controllers\Api\MerOrderApiController::class, 'destroy']);

        // Order Settings
        Route::get('order-settings', [\Botble\Mer\Http\Controllers\Api\MerOrderSettingApiController::class, 'index']);
        Route::get('order-setting/{key}', [\Botble\Mer\Http\Controllers\Api\MerOrderSettingApiController::class, 'show']);
        Route::get('order-settings/{key}', [\Botble\Mer\Http\Controllers\Api\MerOrderSettingApiController::class, 'show']);
        Route::post('order-settings', [\Botble\Mer\Http\Controllers\Api\MerOrderSettingApiController::class, 'store']);
        Route::delete('order-settings/{key}', [\Botble\Mer\Http\Controllers\Api\MerOrderSettingApiController::class, 'destroy']);

        // Order Logs
        Route::get('order-logs', [\Botble\Mer\Http\Controllers\Api\MerOrderLogApiController::class, 'index']);
        Route::delete('order-log/{id}', [\Botble\Mer\Http\Controllers\Api\MerOrderLogApiController::class, 'destroy'])->where('id', '[0-9]+');
        Route::delete('order-logs/{id}', [\Botble\Mer\Http\Controllers\Api\MerOrderLogApiController::class, 'destroy'])->where('id', '[0-9]+');

        // Order Returns
        Route::get('order-returns', [MerOrderReturnApiController::class, 'index']);
        Route::post('order-returns', [MerOrderReturnApiController::class, 'store']);
        Route::get('order-returns/{id}', [MerOrderReturnApiController::class, 'show'])->whereNumber('id');
        Route::match(['put', 'patch'], 'order-returns/{id}', [MerOrderReturnApiController::class, 'update'])->whereNumber('id');
        Route::delete('order-returns/{id}', [MerOrderReturnApiController::class, 'destroy'])->whereNumber('id');
        Route::get('orders/{id}/returns', [MerOrderReturnApiController::class, 'byOrder']);

        // Invoices
        Route::get('invoices', [MerInvoiceApiController::class, 'index']);
        Route::post('invoices', [MerInvoiceApiController::class, 'store']);
        Route::get('invoices/{id}', [MerInvoiceApiController::class, 'show'])->whereNumber('id');
        Route::match(['put', 'patch'], 'invoices/{id}', [MerInvoiceApiController::class, 'update'])->whereNumber('id');
        Route::delete('invoices/{id}', [MerInvoiceApiController::class, 'destroy'])->whereNumber('id');
        Route::get('orders/{id}/invoice', [MerInvoiceApiController::class, 'byOrder']);
    });

    // Customer Orders (Authenticated)
    Route::middleware($merTokenMiddleware)->group(function () {
        Route::post('orders', [\Botble\Mer\Http\Controllers\Api\MerOrderApiController::class, 'store']);
        Route::post('customer/orders', [\Botble\Mer\Http\Controllers\Api\MerCustomerOrderApiController::class, 'store']);
        Route::get('customer/orders', [\Botble\Mer\Http\Controllers\Api\MerCustomerOrderApiController::class, 'index']);
        Route::get('customer/orders/{order_code}', [\Botble\Mer\Http\Controllers\Api\MerCustomerOrderApiController::class, 'show']);
    });

    // Affiliate API - Submenu #2: Affiliate Admin Customer (Admin customer operations)
    Route::middleware($affiliateAdminCustomerApiMiddleware)->prefix('affiliate')->group(function (): void {
        Route::get('applications', [MerAffiliateApiController::class, 'applications']);
        Route::get('applications/{id}', [MerAffiliateApiController::class, 'application'])->where('id', '[0-9]+');
        Route::match(['put', 'patch'], 'applications/{id}', [MerAffiliateApiController::class, 'updateApplication'])->where('id', '[0-9]+');
        Route::post('applications/{id}/approve', [MerAffiliateApiController::class, 'approveApplication'])->where('id', '[0-9]+');
        Route::post('applications/{id}/reject', [MerAffiliateApiController::class, 'rejectApplication'])->where('id', '[0-9]+');
        Route::get('links', [MerAffiliateApiController::class, 'links']);
        Route::post('links', [MerAffiliateApiController::class, 'storeLink']);
        Route::get('links/{id}', [MerAffiliateApiController::class, 'link'])->where('id', '[0-9]+');
        Route::put('links/{id}', [MerAffiliateApiController::class, 'updateLink'])->where('id', '[0-9]+');
        Route::delete('links/{id}', [MerAffiliateApiController::class, 'destroyLink'])->where('id', '[0-9]+');
        Route::get('commissions', [MerAffiliateApiController::class, 'commissions']);
        Route::get('commissions/{id}', [MerAffiliateApiController::class, 'commission'])->where('id', '[0-9]+');
        Route::match(['put', 'patch'], 'commissions/{id}', [MerAffiliateApiController::class, 'updateCommission'])->where('id', '[0-9]+');
        Route::post('commissions/{id}/approve', [MerAffiliateApiController::class, 'approveCommission'])->where('id', '[0-9]+');
        Route::post('commissions/{id}/cancel', [MerAffiliateApiController::class, 'cancelCommission'])->where('id', '[0-9]+');
        Route::get('payouts', [MerAffiliateApiController::class, 'payouts']);
        Route::get('payouts/{id}', [MerAffiliateApiController::class, 'payout'])->where('id', '[0-9]+');
        Route::put('payouts/{id}', [MerAffiliateApiController::class, 'updatePayout'])->where('id', '[0-9]+');
        Route::get('network/tree', [MerAffiliateApiController::class, 'networkTree']);
        Route::get('customers/{id}/trace', [MerAffiliateApiController::class, 'customerTrace'])->where('id', '[0-9]+');
        Route::get('orders/{id}/trace', [MerAffiliateApiController::class, 'orderTrace']);
        Route::get('products/{productId}/buyers', [MerAffiliateApiController::class, 'productBuyers'])->where('productId', '[0-9]+');
    });

    // Affiliate API - Submenu #3: Affiliate Admin
    Route::middleware($affiliateAdminCustomerApiMiddleware)->prefix('affiliate')->group(function (): void {
        Route::get('dashboard', [MerAffiliateApiController::class, 'dashboard']);
        Route::get('reports', [MerAffiliateApiController::class, 'reports']);
        Route::get('lookup', [MerAffiliateApiController::class, 'lookup']);
        Route::get('network/report', [MerAffiliateApiController::class, 'networkReport']);
        Route::get('settings', [MerAffiliateApiController::class, 'settings']);
        Route::post('settings', [MerAffiliateApiController::class, 'updateSettings']);
        Route::put('settings', [MerAffiliateApiController::class, 'updateSettings']);
        Route::get('rates', [MerAffiliateApiController::class, 'rates']);
    });

    // Admin Hub Resources (MER admin access)
    Route::group(['prefix' => 'admin-hub', 'middleware' => [...$iamAdminMiddleware, 'mer.feature.enabled:mer.admin_hub']], function (): void {
        Route::get('profile', [MerAdminHubApiController::class, 'profile']);
        Route::match(['put', 'patch'], 'profile', [MerAdminHubApiController::class, 'updateProfile']);
        Route::post('profile/avatar-upload', [MerAdminHubApiController::class, 'uploadProfileAvatar']);
        Route::match(['put', 'patch'], 'profile/password', [MerAdminHubApiController::class, 'changeProfilePassword']);
        Route::get('profile/login-logs', [MerAdminHubApiController::class, 'profileLoginLogs']);

        // Backward-compatible aliases mapped to MER customer admin APIs.
        Route::get('users', [MerCustomerAdminController::class, 'index']);
        Route::get('users/{id}', [MerCustomerAdminController::class, 'show'])->whereNumber('id');
        Route::post('users', [MerCustomerAdminController::class, 'store']);
        Route::put('users/{id}', [MerCustomerAdminController::class, 'update'])->whereNumber('id');
        Route::delete('users/{id}', [MerCustomerAdminController::class, 'destroy'])->whereNumber('id');
        Route::post('users/bulk', [MerCustomerAdminController::class, 'bulk']);

        Route::get('resources/{resource}', [MerAdminHubApiController::class, 'listResource']);
        Route::get('resources/{resource}/{id}', [MerAdminHubApiController::class, 'showResource'])->whereNumber('id');
        Route::post('resources/{resource}', [MerAdminHubApiController::class, 'storeResource']);
        Route::match(['put', 'patch'], 'resources/{resource}/{id}', [MerAdminHubApiController::class, 'updateResource'])->whereNumber('id');
        Route::delete('resources/{resource}/{id}', [MerAdminHubApiController::class, 'destroyResource'])->whereNumber('id');
        Route::post('resources/{resource}/bulk', [MerAdminHubApiController::class, 'bulkResource']);
    });

    // Admin Hub (Access, Users, Roles, Permissions, Reports)
    Route::group(['prefix' => 'admin-hub', 'middleware' => [...$iamAdminMiddleware, 'mer.feature.enabled:mer.admin_hub']], function (): void {
        Route::get('overview', [MerAdminHubApiController::class, 'overview']);
        Route::get('recent-activity', [MerAdminHubApiController::class, 'recentActivity']);
        Route::get('logs', [MerAdminHubApiController::class, 'logs']);

        Route::get('settings', [MerAdminHubApiController::class, 'settings']);
        Route::put('settings', [MerAdminHubApiController::class, 'updateSettings']);

        Route::get('customers', [MerAdminHubApiController::class, 'customers']);
        Route::get('customers/{id}', [MerAdminHubApiController::class, 'showCustomer'])->whereNumber('id');
        Route::post('customers', [MerAdminHubApiController::class, 'storeCustomer']);
        Route::put('customers/{id}', [MerAdminHubApiController::class, 'updateCustomer'])->whereNumber('id');
        Route::delete('customers/{id}', [MerAdminHubApiController::class, 'destroyCustomer'])->whereNumber('id');
        Route::post('customers/bulk', [MerAdminHubApiController::class, 'bulkCustomers']);

        // Backward-compatible aliases mapped to MER IAM APIs.
        Route::get('roles', [MerIamAdminController::class, 'roles']);
        Route::get('roles/{id}', [MerIamAdminController::class, 'showRole'])->whereNumber('id');
        Route::post('roles', [MerIamAdminController::class, 'storeRole']);
        Route::put('roles/{id}', [MerIamAdminController::class, 'updateRole'])->whereNumber('id');
        Route::patch('roles/{id}', [MerIamAdminController::class, 'updateRole'])->whereNumber('id');
        Route::get('roles/{id}/permissions', [MerIamAdminController::class, 'rolePermissions'])->whereNumber('id');
        Route::put('roles/{id}/permissions', [MerIamAdminController::class, 'updateRolePermissions'])->whereNumber('id');
        Route::patch('roles/{id}/permissions', [MerIamAdminController::class, 'updateRolePermissions'])->whereNumber('id');
        Route::delete('roles/{id}', [MerIamAdminController::class, 'destroyRole'])->whereNumber('id');

        Route::get('permissions', [MerIamAdminController::class, 'permissions']);
        Route::post('permissions', [MerIamAdminController::class, 'storePermission']);
        Route::get('permissions/{flag}/roles', [MerIamAdminController::class, 'permissionRolesByFlag'])->where('flag', '[A-Za-z0-9._\-]+');
        Route::get('permissions/{flag}', [MerIamAdminController::class, 'showPermissionByFlag'])->where('flag', '[A-Za-z0-9._\-]+');
        Route::put('permissions/{flag}', [MerIamAdminController::class, 'updatePermissionByFlag'])->where('flag', '[A-Za-z0-9._\-]+');
        Route::patch('permissions/{flag}', [MerIamAdminController::class, 'updatePermissionByFlag'])->where('flag', '[A-Za-z0-9._\-]+');
        Route::delete('permissions/{flag}', [MerIamAdminController::class, 'destroyPermissionByFlag'])->where('flag', '[A-Za-z0-9._\-]+');

        Route::group(['middleware' => ['mer.super-admin.api']], function (): void {
            Route::get('features', [MerAdminHubApiController::class, 'features']);
            Route::get('customers/{id}/features', [MerAdminHubApiController::class, 'customerFeatures'])->whereNumber('id');
            Route::put('customers/{id}/features', [MerAdminHubApiController::class, 'updateCustomerFeatures'])->whereNumber('id');
            Route::patch('customers/{id}/features', [MerAdminHubApiController::class, 'updateCustomerFeatures'])->whereNumber('id');
            Route::post('customers/features/bulk', [MerAdminHubApiController::class, 'bulkCustomerFeatures']);
        });
    });
});
