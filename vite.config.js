import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    host: true,
    allowedHosts: ['sb-52jzne1yg80u.vercel.run', '.vercel.run']
  },
  preview: {
    host: true,
    allowedHosts: ['sb-52jzne1yg80u.vercel.run', '.vercel.run']
  }
});
