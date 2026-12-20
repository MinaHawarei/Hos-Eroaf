import { describe, it, expect } from 'vitest';
import { LiturgyConfigService } from '../core/liturgy/LiturgyConfigService';

describe('LiturgyConfigService', () => {
  const service = new LiturgyConfigService();

  it('returns annual liturgy config by default', () => {
    const config = service.getConfig('annual', 'الأحد');
    expect(config).toBeDefined();
    expect(config.magdan_w_ekraman).toBe('مجدا و اكراما');
    expect(config.aliloia_fay_be).toBe('الليلويا فاي بي');
  });

  // الليلويا rules — athanasiusdeacons 2737: فاي بي on Sat/Sun & fatr days,
  // جي افمفئي on fast days except Sat/Sun.
  it('keeps aliloia فاي بي on Great Lent weekends', () => {
    expect(service.getConfig('great_lent', 'الأحد').aliloia_fay_be).toBe('الليلويا فاي بي');
    expect(service.getConfig('great_lent', 'السبت').aliloia_fay_be).toBe('الليلويا فاي بي');
  });

  it('uses aliloia جي افمفئي on Great Lent weekdays', () => {
    expect(service.getConfig('great_lent', 'الأربعاء').aliloia_fay_be).toBe('الليلويا جي افمفئي');
  });

  it('uses aliloia جي افمفئي on every day of the other fasting seasons except weekends', () => {
    expect(service.getConfig('nativity_fast', 'الأربعاء').aliloia_fay_be).toBe('الليلويا جي افمفئي');
    expect(service.getConfig('apostles_fast', 'الإثنين').aliloia_fay_be).toBe('الليلويا جي افمفئي');
    expect(service.getConfig('jonah_fast', 'الثلاثاء').aliloia_fay_be).toBe('الليلويا جي افمفئي');
    expect(service.getConfig('nativity_fast', 'الأحد').aliloia_fay_be).toBe('الليلويا فاي بي');
  });

  it('uses aliloia جي افمفئي on weekly Wednesday/Friday fasts in the annual season', () => {
    expect(service.getConfig('annual', 'الأربعاء').aliloia_fay_be).toBe('الليلويا جي افمفئي');
    expect(service.getConfig('annual', 'الجمعة').aliloia_fay_be).toBe('الليلويا جي افمفئي');
    expect(service.getConfig('annual', 'الإثنين').aliloia_fay_be).toBe('الليلويا فاي بي');
  });

  it('returns pentecost config for pentecost season', () => {
    const config = service.getConfig('pentecost', 'الأحد');
    expect(config).toBeDefined();
    expect(config.katany_khoros).toBe('كاطاني خوروس');
    expect(config.bikhristos_aftonf).toBe('بخريستوس افطونف');
  });

  it('uses the annual Esbasmos/fractions outside Great Lent, Holy Week, Jonah and Pentecost', () => {
    const lent = service.getConfig('great_lent', 'الأحد');
    expect(lent.esbasmos_adam).toBe('اسبسمس ادام للصوم الكبير');
    for (const season of ['annual', 'nativity_fast', 'apostles_fast']) {
      const config = service.getConfig(season, 'الأحد');
      expect(config.esbasmos_adam).toBe('اسبسمس ادام سنوي');
      expect(config.asbasmos_wates).toBe('اسبسمس واطس سنوي');
      expect(Array.isArray(config.el_qisma)).toBe(true);
    }
  });

  it("gives Jonah's fast the Great Lent parts (Ritual Questions 94)", () => {
    const jonah = service.getConfig('jonah_fast', 'الإثنين');
    expect(jonah.esbasmos_adam).toBe('اسبسمس ادام للصوم الكبير');
    expect(jonah.marad_alangel).toBe('مرد انجيل ايام الصوم');
    expect(jonah.marad_praxis).toBe('مرد ابركسيس ايام الصوم');
    expect(jonah.naiv_santy).toBe('نيف سنتي');
    expect('mi_ghalo' in jonah).toBe(false);
  });

  it('uses the annual gospel response outside Great Lent, Holy Week, Jonah and Pentecost', () => {
    for (const season of ['annual', 'nativity_fast', 'apostles_fast']) {
      const config = service.getConfig(season, 'الأحد');
      expect(config.marad_alangel).toBe('مرد انجيل سنوي');
    }
    const pentecost = service.getConfig('pentecost', 'الأحد');
    expect(pentecost.marad_alangel).toBe('مرد انجيل الخماسين');
  });

  it('splits the Great Lent gospel response: weekends أبانا الذي, weekdays تي هيريني', () => {
    expect(service.getConfig('great_lent', 'السبت').marad_alangel).toBe('مرد إنجيل أحاد وسبوت الصوم الكبير');
    expect(service.getConfig('great_lent', 'الأحد').marad_alangel).toBe('مرد إنجيل أحاد وسبوت الصوم الكبير');
    expect(service.getConfig('great_lent', 'الإثنين').marad_alangel).toBe('مرد انجيل ايام الصوم');
  });

  it('uses the Lent weekday Praxis response on Great Lent weekdays only', () => {
    expect(service.getConfig('great_lent', 'الثلاثاء').marad_praxis).toBe('مرد ابركسيس ايام الصوم');
    // Annual praxis response: شيري ني ماريا first, اري باميفي as the alternative
    // (athanasiusdeacons 2737). Lent weekends and the prep weekend keep it.
    const annualPraxis = [
      { file: 'شيري ني ماريا', label: 'شيري ني ماريا (سنوي)' },
      { file: 'اري باميفي', label: 'اري باميفي' },
    ];
    expect(service.getConfig('great_lent', 'الأحد').marad_praxis).toEqual(annualPraxis);
    expect(service.getConfig('annual', 'الثلاثاء').marad_praxis).toEqual(annualPraxis);
    expect(service.getConfig('great_lent', 'الأحد', true, 'gl-99-0').marad_praxis).toEqual(annualPraxis);
  });

  it('shows نيف سنتي on fast days (fast seasons and ordinary Wed/Fri)', () => {
    // st-takla.org Maradat-217: «تقال بعد سوتيس آمين في أيام الصوم»
    expect(service.getConfig('great_lent', 'الأربعاء').naiv_santy).toBe('نيف سنتي');
    expect(service.getConfig('nativity_fast', 'الأحد').naiv_santy).toBe('نيف سنتي');
    expect(service.getConfig('apostles_fast', 'الخميس').naiv_santy).toBe('نيف سنتي');
    expect(service.getConfig('annual', 'الأربعاء').naiv_santy).toBe('نيف سنتي');
    expect(service.getConfig('annual', 'الجمعة').naiv_santy).toBe('نيف سنتي');
    expect('naiv_santy' in service.getConfig('annual', 'الثلاثاء')).toBe(false);
    expect('naiv_santy' in service.getConfig('annual', 'الأحد')).toBe(false);
    expect('naiv_santy' in service.getConfig('pentecost', 'الأحد')).toBe(false);
    expect('naiv_santy' in service.getConfig('holy_week', 'الخميس')).toBe(false);
  });

  it('shows لحن ميغالو on Great Lent Saturdays, Sundays and the closing Friday only', () => {
    // st-takla.org Maradat-220: «آحاد الصوم المقدس وجمعة ختام الصوم» (+ Saturdays)
    expect(service.getConfig('great_lent', 'الأحد').mi_ghalo).toBe('لحن ميغالو');
    expect(service.getConfig('great_lent', 'السبت').mi_ghalo).toBe('لحن ميغالو');
    expect(service.getConfig('great_lent', 'الجمعة', true, 'gl-7-5').mi_ghalo).toBe('لحن ميغالو');
    expect('mi_ghalo' in service.getConfig('great_lent', 'الجمعة', true, 'gl-3-5')).toBe(false);
    expect('mi_ghalo' in service.getConfig('great_lent', 'الأحد', true, 'gl-99-0')).toBe(false);
    expect('mi_ghalo' in service.getConfig('annual', 'الأحد')).toBe(false);
    expect('mi_ghalo' in service.getConfig('nativity_fast', 'الأحد')).toBe(false);
    expect('mi_ghalo' in service.getConfig('jonah_fast', 'الاثنين')).toBe(false);
  });

  it('applies the Palm Sunday rite (gl-7-0) — دلال أسبوع الآلام 88', () => {
    const c = service.getConfig('great_lent', 'الأحد', true, 'gl-7-0');
    expect(c.evlogimenos).toBe('افلوجيمينوس');
    expect(c.gales_fawq_alsharobeem).toBe('الجالس فوق الشاروبيم احد الشعانين');
    expect(c.marad_alangel).toBe('مردات اناجيل الشعانين');
    expect(c.hoshanna_baad_al3eza).toBe('هوشعنا في الأعالي');
    expect(c.esbasmos_adam).toBe('اسبسمس ادام احد الشعانين');
    expect(c.mazmor_150_shaaneen).toBe('مزمور 150 بلحن الشعانين');
    expect(c.je_efizmarowout).toBe('مبارك الرب اف ازماروؤوت');
    for (const gone of ['synaxarium', 'mi_ghalo', 'naiv_santy']) {
      expect(gone in c, gone).toBe(false);
    }
    // Key order: افلوجيمينوس right after الإبركسيس
    const keys = Object.keys(c);
    expect(keys.indexOf('evlogimenos')).toBe(keys.indexOf('praxis') + 1);
    expect(keys.indexOf('gales_fawq_alsharobeem')).toBe(keys.indexOf('praxis') + 2);
  });

  it('selects the Virgin\'s hymn by fasting day — content-staging variants 80/81', () => {
    // Non-fasting days: طاي شوري
    expect(service.getConfig('annual', 'الثلاثاء').te_shory).toBe('طاي شوري');
    expect(service.getConfig('annual', 'الأحد').te_shory).toBe('طاي شوري');
    // Ordinary fasting Wednesdays/Fridays: تي شوري
    expect(service.getConfig('annual', 'الأربعاء').te_shory).toBe('تي شوري');
    expect(service.getConfig('annual', 'الجمعة').te_shory).toBe('تي شوري');
    // Nativity/Apostles fasts: weekdays تي شوري, weekends طاي شوري
    expect(service.getConfig('nativity_fast', 'الاثنين').te_shory).toBe('تي شوري');
    expect(service.getConfig('nativity_fast', 'الأحد').te_shory).toBe('طاي شوري');
    expect(service.getConfig('apostles_fast', 'الأربعاء').te_shory).toBe('تي شوري');
    // Great Lent and Jonah keep انثو تي شوري from the Lent base
    expect(service.getConfig('great_lent', 'الاثنين', true, 'gl-2-0').te_shory).toBe('انثو تي شوري');
    expect(service.getConfig('jonah_fast', 'الاثنين').te_shory).toBe('انثو تي شوري');
    // The preparation week follows the ordinary-day rule
    expect(service.getConfig('great_lent', 'الأربعاء', true, 'gl-99-3').te_shory).toBe('تي شوري');
    expect(service.getConfig('great_lent', 'الأحد', true, 'gl-99-0').te_shory).toBe('طاي شوري');
  });

  it('uses the Jonah Wednesday gospel response — Maradat-213', () => {
    expect(service.getConfig('jonah_fast', 'الأربعاء').marad_alangel).toBe('مرد انجيل اربعاء يونان');
    expect(service.getConfig('jonah_fast', 'الاثنين').marad_alangel).toBe('مرد انجيل ايام الصوم');
    expect(service.getConfig('great_lent', 'الأربعاء', true, 'gl-2-2').marad_alangel).toBe('مرد انجيل ايام الصوم');
  });

  it('applies the Holy Thursday rite (hw-thursday) — دلال أسبوع الآلام 356', () => {
    const c = service.getConfig('holy_week', 'الخميس', true, 'hw-thursday');
    expect(c.marad_alangel).toBe('مرد انجيل خميس العهد');
    expect(c.kanon_al_eman).toBe('قانون ايمان مختصر خميس العهد');
    expect(c.esbasmos_adam).toBe('اسبسمس ادام خميس العهد');
    expect(c.os_pireen).toBe('اوس بيرين');
    expect(c.el_qisma).toEqual([{ file: 'قسمة ذبح اسحق', label: 'قسمة ذبح إسحق (خميس العهد)' }]);
    for (const gone of ['aliloia_fay_be', 'sotis_amin', 'te_shory', 'catholic', 'praxis', 'marad_praxis', 'synaxarium', 'salat_alsoalh', 'el_magmaa', 'traheam', 'naiv_santy', 'marad_alqareouan', 'barakathom_al_mpkadasa']) {
      expect(gone in c, gone).toBe(false);
    }
    // Other Holy Week days keep the Lent base untouched by this rite
    const monday = service.getConfig('holy_week', 'الاثنين', true, 'hw-monday');
    expect('os_pireen' in monday).toBe(false);
  });

  it('gates bishop-presence hymns on the bishop setting', () => {
    for (const season of ['annual', 'pentecost']) {
      const withBishop = service.getConfig(season, 'الأحد', true);
      expect(withBishop.maro_etshasf).toBe('مارو اتشاسف');
      expect(withBishop.ne_saviv).toBe('ني صافيف');
      expect(withBishop.Salat_AlShoakr).toBe('صلاة الشكر - حضور الاسقف');
      const withoutBishop = service.getConfig(season, 'الأحد', false);
      // مارو إتشاسف is said either way; only the ending changes (St-Takla
      // St-Basilious-Mass-016 prints both forms), and ني صافيف is omitted.
      expect(withoutBishop.maro_etshasf).toBe('مارو اتشاسف - عدم حضور الاسقف');
      expect('ne_saviv' in withoutBishop).toBe(false);
      // صلاة الشكر: St-Takla Mass-006 and the Coptic Wave taks print the plain
      // form; the pope/bishop commemoration belongs to the bishop form.
      expect(withoutBishop.Salat_AlShoakr).toBe('صلاة الشكر');
    }
  });

  it('never points to a Cyril alternative that is a copy of Basil', () => {
    const config = service.getConfig('annual', 'الأحد');
    const files = JSON.stringify(config);
    expect(files).not.toContain('مستحق و عادل - كيرلسي');
  });
});
