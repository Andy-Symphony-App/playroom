import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  plugins: [vue(), tailwindcss()],
  server: {
    host: '0.0.0.0',
    port: 5173,
    proxy: {
      '/api': 'http://127.0.0.1:7420',
      '/connect-test': 'http://127.0.0.1:7420',
      '/socket.io': {
        target: 'http://127.0.0.1:7420',
        ws: true,
      },
    },
  },
});
