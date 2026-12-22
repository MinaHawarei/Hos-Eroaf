import { app, BrowserWindow, ipcMain, screen } from 'electron';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { ContentManager, LiturgyRequestData } from './contentManager';
import { chromaColors, normalizeChromaBackground, type ChromaBackground } from '../src/core/presentation/chromaBackground';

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
    // A narrow window is the phone layout; keep it usable down to a small phone viewport.
    minWidth: 360,
    minHeight: 480,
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

function notifyDisplayClosed(windowId: number) {
  if (mainWindow && !mainWindow.isDestroyed()) {
    mainWindow.webContents.send('sync:state-update', { type: 'MIRROR_CLOSED', windowId: String(windowId) });
  }
}

function openSecondaryWindow(route: string, isChroma = false, background: ChromaBackground = 'green'): BrowserWindow {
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
    backgroundColor: isChroma ? chromaColors[background] : '#F5E6C8',
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      // A projector or OBS capture can still be live when its window is not focused.
      backgroundThrottling: false,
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
  // The content studio: the pool tree, one piece, and the mass order.
  ipcMain.handle('studio:tree', () => contentManager.pieceTree());
  ipcMain.handle('studio:pieces', (_e, folder: string) => contentManager.piecesInFolder(folder));
  ipcMain.handle('studio:readPiece', (_e, relPath: string) => contentManager.readPieceFile(relPath));
  ipcMain.handle('studio:savePiece', (_e, relPath: string, content: unknown) => contentManager.savePieceFile(relPath, content));
  ipcMain.handle('studio:createPiece', (_e, relPath: string, content: unknown, code: string) => contentManager.createPieceFile(relPath, content, code));
  ipcMain.handle('studio:renamePiece', (_e, fromRel: string, toRel: string) => contentManager.renamePieceFile(fromRel, toRel));
  ipcMain.handle('studio:renameKey', (_e, relPath: string, oldKey: string, newKey: string) => contentManager.renamePieceKey(relPath, oldKey, newKey));
  ipcMain.handle('studio:pieceKeys', (_e, relPath: string) => contentManager.pieceKeys(relPath));
  ipcMain.handle('studio:deletePiece', (_e, relPath: string, force?: boolean) => contentManager.deletePieceFile(relPath, force));
  ipcMain.handle('studio:readOrder', () => contentManager.readOrder());
  ipcMain.handle('studio:saveOrder', (_e, order: unknown) => contentManager.saveOrder(order));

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

  ipcMain.handle('content:getPsalmodyIndex', () => {
    return contentManager.getPsalmodyIndex();
  });

  ipcMain.handle('content:getPsalmody', (_event, selection: Record<string, unknown>) => {
    return contentManager.getPsalmody(selection as unknown as Parameters<typeof contentManager.getPsalmody>[0]);
  });

  ipcMain.handle('content:getAgpeyaIndex', () => {
    return contentManager.getAgpeyaIndex();
  });

  ipcMain.handle('content:getAgpeya', (_event, hourId: string) => {
    return contentManager.getAgpeya(hourId);
  });

  ipcMain.handle('content:getIncenseIndex', () => {
    return contentManager.getIncenseIndex();
  });

  ipcMain.handle('content:getIncense', (_event, serviceId: string, dateISO: string) => {
    return contentManager.getIncense(serviceId, dateISO);
  });

  ipcMain.handle('content:search', (_event, query: string, type?: 'all' | 'liturgy' | 'lectionary' | 'synaxarium') => {
    return contentManager.search(query, type);
  });

  ipcMain.handle('content:diagnostic', (_event, message: string, details?: unknown) => {
    if (process.env.HOS_CONTENT_DIAGNOSTICS !== '1') return;
    const record = JSON.stringify({ at: new Date().toISOString(), layer: 'renderer', message: String(message).slice(0, 1000), details });
    const logPath = path.join(app.getPath('userData'), 'content-diagnostics.log');
    fs.appendFileSync(logPath, `${record}\n`, 'utf-8');
  });

  ipcMain.handle('window:openMirror', () => {
    if (mirrorWindow && !mirrorWindow.isDestroyed()) {
      mirrorWindow.focus();
      return;
    }
    const win = openSecondaryWindow('/presentation/mirror', false);
    mirrorWindow = win;
    const windowId = win.id;
    win.on('closed', () => {
      if (mirrorWindow === win) mirrorWindow = null;
      notifyDisplayClosed(windowId);
    });
  });

  ipcMain.handle('window:openChroma', (event, value: unknown) => {
    if (event.sender !== mainWindow?.webContents) return;
    const background = normalizeChromaBackground(value);
    if (chromaWindow && !chromaWindow.isDestroyed()) {
      chromaWindow.setBackgroundColor(chromaColors[background]);
      chromaWindow.focus();
      return;
    }
    const win = openSecondaryWindow('/presentation/croma', true, background);
    chromaWindow = win;
    const windowId = win.id;
    win.on('closed', () => {
      if (chromaWindow === win) chromaWindow = null;
      notifyDisplayClosed(windowId);
    });
  });

  ipcMain.handle('window:setChromaBackground', (event, value: unknown) => {
    if (event.sender !== mainWindow?.webContents || !chromaWindow || chromaWindow.isDestroyed()) return;
    chromaWindow.setBackgroundColor(chromaColors[normalizeChromaBackground(value)]);
  });

  ipcMain.handle('window:setFullscreen', (_event, flag: boolean) => {
    if (mainWindow && !mainWindow.isDestroyed()) {
      mainWindow.setFullScreen(flag);
    }
  });

  ipcMain.handle('app:getVersion', () => app.getVersion());

  ipcMain.handle('app:getPath', (_event, name: string) => {
    return app.getPath(name as Parameters<typeof app.getPath>[0]);
  });

  // The controller sends slides and close commands. Only presentation windows can signal readiness.
  ipcMain.on('sync:broadcast', (event, data: unknown) => {
    if (!mainWindow || mainWindow.isDestroyed() || !data || typeof data !== 'object' || !('type' in data)) return;
    const displays = [mirrorWindow, chromaWindow].filter(
      (win): win is BrowserWindow => win !== null && !win.isDestroyed(),
    );

    if (event.sender === mainWindow.webContents) {
      if (data.type === 'SYNC_STATE' || data.type === 'SOURCE_HELLO' || data.type === 'SOURCE_STATUS' || data.type === 'CLOSE_MIRRORS') {
        for (const display of displays) display.webContents.send('sync:state-update', data);
      }
    } else if (data.type === 'MIRROR_READY' || data.type === 'DISPLAY_STAGE') {
      const display = displays.find((win) => win.webContents === event.sender);
      if (display) {
        const id = String(display.id);
        if (data.type === 'MIRROR_READY') {
          mainWindow.webContents.send('sync:state-update', { type: 'MIRROR_READY', windowId: id });
        } else if ('stage' in data && data.stage && typeof data.stage === 'object' && 'width' in data.stage && 'height' in data.stage) {
          const { width, height } = data.stage;
          if (typeof width !== 'number' || typeof height !== 'number' || !Number.isInteger(width) || !Number.isInteger(height) || width < 1 || height < 1 || width > 16000 || height > 16000) return;
          mainWindow.webContents.send('sync:state-update', {
            type: 'DISPLAY_STAGE', windowId: id, stage: { kind: display === chromaWindow ? 'chroma' : 'mirror', width, height },
          });
        }
      }
    }
  });

  if (process.env.HOS_STARTUP_SMOKE === '1') {
    try {
      const preloadPath = path.join(__dirname, 'preload.cjs');
      if (!fs.existsSync(preloadPath)) throw new Error(`Preload bundle missing: ${preloadPath}`);
      if (!VITE_DEV_SERVER_URL) throw new Error('VITE_DEV_SERVER_URL was not injected by Vite');
      const response = await fetch(VITE_DEV_SERVER_URL);
      if (!response.ok) throw new Error(`Vite server returned HTTP ${response.status} at ${VITE_DEV_SERVER_URL}`);
      let preloadApi = false;
      if (process.env.DISPLAY || process.env.WAYLAND_DISPLAY) {
        const smokeWindow = new BrowserWindow({
          show: false,
          webPreferences: { preload: preloadPath, contextIsolation: true, nodeIntegration: false, sandbox: false },
        });
        await smokeWindow.loadURL(VITE_DEV_SERVER_URL);
        const exposed = await smokeWindow.webContents.executeJavaScript(
          'Boolean(window.electronAPI?.content?.listFiles && window.electronAPI?.content?.getLectionary)',
        );
        smokeWindow.destroy();
        if (!exposed) throw new Error('Preload did not expose the legacy content API');
        preloadApi = true;
      }
      console.info(`STARTUP_SMOKE_OK ${JSON.stringify({ devServer: VITE_DEV_SERVER_URL, preloadPath, preloadApi })}`);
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
