/**
 * Browser global search.
 *
 * The desktop app searches the content files through IPC. A browser has no IPC, so the same
 * files are prebuilt at build time into one index file per category (`dist/content/search-index`)
 * with the exact shapes the desktop search receives. `ContentSearchService` then runs here
 * unchanged, so results, labels and their order match the desktop build.
 */
import {
    ContentSearchService,
    type SearchDataProvider,
    type SearchResultItem,
} from '@/core/search/ContentSearchService';

const BASE = import.meta.env.BASE_URL || '/';
const searchService = new ContentSearchService();

type SearchFile = { filename: string; content: unknown };

export type SearchProgress = { loaded: number; total: number };

const cache = new Map<string, Promise<SearchFile[]>>();

async function readJsonWithProgress(
    url: string,
    onBytes: (loaded: number, total: number) => void
): Promise<unknown> {
    const response = await fetch(url, { cache: 'force-cache' });
    if (!response.ok) throw new Error(`تعذّر تحميل فهرس البحث (${response.status})`);

    const total = Number(response.headers.get('content-length')) || 0;
    if (!response.body || typeof response.body.getReader !== 'function') {
        const text = await response.text();
        onBytes(text.length, text.length || total);
        return JSON.parse(text);
    }

    const reader = response.body.getReader();
    const chunks: Uint8Array[] = [];
    let loaded = 0;
    for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        if (value) {
            chunks.push(value);
            loaded += value.length;
            onBytes(loaded, total);
        }
    }

    const bytes = new Uint8Array(loaded);
    let offset = 0;
    for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.length;
    }
    return JSON.parse(new TextDecoder('utf-8').decode(bytes));
}

function loadCategory(
    category: string,
    onBytes: (loaded: number, total: number) => void
): Promise<SearchFile[]> {
    const cached = cache.get(category);
    if (cached) return cached;
    const request = (async () => {
        const data = await readJsonWithProgress(`${BASE}content/search-index/${category}.json`, onBytes);
        return Array.isArray(data) ? (data as SearchFile[]) : [];
    })();
    cache.set(category, request);
    request.catch(() => cache.delete(category));
    return request;
}

function categoriesFor(type: 'all' | 'liturgy' | 'lectionary' | 'synaxarium'): string[] {
    if (type === 'liturgy') return ['liturgy', 'psalmody'];
    if (type === 'lectionary') return ['lectionary'];
    if (type === 'synaxarium') return ['synaxarium'];
    return ['liturgy', 'psalmody', 'lectionary', 'synaxarium'];
}

/** True once a browser build is running (no Electron content bridge). */
export function usesWebSearch(): boolean {
    return typeof window === 'undefined' || !window.electronAPI?.content?.search;
}

/**
 * Same contract as `window.electronAPI.content.search`, with a progress callback while the
 * index files download the first time. Later searches reuse the in-memory index.
 */
export async function webSearch(
    query: string,
    type: 'all' | 'liturgy' | 'lectionary' | 'synaxarium' = 'all',
    limit = 60,
    onProgress?: (progress: SearchProgress) => void
): Promise<SearchResultItem[]> {
    if (!query || query.trim().length < 2) return [];

    const categories = categoriesFor(type);
    const totals = new Map<string, { loaded: number; total: number }>();
    const report = (category: string) => (loaded: number, total: number) => {
        totals.set(category, { loaded, total });
        if (!onProgress) return;
        let loadedSum = 0;
        let totalSum = 0;
        let known = true;
        for (const value of totals.values()) {
            loadedSum += value.loaded;
            totalSum += value.total;
            if (!value.total) known = false;
        }
        onProgress({ loaded: loadedSum, total: known ? totalSum : 0 });
    };

    const loaded = await Promise.all(categories.map(category => loadCategory(category, report(category))));
    const byCategory = new Map<string, SearchFile[]>();
    categories.forEach((category, index) => byCategory.set(category, loaded[index]));

    const provider: SearchDataProvider = {
        getLiturgyFiles: () => [...(byCategory.get('liturgy') ?? []), ...(byCategory.get('psalmody') ?? [])],
        getLectionaryFiles: () => byCategory.get('lectionary') ?? [],
        getSynaxariumFiles: () => byCategory.get('synaxarium') ?? [],
    };

    return searchService.search(query, type, provider, limit);
}

/** Drops the downloaded index (used by tests and by a hard reload of the content). */
export function clearWebSearchCache(): void {
    cache.clear();
}
