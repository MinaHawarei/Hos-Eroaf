import { app, BrowserWindow, ipcMain, screen } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ContentManager, LiturgyRequestData } from './contentManager';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

process.env.APP_ROOT = path.join(__dirname, '..');

export const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL'];
export const MAIN_DIST = path.join(process.env.APP_ROOT, 'dist-electron');
export const RENDERER_DIST = path.join(process.env.APP_ROOT, 'dist');

process.env.VITE_PUBLIC = VITE_DEV_SERVER_URL
  ? path.join(process.env.APP_ROOT, 'public')
  : RENDERER_DIST;

let mainWindow: BrowserWindow | null = null;
let mirrorWindow: BrowserWindow | null = null;
let chromaWindow: BrowserWindow | null = null;

const contentManager = new ContentManager();

function createMainWindow() {
  mainWindow = new BrowserWindow({
    width: 1280,
    height: 800,
    minWidth: 960,
    minHeight: 600,
    title: 'هوس إيروف',
    icon: path.join(process.env.VITE_PUBLIC || path.join(__dirname, '../public'), 'icon.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: false,
    },
  });

  mainWindow.webContents.setWindowOpenHandler(() => {
    return { action: 'deny' };
  });
  mainWindow.webContents.on('preload-error', (_event, preloadPath, error) => {
    console.error(`Preload failed (${preloadPath})`, error);
  });

  if (VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(RENDERER_DIST, 'index.html'));
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
    if (mirrorWindow) {
      mirrorWindow.close();
      mirrorWindow = null;
    }
    if (chromaWindow) {
      chromaWindow.close();
      chromaWindow = null;
    }
  });
}

function openSecondaryWindow(route: string, isChroma = false): BrowserWindow {
  const displays = screen.getAllDisplays();
  const externalDisplay = displays.find((d) => d.bounds.x !== 0 || d.bounds.y !== 0);

  const targetBounds = externalDisplay ? externalDisplay.bounds : { x: 100, y: 100, width: 1024, height: 768 };

  const win = new BrowserWindow({
    x: targetBounds.x,
    y: targetBounds.y,
    width: targetBounds.width,
    height: targetBounds.height,
    fullscreen: !!externalDisplay,
    frame: !externalDisplay,
    title: isChroma ? 'Chroma Display — Hos Erof' : 'Mirror Display — Hos Erof',
    backgroundColor: isChroma ? '#00b140' : '#F5E6C8',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
    },
  });

  win.webContents.setWindowOpenHandler(() => {
    return { action: 'deny' };
  });
  win.webContents.on('preload-error', (_event, preloadPath, error) => {
    console.error(`Preload failed (${preloadPath})`, error);
  });

  if (VITE_DEV_SERVER_URL) {
    win.loadURL(`${VITE_DEV_SERVER_URL}#${route}`);
  } else {
    win.loadFile(path.join(RENDERER_DIST, 'index.html'), { hash: route });
  }

  return win;
}

