import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { annualConfig } from '../core/liturgy/configs/annual';
import { pentecostConfig } from '../core/liturgy/configs/pentecost';

const contentDir = path.join(process.cwd(), 'resources', 'content');
const documentedMissingLiturgyFiles = new Set([
  'ابينشويس ايسوس', 'اخرسيتوس الصغيرة', 'اخرسيتوس الكبيرة', 'التراحيم', 'اونيم ناي',
  'بخريستوس افطونف', 'بخريستوس بينوتي', 'بشفاعات والدة الإله ', 'تين اناسطاسين',
  'شيري تيف انسطاسيس', 'طوليثوس', 'طون سينا', 'قسمة الخماسين', 'قسمة القيامة',
  'كاطاني خوروس', 'ليبون افكاف', 'مارo اتشاسف', 'مارين هوس', 'محير باتشويس',
  'مرد المزمور', 'مرد انجيل الخماسين', 'يا كل الصفوف',
]);

function configuredLiturgyFiles(): Set<string> {
  const files = new Set<string>();
  for (const config of [annualConfig, pentecostConfig]) {
    for (const entry of Object.values(config)) {
      if (typeof entry === 'string') files.add(entry);
      else if (Array.isArray(entry)) entry.forEach((alternative) => files.add(alternative.file));
    }
  }
  return files;
}

describe('legacy content references', () => {
  it('has every configured liturgy file or records the legacy missing-file skip', () => {
    const missing = [...configuredLiturgyFiles()].filter((name) =>
      !fs.existsSync(path.join(contentDir, 'liturgy', `${name}.json`))
    );
    expect(new Set(missing)).toEqual(documentedMissingLiturgyFiles);
  });

  it('has a Synaxarium fallback for every Coptic day index in the 1..366 range', () => {
    for (let dayKey = 1; dayKey <= 366; dayKey++) {
      const filename = `${String(dayKey).padStart(3, '0')}.json`;
      expect(fs.existsSync(path.join(contentDir, 'lectionary', 'synaxarium', filename))).toBe(true);
    }
  });
});
