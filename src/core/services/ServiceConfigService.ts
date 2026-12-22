/**
 * ترتيب خدمات العشية وباكر والأجبية.
 *
 * كل خدمة في الفهرس هي عرض مصدر كامل من مكتبة المحتوى، وحداتها بترتيب شرائحها.
 * هذه الخدمة لا تؤلف ترتيبًا جديدًا: هي فقط تختار الخدمة المطابقة لطقس اليوم
 * (عيد بعينه، أو صوم، أو الشهر القبطي)، وتُعلم الواجهة عندما لا يوجد عرض مطابق
 * فتُعرض أقرب خدمة متاحة مع بيان ذلك صراحةً.
 */

export interface AgpeyaHour {
  id: string;
  label: string;
  group: 'hour' | 'liturgy';
  order: number;
  deck: string;
  files: string[];
}

export interface AgpeyaIndex {
  schemaVersion: string;
  hours: AgpeyaHour[];
}

export interface IncenseService {
  id: string;
  kind: 'vespers' | 'matins';
  label: string;
  season: string;
  /** [[month, day], ...] في التقويم القبطي؛ فارغة يعني خدمة الطقس العام. */
  dates: number[][];
  /** أشهر قبطية تخدمها هذه الخدمة حين لا تكون لعيد بعينه. */
  months?: number[];
  deck: string;
  files: string[];
}

export interface IncenseIndex {
  schemaVersion: string;
  services: IncenseService[];
}

export interface PrologueEntry {
  id: string;
  label: string;
  season: string;
  dates: number[][];
  months?: number[];
  deck: string;
  files: string[];
  /** «auto» opens the mass with the day's Agpeya hours; null leaves the hours to the button. */
  hours?: string | null;
}

export interface PrologueIndex {
  schemaVersion: string;
  prologues: PrologueEntry[];
}

export interface ServiceDayContext {
  /** طقس اليوم كما يحسبه التطبيق: annual, great_lent, holy_week, pentecost, jonah_fast */
  season?: string;
  /** الشهر القبطي 1..13 */
  month?: number;
  /** يوم الشهر القبطي */
  day?: number;
  dayName?: string;
  dayKey?: string;
}

export interface ServiceResolution<T> {
  entry: T | null;
  /** true حين تكون الخدمة مطابقة لتاريخ اليوم بالضبط. */
  exact: boolean;
  /** سبب اختيار هذه الخدمة حين لا تكون مطابقة بالضبط. */
  note: string;
}

const EMPTY_NOTE = '';

function matchesDate(entry: { dates: number[][] }, month?: number, day?: number): boolean {
  if (!month || !day || !Array.isArray(entry.dates)) return false;
  return entry.dates.some(pair => Array.isArray(pair) && Number(pair[0]) === month && Number(pair[1]) === day);
}

export class ServiceConfigService {
  public agpeyaHour(index: AgpeyaIndex | null, hourId: string | undefined): AgpeyaHour | null {
    if (!index || !Array.isArray(index.hours) || index.hours.length === 0) return null;
    if (hourId) {
      const found = index.hours.find(hour => hour.id === hourId);
      if (found) return found;
    }
    return index.hours[0];
  }

  public agpeyaHours(index: AgpeyaIndex | null, group?: 'hour' | 'liturgy'): AgpeyaHour[] {
    if (!index || !Array.isArray(index.hours)) return [];
    const hours = index.hours.slice().sort((a, b) => a.order - b.order);
    return group ? hours.filter(hour => hour.group === group) : hours;
  }

  /**
   * أقرب خدمة رفع بخور لطقس اليوم:
   * 1. خدمة عيد يطابق تاريخ اليوم القبطي بالضبط.
   * 2. خدمة الطقس نفسه (صوم، خماسين، كيهك…).
   * 3. خدمة الشهر القبطي (السنوي مقسوم على أشهر).
   * 4. أول خدمة سنوية متاحة، مع بيان أن المطابقة غير تامة.
   */
  public incense(index: IncenseIndex | null, kind: 'vespers' | 'matins', context: ServiceDayContext): ServiceResolution<IncenseService> {
    const all = (index?.services ?? []).filter(service => service.kind === kind);
    if (all.length === 0) return { entry: null, exact: false, note: '' };

    const byDate = all.find(service => matchesDate(service, context.month, context.day));
    if (byDate) return { entry: byDate, exact: true, note: EMPTY_NOTE };

    if (context.season) {
      const bySeason = all.find(service => service.season === context.season && !(service.dates?.length));
      if (bySeason) {
        return {
          entry: bySeason,
          exact: false,
          note: `لا يوجد عرض خاص بتاريخ اليوم — عُرض طقس «${bySeason.label}»`,
        };
      }
    }

    if (context.month) {
      const byMonth = all.find(service => (service.months ?? []).includes(context.month as number));
      if (byMonth) {
        return {
          entry: byMonth,
          exact: false,
          note: `لا يوجد عرض خاص بشهر اليوم — عُرض «${byMonth.label}»`,
        };
      }
    }

    const fallback = all[0];
    return {
      entry: fallback,
      exact: false,
      note: `لا يوجد عرض مطابق لطقس اليوم — عُرض «${fallback.label}»`,
    };
  }

  /** مقدمة القداس (ما قبل «مجدا و اكراما») بنفس قواعد اختيار خدمة رفع البخور. */
  public prologue(index: PrologueIndex | null, context: ServiceDayContext): ServiceResolution<PrologueEntry> {
    const all = index?.prologues ?? [];
    if (all.length === 0) return { entry: null, exact: false, note: '' };

    const byDate = all.find(entry => matchesDate(entry, context.month, context.day));
    if (byDate) return { entry: byDate, exact: true, note: EMPTY_NOTE };

    if (context.season) {
      const bySeason = all.find(entry => entry.season === context.season && !(entry.dates?.length));
      if (bySeason) return { entry: bySeason, exact: false, note: '' };
    }

    if (context.month) {
      const byMonth = all.find(entry => (entry.months ?? []).includes(context.month as number));
      if (byMonth) return { entry: byMonth, exact: false, note: '' };
    }

    return { entry: all[0], exact: false, note: '' };
  }
}