app.whenReady().then(async () => {
  contentManager.ensureContentSeeded();

  // IPC Handlers
  ipcMain.handle('content:listFiles', () => {
    return contentManager.listFiles();
  });

  ipcMain.handle('content:readFile', (_event, category: string, filename: string) => {
    return contentManager.readFile(category, filename);
  });

  ipcMain.handle('content:createFile', (_event, category: string, filename: string, content: unknown) => {
    return contentManager.createFile(category, filename, content);
  });

  ipcMain.handle('content:saveFile', (_event, category: string, filename: string, content: unknown) => {
    return contentManager.saveFile(category, filename, content);
  });

  ipcMain.handle('content:deleteFile', (_event, category: string, filename: string) => {
    return contentManager.deleteFile(category, filename);
  });

  ipcMain.handle('content:restoreDefault', (_event, category: string, filename: string) => {
    return contentManager.restoreDefault(category, filename);
  });

  ipcMain.handle('content:getLectionary', (_event, dayKey: string | number, season?: string) => {
    return contentManager.getLectionary(dayKey, season);
  });

  ipcMain.handle('content:getLiturgy', (_event, data: LiturgyRequestData) => {
    return contentManager.getLiturgy(data);
  });

  ipcMain.handle('content:search', (_event, query: string, type?: 'all' | 'liturgy' | 'lectionary' | 'synaxarium') => {
    return contentManager.search(query, type);
  });

  ipcMain.handle('content:getNavigationIndex', () => {
    const index = contentManager.getNavigationIndex();
    if (process.env.HOS_CONTENT_DIAGNOSTICS === '1') console.info('[content] navigation index', index ? 'loaded' : 'missing');
    return index;
  });

  ipcMain.handle('content:getUnitById', (_event, unitId: string) => {
    const unit = contentManager.getUnitById(unitId);
    if (process.env.HOS_CONTENT_DIAGNOSTICS === '1') console.info('[content] unit', unitId, unit ? 'loaded' : 'missing');
    return unit;
  });

  ipcMain.handle('content:getSequence', (_event, sequenceId: string) => {
    const sequence = contentManager.getSequence(sequenceId);
    if (process.env.HOS_CONTENT_DIAGNOSTICS === '1') console.info('[content] sequence', sequenceId, sequence ? 'loaded' : 'missing');
    return sequence;
  });

  ipcMain.handle('content:diagnostic', (_event, message: string, details?: unknown) => {
    if (process.env.HOS_CONTENT_DIAGNOSTICS !== '1') return;
    const record = JSON.stringify({ at: new Date().toISOString(), layer: 'renderer', message: String(message).slice(0, 1000), details });
    const logPath = path.join(app.getPath('userData'), 'content-diagnostics.log');
    fs.appendFileSync(logPath, `${record}\n`, 'utf-8');
  });

  ipcMain.handle('content:listSequences', () => {
    return contentManager.listSequences();
  });

  ipcMain.handle('content:getPlaceholdersReport', () => {
    return contentManager.getPlaceholdersReport();
  });

  ipcMain.handle('window:openMirror', () => {
    if (mirrorWindow && !mirrorWindow.isDestroyed()) {
      mirrorWindow.focus();
      return;
    }
    mirrorWindow = openSecondaryWindow('/presentation/mirror', false);
    mirrorWindow.on('closed', () => {
      mirrorWindow = null;
    });
  });

  ipcMain.handle('window:openChroma', () => {
    if (chromaWindow && !chromaWindow.isDestroyed()) {
      chromaWindow.focus();
      return;
    }
    chromaWindow = openSecondaryWindow('/presentation/croma', true);
    chromaWindow.on('closed', () => {
      chromaWindow = null;
    });
  });

  ipcMain.handle('window:setFullscreen', (_event, flag: boolean) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setFullScreen(flag);
    }
  });

  ipcMain.handle('app:getVersion', () => {
    try {
      const root = process.env.APP_ROOT || process.cwd();
      const vPath = path.join(root, 'version.json');
      if (fs.existsSync(vPath)) {
        const data = JSON.parse(fs.readFileSync(vPath, 'utf-8'));
        return data.version || app.getVersion();
      }
    } catch {}
    return app.getVersion();
  });

  ipcMain.handle('app:getPath', (_event, name: string) => {
    return app.getPath(name as Parameters<typeof app.getPath>[0]);
  });

  // State synchronization relay across windows
  ipcMain.on('sync:broadcast', (_event, data) => {
    if (mirrorWindow && !mirrorWindow.isDestroyed()) {
      mirrorWindow.webContents.send('sync:state-update', data);
    }
    if (chromaWindow && !chromaWindow.isDestroyed()) {
      chromaWindow.webContents.send('sync:state-update', data);
    }
  });

  if (process.env.HOS_STARTUP_SMOKE === '1') {
    try {
      const preloadPath = path.join(__dirname, 'preload.cjs');
      if (!fs.existsSync(preloadPath)) throw new Error(`Preload bundle missing: ${preloadPath}`);
      if (!VITE_DEV_SERVER_URL) throw new Error('VITE_DEV_SERVER_URL was not injected by Vite');
      const response = await fetch(VITE_DEV_SERVER_URL);
      if (!response.ok) throw new Error(`Vite server returned HTTP ${response.status} at ${VITE_DEV_SERVER_URL}`);
      const index = contentManager.getNavigationIndex();
      if (!index || !index.families) throw new Error('Navigation index missing after content seeding');
      const sequence = contentManager.getSequence('liturgy_st_basil') as { entries?: Array<{ unit_id?: string | null }> } | null;
      const firstUnitId = sequence?.entries?.find((entry) => entry.unit_id)?.unit_id;
      if (!firstUnitId || !contentManager.getUnitById(firstUnitId)) throw new Error('Bundled liturgy sequence unit could not be read');
      let preloadApi = false;
      if (process.env.DISPLAY || process.env.WAYLAND_DISPLAY) {
        const smokeWindow = new BrowserWindow({
          show: false,
          webPreferences: { preload: preloadPath, contextIsolation: true, nodeIntegration: false, sandbox: false },
        });
        smokeWindow.webContents.on('preload-error', (_event, failedPath, error) => {
          console.error(`Preload failed (${failedPath})`, error);
        });
        await smokeWindow.loadURL(VITE_DEV_SERVER_URL);
        const rendererResult = await smokeWindow.webContents.executeJavaScript(`(async () => {
          if (!window.electronAPI?.content) throw new Error('preload did not expose electronAPI.content');
          const navigation = await window.electronAPI.content.getNavigationIndex();
          const loadedSequence = await window.electronAPI.content.getSequence('liturgy_st_basil');
          return { families: Object.keys(navigation?.families || {}).length, sequence: loadedSequence?.id };
        })()`);
        smokeWindow.destroy();
        if (rendererResult.families === 0 || rendererResult.sequence !== 'liturgy_st_basil') {
          throw new Error(`Preload/IPC smoke returned invalid data: ${JSON.stringify(rendererResult)}`);
        }
        preloadApi = true;
      }
      console.info(`STARTUP_SMOKE_OK ${JSON.stringify({ devServer: VITE_DEV_SERVER_URL, preloadPath, families: Object.keys(index.families).length, sequence: 'liturgy_st_basil', preloadApi })}`);
      app.quit();
      return;
    } catch (error) {
      console.error('STARTUP_SMOKE_FAILED', error);
      app.exit(1);
      return;
    }
  }

  createMainWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createMainWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
