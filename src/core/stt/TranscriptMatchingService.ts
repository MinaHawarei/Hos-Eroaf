export interface MatchableLine {
  id: number;
  text: string;
  normalized_text?: string;
  lang_type: 'arabic' | 'coptic_arabized' | 'coptic';
}

export interface MatchResult {
  lineId: number | null;
  mode: string;
  confidence: number;
}

export class TranscriptMatchingService {
  public findBestMatch(transcript: string, lines: MatchableLine[]): MatchResult {
    if (!transcript || transcript === '0') {
      return { lineId: null, mode: 'arabic', confidence: 0 };
    }

    let bestMatch: MatchableLine | null = null;
    let highestScore = 0;
    let detectedMode = 'arabic';

    for (const line of lines) {
      const targetText = line.normalized_text ?? line.text;
      const score = this.calculateSimilarity(transcript, targetText);

      if (score > highestScore) {
        highestScore = score;
        bestMatch = line;
        detectedMode = line.lang_type;
      }
    }

    // Confidence threshold
    if (highestScore < 0.2) {
      return { lineId: null, mode: detectedMode, confidence: highestScore };
    }

    return {
      lineId: bestMatch?.id ?? null,
      mode: detectedMode,
      confidence: highestScore,
    };
  }

  private calculateSimilarity(source: string, target: string): number {
    if (source === target) return 1.0;

    // PHP's levenshtein() compares UTF-8 bytes, while mb_strlen() counts
    // characters for the denominator. Keep that legacy scoring behavior.
    const lev = this.levenshtein(new TextEncoder().encode(source), new TextEncoder().encode(target));
    const maxLen = Math.max(Array.from(source).length, Array.from(target).length);

    if (maxLen === 0) return 0;

    return 1 - lev / maxLen;
  }

  private levenshtein(a: Uint8Array, b: Uint8Array): number {
    const an = a.length;
    const bn = b.length;
    if (an === 0) return bn;
    if (bn === 0) return an;

    const matrix: number[][] = [];
    for (let i = 0; i <= bn; ++i) matrix[i] = [i];
    for (let i = 0; i <= an; ++i) matrix[0][i] = i;

    for (let i = 1; i <= bn; ++i) {
      for (let j = 1; j <= an; ++j) {
        if (b[i - 1] === a[j - 1]) {
          matrix[i][j] = matrix[i - 1][j - 1];
        } else {
          matrix[i][j] = Math.min(
            matrix[i - 1][j - 1] + 1, // substitution
            matrix[i][j - 1] + 1,     // insertion
            matrix[i - 1][j] + 1      // deletion
          );
        }
      }
    }

    return matrix[bn][an];
  }
}
