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
});
