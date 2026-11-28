import vue from '@vitejs/plugin-vue'
import { defineConfig, loadEnv } from 'vite'

export default defineConfig(({ command, mode, isPreview }) => {
  const env = loadEnv(mode, process.cwd(), 'COS_DEV_')
  const useCos = command === 'serve' && !isPreview && (process.env.COS_DEV_PROXY || env.COS_DEV_PROXY) === '1'
  return {
    plugins: [vue()],
    server: {
      host: '127.0.0.1',
      // Preserves /ui/... references, including paths stored in existing data.
      proxy: { '/api': { target: 'http://127.0.0.1:18080', changeOrigin: false }, ...(useCos ? { '^/ui/': { target: 'http://127.0.0.1:7108', changeOrigin: true } } : {}) },
    },
  }
})
