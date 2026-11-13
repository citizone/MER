<?php

use Botble\Mer\Http\Controllers\API\ApiV2Controller;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| MER API v2 - E-commerce & Scrapers Module Routes
|--------------------------------------------------------------------------
| Products, Categories, Collections, Tags, Orders, Invoices, Customers,
| Brands, Reviews, Discounts, Flash Sales, Shipping, Taxes, Scrapers
*/

// 1. Content Scrapers API
Route::get('scrapers', [ApiV2Controller::class, 'getScrapers'])->name('scrapers.index');
Route::post('scrapers', [ApiV2Controller::class, 'createScraper'])->name('scrapers.store');
Route::get('scrapers/logs', [ApiV2Controller::class, 'getScrapeLogs'])->name('scrapers.logs');
Route::delete('scrapers/logs', [ApiV2Controller::class, 'clearScrapeLogs'])->name('scrapers.logs.clear');
Route::get('scrapers/{id}', [ApiV2Controller::class, 'getScraper'])->name('scrapers.show');
Route::put('scrapers/{id}', [ApiV2Controller::class, 'updateScraper'])->name('scrapers.update');
Route::delete('scrapers/{id}', [ApiV2Controller::class, 'deleteScraper'])->name('scrapers.destroy');
Route::post('scrapers/{id}/run', [ApiV2Controller::class, 'runScraper'])->name('scrapers.run');

// 2. Categories & Import/Export API (Full CRUD)
Route::get('categories', [ApiV2Controller::class, 'getCategories'])->name('categories.index');
Route::post('categories', [ApiV2Controller::class, 'createCategory'])->name('categories.store');
Route::get('categories/export', [ApiV2Controller::class, 'exportCategories'])->name('categories.export');
Route::post('categories/import', [ApiV2Controller::class, 'importCategories'])->name('categories.import');
Route::get('categories/{id}', [ApiV2Controller::class, 'getCategory'])->name('categories.show');
Route::put('categories/{id}', [ApiV2Controller::class, 'updateCategory'])->name('categories.update');
Route::delete('categories/{id}', [ApiV2Controller::class, 'deleteCategory'])->name('categories.destroy');

// 3. Products & Inventory API (Full CRUD & Advanced)
Route::get('products', [ApiV2Controller::class, 'getProducts'])->name('products.index');
Route::post('products', [ApiV2Controller::class, 'createProduct'])->name('products.store');
Route::post('products/scrape-shopcom', [ApiV2Controller::class, 'scrapeShopcom'])->name('products.scrape');
Route::post('products/sync-gallery', [ApiV2Controller::class, 'syncProductsGallery'])->name('products.sync-gallery');
Route::post('products/update-inventory', [ApiV2Controller::class, 'updateInventory'])->name('products.update-inventory');
Route::get('products/{id}', [ApiV2Controller::class, 'getProduct'])->name('products.show');
Route::put('products/{id}', [ApiV2Controller::class, 'updateProduct'])->name('products.update');
Route::delete('products/{id}', [ApiV2Controller::class, 'deleteProduct'])->name('products.destroy');

// Product Tags & Collections API (Full CRUD)
Route::get('product-tags', [ApiV2Controller::class, 'getProductTags'])->name('product-tags.index');
Route::post('product-tags', [ApiV2Controller::class, 'createProductTag'])->name('product-tags.store');
Route::get('product-tags/{id}', [ApiV2Controller::class, 'getProductTag'])->name('product-tags.show');
Route::put('product-tags/{id}', [ApiV2Controller::class, 'updateProductTag'])->name('product-tags.update');
Route::delete('product-tags/{id}', [ApiV2Controller::class, 'deleteProductTag'])->name('product-tags.destroy');

Route::get('collections', [ApiV2Controller::class, 'getCollections'])->name('collections.index');
Route::post('collections', [ApiV2Controller::class, 'createCollection'])->name('collections.store');
Route::get('collections/{id}', [ApiV2Controller::class, 'getCollection'])->name('collections.show');
Route::put('collections/{id}', [ApiV2Controller::class, 'updateCollection'])->name('collections.update');
Route::delete('collections/{id}', [ApiV2Controller::class, 'deleteCollection'])->name('collections.destroy');

// 4. Orders & Invoices API
Route::get('orders', [ApiV2Controller::class, 'getOrders'])->name('orders.index');
Route::post('orders', [ApiV2Controller::class, 'createOrder'])->name('orders.store');
Route::get('orders/{id}', [ApiV2Controller::class, 'getOrder'])->name('orders.show');
Route::put('orders/{id}', [ApiV2Controller::class, 'updateOrder'])->name('orders.update');
Route::delete('orders/{id}', [ApiV2Controller::class, 'deleteOrder'])->name('orders.destroy');

