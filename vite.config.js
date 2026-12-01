import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { originalArt } from './scripts/original-art.mjs'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig(({ mode }) => ({
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:8787',
        ws: true
      }
    }
  },
  plugins: [
    tailwindcss(),
    react(),
    originalArt(),
    VitePWA({
      disable: mode === 'android',
      registerType: 'autoUpdate',
      devOptions: { enabled: true },
      includeAssets: ['favicon-32x32.png', 'apple-touch-icon.png', 'gaon-*.png', 'haven-2-5d-icons.png', 'icon-192x192.png', 'icon-512x512.png'],
      manifest: {
        name: 'Haven - 청소년 안전 지원',
        short_name: 'Haven',
        description: '위기청소년과 자립준비청년을 위한 익명 통합 지원 서비스',
        theme_color: '#dd8b80',
        background_color: '#f4f6fb',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        icons: [
          {
            src: '/icon-192x192.png?v=2',
            sizes: '192x192',
            type: 'image/png',
            purpose: 'any maskable'
          },
          {
            src: '/icon-512x512.png?v=2',
            sizes: '512x512',
            type: 'image/png',
            purpose: 'any maskable'
          }
        ]
      },
      workbox: {
        navigateFallback: '/index.html',
        cleanupOutdatedCaches: true,
        importScripts: ['/push-sw.js'],
        globIgnores: ['original-art/**'],
        globPatterns: ['**/*.{js,css,html,svg,woff2,png}']
      }
    })
  ]
}))
