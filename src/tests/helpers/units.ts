import fs from 'node:fs';
import path from 'node:path';

/**
 * A liturgy unit, as it sits on disk.
 *
 * The text lives inside the unit file itself, in the shape the content owner
 * specified: code, title, style and a content array of four-key blocks.
 */
export function readUnit(unitPath: string): Record<string, any> {
  return JSON.parse(fs.readFileSync(unitPath, 'utf-8'));
}

/** Every liturgy unit in a directory. */
export function readLiturgyDir(dir: string): Array<{ filename: string; content: Record<string, any> }> {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort()
    .map((filename) => ({ filename, content: readUnit(path.join(dir, filename)) }));
}
