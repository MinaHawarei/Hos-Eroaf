import { describe, expect, it } from 'vitest';
import { hasPresentBishop } from '../services/webContentSource';

describe('hasPresentBishop (web path)', () => {
  it('is false when nothing names a bishop', () => {
    expect(hasPresentBishop({})).toBe(false);
    expect(hasPresentBishop({ bishopname: '', diocesan_bishop: null, visiting_bishops: [] })).toBe(false);
    expect(hasPresentBishop({ bishopname: '   ' })).toBe(false);
  });

  it('is true when the diocesan bishop has a name', () => {
    expect(hasPresentBishop({ diocesan_bishop: { name: 'الأنبا مكسيموس' } })).toBe(true);
  });

  it('is true when only a visiting bishop has a name', () => {
    expect(hasPresentBishop({ visiting_bishops: [{ name: 'الأنبا أنطونيوس' }] })).toBe(true);
    expect(hasPresentBishop({ visiting_bishops: [{ name: '' }, { name: 'الأنبا يوحنا' }] })).toBe(true);
  });

  it('ignores non-string names', () => {
    expect(hasPresentBishop({ bishopname: 42, diocesan_bishop: { name: null } })).toBe(false);
  });
});
