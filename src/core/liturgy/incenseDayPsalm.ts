/**
 * مزمور اليوم في رفع البخور.
 *
 * المزمور ليس قطعة في المجموعة: القطمارس هو الذي يحمله، لكل يوم مزموعه.
 * هذا الملف يربط مناسبة الخدمة بتاريخها القبطي، والتاريخ بيومه في القطمارس،
 * ويأخذ منه مزمور العشية أو مزمور باكر — ويوضع قبل الإنجيل كما في الترتيب.
 *
 * التواريخ من `seasons.ts`: الثابتة بنصها، والمتحركة بحساب القيامة (٤ برمودة).
 */
export interface CopticDate {
  month: number;
  day: number;
}

/** المناسبة -> تاريخها القبطي، كما في قواعد seasons.ts. */
export const OCCASION_DATES: Record<string, CopticDate> = {
  'عيد النيروز': { month: 1, day: 1 },
  'عيد الصليب': { month: 1, day: 17 },
  'برمون عيد الميلاد': { month: 4, day: 28 },
  'عيد الميلاد': { month: 4, day: 29 },
  'عيد الغطاس': { month: 5, day: 11 },
  'برمون عيد الغطاس': { month: 5, day: 10 },
  'عيد عرس قانا الجليل': { month: 5, day: 13 },
  'صوم نينوى': { month: 5, day: 26 },
  'سبت لعازر': { month: 7, day: 26 },
  'أحد الشعانين': { month: 7, day: 27 },
  'عيد القيامة': { month: 8, day: 4 },
  'عيد الصعود': { month: 9, day: 13 },
  'عيد العنصرة': { month: 9, day: 23 },
  'أحد الرفاع': { month: 9, day: 30 },
  'عيد الرسل': { month: 11, day: 5 },
  'عيد التجلي': { month: 12, day: 13 },
  'عيد دخول المسيح أرض مصر': { month: 9, day: 24 },
  'عيد دخول المسيح الهيكل': { month: 6, day: 8 },
  'عيد البشارة': { month: 7, day: 29 },
  'عيد الختان': { month: 5, day: 6 },
};

/** المناسبة من عنوان الخدمة: «رفع بخور باكر — عيد العنصرة» -> «عيد العنصرة». */
export function occasionOf(label: string): string | null {
  const part = label.split('—').pop()?.trim() ?? '';
  if (!part) return null;
  const exact = Object.keys(OCCASION_DATES).find((name) => part === name || part.includes(name));
  return exact ?? null;
}

export interface LectionaryDay {
  parts?: Record<string, Array<{ title_ar?: string; reference?: string; text_ar?: string[]; text_co?: string[]; text_ar_co?: string[] }>>;
}

/** مزمور الخدمة من يوم القطمارس: العشية لعشية، وباكر لباكر. */
export function dayPsalm(day: LectionaryDay | null, kind: 'vespers' | 'matins') {
  const parts = day?.parts ?? {};
  const wanted = kind === 'vespers' ? 'vespers_psalm' : 'matins_psalm';
  const entry = (parts[wanted] ?? []).find((part) => (part.text_ar ?? []).some((line) => String(line).trim()));
  return entry ?? null;
}
