import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'
import path from 'path'

const allowedHosts = (process.env.VITE_ALLOWED_HOSTS || process.env.ALLOWED_HOSTS || 'localhost')
  .split(',')
  .map((host) => host.trim())
  .filter(Boolean)
const defaultAllowedHosts = [
  'localhost',
  '127.0.0.1',
  'admin.camthao.shop',
  'admin.victormer.com',
  'api.victormer.com',
  'victormer.com',
]

const appUrlHost = (() => {
  const appUrl = process.env.VITE_APP_URL || ''

  if (!appUrl) {
    return ''
  }

  try {
    return new URL(appUrl).host
  } catch {
    return appUrl.replace(/^https?:\/\//, '').replace(/\/.*$/, '')
  }
})()

const mergedAllowedHosts = Array.from(new Set([
  ...defaultAllowedHosts,
  ...allowedHosts,
  ...(appUrlHost ? [appUrlHost] : []),
]))

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      '@senci/ui-admin-main': path.resolve(__dirname, '../../packages/ui-admin-main/src'),
      vuex: path.resolve(__dirname, 'node_modules/vuex/dist/vuex.esm-bundler.js'),
      lodash: path.resolve(__dirname, 'node_modules/lodash'),
      axios: path.resolve(__dirname, 'node_modules/axios'),
      '~bootstrap': path.resolve(__dirname, 'node_modules/bootstrap'),
    },
    dedupe: ['vue', 'lottie-web', 'simplebar-vue']
  },
  server: {
    port: process.env.PORT ? parseInt(process.env.PORT) : 8086,
    host: true,
    allowedHosts: mergedAllowedHosts,
    hmr: {
      overlay: true
    }
  },
  preview: {
    port: process.env.PORT ? parseInt(process.env.PORT) : 8086,
    host: true,
    allowedHosts: mergedAllowedHosts
  },
  build: {
    outDir: 'dist',
    assetsDir: 'assets',
    sourcemap: false,
    chunkSizeWarningLimit: 1500,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return
          if (id.includes('@ckeditor')) return 'vendor-ckeditor'
          if (id.includes('apexcharts') || id.includes('vue3-apexcharts')) return 'vendor-apexcharts'
          if (id.includes('/chart.js/')) return 'vendor-chartjs'
          if (id.includes('echarts')) return 'vendor-echarts'
          if (id.includes('leaflet')) return 'vendor-leaflet'
          if (id.includes('lottie-web')) return 'vendor-lottie'
          if (id.includes('@fullcalendar')) return 'vendor-fullcalendar'
          if (id.includes('bootstrap-vue-next') || id.includes('/bootstrap/')) return 'vendor-bootstrap'
          if (id.includes('/simplebar')) return 'vendor-simplebar'
          if (id.includes('/vue-router/') || id.includes('/vuex/') || id.includes('/vue/')) return 'vendor-vue'
        },
        // Optimize asset filenames
        assetFileNames: (assetInfo) => {
          const info = assetInfo.name.split('.')
          let extType = info[info.length - 1]
          if (/png|jpe?g|svg|gif|tiff|bmp|ico/i.test(extType)) {
            extType = 'images'
          } else if (/woff|woff2|eot|ttf|otf/i.test(extType)) {
            extType = 'fonts'
          }
          return `assets/${extType}/[name]-[hash][extname]`
        },
        chunkFileNames: 'assets/js/[name]-[hash].js',
        entryFileNames: 'assets/js/[name]-[hash].js',
      }
    },
    // Terser caused OOM on this VPS during production build.
    minify: 'esbuild',
    reportCompressedSize: false
  },
  optimizeDeps: {
    include: [
      'vue',
      'vue-router',
      'vuex',
      'bootstrap',
      'bootstrap-vue-next',
      '@vueform/multiselect',
      '@vueform/slider',
      '@vueform/toggle',
      'lottie-web'
    ],
    // Exclude large packages that should be loaded on demand
    exclude: [
      'firebase',
      'echarts',
      'leaflet'
    ]
  },
  css: {
    preprocessorOptions: {
      scss: {
        additionalData: ''
      }
    },
    // Enable CSS code splitting
    devSourcemap: false
  },
  // Enable asset inlining for small files
  assetsInlineLimit: 4096
})
