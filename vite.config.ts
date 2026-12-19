import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import electron from 'vite-plugin-electron/simple';
import { fileURLToPath } from 'node:url';

// https://vite.dev/config/
export default defineConfig({
  server: {
    watch: {
      // These files are loaded by Electron at runtime, never imported by Vite.
      // Watching them exhausts inotify limits with the extracted library and build output.
      ignored: [
        '**/content-staging/**',
        '**/resources/content/**',
        '**/release/**',
        '**/tools/extract/**',
      ],
    },
  },
  plugins: [
    react(),
    tailwindcss(),
    electron({
      main: {
        entry: 'electron/main.ts',
      },
      preload: {
        input: 'electron/preload.ts',
        vite: {
          build: {
            rolldownOptions: {
              output: {
                format: 'cjs',
                entryFileNames: '[name].cjs',
                chunkFileNames: '[name].cjs',
              },
            },
          },
        },
      },
      renderer: {},
    }),
  ],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  base: './',
});