Route::get('invoices', [ApiV2Controller::class, 'getInvoices'])->name('invoices.index');
Route::post('invoices', [ApiV2Controller::class, 'createInvoice'])->name('invoices.store');
Route::get('invoices/{id}', [ApiV2Controller::class, 'getInvoice'])->name('invoices.show');
Route::put('invoices/{id}', [ApiV2Controller::class, 'updateInvoice'])->name('invoices.update');
Route::delete('invoices/{id}', [ApiV2Controller::class, 'deleteInvoice'])->name('invoices.destroy');

// 5. Customers & Brands API
Route::get('customers', [ApiV2Controller::class, 'getCustomers'])->name('customers.index');
Route::post('customers', [ApiV2Controller::class, 'createCustomer'])->name('customers.store');
Route::get('customers/{id}', [ApiV2Controller::class, 'getCustomer'])->name('customers.show');
Route::put('customers/{id}', [ApiV2Controller::class, 'updateCustomer'])->name('customers.update');
Route::delete('customers/{id}', [ApiV2Controller::class, 'deleteCustomer'])->name('customers.destroy');

Route::get('brands', [ApiV2Controller::class, 'getBrands'])->name('brands.index');
Route::post('brands', [ApiV2Controller::class, 'createBrand'])->name('brands.store');
Route::get('brands/{id}', [ApiV2Controller::class, 'getBrand'])->name('brands.show');
Route::put('brands/{id}', [ApiV2Controller::class, 'updateBrand'])->name('brands.update');
Route::delete('brands/{id}', [ApiV2Controller::class, 'deleteBrand'])->name('brands.destroy');

// 6. Reviews & Flash Sales & Discounts
Route::get('reviews', [ApiV2Controller::class, 'getReviews'])->name('reviews.index');
Route::post('reviews', [ApiV2Controller::class, 'createReview'])->name('reviews.store');
Route::get('reviews/{id}', [ApiV2Controller::class, 'getReview'])->name('reviews.show');
Route::put('reviews/{id}', [ApiV2Controller::class, 'updateReview'])->name('reviews.update');
Route::delete('reviews/{id}', [ApiV2Controller::class, 'deleteReview'])->name('reviews.destroy');

Route::get('flash-sales', [ApiV2Controller::class, 'getFlashSales'])->name('flash-sales.index');
Route::post('flash-sales', [ApiV2Controller::class, 'createFlashSale'])->name('flash-sales.store');
Route::get('flash-sales/{id}', [ApiV2Controller::class, 'getFlashSale'])->name('flash-sales.show');
Route::put('flash-sales/{id}', [ApiV2Controller::class, 'updateFlashSale'])->name('flash-sales.update');
Route::delete('flash-sales/{id}', [ApiV2Controller::class, 'deleteFlashSale'])->name('flash-sales.destroy');

Route::get('discounts', [ApiV2Controller::class, 'getDiscounts'])->name('discounts.index');
Route::post('discounts', [ApiV2Controller::class, 'createDiscount'])->name('discounts.store');
Route::get('discounts/{id}', [ApiV2Controller::class, 'getDiscount'])->name('discounts.show');
Route::put('discounts/{id}', [ApiV2Controller::class, 'updateDiscount'])->name('discounts.update');
Route::delete('discounts/{id}', [ApiV2Controller::class, 'deleteDiscount'])->name('discounts.destroy');

// 7. Shipping, Taxes, Currencies & Reports
Route::get('shipping-methods', [ApiV2Controller::class, 'getShippingMethods'])->name('shipping.index');
Route::post('shipping-methods', [ApiV2Controller::class, 'createShippingMethod'])->name('shipping.store');
Route::put('shipping-methods/{id}', [ApiV2Controller::class, 'updateShippingMethod'])->name('shipping.update');
Route::delete('shipping-methods/{id}', [ApiV2Controller::class, 'deleteShippingMethod'])->name('shipping.destroy');

Route::get('taxes', [ApiV2Controller::class, 'getTaxes'])->name('taxes.index');
Route::post('taxes', [ApiV2Controller::class, 'createTax'])->name('taxes.store');
Route::put('taxes/{id}', [ApiV2Controller::class, 'updateTax'])->name('taxes.update');
Route::delete('taxes/{id}', [ApiV2Controller::class, 'deleteTax'])->name('taxes.destroy');

Route::get('currencies', [ApiV2Controller::class, 'getCurrencies'])->name('currencies.index');
Route::post('currencies', [ApiV2Controller::class, 'createCurrency'])->name('currencies.store');
Route::put('currencies/{id}', [ApiV2Controller::class, 'updateCurrency'])->name('currencies.update');
Route::delete('currencies/{id}', [ApiV2Controller::class, 'deleteCurrency'])->name('currencies.destroy');
Route::get('ecommerce/reports', [ApiV2Controller::class, 'getEcommerceReports'])->name('ecommerce.reports');
Route::get('ecommerce/analytics', [ApiV2Controller::class, 'getEcommerceReports'])->name('ecommerce.analytics');

