import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: {
    outDir: 'docs',
    target: ['es2020', 'safari15'],
    assetsInlineLimit: 2048,
    chunkSizeWarningLimit: 600,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) return 'three'
          if (id.includes('node_modules/@dimforge')) return 'rapier'
        },
      },
    },
  },
})
