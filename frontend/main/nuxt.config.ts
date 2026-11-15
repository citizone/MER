export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },

  app: {
    head: {
      htmlAttrs: {
        lang: 'vi-VN'
      },
      title: 'MER-CMS – Quản lý bán hàng và vận hành doanh nghiệp',
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'description', content: 'Tìm hiểu MER-CMS: giải pháp quản lý bán hàng, tồn kho, thu chi, kế toán và nhân sự cho doanh nghiệp vừa và nhỏ, với các phân hệ theo nhu cầu vận hành.' },
        { name: 'keywords', content: 'phần mềm quản lý bán hàng, phần mềm quản lý kho, quản lý cửa hàng, quản trị doanh nghiệp, quản lý thu chi, quản lý nhân sự' },
        { name: 'robots', content: 'index, follow' },

        // OpenGraph
        { property: 'og:site_name', content: 'MER-CMS' },
        { property: 'og:title', content: 'MER-CMS – Phần mềm quản lý bán hàng, kho và doanh nghiệp' },
        { property: 'og:description', content: 'Tìm hiểu MER-CMS: giải pháp quản lý bán hàng, tồn kho, thu chi, kế toán và nhân sự cho doanh nghiệp vừa và nhỏ, với các phân hệ theo nhu cầu vận hành.' },
        { property: 'og:type', content: 'website' },
        { property: 'og:url', content: 'https://mercms.shop/' },
        { property: 'og:image', content: 'https://admin.mercms.shop/storage/mer/banner-01.png' },
        { property: 'og:image:alt', content: 'MER-CMS – Phần mềm quản lý bán hàng và vận hành doanh nghiệp' },
        { property: 'og:locale', content: 'vi_VN' },

        // Twitter Card
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: 'MER-CMS – Phần mềm quản lý bán hàng, kho và doanh nghiệp' },
        { name: 'twitter:description', content: 'Tìm hiểu MER-CMS: giải pháp quản lý bán hàng, tồn kho, thu chi, kế toán và nhân sự cho doanh nghiệp vừa và nhỏ, với các phân hệ theo nhu cầu vận hành.' },
        { name: 'twitter:image', content: 'https://admin.mercms.shop/storage/mer/banner-01.png' }
      ],
      link: [
        { rel: 'icon', type: 'image/png', href: 'https://admin.mercms.shop/storage/mer/icon-03.png' },
        { rel: 'canonical', href: 'https://mercms.shop/' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        { rel: 'stylesheet', href: 'https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@300;400;500;600;700;800&display=swap' }
      ],
      script: [
        // Structured Data Schema.org JSON-LD
        {
          type: 'application/ld+json',
          innerHTML: JSON.stringify({
            '@context': 'https://schema.org',
            '@graph': [
              {
                '@type': 'Organization',
                '@id': 'https://mercms.shop/#organization',
                'name': 'MER-CMS',
                'url': 'https://mercms.shop',
                'logo': {
                  '@type': 'ImageObject',
                  'url': 'https://admin.mercms.shop/storage/mer/banner-01.png'
                },
                'description': 'Nền tảng kết nối bán hàng, hàng hóa, tồn kho, tài chính, kế toán và nhân sự cho doanh nghiệp vừa và nhỏ.',
                'email': 'contact@mercms.shop'
              },
              {
                '@type': 'WebSite',
                '@id': 'https://mercms.shop/#website',
                'url': 'https://mercms.shop',
                'name': 'MER-CMS',
                'description': 'MER-CMS – Phần mềm quản lý bán hàng và vận hành doanh nghiệp',
                'publisher': { '@id': 'https://mercms.shop/#organization' },
                'inLanguage': 'vi-VN'
              },
              {
                '@type': 'SoftwareApplication',
                '@id': 'https://mercms.shop/#software',
                'name': 'MER-CMS',
                'operatingSystem': 'Web, Cloud, Windows, macOS, Android, iOS',
                'applicationCategory': 'BusinessApplication',
                'description': 'Tìm hiểu MER-CMS: giải pháp quản lý bán hàng, tồn kho, thu chi, kế toán và nhân sự cho doanh nghiệp vừa và nhỏ, với các phân hệ theo nhu cầu vận hành.',
                'offers': {
                  '@type': 'Offer',
                  'price': '0',
                  'priceCurrency': 'VND'
                }
              }
            ]
          })
        },
        // Ahrefs Analytics Tracking
        {
          src: 'https://analytics.ahrefs.com/analytics.js',
          'data-key': 'o2PzR3bsbgdzIOcZEpx7mw',
          async: true
        },
        // Google Analytics (GA4 / GTM) Property ID: 548062295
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
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://mercms.shop',
      siteName: process.env.NUXT_PUBLIC_SITE_NAME || 'MER-CMS',
      apiKey: process.env.KEY_API || 'mer_api_key_2026_secret_mercms_shop'
    }
  },

  css: ['~/assets/css/main.css']
})

