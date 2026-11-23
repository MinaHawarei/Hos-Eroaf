export class TranscriptNormalizationService {
  /**
   * Normalize Arabic/Coptic-Arabized text for matching.
   */
  public normalize(text: string): string {
    if (!text) return '';

    // 1. Remove Arabic diacritics (Tashkeel)
    let res = text.replace(/[\u064B-\u065F\u0670]/g, '');

    // 2. Unify Alif variants (إ، أ، آ) -> ا
    res = res.replace(/[إأآ]/g, 'ا');

    // 3. Unify Taa Marbuta (ة) -> ه
    res = res.replace(/ة/g, 'ه');

    // 4. Unify Yaa (ى) -> ي
    res = res.replace(/ى/g, 'ي');

    // 5. Remove punctuation and special characters
    res = res.replace(/[،؛؟\.,:;!?\-\(\)\[\]«»"']/g, '');

    // 6. Collapse multiple spaces into one
    res = res.replace(/\s+/g, ' ');

    return res.trim();
  }
}