// 8. Chuẩn hóa RESTful API Endpoints cho Frontend & App (Task 2.3)
Route::prefix('ecommerce')->as('ecommerce.api.')->group(function (): void {
    Route::get('products', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getProducts'])->name('products');
    Route::get('products/{slug}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getProductDetail'])->name('products.detail');
    Route::get('product-categories', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getCategories'])->name('product-categories');
    Route::get('product-attributes', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getAttributes'])->name('product-attributes');
    Route::get('promotions', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getPromotions'])->name('promotions');
    Route::post('orders', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'createOrder'])->name('orders.create');
    Route::get('orders', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getOrders'])->name('orders.list');
    Route::get('orders/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getOrderDetail'])->name('orders.detail');
    Route::put('orders/{id}/status', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'updateOrderStatus'])->name('orders.update-status');

    // Multi-warehouse API
    Route::get('warehouses', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'data'])->name('warehouses.list');
    Route::post('warehouses', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'store'])->name('warehouses.store');
    Route::put('warehouses/{id}', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'update'])->name('warehouses.update');
    Route::delete('warehouses/{id}', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'destroy'])->name('warehouses.destroy');
    Route::put('warehouses/inventory/update', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'updateInventory'])->name('warehouses.inventory');
    Route::post('warehouses/transfer', [\Botble\Mer\Http\Controllers\MerWarehouseController::class, 'transfer'])->name('warehouses.transfer');

    // Tags & Syncer API
    Route::get('tags', [\Botble\Mer\Http\Controllers\MerTagController::class, 'data'])->name('tags.list');
    Route::post('tags', [\Botble\Mer\Http\Controllers\MerTagController::class, 'store'])->name('tags.store');
    Route::post('tags/sync', [\Botble\Mer\Http\Controllers\MerTagController::class, 'sync'])->name('tags.sync');
    Route::post('tags/batch-assign', [\Botble\Mer\Http\Controllers\MerTagController::class, 'batchAssign'])->name('tags.batch-assign');

    // Advanced E-commerce Extended RESTful APIs
    Route::get('abandoned-carts', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getAbandonedCarts'])->name('abandoned-carts');
    Route::delete('abandoned-carts/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'deleteAbandonedCart'])->name('abandoned-carts.destroy');

    Route::get('order-returns', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getOrderReturns'])->name('order-returns');
    Route::put('order-returns/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'updateOrderReturn'])->name('order-returns.update');
    Route::delete('order-returns/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'deleteOrderReturn'])->name('order-returns.destroy');

    Route::get('shipments', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getShipments'])->name('shipments');
    Route::put('shipments/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'updateShipment'])->name('shipments.update');
    Route::delete('shipments/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'deleteShipment'])->name('shipments.destroy');

    Route::get('product-labels', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getProductLabels'])->name('product-labels');
    Route::post('product-labels', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'createProductLabel'])->name('product-labels.store');
    Route::put('product-labels/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'updateProductLabel'])->name('product-labels.update');
    Route::delete('product-labels/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'deleteProductLabel'])->name('product-labels.destroy');

    Route::get('product-options', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getProductOptions'])->name('product-options');
    Route::post('product-options', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'createProductOption'])->name('product-options.store');
    Route::put('product-options/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'updateProductOption'])->name('product-options.update');
    Route::delete('product-options/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'deleteProductOption'])->name('product-options.destroy');

    Route::get('license-codes', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getLicenseCodes'])->name('license-codes');
    Route::post('license-codes', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'createLicenseCode'])->name('license-codes.store');
    Route::put('license-codes/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'updateLicenseCode'])->name('license-codes.update');
    Route::delete('license-codes/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'deleteLicenseCode'])->name('license-codes.destroy');

    Route::get('specifications', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getSpecifications'])->name('specifications');
    Route::post('specifications', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'createSpecification'])->name('specifications.store');
    Route::put('specifications/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'updateSpecification'])->name('specifications.update');
    Route::delete('specifications/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'deleteSpecification'])->name('specifications.destroy');

    Route::get('store-locators', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'getStoreLocators'])->name('store-locators');
    Route::post('store-locators', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'createStoreLocator'])->name('store-locators.store');
    Route::put('store-locators/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'updateStoreLocator'])->name('store-locators.update');
    Route::delete('store-locators/{id}', [\Botble\Mer\Http\Controllers\API\MerEcommerceApiController::class, 'deleteStoreLocator'])->name('store-locators.destroy');
});
