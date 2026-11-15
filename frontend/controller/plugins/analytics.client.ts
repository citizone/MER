export default defineNuxtPlugin(() => {
  const router = useRouter()

  router.afterEach((to) => {
    if (typeof window !== 'undefined' && typeof (window as any).gtag === 'function') {
      (window as any).gtag('config', 'G-SS0HEQPR5S', {
        page_path: to.fullPath,
        page_title: typeof document !== 'undefined' ? document.title : '',
      })
    }
  })
})
