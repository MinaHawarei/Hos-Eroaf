import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import electron from 'vite-plugin-electron/simple';
import { fileURLToPath } from 'node:url';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';

type SearchFile = { filename: string; content: unknown };

/**
 * The browser has no IPC, so the files the desktop search reads from disk are prebuilt into one
 * index file per category. The shapes match `readCategoryFiles` in `electron/contentManager.ts`
 * exactly, so `ContentSearchService` returns the same results in both builds.
 */
function readCategoryFiles(contentDir: string, subDir: string): SearchFile[] {
  const baseDir = path.join(contentDir, subDir);
  if (!existsSync(baseDir)) return [];
  const list: SearchFile[] = [];
  const walk = (dir: string, relParts: string[]) => {
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (entry.name.startsWith('.')) continue;
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        walk(full, [...relParts, entry.name]);
      } else if (entry.name.endsWith('.json')) {
        try {
          let content: any = JSON.parse(readFileSync(full, 'utf-8'));
          if (!content) continue;
          // A liturgy unit names its text; the words live once in liturgy/texts.
          if (typeof content.text === 'string') {
            const pool = path.join(contentDir, 'liturgy', 'texts', `${content.text}.json`);
            if (existsSync(pool)) {
              const text = JSON.parse(readFileSync(pool, 'utf-8'));
              content = { ...content, content: text.content ?? [], speaker: text.speaker ?? null };
            }
          }
          if (content.parts && typeof content.parts === 'object') content = { ...content.parts };
          if (Array.isArray(content.entries)) {
            const joined = content.entries
              .map((e: any) => `${e?.title_ar ?? ''}\n${(e?.text_ar ?? []).join('\n')}`)
              .join('\n\n');
            // Keep the Coptic date so a search result can say which day the story belongs to.
            content = { content: joined, coptic_month: content.coptic_month, coptic_day: content.coptic_day };
          }
          list.push({ filename: [...relParts, entry.name.replace(/\.json$/, '')].join('-'), content });
        } catch {
          // A malformed file is skipped here and stays visible in the app's own diagnostics.
        }
      }
    }
  };
  walk(baseDir, []);
  return list;
}

function buildSearchIndexes(contentDir: string) {
  return {
    liturgy: readCategoryFiles(contentDir, 'liturgy'),
    psalmody: readCategoryFiles(contentDir, 'psalmody'),
    lectionary: readCategoryFiles(contentDir, 'lectionary'),
    synaxarium: readCategoryFiles(contentDir, 'lectionary/synaxarium'),
  };
}

function writeSearchIndexes(contentDir: string, outDir: string) {
  const indexes = buildSearchIndexes(contentDir);
  mkdirSync(outDir, { recursive: true });
  for (const [category, files] of Object.entries(indexes)) {
    writeFileSync(path.join(outDir, `${category}.json`), JSON.stringify(files));
  }
  writeFileSync(
    path.join(outDir, 'manifest.json'),
    JSON.stringify({
      version: 1,
      generatedAt: new Date().toISOString(),
      counts: Object.fromEntries(Object.entries(indexes).map(([k, v]) => [k, v.length])),
    })
  );
}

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
        let devIndex: Record<string, SearchFile[]> | null = null;
        server.middlewares.use('/content', (req, res, next) => {
          const rel = decodeURIComponent((req.url || '').split('?')[0]).replace(/^\.?\//, '');
          if (rel.startsWith('search-index/')) {
            const category = rel.slice('search-index/'.length).replace(/\.json$/, '');
            if (!devIndex) devIndex = buildSearchIndexes(path.join(process.cwd(), 'resources/content'));
            if (category === 'manifest') {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
              res.end(JSON.stringify({ version: 1, counts: Object.fromEntries(Object.entries(devIndex).map(([k, v]) => [k, v.length])) }));
              return;
            }
            const files = devIndex[category];
            if (!files) return next();
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify(files));
            return;
          }
          const file = path.join(process.cwd(), 'resources/content', rel);
          if (!file.startsWith(path.join(process.cwd(), 'resources/content')) || !existsSync(file)) return next();
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(readFileSync(file));
        });
      },
      closeBundle() {
        const from = path.join(process.cwd(), 'resources/content');
        const to = path.join(process.cwd(), 'dist/content');
        if (!existsSync(from)) return;
        cpSync(from, to, { recursive: true });
        writeSearchIndexes(from, path.join(to, 'search-index'));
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
