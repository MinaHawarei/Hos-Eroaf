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

/**
 * The languages a slide can carry. Each one is a column in the presentation, and
 * the reader ticks the ones it should show.
 */
export const LANGUAGE_COLUMNS = ['ar', 'ar_co', 'co'] as const;
export type LanguageColumn = (typeof LANGUAGE_COLUMNS)[number];

/** Arabic labels for the three columns, in the order they appear in a slide. */
export const LANGUAGE_LABELS: Record<LanguageColumn, string> = {
  ar: 'عربي',
  ar_co: 'قبطي معرّب',
  co: 'قبطي',
};

/**
 * How many languages may be ticked at once. Three fit across a phone; a desktop
 * screen has room for one more, which is where the next languages land.
 */
export function languageLimit(isMobile: boolean): number {
  return isMobile ? 3 : 4;
}

/** The legacy single-choice setting, kept only so an old save still opens correctly. */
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
  /** The ticked language columns, in slide order. */
  languages: LanguageColumn[];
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
  languages: [...LANGUAGE_COLUMNS],
  lastContentUpdate: null,
  readingsVersion: '1.0.0',
};

/** Keeps a saved selection to the columns that exist, in slide order, without duplicates. */
export function normalizeLanguages(value: unknown): LanguageColumn[] {
  if (!Array.isArray(value)) return [];
  const picked = new Set(value.filter((item): item is LanguageColumn =>
    typeof item === 'string' && (LANGUAGE_COLUMNS as readonly string[]).includes(item)));
  return LANGUAGE_COLUMNS.filter((column) => picked.has(column));
}

function readLanguages(parsed: Partial<AppSettings> & { languageColumns?: LanguageColumns }): LanguageColumn[] {
  const stored = normalizeLanguages((parsed as { languages?: unknown }).languages);
  if (stored.length > 0) return stored;
  // A save from before the checkboxes: 'ar_arco' hid native Coptic, 'all' showed it.
  if (parsed.languageColumns === 'ar_arco') return ['ar', 'ar_co'];
  return [...LANGUAGE_COLUMNS];
}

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
        languages: readLanguages(parsed),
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
