import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  server: {
    proxy: {
      '/api/moxfield': {
        target: 'https://api2.moxfield.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/moxfield/, ''),
      },
      '/api/archidekt': {
        target: 'https://archidekt.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/archidekt/, ''),
      },
      '/api/gatherer': {
        target: 'https://gatherer.wizards.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/gatherer/, ''),
      },
    },
  },
})
