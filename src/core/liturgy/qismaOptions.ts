/**
 * Which fraction prayers (صلوات القسمة) a day may use, and in which order.
 *
 * Source: the deck `صلوات متكررة/القداس/القسم.pptx`, which carries the 21
 * fractions of the rite and states the occasion of each in its own title —
 * «قسمة للآب في عيد الغطاس وسنوي», «قسمة للإبن تقال في صوم الرسل», and so on.
 * The occasion decks do not repeat the fraction: the only liturgy deck that
 * carries its own is Holy Thursday, which gives the fraction of Isaac's
 * sacrifice and the Gregorian introduction to the fraction.
 *
 * A prayer is offered on a day only when its own title names that day's
 * occasion or says سنوي / لأي وقت. The day's own prayer comes first, so the
 * picker opens on the prayer the rite uses that day; the rest follow in the
 * deck's order. Prayers whose title names no occasion (the long form, the short
 * form, the Syriac) are not offered anywhere — see docs/qisma-occasions.md.
 */

export type QismaOccasion =
  | 'annual'
  | 'nativity_fast'
  | 'christmas'
  | 'epiphany'
  | 'apostles_fast'
  | 'great_lent'
  | 'jonah_fast'
  | 'palm_sunday'
  | 'holy_thursday'
  | 'holy_saturday'
  | 'easter'
  | 'pentecost';

export interface QismaOption {
  /** Content file name under resources/content/liturgy (no .json). */
  file: string;
  label: string;
  /** Deck title of this fraction, as the source states it. */
  title: string;
  /** Occasions this fraction's own title names. */
  occasions: QismaOccasion[];
  /** Occasions where this fraction is the day's own prayer (it opens the list). */
  primary?: QismaOccasion[];
  /** Fixed Coptic dates (route keys) this fraction's own title names. */
  days?: string[];
  /** Said on the 29th of every Coptic month (its title says so). */
  monthDay29?: boolean;
}

const ALL_DAYS: QismaOccasion[] = [
  'annual', 'nativity_fast', 'christmas', 'epiphany', 'apostles_fast',
  'great_lent', 'jonah_fast', 'palm_sunday', 'holy_thursday', 'holy_saturday',
  'easter', 'pentecost',
];

