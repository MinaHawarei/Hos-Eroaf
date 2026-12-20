/**
 * Season selection for the per-season liturgy orders in `configs/seasonOrders.ts`.
 *
 * Every season that has a mass deck is selectable by date. Two sources feed the
 * rules, and each rule records which one it came from:
 *
 *  - 'easter'  : movable seasons, from days relative to Easter Sunday, using the
 *                same spans the reading resolver already uses.
 *  - 'day-key' : a fixed feast whose Coptic day the app already carries as a
 *                route key in `qismaOptions.ts` (day-<month>-<day>).
 *  - 'folder'  : the span the library folder itself states in its name.
 *  - 'order'   : the folder sits between two dated folders in the library's own
 *                numbered order, so its span is bounded by its neighbours.
 *
 * A season is left out only when the rite does not pin it to a date.
 */
export type RuleBasis = 'easter' | 'day-key' | 'folder' | 'order';

export interface SeasonDateRule {
  key: string;
  label: string;
  basis: RuleBasis;
  from?: { month: number; day: number };
  to?: { month: number; day: number };
  easterFrom?: number;
  easterTo?: number;
  anyMonthDay?: number;
  exceptMonths?: number[];
  source: string;
}

export const SEASON_DATE_RULES: SeasonDateRule[] = [
  { key: 's11-alswm-alkbyr-w-swm-nynwa', label: 'صوم نينوى', basis: 'easter',
    easterFrom: -69, easterTo: -67,
    source: 'حساب القيامة في ReadingResolverService: صوم نينوى ٦٧–٦٩ يومًا قبل القيامة' },
  { key: 's11-alswm-alkbyr-w-swm-nynwa', label: 'الصوم الكبير', basis: 'easter',
    easterFrom: -57, easterTo: -7,
    source: 'حساب القيامة في ReadingResolverService: الصوم الكبير ٧–٥٧ يومًا قبل القيامة' },
  { key: 's14-albskha', label: 'البصخة', basis: 'easter',
    easterFrom: -6, easterTo: -1,
    source: 'حساب القيامة: أسبوع الآلام ١–٦ أيام قبل القيامة' },
  { key: 's15-ayd-alkyama', label: 'عيد القيامة', basis: 'easter',
    easterFrom: 0, easterTo: 0,
    source: 'حساب القيامة: يوم القيامة نفسه' },
  { key: 's16-alkhmasyn-hta-ayd-alsawd', label: 'الخماسين حتى الصعود', basis: 'easter',
    easterFrom: 1, easterTo: 38,
    source: 'حساب القيامة: من تاني يوم القيامة لليوم ٣٨ (الصعود يوم ٣٩)' },
  { key: 's17-ayd-alsawd-ela-alansra', label: 'من الصعود إلى العنصرة', basis: 'easter',
    easterFrom: 39, easterTo: 48,
    source: 'حساب القيامة: الصعود يوم ٣٩، والعنصرة يوم ٤٩ فما قبله لهذا الفصل' },
  { key: 's18-ayd-alansra-w-slaa-alsgda', label: 'عيد العنصرة وصلاة السجدة', basis: 'easter',
    easterFrom: 49, easterTo: 49,
    source: 'حساب القيامة: العنصرة يوم ٤٩ (وصلاة السجدة في نفس اليوم)' },
  { key: 's20-swm-alrsl', label: 'صوم الرسل', basis: 'easter',
    easterFrom: 50, easterTo: 400,
    source: 'ReadingResolverService: من اليوم ٥٠ بعد القيامة لحد ١٢ يوليو' },

  { key: 's01-ayd-alnyrwz-ela-16-twt', label: 'عيد النيروز إلى 16 توت', basis: 'folder',
    from: { month: 1, day: 1 }, to: { month: 1, day: 16 },
    source: 'اسم مجلد المكتبة «01 عيد النيروز إلى 16 توت» + مفتاح day-1-1 في qismaOptions' },
  { key: 's02-ayd-alslyb', label: 'عيد الصليب', basis: 'order',
    from: { month: 1, day: 17 }, to: { month: 1, day: 17 },
    source: 'المجلد ٠٢ بين مجلد النيروز (لحد ١٦ توت) ومجلد كيهك، فاليوم ١٧ توت' },
  { key: 's03-shhr-kyhk', label: 'شهر كيهك', basis: 'order',
    from: { month: 4, day: 1 }, to: { month: 4, day: 27 },
    source: 'المجلد ٠٣ بين الصليب وبرمون الميلاد (٢٨ كيهك)' },
  { key: 's04-brmwn-ayd-almylad', label: 'برمون عيد الميلاد', basis: 'order',
    from: { month: 4, day: 28 }, to: { month: 4, day: 28 },
    source: 'برمون الميلاد ٢٨ كيهك، والميلاد ٢٩ كيهك (day-4-29)' },
  { key: 's05-ayd-almylad', label: 'عيد الميلاد', basis: 'day-key',
    from: { month: 4, day: 29 }, to: { month: 4, day: 29 },
    source: 'مفتاح day-4-29 في qismaOptions (٢٩ كيهك)' },
  { key: 's06-mn-ayd-almylad-layd-alkhtan', label: 'من الميلاد إلى الختان', basis: 'order',
    from: { month: 4, day: 30 }, to: { month: 5, day: 5 },
    source: 'بين الميلاد (٢٩ كيهك) والختان (٦ طوبة، day-5-6)' },
  { key: 's07-ayd-alkhtan-6-twbh', label: 'عيد الختان', basis: 'day-key',
    from: { month: 5, day: 6 }, to: { month: 5, day: 6 },
    source: 'مفتاح day-5-6 في qismaOptions (٦ طوبة) + اسم المجلد' },
  { key: 's08-brmwn-ayd-alghtas', label: 'برمون عيد الغطاس', basis: 'order',
    from: { month: 5, day: 10 }, to: { month: 5, day: 10 },
    source: 'برمون الغطاس ١٠ طوبة، والغطاس ١١ طوبة (day-5-11)' },
  { key: 's09-ayd-alghtas', label: 'عيد الغطاس', basis: 'day-key',
    from: { month: 5, day: 11 }, to: { month: 5, day: 11 },
    source: 'مفتاح day-5-11 في qismaOptions (١١ طوبة)' },
  { key: 's10-ayd-ars-kana-alglyl-13-twbh', label: 'عيد عرس قانا الجليل', basis: 'day-key',
    from: { month: 5, day: 13 }, to: { month: 5, day: 13 },
    source: 'مفتاح day-5-13 في qismaOptions + اسم المجلد (١٣ طوبة)' },
  { key: 's12-ayd-dkhwl-almsyh-alhykl-8-am', label: 'عيد دخول المسيح الهيكل', basis: 'folder',
    from: { month: 6, day: 8 }, to: { month: 6, day: 8 },
    source: 'اسم مجلد المكتبة «12 عيد دخول المسيح الهيكل 8 أمشير»' },
  { key: 's13-ayd-albshara-29-brmhat', label: 'عيد البشارة', basis: 'day-key',
    from: { month: 7, day: 29 }, to: { month: 7, day: 29 },
    source: 'مفتاح day-7-29 في qismaOptions + اسم المجلد (٢٩ برمهات)' },
  { key: 's19-ayd-dkhwl-almsyh-ard-msr-24-', label: 'عيد دخول المسيح أرض مصر', basis: 'day-key',
    from: { month: 9, day: 24 }, to: { month: 9, day: 24 },
    source: 'مفتاح day-9-24 في qismaOptions + اسم المجلد (٢٤ بشنس)' },
  { key: 's21-ayd-alrsl', label: 'عيد الرسل', basis: 'day-key',
    from: { month: 11, day: 5 }, to: { month: 11, day: 5 },
    source: 'مفتاح day-11-5 في qismaOptions (٥ أبيب)' },
  { key: 's22-ayd-altgla', label: 'عيد التجلي', basis: 'day-key',
    from: { month: 12, day: 13 }, to: { month: 12, day: 13 },
    source: 'مفتاح day-12-13 في qismaOptions (١٣ مسرى)' },
  { key: 's23-tzkar-albshara-w-almylad-w-a', label: 'تذكار ٢٩ من كل شهر', basis: 'folder',
    from: { month: 1, day: 29 }, to: { month: 13, day: 29 }, anyMonthDay: 29,
    exceptMonths: [5, 6],
    source: 'اسم المجلد «29 من كل شهر قبطي عدا طوبة و أمشير»' },
];

