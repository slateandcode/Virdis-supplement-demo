import { defineConfig } from 'vite';

// Minimal Vite config. Vanilla JS, no framework.
// Three.js + GSAP + Lenis are pulled from node_modules as ES modules.
export default defineConfig({
  base: './',
  server: {
    host: true,
    open: false,
    port: Number(process.env.PORT) || 6090,
    strictPort: false,
  },
  build: {
    target: 'es2020',
    outDir: 'dist',
    assetsInlineLimit: 0, // keep the (placeholder) GLB / fonts as real files
    sourcemap: false,
    // Three.js makes the main chunk large by nature — expected for a 3D page.
    chunkSizeWarningLimit: 800,
  },
});
