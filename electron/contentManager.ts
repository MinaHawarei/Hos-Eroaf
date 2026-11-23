import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { LiturgyConfigService } from '../src/core/liturgy/LiturgyConfigService';
import { CopticDateService } from '../src/core/calendar/CopticDateService';
import { ContentSearchService, SearchResultItem } from '../src/core/search/ContentSearchService';
import { LiturgyRequestData } from '../src/types/liturgy';

const moduleDirname = path.dirname(fileURLToPath(import.meta.url));

export type { SearchResultItem, LiturgyRequestData };

function validateRowUnitContent(content: unknown): void {
  if (!content || typeof content !== 'object' || (content as { schemaVersion?: unknown }).schemaVersion !== '2.0.0') return;
  const unit = content as { id?: unknown; family?: unknown; type?: unknown; titles?: unknown; content?: unknown };
  if (typeof unit.id !== 'string' || typeof unit.family !== 'string' || typeof unit.type !== 'string'
      || !unit.titles || !Array.isArray(unit.content)) {
    throw new Error('Invalid row-schema unit metadata.');
  }
  for (const [blockIndex, block] of unit.content.entries()) {
    if (!block || typeof block !== 'object' || !Array.isArray((block as { rows?: unknown }).rows)) {
      throw new Error(`Row-schema content block ${blockIndex + 1} must contain rows.`);
    }
    for (const [rowIndex, row] of (block as { rows: unknown[] }).rows.entries()) {
      if (!row || typeof row !== 'object' || typeof (row as { id?: unknown }).id !== 'string') {
        throw new Error(`Invalid row id in block ${blockIndex + 1}, row ${rowIndex + 1}.`);
      }
      const item = row as Record<string, unknown>;
      const flags = Array.isArray(item.flags) ? item.flags.filter((flag): flag is string => typeof flag === 'string') : [];
      const languages = ['co', 'arCo', 'ar'];
      if (!languages.some((language) => typeof item[language] === 'string' && item[language].length > 0)) {
        throw new Error(`Empty row in block ${blockIndex + 1}, row ${rowIndex + 1}.`);
      }
      for (const language of languages) {
        if (item[language] !== undefined && typeof item[language] !== 'string') {
          throw new Error(`Invalid ${language} value in block ${blockIndex + 1}, row ${rowIndex + 1}.`);
        }
      }
      const hasArabicInCoptic = typeof item.co === 'string' && /[\u0600-\u06FF]/u.test(item.co);
      const hasCopticInArabic = ['ar', 'arCo'].some((language) => typeof item[language] === 'string' && /[\u2C80-\u2CFF\u03E2-\u03EF]/u.test(item[language] as string));
      if ((hasArabicInCoptic || hasCopticInArabic) && !flags.includes('language-field-script-mismatch')) {
        throw new Error(`Script mismatch in block ${blockIndex + 1}, row ${rowIndex + 1} needs a quality flag.`);
      }
    }
  }
}

export interface ContentManifest {
  version: string;
  files: Record<string, { bundledHash: string; userModified: boolean }>;
}

const ALLOWED_CATEGORIES = new Set([
  'liturgy',
  'lectionary',
  'synaxarium',
  'hymns',
  'feasts',
  'readings',
  'readings_daily',
  'readings_sundays',
  'agpeya',
  'movable',
  'services',
  'sequences',
]);

export class ContentManager {
  private contentDir: string;
  private bundledDir: string;
  private liturgyConfigService = new LiturgyConfigService();
  private copticDateService = new CopticDateService();
  private searchService = new ContentSearchService(this.copticDateService);

  private manifest: ContentManifest = { version: '1.0.0', files: {} };

  constructor(customContentDir?: string, customBundledDir?: string) {
    if (customContentDir) {
      this.contentDir = customContentDir;
      this.bundledDir = customBundledDir ?? customContentDir;
      this.loadManifest();
      return;
    }

    const useStaging = process.env.USE_CONTENT_STAGING === '1' || process.env.USE_CONTENT_STAGING === 'true';
    if (useStaging) {
      const rowStagingDir = path.join(process.cwd(), 'content-staging', 'row-v2');
      const stagingDir = fs.existsSync(path.join(rowStagingDir, 'navigation_index.json'))
        ? rowStagingDir
        : path.join(process.cwd(), 'content-staging');
      this.contentDir = stagingDir;
      this.bundledDir = stagingDir;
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
        this.manifest = { version: '1.0.0', files: {} };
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
      return path.join(this.contentDir, 'lectionary', 'synaxarium');
    }
    return path.join(this.contentDir, category);
  }

