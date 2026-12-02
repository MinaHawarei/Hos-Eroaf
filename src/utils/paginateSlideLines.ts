import { TextPaginator } from './TextPaginator';
import { computeSlidePages } from './computeSlidePages';
import { calculateDynamicRatios } from './dynamicRatios';
import {
    linesHaveCopticScript,
    paginationTolerancePx,
    resolveMultiColumnMode,
} from './presentationLayout';

/**
 * A single display line (mirrors the reader's Line shape).
 */
export interface PaginatableDisplayLine {
    id: number;
    lang_type: 'arabic' | 'coptic_arabized' | 'coptic';
    text: string;
    speaker?: string;
    intonation?: string;
    conclusion?: string;
}

interface IntegratedRow<T extends PaginatableDisplayLine = PaginatableDisplayLine> {
    id: number;
    arabic: T;
    copticArabized: T;
    copticScript: T | null;
    speaker?: string;
    isSplit?: boolean;
    parentId?: number;
}

function groupRows<T extends PaginatableDisplayLine>(lines: T[]): IntegratedRow<T>[] {
    const rows: IntegratedRow<T>[] = [];
    let rowId = 0;
    const arabicLines: T[] = [];
    const arcopticLines: T[] = [];
    const copticLines: T[] = [];

    for (const line of lines) {
        if (line.lang_type === 'arabic') arabicLines.push(line);
        else if (line.lang_type === 'coptic_arabized') arcopticLines.push(line);
        else if (line.lang_type === 'coptic') copticLines.push(line);
    }

    const maxRows = Math.max(arabicLines.length, arcopticLines.length, copticLines.length);
    for (let i = 0; i < maxRows; i++) {
        const arabic = arabicLines[i] || null;
        const copticArabized = arcopticLines[i] || null;
        const copticScript = copticLines[i] || null;
        const speaker = arabic?.speaker || copticArabized?.speaker || copticScript?.speaker;
        if (arabic || copticArabized || copticScript) {
            rows.push({
                id: rowId++,
                arabic: arabic || ({ id: -1, lang_type: 'arabic', text: '', speaker } as T),
                copticArabized: copticArabized || ({ id: -1, lang_type: 'coptic_arabized', text: '', speaker } as T),
                copticScript: copticScript || null,
                speaker,
            });
        }
    }
    return rows;
}

function flattenRows<T extends PaginatableDisplayLine>(rows: IntegratedRow<T>[]): T[] {
    const result: T[] = [];
    for (const row of rows) {
        result.push(row.arabic);
        result.push(row.copticArabized);
        if (row.copticScript) result.push(row.copticScript);
    }
    return result;
}

function splitRow<T extends PaginatableDisplayLine>(
    row: IntegratedRow<T>,
    maxHeightPx: number,
    measureAdapter: any,
    paginator: TextPaginator
): IntegratedRow<T>[] {
    const arabicText = row.arabic.text;
    const copticArabizedText = row.copticArabized.text;
    const copticScriptText = row.copticScript?.text || '';
    const hasCopticScript = copticScriptText.trim().length > 0;

    const rowHeight = hasCopticScript
        ? measureAdapter.tripleRow(arabicText, copticArabizedText, copticScriptText)
        : measureAdapter.dualRow(arabicText, copticArabizedText);

    if (rowHeight <= maxHeightPx) return [row];

    const arabicChunks = paginator.paginate(arabicText, maxHeightPx);
    if (arabicChunks.length <= 1) return [row];

    const copticArabizedChunks = paginator.paginate(copticArabizedText, maxHeightPx);
    const copticScriptChunks = hasCopticScript ? paginator.paginate(copticScriptText, maxHeightPx) : [];

    const targetChunks = Math.max(arabicChunks.length, copticArabizedChunks.length, copticScriptChunks.length);
    const padArray = (arr: string[], len: number): string[] => {
        const padded = [...arr];
        while (padded.length < len) padded.push('');
        return padded;
    };

    const paddedArabic = padArray(arabicChunks, targetChunks);
    const paddedCopAr = padArray(copticArabizedChunks, targetChunks);
    const paddedCop = padArray(copticScriptChunks, targetChunks);

    const splitRows: IntegratedRow<T>[] = [];
    for (let i = 0; i < targetChunks; i++) {
        splitRows.push({
            id: row.id * 10000 + i,
            arabic: { ...row.arabic, text: paddedArabic[i] },
            copticArabized: { ...row.copticArabized, text: paddedCopAr[i] },
            copticScript: row.copticScript ? { ...row.copticScript, text: paddedCop[i] } : null,
            speaker: row.speaker,
            isSplit: true,
            parentId: row.id,
        });
    }
    return splitRows;
}

