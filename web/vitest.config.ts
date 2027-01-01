import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      allow: ['.', '../api/src'],
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