export const PENDING_DATES: Array<{ key: string; label: string; why: string }> = [
  { key: 's00-alkdas-alsnwa', label: 'القداس السنوى', why: 'الفصل الافتراضي لكل يوم مفيش له عيد خاص' },
  { key: 's04-alahad-w-alsbwt-w-gmaa-khtam', label: 'الأحاد والسبوت وجمعة ختام الصوم', why: 'بيتحدد بنوع اليوم جوه الصوم (أحد/سبت/جمعة ختام) مش بتاريخ لوحده' },
  { key: 's24-ashya-w-tmgyd-alsyda-alazra', label: 'عشية وتمجيد السيدة العذراء', why: 'مفيش ديك قداس في المجلد' },
  { key: 's25-tsbha', label: 'تسبحة', why: 'مفيش ديك قداس في المجلد' },
  { key: 's26-tsbha-shhr-kyhk', label: 'تسبحة شهر كيهك', why: 'مفيش ديك قداس في المجلد' },
];

export interface SeasonDayInput {
  copticMonth: number;
  copticDay: number;
  easterOffset: number | null;
  inApostlesFast?: boolean;
}

export function seasonForDay(day: SeasonDayInput): string {
  const { copticMonth, copticDay, easterOffset } = day;
  if (easterOffset !== null && easterOffset !== undefined) {
    for (const rule of SEASON_DATE_RULES) {
      if (rule.easterFrom === undefined || rule.easterTo === undefined) continue;
      if (rule.key === 's20-swm-alrsl') {
        if (easterOffset >= rule.easterFrom && day.inApostlesFast) return rule.key;
        continue;
      }
      if (easterOffset >= rule.easterFrom && easterOffset <= rule.easterTo) return rule.key;
    }
  }
  for (const rule of SEASON_DATE_RULES) {
    if (rule.from === undefined || rule.to === undefined) continue;
    if (rule.anyMonthDay) {
      const excluded = rule.exceptMonths ?? [];
      if (copticDay === rule.anyMonthDay && !excluded.includes(copticMonth)) return rule.key;
      continue;
    }
    const { from, to } = rule;
    const afterStart = copticMonth > from.month || (copticMonth === from.month && copticDay >= from.day);
    const beforeEnd = copticMonth < to.month || (copticMonth === to.month && copticDay <= to.day);
    if (afterStart && beforeEnd) return rule.key;
  }
  return 's00-alkdas-alsnwa';
}
