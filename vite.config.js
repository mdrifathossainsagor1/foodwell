import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ mode }) => {
  const { VITE_API_PROXY_TARGET = 'http://127.0.0.1:3001' } = loadEnv(mode, process.cwd(), 'VITE_')
  return {
    plugins: [react()],
    server: {
      proxy: {
        '/api': { target: VITE_API_PROXY_TARGET, changeOrigin: true },
        '/uploads': { target: VITE_API_PROXY_TARGET, changeOrigin: true },
      },
    },
  }
})
