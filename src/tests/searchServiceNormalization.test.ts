import { describe, it, expect } from 'vitest';
import { SearchService } from '@/services/SearchService';
import { ArabicNormalizer } from '@/core/utils/ArabicNormalizer';

describe('SearchService Normalization Parity', () => {
  const testCases = [
    'بِسْمِ اللَّهِ الرَّحْمَٰنِ الرَّحِيمِ',
    'الْقُدَّاسُ الإِلَهِيُّ',
    'أَبَانَا الَّذِي فِي السَّمَاوَاتِ',
    'يَا رَبَّنَا يَسُوعُ الْمَسِيحُ',
    'صَــلَاةُ الشُّـــكْرِ',
    'كَنِيسَةٌ مُقَدَّسَةٌ جَامِعَةٌ رَسُولِيَّةٌ',
    'مَـرْيَـمُ الْعَـذْرَاءُ',
    'إِسْطِفَانُوس رَئِيسُ الشَّمَامِسَةِ',
    'الْإِنْجِيلُ الْمُقَدَّسُ كَمَا كَتَبَهُ مَتَّى',
    'مَجْدًا لِلْآبِ وَالِابْنِ وَالرُّوحِ الْقُدُسِ',
    'مُؤْمِنِينَ بِرَبِّنَا وَمُخَلِّصِنَا',
    'قِرَاءَاتٌ مُخْتَلِفَةٌ',
    '',
  ];

  it('SearchService.normalizeArabic matches ArabicNormalizer.normalize exactly', () => {
    for (const text of testCases) {
      const searchNorm = SearchService.normalizeArabic(text);
      const coreNorm = ArabicNormalizer.normalize(text).toLowerCase();
      expect(searchNorm).toBe(coreNorm);
    }
  });

  it('correctly matches queries ignoring diacritics and hamza variations', () => {
    expect(SearchService.isMatch('القداس', 'الْقُدَّاسُ الإِلَهِيُّ')).toBe(true);
    expect(SearchService.isMatch('ابانا', 'أَبَانَا الَّذِي')).toBe(true);
    expect(SearchService.isMatch('صلاة', 'صَــلَاةُ الشُّـــكْرِ')).toBe(true);
    expect(SearchService.isMatch('كنيسه', 'كَنِيسَةٌ')).toBe(true);
  });
});
