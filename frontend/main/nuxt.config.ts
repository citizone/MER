export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  app: {
    head: {
      htmlAttrs: { lang: 'vi' },
      title: 'MER-CMS – Quản lý bán hàng và vận hành doanh nghiệp',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        { name: 'theme-color', content: '#2d5947' },
      ],
      link: [{ rel: 'icon', type: 'image/svg+xml', href: '/favicon.svg' }],
    },
  },
  // The two public resources are proxied by fixed server routes. No API key is
  // needed and no privileged credential is serialized into the browser payload.
  runtimeConfig: {
    upstreamApiBase:
      process.env.NUXT_UPSTREAM_API_BASE || 'https://api.mercms.shop/api/v2',
    public: {
      adminUrl:
        process.env.NUXT_PUBLIC_ADMIN_URL || 'https://admin.mercms.shop',
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || 'https://mercms.shop',
      siteName: process.env.NUXT_PUBLIC_SITE_NAME || 'MER-CMS',
    },
  },
  css: ['~/assets/css/main.css'],
})
