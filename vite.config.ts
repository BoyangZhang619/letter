import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// https://vite.dev/config/
export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    port: 5173,
    proxy: {
      // 本地开发时把 /api 代理到 wrangler dev（8989 端口：避开常见占用与 Windows 保留端口段）
      '/api': {
        target: 'http://127.0.0.1:8989',
        changeOrigin: true,
      },
    },
  },
})
