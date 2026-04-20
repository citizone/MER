<?php

use Botble\Base\Facades\AdminHelper;
use Illuminate\Support\Facades\Route;

Route::group(['namespace' => 'Botble\\Mer\\Http\\Controllers'], function (): void {
    AdminHelper::registerRoutes(function (): void {
        Route::group(['middleware' => ['mer.super-admin.web']], function (): void {
            Route::group(['prefix' => 'mer', 'as' => 'mer.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('settings', [
                    'as' => 'settings',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('home', [
                    'as' => 'home',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('home/pages/{pageKey}/preview', [
                    'as' => 'pages.preview',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ])->where('pageKey', '[A-Za-z0-9\-]+');

                Route::get('workspace/menu', [
                    'as' => 'workspace.menu',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('workspace/footer', [
                    'as' => 'workspace.footer',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::group(['prefix' => 'system-access', 'as' => 'system-access.'], function (): void {
                    Route::get('', [
                        'as' => 'index',
                        'uses' => 'MerWorkspaceController@index',
                        'permission' => false,
                    ]);

                    Route::get('users', [
                        'as' => 'users',
                        'uses' => 'MerWorkspaceController@index',
                        'permission' => false,
                    ]);

                    Route::get('roles', [
                        'as' => 'roles',
                        'uses' => 'MerWorkspaceController@index',
                        'permission' => false,
                    ]);

                    Route::get('logs', [
                        'as' => 'logs',
                        'uses' => 'MerWorkspaceController@index',
                        'permission' => false,
                    ]);

                    Route::get('discounts', [
                        'as' => 'discounts',
                        'uses' => 'MerWorkspaceController@index',
                        'permission' => false,
                    ]);
                });

                Route::get('customer-settings', [
                    'as' => 'customer-settings',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('customers', [
                    'as' => 'customers.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.customers.index',
                ]);

                Route::get('reports/customers', [
                    'as' => 'reports.customers',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.reports.index',
                ]);

                Route::get('logs/customers', [
                    'as' => 'logs.customers',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.logs.index',
                ]);

                Route::get('blogs', [
                    'as' => 'blogs',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('blog-posts', [
                    'as' => 'blog-posts.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('blog-posts/reports', [
                    'as' => 'blog-posts.reports',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('blog-categories', [
                    'as' => 'blog-categories.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('blog-categories/reports', [
                    'as' => 'blog-categories.reports',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('blog-tags', [
                    'as' => 'blog-tags.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('blog-tags/reports', [
                    'as' => 'blog-tags.reports',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('categories', [
                    'as' => 'categories.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.categories.index',
                ]);

                Route::get('categories/reports', [
                    'as' => 'categories.reports',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.categories.index',
                ]);

                Route::get('categories/logs', [
                    'as' => 'categories.logs',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.categories.index',
                ]);

                Route::get('categories/settings', [
                    'as' => 'categories.settings',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.categories.index',
                ]);

                Route::get('products', [
                    'as' => 'products.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('products/reports', [
                    'as' => 'products.reports',
                    'uses' => fn() => view('plugins/mer::products.reports'),
                    'permission' => 'mer.home',
                ]);

                Route::get('products/logs', [
                    'as' => 'products.logs',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('products/settings', [
                    'as' => 'products.settings',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('media', [
                    'as' => 'media.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('payments', [
                    'as' => 'payments.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('payment-methods', [
                    'as' => 'payment-methods.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('payment-transactions', [
                    'as' => 'payment-transactions.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('payment-logs', [
                    'as' => 'payment-logs.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('payment-reports', [
                    'as' => 'payment-reports.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('payment-settings', [
                    'as' => 'payment-settings.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('contact', [
                    'as' => 'contact.index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);

                Route::get('contact-settings', [
                    'as' => 'contact.settings',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);
            });

            Route::group(['prefix' => 'mer/affiliate', 'as' => 'mer-affiliate.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.affiliate.index',
                ]);
            });

            Route::group(['prefix' => 'mer/affiliate/applications', 'as' => 'mer-affiliate-applications.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.affiliate.index',
                ]);
            });

            Route::group(['prefix' => 'mer/affiliate/links', 'as' => 'mer-affiliate-links.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.affiliate.index',
                ]);
            });

            Route::group(['prefix' => 'mer/affiliate/commissions', 'as' => 'mer-affiliate-commissions.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.affiliate.index',
                ]);
            });

            Route::group(['prefix' => 'mer/affiliate/payouts', 'as' => 'mer-affiliate-payouts.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.affiliate.index',
                ]);
            });

            Route::group(['prefix' => 'mer/affiliate/reports', 'as' => 'mer-affiliate-reports.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.affiliate.reports',
                ]);
            });

            Route::group(['prefix' => 'mer/affiliate/calculator', 'as' => 'mer-affiliate-calculator.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.affiliate.reports',
                ]);
            });

            Route::group(['prefix' => 'mer/affiliate/settings', 'as' => 'mer-affiliate-settings.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.affiliate.settings',
                ]);
            });

            Route::group(['prefix' => 'mer-orders', 'as' => 'mer-orders.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);
            });

            Route::group(['prefix' => 'mer-order-list', 'as' => 'mer-order-list.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);
            });

            Route::group(['prefix' => 'mer-order-reports', 'as' => 'mer-order-reports.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);
            });

            Route::group(['prefix' => 'mer-order-logs', 'as' => 'mer-order-logs.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);
            });

            Route::group(['prefix' => 'mer-order-settings', 'as' => 'mer-order-settings.'], function (): void {
                Route::get('', [
                    'as' => 'index',
                    'uses' => 'MerWorkspaceController@index',
                    'permission' => 'mer.home',
                ]);
            });

            Route::get('mer-order-list/{path}', [
                'uses' => 'MerWorkspaceController@index',
                'permission' => 'mer.home',
            ])->where('path', '.*');

            Route::get('mer-order-settings/{path}', [
                'uses' => 'MerWorkspaceController@index',
                'permission' => 'mer.home',
            ])->where('path', '.*');

            Route::get('mer/affiliate/{path}', [
                'uses' => 'MerWorkspaceController@index',
                'permission' => 'mer.affiliate.index',
            ])->where('path', '.*');

            Route::get('mer/{path}', [
                'uses' => 'MerWorkspaceController@index',
                'permission' => 'mer.home',
            ])->where('path', '.*');
        });
    });
});
