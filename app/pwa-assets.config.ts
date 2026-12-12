import { defineConfig, minimal2023Preset } from '@vite-pwa/assets-generator/config'

// Génère les icônes de l'app (favicon, icônes Android, icône iPhone) à partir de public/logo.svg.
// Relancer avec `npm run icons` après une modification du logo.
export default defineConfig({
  preset: minimal2023Preset,
  images: ['public/logo.svg'],
})
