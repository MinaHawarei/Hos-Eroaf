import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { dayPsalm } from '../src/core/liturgy/incenseDayPsalm';
import { ReadingResolverService } from '../src/core/readings/ReadingResolverService';
import { lectionaryPath } from '../src/core/readings/lectionaryPath';
import { LiturgyConfigService } from '../src/core/liturgy/LiturgyConfigService';
import { PsalmodyConfigService, PsalmodyIndex, PsalmodySelection } from '../src/core/psalmody/PsalmodyConfigService';
import {
  AgpeyaIndex,
  IncenseIndex,
  PrologueIndex,
  ServiceConfigService,
  ServiceDayContext,
} from '../src/core/services/ServiceConfigService';
import { CopticDateService } from '../src/core/calendar/CopticDateService';
import { ContentSearchService, SearchResultItem } from '../src/core/search/ContentSearchService';
import { LiturgyRequestData } from '../src/types/liturgy';

const moduleDirname = path.dirname(fileURLToPath(import.meta.url));

function phpEmpty(value: unknown): boolean {
  if (value === null || value === undefined || value === false || value === 0 || value === 0n || value === '' || value === '0') return true;
  if (Array.isArray(value)) return value.length === 0;
  return typeof value === 'object' && Object.keys(value).length === 0;
}

function phpIsset(record: Record<string, unknown>, key: string | number): boolean {
  return Object.prototype.hasOwnProperty.call(record, key) && record[key] !== null && record[key] !== undefined;
}

function phpScalarString(value: string | number | boolean): string {
  if (value === true) return '1';
  if (value === false) return '';
  return String(value);
}

export type { SearchResultItem, LiturgyRequestData };

export interface ContentManifest {
  version: string;
  files: Record<string, { bundledHash: string; userModified: boolean }>;
}

const ALLOWED_CATEGORIES = new Set([
  'liturgy',
  'lectionary',
  'synaxarium',
  'hymns',
]);

export class ContentManager {
  private contentDir: string;
  private pieceFiles: Record<string, string> | null = null;

  /** The bundled pool has been synced into the user's folder for this manager. */
  private seeded = false;

  /** The mass order, read once per manager and dropped when the studio writes it. */
  private orderCache: Record<string, any> | null = null;
  private bundledDir: string;
  private liturgyConfigService = new LiturgyConfigService();
  private psalmodyConfigService = new PsalmodyConfigService();
  private serviceConfigService = new ServiceConfigService();
  private copticDateService = new CopticDateService();
  private searchService = new ContentSearchService(this.copticDateService);

  private manifest: ContentManifest = { version: '2.0.0', files: {} };

  constructor(customContentDir?: string, customBundledDir?: string) {
    if (customContentDir) {
      this.contentDir = customContentDir;
      this.bundledDir = customBundledDir ?? customContentDir;
      this.loadManifest();
      return;
    }

    const userData = typeof app !== 'undefined' && app?.getPath ? app.getPath('userData') : path.join(process.cwd(), 'resources');
    this.contentDir = path.join(userData, 'content');

    // Bundled fallback / seed directory
    const appPath = typeof app !== 'undefined' && app?.getAppPath ? app.getAppPath() : process.cwd();
    const potentialPaths = [
      path.join(appPath, 'resources', 'content'),
      typeof process !== 'undefined' && process.resourcesPath ? path.join(process.resourcesPath, 'resources', 'content') : '',
      typeof process !== 'undefined' && process.resourcesPath ? path.join(process.resourcesPath, 'content') : '',
      path.join(appPath, 'content'),
      path.join(moduleDirname, '../resources/content'),
    ].filter(Boolean);

    let found = potentialPaths[0];
    for (const p of potentialPaths) {
      if (fs.existsSync(p)) {
        found = p;
        break;
      }
    }
    this.bundledDir = found;
    this.loadManifest();
  }

  private getManifestPath(): string {
    return path.join(this.contentDir, 'content-manifest.json');
  }

  private loadManifest(): void {
    const p = this.getManifestPath();
    if (fs.existsSync(p)) {
      try {
        this.manifest = JSON.parse(fs.readFileSync(p, 'utf-8'));
      } catch {
        this.manifest = { version: '2.0.0', files: {} };
      }
    }
  }

  private saveManifest(): void {
    try {
      const p = this.getManifestPath();
      const dir = path.dirname(p);
      if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
      const tempPath = path.join(dir, `.content-manifest.tmp.${Date.now()}`);
      fs.writeFileSync(tempPath, JSON.stringify(this.manifest, null, 2), 'utf-8');
      fs.renameSync(tempPath, p);
    } catch {}
  }

  private computeHash(filePath: string): string {
    try {
      const buf = fs.readFileSync(filePath);
      return crypto.createHash('sha256').update(buf).digest('hex');
    } catch {
      return '';
    }
  }

  public getCategoryBaseDir(category: string): string {
    if (category === 'synaxarium') {
      return path.join(this.contentDir, 'synaxarium');
    }
    return path.join(this.contentDir, category);
  }

  public getBundledCategoryBaseDir(category: string): string {
    if (category === 'synaxarium') {
      return path.join(this.bundledDir, 'synaxarium');
    }
    return path.join(this.bundledDir, category);
  }

  /**
   * Bring the user's content folder up to the bundled one.
   *
   * It walks the whole bundled pool and hashes every file, so it runs once per
   * manager: the app keeps one manager for its whole life, which makes this a
   * startup cost instead of a cost paid on every liturgy, agpeya or psalmody open.
   */
  public ensureContentSeeded(): void {
    if (this.seeded) return;

    if (!fs.existsSync(this.contentDir)) {
      fs.mkdirSync(this.contentDir, { recursive: true });
    }

    if (!fs.existsSync(this.bundledDir) || !this.hasBundledContent()) {
      this.seeded = true;
      return;
    }

    this.loadManifest();
    this.manifest.version = '2.0.0';
    this.removeObsoleteUnmodifiedFiles();
    this.safeSyncFiles(this.bundledDir, this.contentDir, '');
    this.saveManifest();

    const bundledVersionFile = path.join(this.bundledDir, 'content-version.json');
    const userVersionFile = path.join(this.contentDir, 'content-version.json');
    if (fs.existsSync(bundledVersionFile)) {
      try {
        fs.copyFileSync(bundledVersionFile, userVersionFile);
      } catch {}
    }

    this.seeded = true;
  }

