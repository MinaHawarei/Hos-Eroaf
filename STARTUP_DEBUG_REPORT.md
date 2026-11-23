# Development Startup Debug Report

## Reproduction

The supplied prompt contained a placeholder instead of terminal output, so I reproduced the startup locally. Two failures appeared in sequence:

1. Vite reported `ENOSPC: System limit for number of file watchers reached` while watching generated JSON under `content-staging/`, `resources/content/`, and `release/`. This exhausted the watcher limit and destabilized dev/HMR.
2. After Vite started, Electron threw before IPC registration or window creation:

   ```text
   ReferenceError: __dirname is not defined in ES module scope
       at new ContentManager (.../dist-electron/main.js:941:14)
   ```

   `package.json` sets `"type": "module"`. `electron/contentManager.ts` referenced CommonJS `__dirname` while constructing its bundled-resource candidate list, even though `electron/main.ts` has its own ESM-safe local `__dirname`.
3. After fixing the main-process exception, a normal renderer launch showed `window.electronAPI` was undefined. The generated preload contained CommonJS `require("electron")` but had an `.mjs` extension. Electron treated it as ESM, so the preload failed before exposing the bridge.

Ports 5173 and 5174 were occupied by another development server; Vite selected an available port and the Electron plugin injected the active URL correctly. Port fallback was not itself a failure.

## Fixes

- `electron/contentManager.ts` derives its module directory using `fileURLToPath(import.meta.url)`, which works in the ESM Electron bundle.
- `vite.config.ts` excludes runtime-only content, staging data, packaged build output, and extraction artifacts from Vite's recursive watcher.
- The Electron preload now emits CommonJS as `preload.cjs`, matching its output format and working with the app's ESM package setting. Main and secondary windows point to the `.cjs` path; preload failures are logged.
- Added `HOS_STARTUP_SMOKE=1` main-process mode. After seeding and IPC registration, it validates the Vite-injected URL, generated preload, navigation index, sequence, and a real sequence unit. When a display is available it creates a hidden BrowserWindow and invokes navigation/sequence IPC through the actual preload, then exits.
- Added `npm run test:startup`, which starts the real Vite dev server and Electron main process, fails on watcher exhaustion/startup errors, and cleans up both processes.

## Verification

`npm run test:startup` passed with the full hidden-window/preload check:

```text
STARTUP_SMOKE_OK {"devServer":"http://localhost:34155/","preloadPath":".../dist-electron/preload.cjs","families":6,"sequence":"liturgy_st_basil","preloadApi":true}
```

A normal `npm run dev` also started Vite, built `preload.cjs` and the Electron main bundle, and remained running without watcher exhaustion or renderer/preload exceptions. This host has `DISPLAY=:0` but no `xvfb-run`/`Xvfb`; the smoke used a hidden window, not a virtual X server.
