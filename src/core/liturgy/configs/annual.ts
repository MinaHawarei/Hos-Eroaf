export type LiturgyConfigItem =
  | string
  | { type: 'lectionary' }
  | Array<{ file: string; label: string }>;

export type LiturgyConfigFile = Record<string, LiturgyConfigItem>;

/**
 * The annual (سنوي) liturgy config: the default for ordinary days and for the
 * Nativity/Apostles fasts. Season-specific parts live in their own configs
 * below; LiturgyConfigService picks and adjusts per season and weekday.
 *
 * Occasion sources (approved):
 * - athanasiusdeacons.net pagedata.aspx?id=2737 «مردات القداس الباسيلى»
 * - st-takla.org Deacon's Service (Maradat series)
 */
export const annualConfig: LiturgyConfigFile = {
  magdan_w_ekraman: 'مجدا و اكراما',
  aliloia_fay_be: 'الليلويا فاي بي',
  kean_evran: 'رشومات الحمل',
  esbatir_agious: [
    { file: 'اسباتير اجيوس', label: 'اسباتير اجيوس' },
    { file: 'اسباتير الكبيرة', label: 'اسباتير الكبيرة' },
  ],
  Salat_AlShoakr: 'صلاة الشكر - حضور الاسقف',
  sotis_amin: 'سوتيس امين',
  ne_saviv: 'ني صافيف',
  // نيف سنتي: said after سوتيس آمين on fast days — st-takla.org Maradat-217
  // «هذه تقال بعد سوتيس آمين في أيام الصوم». Present in the base config so
  // Nativity/Apostles fasts and ordinary Wed/Fri get it; the service removes
  // it outside fast days.
  naiv_santy: 'نيف سنتي',
  tahlil_alkhodam: 'تحليل الخدام',
  // The Virgin's hymn after سوتيس آمين. Per athanasiusdeacons 2737: طاي شوري
  // «هذه المجمرة الذهب…» for feasts and every non-fasting day; the Cross
  // variant تي شوري «المجمرة الذهب هي العذراء…» for the feasts of the Cross
  // and the Crowns (and hour 9 of Good Friday). Great Lent overrides this
  // with انثو تي شوري below.
  te_shory: [
    { file: 'طاي شوري', label: 'طاي شوري (للأعياد وأيام الإفطار)' },
    { file: 'تي شوري', label: 'تي شوري (لأعياد الصليب والأكاليل)' },
  ],
  hetaniat: [
    { file: 'الهيتنيات', label: 'الهيتنيات' },
    { file: 'الهيتنيات مجمعة', label: 'الهيتنيات مجمعة' },
  ],
  be_ehmot_ghar: 'بي اهموت غار الصغير',
  pauline: { type: 'lectionary' },
  catholic: { type: 'lectionary' },
  // Annual praxis response: شيري ني ماريا (with its ختام) is the annual
  // response per athanasiusdeacons 2737; اري باميفي kept as the alternative.
  marad_praxis: [
    { file: 'شيري ني ماريا', label: 'شيري ني ماريا (سنوي)' },
    { file: 'اري باميفي', label: 'اري باميفي' },
  ],
  praxis: { type: 'lectionary' },
  synaxarium: { type: 'lectionary' },
  mohaier_abenshoais: 'محير ابنشويس',
  agyous: 'اجيوس',
  oshait_al_angeal: 'اوشية الانجيل',
  maro_etshasf: 'مارو اتشاسف',
  liturgy_psalm: { type: 'lectionary' },
  liturgy_gospel: { type: 'lectionary' },
  // The annual gospel response (طوباهم بالحقيقة / أونياتو خين أو ميثمي).
  // Source: st-takla.org Deacon's Service, Maradat-073 (مرد الإنجيل السنوي);
  // athanasiusdeacons 2737 «مرد الإنجيل» shows the same annual text.
  marad_alangel: 'مرد انجيل سنوي',
  thalath_awashy_kobar: 'الثلاث أواشي الكبار',
  osheait_alsalam: 'اوشية السلام',
  osheait_alabaa: 'اوشية الاباء',
  osheait_alagtmaat: 'اوشية الاجتماعات',
  an_sofia: 'ان صوفيا',
  kanon_al_eman: 'قانون الايمان',
  into_alsoalh: 'الثلاث أواشي الكبار',
  salat_alsoalh: [
    { file: 'يا الله العظيم الابدي', label: 'صلاة الصلح باسيلي' },
    { file: 'عال فوق كل قوة', label: 'صلاة الصلح اخري' },
    { file: 'ايها الكائن', label: 'صلاة صلح للابن(القداس الغريغوري)' },
    { file: 'ايها المسيح الهنا', label: 'صلاة صلح للابن للبطريرك ساويرس' },
    { file: 'يا رئيس الحياة وملك الدهور', label: 'صلاة صلح للاب للبطريرك ساويرس' },
    { file: 'يا إله المحبة', label: 'صلاة صلح ليوحنا المثلث الطوبي' },
  ],
  esbasmos_adam: 'اسبسمس ادام سنوي',
  khatemat_alsoalh: 'قبلو بعضكم بعضا',
  falnaqif_hasanan: 'فلنقف حسنا',
  be_shafaat_waledat_alelaah: 'بشفاعات والدة الإله',
  mostahiq_w_adeel: [
    { file: 'مستحق و عادل', label: 'باسيلي' },
    { file: 'محبة الله الآب', label: 'غريغوري' },
    { file: 'كيرلسي 006 - مستحق وعادل', label: 'كيرلسي' },
    { file: 'كيرلسي - الأنافورا كاملة بالترتيب', label: 'كيرلسي كامل بالترتيب' },
  ],
  alaazy_yakif_amamh: [
    { file: 'الذي يقف أمامه الملائكة', label: 'باسيلي' },
    { file: 'أيها الكائن السيد الرب', label: 'غريغوري' },
    { file: 'أنت الذي يقوم أمامك', label: 'كيرلسي' },
  ],
  alsharobeam_yasgedon_lak: 'الشاروبيم يسجدون لك',
  asbasmos_wates: 'اسبسمس واطس سنوي',
  agioas_agioas: [
    { file: 'اجيوس اجيوس اجيوس', label: 'باسيلي' },
    { file: 'اجيوس اجيوس اجيوس - غريغوري', label: 'غريغوري' },
    { file: 'اجيوس اجيوس اجيوس - كيرلسي', label: 'كيرلسي' },
  ],
  tagasad_w_tanas: [
    { file: 'تجسد و تأنس', label: 'باسيلي' },
    { file: 'أتيت إلى الذبح مثل حمل', label: 'غريغوري' },
  ],
  alrshomat: [
    { file: 'الرشومات', label: 'باسيلي' },
    { file: 'الرشومات-غريغوري', label: 'غريغوري' },
  ],
  amen_amen_amen: 'امين امين امين',
  ffima_nahno_aidan: [
    { file: 'ففيما نحن أيضا نصنع', label: 'باسيلي' },
    { file: 'فإذا يا سيدنا', label: 'غريغوري' },
  ],
  altalba_alawla: [
    { file: 'نعم نسألك أيها المسيح', label: 'الطلبة الاولي' },
    { file: 'لكي يكونا لنا', label: 'كيرلسي' },
    { file: 'الطلبة الأولى - غريغوري', label: 'غريغوري' },
  ],
  agelna_mostahkeen_kolna: 'اجعلنا مستحقين كلنا',
  erhamna_thoma_erhamna: [
    { file: 'ارحمنا ثم اررحمنا', label: 'باسيلي' },
    { file: 'ارحمنا - كيرلسي', label: 'كيرلسي' },
  ],
  althlath_awashy_alsoghar: [
    { file: 'اوشية اهوية السماء', label: 'اهوية السماء' },
    { file: 'الاواشي الصغار', label: 'الثلاث اواشي معا' },
  ],
  aseadha_k_meqdriha: 'أصعدها كمقدارها كنعمتك',
  el_magmaa: [
    { file: 'المجمع الباسيلي', label: 'باسيلي' },
    { file: 'المجمع الغريغوري', label: 'غريغوري' },
    { file: 'كيرلسي 012 - مجمع القديسين', label: 'كيرلسي' },
  ],
  marad_alqareouan: [
    { file: 'مرد القارئون', label: 'باسيلي' },
    { file: 'مرد القارئون - كيرلسي', label: 'كيرلسي' },
  ],
  traheam: 'تراحيم',
  barakathom_al_mpkadasa: 'مرد بركاتهم المقدسة',
  intro_qisma: [
    { file: 'مقدمة القسمة باسيلي', label: 'باسيلي' },
    { file: 'مقدمة القسمة غريغوري', label: 'غريغوري' },
  ],
  el_qisma: [
    { file: 'قسمة للآب سنوي 1', label: 'قسمة للآب سنوي (أيها الرب إلهنا العظيم)' },
    { file: 'قسمة للآب سنوي 2', label: 'قسمة للآب سنوي (اللهم والد النور)' },
    { file: 'قسمة للإبن سنوي 1', label: 'قسمة للإبن سنوي (أنت هو كلمة الآب)' },
    { file: 'قسمة للإبن سنوي 2', label: 'قسمة للإبن سنوي (أيها الكائن الذي كان)' },
    { file: 'قسمة للابن - غريغوري', label: 'قسمة للابن (القداس الغريغوري)' },
  ],
  salat_khodoaa_llab: 'صلاة خضوع للاب',
  alqodsat_llqediseen: 'القدسات للقديسين',
  alaatraaf: [
    { file: 'الاعتراف', label: 'باسيلي' },
    { file: 'الاعتراف - غريغوري', label: 'غريغوري' },
  ],
};

