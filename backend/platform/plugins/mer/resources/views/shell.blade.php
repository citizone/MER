@extends(BaseHelper::getAdminMasterLayoutTemplate())

@section('head')
    <meta name="robots" content="noindex, nofollow">
    <!-- Google Analytics (GA4 / GTM) Property ID: 548062295 -->
    <script async src="https://www.googletagmanager.com/gtm.js?id=G-SS0HEQPR5S"></script>
    <script>
      window.dataLayer = window.dataLayer || [];
      function gtag(){dataLayer.push(arguments);}
      gtag('js', new Date());
    </script>
    <link rel="stylesheet" href="{{ asset('vendor/core/plugins/mer/css/tabler-icons.min.css') }}">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css">
    <style>
        @media (min-width: 992px) {
            #sidebar-menu-main.navbar-vertical,
            #sidebar-menu-main,
            .navbar-vertical.navbar-expand-lg {
                position: sticky !important;
                top: 0 !important;
                height: 100vh !important;
                max-height: 100vh !important;
                min-height: 100vh !important;
                overflow-y: auto !important;
                overflow-x: hidden !important;
                flex-shrink: 0 !important;
                align-self: flex-start !important;
                background-color: #1f2937 !important;
                z-index: 1000 !important;
            }
            .d-block.d-lg-flex {
                min-height: 100vh !important;
            }
            #sidebar-menu-main > [class*="container"] {
                display: flex !important;
                flex-direction: column !important;
                min-height: 100% !important;
                height: 100% !important;
                padding-bottom: 2.5rem !important;
            }
            #sidebar-menu {
                display: flex !important;
                flex-direction: column !important;
                flex: 1 1 auto !important;
            }
        }
    </style>
@endsection

@section('content')
    <style>
        .mer-actions-wrapper {
            display: inline-flex !important;
            align-items: center !important;
            justify-content: flex-end !important;
            gap: 6px !important;
            white-space: nowrap !important;
        }
        .mer-btn-action {
            display: inline-flex !important;
            align-items: center !important;
            justify-content: center !important;
            width: 32px !important;
            height: 32px !important;
            min-width: 32px !important;
            min-height: 32px !important;
            padding: 0 !important;
            margin: 0 !important;
            border-radius: 6px !important;
            border: 1px solid transparent !important;
            font-size: 15px !important;
            line-height: 1 !important;
            cursor: pointer !important;
            transition: all 0.2s cubic-bezier(0.4, 0, 0.2, 1) !important;
            text-decoration: none !important;
            box-shadow: 0 1px 2px rgba(0, 0, 0, 0.06) !important;
        }
        .mer-btn-action i {
            font-size: 16px !important;
            line-height: 1 !important;
            display: inline-block !important;
        }
        .mer-btn-action:hover {
            transform: translateY(-2px) !important;
            box-shadow: 0 4px 8px rgba(0, 0, 0, 0.12) !important;
            text-decoration: none !important;
        }
        .mer-btn-action:active {
            transform: translateY(0) !important;
        }
        .mer-btn-action.mer-btn-view,
        .mer-btn-action.mer-btn-play {
            background-color: #e8f3ff !important;
            color: #1d68c9 !important;
            border-color: #bad9ff !important;
        }
        .mer-btn-action.mer-btn-view:hover,
        .mer-btn-action.mer-btn-play:hover {
            background-color: #206bc4 !important;
            color: #ffffff !important;
            border-color: #206bc4 !important;
        }
        .mer-btn-action.mer-btn-edit {
            background-color: #fff8e6 !important;
            color: #e08b00 !important;
            border-color: #ffe399 !important;
        }
        .mer-btn-action.mer-btn-edit:hover {
            background-color: #f59f00 !important;
            color: #ffffff !important;
            border-color: #f59f00 !important;
        }
        .mer-btn-action.mer-btn-delete {
            background-color: #fde8e8 !important;
            color: #d63939 !important;
            border-color: #f8b4b4 !important;
        }
        .mer-btn-action.mer-btn-delete:hover {
            background-color: #d63939 !important;
            color: #ffffff !important;
            border-color: #d63939 !important;
        }
        .mer-btn-action.mer-btn-run {
            background-color: #e6f9ed !important;
            color: #2fb344 !important;
            border-color: #b3efc5 !important;
        }
        .mer-btn-action.mer-btn-run:hover {
            background-color: #2fb344 !important;
            color: #ffffff !important;
            border-color: #2fb344 !important;
        }
    </style>
    <div id="mer-vue-root">
        <div class="text-center py-5">
            <div class="spinner-border text-primary mb-3" role="status"></div>
            <div class="text-secondary fw-bold">{{ __('loading_vue_engine') }}</div>
        </div>
    </div>

    <script type="application/json" id="mer-page-payload">{!! json_encode($payload, JSON_HEX_TAG | JSON_HEX_APOS | JSON_HEX_QUOT | JSON_HEX_AMP | JSON_UNESCAPED_UNICODE) !!}</script>
    <script>
        if (window.vueApp) {
            window.vueApp.hasBooted = true;
        }
    </script>
@endsection

