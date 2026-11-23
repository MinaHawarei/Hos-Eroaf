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

export interface AppSettings {
  version: number;
  church: ChurchSettings;
  appearance: 'light' | 'dark' | 'system';
  baseFontSize: number;
  lastContentUpdate: string | null;
  readingsVersion: string | null;
}

const SETTINGS_KEY = 'hos_erof_settings';
const CURRENT_SETTINGS_VERSION = 1;

const DEFAULT_SETTINGS: AppSettings = {
  version: CURRENT_SETTINGS_VERSION,
  church: DEFAULT_CHURCH_SETTINGS,
  appearance: 'system',
  baseFontSize: 28,
  lastContentUpdate: null,
  readingsVersion: '1.0.0',
};

export class SettingsManager {
  public static getSettings(): AppSettings {
    try {
      const raw = localStorage.getItem(SETTINGS_KEY);
      if (!raw) {
        return DEFAULT_SETTINGS;
      }
      const parsed = JSON.parse(raw) as Partial<AppSettings>;
      return {
        ...DEFAULT_SETTINGS,
        ...parsed,
        church: {
          ...DEFAULT_SETTINGS.church,
          ...(parsed.church || {}),
        },
      };
    } catch {
      return DEFAULT_SETTINGS;
    }
  }

  public static saveSettings(settings: Partial<AppSettings>): AppSettings {
    const current = this.getSettings();
    const updated: AppSettings = {
      ...current,
      ...settings,
      church: {
        ...current.church,
        ...(settings.church || {}),
      },
      version: CURRENT_SETTINGS_VERSION,
    };
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to save settings to localStorage', err);
    }
    return updated;
  }

  public static getChurchSettings(): ChurchSettings {
    return this.getSettings().church;
  }

  public static saveChurchSettings(church: ChurchSettings): void {
    this.saveSettings({ church });
  }

  public static getAppearance(): 'light' | 'dark' | 'system' {
    return this.getSettings().appearance;
  }

  public static saveAppearance(appearance: 'light' | 'dark' | 'system'): void {
    this.saveSettings({ appearance });
  }
}
