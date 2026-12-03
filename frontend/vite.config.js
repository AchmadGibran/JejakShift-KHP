import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: { port: 5173, fs: { allow: ['..'] } }, // docs/PANDUAN.md berada di luar folder frontend
  test: { environment: 'jsdom', globals: true },
});
