// ============================================================
// electron/contentManager.ts
// 1) Replace the ENTIRE existing method:
//      public getLectionary(day: string | number, season?: string): Record<string, unknown> | null {
//      ...down to its closing brace, right before:
//      private getLectionarySections(
//    with this:
// ============================================================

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
      // Sundays of a Coptic month. 5th-Sunday fallback: months without a
      // proper 5th-Sunday file (هاتور/برمهات/بؤونة) reuse the 4th Sunday.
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

// ============================================================
// 2) Replace the ENTIRE existing method:
//      private readCategoryFiles(subDir: string): Array<{ filename: string; content: any }> {
//    with this (recursive walk so search covers days/ sundays/ ... ;
//    filenames become dash-keys like "days-4-15" / "sundays-4-2" which
//    getLectionary above resolves directly):
// ============================================================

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
              content = { content: joined };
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
