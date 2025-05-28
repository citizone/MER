import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  server: {
    host: true, // This is crucial for Docker
    port: 5173, // Matches the port used in Dockerfile EXPOSE and docker-compose command
    // Optional: for HMR with Docker on some systems
    // watch: {
    //   usePolling: true,
    // }
  }
})