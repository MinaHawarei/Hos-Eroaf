import { describe, expect, it } from 'vitest';
import { TranscriptMatchingService } from '../core/stt/TranscriptMatchingService';

describe('TranscriptMatchingService PHP compatibility', () => {
  const matcher = new TranscriptMatchingService();
  const lines = [{ id: 7, text: 'ب', lang_type: 'arabic' as const }];

  it('uses PHP empty() behavior for the transcript "0"', () => {
    expect(matcher.findBestMatch('0', lines)).toEqual({ lineId: null, mode: 'arabic', confidence: 0 });
  });

  it('uses UTF-8 byte Levenshtein distance with a character-count denominator', () => {
    const result = matcher.findBestMatch('ا', lines);
    expect(result.lineId).toBeNull();
    expect(result.confidence).toBeLessThan(0.2);
  });
});
