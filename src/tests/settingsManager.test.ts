import { describe, it, expect } from 'vitest';
import { SettingsManager, StorageAdapter } from '../core/settings/settingsManager';

class MockStorage implements StorageAdapter {
  private data = new Map<string, string>();
  getItem(key: string): string | null {
    return this.data.get(key) ?? null;
  }
  setItem(key: string, value: string): void {
    this.data.set(key, value);
  }
  removeItem(key: string): void {
    this.data.delete(key);
  }
}

describe('SettingsManager with injected StorageAdapter', () => {
  it('returns default settings when storage is empty', () => {
    const storage = new MockStorage();
    const manager = new SettingsManager(storage);
    const settings = manager.getSettings();

    expect(settings.version).toBe(1);
    expect(settings.baseFontSize).toBe(28);
    expect(settings.church.popename).toBe('تواضروس الثاني');
  });

  it('defaults old or invalid Chroma preferences to green and persists black', () => {
    const storage = new MockStorage();
    const manager = new SettingsManager(storage);
    storage.setItem('hos_erof_settings', JSON.stringify({ chromaBackground: '#123456' }));
    expect(manager.getSettings().chromaBackground).toBe('green');
    manager.saveSettings({ chromaBackground: 'black' });
    manager.saveSettings({ zoomScale: 1.2 });
    expect(new SettingsManager(storage).getSettings().chromaBackground).toBe('black');
  });

  it('persists and retrieves updated settings through the injected adapter', () => {
    const storage = new MockStorage();
    const manager = new SettingsManager(storage);

    manager.saveChurchSettings({ patron: 'مارمرقس الرسول' });
    const updated = manager.getSettings();

    expect(updated.church.patron).toBe('مارمرقس الرسول');
    expect(storage.getItem('hos_erof_settings')).toContain('مارمرقس الرسول');
  });
});
