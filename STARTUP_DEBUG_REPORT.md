# Development Startup Debug Report

## Reproduction

`npm run dev` reproduced two independent startup problems:

1. Existing unrelated Vite servers occupied ports 5173–5175, so Vite correctly selected a fallback port. The Electron/Vite plugin injected the active server URL dynamically; port fallback alone was not the failure.
2. The project main process threw before IPC registration or window creation:

   ```text
   ReferenceError: __dirname is not defined in ES module scope
       at new ContentManager (.../dist-electron/main.js:941:14)
   ```

   `package.json` sets `"type": "module"`. `electron/contentManager.ts` referenced CommonJS `__dirname` while constructing its bundled-resource candidate list, even though `electron/main.ts` itself defines an ESM-safe local `__dirname`. That variable is module-local and was not available in `contentManager.ts`.

The first reproduction also produced repeated `ENOSPC: System limit for number of file watchers reached` errors as Vite watched generated JSON trees under `content-staging/`, `resources/content/`, `release/`, and extraction tools. This exhausted the watch limit and prevented reliable dev/HMR behavior.

## Fixes

- `electron/contentManager.ts` now derives its module directory using `fileURLToPath(import.meta.url)`, which works in the ESM Electron bundle.
- `vite.config.ts` excludes runtime-only content, staging data, packaged build output, and extraction artifacts from Vite's recursive watcher.
- Added `HOS_STARTUP_SMOKE=1` main-process mode. It runs after content seeding and IPC handler registration; checks the generated preload file, the Vite-injected URL with an HTTP request, the navigation index, sequence lookup, and a real sequence unit lookup; then exits without opening a window.
- Added `npm run test:startup`, which launches the real Vite dev server and Electron main process, fails on watcher exhaustion or startup failure, and cleans up both processes.

## Verification

`npm run test:startup` passed:

```text
STARTUP_SMOKE_OK {"devServer":"http://localhost:46495/","preloadPath":".../dist-electron/preload.mjs","families":6,"sequence":"liturgy_st_basil"}
```

The dynamic port confirms fallback port injection is functioning. The smoke test runs without opening a GUI window; no `xvfb-run`/`Xvfb` executable is installed here, so a visible-window smoke test could not be done.
