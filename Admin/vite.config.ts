import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '.', 'VITE_');
  const rawBase = (env.VITE_BASE_PATH || '/').trim();
  const base = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

  return {
    base,
    plugins: [react()],
    server: {
      port: 5174,
      proxy: {
        '/api': 'http://127.0.0.1:8000',
      },
    },
    resolve: {
      alias: {
        '@': '/src',
      },
    },
    build: {
      chunkSizeWarningLimit: 900,
      rollupOptions: {
        output: {
          manualChunks: {
            mui: ['@mui/material', '@emotion/react', '@emotion/styled'],
            charts: ['apexcharts', 'react-apexcharts'],
            motion: ['framer-motion'],
            query: ['@tanstack/react-query', 'react-router-dom'],
          },
        },
      },
    },
  };
});
