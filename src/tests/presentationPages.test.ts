import { describe, expect, it } from 'vitest';
import { ReadingLineAssembler } from '../core/presentation/ReadingLineAssembler';
import { pageForAnchor, pageTracks, paginatePresentation, scripts, sourceRows, type FitPage } from '../core/presentation/presentationPages';

const byRows = (limit: number): FitPage => page => page.length <= limit;

describe('controller-owned presentation pages', () => {
    it('preserves gaps without moving a translation into its neighbor, and scopes rows per reading part', () => {
        const lines = [
            ...ReadingLineAssembler.buildLines({ text_ar: ['A', 'B', 'C'], text_co: ['a', '', 'c'] }, 'part-0'),
            ...ReadingLineAssembler.buildLines({ text_ar_co: ['', 'second part'] }, 'part-1'),
        ];
        const rows = sourceRows(lines);
        expect(rows.map(row => row.cells)).toEqual([
            { arabic: 'A', coptic: 'a' }, { arabic: 'B' }, { arabic: 'C', coptic: 'c' }, { coptic_arabized: 'second part' },
        ]);
        const [first, last] = paginatePresentation(rows, byRows(3), false);
        expect(pageTracks(first)).toEqual(['arabic', 'coptic']);
        expect(first[1].cells.coptic).toBeUndefined();
        expect(pageTracks(last)).toEqual(['coptic_arabized']);
        expect(new Set(rows.map(row => row.id)).size).toBe(4);
    });

    it('keeps the original characters and source IDs through partial rows, including combining marks and long words', () => {
        const rows = sourceRows(ReadingLineAssembler.buildLines({
            text_ar: ['سَلَام  عليكم\nالرحمةُ للجميع', 'آخر'], text_co: ['abcdefghijklmnop', 'Ou`wou'],
        }));
        const fit: FitPage = page => page.length <= 1 && scripts.every(key => (page[0]?.cells[key]?.length ?? 0) <= 8);
        const pages = paginatePresentation(rows, fit, false);
        expect(pages.length).toBeGreaterThan(3);
        expect(pages.every(page => fit(page))).toBe(true);
        for (const source of rows) {
            for (const script of scripts) {
                expect(pages.flat().filter(row => row.id === source.id).map(row => row.cells[script] ?? '').join('')).toBe(source.cells[script] ?? '');
            }
        }
        pages.forEach((page, index) => expect(pageForAnchor(pages, page[0])).toBe(index));
    });

    it('keeps cue order and supports speaker-separated Chroma preparation without altering normal content', () => {
        const rows = sourceRows([
            ...ReadingLineAssembler.buildLines({ speaker: 'أ', text_ar: ['ألف'] }, 'a'),
            ...ReadingLineAssembler.buildLines({ speaker: 'ب', text_ar: ['باء'] }, 'b'),
        ], 'افتتاح', 'ختام');
        expect(paginatePresentation(rows, byRows(12), false)[0].map(row => row.id)).toEqual(['intro', 'row:a:0', 'row:b:0', 'outro']);
        expect(paginatePresentation(rows, byRows(12), true).map(page => page.map(row => row.speaker))).toEqual([[undefined], ['أ'], ['ب'], [undefined]]);
    });

    it('does not guess pairing when a legacy insertion lacks source row IDs', () => {
        const rows = sourceRows([{ id: 0, lang_type: 'arabic', text: 'أ' }, { id: 1, lang_type: 'coptic', text: 'A' }]);
        expect(rows).toHaveLength(2);
        expect(rows.map(row => row.cells)).toEqual([{ arabic: 'أ' }, { coptic: 'A' }]);
    });
});
