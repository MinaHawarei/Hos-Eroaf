/**
 * ترتيب التسبحة.
 *
 * الفهرس (resources/content/psalmody/index.json) يحمل ترتيب كل كتاب كما ورد في
 * العرض المصدر: عشية، نصف الليل، تسبحة الأيام (بحسب اليوم)، الدفنار، ثم ذكصولوجية
 * باكر. هذه الخدمة لا تؤلف ترتيبًا جديدًا؛ هي فقط تختار الوحدات المطلوبة لذلك
 * اليوم وتضع دفنار اليوم في موضعه الذي يشير إليه فهرس المصدر (وحدة «الدفنار»).
 */

export type PsalmodyRite = 'annual' | 'kiahk';

export interface PsalmodyUnitRef {
  path: string;
  slot?: 'difnar';
  /** The label this slot shows, which can differ from the piece's own title. */
  label_ar?: string;
}

export interface PsalmodyBook {
  label_ar: string;
  units: PsalmodyUnitRef[];
  /** A day book that already holds the whole night (vespers and midnight). */
  carries_whole_night?: boolean;
}

export type PsalmodyDayBook = PsalmodyBook;

export interface PsalmodyDifnarBook {
  label_ar: string;
  days: Record<string, PsalmodyUnitRef>;
}

export interface PsalmodyBooks {
  vespers?: PsalmodyBook;
  midnight?: PsalmodyBook;
  morning?: PsalmodyBook;
  occasions?: PsalmodyBook;
  days: Record<string, PsalmodyDayBook>;
  difnar: Record<string, PsalmodyDifnarBook>;
}

export interface PsalmodyIndex {
  schemaVersion: string;
  days: string[];
  months: Record<string, string>;
  rites: Record<PsalmodyRite, { label_ar: string; books: PsalmodyBooks }>;
}

export interface PsalmodySelection {
  rite: PsalmodyRite;
  /** 0 = الأحد … 6 = السبت */
  day: number;
  /** الشهر القبطي 1..13 لاختيار دفنار اليوم */
  month?: number;
  /** يوم الشهر القبطي 1..30 */
  dayOfMonth?: number;
  /** تضمين أبصاليات وذكصولوجيات الأعياد والمناسبات */
  includeOccasions?: boolean;
}

export interface PsalmodyMissing {
  label_ar: string;
  reason: string;
}

export interface PsalmodyPlan {
  rite: PsalmodyRite;
  entries: PsalmodyUnitRef[];
  missing: PsalmodyMissing[];
}

const EMPTY_BOOKS: PsalmodyBooks = { days: {}, difnar: {} };

export class PsalmodyConfigService {
  public getRiteLabel(index: PsalmodyIndex, rite: PsalmodyRite): string {
    return index.rites[rite]?.label_ar ?? rite;
  }

  public getDayLabel(index: PsalmodyIndex, day: number): string {
    return index.days?.[day] ?? String(day);
  }

  public getMonthLabel(index: PsalmodyIndex, month?: number): string {
    if (!month) return '';
    return index.months?.[String(month)] ?? String(month);
  }

  /**
   * الوحدات المطلوبة لذلك اليوم بترتيبها في المصدر.
   * إن غاب كتابٌ في الطقس المطلوب رجعنا إلى السنوي (ذكصولوجية باكر مشتركة).
   */
  public plan(index: PsalmodyIndex, selection: PsalmodySelection): PsalmodyPlan {
    const rite: PsalmodyRite = index.rites[selection.rite] ? selection.rite : 'annual';
    const own = index.rites[rite]?.books ?? EMPTY_BOOKS;
    const fallback = index.rites.annual?.books ?? EMPTY_BOOKS;
    const pick = (key: 'vespers' | 'midnight' | 'morning' | 'occasions') =>
      own[key] ?? fallback[key];

    const entries: PsalmodyUnitRef[] = [];
    const missing: PsalmodyMissing[] = [];

    const difnarUnit = this.pickDifnar(index, rite, selection);
    if (difnarUnit === null && selection.month && selection.dayOfMonth) {
      missing.push({
        label_ar: `الدفنار — ${this.getMonthLabel(index, selection.month)} ${selection.dayOfMonth}`,
        reason: 'لا توجد وحدة دفنار لهذا اليوم في مصدر المحتوى',
      });
    }

    const dayBook = own.days?.[String(selection.day)] ?? fallback.days?.[String(selection.day)];
    // كتاب اليوم قد يحمل الليلة كلها بنفسه: عرض السبت في كيهك فيه عشية السبت ونصف ليل السبت
    // (٨٦ وحدة). في هذه الحالة لا تُضاف عشية ونصف الليل العامّان قبله.
    // المصدر: الأنبا تكلا «١٩- التسبحة الكيهكية» (التسبحة الكيهكية = ترتيب السنة + إضافات
    // كيهكية، لا عشية ثانية)، ودليل دير الأنبا بيشوي «ليلة السبت: تسبحة السبت مع الترتيب
    // الكيهكي الخاص»، وأن الأصل توزيع التسابيح على أيام الأسبوع.
    const dayBookCarriesWholeNight = Boolean(dayBook && (dayBook.carries_whole_night
        || (dayBook.units.some((u) => u.path.includes('ashyh'))
            && dayBook.units.some((u) => u.path.includes('nsf-allyl')))));

    if (!dayBookCarriesWholeNight) {
      for (const key of ['vespers', 'midnight'] as const) {
        const book = pick(key);
        if (book) entries.push(...book.units);
      }
    }

    let difnarPlaced = false;
    if (dayBook) {
      for (const unit of dayBook.units) {
        entries.push(unit);
        if (unit.slot === 'difnar') {
          difnarPlaced = true;
          if (difnarUnit) entries.push(difnarUnit);
        }
      }
    } else {
      missing.push({
        label_ar: `تسبحة الأيام — ${this.getDayLabel(index, selection.day)}`,
        reason: 'لا يوجد عرض لتسبحة هذا اليوم في مصدر المحتوى',
      });
    }

    if (!difnarPlaced && difnarUnit) entries.push(difnarUnit);

    const morning = pick('morning');
    if (morning) entries.push(...morning.units);

    if (selection.includeOccasions) {
      const occasions = pick('occasions');
      if (occasions) entries.push(...occasions.units);
    }

    return { rite, entries, missing };
  }

  private pickDifnar(index: PsalmodyIndex, rite: PsalmodyRite, selection: PsalmodySelection): PsalmodyUnitRef | null {
    if (!selection.month || !selection.dayOfMonth) return null;
    const own = index.rites[rite]?.books?.difnar ?? {};
    const fallback = index.rites.annual?.books?.difnar ?? {};
    const book = own[String(selection.month)] ?? fallback[String(selection.month)];
    if (!book) return null;
    return book.days[String(selection.dayOfMonth)] ?? null;
  }
}
