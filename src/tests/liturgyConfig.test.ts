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

  it('modifies aliloia_fay_be for great lent Sunday', () => {
    const config = service.getConfig('great_lent', 'الأحد');
    expect(config.aliloia_fay_be).toBe('الليلويا جي افمفئي');
  });

  it('modifies aliloia_fay_be for regular fasting days (Wednesday / Friday)', () => {
    const configWed = service.getConfig('nativity_fast', 'الأربعاء');
    expect(configWed.aliloia_fay_be).toBe('الليلويا جي افمفئي');

    const configFri = service.getConfig('apostles_fast', 'الجمعة');
    expect(configFri.aliloia_fay_be).toBe('الليلويا جي افمفئي');
  });

  it('returns pentecost config for pentecost season', () => {
    const config = service.getConfig('pentecost', 'الأحد');
    expect(config).toBeDefined();
    expect(config.katany_khoros).toBe('كاطاني خوروس');
    expect(config.bikhristos_aftonf).toBe('بخريستوس افطونف');
  });

  it('uses the annual Esbasmos/fractions outside Great Lent, Holy Week and Pentecost', () => {
    const lent = service.getConfig('great_lent', 'الأحد');
    expect(lent.esbasmos_adam).toBe('اسبسمس ادام للصوم الكبير');
    for (const season of ['annual', 'nativity_fast', 'jonah_fast', 'apostles_fast']) {
      const config = service.getConfig(season, 'الأحد');
      expect(config.esbasmos_adam).toBe('اسبسمس ادام سنوي');
      expect(config.asbasmos_wates).toBe('اسبسمس واطس سنوي');
      expect(Array.isArray(config.el_qisma)).toBe(true);
    }
  });

  it('uses the annual gospel response outside Great Lent, Holy Week and Pentecost', () => {
    const lent = service.getConfig('great_lent', 'الأحد');
    expect(lent.marad_alangel).toBe('مرد إنجيل أحاد وسبوت الصوم الكبير');
    const pentecost = service.getConfig('pentecost', 'الأحد');
    expect(pentecost.marad_alangel).toBe('مرد انجيل الخماسين');
    for (const season of ['annual', 'nativity_fast', 'jonah_fast', 'apostles_fast']) {
      const config = service.getConfig(season, 'الأحد');
      expect(config.marad_alangel).toBe('مرد انجيل سنوي');
    }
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
