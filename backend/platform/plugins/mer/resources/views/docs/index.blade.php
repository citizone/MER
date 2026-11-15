<!DOCTYPE html>
<html lang="vi" data-bs-theme="dark">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>{{ trans('plugins/mer::mer.mer_api_docs_title') }}</title>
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
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/core@latest/dist/css/tabler.min.css">
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@tabler/icons-webfont@latest/tabler-icons.min.css">
    <link href="https://fonts.googleapis.com/css2?family=Fira+Code:wght@400;500;600&family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
    <style>
        body { font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif; background-color: #0b1120; color: #cbd5e1; }
        code, pre, .font-mono { font-family: 'Fira Code', monospace; }
    </style>
</head>
<body>
    <div id="mer-vue-root">
        <div class="d-flex justify-content-center align-items-center" style="height: 100vh;">
            <div class="text-center">
                <div class="spinner-border text-primary mb-3" role="status"></div>
                <div class="fw-bold">{{ __('loading_api_docs') }}</div>
            </div>
        </div>
    </div>

    <script type="application/json" id="mer-page-payload">{!! json_encode($payload, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) !!}</script>
    <script src="https://cdn.jsdelivr.net/npm/vue@3.5.13/dist/vue.global.prod.js"></script>
    <script src="{{ url('vendor/core/plugins/mer/js/mer-app.js') }}"></script>
</body>
</html>
