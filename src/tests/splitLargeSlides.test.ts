import { describe, it, expect } from 'vitest';
import { groupIntoIntegratedRows, computeSlidePages } from '../utils/computeSlidePages';
import { splitLargeSlides } from '../utils/splitLargeSlides';

describe('Slide Splitting Logic', () => {
  it('groups flat lines into integrated rows matching Arabic, Coptic Arabized, and Coptic', () => {
    const lines = [
      { id: 0, lang_type: 'arabic' as const, text: 'قدوس الله' },
      { id: 1, lang_type: 'coptic_arabized' as const, text: 'اجيوس او ثيئوس' },
      { id: 2, lang_type: 'coptic' as const, text: 'Agioc o Qeoc' },
      { id: 3, lang_type: 'arabic' as const, text: 'قدوس القوي' },
      { id: 4, lang_type: 'coptic_arabized' as const, text: 'اجيوس اسشيروس' },
      { id: 5, lang_type: 'coptic' as const, text: 'Agioc Icxuroc' },
    ];

    const rows = groupIntoIntegratedRows(lines);
    expect(rows.length).toBe(2);
    expect(rows[0].arabic?.text).toBe('قدوس الله');
    expect(rows[0].copticArabized?.text).toBe('اجيوس او ثيئوس');
    expect(rows[0].copticScript?.text).toBe('Agioc o Qeoc');

    expect(rows[1].arabic?.text).toBe('قدوس القوي');
  });

  it('computes slide pages correctly when height allows single page', () => {
    const lines = [
      { id: 0, lang_type: 'arabic' as const, text: 'نص قصير' },
    ];

    const mockMeasure = {
      arabicParagraph: () => 40,
      findBalancedRatios: () => [1, 1, 1],
      measureRowWithRatios: () => 40,
      splitFullRowSynchronizedWithRatios: () => [],
    };

    const pages = computeSlidePages(lines, 'single', 400, 20, 28, mockMeasure as any, () => []);
    expect(pages.length).toBe(1);
    expect(pages[0].length).toBe(1);
  });

  it('splits slides into multiple pages when content exceeds maxHeight', async () => {
    const slides = [
      {
        id: 'slide-1',
        section_code: 'gospel',
        section_name: 'الإنجيل',
        title: 'الإنجيل',
        lines: Array.from({ length: 20 }, (_, i) => ({
          id: i,
          lang_type: 'arabic' as const,
          text: `هذه جملة تجريبية طويلة لاختبار تقسيم الشرائح رقم ${i + 1}`,
        })),
      },
    ];

    // Mock measure returning 60px per row
    const mockMeasure = {
      arabicParagraph: () => 60,
      findBalancedRatios: () => [1, 1, 1],
      measureRowWithRatios: () => ({ height: 60, width: 600 }),
      splitFullRowSynchronizedWithRatios: () => null,
    };

    // Container height is 200px -> each page fits max ~2-3 rows -> must split into multiple sub-slides
    const result = await splitLargeSlides(slides, 200, 28, 800, mockMeasure as any);
    expect(result.totalOriginalSlides).toBe(1);
    expect(result.totalSplitSlides).toBeGreaterThan(1);
    expect(result.slides[0].id).toContain('slide-1_p');
  });
});