/** The 21 fractions in the deck's order. */
export const QISMA_OPTIONS: QismaOption[] = [
  {
    file: 'قسمة القسمة الطويلة',
    label: 'القسمة (أيها السيد الرب إلهنا العظيم الأبدى)',
    title: '0) القسمة (أيها السيد الرب إلهنا العظيم الأبدى..) — '
      + 'St-Takla 41: «قسمة القداس الباسيلي للآب»، تسمّي الأنافورا ولا تسمّي يوماً',
    occasions: ALL_DAYS,
  },
  {
    file: 'قسمة القسمة الوجيزة',
    label: 'القسمة الوجيزة',
    title: '1) القسمة الوجيزة (يا الله الذى أنعم علينا نحن الخطاة...) — '
      + 'St-Takla: «القسمة الوجيزه للآب تقال سنويا»',
    occasions: ALL_DAYS,
  },
  {
    file: 'قسمة أعياد الملائكة والسيدة العذراء',
    label: 'أعياد الملائكة والسيدة العذراء',
    title: '2) قسمة أعياد الملائكة والسيدة العذراء وسنوى (هوذا كائن معنا...)',
    occasions: ALL_DAYS,
  },
  {
    file: 'قسمة للآب في صوم الميلاد وعيد الميلاد',
    label: 'للآب في صوم الميلاد وعيد الميلاد',
    title: '3) قسمة للآب في صوم الميلاد وعيد الميلاد وسنوى (أيها السيد الرب إلهنا...)',
    occasions: ['nativity_fast', 'christmas', ...ALL_DAYS],
    primary: ['nativity_fast', 'christmas'],
  },
  {
    file: 'قسمة للآب في عيد الغطاس',
    label: 'للآب في عيد الغطاس',
    title: '4) قسمة للآب في عيد الغطاس وسنوى (إذ أعطيتنا نعمة البنوة بحميم الميلاد...)',
    occasions: ['epiphany', ...ALL_DAYS],
    primary: ['epiphany'],
  },
  {
    file: 'قسمة للآب في الصوم الكبير المقدس',
    label: 'قسمة للآب في الصوم الكبير المقدس',
    title: '5) قسمة للآب في الصوم الكبير المقدس (أيها السيد الرب الإله ضابط الكل...)',
    occasions: ['great_lent', 'jonah_fast'],
    primary: ['great_lent', 'jonah_fast'],
  },
  {
    file: 'قسمة للإبن في أيام صوم الأربعين المقدس',
    label: 'قسمة للإبن في أيام صوم الأربعين المقدس',
    title: '6) قسمة للإبن في أيام صوم الأربعين المقدس (أنت هو الله الرحوم مخلص...)',
    occasions: ['great_lent', 'jonah_fast'],
    primary: ['great_lent', 'jonah_fast'],
  },
  {
    file: 'قسمة للآب في أحد الشعانين',
    label: 'للآب في أحد الشعانين',
    title: '7) قسمة للآب في أحد الشعانين وسنوى (أيها الرب ربنا لقد صار إسمك...)',
    occasions: ['palm_sunday', ...ALL_DAYS],
    primary: ['palm_sunday'],
  },
  {
    file: 'قسمة ذبح اسحق',
    label: 'قسمة للآب على ذبح إسحق',
    title: '8) قسمة للآب علي ذبح إسحق، تقال في الخميس الكبير وفي أى وقت',
    occasions: ['holy_thursday', ...ALL_DAYS],
    primary: ['holy_thursday'],
  },
  {
    file: 'قسمة للإبن في سبت الفرح',
    label: 'للإبن في سبت الفرح',
    title: '9) قسمة للإبن تقال في سبت الفرح (يا يسوع المسيح ذا الإسم المخلص...)',
    occasions: ['holy_saturday'],
    primary: ['holy_saturday'],
  },
  {
    file: 'قسمة القيامة',
    label: 'قسمة القيامة',
    title: '10) قسمة للإبن تقال في القيامة (أيها المسيح إلهنا رئيس كهنة الخيرات العتيدة...)',
    occasions: ['easter'],
    primary: ['easter'],
  },
  {
    file: 'قسمة الخماسين',
    label: 'قسمة الخماسين',
    title: '11) قسمة للآب في عيد القيامة والخمسين (أيها السيد الرب الإله ضابط الكل...)',
    occasions: ['pentecost'],
    primary: ['pentecost'],
  },
  {
    file: 'قسمة للإبن في صوم الرسل',
    label: 'للإبن في صوم الرسل',
    title: '12) قسمة للإبن تقال في صوم الرسل (أنت هو كلمة الآب الإله الذى قبل...)',
    occasions: ['apostles_fast'],
    primary: ['apostles_fast'],
  },
  {
    file: 'قسمة للإبن في الأعياد السيدية',
    label: 'للإبن في الأعياد السيدية',
    title: '13) قسمة للإبن تقال في الأعياد السيدية وسنوى (نسبح ونمجد إله الآلهة...)',
    occasions: ALL_DAYS,
  },
  {
    file: 'قسمة للآب سنوي 2',
    label: 'قسمة للآب سنوي (اللهم والد النور)',
    title: '14) قسمة للآب سنوى (اللهم والد النور، ورئيس الحياة...)',
    occasions: ALL_DAYS,
  },
  {
    file: 'قسمة للإبن سنوي 1',
    label: 'قسمة للإبن سنوي (أنت هو كلمة الآب)',
    title: '15) قسمة للإبن سنوى (أنت هو كلمة الآب الإله الذى قبل الدهور...)',
    occasions: ALL_DAYS,
  },
  {
    file: 'قسمة للآب سنوي 1',
    label: 'قسمة للآب سنوي (أيها الرب إلهنا العظيم)',
    title: '16) قسمة للآب سنوى (أيها الرب إلهنا العظيم والذى أسمه عظيم...)',
    occasions: ALL_DAYS,
  },
  {
    file: 'قسمة القسمة السريانية',
    label: 'القسمة السريانية',
    title: '17) القسمة السريانية (هكذا بالحقيقة تألم كلمة الله بالجسد...) — '
      + 'St-Takla 18: لا تذكر له مناسبة',
    occasions: ALL_DAYS,
  },
  {
    file: 'قسمة للإبن سنوي 2',
    label: 'قسمة للإبن سنوي (أيها الكائن الذي كان)',
    title: '18) قسمة للإبن سنوى (أيها الكائن الذى كان، الذاتى الأزلى...)',
    occasions: ALL_DAYS,
  },
  {
    file: 'قسمة للقديس كيرلس',
    label: 'قسمة للقديس كيرلس',
    title: '19) قسمة للقديس كيرلس (يا حمل الله الذى بأوجاعك حملتَ خطايا العالم...) — '
      + 'St-Takla 20 و43: 43 تضع قسمة كيرلس في القداس الكيرلسي، ولا يوم لها',
    occasions: ALL_DAYS,
  },
  {
    file: 'قسمة للإبن لأي وقت',
    label: 'قسمة للإبن لأي وقت',
    title: '20) قسمة للإبن لأى وقت (أيها الإبن الإله الكلمة الذى أحبنا...)',
    occasions: ALL_DAYS,
  },
  // ---- the rest of St-Takla's index (صلوات القسم المقدسة، 47 بند) ----
  // Added from the index page's own links; each entry's title says where it is said.
  {
    file: 'قسمة النيروز', label: 'قسمة النيروز',
    title: '02 قسمة النيروز (فلنسبح الله تسبيحًا جديدًا...) — عيد رأس السنة القبطية',
    occasions: ALL_DAYS, days: ['day-1-1'],
  },
  {
    file: 'قسمة ليلة أبو غالامسيس', label: 'قسمة ليلة أبو غالامسيس',
    title: '10 قسمة للابن في ليلة أبو غالامسيس (يا يسوع المسيح ذا الإسم المخلص...)',
    occasions: ['holy_saturday'], primary: ['holy_saturday'],
  },
  {
    file: 'قسمة للإبن سنوي 3', label: 'قسمة للإبن سنوي 3',
    title: '21 قسمة للأبن سنوي', occasions: ALL_DAYS,
  },
  {
    file: 'قسمة ميلاد الابن والأعياد السيدية', label: 'ميلاد الابن والأعياد السيدية',
    title: '22 قسمة ميلاد الابن والأعياد السيدية', occasions: ['christmas'],
  },
  {
    file: 'قسمة عيد الغطاس ويوحنا المعمدان', label: 'عيد الغطاس ويوحنا المعمدان',
    title: '23 قسمة عيد الغطاس ويوحنا المعمدان', occasions: ['epiphany'], days: ['day-5-11'],
  },
  {
    file: 'قسمة صيام الرسل وسنوي', label: 'صيام الرسل وسنوي',
    title: '24 قسمة صيام الرسل وسنوي', occasions: ['apostles_fast', ...ALL_DAYS],
  },
  {
    file: 'قسمة للابن في أي وقت', label: 'قسمة للابن في أي وقت',
    title: '25 قسمة للابن في أي وقت', occasions: ALL_DAYS,
  },
  {
    file: 'قسمة للآب للقديس أغريغوريوس', label: 'للآب للقديس أغريغوريوس',
    title: '26 قسمة للآب من قول القديس إغريغوريوس', occasions: ALL_DAYS,
  },
  {
    file: 'قسمة للابن سنوي 4', label: 'قسمة للابن سنوي 4',
    title: '27 قسمة للابن سنوي', occasions: ALL_DAYS,
  },
  {
    file: 'قسمة القديس أبيفانيوس', label: 'قسمة القديس أبيفانيوس',
    title: '28 قسمة القديس أبيفانيوس', occasions: ALL_DAYS,
  },
  {
    file: 'قسمة الأعياد السيدية والميلاد', label: 'الأعياد السيدية والميلاد',
    title: '29 قسمة الأعياد السيدية والميلاد', occasions: ['christmas'],
  },
  {
    file: 'قسمة عيد الختان ودخول أورشليم', label: 'عيد الختان ودخول أورشليم',
    title: '30 قسمة عيد الختان ودخول أورشليم', occasions: ALL_DAYS, days: ['day-5-6'],
  },
  {
    file: 'قسمة عيد البشارة المجيد', label: 'عيد البشارة المجيد',
    title: '31 قسمة عيد البشارة المجيد', occasions: ALL_DAYS, days: ['day-7-29'],
  },
  {
    file: 'قسمة أحد الشعانين', label: 'قسمة أحد الشعانين',
    title: '32 قسمة أحد الشعانين', occasions: ['palm_sunday'], primary: ['palm_sunday'],
  },
  {
    file: 'قسمة عيد الرسل', label: 'عيد الرسل',
    title: '33 قسمة عيد الرسل', occasions: ALL_DAYS, days: ['day-11-5'],
  },
  {
    file: 'قسمة صوم العذرا وأعيادها', label: 'صوم العذرا وأعيادها',
    title: '34 قسمة صوم العذرا وأعيادها', occasions: ALL_DAYS, days: ['day-12-16'],
  },
  {
    file: 'قسمة تذكار البشارة والميلاد والقيامة', label: 'تذكار البشارة والميلاد والقيامة',
    title: '35 قسمة تذكار البشارة والميلاد والقيامة (٢٩ من كل شهر قبطي)',
    occasions: ALL_DAYS, monthDay29: true,
  },
  {
    file: 'قسمة للآب في كل وقت', label: 'قسمة للآب في كل وقت',
    title: '36 قسمة للآب في كل وقت', occasions: ALL_DAYS,
  },
  {
    file: 'صلاة قسمة سريانية', label: 'صلاة قسمة سريانية',
    title: '37 صلاة قسمة سريانية', occasions: ALL_DAYS,
  },
  {
    file: 'قسمة البابا أثناسيوس الرسول', label: 'قسمة البابا أثناسيوس الرسول',
    title: '38 قسمة البابا أثناسيوس الرسول', occasions: ALL_DAYS,
  },
  {
    file: 'قسمة عيد عرس قانا الجليل', label: 'عيد عرس قانا الجليل',
    title: '39 قسمة عيد عرس قانا الجليل', occasions: ALL_DAYS, days: ['day-5-13'],
  },
  {
    file: 'قسمة عيد التجلي المجيد', label: 'عيد التجلي المجيد',
    title: '40 قسمة عيد التجلي المجيد', occasions: ALL_DAYS, days: ['day-12-13'],
  },
  {
    file: 'قسمة القداس الغريغوري للإبن', label: 'قسمة القداس الغريغوري للإبن',
    title: '42 قسمة للابن من القداس الغريغوري', occasions: ALL_DAYS,
  },
  {
    file: 'قسمة عيد الغطاس (الثانية)', label: 'عيد الغطاس (الثانية)',
    title: '44 قسمة عيد الغطاس', occasions: ['epiphany'], days: ['day-5-11'],
  },
  {
    file: 'قسمة عيد مجئ المسيح إلى مصر', label: 'عيد مجئ المسيح إلى مصر',
    title: '45 قسمة عيد مجئ المسيح إلى مصر', occasions: ALL_DAYS, days: ['day-9-24'],
  },
  {
    file: 'قسمة كل يوم ٢٩ من الشهر القبطي', label: 'كل يوم ٢٩ من الشهر القبطي',
    title: '46 قسمة كل يوم 29 من الشهر القبطي', occasions: ALL_DAYS, monthDay29: true,
  },
  {
    file: 'قسمة الصوم الكبير للحمل', label: 'قسمة الصوم الكبير للحمل',
    title: '47 قسمة الصوم الكبير للحمل (يا حمل الله يا حامل خطية العالم...)',
    occasions: ['great_lent', 'jonah_fast'],
  },
];