  public getBundledCategoryBaseDir(category: string): string {
    if (category === 'synaxarium') {
      return path.join(this.bundledDir, 'lectionary', 'synaxarium');
    }
    return path.join(this.bundledDir, category);
  }

  public ensureContentSeeded(): void {
    if (!fs.existsSync(this.contentDir)) {
      fs.mkdirSync(this.contentDir, { recursive: true });
    }

    if (!fs.existsSync(this.bundledDir)) return;

    this.loadManifest();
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

          if (!manifestEntry || userHash === manifestEntry.bundledHash) {
            // User did not modify it. If bundled changed, safely update it!
            if (userHash !== bundledHash) {
              const temp = path.join(path.dirname(destPath), `.${entry.name}.update.${Date.now()}`);
              fs.copyFileSync(srcPath, temp);
              fs.renameSync(temp, destPath);
            }
            this.manifest.files[relKey] = { bundledHash, userModified: false };
          } else {
            // userHash !== previous bundledHash: user customized this file.
            // Keep user version and flag it as user-modified!
            this.manifest.files[relKey] = {
              bundledHash: manifestEntry.bundledHash,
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
    if (rel.startsWith('..') || path.isAbsolute(rel) || rel.includes(path.sep)) {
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

    const relKey = category === 'synaxarium' ? `lectionary/synaxarium/${filename}` : `${category}/${filename}`;
    const bundledHash = this.computeHash(bundledPath);
    this.manifest.files[relKey] = { bundledHash, userModified: false };
    this.saveManifest();

    return true;
  }

  public listFiles(): Record<string, Array<{ name: string; userModified: boolean }>> {
    this.ensureContentSeeded();
    const categories = [
      'liturgy',
      'lectionary',
      'synaxarium',
      'hymns',
      'feasts',
      'readings',
      'readings_daily',
      'readings_sundays',
      'agpeya',
      'movable',
      'services',
      'sequences',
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
            const relKey = cat === 'synaxarium' ? `lectionary/synaxarium/${name}` : `${cat}/${name}`;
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

  public getNavigationIndex(): Record<string, unknown> | null {
    const candidates = [
      path.join(this.contentDir, 'navigation_index.json'),
      path.join(this.bundledDir, 'navigation_index.json'),
      path.join(process.cwd(), 'content-staging', 'row-v2', 'navigation_index.json'),
      path.join(process.cwd(), 'content-staging', 'navigation_index.json'),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        try {
          return JSON.parse(fs.readFileSync(p, 'utf-8'));
        } catch {}
      }
    }
    return null;
  }

  public getUnitById(unitId: string): Record<string, unknown> | null {
    if (!unitId || typeof unitId !== 'string' || unitId.includes('..') || unitId.includes('/') || unitId.includes('\\')) {
      return null;
    }
    const filename = unitId.endsWith('.json') ? unitId : `${unitId}.json`;
    const searchDirs = [
      this.contentDir,
      this.bundledDir,
      path.join(process.cwd(), 'content-staging', 'row-v2'),
      path.join(process.cwd(), 'content-staging'),
    ];
    const subDirs = [
      'liturgy',
      'lectionary',
      'synaxarium',
      'hymns',
      'feasts',
      'readings',
      'readings_daily',
      'readings_sundays',
      'agpeya',
      'movable',
      'services',
      '',
    ];
    for (const base of searchDirs) {
      for (const sub of subDirs) {
        const full = path.join(base, sub, filename);
        if (fs.existsSync(full)) {
          try {
            return JSON.parse(fs.readFileSync(full, 'utf-8'));
          } catch {}
        }
      }
    }
    return null;
  }

  public getSequence(sequenceId: string): Record<string, unknown> | null {
    if (!sequenceId || typeof sequenceId !== 'string' || sequenceId.includes('..') || sequenceId.includes('/') || sequenceId.includes('\\')) {
      return null;
    }
    const fname = sequenceId.endsWith('.json') ? sequenceId : `${sequenceId}.json`;
    const candidates = [
      path.join(this.contentDir, 'sequences', fname),
      path.join(this.bundledDir, 'sequences', fname),
      path.join(process.cwd(), 'content-staging', 'sequences', fname),
      path.join(this.contentDir, fname),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        try {
          return JSON.parse(fs.readFileSync(p, 'utf-8'));
        } catch {}
      }
    }
    return null;
  }

  public listSequences(): string[] {
    const dir = path.join(this.contentDir, 'sequences');
    const stagingSeq = path.join(process.cwd(), 'content-staging', 'sequences');
    const targetDir = fs.existsSync(dir) ? dir : (fs.existsSync(stagingSeq) ? stagingSeq : null);
    if (!targetDir) return [];
    try {
      return fs.readdirSync(targetDir)
        .filter((f) => f.endsWith('.json') && f !== 'placeholders.json' && !f.startsWith('.'))
        .map((f) => f.replace(/\.json$/, ''));
    } catch {
      return [];
    }
  }

  public getPlaceholdersReport(): Record<string, unknown> | null {
    const candidates = [
      path.join(this.contentDir, 'sequences', 'placeholders.json'),
      path.join(this.bundledDir, 'sequences', 'placeholders.json'),
      path.join(process.cwd(), 'content-staging', 'sequences', 'placeholders.json'),
    ];
    for (const p of candidates) {
      if (fs.existsSync(p)) {
        try {
          return JSON.parse(fs.readFileSync(p, 'utf-8'));
        } catch {}
      }
    }
    return null;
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
      const parsed = JSON.parse(content);
      validateRowUnitContent(parsed);
      jsonString = content;
    } else {
      validateRowUnitContent(content);
      jsonString = JSON.stringify(content, null, 2);
    }

    const dir = path.dirname(filePath);
    const tempPath = path.join(dir, `.${safeName}.tmp.${process.pid}.${Date.now()}`);
    fs.writeFileSync(tempPath, jsonString, 'utf-8');
    fs.renameSync(tempPath, filePath);

    const relKey = category === 'synaxarium' ? `lectionary/synaxarium/${safeName}` : `${category}/${safeName}`;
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
      const parsed = JSON.parse(content);
      validateRowUnitContent(parsed);
      jsonString = content;
    } else {
      validateRowUnitContent(content);
      jsonString = JSON.stringify(content, null, 2);
    }

    // Atomic write via temp file + rename
    const dir = path.dirname(filePath);
    const tempPath = path.join(dir, `.${filename}.tmp.${process.pid}.${Date.now()}`);
    fs.writeFileSync(tempPath, jsonString, 'utf-8');
    fs.renameSync(tempPath, filePath);

    const relKey = category === 'synaxarium' ? `lectionary/synaxarium/${filename}` : `${category}/${filename}`;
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
      const relKey = category === 'synaxarium' ? `lectionary/synaxarium/${filename}` : `${category}/${filename}`;
      delete this.manifest.files[relKey];
      this.saveManifest();
      return true;
    }
    return false;
  }

