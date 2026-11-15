<!DOCTYPE html>
<html lang="{{ app()->getLocale() }}">
    <head>
        <meta charset="utf-8">
        <meta http-equiv="X-UA-Compatible" content="IE=edge">
        <meta content="width=device-width, initial-scale=1, minimum-scale=1, maximum-scale=5, user-scalable=1" name="viewport"/>
        <meta name="csrf-token" content="{{ csrf_token() }}">

        <!-- Ahrefs Analytics Tracking -->
        <script src="https://analytics.ahrefs.com/analytics.js" data-key="o2PzR3bsbgdzIOcZEpx7mw" async></script>

        <!-- Google Analytics (GA4 / GTM) Property ID: 548062295 -->
        <script async src="https://www.googletagmanager.com/gtag/js?id=G-SS0HEQPR5S"></script>
        <script async src="https://www.googletagmanager.com/gtm.js?id=G-SS0HEQPR5S"></script>
        <script>
          window.dataLayer = window.dataLayer || [];
          function gtag(){dataLayer.push(arguments);}
          gtag('js', new Date());
          gtag('config', 'G-SS0HEQPR5S', {
            send_page_view: true,
            cookie_domain: 'auto'
          });
        </script>

        {!! BaseHelper::googleFonts('https://fonts.googleapis.com/css2?family=' . urlencode(theme_option('secondary_font', 'Noto Sans')) . ':wght@400;700&family=' . urlencode(theme_option('primary_font', 'Chivo')) . ':wght@400;700&display=swap') !!}

        <style>
            :root {
                --color-primary: {{ theme_option('primary_color', '#006D77') }};
                --primary-color: {{ theme_option('primary_color', '#006D77') }};
                --color-secondary: {{ theme_option('secondary_color', '#8D99AE') }};
                --color-danger: {{ theme_option('danger_color', '#EF476F') }};
                --primary-font: '{{ theme_option('primary_font', 'Chivo') }}', sans-serif;
                --secondary-font: '{{ theme_option('secondary_font', 'Noto Sans') }}', sans-serif;
            }
        </style>

        {!! Theme::header() !!}

        <!-- Structured Data Schema.org JSON-LD -->
        <script type="application/ld+json">
        {
            "@context": "https://schema.org",
            "@graph": [
                {
                    "@type": "Organization",
                    "@id": "{{ url('/') }}/#organization",
                    "name": "MER-CMS",
                    "url": "{{ url('/') }}",
                    "logo": "{{ asset('storage/mer/banner-01.png') }}",
                    "description": "Nền tảng kết nối bán hàng, hàng hóa, tồn kho, tài chính, kế toán và nhân sự cho doanh nghiệp vừa và nhỏ.",
                    "email": "contact@mercms.shop"
                },
                {
                    "@type": "WebSite",
                    "@id": "{{ url('/') }}/#website",
                    "url": "{{ url('/') }}",
                    "name": "MER-CMS",
                    "description": "MER-CMS – Phần mềm quản lý bán hàng và vận hành doanh nghiệp",
                    "publisher": { "@id": "{{ url('/') }}/#organization" },
                    "inLanguage": "vi-VN"
                },
                {
                    "@type": "SoftwareApplication",
                    "@id": "{{ url('/') }}/#software",
                    "name": "MER-CMS",
                    "operatingSystem": "Web, Cloud, Windows, macOS, Android, iOS",
                    "applicationCategory": "BusinessApplication",
                    "description": "Tìm hiểu MER-CMS: giải pháp quản lý bán hàng, tồn kho, thu chi, kế toán và nhân sự cho doanh nghiệp vừa và nhỏ, với các phân hệ theo nhu cầu vận hành.",
                    "offers": {
                        "@type": "Offer",
                        "price": "0",
                        "priceCurrency": "VND"
                    }
                }
            ]
        }
        </script>

        <style>
            :root {
                --bs-primary-rgb: {{ implode(',', BaseHelper::hexToRgb(theme_option('primary_color', '#006D77'))) }};
            }
        </style>
    </head>
    <body @if (BaseHelper::siteLanguageDirection() == 'rtl') dir="rtl" @endif>
        {!! apply_filters(THEME_FRONT_BODY, null) !!}

        {!! Theme::partial('preloader') !!}

        @if(theme_option('header_top_enabled', 1))
            {!! Theme::partial('header-top') !!}
        @endif

        <header class="header sticky-bar {{ Theme::get('header_css_class') }}">
            <div class="container">
                <div class="main-header">
                    <div class="header-left">
                        @if (theme_option('logo'))
                            <div class="header-logo">
                                <a class="d-flex" href="{{ route('public.index') }}">
                                    {{ Theme::getLogoImage(maxHeight: 50) }}
                                </a>
                            </div>
                        @endif
                        <div class="header-nav">
                            <nav class="nav-main-menu d-none d-xl-block">
                                {!! Menu::renderMenuLocation('main-menu', [
                                       'view'    => 'menu',
                                       'options' => ['class' => 'main-menu'],
                                    ]) !!}
                            </nav>
                            <div></div>
                        </div>
                    </div>
                    <div class="header-right position-relative d-block">
                        @include(Theme::getThemeNamespace('partials.header-nav-right'))
                        <div class="burger-icon burger-icon-white">
                            <span class="burger-icon-top"></span>
                            <span class="burger-icon-mid"></span>
                            <span class="burger-icon-bottom"></span>
                        </div>
                    </div>
                </div>
            </div>
        </header>
        <div class="mobile-header-active mobile-header-wrapper-style">
            <div class="mobile-header-wrapper-inner">
                <div class="mobile-header-content-area">
                    <div class="burger-icon burger-icon-white">
                        <span class="burger-icon-top"></span>
                        <span class="burger-icon-mid"></span>
                        <span class="burger-icon-bottom"></span>
                    </div>
                    <div>
                        <div class="mobile-menu-wrap mobile-header-border">
                            <nav>
                                {!! Menu::renderMenuLocation('main-menu', [
                                       'view'    => 'menu',
                                       'options' => ['class' => 'mobile-menu font-heading'],
                                ]) !!}
                            </nav>
                        </div>

                        <div class="site-copyright color-gray-400">{!! BaseHelper::clean(theme_option('copyright')) !!}</div>
                    </div>
                </div>
            </div>
        </div>
        <main class="main">
