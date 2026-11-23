import { describe, it, expect } from 'vitest';
import { ReadingLineAssembler } from '../core/presentation/ReadingLineAssembler';

describe('ReadingLineAssembler', () => {
  it('keeps languages attached to their source row', () => {
    const result = ReadingLineAssembler.buildLines({
      rows: [
        { id: 'r1', co: 'Ⲁ', arCo: 'ألفا', ar: 'ألف' },
        { id: 'r2', co: 'Ⲃ', arCo: 'بيتا', ar: 'باء' },
      ],
    });
    expect(result.map((line) => line.text)).toEqual(['ألف', 'ألفا', 'Ⲁ', 'باء', 'بيتا', 'Ⲃ']);
    expect(result.map((line) => line.lang_type)).toEqual([
      'arabic', 'coptic_arabized', 'coptic', 'arabic', 'coptic_arabized', 'coptic',
    ]);
  });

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
      lang_type: 'arabic',
      text: 'السلام لجميعكم',
      speaker: 'الكاهن',
    });
    expect(lines[1]).toEqual({
      id: 1,
      lang_type: 'coptic_arabized',
      text: 'ايريني باسي',
      speaker: 'الكاهن',
    });
    expect(lines[2]).toEqual({
      id: 2,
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
});
