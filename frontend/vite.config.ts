// vite.config.ts
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import path from 'path' // Đảm bảo bạn đã import 'path'

export default defineConfig({
  plugins: [vue()],
  server: {
    host: true, // This is crucial for Docker
    port: 5173, // Matches the port used in Dockerfile EXPOSE and docker-compose command
    // Optional: for HMR with Docker on some systems
    // watch: {
    //   usePolling: true,
    // }
  },
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
      'assets': path.resolve(__dirname, './src/assets') // Nếu bạn có alias 'assets' thì lỗi của bạn có thể đúng, nhưng ít phổ biến
    },
  },
})