/**
 * Great Lent config (أيام الصوم الكبير). Also the base for Jonah's fast —
 * per St-Takla, Ritual Questions 94: «كل ما يُقال في أيام الصوم الكبير يُقال
 * في أيام صوم يونان» (except doxologies, which are outside this config) — and
 * kept as the Holy Week base, as before (Holy Week specifics are still open
 * liturgical questions).
 *
 * Lent-specific parts and their sources:
 * - naiv_santy «نيف سنتي»: said after سوتيس آمين on fast days —
 *   st-takla.org Maradat-217 «هذه تقال بعد سوتيس آمين في أيام الصوم».
 * - mi_ghalo «لحن ميغالو»: Great Lent Sundays after the Synaxarium —
 *   st-takla.org Maradat-220 «لحن آحاد الصوم المقدس وجمعة ختام الصوم بعد
 *   السنكسار» (kept here for Sundays; the service removes it on other days).
 * - marad_alangel: Sat/Sun response «أبانا الذي» (Maradat-222); weekdays get
 *   «تي هيريني» (Maradat-223) — the service swaps by weekday.
 * - esbasmos_adam / asbasmos_wates / el_qisma: Lent versions
 *   (content-staging/liturgy «الصوم الكبير» files).
 */
export const greatLentConfig: LiturgyConfigFile = {
  ...annualConfig,
  // الليلويا إي إ: response of the Lamb's procession on Great Lent weekdays
  // (not Sat/Sun) — st-takla.org Maradat-216 + athanasiusdeacons ViewHymns
  // 333. Placed after مجدا واكراما; the service removes it on weekends, the
  // preparation week, and outside Lent/Jonah.
  aliloia_ei_e: 'الليلويا إي إ',
  // الصوم الكبير says انثو تي شوري (athanasiusdeacons 2737: «أما في الصوم
  // فيقال انثو تي شوري»; also Maradat-218).
  te_shory: 'انثو تي شوري',
  mi_ghalo: 'لحن ميغالو',
  marad_alangel: 'مرد إنجيل أحاد وسبوت الصوم الكبير',
  esbasmos_adam: 'اسبسمس ادام للصوم الكبير',
  asbasmos_wates: [
    { file: 'اسبسمس واطس الصوم الكبير', label: 'اسبسمس واطس' },
    { file: 'اسبسمس واطس ثانى للصوم الكبير', label: 'اسبسمس واطس ثاني' },
  ],
  el_qisma: [
    { file: 'قسمة للآب في الصوم الكبير المقدس', label: 'قسمة للآب في الصوم الكبير المقدس' },
    { file: 'قسمة للإبن في أيام صوم الأربعين المقدس', label: 'قسمة للإبن في أيام صوم الأربعين المقدس' },
  ],
};

// Rebuild in canonical key order: spread+override appends new keys at the end,
// but slide order follows key order — الليلويا إي إ after مجدا واكراما and
// ميغالو after السنكسار (نيف سنتي is already ordered after ني صافيف in the
// annual base).
const lentOrdered: LiturgyConfigFile = {};
for (const key of Object.keys(annualConfig)) {
  lentOrdered[key] = greatLentConfig[key];
  if (key === 'magdan_w_ekraman') lentOrdered.aliloia_ei_e = greatLentConfig.aliloia_ei_e;
  if (key === 'synaxarium') lentOrdered.mi_ghalo = greatLentConfig.mi_ghalo;
}
export const greatLentConfigOrdered: LiturgyConfigFile = lentOrdered;
