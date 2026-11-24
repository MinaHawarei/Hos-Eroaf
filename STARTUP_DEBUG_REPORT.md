# Electron startup check

The Electron migration keeps the ESM-safe content module path, CommonJS `preload.cjs`, context isolation, disabled Node integration, denied window-open requests, and preload error logging.

`npm run test:startup` was run after restoring the migration baseline and removing sequence/index APIs. Vite started and built `dist-electron/main.js` and `dist-electron/preload.cjs`, but the smoke script timed out after 45 seconds without an Electron startup marker. No old PHP app or old-runtime output comparison was run. The smoke still needs diagnosis before it can serve as a verified startup gate.

The content seeder now refuses to migrate when the bundled content directory contains no JSON files. This protects userData from being treated as obsolete when a valid bundled library is absent from the current worktree.
