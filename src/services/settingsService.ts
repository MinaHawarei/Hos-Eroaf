import { SettingsManager, StorageAdapter } from '@/core/settings/settingsManager';

const memoryStore = new Map<string, string>();

export const browserStorageAdapter: StorageAdapter = {
  getItem: (key: string): string | null => {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        return memoryStore.get(key) ?? null;
      }
    }
    return memoryStore.get(key) ?? null;
  },
  setItem: (key: string, value: string): void => {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.setItem(key, value);
        return;
      } catch {}
    }
    memoryStore.set(key, value);
  },
  removeItem: (key: string): void => {
    if (typeof window !== 'undefined' && window.localStorage) {
      try {
        window.localStorage.removeItem(key);
        return;
      } catch {}
    }
    memoryStore.delete(key);
  },
};

export const settingsManager = new SettingsManager(browserStorageAdapter);

export function migrateLegacyCookies(manager: SettingsManager): void {
  if (typeof document === 'undefined') return;

  try {
    const rawCookies = document.cookie || '';
    if (!rawCookies) return;

    const cookieMap: Record<string, string> = {};
    rawCookies.split(';').forEach((pair) => {
      const idx = pair.indexOf('=');
      if (idx !== -1) {
        const k = pair.slice(0, idx).trim();
        const v = pair.slice(idx + 1).trim();
        if (k) {
          try {
            cookieMap[k] = decodeURIComponent(v);
          } catch {
            cookieMap[k] = v;
          }
        }
      }
    });

    const isFirstRun = !browserStorageAdapter.getItem('hos_erof_settings');

    let migrated = false;
    const updates: Record<string, unknown> = {};

    if (isFirstRun) {
      if (cookieMap.baseFontSize) {
        const size = Number(cookieMap.baseFontSize);
        if (Number.isFinite(size) && size > 0) {
          updates.baseFontSize = size;
          migrated = true;
        }
      }

      if (cookieMap.church_settings) {
        try {
          const church = JSON.parse(cookieMap.church_settings);
          updates.church = church;
          migrated = true;
        } catch {}
      }

      if (cookieMap.appearance && ['light', 'dark', 'system'].includes(cookieMap.appearance)) {
        updates.appearance = cookieMap.appearance;
        migrated = true;
      }

      if (cookieMap.pres_zoom_scale) {
        const zoom = Number(cookieMap.pres_zoom_scale);
        if (Number.isFinite(zoom) && zoom > 0) {
          updates.zoomScale = zoom;
          migrated = true;
        }
      }

      if (migrated) {
        manager.saveSettings(updates);
      }
    }
  } catch (err) {
    console.warn('Legacy cookie migration skipped:', err);
  }
}

migrateLegacyCookies(settingsManager);
