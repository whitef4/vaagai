import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  base: '/',
  plugins: [react()],
  resolve: {
    // Force a single React runtime instance to avoid hook dispatcher mismatches.
    dedupe: ['react', 'react-dom', 'scheduler'],
  },
  optimizeDeps: {
    include: [
      'zustand',
      'zustand/middleware',
      'zustand/traditional',
      'use-sync-external-store/shim/with-selector.js',
      'scheduler',
      'scheduler/index.js',
      '@react-three/fiber',
      '@react-three/drei',
      'three',
      'maath',
      'its-fine',
      'suspend-react',
    ],
    exclude: ['tunnel-rat'],
  },
  server: {
    port: 5177, // Use a free port
    strictPort: false,
  },
})
