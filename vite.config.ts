import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import electron from 'vite-plugin-electron/simple';
import { fileURLToPath } from 'node:url';
import { cpSync, existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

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
    {
      // The browser build reads the same JSON files the Electron main process reads from disk.
      name: 'hos-content',
      configureServer(server) {
        server.middlewares.use('/content', (req, res, next) => {
          const rel = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\.?\//, '');
          const file = path.join(process.cwd(), 'resources/content', rel);
          if (!file.startsWith(path.join(process.cwd(), 'resources/content')) || !existsSync(file)) return next();
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(readFileSync(file));
        });
      },
      closeBundle() {
        const from = path.join(process.cwd(), 'resources/content');
        const to = path.join(process.cwd(), 'dist/content');
        if (existsSync(from)) cpSync(from, to, { recursive: true });
      },
    },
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
