import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

const rawBase = process.env.VITE_BASE_PATH || '/';
const normalizedBase = rawBase.endsWith('/') ? rawBase : `${rawBase}/`;

export default defineConfig({
  base: normalizedBase,
  plugins: [react()],
  server: {
    port: 5173,
    host: true,
  },
});
