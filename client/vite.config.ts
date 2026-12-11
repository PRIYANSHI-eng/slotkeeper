import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    port: 5173,
    // In development the browser calls /api on this same address and Vite
    // forwards it to the Express server, so no CORS setup is needed.
    proxy: {
      '/api': 'http://127.0.0.1:4000',
    },
  },
  test: {
    // jsdom gives the tests a fake browser page to render components into.
    environment: 'jsdom',
    setupFiles: ['./src/test/setup.ts'],
    include: ['src/**/*.test.{ts,tsx}'],
  },
});
