import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  base: '/vendor/core/plugins/mer/workspace/',
  build: {
    outDir: '../backend/public/vendor/core/plugins/mer/workspace',
    emptyOutDir: true,
    manifest: true,
    sourcemap: false,
    minify: 'esbuild',
    cssCodeSplit: true,
    rollupOptions: {
      output: {
        manualChunks(id: string) {
          if (!id.includes('node_modules')) {
            return
          }

          if (id.includes('pinia') || id.includes('vue-router') || id.includes('/vue/')) {
            return 'vendor-vue'
          }

          if (id.includes('axios')) {
            return 'vendor-axios'
          }
        },
      },
    },
  },
  server: {
    host: true,
    port: 8092,
  },
})
