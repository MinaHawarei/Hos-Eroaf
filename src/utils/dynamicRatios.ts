/**
 * Shared column-width ratio calculation for the presentation reader.
 *
 * Both the packing side (computeSlidePages) and the render side
 * (SplitViewReader) MUST use the exact same ratios, otherwise the measured
 * row heights disagree with the rendered ones and pages under-fill or
 * overflow. These functions used to live privately inside SplitViewReader
 * while the paginator used a different (per-row, height-balanced) strategy.
 */

/**
 * Calculates the effective text length for column width distribution.
 * Ignores spaces, punctuation, and kashida characters to focus on actual content.
 */
export function getEffectiveTextLength(text: string): number {
    if (!text) return 0;
    // Remove spaces, punctuation, and kashida (tatweel) characters
    return text.replace(/[\s\u0640\u061F\u060C\u061B\u061E\u066A-\u066D\u06D4]+/g, '').length;
}

/**
 * Calculates dynamic column width ratios based on actual content length.
 *
 * @param texts Array of text strings for each column (1-3 columns)
 * @returns Array of ratios that sum to 1 (e.g., [0.4, 0.6] for two columns)
 */
export function calculateDynamicRatios(texts: string[]): number[] {
    // Filter out empty texts
    const validTexts = texts.filter(t => t && t.trim().length > 0);
    const columnCount = validTexts.length;

    // If only one column has content, it takes 100% width
    if (columnCount === 1) {
        return texts.map(t => (t && t.trim().length > 0 ? 1 : 0));
    }

    // Calculate effective lengths for all columns
    const lengths = texts.map(t => getEffectiveTextLength(t || ''));
    const totalLength = lengths.reduce((sum, len) => sum + len, 0);

    if (totalLength === 0) {
        // Fallback to equal distribution if no measurable content
        return texts.map(() => 1 / texts.length);
    }

    // Calculate initial ratios based on content length
    let ratios = lengths.map(len => len / totalLength);

    // Apply constraints to avoid extreme ratios
    const minRatio = 0.20; // Minimum 20% width for any column with content
    const maxRatio = 0.80; // Maximum 80% width for any single column

    // Apply minimum constraints
    let adjusted = ratios.map(r => Math.max(minRatio, Math.min(maxRatio, r)));

    // Renormalize to sum to 1
    const sum = adjusted.reduce((a, b) => a + b, 0);
    if (sum > 0) {
        adjusted = adjusted.map(r => r / sum);
    }

    return adjusted;
}
