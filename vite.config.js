import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  css: {
    devSourcemap: false,
  },
  build: {
    sourcemap: false,
    // Code splitting for better caching
    rollupOptions: {
      output: {
        manualChunks: {
          // Separate vendor chunks
          'react-vendor': ['react', 'react-dom'],
          'firebase-vendor': ['firebase/app', 'firebase/database'],
        },
      },
    },
    // Optimize chunk size
    chunkSizeWarningLimit: 500,
    // Use esbuild (default) - faster and no extra dependency needed
    minify: 'esbuild',
  },
  // Optimize dev server
  server: {
    port: 3000,
    open: true,
  },
  // Drop console in production with esbuild
  esbuild: {
    drop: ['console', 'debugger'],
  },
})