  public getLectionary(day: string | number, season?: string): Record<string, unknown> | null {
    this.ensureContentSeeded();
    const dayKey = String(day).padStart(3, '0');
    let data: Record<string, unknown> | null = null;

    if (season === 'holy_week') {
      const holyWeekFile = path.join(this.contentDir, 'lectionary', 'holy_week.json');
      const holyWeekDirFile = path.join(this.contentDir, 'lectionary', 'holy_week', `${dayKey}.json`);

      if (fs.existsSync(holyWeekFile)) {
        try {
          const allHolyWeek = JSON.parse(fs.readFileSync(holyWeekFile, 'utf-8'));
          if (allHolyWeek[day]) data = allHolyWeek[day];
          else if (allHolyWeek[dayKey]) data = allHolyWeek[dayKey];
        } catch {}
      } else if (fs.existsSync(holyWeekDirFile)) {
        try {
          data = JSON.parse(fs.readFileSync(holyWeekDirFile, 'utf-8'));
        } catch {}
      }
    }

    if (!data) {
      const p = path.join(this.contentDir, 'lectionary', `${dayKey}.json`);
      if (fs.existsSync(p)) {
        try {
          data = JSON.parse(fs.readFileSync(p, 'utf-8'));
        } catch {}
      }
    }

    if (!data) {
      // Check synaxarium fallback
      const synPath = path.join(this.contentDir, 'lectionary', 'synaxarium', `${dayKey}.json`);
      if (fs.existsSync(synPath)) {
        data = {
          Day: '',
          style: 1,
        };
      }
    }

    if (!data) return null;

    delete data.synaxarium;

    // Load separate Synaxarium file if not in pentecost or holy_week
    if (season !== 'pentecost' && season !== 'holy_week') {
      const synPath = path.join(this.contentDir, 'lectionary', 'synaxarium', `${dayKey}.json`);
      if (fs.existsSync(synPath)) {
        try {
          const synData = JSON.parse(fs.readFileSync(synPath, 'utf-8'));
          if (synData) {
            const textContent = synData.content ?? '';
            const textAr = textContent
              .split('\n')
              .map((s: string) => s.trim())
              .filter((s: string) => s.length > 0);
            const copticDate = synData.coptic_date ?? '';
            const formattedDate = this.copticDateService.formatSearchLabel(copticDate, 'verbal');

            data.synaxarium = [
              {
                title_ar: 'السنكسار',
                intonation: formattedDate,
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

  public getLiturgy(data: LiturgyRequestData): Record<string, unknown> | null {
    this.ensureContentSeeded();
    const day = data.dayKey;
    const dayName = data.dayName;
    const season = data.season;

    const fileConfigs = this.liturgyConfigService.getConfig(season, dayName);

    const variables: Record<string, unknown> = { ...data };
    delete variables.dayKey;
    delete variables.dayName;
    delete variables.season;

    const combinedData: Record<string, unknown> = {};
    let counter = 1;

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

        for (const altConfig of entry) {
          const fileName = altConfig.file;
          const label = altConfig.label;
          const p = path.join(this.contentDir, 'liturgy', `${fileName}.json`);

          if (fs.existsSync(p)) {
            try {
              const fileContent = JSON.parse(fs.readFileSync(p, 'utf-8'));
              if (fileContent) {
                const processedContent = this.replaceVariables(fileContent.content ?? [], variables);
                const altData = {
                  label,
                  title: fileContent.title ?? '',
                  style: fileContent.style ?? 1,
                  content: processedContent ?? [],
                };
                alternativesArr.push(altData);

                if (!mainTitle) {
                  mainTitle = altData.title;
                  mainStyle = altData.style;
                }
              }
            } catch {}
          }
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
        const p = path.join(this.contentDir, 'liturgy', `${fileName}.json`);

        if (fs.existsSync(p)) {
          try {
            const fileContent = JSON.parse(fs.readFileSync(p, 'utf-8'));
            if (fileContent) {
              const processedContent = this.replaceVariables(fileContent.content ?? [], variables);
              const slug = fileContent.code ?? configKey;
              const newKey = `${counter}_${slug}`;

              combinedData[newKey] = {
                title: fileContent.title ?? '',
                style: fileContent.style ?? 1,
                has_alternatives: false,
                content: processedContent ?? [],
              };
              counter++;
            }
          } catch {}
        }
      }
    }

    return Object.keys(combinedData).length > 0 ? combinedData : null;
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
        if (value !== undefined && value !== null && typeof value !== 'object') {
          str = str.replaceAll(`$${key}`, String(value));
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
        getLiturgyFiles: () => this.readCategoryFiles('liturgy'),
        getLectionaryFiles: () => this.readCategoryFiles('lectionary'),
        getSynaxariumFiles: () => this.readCategoryFiles('lectionary/synaxarium'),
      },
      limit
    );
  }

  private readCategoryFiles(subDir: string): Array<{ filename: string; content: any }> {
    const dir = path.join(this.contentDir, subDir);
    if (!fs.existsSync(dir)) return [];
    const files = fs.readdirSync(dir).filter((f) => f.endsWith('.json'));
    const list: Array<{ filename: string; content: any }> = [];
    for (const filename of files) {
      try {
        const raw = fs.readFileSync(path.join(dir, filename), 'utf-8');
        const content = JSON.parse(raw);
        if (content) {
          list.push({ filename, content });
        }
      } catch {}
    }
    return list;
  }
}
