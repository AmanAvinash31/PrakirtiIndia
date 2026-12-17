import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwind from '@tailwindcss/vite'
import { middleware } from './server/local'
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of ['OPENAQ_API_KEY', 'PB_ADMIN_TOKEN']) if (env[key]) process.env[key] = env[key]
  const base = process.env.VITE_BASE_PATH || env.VITE_BASE_PATH || '/'
  return {
    base,
    server: {
      fs: {
        deny: [
          '.env',
          '.env.*',
          '*.{crt,pem}',
          '**/.git/**',
          '**/.data/**',
          '**/*.sqlite*',
          '**/test-results/**',
        ],
      },
    },
    worker: { format: 'es' },
    plugins: [
      react(),
      tailwind(),
      {
        name: 'local-data',
        configureServer(s) {
          s.middlewares.use(middleware)
        },
        configurePreviewServer(s) {
          s.middlewares.use(middleware)
        },
      },
    ],
    build: { chunkSizeWarningLimit: 1150 },
  }
})
