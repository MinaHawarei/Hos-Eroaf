import { afterEach, describe, expect, it, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';

vi.mock('electron', () => ({ app: {} }));

const tempDirs: string[] = [];
const makeTempDir = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hos-erof-seed-'));
  tempDirs.push(dir);
  return dir;
};
const write = (root: string, name: string, value: string) => {
  const file = path.join(root, name);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, value);
};
const hash = (value: string) => crypto.createHash('sha256').update(value).digest('hex');

afterEach(() => {
  for (const dir of tempDirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('legacy content reseeding', () => {
  it('replaces bundled files, removes untouched rejected files, and keeps user edits', async () => {
    const { ContentManager } = await import('../../electron/contentManager');
    const userData = makeTempDir();
    const bundled = makeTempDir();

    write(bundled, 'lectionary/001.json', '{"Day":"new legacy day"}');
    write(bundled, 'liturgy/rite.json', '{"title":"bundled"}');
    write(userData, 'lectionary/001.json', '{"Day":"old legacy day"}');
    write(userData, 'liturgy/rite.json', '{"title":"my edit"}');
    write(userData, 'navigation_index.json', '{"families":[]}');
    write(userData, 'sequences/rejected.json', '{"entries":[]}');
    write(userData, 'content-manifest.json', JSON.stringify({
      version: '1.0.0',
      files: {
        'lectionary/001.json': { bundledHash: hash('{"Day":"old legacy day"}'), userModified: false },
        'liturgy/rite.json': { bundledHash: hash('{"title":"bundled old"}'), userModified: false },
        'navigation_index.json': { bundledHash: hash('{"families":[]}'), userModified: false },
        'sequences/rejected.json': { bundledHash: hash('{"entries":[]}'), userModified: false },
      },
    }));

    new ContentManager(userData, bundled).ensureContentSeeded();

    expect(fs.readFileSync(path.join(userData, 'lectionary/001.json'), 'utf8')).toBe('{"Day":"new legacy day"}');
    expect(fs.readFileSync(path.join(userData, 'liturgy/rite.json'), 'utf8')).toBe('{"title":"my edit"}');
    expect(fs.existsSync(path.join(userData, 'navigation_index.json'))).toBe(false);
    expect(fs.existsSync(path.join(userData, 'sequences/rejected.json'))).toBe(false);
    const manifest = JSON.parse(fs.readFileSync(path.join(userData, 'content-manifest.json'), 'utf8'));
    expect(manifest.version).toBe('2.0.0');
    expect(manifest.files['liturgy/rite.json'].userModified).toBe(true);
  });

  it('leaves userData untouched when the bundled content directory is empty', async () => {
    const { ContentManager } = await import('../../electron/contentManager');
    const userData = makeTempDir();
    const bundled = makeTempDir();
    const existing = '{"Day":"keep existing"}';
    write(userData, 'lectionary/001.json', existing);
    write(userData, 'content-manifest.json', JSON.stringify({
      version: '1.0.0',
      files: { 'lectionary/001.json': { bundledHash: hash(existing), userModified: false } },
    }));

    new ContentManager(userData, bundled).ensureContentSeeded();

    expect(fs.readFileSync(path.join(userData, 'lectionary/001.json'), 'utf8')).toBe(existing);
  });
});
