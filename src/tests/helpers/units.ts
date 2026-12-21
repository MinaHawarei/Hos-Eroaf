import fs from 'node:fs';
import path from 'node:path';

/**
 * A liturgy unit with its text, for tests that read the shipped content.
 *
 * A unit file carries its identity and a `text` id; the words live once in
 * `resources/content/liturgy/texts/<id>.json`. Tests that care about the words
 * read through here so they see what the app sees.
 */
export function readUnit(unitPath: string, textsDir?: string): Record<string, any> {
  const unit = JSON.parse(fs.readFileSync(unitPath, 'utf-8'));
  if (!unit || typeof unit.text !== 'string') return unit;
  const pool = textsDir ?? path.join(path.dirname(unitPath), 'texts');
  const text = JSON.parse(fs.readFileSync(path.join(pool, `${unit.text}.json`), 'utf-8'));
  return {
    ...unit,
    speaker: text.speaker ?? null,
    intonation: text.intonation ?? null,
    conclusion: text.conclusion ?? null,
    content: text.content ?? [],
  };
}

/** Every liturgy unit in a directory, already carrying its text. */
export function readLiturgyDir(dir: string): Array<{ filename: string; content: Record<string, any> }> {
  if (!fs.existsSync(dir)) return [];
  const textsDir = path.join(dir, 'texts');
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((filename) => ({ filename, content: readUnit(path.join(dir, filename), textsDir) }));
}
