<?php

namespace Database\Seeders;

use Botble\Base\Supports\BaseSeeder;
use Botble\Blog\Models\Category;
use Botble\Blog\Models\Post;
use Botble\Setting\Facades\Setting;
use Botble\Slug\Facades\SlugHelper;
use Botble\Slug\Models\Slug;
use Botble\Theme\Facades\Theme;

class SettingSeeder extends BaseSeeder
{
    public function run(): void
    {
        $settings = [
            'show_admin_bar' => '1',
            'theme' => Theme::getThemeName() ?: 'agon',
            'media_random_hash' => md5((string) time()),
            'admin_favicon' => 'general/favicon.png',
            'admin_logo' => 'general/logo-light.png',
            'api_enabled' => '1',
            'activated_plugins' => json_encode([
                'language',
                'language-advanced',
                'ai-writer',
                'analytics',
                'announcement',
                'audit-log',
                'backup',
                'blog',
                'captcha',
                'career',
                'contact',
                'cookie-consent',
                'ecommerce',
                'faq',
                'location',
                'mollie',
                'newsletter',
                'payment',
                'paypal',
                'paystack',
                'razorpay',
                'rss-feed',
                'shippo',
                'social-login',
                'sslcommerz',
                'stripe',
                'testimonial',
                'translation',
                'block',
                'custom-field',
                'fob-comment',
                'gallery',
                'marketplace',
                'mer',
                'request-log',
                'simple-slider',
            ]),
            SlugHelper::getPermalinkSettingKey(Post::class) => 'blog',
            SlugHelper::getPermalinkSettingKey(Category::class) => 'blog',
            'payment_cod_status' => 1,
            'payment_cod_description' => 'Please pay money directly to the postman, if you choose cash on delivery method (COD).',
            'payment_bank_transfer_status' => 1,
            'payment_bank_transfer_description' => 'Please send money to our bank account: ACB - 69270 213 19.',
            'payment_stripe_payment_type' => 'stripe_checkout',
            'plugins_ecommerce_customer_new_order_status' => 0,
            'plugins_ecommerce_admin_new_order_status' => 0,
            'ecommerce_is_enabled_support_digital_products' => 1,
            'ecommerce_load_countries_states_cities_from_location_plugin' => 0,
            'payment_bank_transfer_display_bank_info_at_the_checkout_success_page' => 1,
            'ecommerce_product_sku_format' => 'AG-2443-[%S]',
            'ecommerce_store_name' => 'MER CMS Store',
            'language_switcher_display' => 'dropdown',
            'theme-agon-site_title' => 'MER CMS - Next-Gen Agency & Digital Commerce',
            'theme-agon-seo_description' => 'MER CMS Multipurpose Headless Platform.',
            'theme-agon-copyright' => '©2026 MER CMS. All Rights Reserved.',
            'theme-agon-homepage_id' => '1',
            'theme-agon-blog_page_id' => '2',
            'theme-agon-favicon' => 'general/favicon.png',
            'theme-agon-logo' => 'general/logo.png',
            'licensed_to' => 'Mer102',
            'license_activated_at' => '2023-10-20T11:45:48+00:00',
            'license_last_verified_at' => '2023-10-20T11:45:48+00:00',
            'license_next_check_at' => '2099-12-31T23:59:59+00:00',
            'license_verification_count' => 1,
            'license_purchase_code_hash' => hash('sha256', '60c92128-78be-4bc2-961d-6fe75acc97ce'),
            'license_domain' => 'admin.mercms.shop',
        ];

        Setting::delete(array_keys($settings));

        Setting::set($settings)->save();

        Slug::query()->where('reference_type', Post::class)->update(['prefix' => 'blog']);
        Slug::query()->where('reference_type', Category::class)->update(['prefix' => 'blog']);
    }
}
