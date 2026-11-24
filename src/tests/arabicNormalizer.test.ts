import { describe, it, expect } from 'vitest';
import { ArabicNormalizer } from '../core/utils/ArabicNormalizer';

describe('ArabicNormalizer', () => {
  it('removes tashkeel (diacritics) and tatweel', () => {
    const textWithTashkeel = 'الْحَمْدُ لِلَّـهِ رَبِّ الْعَالَمِينَ';
    const normalized = ArabicNormalizer.normalize(textWithTashkeel);
    expect(normalized).toBe('الحمد لله رب العالمين');
  });

  it('normalizes hamza variants to plain alif', () => {
    expect(ArabicNormalizer.normalize('إيمان')).toBe('ايمان');
    expect(ArabicNormalizer.normalize('أحمد')).toBe('احمد');
    expect(ArabicNormalizer.normalize('آمين')).toBe('امين');
    expect(ArabicNormalizer.normalize('مؤمن')).toBe('مومن');
    expect(ArabicNormalizer.normalize('رئيس')).toBe('رييس');
  });

  it('normalizes alif maqsura and ya', () => {
    expect(ArabicNormalizer.normalize('هدى')).toBe('هدي');
    expect(ArabicNormalizer.normalize('علي')).toBe('علي');
  });

  it('normalizes ta marbuta to ha', () => {
    expect(ArabicNormalizer.normalize('كنيسة')).toBe('كنيسه');
    expect(ArabicNormalizer.normalize('صلاة')).toBe('صلاه');
  });

  it('collapses multiple spaces and trims', () => {
    expect(ArabicNormalizer.normalize('  هوس    إيروف   ')).toBe('هوس ايروف');
  });

  it('handles empty or null string gracefully', () => {
    expect(ArabicNormalizer.normalize('')).toBe('');
    expect(ArabicNormalizer.normalize('0')).toBe('');
  });
});
