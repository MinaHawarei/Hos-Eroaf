import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { ContentSearchService, SearchDataProvider } from '../core/search/ContentSearchService';

describe('PresentationSearch', () => {
  const searchService = new ContentSearchService();
  const contentDir = path.join(process.cwd(), 'resources/content');

  const provider: SearchDataProvider = {
    getLiturgyFiles() {
      const dir = path.join(contentDir, 'liturgy');
      if (!fs.existsSync(dir)) return [];
      return fs.readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => ({
          filename: f,
          content: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8')),
        }));
    },
    getLectionaryFiles() {
      const dir = path.join(contentDir, 'lectionary');
      if (!fs.existsSync(dir)) return [];
      return fs.readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => ({
          filename: f,
          content: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8')),
        }));
    },
    getSynaxariumFiles() {
      const dir = path.join(contentDir, 'lectionary', 'synaxarium');
      if (!fs.existsSync(dir)) return [];
      return fs.readdirSync(dir)
        .filter((f) => f.endsWith('.json'))
        .map((f) => ({
          filename: f,
          content: JSON.parse(fs.readFileSync(path.join(dir, f), 'utf-8')),
        }));
    },
  };

  it('presentation search returns empty array for short query', () => {
    const results = searchService.search('a', 'all', provider);
    expect(results).toEqual([]);

    const emptyResults = searchService.search('', 'all', provider);
    expect(emptyResults).toEqual([]);
  });

  it('presentation search returns matches from lectionary json files for query "راعي"', () => {
    const results = searchService.search('راعي', 'all', provider, 20);
    expect(Array.isArray(results)).toBe(true);
    expect(results.length).toBeGreaterThan(0);

    const first = results[0];
    expect(first).toHaveProperty('source');
    expect(first).toHaveProperty('file');
    expect(first).toHaveProperty('label');
    expect(first).toHaveProperty('slide');
    expect(first.slide).toHaveProperty('lines');
  });

  it('searches liturgy lines only, matching the legacy service', () => {
    const syntheticProvider: SearchDataProvider = {
      getLiturgyFiles: () => [{
        filename: 'annual.json',
        content: {
          title: 'صلاة الشكر',
          code: 'annual',
          content: [{ text_ar: ['مبارك أنت يا رب'] }],
        },
      }],
      getLectionaryFiles: () => [],
      getSynaxariumFiles: () => [],
    };

    expect(searchService.search('الشكر', 'liturgy', syntheticProvider, 10)).toEqual([]);
    const results = searchService.search('مبارك', 'liturgy', syntheticProvider, 10);
    expect(results).toHaveLength(1);
    expect(results[0].source).toBe('liturgy');
  });
});