/** Fractions the deck gives no occasion for; never offered, listed for review. */
export const UNMAPPED_QISMA = QISMA_OPTIONS.filter(option => option.occasions.length === 0);

/**
 * The day's occasion, from the season and the lectionary route key.
 * Palm Sunday is week 7 Sunday of Great Lent (gl-7-0); Easter is the first day
 * of the Pentecost season (pent-0-0); Christmas is 29 Kiahk (day-4-29) and
 * Epiphany 11 Toba (day-1-11).
 */
export function qismaOccasion(season: string, dayKey?: string, anaphora?: string): QismaOccasion {
  if (anaphora === 'cyril') return 'annual';
  if (season === 'holy_week') {
    if (dayKey === 'hw-thursday') return 'holy_thursday';
    if (dayKey === 'hw-holy_saturday') return 'holy_saturday';
    return 'annual';
  }
  if (season === 'pentecost') {
    return dayKey === 'pent-0-0' ? 'easter' : 'pentecost';
  }
  if (season === 'apostles_fast') return 'apostles_fast';
  if (season === 'nativity_fast') return 'nativity_fast';
  if (season === 'advent') return 'christmas';
  if (season === 'jonah_fast') return 'jonah_fast';
  if (season === 'great_lent') return dayKey === 'gl-7-0' ? 'palm_sunday' : 'great_lent';
  if (dayKey === 'day-4-29') return 'christmas';
  if (dayKey === 'day-5-11') return 'epiphany';
  return 'annual';
}

