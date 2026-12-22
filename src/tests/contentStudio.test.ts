import { describe, it, expect, beforeEach, vi } from 'vitest';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

vi.mock('electron', () => ({ app: {} }));

const repoRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), '../..');

/** The studio writes the same files the presentation reads: a piece, its key, and the order. */
describe('content studio', () => {
  let dir: string;
  let manager: any;

  beforeEach(async () => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hos-studio-'));
    fs.cpSync(path.join(repoRoot, 'resources/content'), path.join(dir, 'content'), { recursive: true });
    fs.mkdirSync(path.join(dir, 'empty'), { recursive: true });
    const { ContentManager } = await import('../../electron/contentManager');
    manager = new ContentManager(path.join(dir, 'content'), path.join(dir, 'empty'));
  }, 120000);

  it('lists the pool as folders with their own counts', () => {
    const tree = manager.pieceTree();
    const mass = tree.find((row: any) => row.path === 'mass');
    const sub = tree.find((row: any) => row.path === 'mass/readings');
    expect(mass.count).toBeGreaterThan(0);
    expect(sub.count).toBe(200);
    expect(tree.every((row: any) => row.path && row.count >= 0)).toBe(true);
  });

  it('reads a piece, its keys, and the entries of a multi-entry piece', () => {
    const files = manager.piecesInFolder('mass/conclusion-and-blessing');
    const arbaa = files.find((row: any) => row.path.endsWith('أرباع الناقوس.json'));
    expect(arbaa.entries).toBe(10);
    const piece = manager.readPieceFile(arbaa.path);
    expect(Object.keys(piece.entries).length).toBe(10);
    const keys = manager.pieceKeys(arbaa.path);
    expect(keys.length).toBeGreaterThan(100);
    expect(keys).toContain('arbaa_alnaqws');
  });

  it('renames a piece and moves every key with it', () => {
    const before = manager.piecesInFolder('prayers').find((row: any) => row.title.startsWith('صلاة الشكر'));
    const keysBefore = manager.pieceKeys(before.path);
    expect(keysBefore.length).toBeGreaterThan(0);
    const folder = 'prayers';
    const to = `${folder}/صلاة الشكر — اسم تجريبي.json`;
    manager.renamePieceFile(before.path, to);
    expect(manager.pieceKeys(before.path)).toEqual([]);
    expect(manager.pieceKeys(to).sort()).toEqual(keysBefore.sort());
    expect(fs.existsSync(path.join(dir, 'content', 'pieces', to))).toBe(true);
  });

  it('refuses to delete a piece that keys still name, and deletes it when forced', () => {
    const piece = manager.piecesInFolder('prayers')[0];
    const keys = manager.pieceKeys(piece.path);
    const refused = manager.deletePieceFile(piece.path, false);
    expect(refused.deleted).toBe(false);
    expect(refused.keys).toEqual(keys);
    const forced = manager.deletePieceFile(piece.path, true);
    expect(forced.deleted).toBe(true);
    expect(manager.pieceKeys(piece.path)).toEqual([]);
    expect(fs.existsSync(path.join(dir, 'content', 'pieces', piece.path))).toBe(false);
  });

  it('creates a piece together with the key that names it', () => {
    const path_ = 'prayers/قطعة جديدة للاختبار.json';
    manager.createPieceFile(path_, { code: 'studio_test_piece', title: 'قطعة جديدة', style: 1, content: [] }, 'studio_test_piece');
    expect(manager.pieceKeys(path_)).toEqual(['studio_test_piece']);
    expect(manager.readPieceFile(path_).title).toBe('قطعة جديدة');
  });

  it('writes the order the presentation reads', () => {
    const order = manager.readOrder();
    expect(Object.keys(order.seasons)).toEqual(expect.arrayContaining(['annual', 'pentecost', 'great_lent']));
    const before = Object.keys(order.seasons.annual.sections).length;
    const edited = {
      ...order,
      seasons: { ...order.seasons, annual: { ...order.seasons.annual, sections: { magdan_w_ekraman: 'مجدا و اكراما' } } },
    };
    manager.saveOrder(edited);
    const after = manager.readOrder();
    expect(Object.keys(after.seasons.annual.sections)).toEqual(['magdan_w_ekraman']);
    expect(before).toBeGreaterThan(1);
    // the deck now opens on that one section
    const deck = manager.getLiturgy({ season: 'annual', dayName: 'الأحد', dayKey: 0 } as never) as Record<string, any>;
    expect(Object.keys(deck).length).toBeGreaterThan(0);
  }, 60000);

  it('renames a key and takes every reference with it', () => {
    const rel = 'prayers/قطعة مفتاح.json';
    const oldKey = `studio_key_${Math.random().toString(36).slice(2, 8)}`;
    const newKey = `${oldKey}_b`;
    manager.createPieceFile(rel, { code: oldKey, title: 'قطعة مفتاح', style: 1, content: [] }, oldKey);
    const order = manager.readOrder();
    manager.saveOrder({
      ...order,
      seasons: {
        ...order.seasons,
        annual: {
          ...order.seasons.annual,
          sections: {
            ...order.seasons.annual.sections,
            test_section: oldKey,
            alt_section: [{ file: oldKey, label: 'بديل' }],
          },
        },
      },
    });
    const psalmodyIndex = path.join(dir, 'content/psalmody/index.json');
    const psalmody = JSON.parse(fs.readFileSync(psalmodyIndex, 'utf-8'));
    psalmody.testRefs = [oldKey, `${oldKey}#entry`];
    fs.writeFileSync(psalmodyIndex, JSON.stringify(psalmody));
    const agpeyaIndex = path.join(dir, 'content/agpeya/index.json');
    const agpeya = JSON.parse(fs.readFileSync(agpeyaIndex, 'utf-8'));
    agpeya.testRef = oldKey;
    fs.writeFileSync(agpeyaIndex, JSON.stringify(agpeya));

    const receipt = manager.renamePieceKey(rel, oldKey, newKey);
    expect(receipt.renamed).toBe(true);
    expect(receipt.aliasKept).toBe(false);
    expect(manager.readPieceFile(rel).code).toBe(newKey);
    expect(manager.pieceKeys(rel)).toEqual([newKey]);
    const after = manager.readOrder();
    expect(after.seasons.annual.sections.test_section).toBe(newKey);
    expect(after.seasons.annual.sections.alt_section[0].file).toBe(newKey);
    expect(JSON.parse(fs.readFileSync(psalmodyIndex, 'utf-8')).testRefs).toEqual([newKey, `${newKey}#entry`]);
    expect(JSON.parse(fs.readFileSync(agpeyaIndex, 'utf-8')).testRef).toBe(newKey);
    const touched = receipt.updated.map((row: any) => row.file);
    expect(touched).toEqual(expect.arrayContaining(['liturgy/order/index.json', 'psalmody/index.json', 'agpeya/index.json']));
  }, 60000);

  it('keeps the old key as an alias when code still quotes it', () => {
    const rel = 'prayers/قطعة كود.json';
    manager.createPieceFile(rel, { code: 'studio_key_c', title: 'قطعة كود', style: 1, content: [] }, 'studio_key_c');
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', 'cfg.ts'), "export const key = 'studio_key_c';\n");
    const receipt = manager.renamePieceKey(rel, 'studio_key_c', 'studio_key_d');
    expect(receipt.aliasKept).toBe(true);
    expect(receipt.sourceReferences).toContain('cfg.ts');
    expect(manager.pieceKeys(rel).sort()).toEqual(['studio_key_c', 'studio_key_d']);
  }, 60000);

  it('refuses a key another piece already uses', () => {
    manager.createPieceFile('prayers/أ.json', { code: 'studio_key_e', title: 'أ', style: 1, content: [] }, 'studio_key_e');
    manager.createPieceFile('prayers/ب.json', { code: 'studio_key_f', title: 'ب', style: 1, content: [] }, 'studio_key_f');
    expect(() => manager.renamePieceKey('prayers/أ.json', 'studio_key_e', 'studio_key_f')).toThrow();
    expect(manager.pieceKeys('prayers/أ.json')).toEqual(['studio_key_e']);
  }, 60000);

  it('prints the same deck after the key the order calls is renamed', () => {
    const files = manager.piecesInFolder('mass/conclusion-and-blessing');
    const arbaa = files.find((row: any) => row.path.endsWith('أرباع الناقوس.json'));
    const code = manager.readPieceFile(arbaa.path).code;
    const order = manager.readOrder();
    manager.saveOrder({
      ...order,
      seasons: { ...order.seasons, annual: { ...order.seasons.annual, sections: { magdan_w_ekraman: code } } },
    });
    const printed = (deck: unknown) => {
      const strip = (node: any): any => {
        if (Array.isArray(node)) return node.map(strip);
        if (node && typeof node === 'object') {
          const out: Record<string, unknown> = {};
          for (const [key, value] of Object.entries(node)) if (key !== 'code') out[key] = strip(value);
          return out;
        }
        return node;
      };
      return JSON.stringify(Object.values(deck as Record<string, unknown>).map(strip));
    };
    const before = printed(manager.getLiturgy({ season: 'annual', dayName: 'الأحد', dayKey: 0 } as never));
    manager.renamePieceKey(arbaa.path, code, `${code}_studio`);
    const after = printed(manager.getLiturgy({ season: 'annual', dayName: 'الأحد', dayKey: 0 } as never));
    expect(after).toBe(before);
  }, 60000);
});
