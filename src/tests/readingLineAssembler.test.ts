import { describe, it, expect } from 'vitest';
import { ReadingLineAssembler } from '../core/presentation/ReadingLineAssembler';

describe('ReadingLineAssembler', () => {
  it('builds interleaved lines from reading payload', () => {
    const reading = {
      speaker: 'الكاهن',
      text_ar: ['السلام لجميعكم', 'ولروحك أيضا'],
      text_ar_co: ['ايريني باسي', 'كي تو بنفماتي سو'],
      text_co: ['Iryny pasi', 'Ke to pnevmati so'],
    };

    const lines = ReadingLineAssembler.buildLines(reading);
    expect(lines.length).toBe(6);

    expect(lines[0]).toEqual({
      id: 0,
      rowId: '0:0',
      lang_type: 'arabic',
      text: 'السلام لجميعكم',
      speaker: 'الكاهن',
    });
    expect(lines[1]).toEqual({
      id: 1,
      rowId: '0:0',
      lang_type: 'coptic_arabized',
      text: 'ايريني باسي',
      speaker: 'الكاهن',
    });
    expect(lines[2]).toEqual({
      id: 2,
      rowId: '0:0',
      lang_type: 'coptic',
      text: 'Iryny pasi',
      speaker: 'الكاهن',
    });

    expect(lines[3].lang_type).toBe('arabic');
    expect(lines[4].lang_type).toBe('coptic_arabized');
    expect(lines[5].lang_type).toBe('coptic');
  });

  it('detects if reading has coptic', () => {
    const linesWithCoptic = ReadingLineAssembler.buildLines({
      text_ar: ['نص عربي'],
      text_ar_co: ['نص معرب'],
    });
    expect(ReadingLineAssembler.readingHasCoptic(linesWithCoptic)).toBe(true);

    const linesWithoutCoptic = ReadingLineAssembler.buildLines({
      text_ar: ['نص عربي فقط'],
    });
    expect(ReadingLineAssembler.readingHasCoptic(linesWithoutCoptic)).toBe(false);
  });

  it('matches PHP empty and scalar string casting rules', () => {
    const lines = ReadingLineAssembler.buildLines({
      text_ar: ['0', ' ', 0, false, null, 12, true],
      text_ar_co: [[], 'قبطي معرب'],
      text_co: ['قبطي'],
    });

    expect(lines.map(({ lang_type, text }) => [lang_type, text])).toEqual([
      ['coptic', 'قبطي'],
      ['arabic', ' '],
      ['coptic_arabized', 'قبطي معرب'],
      ['arabic', '12'],
      ['arabic', '1'],
    ]);
  });
});
