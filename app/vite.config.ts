import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { execSync } from 'node:child_process'
import { VitePWA } from 'vite-plugin-pwa'

// Version affichée dans l'app (page Foyer) : commit envoyé et heure du build.
function commitCourant(): string {
  const cloudflare = process.env.WORKERS_CI_COMMIT_SHA
  if (cloudflare) return cloudflare.slice(0, 7)
  try {
    return execSync('git rev-parse --short HEAD').toString().trim()
  } catch {
    return 'local'
  }
}

// https://vite.dev/config/
export default defineConfig({
  define: {
    __VERSION_APP__: JSON.stringify({ commit: commitCourant(), date: new Date().toISOString() }),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      // La police est mise en cache avec le reste pour que l'app garde son style hors ligne.
      workbox: {
        globPatterns: ['**/*.{js,wasm,css,html,woff2}'],
        // Réception et ouverture des notifications (public/notifications-sw.js).
        importScripts: ['notifications-sw.js'],
        // Images des produits gardées sur le téléphone : visibles au magasin sans réseau.
        runtimeCaching: [
          {
            urlPattern: /^https:\/\/images\.openfoodfacts\.org\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'images-open-food-facts',
              expiration: { maxEntries: 400, maxAgeSeconds: 60 * 24 * 3600 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
          {
            // Liens signés vers les photos de la famille (le lien change quand la photo change).
            urlPattern: /^https:\/\/[a-z0-9]+\.supabase\.co\/storage\/v1\/object\/sign\/photos-produits\//,
            handler: 'CacheFirst',
            options: {
              cacheName: 'photos-produits',
              expiration: { maxEntries: 400, maxAgeSeconds: 30 * 24 * 3600 },
              cacheableResponse: { statuses: [0, 200] },
            },
          },
        ],
      },
      includeAssets: ['favicon.ico', 'apple-touch-icon-180x180.png', 'logo.svg'],
      manifest: {
        name: 'Tsena — épicerie familiale',
        short_name: 'Tsena',
        description: 'Inventaire, liste de courses partagée et budget de la maison.',
        lang: 'fr-CA',
        start_url: '/',
        display: 'standalone',
        background_color: '#eef0ea',
        theme_color: '#eef0ea',
        icons: [
          { src: 'pwa-64x64.png', sizes: '64x64', type: 'image/png' },
          { src: 'pwa-192x192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512x512.png', sizes: '512x512', type: 'image/png' },
          { src: 'maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
    }),
  ],
})
