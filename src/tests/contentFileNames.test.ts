import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const piecesDir = path.join(process.cwd(), 'resources', 'content', 'pieces');

/** Windows rejects these in a file name, and his project sits on an NTFS drive. */
const INVALID = /[<>:"/\\|?*]/;

describe('piece file names', () => {
  it('holds no character Windows rejects, and no name over 60', () => {
    const names: string[] = [];
    const walk = (dir: string) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) walk(path.join(dir, entry.name));
        else if (entry.name.endsWith('.json') && entry.name !== 'index.json') names.push(entry.name);
      }
    };
    walk(piecesDir);
    const bad = names.filter((name) => INVALID.test(name) || name.length - 5 > 60 || name !== name.trim());
    expect(bad).toEqual([]);
  });
});