/**
 * Paginates a slide's lines into pages that fit a given height — the exact
 * pipeline SplitViewReader uses, extracted so the presentation can compute
 * every slide's pages up front (at preparation time) instead of measuring
 * each slide lazily when its turn comes during the show.
 *
 * @returns Array of pages, each an array of lines. Always at least one page.
 */
export function paginateSlideLines<T extends PaginatableDisplayLine>(
    lines: T[],
    hasCoptic: boolean,
    maxContentHeight: number,
    fontSizePx: number,
    widthPx: number,
    columnRatios?: number[],
    reservedBarsPx = 0
): T[][] {
    if (!lines || lines.length === 0) return [];

    // Slides showing an intonation bar (first page) or conclusion bar (last
    // page) reserve that bar's height so those pages never overflow the slot.
    const effectiveMax = Math.max(120, maxContentHeight - reservedBarsPx);

    const widthForMeasure = Math.max(280, widthPx || 960);
    const hasCopticScript = linesHaveCopticScript(lines);
    const columnMode = resolveMultiColumnMode(hasCoptic, hasCopticScript);
    const isMultiColumn = columnMode === 'dual' || columnMode === 'triple';
    const tolerance = paginationTolerancePx(effectiveMax);

    const paginator = new TextPaginator('slide-content-enter', fontSizePx, widthForMeasure);
    paginator.setContentWidth(widthForMeasure);

    const measureAdapter = {
        arabicParagraph: (t: string) => paginator.measureArabicParagraphHeight(t),
        dualRow: (ar: string, copAr: string) => paginator.measureFullRowHeight(ar, copAr, '', false),
        tripleRow: (ar: string, copAr: string, cop: string) => paginator.measureFullRowHeight(ar, copAr, cop, true),
        fullRowHeight: (ar: string, copAr: string, cop: string, triple: boolean) =>
            paginator.measureFullRowHeight(ar, copAr, cop, triple),
        measureRowWithRatios: (ar: string, copAr: string, cop: string, triple: boolean, ratios: number[]) =>
            paginator.measureRowWithRatios(ar, copAr, cop, triple, ratios),
        findBalancedRatios: (ar: string, copAr: string, cop: string, triple: boolean) =>
            paginator.findBalancedRatios(ar, copAr, cop, triple),
        splitFullRowSynchronizedWithRatios: (
            ar: string, copAr: string, cop: string, triple: boolean, maxH: number, ratios: number[]
        ) => paginator.splitFullRowSynchronizedWithRatios(ar, copAr, cop, triple, maxH, ratios),
    };

    let linesForPagination: T[];
    if (isMultiColumn) {
        const integratedRows = groupRows(lines);
        const processedRows: IntegratedRow<T>[] = [];
        for (const row of integratedRows) {
            const rowHasContent =
                row.arabic.text.trim() || row.copticArabized.text.trim() || (row.copticScript?.text || '').trim();
            if (!rowHasContent) continue;

            const rowHeight =
                columnMode === 'triple' && row.copticScript?.text?.trim()
                    ? measureAdapter.tripleRow(row.arabic.text, row.copticArabized.text, row.copticScript.text || '')
                    : measureAdapter.dualRow(row.arabic.text, row.copticArabized.text);

            if (rowHeight > effectiveMax - 100) {
                processedRows.push(...splitRow(row, effectiveMax - 100, measureAdapter, paginator));
            } else {
                processedRows.push(row);
            }
        }
        linesForPagination = flattenRows(processedRows);
    } else {
        linesForPagination = lines;
    }

    // Column ratios from the slide's ORIGINAL lines — the same input
    // SplitViewReader's render uses — so measured pages match the render.
    const combinedAr = lines.filter(l => l.lang_type === 'arabic').map(l => l.text ?? '').join(' ');
    const combinedCopAr = lines.filter(l => l.lang_type === 'coptic_arabized').map(l => l.text ?? '').join(' ');
    const combinedCop = lines.filter(l => l.lang_type === 'coptic').map(l => l.text ?? '').join(' ');
    let ratiosOverride: number[] | undefined = columnRatios;
    if (!ratiosOverride && columnMode === 'triple' && combinedCop.trim().length > 0) {
        ratiosOverride = calculateDynamicRatios([combinedAr, combinedCopAr, combinedCop]);
    } else if (!ratiosOverride && (columnMode === 'dual' || columnMode === 'triple')) {
        const r = calculateDynamicRatios([combinedAr, combinedCopAr]);
        ratiosOverride = r.length >= 2 ? [r[0], r[1]] : [0.5, 0.5];
    }

    const computedPages = computeSlidePages(
        linesForPagination,
        columnMode,
        effectiveMax,
        tolerance,
        fontSizePx,
        measureAdapter,
        (text: string, maxH: number) => paginator.paginate(text, maxH),
        ratiosOverride
    ) as T[][];

    paginator.cleanup();
    return computedPages.length > 0 ? computedPages : [linesForPagination];
}
