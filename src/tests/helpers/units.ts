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
  // The index value carries the category folder, e.g. "مزامير/المزمور الخمسون.json",
  // and may name one entry of a multi-entry piece: "<file>#<entry>".
  const value = index[key] ?? index[stem] ?? `${key}.json`;
  return path.join(piecesDir, value.split('#')[0]);
}

/** The entry a reference selects inside a multi-entry piece, if it names one. */
export function pieceEntryName(code: string): string | undefined {
  const key = code.replace(/\.json$/, '');
  const stem = key.split('/').pop() ?? key;
  const index = pieceIndex();
  const value = index[key] ?? index[stem] ?? `${key}.json`;
  return value.split('#')[1];
}

/** A piece as a caller sees it: whole, or the one entry the reference selects. */
export function readUnit(code: string): Record<string, any> {
  const piece = JSON.parse(fs.readFileSync(pieceFile(code), 'utf-8'));
  const entryName = pieceEntryName(code);
  if (!entryName) return piece;
  const entry = (piece.entries ?? {})[entryName];
  if (!entry) throw new Error(`no entry «${entryName}» in ${pieceFile(code)}`);
  return { code: piece.code, style: piece.style, ...entry, title: entry.title ?? entryName };
}

export function pieceCodes(): string[] {
  return Object.keys(pieceIndex()).sort();
}

/** Every piece as a search provider sees it: a file name and its content. */
export function readLiturgyDir(dir: string = piecesDir): Array<{ filename: string; content: Record<string, any> }> {
  if (!fs.existsSync(dir)) return [];
  return pieceCodes().map((code) => ({ filename: `${code}.json`, content: readUnit(code) }));
}
