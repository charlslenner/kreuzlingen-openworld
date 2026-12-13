import { defineConfig } from 'vite'

export default defineConfig(({ mode }) => ({
  base: './',
  build: {
    assetsInlineLimit: mode==='standalone'
      ? file => file.endsWith('.glb') ? true : undefined
      : undefined
  }
}))
