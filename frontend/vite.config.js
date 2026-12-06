import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    fs: { allow: ['..'] }, // docs/PANDUAN.md berada di luar folder frontend
    // Halaman dan API satu origin (seperti rewrite di Vercel) agar cookie sesi SameSite=Strict terkirim.
    proxy: {
      '/api': {
        target: process.env.VITE_API_PROXY || 'http://localhost:4000',
        changeOrigin: false,
      },
    },
  },
  test: { environment: 'jsdom', globals: true },
});