  private hasBundledContent(): boolean {
    const containsJson = (dir: string): boolean => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || entry.name === 'content-manifest.json') continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory() && containsJson(full)) return true;
        if (entry.isFile() && entry.name.endsWith('.json')) return true;
      }
      return false;
    };
    return containsJson(this.bundledDir);
  }

  private removeObsoleteUnmodifiedFiles(): void {
    const bundledKeys = new Set<string>();
    const collect = (dir: string, prefix = '') => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.') || entry.name === 'content-manifest.json' || entry.name === 'content-version.json') continue;
        const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) collect(full, rel);
        else if (entry.name.endsWith('.json')) bundledKeys.add(rel);
      }
    };
    collect(this.bundledDir);
    for (const [key, entry] of Object.entries(this.manifest.files)) {
      if (bundledKeys.has(key)) continue;
      const oldPath = path.resolve(this.contentDir, key);
      const rel = path.relative(path.resolve(this.contentDir), oldPath);
      if (rel.startsWith('..') || path.isAbsolute(rel)) continue;
      if (!entry.userModified && this.computeHash(oldPath) === entry.bundledHash) {
        try { fs.unlinkSync(oldPath); delete this.manifest.files[key]; } catch { /* best-effort cleanup */ }
      }
    }
  }

  private safeSyncFiles(src: string, dest: string, relPrefix: string): void {
    if (!fs.existsSync(dest)) {
      fs.mkdirSync(dest, { recursive: true });
    }
    const entries = fs.readdirSync(src, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.') || entry.name === 'content-manifest.json' || entry.name === 'content-version.json') {
        continue;
      }

      const srcPath = path.join(src, entry.name);
      const destPath = path.join(dest, entry.name);
      const relKey = relPrefix ? `${relPrefix}/${entry.name}` : entry.name;

      if (entry.isDirectory()) {
        this.safeSyncFiles(srcPath, destPath, relKey);
      } else if (entry.name.endsWith('.json')) {
        const bundledHash = this.computeHash(srcPath);

        if (!fs.existsSync(destPath)) {
          // File not present in userData: seed clean copy
          fs.copyFileSync(srcPath, destPath);
          this.manifest.files[relKey] = { bundledHash, userModified: false };
        } else {
          // File exists: check if user modified it
          const userHash = this.computeHash(destPath);
          const manifestEntry = this.manifest.files[relKey];

          if (manifestEntry && userHash === manifestEntry.bundledHash) {
            // A matching prior bundled hash proves the file was not user-edited.
            if (userHash !== bundledHash) {
              const temp = path.join(path.dirname(destPath), `.${entry.name}.update.${Date.now()}`);
              fs.copyFileSync(srcPath, temp);
              fs.renameSync(temp, destPath);
            }
            this.manifest.files[relKey] = { bundledHash, userModified: false };
          } else {
            // Without a matching prior hash, preserve the file and flag it for review.
            // Keep user version and flag it as user-modified!
            this.manifest.files[relKey] = {
              bundledHash: manifestEntry?.bundledHash ?? '',
              userModified: true,
            };
          }
        }
      }
    }
  }

  public resolveSecureFilePath(category: string, filename: string): string {
    if (!ALLOWED_CATEGORIES.has(category)) {
      throw new Error(`Unauthorized content category: "${category}"`);
    }

    if (!filename || typeof filename !== 'string' || !filename.endsWith('.json')) {
      throw new Error(`Invalid filename: must be a non-empty string ending with .json`);
    }

    // Reject null bytes, path traversal sequences ('..'), and path separators
    if (
      filename.includes('\0') ||
      filename.includes('..') ||
      filename.includes('/') ||
      filename.includes('\\')
    ) {
      throw new Error(`Path traversal or invalid characters detected in filename: "${filename}"`);
    }

    const baseDir = this.getCategoryBaseDir(category);
    if (!fs.existsSync(baseDir)) {
      fs.mkdirSync(baseDir, { recursive: true });
    }

    const canonicalBase = fs.realpathSync(baseDir);
    const resolvedPath = path.resolve(canonicalBase, filename);

    // Verify resolved path stays strictly within the category folder using path.relative
    const rel = path.relative(canonicalBase, resolvedPath);
    // A piece lives at pieces/<category>/<file>.json or pieces/<category>/<section>/<file>.json,
    // so two levels below the category folder are allowed and nothing deeper.
    const depth = rel.split(path.sep).filter(Boolean).length;
    if (rel.startsWith('..') || path.isAbsolute(rel) || depth > 2) {
      throw new Error('Access denied: path escaped content directory boundary');
    }

    // If target exists, verify canonical path to block symlink attacks
    if (fs.existsSync(resolvedPath)) {
      const canonicalTarget = fs.realpathSync(resolvedPath);
      const targetRel = path.relative(canonicalBase, canonicalTarget);
      if (targetRel.startsWith('..') || path.isAbsolute(targetRel)) {
        throw new Error(`Symlink traversal blocked for: "${filename}"`);
      }
    }

    return resolvedPath;
  }

  public restoreDefault(category: string, filename: string): boolean {
    this.ensureContentSeeded();
    const userPath = this.resolveSecureFilePath(category, filename);
    const bundledBase = this.getBundledCategoryBaseDir(category);
    const bundledPath = path.resolve(bundledBase, filename);

    if (!fs.existsSync(bundledPath)) {
      throw new Error(`No default bundled version found for ${category}/${filename}`);
    }

    const dir = path.dirname(userPath);
    const tempPath = path.join(dir, `.${filename}.restore.${Date.now()}`);
    fs.copyFileSync(bundledPath, tempPath);
    fs.renameSync(tempPath, userPath);

    const relKey = category === 'synaxarium' ? `synaxarium/${filename}` : `${category}/${filename}`;
    const bundledHash = this.computeHash(bundledPath);
    this.manifest.files[relKey] = { bundledHash, userModified: false };
    this.saveManifest();

    return true;
  }

  // ── The content studio: the pieces pool and the mass order ───────────────────
  //
  // Everything below works on the same files the presentation reads: a piece is
  // resources/content/pieces/<path>, named by pieces/index.json, and the mass
  // order is resources/content/liturgy/order/index.json. A rename or a delete
  // moves the file and the index together, so the two can never disagree.

  /** The pool's folders with how many pieces each holds, straight off the disk. */
  public pieceTree(): Array<{ path: string; count: number }> {
    const root = path.join(this.contentDir, 'pieces');
    const out: Array<{ path: string; count: number }> = [];
    const walk = (dir: string, rel: string) => {
      if (!fs.existsSync(dir)) return;
      let count = 0;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.isDirectory()) walk(path.join(dir, entry.name), rel ? `${rel}/${entry.name}` : entry.name);
        else if (entry.name.endsWith('.json') && entry.name !== 'index.json') count += 1;
      }
      if (rel) out.push({ path: rel, count });
    };
    walk(root, '');
    return out.sort((a, b) => a.path.localeCompare(b.path));
  }

  /** The pieces that sit directly in one folder. */
  public piecesInFolder(folder: string): Array<{ path: string; title: string; entries: number }> {
    const dir = this.pieceDir(folder);
    if (!fs.existsSync(dir)) return [];
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.json'))
      .map((entry) => {
        const rel = folder ? `${folder}/${entry.name}` : entry.name;
        let title = entry.name.replace(/\.json$/, '');
        let entries = 0;
        try {
          const piece = JSON.parse(fs.readFileSync(path.join(dir, entry.name), 'utf-8'));
          if (typeof piece.title === 'string' && piece.title.trim()) title = piece.title;
          if (piece.entries && typeof piece.entries === 'object') entries = Object.keys(piece.entries).length;
        } catch {
          // A file that does not parse is still listed, so it can be opened and fixed.
        }
        return { path: rel, title, entries };
      })
      .sort((a, b) => a.path.localeCompare(b.path));
  }

  /** One piece file, as it sits on disk. */
  public readPieceFile(relPath: string): unknown {
    const full = this.pieceFile(relPath);
    if (!fs.existsSync(full)) throw new Error(`No such piece: ${relPath}`);
    return JSON.parse(fs.readFileSync(full, 'utf-8'));
  }

  /** Write a piece file, atomically, and keep the pool index in step. */
  public savePieceFile(relPath: string, content: unknown): boolean {
    this.writeJsonAtomic(this.pieceFile(relPath), content);
    return true;
  }

  /** A new piece, with the key that names it. */
  public createPieceFile(relPath: string, content: unknown, code: string): boolean {
    const full = this.pieceFile(relPath);
    if (fs.existsSync(full)) throw new Error(`A piece already exists at ${relPath}`);
    if (!code || typeof code !== 'string') throw new Error('A piece needs a key');
    this.writeJsonAtomic(full, content);
    const index = this.pieceIndexFile();
    index[code] = relPath;
    this.writeJsonAtomic(path.join(this.contentDir, 'pieces', 'index.json'), index);
    this.pieceFiles = null;
    return true;
  }

  /** Rename a piece: the file moves and every key that named it follows. */
  public renamePieceFile(fromRel: string, toRel: string): boolean {
    const from = this.pieceFile(fromRel);
    const to = this.pieceFile(toRel);
    if (!fs.existsSync(from)) throw new Error(`No such piece: ${fromRel}`);
    if (fs.existsSync(to)) throw new Error(`A piece already exists at ${toRel}`);
    fs.mkdirSync(path.dirname(to), { recursive: true });
    fs.renameSync(from, to);
    const index = this.pieceIndexFile();
    for (const [key, value] of Object.entries(index)) {
      const [file, entry] = value.split('#');
      if (file === fromRel) index[key] = entry ? `${toRel}#${entry}` : toRel;
    }
    this.writeJsonAtomic(path.join(this.contentDir, 'pieces', 'index.json'), index);
    this.pieceFiles = null;
    return true;
  }

  /** The keys that name a piece: the receipt shown before it is deleted. */
  public pieceKeys(relPath: string): string[] {
    const index = this.pieceIndexFile();
    return Object.entries(index)
      .filter(([, value]) => value.split('#')[0] === relPath)
      .map(([key]) => key)
      .sort();
  }

  /** Delete a piece, only when nothing names it any more. */
  public deletePieceFile(relPath: string, force = false): { deleted: boolean; keys: string[] } {
    const keys = this.pieceKeys(relPath);
    if (keys.length > 0 && !force) return { deleted: false, keys };
    const index = this.pieceIndexFile();
    for (const key of keys) delete index[key];
    this.writeJsonAtomic(path.join(this.contentDir, 'pieces', 'index.json'), index);
    const full = this.pieceFile(relPath);
    if (fs.existsSync(full)) fs.rmSync(full);
    this.pieceFiles = null;
    return { deleted: true, keys };
  }

  /**
   * Rename a piece's key, and take every reference to it along.
   *
   * A key is called from the pool index, from the piece's own `code`, and from
   * content that names it: the mass order, the prologue list, the psalmody and
   * Agpeya manifests and the psalmody units. Those are all content files and are
   * rewritten here. Source code is not content and cannot be rewritten from the
   * running app, so when a file under src/ still quotes the old key the old key
   * stays as an alias and the receipt says which files those are.
   */
  public renamePieceKey(relPath: string, oldKey: string, newKey: string): {
    renamed: boolean;
    updated: Array<{ file: string; count: number }>;
    aliasKept: boolean;
    sourceReferences: string[];
  } {
    const from = String(oldKey ?? '').trim();
    const to = String(newKey ?? '').trim();
    const full = this.pieceFile(relPath);
    if (!fs.existsSync(full)) throw new Error(`No such piece: ${relPath}`);
    if (!from || !to) throw new Error('A key needs a name');
    if (from === to) return { renamed: false, updated: [], aliasKept: false, sourceReferences: [] };
    if (/[\\/#]/.test(to)) throw new Error('A key cannot contain / \\ or #');
    const index = this.pieceIndexFile();
    const owner = index[from];
    if (owner !== undefined && owner.split('#')[0] !== relPath) throw new Error(`The key ${from} names another piece`);
    const taken = index[to];
    if (taken !== undefined && taken.split('#')[0] !== relPath) throw new Error(`The key ${to} is already used by ${taken}`);

    // 1. the piece carries its own key
    const piece = JSON.parse(fs.readFileSync(full, 'utf-8'));
    piece.code = to;
    this.writeJsonAtomic(full, piece);

    // 2. every content file that calls the key
    const updated: Array<{ file: string; count: number }> = [];
    const rename = (node: unknown): [unknown, number] => {
      if (typeof node === 'string') {
        if (node === from) return [to, 1];
        if (node.startsWith(`${from}#`)) return [`${to}${node.slice(from.length)}`, 1];
        return [node, 0];
      }
      if (Array.isArray(node)) {
        let count = 0;
        const out = node.map((value) => {
          const [next, hits] = rename(value);
          count += hits;
          return next;
        });
        return [out, count];
      }
      if (node && typeof node === 'object') {
        let count = 0;
        const out: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(node as Record<string, unknown>)) {
          const [next, hits] = rename(value);
          count += hits;
          out[key] = next;
        }
        return [out, count];
      }
      return [node, 0];
    };
    for (const file of this.referenceFiles()) {
      let parsed: unknown;
      try {
        parsed = JSON.parse(fs.readFileSync(file, 'utf-8'));
      } catch {
        continue;
      }
      const [next, count] = rename(parsed);
      if (count > 0) {
        this.writeJsonAtomic(file, next);
        updated.push({ file: path.relative(this.contentDir, file), count });
      }
    }

    // 3. the pool index: the old key becomes the new one, and nothing else moves
    const sourceReferences = this.sourceReferences(from);
    if (index[from] !== undefined) {
      index[to] = index[from];
      if (sourceReferences.length === 0) delete index[from];
    } else {
      index[to] = relPath;
    }
    this.writeJsonAtomic(path.join(this.contentDir, 'pieces', 'index.json'), index);
    this.pieceFiles = null;
    this.orderCache = null;
    return { renamed: true, updated, aliasKept: sourceReferences.length > 0, sourceReferences };
  }

  /** Every content JSON that can name a piece key, other than the pool itself. */
  private referenceFiles(): string[] {
    const out: string[] = [];
    const walk = (dir: string) => {
      if (!fs.existsSync(dir)) return;
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          if (path.basename(full) === 'pieces') continue;
          walk(full);
        } else if (entry.name.endsWith('.json')) {
          out.push(full);
        }
      }
    };
    walk(this.contentDir);
    return out;
  }

  /** Files under src/ that still quote a key in code, where a rename cannot follow. */
  private sourceReferences(key: string): string[] {
    const roots = [
      path.join(this.contentDir, '..', '..', 'src'),
      path.join(this.contentDir, '..', 'src'),
      path.join(process.cwd(), 'src'),
    ].map((dir) => path.resolve(dir));
    const quoted = [`'${key}'`, `"${key}"`, `\`${key}\``];
    const found: string[] = [];
    const seen = new Set<string>();
    for (const root of roots) {
      if (seen.has(root) || !fs.existsSync(root)) continue;
      seen.add(root);
      const walk = (dir: string) => {
        for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
          const full = path.join(dir, entry.name);
          if (entry.isDirectory()) {
            if (entry.name === 'node_modules') continue;
            walk(full);
          } else if (/\.(ts|tsx|js|mjs)$/.test(entry.name)) {
            let text = '';
            try {
              text = fs.readFileSync(full, 'utf-8');
            } catch {
              continue;
            }
            if (quoted.some((form) => text.includes(form))) found.push(path.relative(root, full));
          }
        }
      };
      walk(root);
    }
    return found.sort();
  }

  /** The mass order, read once per manager: the same file the studio writes. */
  private order(): Record<string, any> | null {
    if (this.orderCache) return this.orderCache;
    const full = path.join(this.contentDir, 'liturgy', 'order', 'index.json');
    if (!fs.existsSync(full)) return null;
    try {
      this.orderCache = JSON.parse(fs.readFileSync(full, 'utf-8')) as Record<string, any>;
      return this.orderCache;
    } catch {
      return null;
    }
  }

  /** The mass order: one file, the same one the presentation reads. */
  public readOrder(): unknown {
    const full = path.join(this.contentDir, 'liturgy', 'order', 'index.json');
    if (!fs.existsSync(full)) return null;
    return JSON.parse(fs.readFileSync(full, 'utf-8'));
  }

  public saveOrder(order: unknown): boolean {
    this.writeJsonAtomic(path.join(this.contentDir, 'liturgy', 'order', 'index.json'), order);
    this.orderCache = null;
    return true;
  }

  private pieceDir(folder: string): string {
    const root = path.join(this.contentDir, 'pieces');
    const rel = folder.replace(/^\.?\/?/, '');
    const full = path.resolve(root, rel);
    if (full !== root && !full.startsWith(root + path.sep)) throw new Error('A folder outside the pool');
    return full;
  }

  private pieceFile(relPath: string): string {
    const root = path.join(this.contentDir, 'pieces');
    const full = path.resolve(root, relPath);
    if (!full.startsWith(root + path.sep)) throw new Error('A piece outside the pool');
    if (!full.endsWith('.json')) throw new Error('A piece is a .json file');
    return full;
  }

  private pieceIndexFile(): Record<string, string> {
    const p = path.join(this.contentDir, 'pieces', 'index.json');
    return fs.existsSync(p) ? (JSON.parse(fs.readFileSync(p, 'utf-8')) as Record<string, string>) : {};
  }

  private writeJsonAtomic(file: string, content: unknown): void {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    const temp = `${file}.tmp.${process.pid}.${Date.now()}`;
    fs.writeFileSync(temp, typeof content === 'string' ? content : JSON.stringify(content, null, 2), 'utf-8');
    fs.renameSync(temp, file);
  }

  public listFiles(): Record<string, Array<{ name: string; userModified: boolean }>> {
    this.ensureContentSeeded();
    const categories = [
      'liturgy',
      'lectionary',
      'synaxarium',
      'hymns',
    ];
    const result: Record<string, Array<{ name: string; userModified: boolean }>> = {};

    for (const cat of categories) {
      const dir = this.getCategoryBaseDir(cat);
      if (fs.existsSync(dir)) {
        result[cat] = fs
          .readdirSync(dir)
          .filter((f) => f.endsWith('.json') && !f.startsWith('.'))
          .sort()
          .map((name) => {
            const relKey = cat === 'synaxarium' ? `synaxarium/${name}` : `${cat}/${name}`;
            return {
              name,
              userModified: this.manifest.files[relKey]?.userModified ?? false,
            };
          });
      } else {
        result[cat] = [];
      }
    }

    return result;
  }

  public readFile(category: string, filename: string): unknown {
    this.ensureContentSeeded();
    const filePath = this.resolveSecureFilePath(category, filename);
    if (!fs.existsSync(filePath)) {
      throw new Error(`File not found: ${category}/${filename}`);
    }
    const content = fs.readFileSync(filePath, 'utf-8');
    return JSON.parse(content);
  }

  public createFile(category: string, filename: string, content: unknown): boolean {
    this.ensureContentSeeded();
    let safeName = filename;
    if (!safeName.endsWith('.json')) {
      safeName += '.json';
    }
    const filePath = this.resolveSecureFilePath(category, safeName);
    if (fs.existsSync(filePath)) {
      throw new Error('A file with this name already exists.');
    }

    // Validate JSON before saving
    let jsonString: string;
    if (typeof content === 'string') {
      JSON.parse(content);
      jsonString = content;
    } else {
      jsonString = JSON.stringify(content, null, 2);
    }

    const dir = path.dirname(filePath);
    const tempPath = path.join(dir, `.${safeName}.tmp.${process.pid}.${Date.now()}`);
    fs.writeFileSync(tempPath, jsonString, 'utf-8');
    fs.renameSync(tempPath, filePath);

    const relKey = category === 'synaxarium' ? `synaxarium/${safeName}` : `${category}/${safeName}`;
    this.manifest.files[relKey] = { bundledHash: '', userModified: true };
    this.saveManifest();

    return true;
  }

  public saveFile(category: string, filename: string, content: unknown): boolean {
    this.ensureContentSeeded();
    const filePath = this.resolveSecureFilePath(category, filename);

    // Validate JSON before saving
    let jsonString: string;
    if (typeof content === 'string') {
      JSON.parse(content);
      jsonString = content;
    } else {
      jsonString = JSON.stringify(content, null, 2);
    }

    // Atomic write via temp file + rename
    const dir = path.dirname(filePath);
    const tempPath = path.join(dir, `.${filename}.tmp.${process.pid}.${Date.now()}`);
    fs.writeFileSync(tempPath, jsonString, 'utf-8');
    fs.renameSync(tempPath, filePath);

    const relKey = category === 'synaxarium' ? `synaxarium/${filename}` : `${category}/${filename}`;
    const prev = this.manifest.files[relKey] || { bundledHash: '', userModified: true };
    this.manifest.files[relKey] = { ...prev, userModified: true };
    this.saveManifest();

    return true;
  }

  public deleteFile(category: string, filename: string): boolean {
    this.ensureContentSeeded();
    const filePath = this.resolveSecureFilePath(category, filename);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
      const relKey = category === 'synaxarium' ? `synaxarium/${filename}` : `${category}/${filename}`;
      delete this.manifest.files[relKey];
      this.saveManifest();
      return true;
    }
    return false;
  }

  public getLectionary(day: string | number, season?: string): Record<string, unknown> | null {
    this.ensureContentSeeded();
    const raw = String(day);
    const lectionaryDir = path.join(this.contentDir, 'lectionary');

    const tryFile = (rel: string): string | null => {
      const p = path.join(lectionaryDir, rel);
      return fs.existsSync(p) ? p : null;
    };

    let filePath: string | null = null;
    let m: RegExpMatchArray | null;

    if ((m = raw.match(/^day-(\d{1,2})-(\d{1,2})$/))) {
      filePath = tryFile(`days/${Number(m[1])}/${Number(m[2])}.json`);
    } else if ((m = raw.match(/^sunday-(\d{1,2})-(\d)$/))) {
      // Sundays of a Coptic month. The 5th->4th fallback below is a defensive
      // safety net only: after the resolver routing every reachable 5th Sunday
      // resolves to a verified file, a day file, or the m29 special set, so this
      // fallback should never fire for a real date.
      const month = Number(m[1]);
      let nth = Number(m[2]);
      while (nth >= 1 && !filePath) {
        filePath = tryFile(`sundays/${month}/${nth}.json`);
        nth -= 1;
      }
    } else if ((m = raw.match(/^gl-(\d{1,2})-(\d)$/))) {
      filePath = tryFile(`great_lent/week-${Number(m[1])}/day-${Number(m[2])}.json`);
    } else if ((m = raw.match(/^pent-(\d)-(\d)$/))) {
      filePath = tryFile(`pentecost/week-${Number(m[1])}/day-${Number(m[2])}.json`);
    } else if (raw === 'm29') {
      // 29th-of-month on a Sunday (months 1, 2, 9, 11, 12): fixed Annunciation set.
      filePath = tryFile('special/29_of_month.json');
    } else if ((m = raw.match(/^jonah-(\d)$/))) {
      filePath = tryFile(`jonah_fast/day-${Number(m[1])}.json`);
    } else if ((m = raw.match(/^hw-([a-z_]+)$/))) {
      filePath = tryFile(`holy_week/${m[1]}.json`);
    } else if (/^\d{1,3}$/.test(raw)) {
      // Legacy numeric Coptic day index -> annual weekday file;
      // also try the old flat layout for backward compatibility.
      const idx = Number(raw);
      const month = Math.min(13, Math.floor((idx - 1) / 30) + 1);
      const dom = idx - 30 * (month - 1);
      filePath = tryFile(`days/${month}/${dom}.json`) ?? tryFile(`${raw.padStart(3, '0')}.json`);
    }

    if (!filePath) return null;

    let fileData: Record<string, unknown>;
    try {
      fileData = JSON.parse(fs.readFileSync(filePath, 'utf-8'));
    } catch {
      return null;
    }
    if (!fileData || typeof fileData !== 'object') return null;

    // New files wrap the reading sections in "parts"; old flat files don't.
    const parts = (fileData.parts && typeof fileData.parts === 'object'
      ? fileData.parts
      : fileData) as Record<string, unknown>;

    const data: Record<string, unknown> = {
      Day: typeof fileData.label === 'string' ? fileData.label : '',
      style: 1,
      ...parts,
    };

    // Synaxarium for the file's Coptic day (every new file carries coptic_month/coptic_day).
    const cm = Number(fileData.coptic_month);
    const cd = Number(fileData.coptic_day);
    if (cm >= 1 && cm <= 13 && cd >= 1) {
      const synPath = path.join(lectionaryDir, 'synaxarium', `${cm}`, `${cd}.json`);
      if (fs.existsSync(synPath)) {
        try {
          const synData = JSON.parse(fs.readFileSync(synPath, 'utf-8'));
          const entries = Array.isArray(synData?.entries) ? synData.entries : [];
          const textAr: string[] = [];
          for (const entry of entries) {
            if (entry?.title_ar) textAr.push(String(entry.title_ar));
            const lines = Array.isArray(entry?.text_ar) ? entry.text_ar : [];
            for (const line of lines) textAr.push(String(line));
            textAr.push('');
          }
          if (textAr.length > 0) {
            data.synaxarium = [
              {
                title_ar: 'السنكسار',
                intonation: null,
                conclusion: null,
                text_ar: textAr,
                text_co: [],
                text_ar_co: [],
              },
            ];
          }
        } catch {}
      }
    }

    return data;
  }

  private getLectionarySections(
    day: string | number,
    requiredSections: string[],
    variables: Record<string, unknown>
  ): Array<Record<string, unknown>> {
    const season = typeof variables.season === 'string' ? variables.season : undefined;
    const data = this.getLectionary(day, season);
    if (!data) return [];

    const result: Array<Record<string, unknown>> = [];

    for (const sectionKey of requiredSections) {
      const items = data[sectionKey];
      if (!Array.isArray(items)) continue;

      for (const item of items) {
        const content = [
          {
            speaker: '',
            text_ar: item.text_ar ?? [],
            text_ar_co: item.text_ar_co ?? [],
            text_co: item.text_co ?? [],
          },
        ];

        result.push({
          title: item.title_ar ?? sectionKey,
          style: data.style ?? 1,
          has_alternatives: false,
          intonation: item.intonation ?? null,
          conclusion: item.conclusion ?? null,
          content,
        });
      }
    }

    return result;
  }


  /** The file that holds a piece: the pieces index maps its code to its name. */
  private pieceRef(code: string): { file: string; entry?: string } {
    // A reference may name one entry of a multi-entry piece: "<file>#<entry>".
    const [input, inputEntry] = code.split('#');
    if (!this.pieceFiles) {
      const indexPath = path.join(this.contentDir, 'pieces', 'index.json');
      this.pieceFiles = fs.existsSync(indexPath)
        ? (JSON.parse(fs.readFileSync(indexPath, 'utf-8')) as Record<string, string>)
        : {};
    }
    // A reference can be a code, an order id, a config value or a psalmody path.
    const stem = input.replace(/\.json$/, '').split('/').pop() ?? input;
    const value = this.pieceFiles[input]
      ?? this.pieceFiles[input.replace(/\.json$/, '')]
      ?? this.pieceFiles[stem]
      ?? `${input}.json`;
    const [file, entryFromIndex] = value.split('#');
    return { file, entry: inputEntry ?? entryFromIndex };
  }

  private piecePath(code: string): string {
    return path.join(this.contentDir, 'pieces', this.pieceRef(code).file);
  }

  /**
   * One piece, or one named entry of a piece.
   *
   * A piece that holds several entries (`entries`) is read whole when the
   * reference names no entry, and read as that entry when it does. The entry
   * inherits the piece's code and anything it does not set itself, so a caller
   * always receives the same shape it receives for a single-entry piece.
   */
  private readPiece(reference: string): Record<string, unknown> | null {
    const { file, entry: entryName } = this.pieceRef(reference);
    const p = path.join(this.contentDir, 'pieces', file);
    if (!fs.existsSync(p)) return null;
    const piece = JSON.parse(fs.readFileSync(p, 'utf-8')) as Record<string, unknown>;
    if (!entryName) return piece;
    const entries = piece.entries as Record<string, Record<string, unknown>> | undefined;
    const entry = entries?.[entryName];
    if (!entry) return null;
    return {
      code: piece.code,
      style: piece.style,
      speaker: piece.speaker,
      intonation: piece.intonation,
      conclusion: piece.conclusion,
      ...entry,
      title: entry.title ?? entryName,
    };
  }

  /**
   * One liturgy unit. Its text sits in the file itself, in the shape the content
   * owner specified: code, title, style and a content array.
   */
  private readLiturgyUnit(fileName: string): Record<string, unknown> | null {
    return this.readPiece(fileName);
  }

  public getLiturgy(data: LiturgyRequestData): Record<string, unknown> | null {
    this.ensureContentSeeded();
    const day = data.dayKey;
    const dayName = data.dayName;
    const season = data.season;

    const bishopPresent = ContentManager.hasPresentBishop(data);
    // The order comes from the order file; the built-in configs are only the fallback
    // for a tree that does not carry one yet.
    const orderSections = this.order()?.seasons?.[season]?.sections as Record<string, unknown> | undefined;
    const fileConfigs = this.liturgyConfigService.getConfig(
      season, dayName, bishopPresent, String(day),
      orderSections as never
    );

    const variables: Record<string, unknown> = { ...data };
    delete variables.dayKey;
    delete variables.dayName;
    delete variables.season;

    // The bishop's name is commemorated whether or not a name is configured;
    // an unset name renders as the book-style placeholder. When the diocesan
    // bishop has no name but a named visiting bishop is set, the visitor is the
    // one attending, so the texts carry his name and titles instead.
    let bishopName = typeof variables.bishopname === 'string' ? variables.bishopname.trim() : '';
    if (bishopName.length === 0 && Array.isArray(data.visiting_bishops)) {
      const visitor = data.visiting_bishops.find(
        (b) => b && typeof b === 'object' && typeof (b as Record<string, unknown>).name === 'string' && String((b as Record<string, unknown>).name).trim().length > 0
      ) as Record<string, unknown> | undefined;
      if (visitor) {
        bishopName = String(visitor.name).trim();
        if (typeof visitor.role === 'string') variables.bishoprole = visitor.role;
        if (typeof visitor.coRole === 'string') variables.bishopCoRole = visitor.coRole;
        if (typeof visitor.DefNoun === 'string') variables.DefNoun = visitor.DefNoun;
      }
    }
    variables.bishopname = bishopName.length > 0 ? bishopName : '(......)';

    // مقدمة القداس: شرائح العرض المصدر التي تسبق «مجدا و اكراما» (بدء قداس
    // الكلمة، تقديم الحمل، لحن أل القربان، آبيناف شوبي، الأرباع وختامها).
    const combinedData: Record<string, unknown> = this.prologueSections(data, variables);
    let counter = Object.keys(combinedData).length + 1;

    for (const [configKey, entry] of Object.entries(fileConfigs)) {
      // 1. Lectionary section
      if (typeof entry === 'object' && entry !== null && !Array.isArray(entry) && (entry as Record<string, unknown>).type === 'lectionary') {
        const sections = this.getLectionarySections(day, [configKey], variables);
        for (const section of sections) {
          const newKey = `${counter}_${configKey}`;
          combinedData[newKey] = section;
          counter++;
        }
        continue;
      }

      // 2. Alternatives
      if (Array.isArray(entry)) {
        const alternativesArr: Array<Record<string, unknown>> = [];
        let mainTitle = '';
        let mainStyle = 1;
        const missingAlts: string[] = [];

        for (const altConfig of entry) {
          const fileName = altConfig.file;
          const label = altConfig.label;

          const loaded = this.readLiturgyUnit(String(fileName));
          if (!loaded || loaded.missing) missingAlts.push(String(fileName));
          if (loaded && !loaded.missing) {
            try {
              const fileContent = loaded;
              if (!phpEmpty(fileContent)) {
                const processedContent = this.replaceVariables(fileContent.content ?? [], variables);
                const altData = {
                  label,
                  title: (fileContent.title as string) ?? '',
                  style: (fileContent.style as number) ?? 1,
                  content: processedContent ?? [],
                };
                alternativesArr.push(altData);

                if (phpEmpty(mainTitle)) {
                  mainTitle = altData.title;
                  mainStyle = altData.style;
                }
              }
            } catch {}
          }
        }

        if (missingAlts.length > 0) {
          console.warn(`[liturgy] missing content file(s) for "${configKey}": ${missingAlts.join(', ')}`);
        }
        if (alternativesArr.length === 0 && missingAlts.length > 0) {
          combinedData[`${counter}_${configKey}`] = this.missingPlaceholder(configKey, missingAlts);
          counter++;
        }
        if (alternativesArr.length > 0) {
          const newKey = `${counter}_${configKey}`;
          combinedData[newKey] = {
            title: mainTitle,
            style: mainStyle,
            has_alternatives: true,
            active_index: 0,
            alternatives: alternativesArr,
          };
          counter++;
        }
        continue;
      }

      // 3. Single file
      if (typeof entry === 'string') {
        const fileName = entry;
        const loaded = this.readLiturgyUnit(String(fileName));

        if (loaded && !loaded.missing) {
          try {
            const fileContent = loaded;
            if (!phpEmpty(fileContent)) {
              const processedContent = this.replaceVariables(fileContent.content ?? [], variables);
              const slug = (fileContent.code as string) ?? configKey;
              const newKey = `${counter}_${slug}`;

              combinedData[newKey] = {
                title: (fileContent.title as string) ?? '',
                style: (fileContent.style as number) ?? 1,
                has_alternatives: false,
                content: processedContent ?? [],
              };
              counter++;
            }
          } catch {}
        } else {
          console.warn(`[liturgy] missing content file for "${configKey}": ${fileName}`);
          combinedData[`${counter}_${configKey}`] = this.missingPlaceholder(configKey, [String(fileName)]);
          counter++;
        }
      }
    }

    return Object.keys(combinedData).length > 0 ? combinedData : null;
  }

  /**
   * مقدمة القداس كما وردت في العرض المصدر: كل وحدة تُقرأ من
   * resources/content/liturgy/prologue، وتُعاد بمفاتيح قبل باقي أقسام القداس.
   */
  private prologueSections(data: LiturgyRequestData, variables: Record<string, unknown>): Record<string, unknown> {
    const fromOrder = this.order()?.prologues;
    const index = Array.isArray(fromOrder) && fromOrder.length > 0
      ? ({ schemaVersion: '1', prologues: fromOrder } as never)
      : this.getPrologueIndex();
    if (!index) return {};
    const resolution = this.serviceConfigService.prologue(index, ContentManager.dayContext(data));
    if (!resolution.entry) return {};

    const out: Record<string, unknown> = {};
    let position = 1;
    // The mass opens with the Agpeya hours the day calls for: الأحد ثالثة وسادسة,
    // وكل يوم آخر ثالثة وسادسة وتاسعة. The order says so; the hours are the pieces.
    const hours = (resolution.entry as { hours?: string }).hours;
    if (hours) {
      const agpeya = this.getAgpeyaIndex();
      const hourId = data.dayName === 'الأحد' ? 'liturgy-3-6' : 'liturgy-3-6-9';
      const hour = agpeya?.hours.find((entry) => entry.id === hourId);
      if (hour) {
        const sections = this.readServiceUnits('agpeya', hour.files) ?? {};
        for (const section of Object.values(sections)) {
          out[`0_${position}_hours`] = section;
          position++;
        }
      }
    }
    for (const rel of resolution.entry.files) {
      const fileContent = this.readPiece(rel);
      if (!fileContent) {
        out[`0_${position}_missing`] = this.missingPlaceholder('liturgy/prologue', [rel]);
        position++;
        continue;
      }
      try {
        const slug = typeof fileContent.code === 'string' ? fileContent.code : `prologue-${position}`;
        out[`0_${position}_${slug}`] = {
          title: fileContent.title ?? '',
          style: fileContent.style ?? 1,
          has_alternatives: false,
          intonation: fileContent.intonation ?? null,
          conclusion: fileContent.conclusion ?? null,
          content: this.replaceVariables(fileContent.content ?? [], variables),
        };
      } catch {
        out[`0_${position}_missing`] = this.missingPlaceholder('liturgy/prologue', [rel]);
      }
      position++;
    }
    return out;
  }

  private static dayContext(data: LiturgyRequestData): ServiceDayContext {
    const raw = String(data.dayKey ?? '');
    const match = raw.match(/^day-(\d{1,2})-(\d{1,2})$/);
    return {
      season: data.season,
      dayName: data.dayName,
      dayKey: raw,
      month: match ? Number(match[1]) : undefined,
      day: match ? Number(match[2]) : undefined,
    };
  }

  public getPrologueIndex(): PrologueIndex | null {
    this.ensureContentSeeded();
    const p = path.join(this.contentDir, 'liturgy', 'prologue', 'index.json');
    if (!fs.existsSync(p)) return null;
    try {
      return JSON.parse(fs.readFileSync(p, 'utf-8')) as PrologueIndex;
    } catch {
      return null;
    }
  }

  /** فهرس الأجبية كما هو مبني في resources/content/agpeya/index.json. */
  public getAgpeyaIndex(): AgpeyaIndex | null {
    this.ensureContentSeeded();
    const p = path.join(this.contentDir, 'agpeya', 'index.json');
    if (!fs.existsSync(p)) return null;
    try {
      return JSON.parse(fs.readFileSync(p, 'utf-8')) as AgpeyaIndex;
    } catch {
      return null;
    }
  }

  /** ساعة من الأجبية: وحداتها بترتيب العرض المصدر. */
  public getAgpeya(hourId: string): Record<string, unknown> | null {
    this.ensureContentSeeded();
    const index = this.getAgpeyaIndex();
    const hour = this.serviceConfigService.agpeyaHour(index, hourId);
    if (!hour) return null;
    return this.readServiceUnits('agpeya', hour.files);
  }

  /** فهرس خدمات رفع البخور (عشية وباكر). */
  public getIncenseIndex(): IncenseIndex | null {
    this.ensureContentSeeded();
    const p = path.join(this.contentDir, 'incense', 'index.json');
    if (!fs.existsSync(p)) return null;
    try {
      return JSON.parse(fs.readFileSync(p, 'utf-8')) as IncenseIndex;
    } catch {
      return null;
    }
  }

  /** خدمة رفع بخور واحدة بوحداتها بترتيب العرض المصدر. */
  public getIncense(serviceId: string, dateISO: string): Record<string, unknown> | null {
    this.ensureContentSeeded();
    const index = this.getIncenseIndex();
    const service = (index?.services ?? []).find(entry => entry.id === serviceId);
    if (!service) return null;
    const units = this.readServiceUnits('incense', service.files);
    if (!units) return null;
    // مزمور اليوم من القطمارس، قبل الإنجيل كما في الترتيب.
    const psalm = this.incensePsalm(service, dateISO);
    const gospel = this.incenseGospel(service, dateISO);
    return psalm || gospel ? ContentManager.withPsalmBeforeGospel(units, psalm, gospel) : units;
  }

  /** مزمور اليوم: المناسبة -> تاريخها القبطي -> يوم القطمارس -> مزموره. */
  /** يوم القطمارس الذي يخدم هذا التاريخ، أو null إن لم يوجد ملفه. */
  private lectionaryDay(dateISO: string): Record<string, unknown> | null {
    try {
      const resolver = new ReadingResolverService();
      const day = resolver.resolveForDate(new Date(dateISO));
      const rel = lectionaryPath(day.lectionaryRoute);
      if (!rel) return null;
      const file = path.join(this.contentDir, 'lectionary', rel);
      if (!fs.existsSync(file)) return null;
      return JSON.parse(fs.readFileSync(file, 'utf-8')) as Record<string, unknown>;
    } catch {
      return null;
    }
  }

  /** مزمور اليوم من القطمارس، بالتاريخ لا بالمناسبة. */
  private incensePsalm(service: { kind?: string }, dateISO: string): Record<string, unknown> | null {
    const day = this.lectionaryDay(dateISO);
    if (!day) return null;
    const kind = service.kind === 'vespers' ? 'vespers' : 'matins';
    const psalm = dayPsalm(day as never, kind);
    if (!psalm) return null;
    return {
      title: psalm.title_ar ?? (kind === 'vespers' ? 'مزمور عشية' : 'مزمور باكر'),
      style: 1,
      has_alternatives: false,
      intonation: null,
      conclusion: null,
      reference: psalm.reference ?? '',
      content: [{
        speaker: null,
        text_ar: psalm.text_ar ?? [],
        text_ar_co: psalm.text_ar_co ?? [],
        text_co: psalm.text_co ?? [],
      }],
    };
  }

  /** إنجيل اليوم من القطمارس: وحدة «الإنجيل» عنوانٌ فقط، والقراءة تأتي بالتاريخ. */
  private incenseGospel(service: { kind?: string }, dateISO: string): Record<string, unknown> | null {
    const day = this.lectionaryDay(dateISO);
    if (!day) return null;
    const kind = service.kind === 'vespers' ? 'vespers' : 'matins';
    const parts = (day.parts ?? {}) as Record<string, unknown>;
    const reading = parts[`${kind}_gospel`];
    const entry = Array.isArray(reading) ? reading[0] as Record<string, unknown> : null;
    if (!entry) return null;
    return {
      title: entry.title_ar ?? 'الإنجيل',
      style: 1,
      has_alternatives: false,
      intonation: entry.intonation ?? null,
      conclusion: entry.conclusion ?? null,
      reference: entry.reference ?? '',
      content: [{
        speaker: null,
        text_ar: entry.text_ar ?? [],
        text_ar_co: entry.text_ar_co ?? [],
        text_co: entry.text_co ?? [],
      }],
    };
  }

  private static withPsalmBeforeGospel(
    units: Record<string, unknown>,
    psalm: Record<string, unknown> | null,
    gospel: Record<string, unknown> | null,
  ): Record<string, unknown> {
    const out: Record<string, unknown> = {};
    let placed = false;
    let counter = 1;
    for (const section of Object.values(units)) {
      const title = String((section as { title?: string }).title ?? '');
      if (/الإنجيل|الأنجيل|الانجيل/.test(title)) {
        if (!placed && psalm) {
          out[`${counter}_day_psalm`] = psalm;
          counter++;
        }
        placed = true;
        out[`${counter}_${counter}`] = gospel ?? section;
        counter++;
        continue;
      }
      out[`${counter}_${counter}`] = section;
      counter++;
    }
    if (!placed && psalm) out[`${counter}_day_psalm`] = psalm;
    return out;
  }

  /** قراءة وحدات خدمة (أجبية أو رفع بخور) وردّها بنفس شكل getPsalmody. */
  private readServiceUnits(category: 'agpeya' | 'incense', files: string[]): Record<string, unknown> | null {
    const combined: Record<string, unknown> = {};
    let counter = 1;
    for (const rel of files) {
      let fileContent: Record<string, unknown> | null;
      try {
        fileContent = this.readPiece(rel);
      } catch {
        fileContent = null;
      }
      if (!fileContent) {
        combined[`${counter}_missing`] = this.missingPlaceholder(category, [rel]);
        counter++;
        continue;
      }
      const code = typeof fileContent.code === 'string' ? fileContent.code : `${category}-${counter}`;
      combined[`${counter}_${code}`] = {
        title: typeof fileContent.title === 'string' ? fileContent.title : '',
        style: typeof fileContent.style === 'number' ? fileContent.style : 1,
        has_alternatives: false,
        intonation: fileContent.intonation ?? null,
        conclusion: fileContent.conclusion ?? null,
        source: fileContent.source ?? null,
        content: Array.isArray(fileContent.content) ? fileContent.content : [],
      };
      counter++;
    }
    return Object.keys(combined).length > 0 ? combined : null;
  }

  /**
   * فهرس التسبحة كما هو مبني في resources/content/psalmody/index.json.
   * يحمل ترتيب كل كتاب (عشية، نصف الليل، الأيام، الدفنار، باكر) كما ورد في العرض المصدر.
   */
  public getPsalmodyIndex(): PsalmodyIndex | null {
    this.ensureContentSeeded();
    const p = path.join(this.contentDir, 'psalmody', 'index.json');
    if (!fs.existsSync(p)) return null;
    try {
      return JSON.parse(fs.readFileSync(p, 'utf-8')) as PsalmodyIndex;
    } catch {
      return null;
    }
  }

  /**
   * التسبحة ليوم واحد: عشية، ثم نصف الليل، ثم تسبحة اليوم (وفيها موضع الدفنار
   * الذي يشير إليه فهرس المصدر)، ثم دفنار اليوم القبطي، ثم ذكصولوجية باكر.
   * كل وحدة تُقرأ كما هي من ملفها، ونصّها منقول من العرض المصدر بلا تعديل.
   */
  public getPsalmody(selection: PsalmodySelection): Record<string, unknown> | null {
    this.ensureContentSeeded();
    const index = this.getPsalmodyIndex();
    if (!index) return null;

    const plan = this.psalmodyConfigService.plan(index, selection);
    const combinedData: Record<string, unknown> = {};
    let counter = 1;

    for (const entry of plan.entries) {
      let fileContent: Record<string, unknown> | null = null;
      try {
        fileContent = this.readPiece(entry.path);
      } catch {
        fileContent = null;
      }
      if (!fileContent) {
        combinedData[`${counter}_missing`] = this.missingPlaceholder('psalmody', [entry.path]);
        counter++;
        continue;
      }
      const code = typeof fileContent.code === 'string' ? fileContent.code : `psalmody-${counter}`;
      // The label belongs to the slot: one text can appear under two day labels.
      const slotLabel = entry.label_ar;
      const title = typeof slotLabel === 'string' && slotLabel.trim()
        ? slotLabel
        : typeof fileContent.section_label === 'string'
          ? fileContent.section_label
          : typeof fileContent.title === 'string' ? fileContent.title : '';
      combinedData[`${counter}_${code}`] = {
        title,
        style: typeof fileContent.style === 'number' ? fileContent.style : 1,
        has_alternatives: false,
        intonation: fileContent.intonation ?? null,
        conclusion: fileContent.conclusion ?? null,
        book: fileContent.book ?? '',
        deck_label: fileContent.deck_label ?? '',
        source: fileContent.source ?? null,
        content: Array.isArray(fileContent.content) ? fileContent.content : [],
      };
      counter++;
    }

    for (const miss of plan.missing) {
      combinedData[`${counter}_missing`] = {
        title: `[ناقص] ${miss.label_ar}`,
        style: 1,
        has_alternatives: false,
        missing: true,
        content: [{
          speaker: null,
          text_ar: [`[ناقص: ${miss.reason} — ${miss.label_ar}]`],
          text_ar_co: [],
          text_co: [],
        }],
      };
      counter++;
    }

    return Object.keys(combinedData).length > 0 ? combinedData : null;
  }

  /**
   * Visible marker for a configured part whose content file does not exist.
   * It carries no liturgical text, only a notice, so a gap is never silent.
   */
  private missingPlaceholder(configKey: string, files: string[]): Record<string, unknown> {
    return {
      title: `[ناقص] ${configKey}`,
      style: 1,
      has_alternatives: false,
      missing: true,
      content: [{ speaker: null, text_ar: [`[ناقص: الملف غير موجود — ${files.join(' / ')}]`], text_ar_co: [], text_co: [] }],
    };
  }

  /**
   * A bishop counts as present when the diocesan bishop's name or any visiting
   * bishop's name is set in Settings. An empty name means no bishop is present.
   */
  private static hasPresentBishop(data: LiturgyRequestData): boolean {
    const names: unknown[] = [];
    if (data.diocesan_bishop && typeof data.diocesan_bishop === 'object') {
      names.push((data.diocesan_bishop as Record<string, unknown>).name);
    }
    names.push(data.bishopname);
    if (Array.isArray(data.visiting_bishops)) {
      for (const b of data.visiting_bishops) {
        if (b && typeof b === 'object') names.push((b as Record<string, unknown>).name);
      }
    }
    return names.some((n) => typeof n === 'string' && n.trim().length > 0);
  }

  private replaceVariables(content: unknown, variables: Record<string, unknown>): unknown {
    if (Array.isArray(content)) {
      return content.map((item) => this.replaceVariables(item, variables));
    }
    if (typeof content === 'object' && content !== null) {
      const obj: Record<string, unknown> = {};
      for (const [k, v] of Object.entries(content)) {
        obj[k] = this.replaceVariables(v, variables);
      }
      return obj;
    }
    if (typeof content === 'string') {
      let str = content;
      for (const [key, value] of Object.entries(variables)) {
        if (value !== undefined && value !== null && ['string', 'number', 'boolean'].includes(typeof value)) {
          str = str.replaceAll(`$${key}`, () => phpScalarString(value as string | number | boolean));
        }
      }
      return str;
    }
    return content;
  }

  public search(query: string, type: 'all' | 'liturgy' | 'lectionary' | 'synaxarium' = 'all', limit = 60): SearchResultItem[] {
    this.ensureContentSeeded();
    if (!query || query.trim().length < 2) return [];
    return this.searchService.search(
      query,
      type,
      {
        getLiturgyFiles: () => this.readCategoryFiles('pieces'),
        getLectionaryFiles: () => this.readCategoryFiles('lectionary'),
        getSynaxariumFiles: () => this.readCategoryFiles('synaxarium'),
      },
      limit
    );
  }

  private readCategoryFiles(subDir: string): Array<{ filename: string; content: any }> {
    const baseDir = path.join(this.contentDir, subDir);
    if (!fs.existsSync(baseDir)) return [];
    const list: Array<{ filename: string; content: any }> = [];

    const walk = (dir: string, relParts: string[]) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        if (entry.name.startsWith('.')) continue;
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) {
          walk(full, [...relParts, entry.name]);
        } else if (entry.name.endsWith('.json')) {
          try {
            const rawText = fs.readFileSync(full, 'utf-8');
            let content = JSON.parse(rawText);
            if (!content) continue;
            // New lectionary day files wrap sections in "parts": unwrap for search.
            if (content.parts && typeof content.parts === 'object') {
              content = { ...content.parts };
            }
            // New synaxarium files hold "entries": synthesize a flat content string.
            if (Array.isArray(content.entries)) {
              const joined = content.entries
                .map((e: any) => `${e?.title_ar ?? ''}\n${(e?.text_ar ?? []).join('\n')}`)
                .join('\n\n');
              // Keep the Coptic date so a search result can say which day the story belongs to.
              content = { content: joined, coptic_month: content.coptic_month, coptic_day: content.coptic_day };
            }
            const key = [...relParts, entry.name.replace(/\.json$/, '')].join('-');
            list.push({ filename: key, content });
          } catch {}
        }
      }
    };

    walk(baseDir, []);
    return list;
  }
}
