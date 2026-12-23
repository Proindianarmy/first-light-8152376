import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// Relative base so the build can be hosted at a domain root or in a sub-folder.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    // The 3D engine (three.js) is a deliberately separate, lazily loaded chunk (~640 kB); everything else is far below the limit.
    chunkSizeWarningLimit: 700,
  },
})
