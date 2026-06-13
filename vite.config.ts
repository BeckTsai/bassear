/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { VitePWA } from 'vite-plugin-pwa'

export default defineConfig({
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      manifest: {
        name: 'BassEar',
        short_name: 'BassEar',
        description: 'Chord Tone System × 功能性音感訓練',
        start_url: '.',
        display: 'standalone',
        background_color: '#fafaf7',
        theme_color: '#2c5f8a',
        icons: [
          {
            src: 'icon.svg',
            sizes: 'any',
            type: 'image/svg+xml',
            purpose: 'any',
          },
        ],
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg}'],
        // VexFlow chunk 約 1MB，放寬預快取上限
        maximumFileSizeToCacheInBytes: 3_000_000,
        runtimeCaching: [
          {
            // 鋼琴取樣 CDN：取過即存，離線可重用
            urlPattern: /^https:\/\/tonejs\.github\.io\/audio\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'piano-samples',
              expiration: { maxEntries: 40 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  base: './',
  build: {
    rollupOptions: {
      output: {
        // React 執行庫拆為獨立 vendor chunk：app 程式碼更新時不致使其失效，
        // 回訪可直接命中瀏覽器快取。
        manualChunks: {
          'react-vendor': ['react', 'react-dom', 'react-dom/client'],
        },
      },
    },
  },
  test: {
    environment: 'node',
    include: ['src/**/*.test.{ts,tsx}'],
  },
})
