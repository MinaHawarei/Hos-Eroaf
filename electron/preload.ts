import { contextBridge, ipcRenderer } from 'electron';

export interface ElectronAPI {
  content: {
    diagnostic: (message: string, details?: unknown) => Promise<void>;
    listFiles: () => Promise<Record<string, Array<{ name: string; userModified: boolean }>>>;
    readFile: (category: string, filename: string) => Promise<unknown>;
    createFile: (category: string, filename: string, content: unknown) => Promise<boolean>;
    saveFile: (category: string, filename: string, content: unknown) => Promise<boolean>;
    deleteFile: (category: string, filename: string) => Promise<boolean>;
    restoreDefault: (category: string, filename: string) => Promise<boolean>;
    getLectionary: (dayKey: string | number, season?: string) => Promise<Record<string, unknown> | null>;
    getLiturgy: (data: Record<string, unknown>) => Promise<Record<string, unknown> | null>;
    getNavigationIndex: () => Promise<Record<string, unknown> | null>;
    getUnitById: (unitId: string) => Promise<Record<string, unknown> | null>;
    getSequence: (sequenceId: string) => Promise<Record<string, unknown> | null>;
    listSequences: () => Promise<string[]>;
    getPlaceholdersReport: () => Promise<Record<string, unknown> | null>;
    search: (query: string, type?: 'all' | 'liturgy' | 'lectionary' | 'synaxarium') => Promise<unknown[]>;
  };
  window: {
    openMirror: () => Promise<void>;
    openChroma: () => Promise<void>;
    setFullscreen: (flag: boolean) => Promise<void>;
  };
  app: {
    getVersion: () => Promise<string>;
    getPath: (name: string) => Promise<string>;
  };
  sync: {
    broadcast: (data: unknown) => void;
    onUpdate: (callback: (data: any) => void) => () => void;
  };
}

const api: ElectronAPI = {
  content: {
    diagnostic: (message, details) => ipcRenderer.invoke('content:diagnostic', message, details),
    listFiles: () => ipcRenderer.invoke('content:listFiles'),
    readFile: (category, filename) => ipcRenderer.invoke('content:readFile', category, filename),
    createFile: (category, filename, content) => ipcRenderer.invoke('content:createFile', category, filename, content),
    saveFile: (category, filename, content) => ipcRenderer.invoke('content:saveFile', category, filename, content),
    deleteFile: (category, filename) => ipcRenderer.invoke('content:deleteFile', category, filename),
    restoreDefault: (category, filename) => ipcRenderer.invoke('content:restoreDefault', category, filename),
    getLectionary: (dayKey, season) => ipcRenderer.invoke('content:getLectionary', dayKey, season),
    getLiturgy: (data) => ipcRenderer.invoke('content:getLiturgy', data),
    getNavigationIndex: () => ipcRenderer.invoke('content:getNavigationIndex'),
    getUnitById: (unitId) => ipcRenderer.invoke('content:getUnitById', unitId),
    getSequence: (sequenceId) => ipcRenderer.invoke('content:getSequence', sequenceId),
    listSequences: () => ipcRenderer.invoke('content:listSequences'),
    getPlaceholdersReport: () => ipcRenderer.invoke('content:getPlaceholdersReport'),
    search: (query, type) => ipcRenderer.invoke('content:search', query, type),
  },
  window: {
    openMirror: () => ipcRenderer.invoke('window:openMirror'),
    openChroma: () => ipcRenderer.invoke('window:openChroma'),
    setFullscreen: (flag) => ipcRenderer.invoke('window:setFullscreen', flag),
  },
  app: {
    getVersion: () => ipcRenderer.invoke('app:getVersion'),
    getPath: (name) => ipcRenderer.invoke('app:getPath', name),
  },
  sync: {
    broadcast: (data: unknown) => ipcRenderer.send('sync:broadcast', data),
    onUpdate: (callback: (data: any) => void) => {
      const listener = (_e: Electron.IpcRendererEvent, data: any) => callback(data);
      ipcRenderer.on('sync:state-update', listener);
      return () => {
        ipcRenderer.removeListener('sync:state-update', listener);
      };
    },
  },
};

contextBridge.exposeInMainWorld('electronAPI', api);
