import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  server: { port: 5173, open: false, proxy: { '/api': 'http://localhost:8787' } },
  build: { chunkSizeWarningLimit: 1600 },
});
