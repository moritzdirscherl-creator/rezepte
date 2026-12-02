import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { VitePWA } from 'vite-plugin-pwa'

// GitHub Pages liefert das Projekt unter /rezepte/ aus. Für ein anderes Hosting
// (z. B. eigene Subdomain) beim Build VITE_BASE=/ setzen.
const base = process.env.VITE_BASE ?? '/rezepte/'

export default defineConfig({
  base,
  build: { chunkSizeWarningLimit: 900 },
  plugins: [
    react(),
    tailwindcss(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['icon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Familien-Rezepte',
        short_name: 'Rezepte',
        description: 'Familienrezepte digitalisieren, ordnen, suchen und drucken.',
        lang: 'de',
        start_url: base,
        scope: base,
        display: 'standalone',
        background_color: '#faf6ef',
        theme_color: '#9a3412',
        icons: [
          { src: 'pwa-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'pwa-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'pwa-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
        // Android: Links und Texte aus anderen Apps direkt an die Rezepte-App teilen.
        share_target: {
          action: base,
          method: 'GET',
          params: { title: 'title', text: 'text', url: 'url' },
        },
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,ico,webmanifest}'],
        navigateFallback: `${base}index.html`,
      },
    }),
  ],
})