/**
 * The day's fractions: the occasion's own prayer first, then every prayer whose
 * title covers the day, in the deck's order. Basil's annual prayers keep their
 * place at the top of the ordinary list.
 */
export function qismaFor(season: string, dayKey?: string): QismaOption[] {
  const occasion = qismaOccasion(season, dayKey);
  // Holy Thursday's own deck gives one fraction only — Isaac's sacrifice — and no
  // others, so the day's list is that one (04 قداس خميس العهد.pptx, slide 406).
  if (occasion === 'holy_thursday') {
    return QISMA_OPTIONS.filter(option => option.file === 'قسمة ذبح اسحق');
  }
  const onThisDate = (option: QismaOption) =>
    (dayKey !== undefined && option.days?.includes(dayKey)) ||
    (option.monthDay29 === true && dayKey !== undefined && dayKey.endsWith('-29'));
  const own = [
    ...QISMA_OPTIONS.filter(option => option.primary?.includes(occasion)),
    ...QISMA_OPTIONS.filter(option => onThisDate(option) && !option.primary?.includes(occasion)),
  ];
  const rest = QISMA_OPTIONS.filter(
    option => option.occasions.length > 0 && !own.includes(option)
      && (option.occasions.includes(occasion) || onThisDate(option)),
  );
  // The four annual prayers lead the ordinary list; on other days they follow the day's own.
  const annualFirst = ['قسمة للآب سنوي 1', 'قسمة للآب سنوي 2', 'قسمة للإبن سنوي 1', 'قسمة للإبن سنوي 2'];
  const restSorted = [...rest].sort((a, b) => {
    const ai = annualFirst.indexOf(a.file);
    const bi = annualFirst.indexOf(b.file);
    if (ai === -1 && bi === -1) return 0;
    if (ai === -1) return 1;
    if (bi === -1) return -1;
    return ai - bi;
  });
  return [...own, ...restSorted];
}

