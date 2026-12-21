import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const piecesDir = path.join(process.cwd(), 'resources', 'content', 'pieces');

/** Windows rejects these in a file name, and his project sits on an NTFS drive. */
const INVALID = /[<>:"/\\|?*]/;

describe('piece file names', () => {
  it('holds no character Windows rejects, and no name over 60', () => {
    const names = fs.readdirSync(piecesDir).filter((name) => name.endsWith('.json') && name !== 'index.json');
    const bad = names.filter((name) => INVALID.test(name) || name.length - 5 > 60 || name !== name.trim());
    expect(bad).toEqual([]);
  });
});
