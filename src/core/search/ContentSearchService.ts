import { ReadingLineAssembler, ReadingItem } from '../presentation/ReadingLineAssembler';
import { CopticDateService } from '../calendar/CopticDateService';

export interface SearchResultItem {
  source: 'liturgy' | 'lectionary' | 'synaxarium';
  file: string;
  label: string;
  slide: Record<string, unknown>;
}

export interface SearchDataProvider {
  getLiturgyFiles(): Array<{ filename: string; content: any }>;
  getLectionaryFiles(): Array<{ filename: string; content: any }>;
  getSynaxariumFiles(): Array<{ filename: string; content: any }>;
}

export class ContentSearchService {
  private copticDateService: CopticDateService;

  constructor(copticDateService?: CopticDateService) {
    this.copticDateService = copticDateService ?? new CopticDateService();
  }

  public search(
    query: string,
    type: 'all' | 'liturgy' | 'lectionary' | 'synaxarium',
    provider: SearchDataProvider,
    limit = 60
  ): SearchResultItem[] {
    if (!query || query.trim().length < 2) return [];

    const normalizedQuery = this.normalizeArabic(query);
    if (!normalizedQuery) return [];

    const results: SearchResultItem[] = [];

    if (type === 'all' || type === 'liturgy') {
      this.searchLiturgy(normalizedQuery, provider, results, limit);
      if (results.length >= limit) return results;
    }

    if (type === 'all' || type === 'lectionary') {
      this.searchLectionary(normalizedQuery, provider, results, limit);
      if (results.length >= limit) return results;
    }

    if (type === 'all' || type === 'synaxarium') {
      this.searchSynaxarium(normalizedQuery, provider, results, limit);
      if (results.length >= limit) return results;
    }

    return results;
  }

  private searchLiturgy(
    query: string,
    provider: SearchDataProvider,
    results: SearchResultItem[],
    limit: number
  ): void {
    const files = provider.getLiturgyFiles();
    for (const { filename, content } of files) {
      if (results.length >= limit) return;
      if (!content || !Array.isArray(content.content)) continue;

      const title = content.title || filename;
      const slug = content.code || filename.replace(/\.json$/, '');
      const dayKey = filename.replace(/\.json$/, '');
      // ملفات التسبحة تحمل book؛ تُعرض بعنوانها الكامل بدل «قداس —».
      const label = content.book
        ? `تسبحة — ${content.section_label || title}`
        : `قداس — ${title}`;

      content.content.forEach((part: ReadingItem, idx: number) => {
        if (results.length >= limit) return;
        const lines = ReadingLineAssembler.buildLines(part);
        if (lines.length === 0) return;
        if (!this.linesMatch(lines, query)) return;

        const hasCoptic = ReadingLineAssembler.readingHasCoptic(lines);
        results.push({
          source: 'liturgy',
          file: filename,
          label,
          slide: {
            id: `global-liturgy-${slug}-part-${idx + 1}`,
            day_key: dayKey,
            section_code: slug,
            section_name: title,
            title,
            intonation: null,
            conclusion: null,
            lines,
            has_coptic: hasCoptic,
          },
        });
      });
    }
  }

  private normalizeLectionarySectionItems(items: unknown[]): Array<Record<string, unknown>> {
    if (items.length === 0) return [];

    // Handle string-based sections (e.g., ["Title", "line1", "line2"])
    if (typeof items[0] === 'string') {
      const title = items[0] as string;
      const body = items.slice(1) as string[];

      return [
        {
          title_ar: title,
          intonation: null,
          conclusion: null,
          text_ar: body,
          text_co: [],
          text_ar_co: [],
        },
      ];
    }

    // Handle array-based sections
    const out: Array<Record<string, unknown>> = [];
    for (const item of items) {
      if (typeof item === 'object' && item !== null && 'text_ar' in item) {
        out.push(item as Record<string, unknown>);
      }
    }
    return out;
  }

  private searchLectionary(
    query: string,
    provider: SearchDataProvider,
    results: SearchResultItem[],
    limit: number
  ): void {
    const files = provider.getLectionaryFiles();
    for (const { filename, content } of files) {
      if (results.length >= limit) return;
      if (!content) continue;

      const copticDate = content.Day ?? '';
      const dayKey = filename.replace(/\.json$/, '');

      for (const [sectionKey, rawItems] of Object.entries(content)) {
        if (['Day', 'style', 'seasonLabel', 'synaxarium'].includes(sectionKey) || !Array.isArray(rawItems)) continue;

        const items = this.normalizeLectionarySectionItems(rawItems);
        for (let idx = 0; idx < items.length; idx++) {
          if (results.length >= limit) return;
          const item = items[idx] as ReadingItem;
          const lines = ReadingLineAssembler.buildLines(item);
          if (lines.length === 0) continue;

          const readingTitle = typeof item.title_ar === 'string' ? item.title_ar : String(sectionKey);
          if (!this.linesMatch(lines, query)) continue;

          const hasCoptic = ReadingLineAssembler.readingHasCoptic(lines);

          results.push({
            source: 'lectionary',
            file: filename,
            label: `قطمارس — ${copticDate} — ${readingTitle}`,
            slide: {
              id: `global-lectionary-${dayKey}-${sectionKey}-${idx + 1}`,
              day_key: dayKey,
              section_code: sectionKey,
              section_name: sectionKey,
              title: readingTitle,
              intonation: item.intonation ?? null,
              conclusion: item.conclusion ?? null,
              lines,
              has_coptic: hasCoptic,
            },
          });
        }
      }
    }
  }

