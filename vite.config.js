import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  // Serve the vendor script as a classic script without Vite injecting HMR
  // imports. Production bundles copy the unmodified package into docs/xr.
  publicDir: 'node_modules/@8thwall/engine-binary/dist',
  build: {
    copyPublicDir: false,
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
