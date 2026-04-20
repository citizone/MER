<?php

use Botble\Base\Facades\AdminHelper;
use Illuminate\Support\Facades\Route;

Route::group(['namespace' => 'Botble\\Mer\\Http\\Controllers'], function (): void {
    AdminHelper::registerRoutes(function (): void {
        Route::group(['middleware' => ['mer.super-admin.web']], function (): void {
            Route::group(['prefix' => 'mer', 'as' => 'mer.'], function (): void {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerController@index',
                'permission' => 'mer.home',
            ]);

            Route::get('settings', [
                'as' => 'settings',
                'uses' => 'MerSettingsController@index',
                'permission' => 'mer.home',
            ]);

            Route::group(['prefix' => 'system-access', 'as' => 'system-access.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerSystemAccessController@index',
                    'permission' => false,
                ]);

                Route::get('users', [
                    'as' => 'users',
                    'uses' => 'MerSystemAccessController@users',
                    'permission' => false,
                ]);

                Route::get('roles', [
                    'as' => 'roles',
                    'uses' => 'MerSystemAccessController@roles',
                    'permission' => false,
                ]);

                Route::get('logs', [
                    'as' => 'logs',
                    'uses' => 'MerSystemAccessController@logs',
                    'permission' => false,
                ]);

                Route::get('discounts', [
                    'as' => 'discounts',
                    'uses' => 'MerSystemAccessController@discounts',
                    'permission' => false,
                ]);
            });

            Route::get('home', [
                'as' => 'home',
                'uses' => 'MerFrontendPageController@index',
                'permission' => 'mer.home',
            ]);

            Route::put('home/pages/{pageKey}', [
                'as' => 'pages.update',
                'uses' => 'MerFrontendPageController@update',
                'permission' => 'mer.home',
                'middleware' => 'preventDemo',
            ])->where('pageKey', '[A-Za-z0-9\-]+');

            Route::get('home/pages/{pageKey}/preview', [
                'as' => 'pages.preview',
                'uses' => 'MerFrontendPageController@preview',
                'permission' => 'mer.home',
            ])->where('pageKey', '[A-Za-z0-9\-]+');

            Route::put('settings', [
                'as' => 'home.update',
                'uses' => 'MerController@updateHome',
                'permission' => 'mer.home',
                'middleware' => 'preventDemo',
            ]);

            Route::get('customer-settings', [
                'as' => 'customer-settings',
                'uses' => 'MerSettingsController@index',
                'permission' => 'mer.home',
            ]);

            Route::put('customer-settings', [
                'as' => 'customer-settings.update',
                'uses' => 'MerSettingsController@updateCustomerSettings',
                'permission' => 'mer.home',
                'middleware' => 'preventDemo',
            ]);

            Route::group(['prefix' => 'customers', 'as' => 'customers.'], function (): void {
                Route::match(['GET', 'POST'], '', [
                    'as' => 'index',
                    'uses' => 'MerCustomerController@index',
                    'permission' => 'mer.customers.index',
                ]);

                Route::get('create', [
                    'as' => 'create',
                    'uses' => 'MerCustomerController@create',
                    'permission' => 'mer.customers.create',
                ]);

                Route::post('create', [
                    'as' => 'store',
                    'uses' => 'MerCustomerController@store',
                    'permission' => 'mer.customers.create',
                    'middleware' => 'preventDemo',
                ]);

                Route::get('edit/{customer}', [
                    'as' => 'edit',
                    'uses' => 'MerCustomerController@edit',
                    'permission' => 'mer.customers.edit',
                ])->wherePrimaryKey('customer');

                Route::post('edit/{customer}', [
                    'as' => 'update',
                    'uses' => 'MerCustomerController@update',
                    'permission' => 'mer.customers.edit',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('customer');

                Route::delete('{customer}', [
                    'as' => 'destroy',
                    'uses' => 'MerCustomerController@destroy',
                    'permission' => 'mer.customers.destroy',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('customer');
            });

            Route::group(['prefix' => 'reports', 'as' => 'reports.'], function (): void {
                Route::get('customers', [
                    'as' => 'customers',
                    'uses' => 'MerReportController@customers',
                    'permission' => 'mer.reports.index',
                ]);
            });

            Route::group(['prefix' => 'logs', 'as' => 'logs.'], function (): void {
                Route::get('customers', [
                    'as' => 'customers',
                    'uses' => 'MerLogController@customers',
                    'permission' => 'mer.logs.index',
                ]);
                
                Route::delete('{id}', [
                    'as' => 'destroy',
                    'uses' => 'MerLogController@destroy',
                    'permission' => 'mer.logs.index',
                    'middleware' => 'preventDemo',
                ]);
                
                Route::delete('', [
                    'as' => 'deleteAll',
                    'uses' => 'MerLogController@deleteAll',
                    'permission' => 'mer.logs.index',
                    'middleware' => 'preventDemo',
                ]);
            });

            Route::get('blogs', [
                'as' => 'blogs',
                'uses' => 'MerController@blogs',
                'permission' => 'mer.home',
            ]);

            Route::put('blogs', [
                'as' => 'blogs.update',
                'uses' => 'MerController@updateBlogs',
                'permission' => 'mer.home',
                'middleware' => 'preventDemo',
            ]);

            Route::group(['prefix' => 'blog-posts', 'as' => 'blog-posts.'], function (): void {
                Route::match(['GET', 'POST'], '', [
                    'as' => 'index',
                    'uses' => 'MerBlogPostController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('create', [
                    'as' => 'create',
                    'uses' => 'MerBlogPostController@create',
                    'permission' => 'mer.home',
                ]);

                Route::post('create', [
                    'as' => 'store',
                    'uses' => 'MerBlogPostController@store',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ]);

                Route::get('edit/{post}', [
                    'as' => 'edit',
                    'uses' => 'MerBlogPostController@edit',
                    'permission' => 'mer.home',
                ])->wherePrimaryKey('post');

                Route::post('edit/{post}', [
                    'as' => 'update',
                    'uses' => 'MerBlogPostController@update',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('post');

                Route::delete('{post}', [
                    'as' => 'destroy',
                    'uses' => 'MerBlogPostController@destroy',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('post');

                Route::get('reports', [
                    'as' => 'reports',
                    'uses' => 'MerBlogPostController@reports',
                    'permission' => 'mer.home',
                ]);

                Route::get('seed-demo', [
                    'as' => 'seed',
                    'uses' => 'MerBlogPostController@seed',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ]);
            });

            Route::group(['prefix' => 'blog-categories', 'as' => 'blog-categories.'], function (): void {
                Route::match(['GET', 'POST'], '', [
                    'as' => 'index',
                    'uses' => 'MerBlogCategoryController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('create', [
                    'as' => 'create',
                    'uses' => 'MerBlogCategoryController@create',
                    'permission' => 'mer.home',
                ]);

                Route::post('create', [
                    'as' => 'store',
                    'uses' => 'MerBlogCategoryController@store',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ]);

                Route::get('show/{category}', [
                    'as' => 'show',
                    'uses' => 'MerBlogCategoryController@show',
                    'permission' => 'mer.home',
                ])->wherePrimaryKey('category');

                Route::get('edit/{category}', [
                    'as' => 'edit',
                    'uses' => 'MerBlogCategoryController@edit',
                    'permission' => 'mer.home',
                ])->wherePrimaryKey('category');

                Route::post('edit/{category}', [
                    'as' => 'update',
                    'uses' => 'MerBlogCategoryController@update',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('category');

                Route::delete('{category}', [
                    'as' => 'destroy',
                    'uses' => 'MerBlogCategoryController@destroy',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('category');

                Route::get('reports', [
                    'as' => 'reports',
                    'uses' => 'MerBlogCategoryController@reports',
                    'permission' => 'mer.home',
                ]);
            });

            Route::group(['prefix' => 'blog-tags', 'as' => 'blog-tags.'], function (): void {
                Route::match(['GET', 'POST'], '', [
                    'as' => 'index',
                    'uses' => 'MerBlogTagController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('create', [
                    'as' => 'create',
                    'uses' => 'MerBlogTagController@create',
                    'permission' => 'mer.home',
                ]);

                Route::post('create', [
                    'as' => 'store',
                    'uses' => 'MerBlogTagController@store',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ]);

                Route::get('show/{tag}', [
                    'as' => 'show',
                    'uses' => 'MerBlogTagController@show',
                    'permission' => 'mer.home',
                ])->wherePrimaryKey('tag');

                Route::get('edit/{tag}', [
                    'as' => 'edit',
                    'uses' => 'MerBlogTagController@edit',
                    'permission' => 'mer.home',
                ])->wherePrimaryKey('tag');

                Route::post('edit/{tag}', [
                    'as' => 'update',
                    'uses' => 'MerBlogTagController@update',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('tag');

                Route::delete('{tag}', [
                    'as' => 'destroy',
                    'uses' => 'MerBlogTagController@destroy',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('tag');

                Route::get('reports', [
                    'as' => 'reports',
                    'uses' => 'MerBlogTagController@reports',
                    'permission' => 'mer.home',
                ]);
            });

            Route::group(['prefix' => 'contact', 'as' => 'contact.'], function (): void {
                Route::match(['GET', 'POST'], '', [
                    'as' => 'index',
                    'uses' => 'MerContactController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('create', [
                    'as' => 'create',
                    'uses' => 'MerContactController@create',
                    'permission' => 'mer.home',
                ]);

                Route::post('create', [
                    'as' => 'store',
                    'uses' => 'MerContactController@store',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ]);

                Route::get('show/{contact}', [
                    'as' => 'show',
                    'uses' => 'MerContactController@show',
                    'permission' => 'mer.home',
                ])->wherePrimaryKey('contact');

                Route::get('edit/{contact}', [
                    'as' => 'edit',
                    'uses' => 'MerContactController@edit',
                    'permission' => 'mer.home',
                ])->wherePrimaryKey('contact');

                Route::post('edit/{contact}', [
                    'as' => 'update',
                    'uses' => 'MerContactController@update',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('contact');

                Route::delete('{contact}', [
                    'as' => 'destroy',
                    'uses' => 'MerContactController@destroy',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('contact');
            });

            // Category Management
            Route::group(['prefix' => 'categories', 'as' => 'categories.'], function (): void {
                Route::match(['GET', 'POST'], '', [
                    'as' => 'index',
                    'uses' => 'MerCategoryController@index',
                    'permission' => 'mer.categories.index',
                ]);
                Route::get('create', [
                    'as' => 'create',
                    'uses' => 'MerCategoryController@create',
                    'permission' => 'mer.categories.index',
                ]);
                Route::post('create', [
                    'as' => 'store',
                    'uses' => 'MerCategoryController@store',
                    'permission' => 'mer.categories.index',
                    'middleware' => 'preventDemo',
                ]);
                Route::get('edit/{category}', [
                    'as' => 'edit',
                    'uses' => 'MerCategoryController@edit',
                    'permission' => 'mer.categories.index',
                ])->wherePrimaryKey('category');
                Route::post('edit/{category}', [
                    'as' => 'update',
                    'uses' => 'MerCategoryController@update',
                    'permission' => 'mer.categories.index',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('category');
                Route::delete('{category}', [
                    'as' => 'destroy',
                    'uses' => 'MerCategoryController@destroy',
                    'permission' => 'mer.categories.index',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('category');

                Route::get('reports', [
                    'as' => 'reports',
                    'uses' => 'MerCategoryReportController@index',
                    'permission' => 'mer.categories.index',
                ]);
                Route::get('logs', [
                    'as' => 'logs',
                    'uses' => 'MerCategoryLogController@index',
                    'permission' => 'mer.categories.index',
                ]);
                Route::delete('logs/all', [
                    'as' => 'logs.deleteAll',
                    'uses' => 'MerCategoryLogController@deleteAll',
                    'permission' => 'mer.categories.index',
                    'middleware' => 'preventDemo',
                ]);
                Route::delete('logs/{id}', [
                    'as' => 'logs.destroy',
                    'uses' => 'MerCategoryLogController@destroy',
                    'permission' => 'mer.categories.index',
                    'middleware' => 'preventDemo',
                ]);
                Route::get('settings', [
                    'as' => 'settings',
                    'uses' => 'MerCategorySettingsController@index',
                    'permission' => 'mer.categories.index',
                ]);
                Route::put('settings', [
                    'as' => 'settings.update',
                    'uses' => 'MerCategorySettingsController@update',
                    'permission' => 'mer.categories.index',
                    'middleware' => 'preventDemo',
                ]);
            });

            Route::get('contact-settings', [
                'as' => 'contact.settings',
                'uses' => 'MerController@contactSettings',
                'permission' => 'mer.home',
            ]);

            Route::put('contact-settings', [
                'as' => 'contact.settings.update',
                'uses' => 'MerController@updateContact',
                'permission' => 'mer.home',
                'middleware' => 'preventDemo',
            ]);

            // Products
            Route::group(['prefix' => 'products', 'as' => 'products.'], function (): void {
                Route::match(['GET', 'POST'], '', [
                    'as' => 'index',
                    'uses' => 'MerProductCategoryController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('create', [
                    'as' => 'create',
                    'uses' => 'MerProductCategoryController@create',
                    'permission' => 'mer.home',
                ]);

                Route::post('create', [
                    'as' => 'store',
                    'uses' => 'MerProductCategoryController@store',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ]);

                Route::get('edit/{product_category}', [
                    'as' => 'edit',
                    'uses' => 'MerProductCategoryController@edit',
                    'permission' => 'mer.home',
                ])->wherePrimaryKey('product_category');

                Route::put('edit/{product_category}', [
                    'as' => 'update',
                    'uses' => 'MerProductCategoryController@update',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('product_category');

                Route::delete('{product_category}', [
                    'as' => 'destroy',
                    'uses' => 'MerProductCategoryController@destroy',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('product_category');

                Route::get('logs', [
                    'as' => 'logs',
                    'uses' => 'MerProductCategoryController@logs',
                    'permission' => 'mer.home',
                ]);

                Route::get('reports', [
                    'as' => 'reports',
                    'uses' => 'MerProductCategoryController@reports',
                    'permission' => 'mer.home',
                ]);

                Route::get('settings', [
                    'as' => 'settings',
                    'uses' => 'MerProductCategoryController@settings',
                    'permission' => 'mer.home',
                ]);

                Route::put('settings', [
                    'as' => 'settings.update',
                    'uses' => 'MerProductCategoryController@updateSettings',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ]);
            });

            // Mer Media
            Route::group(['prefix' => 'media', 'as' => 'media.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerMediaController@index',
                    'permission' => 'mer.home',
                ]);

                Route::post('albums', [
                    'as' => 'albums.store',
                    'uses' => 'MerMediaController@storeAlbum',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ]);

                Route::put('albums/{album}', [
                    'as' => 'albums.update',
                    'uses' => 'MerMediaController@updateAlbum',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('album');

                Route::post('albums/{album}/upload', [
                    'as' => 'albums.upload',
                    'uses' => 'MerMediaController@uploadAlbumFiles',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('album');

                Route::put('albums/{album}/positions', [
                    'as' => 'albums.positions',
                    'uses' => 'MerMediaController@updateAlbumPositions',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('album');

                Route::delete('albums/{album}/items/{item}', [
                    'as' => 'albums.items.destroy',
                    'uses' => 'MerMediaController@destroyAlbumItem',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('album')->wherePrimaryKey('item');

                Route::put('albums/{album}/items/{item}/position', [
                    'as' => 'albums.items.position',
                    'uses' => 'MerMediaController@updateAlbumItemPosition',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('album')->wherePrimaryKey('item');

                Route::delete('albums/{album}', [
                    'as' => 'albums.destroy',
                    'uses' => 'MerMediaController@destroyAlbum',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ])->wherePrimaryKey('album');
            });

            // Payment Management Routes
            Route::group(['prefix' => 'payments', 'as' => 'payments.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerPaymentController@index',
                    'permission' => 'mer.home',
                ]);
            });

            Route::group(['prefix' => 'payment-methods', 'as' => 'payment-methods.'], function (): void {
                Route::match(['GET', 'POST'], '', [
                    'as' => 'index',
                    'uses' => 'MerPaymentController@paymentMethods',
                    'permission' => 'mer.home',
                ]);
            });

            Route::group(['prefix' => 'payment-transactions', 'as' => 'payment-transactions.'], function (): void {
                Route::match(['GET', 'POST'], '', [
                    'as' => 'index',
                    'uses' => 'MerPaymentController@transactions',
                    'permission' => 'mer.home',
                ]);
            });

            Route::group(['prefix' => 'payment-logs', 'as' => 'payment-logs.'], function (): void {
                Route::match(['GET', 'POST'], '', [
                    'as' => 'index',
                    'uses' => 'MerPaymentController@logs',
                    'permission' => 'mer.home',
                ]);
            });

            Route::group(['prefix' => 'payment-reports', 'as' => 'payment-reports.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerPaymentController@reports',
                    'permission' => 'mer.home',
                ]);
            });

            Route::group(['prefix' => 'payment-settings', 'as' => 'payment-settings.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerPaymentController@settings',
                    'permission' => 'mer.home',
                ]);

                Route::put('', [
                    'as' => 'update',
                    'uses' => 'MerPaymentController@updateSettings',
                    'permission' => 'mer.home',
                    'middleware' => 'preventDemo',
                ]);
            });
            });

            // Affiliate Management
            Route::group(['prefix' => 'mer/affiliate', 'as' => 'mer-affiliate.'], function (): void {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerAffiliateController@index',
                'permission' => 'mer.affiliate.index',
            ]);
            });

            Route::group(['prefix' => 'mer/affiliate/applications', 'as' => 'mer-affiliate-applications.'], function (): void {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerAffiliateController@applications',
                'permission' => 'mer.affiliate.index',
            ]);

            Route::post('{customer}/approve', [
                'as' => 'approve',
                'uses' => 'MerAffiliateController@approveApplication',
                'permission' => 'mer.affiliate.index',
                'middleware' => 'preventDemo',
            ])->wherePrimaryKey('customer');

            Route::post('{customer}/reject', [
                'as' => 'reject',
                'uses' => 'MerAffiliateController@rejectApplication',
                'permission' => 'mer.affiliate.index',
                'middleware' => 'preventDemo',
            ])->wherePrimaryKey('customer');
            });

            Route::group(['prefix' => 'mer/affiliate/links', 'as' => 'mer-affiliate-links.'], function (): void {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerAffiliateController@links',
                'permission' => 'mer.affiliate.index',
            ]);

            Route::post('', [
                'as' => 'store',
                'uses' => 'MerAffiliateController@storeLink',
                'permission' => 'mer.affiliate.index',
                'middleware' => 'preventDemo',
            ]);

            Route::put('{link}', [
                'as' => 'update',
                'uses' => 'MerAffiliateController@updateLink',
                'permission' => 'mer.affiliate.index',
                'middleware' => 'preventDemo',
            ])->wherePrimaryKey('link');
            });

            Route::group(['prefix' => 'mer/affiliate/commissions', 'as' => 'mer-affiliate-commissions.'], function (): void {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerAffiliateController@commissions',
                'permission' => 'mer.affiliate.index',
            ]);

            Route::post('{commission}/approve', [
                'as' => 'approve',
                'uses' => 'MerAffiliateController@approveCommission',
                'permission' => 'mer.affiliate.index',
                'middleware' => 'preventDemo',
            ])->wherePrimaryKey('commission');

            Route::post('{commission}/cancel', [
                'as' => 'cancel',
                'uses' => 'MerAffiliateController@cancelCommission',
                'permission' => 'mer.affiliate.index',
                'middleware' => 'preventDemo',
            ])->wherePrimaryKey('commission');
            });

            Route::group(['prefix' => 'mer/affiliate/payouts', 'as' => 'mer-affiliate-payouts.'], function (): void {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerAffiliateController@payouts',
                'permission' => 'mer.affiliate.index',
            ]);

            Route::put('{payout}', [
                'as' => 'update',
                'uses' => 'MerAffiliateController@updatePayout',
                'permission' => 'mer.affiliate.index',
                'middleware' => 'preventDemo',
            ])->wherePrimaryKey('payout');
            });

            Route::group(['prefix' => 'mer/affiliate/reports', 'as' => 'mer-affiliate-reports.'], function (): void {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerAffiliateController@reports',
                'permission' => 'mer.affiliate.reports',
            ]);
            });

            Route::group(['prefix' => 'mer/affiliate/calculator', 'as' => 'mer-affiliate-calculator.'], function (): void {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerAffiliateController@calculator',
                'permission' => 'mer.affiliate.reports',
            ]);
            });

            Route::group(['prefix' => 'mer/affiliate/settings', 'as' => 'mer-affiliate-settings.'], function (): void {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerAffiliateController@settings',
                'permission' => 'mer.affiliate.settings',
            ]);

            Route::put('', [
                'as' => 'update',
                'uses' => 'MerAffiliateController@updateSettings',
                'permission' => 'mer.affiliate.settings',
                'middleware' => 'preventDemo',
            ]);
            });

            // Orders Management
            Route::group(['prefix' => 'mer-orders', 'as' => 'mer-orders.'], function () {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerOrderController@index',
                'permission' => 'mer.home',
            ]);
            });

            Route::group(['prefix' => 'mer-order-list', 'as' => 'mer-order-list.'], function () {
            Route::match(['GET', 'POST'], '', [
                'as' => 'index',
                'uses' => 'MerOrderController@orders',
                'permission' => 'mer.home',
            ]);
            
            Route::get('{id}/edit', [
                'as' => 'edit',
                'uses' => 'MerOrderController@edit',
                'permission' => 'mer.home',
            ])->where('id', '[0-9]+');
            
            Route::put('{id}', [
                'as' => 'update',
                'uses' => 'MerOrderController@update',
                'permission' => 'mer.home',
            ])->where('id', '[0-9]+');

            Route::delete('{id}', [
                'as' => 'destroy',
                'uses' => 'MerOrderController@destroy',
                'permission' => 'mer.home',
                'middleware' => 'preventDemo',
            ])->where('id', '[0-9]+');
            });

            Route::group(['prefix' => 'mer-order-reports', 'as' => 'mer-order-reports.'], function () {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerOrderController@reports',
                'permission' => 'mer.home',
            ]);
            });

            Route::group(['prefix' => 'mer-order-logs', 'as' => 'mer-order-logs.'], function () {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerOrderController@logs',
                'permission' => 'mer.home',
            ]);
            });

            Route::group(['prefix' => 'mer-order-settings', 'as' => 'mer-order-settings.'], function () {
            Route::get('', [
                'as' => 'index',
                'uses' => 'MerOrderController@settings',
                'permission' => 'mer.home',
            ]);

            Route::put('', [
                'as' => 'update',
                'uses' => 'MerOrderController@updateSettings',
                'permission' => 'mer.home',
                'middleware' => 'preventDemo',
            ]);
            });
        });
    });
});
