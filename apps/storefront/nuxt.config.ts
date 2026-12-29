// MER Storefront (Nuxt) — frontend khach hang cua MER Platform.
// Admin van la Next.js tu template_admin; ca hai cung doc/ghi qua API MER.
export default defineNuxtConfig({
  compatibilityDate: "2026-12-29",
  devtools: { enabled: false },
  css: ["~/assets/css/main.css"],
  runtimeConfig: {
    public: {
      // API MER: mac dinh production, dev ghi de bang NUXT_PUBLIC_API_BASE.
      apiBase: process.env.NUXT_PUBLIC_API_BASE || "https://api.mercms.shop/api/v1",
      siteUrl: process.env.NUXT_PUBLIC_SITE_URL || "https://mercms.shop",
      siteKey: process.env.NUXT_PUBLIC_SITE_KEY || "mercms",
    },
  },
  app: {
    head: {
      htmlAttrs: { lang: "vi" },
      title: "MER Team — Hệ thống website, MER Tech, MER Market",
      meta: [
        { name: "viewport", content: "width=device-width, initial-scale=1" },
        { name: "description", content: "MER Team xây dựng hệ thống website, MER Tech và MER Market. Liên hệ Zalo 093.878.8091." },
      ],
    },
  },
  // Cache phia he thong: khach lan dau/an danh van xem nhanh.
  routeRules: {
    "/": { swr: 300 },
    "/mer-tech/**": { swr: 300 },
    "/mer-market/**": { swr: 300 },
  },
});
