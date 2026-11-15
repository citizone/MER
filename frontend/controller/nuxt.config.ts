export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },

  app: {
    head: {
      title: 'Infrastructure Controller | MER-CMS',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Bảng điều khiển & Giám sát Hệ Thống Hạ Tầng MER-CMS.' },
        { name: 'robots', content: 'noindex, nofollow' },
        { property: 'og:site_name', content: 'MER-CMS' },
        { property: 'og:title', content: 'Infrastructure Controller | MER-CMS' }
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=JetBrains+Mono:wght@400;600&family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap' }
      ],
      script: [
        // Ahrefs Analytics Tracking
        {
          src: 'https://analytics.ahrefs.com/analytics.js',
          'data-key': 'o2PzR3bsbgdzIOcZEpx7mw',
          async: true
        },
        {
          async: true,
          src: 'https://www.googletagmanager.com/gtag/js?id=G-SS0HEQPR5S'
        },
        {
          async: true,
          src: 'https://www.googletagmanager.com/gtm.js?id=G-SS0HEQPR5S'
        },
        {
          innerHTML: `window.dataLayer = window.dataLayer || [];\nfunction gtag(){dataLayer.push(arguments);}\ngtag('js', new Date());\ngtag('config', 'G-SS0HEQPR5S', { send_page_view: true, cookie_domain: 'auto' });`
        }
      ]
    }
  },

  runtimeConfig: {
    public: {
      apiBase: process.env.NUXT_PUBLIC_API_BASE || 'https://api.mercms.shop/api/v1',
      adminUrl: process.env.NUXT_PUBLIC_ADMIN_URL || 'https://admin.mercms.shop',
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://controller.mercms.shop',
      siteName: process.env.NUXT_PUBLIC_SITE_NAME || 'MER Controller',
      apiKey: process.env.KEY_API || 'mer_api_key_2026_secret_mercms_shop'
    }
  },

  css: ['~/assets/css/controller.css']
})

