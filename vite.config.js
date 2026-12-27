import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    // Ohne verbleibende Importe behandelt der Minifier das Bündel sonst
    // als klassisches Skript und hebt lokale Blockfunktionen global an.
    rollupOptions: { output: { banner: '"use strict";' } },
    assetsInlineLimit: mode==='standalone'
      ? file => /\.(glb|mp4|jpg|mp3)$/.test(file) ? true : undefined
      : undefined
  }
}))
