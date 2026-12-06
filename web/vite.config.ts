import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: '/titan-bridge-fea/',
  plugins: [react()],
  server: {
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:5182',
        changeOrigin: true,
      },
    },
  },
  build: {
    target: 'es2022',
    sourcemap: false,
    chunkSizeWarningLimit: 600,
    modulePreload: {
      resolveDependencies(_filename, deps) {
        return deps.filter(
          (dep) =>
            !dep.includes('docs-dossier') &&
            !dep.includes('ProjectDocsDrawer') &&
            !dep.includes('workbench-deep') &&
            !dep.includes('three-postfx') &&
            !dep.includes('postprocessing'),
        );
      },
    },
    rollupOptions: {
      output: {
        manualChunks(id) {
          const norm = id.replace(/\\/g, '/');
          if (norm.includes('vite/preload-helper')) {
            return 'react-vendor';
          }
          if (
            norm.includes('node_modules/three/examples/jsm/postprocessing') ||
            norm.includes('node_modules/three/examples/jsm/shaders')
          ) {
            return 'three-postfx';
          }
          if (norm.includes('node_modules/three')) {
            return 'three-vendor';
          }
          if (norm.includes('node_modules/react') || norm.includes('node_modules/react-dom')) {
            return 'react-vendor';
          }
          if (
            norm.includes('/src/graphics/') ||
            norm.includes('/src/engine/fjordBridge3dEngine') ||
            norm.includes('/src/components/Bridge3DViewport')
          ) {
            return 'graphics-aaa';
          }
          if (
            norm.includes('/src/components/SolverDrawer') ||
            norm.includes('/src/components/StructuralElementTree') ||
            norm.includes('/src/components/TransientDock') ||
            norm.includes('/src/components/PrintableInspectionReport')
          ) {
            return 'workbench-deep';
          }
          if (
            norm.includes('/src/components/ProjectDocsDrawer') ||
            norm.includes('/docs/0')
          ) {
            return 'docs-dossier';
          }
          if (norm.includes('/src/engine/') || norm.includes('/src/engines/')) {
            return 'fea-engine';
          }
          if (norm.includes('/src/i18n/')) {
            return 'i18n-bundle';
          }
          return undefined;
        },
      },
    },
  },
});