  private searchSynaxarium(
    query: string,
    provider: SearchDataProvider,
    results: SearchResultItem[],
    limit: number
  ): void {
    // Current files are { coptic_month, coptic_day, entries: [{ title_ar, html }] };
    // older drops stored a single text body in `content`.
    const days = provider.getSynaxariumFiles().map(({ filename, content }) => {
      const month = Number(content?.coptic_month);
      const day = Number(content?.coptic_day);
      const indexed = Number.isInteger(month) && Number.isInteger(day) && month >= 1 && month <= 13 && day >= 1 && day <= 30;
      const entries: Array<{ title_ar?: string; html?: string }> = Array.isArray(content?.entries) ? content.entries : [];
      const legacy = typeof content?.content === 'string' ? content.content : '';
      return {
        filename,
        dayKey: indexed ? String((month - 1) * 30 + day) : filename.replace(/\.json$/, ''),
        formattedDate: indexed
          ? `اليوم ${this.copticDateService.getDayWord(day)} من شهر ${this.copticDateService.getMonthName(month)}`
          : this.copticDateService.formatSearchLabel(content?.coptic_date ?? '', 'verbal'),
        entries: entries.length
          ? entries.map(entry => ({ title: entry?.title_ar ?? '', body: this.synaxariumText(entry?.html ?? '') }))
          : legacy.trim() ? [{ title: '', body: legacy }] : [],
      };
    });

    // Liturgical day order: the folder layout sorts lexicographically ("1", "10", "2").
    days.sort((a, b) => Number(a.dayKey) - Number(b.dayKey) || a.filename.localeCompare(b.filename));

    for (const day of days) {
      for (const entry of day.entries) {
        if (results.length >= limit) return;
        const textContent = `${entry.title}\n${entry.body}`.trim();
        if (!textContent) continue;
        if (!this.normalizeArabic(textContent).includes(query)) continue;

        const textLines = textContent.split('\n').map(line => line.trim()).filter(Boolean);
        const firstLine = textLines[0] ?? '';
        const cleanTitle = (entry.title || firstLine)
          .replace(/^\d+[\s.\-–—]*/, '')
          .replace(/^السنكسار[\s\-–—]*/, '')
          .replace(/^اليوم[\s\d/\-–—]*/, '')
          .trim();

        results.push({
          source: 'synaxarium',
          file: `${String(day.dayKey).padStart(3, '0')}.json`,
          label: `السنكسار — ${day.formattedDate}${cleanTitle ? ' — ' + cleanTitle : ''}`,
          slide: {
            id: `global-synaxarium-${day.dayKey}`,
            day_key: day.dayKey,
            section_code: 'synaxarium',
            section_name: 'السنكسار',
            title: cleanTitle || 'السنكسار',
            intonation: day.formattedDate,
            conclusion: null,
            lines: textLines.map((text, i) => ({ id: i, lang_type: 'arabic' as const, text, speaker: null })),
            has_coptic: false,
          },
        });
      }
    }
  }

  /** Synaxarium stories are HTML paragraphs; one line per paragraph keeps the slide readable. */
  private synaxariumText(html: string): string {
    return String(html)
      .replace(/<\/p>|<br\s*\/?>/gi, '\n')
      .replace(/<[^>]*>/g, ' ')
      .replace(/&nbsp;/g, ' ')
      .replace(/&amp;/g, '&')
      .replace(/[ \t]+/g, ' ')
      .split('\n')
      .map(line => line.trim())
      .filter(Boolean)
      .join('\n');
  }

  private linesMatch(lines: Array<{ text: string }>, query: string): boolean {
    return lines.some((l) => this.normalizeArabic(l.text).includes(query));
  }

  private normalizeArabic(value: string): string {
    return value
      .replace(/\u0640|[\u064b-\u065f]|\u0670/gu, '')
      .replace(/أ|إ|آ/gu, 'ا')
      .replace(/ؤ/gu, 'و')
      .replace(/ئ/gu, 'ي')
      .replace(/ة/gu, 'ه')
      .replace(/ى/gu, 'ي')
      .toLocaleLowerCase('ar');
  }
}