/** The introduction to the fraction: Basil's, except Holy Thursday's Gregorian one. */
const INTRO_BASIL: QismaOption = {
  file: 'مقدمة القسمة باسيلي',
  label: 'باسيلي',
  title: 'مقدمة القسمة (قداس المؤمنيين.pptx، شريحة 274) — تصلح للباسيلي والكيرلسي',
  occasions: ALL_DAYS,
};

const INTRO_GREGORY: QismaOption = {
  file: 'مقدمة القسمة غريغوري',
  label: 'غريغوري',
  title: 'مقدمة القسمة الغيرغورى (04 قداس خميس العهد.pptx، شريحة 401)',
  occasions: ALL_DAYS,
};

/**
 * The introduction to the fraction follows the anaphora: Basil and Cyril share
 * one, Gregory has its own (مدرسة الشمامسة، «القسمة»: القداس الباسيلي والكيرلسي
 * لهم مقدمة، والغريغوري له «يا سيدنا ومخلصنا محب البشر»). Holy Thursday's deck
 * gives the Gregorian one, so it comes first there.
 */
export function qismaIntroFor(season: string, dayKey?: string): QismaOption[] {
  return qismaOccasion(season, dayKey) === 'holy_thursday'
    ? [INTRO_GREGORY, INTRO_BASIL]
    : [INTRO_BASIL, INTRO_GREGORY];
}
