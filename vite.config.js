import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// VITE_BASE diisi otomatis oleh GitHub Actions (mis. /nama-repo/). Lokal: '/'.
export default defineConfig({
  base: process.env.VITE_BASE || '/',
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
  build: {
    target: 'es2022',
    cssCodeSplit: true,
    sourcemap: false,
    chunkSizeWarningLimit: 1200,
  },
})
