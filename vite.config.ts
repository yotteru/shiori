/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';

// 設定の一番下に出すバージョン（2026-11-28）。GitHub Actions が渡す公開の通し番号とコミットを埋め込む（手元のビルドでは空 →「開発版」）
declare const process: { env: Record<string, string | undefined> };
const buildInfo = { run: process.env.GITHUB_RUN_NUMBER ?? '', sha: (process.env.GITHUB_SHA ?? '').slice(0, 7), builtAt: new Date().toISOString() };

// GitHub Pages では https://yotteru.github.io/shiori/ で公開する
const base = '/shiori/';

export default defineConfig({
  base,
  define: { __APP_BUILD__: JSON.stringify(buildInfo) },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg'],
      manifest: {
        name: 'しおり',
        short_name: 'しおり',
        lang: 'ja',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#F4F5F7',
        theme_color: '#F4F5F7',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon.svg', sizes: 'any', type: 'image/svg+xml' },
        ],
      },
      workbox: {
        // Web プッシュの受け取り（public/push-sw.js）
        importScripts: ['push-sw.js'],
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        runtimeCaching: [
          {
            // フォントはオフラインでも崩れないようキャッシュする
            urlPattern: /^https:\/\/fonts\.(googleapis|gstatic)\.com\/.*/i,
            handler: 'CacheFirst',
            options: {
              cacheName: 'google-fonts',
              expiration: { maxEntries: 30, maxAgeSeconds: 60 * 60 * 24 * 365 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
    }),
  ],
  test: {
    environment: 'node',
    setupFiles: ['src/test/setup.ts'],
  },
});
