import { fileURLToPath, URL } from 'node:url'
import basicSsl from '@vitejs/plugin-basic-ssl'
import vue from '@vitejs/plugin-vue'
import { defineConfig } from 'vite'

// https://vite.dev/config/
// `pnpm dev:phone` (mode phone) เปิดเป็น HTTPS ให้มือถือในวงเดียวกันเข้าได้ เพราะเบราว์เซอร์ให้ใช้กล้องเฉพาะ HTTPS
export default defineConfig(({ mode }) => ({
  plugins: [vue(), mode === 'phone' && basicSsl()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    proxy: {
      '/api': 'http://localhost:3001',
    },
  },
}))
