import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// Ports can be overridden when 5173/3001 are busy:
//   VISUAL_EDITOR_VITE_PORT=5180 VISUAL_EDITOR_API_PORT=3010 npm run dev
const vitePort = Number(process.env.VISUAL_EDITOR_VITE_PORT ?? 5173)
const apiPort = process.env.VISUAL_EDITOR_API_PORT ?? '3001'

export default defineConfig({
  plugins: [react()],
  define: {
    'process.env.NODE_ENV': JSON.stringify('production'),
    'process.env': JSON.stringify({}),
  },
  server: {
    host: '127.0.0.1',
    port: vitePort,
    strictPort: false,
    proxy: {
      '/api': `http://127.0.0.1:${apiPort}`,
    },
  },
})
