import fs from 'node:fs';
import path from 'node:path';

/**
 * A piece, as it sits on disk.
 *
 * Every reading, prayer and hymn is one file under resources/content/pieces,
 * named after the piece, with the text inside; the four service families point
 * at it by code. The lectionary and the synaxarium keep their own day files.
 */
export const piecesDir = path.join(process.cwd(), 'resources', 'content', 'pieces');

let cachedIndex: Record<string, string> | null = null;

/** The pieces index: code, order id, config value or psalmody path -> file name. */
export function pieceIndex(): Record<string, string> {
  cachedIndex ??= JSON.parse(fs.readFileSync(path.join(piecesDir, 'index.json'), 'utf-8')) as Record<string, string>;
  return cachedIndex;
}

export function pieceFile(code: string): string {
  const key = code.replace(/\.json$/, '');
  const stem = key.split('/').pop() ?? key;
  const index = pieceIndex();
  // The index value carries the category folder, e.g. "مزامير/المزمور الخمسون.json".
  return path.join(piecesDir, index[key] ?? index[stem] ?? `${key}.json`);
}

export function readUnit(code: string): Record<string, any> {
  return JSON.parse(fs.readFileSync(pieceFile(code), 'utf-8'));
}

export function pieceCodes(): string[] {
  return Object.keys(pieceIndex()).sort();
}

/** Every piece as a search provider sees it: a file name and its content. */
export function readLiturgyDir(dir: string = piecesDir): Array<{ filename: string; content: Record<string, any> }> {
  if (!fs.existsSync(dir)) return [];
  return pieceCodes().map((code) => ({ filename: `${code}.json`, content: readUnit(code) }));
}
