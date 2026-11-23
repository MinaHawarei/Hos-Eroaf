import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
    return twMerge(clsx(inputs));
}

export function toUrl(href: string | { url?: string; pathname?: string } | undefined): string {
    if (!href) return '';
    if (typeof href === 'string') return href;
    return href.url || href.pathname || '';
}
