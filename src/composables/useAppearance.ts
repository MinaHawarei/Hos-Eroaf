import { useState } from 'react';
import { settingsManager } from '@/services/settingsService';

export type Appearance = 'light' | 'dark' | 'system';
export type ResolvedAppearance = 'light' | 'dark';

/**
 * Updates the document root class to reflect the chosen theme.
 * Handles system-preference media queries when in 'system' mode.
 */
export function updateTheme(value: Appearance): void {
    if (typeof window === 'undefined') return;

    if (value === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.classList.toggle('dark', prefersDark);
    } else {
        document.documentElement.classList.toggle('dark', value === 'dark');
    }
}

/**
 * Bootstraps the theme on initial app load.
 * Sets the initial <html> class and listens for OS-level theme changes.
 */
export function initializeTheme(): void {
    if (typeof window === 'undefined') return;
    const savedAppearance = settingsManager.getSettings().appearance;
    updateTheme(savedAppearance || 'system');

    window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => {
        const current = settingsManager.getSettings().appearance;
        updateTheme(current || 'system');
    });
}

/**
 * useAppearance Hook
 * 
 * Manages the application's visual theme (Light, Dark, or System Sync).
 * Persists settings via the storage-agnostic SettingsManager.
 */
export function useAppearance() {
    const [appearance, setAppearance] = useState<Appearance>(() => {
        if (typeof window !== 'undefined') {
            return settingsManager.getSettings().appearance || 'system';
        }
        return 'system';
    });

    const updateAppearance = (value: Appearance) => {
        setAppearance(value);
        settingsManager.saveSettings({ appearance: value });
        updateTheme(value);
    };

    const resolvedAppearance: ResolvedAppearance =
        appearance === 'system'
            ? typeof window !== 'undefined' && window.matchMedia('(prefers-color-scheme: dark)').matches
                ? 'dark'
                : 'light'
            : (appearance as ResolvedAppearance);

    return { appearance, resolvedAppearance, updateAppearance };
}
