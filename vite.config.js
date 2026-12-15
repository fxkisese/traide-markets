import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  // API_URL lets a second copy of the app point at another API (for example one on a test database).
  server: { port: 5173, open: false, proxy: { '/api': process.env.API_URL || 'http://localhost:8787' } },
  build: { chunkSizeWarningLimit: 1600 },
});
