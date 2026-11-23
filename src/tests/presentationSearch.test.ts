import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { ContentManager } from '../../electron/contentManager';

describe('PresentationSearch', () => {
  const contentManager = new ContentManager(path.join(process.cwd(), 'resources/content'));

  it('presentation search returns empty array for short query', () => {
    const results = contentManager.search('a', 'all');
    expect(results).toEqual([]);

    const emptyResults = contentManager.search('', 'all');
    expect(emptyResults).toEqual([]);
  });

  it('presentation search returns matches from lectionary json files for query "راعي"', () => {
    const results = contentManager.search('راعي', 'all', 20);
    expect(Array.isArray(results)).toBe(true);
    expect(results.length).toBeGreaterThan(0);

    const first = results[0];
    expect(first).toHaveProperty('source');
    expect(first).toHaveProperty('file');
    expect(first).toHaveProperty('label');
    expect(first).toHaveProperty('slide');
    expect(first.slide).toHaveProperty('lines');
  });

  it('searches liturgy specifically with scope "liturgy"', () => {
    const results = contentManager.search('الشكر', 'liturgy', 10);
    expect(results.length).toBeGreaterThan(0);
    expect(results.every((r) => r.source === 'liturgy')).toBe(true);
  });
});
