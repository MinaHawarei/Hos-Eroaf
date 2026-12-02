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
    expect(service.getConfig('great_lent', 'الأحد').marad_praxis).toBe('اري باميفي');
    expect(service.getConfig('annual', 'الثلاثاء').marad_praxis).toBe('اري باميفي');
  });

  it('shows نيف سنتي only on fast days (Great Lent / Jonah base)', () => {
    expect(service.getConfig('great_lent', 'الأربعاء').naiv_santy).toBe('نيف سنتي');
    expect('naiv_santy' in service.getConfig('annual', 'الأربعاء')).toBe(false);
    expect('naiv_santy' in service.getConfig('pentecost', 'الأحد')).toBe(false);
  });

  it('shows لحن ميغالو only on Great Lent Sundays', () => {
    expect(service.getConfig('great_lent', 'الأحد').mi_ghalo).toBe('لحن ميغالو');
    expect('mi_ghalo' in service.getConfig('great_lent', 'السبت')).toBe(false);
    expect('mi_ghalo' in service.getConfig('annual', 'الأحد')).toBe(false);
    expect('mi_ghalo' in service.getConfig('nativity_fast', 'الأحد')).toBe(false);
  });

  it('gates bishop-presence hymns on the bishop setting', () => {
    for (const season of ['annual', 'pentecost']) {
      const withBishop = service.getConfig(season, 'الأحد', true);
      expect(withBishop.maro_etshasf).toBe('مارو اتشاسف');
      expect(withBishop.ne_saviv).toBe('ني صافيف');
      expect(withBishop.Salat_AlShoakr).toBe('صلاة الشكر - حضور الاسقف');
      const withoutBishop = service.getConfig(season, 'الأحد', false);
      expect('maro_etshasf' in withoutBishop).toBe(false);
      expect('ne_saviv' in withoutBishop).toBe(false);
      // The thanksgiving prayer keeps its bishop clause; an empty name
      // renders as a placeholder at display time (contentManager).
      expect(withoutBishop.Salat_AlShoakr).toBe('صلاة الشكر - حضور الاسقف');
    }
  });

  it('never points to a Cyril alternative that is a copy of Basil', () => {
    const config = service.getConfig('annual', 'الأحد');
    const files = JSON.stringify(config);
    expect(files).not.toContain('مستحق و عادل - كيرلسي');
  });
});
