import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { annualConfig } from '../core/liturgy/configs/annual';
import { pentecostConfig } from '../core/liturgy/configs/pentecost';

const contentDir = path.join(process.cwd(), 'resources', 'content');
const documentedMissingLiturgyFiles = new Set<string>([
  // لا ملفات ناقصة حالياً — كل الملفات المشار إليها في الإعدادات موجودة.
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

  it('has a Synaxarium reading for every Coptic day in the 1..366 range', () => {
    // Synaxarium files are stored per Coptic month: synaxarium/<month>/<day>.json.
    // Months 1..12 have 30 days; month 13 (النسيء) has 5 or 6.
    const synaxarium = path.join(contentDir, 'lectionary', 'synaxarium');
    const dayFile = (dayKey: number) => {
      const month = Math.floor((dayKey - 1) / 30) + 1;
      const day = ((dayKey - 1) % 30) + 1;
      return path.join(synaxarium, String(month), `${day}.json`);
    };
    const missing = Array.from({ length: 366 }, (_, i) => i + 1).filter(dayKey => !fs.existsSync(dayFile(dayKey)));
    expect(missing).toEqual([]);
  });
});
