import { normalizeChromaBackground, type ChromaBackground } from '../presentation/chromaBackground';
import { DEFAULT_CHURCH_SETTINGS } from './defaultChurchConfig';

export interface Bishop {
  name: string;
  role: string;
  coRole: string;
  DefNoun: string;
}

export interface ChurchSettings {
  patron: string;
  popename: string;
  diocesan_bishop: Bishop | null;
  visiting_bishops: Bishop[];
}

/** Which language columns the reader may show: Arabic and Coptic-in-Arabic only, or those plus native Coptic. */
export type LanguageColumns = 'ar_arco' | 'all';

/** The app's interface language. Arabic is the default; it also decides the swipe direction in the presentation. */
export type AppLanguage = 'ar' | 'en';

export interface AppSettings {
  version: number;
  church: ChurchSettings;
  appearance: 'light' | 'dark' | 'system';
  language: AppLanguage;
  baseFontSize: number;
  zoomScale: number;
  chromaBackground: ChromaBackground;
  languageColumns: LanguageColumns;
  lastContentUpdate: string | null;
  readingsVersion: string | null;
}

export interface StorageAdapter {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

const SETTINGS_KEY = 'hos_erof_settings';
const CURRENT_SETTINGS_VERSION = 1;

export const DEFAULT_SETTINGS: AppSettings = {
  version: CURRENT_SETTINGS_VERSION,
  church: DEFAULT_CHURCH_SETTINGS,
  appearance: 'system',
  language: 'ar',
  baseFontSize: 28,
  zoomScale: 1.0,
  chromaBackground: 'green',
  languageColumns: 'all',
  lastContentUpdate: null,
  readingsVersion: '1.0.0',
};

export class SettingsManager {
  private storage: StorageAdapter;

  constructor(storage: StorageAdapter) {
    this.storage = storage;
  }

  public getSettings(): AppSettings {
    try {
      const raw = this.storage.getItem(SETTINGS_KEY);
      if (!raw) {
        return DEFAULT_SETTINGS;
      }
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        chromaBackground: normalizeChromaBackground(parsed.chromaBackground),
        language: parsed.language === 'en' ? 'en' : 'ar',
        languageColumns: parsed.languageColumns === 'ar_arco' ? 'ar_arco' : 'all',
        church: {
          ...DEFAULT_SETTINGS.church,
          ...(parsed.church || {}),
        },
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  public saveSettings(settings: Partial<AppSettings>): AppSettings {
    const current = this.getSettings();
    const updated: AppSettings = {
      ...current,
      ...settings,
      chromaBackground: normalizeChromaBackground(settings.chromaBackground ?? current.chromaBackground),
      church: {
        ...current.church,
        ...(settings.church || {}),
      },
      version: CURRENT_SETTINGS_VERSION,
    };
    try {
      this.storage.setItem(SETTINGS_KEY, JSON.stringify(updated));
    } catch {
      // In-memory or storage failure handled gracefully
    }
    return updated;
  }

  public getChurchSettings(): ChurchSettings {
    return this.getSettings().church;
  }

  public saveChurchSettings(church: Partial<ChurchSettings>): AppSettings {
    return this.saveSettings({ church: { ...this.getChurchSettings(), ...church } });
  }
}
