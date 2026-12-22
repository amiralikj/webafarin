import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// In production Express serves the built client (same origin).
// The proxy below is only used by `npm run dev` (Vite on :5173 -> API on :3000).
export default defineConfig({
  plugins: [react()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': 'http://localhost:3000',
    },
  },
});
