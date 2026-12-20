import type { ReadingLine } from './ReadingLineAssembler';
import { LANGUAGE_COLUMNS, type LanguageColumn } from '../settings/settingsManager';

export const scripts = ['arabic', 'coptic_arabized', 'coptic'] as const;
export type Script = typeof scripts[number];
export type DisplayKind = 'mirror' | 'chroma';
export interface StageSize { width: number; height: number }
export interface DisplayStage extends StageSize { kind: DisplayKind }

export interface SourceRow {
    id: string;
    cells: Partial<Record<Script, string>>;
    speaker?: string;
    cue?: true;
}

export interface PageRow extends SourceRow {
    /** The original row's ordinal and consumed UTF-16 offsets, unchanged by reflow. */
    ordinal: number;
    offset: number;
}

export type VisiblePage = PageRow[];
export type FitPage = (page: VisiblePage, forcedTracks?: Script[]) => boolean;

export function sourceRows(lines: readonly ReadingLine[], intonation?: string | null, conclusion?: string | null): SourceRow[] {
    const rows = new Map<string, SourceRow>();
    for (const [i, line] of lines.entries()) {
        if (typeof line.text !== 'string' || !line.text.trim() || !scripts.includes(line.lang_type)) continue;
        // Old/imported records without row provenance are shown independently. Never infer a liturgical pairing by compacted indexes.
        const id = line.rowId != null ? `row:${line.rowId}` : `line:${i}`;
        let row = rows.get(id);
        if (!row) {
            row = { id, cells: {}, speaker: line.speaker?.trim() || undefined };
            rows.set(id, row);
        }
        const existing = row.cells[line.lang_type];
        row.cells[line.lang_type] = existing == null ? line.text : `${existing}\n${line.text}`;
        row.speaker ||= line.speaker?.trim() || undefined;
    }
    const result = [...rows.values()];
    if (intonation?.trim()) result.unshift({ id: 'intro', cue: true, cells: { arabic: intonation } });
    if (conclusion?.trim()) result.push({ id: 'outro', cue: true, cells: { arabic: conclusion } });
    return result;
}

/** The script behind each language column. */
export const SCRIPT_OF_LANGUAGE: Record<LanguageColumn, Script> = {
    ar: 'arabic',
    ar_co: 'coptic_arabized',
    co: 'coptic',
};

/**
 * Columns the reader is allowed to show, from the languages ticked in Settings.
 * No tick means nothing is hidden — a slide never disappears because a setting
 * was saved empty.
 */
export function allowedScripts(languages: readonly LanguageColumn[] | undefined): Script[] {
    if (!languages || languages.length === 0) return [...scripts];
    const picked = new Set(languages.map((language) => SCRIPT_OF_LANGUAGE[language]));
    return scripts.filter((script) => picked.has(script));
}

/**
 * The Agpeya is printed as one column, never as columns: each reading stacks its
 * Coptic line, then its Arabic line, then its Arabic-letters line.
 */
export const AGPEYA_STACK: readonly Script[] = ['coptic', 'arabic', 'coptic_arabized'];

export function pageTracks(page: readonly SourceRow[], allowed: readonly Script[] = scripts): Script[] {
    return scripts.filter(script => allowed.includes(script) && page.some(row => !row.cue && row.cells[script]?.trim()));
}

export function stageFont(base: number, rows: readonly SourceRow[]): number {
    const short = rows.length <= 3 && rows.every(row => scripts.every(script => (row.cells[script]?.trim().length ?? 0) <= 78));
    return Math.max(12, Math.round(base * (short ? 1.24 : 1.12)));
}

function lastFit(n: number, fits: (n: number) => boolean): number {
    let yes = 0;
    let no = n + 1;
    let candidate = 1;
    while (candidate <= n) {
        if (!fits(candidate)) { no = candidate; break; }
        yes = candidate;
        if (candidate === n) return n;
        candidate = Math.min(candidate * 2, n);
    }
    while (no - yes > 1) {
        const middle = yes + Math.floor((no - yes) / 2);
        if (fits(middle)) yes = middle;
        else no = middle;
    }
    return yes;
}

const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' });

function fittingPrefix(text: string, fits: (part: string) => boolean): string {
    if (fits(text)) return text;
    // Prefer gaps between words, retain every original character including whitespace and newlines.
    const wordEnds = [...text.matchAll(/\S+\s*/gu)].map(match => match.index + match[0].length);
    const word = lastFit(wordEnds.length, n => fits(text.slice(0, wordEnds[n - 1])));
    if (word > 0) return text.slice(0, wordEnds[word - 1]);
    const firstWord = text.slice(0, wordEnds[0] ?? text.length);
    const ends = [...graphemes.segment(firstWord)].map(part => part.index + part.segment.length);
    const count = lastFit(ends.length, n => fits(text.slice(0, ends[n - 1])));
    // Guarantee progress even when a window is so small that a glyph needs the view's fit-to-slot fallback.
    return text.slice(0, ends[Math.max(0, count - 1)] ?? text.length);
}

/** One controller-owned logical sequence; receivers never recompute or select a local page. */
export function paginatePresentation(rows: readonly SourceRow[], fits: FitPage, oneSpeakerPerPage: boolean, allowed: readonly Script[] = scripts): VisiblePage[] {
    const pages: VisiblePage[] = [];
    const candidates: PageRow[] = rows.map((row, ordinal) => ({ ...row, ordinal, offset: 0 }));
    let index = 0;
    while (index < candidates.length) {
        const first = candidates[index];
        const count = lastFit(candidates.length - index, n => {
            const page = candidates.slice(index, index + n);
            if (oneSpeakerPerPage && page.some(row => row.speaker !== first.speaker)) return false;
            return fits(page);
        });
        if (count > 0) {
            pages.push(candidates.slice(index, index + count));
            index += count;
            continue;
        }
        // Each script consumes its own prefix, but all prefixes and their continuations keep the same source row ID.
        // Measure with all remaining tracks present; the final page may give a remaining script more room, never less.
        const remaining = { ...first.cells };
        const consumed: Partial<Record<Script, number>> = {};
        while (scripts.some(script => !!remaining[script])) {
            const tracks = pageTracks([{ ...first, cells: remaining }], allowed);
            const cells: SourceRow['cells'] = {};
            const offset = Math.max(0, ...Object.values(consumed));
            for (const script of scripts) {
                const text = remaining[script];
                if (!text) continue;
                const part = fittingPrefix(text, t => fits([{ ...first, cells: { [script]: t }, offset }], tracks));
                cells[script] = part;
                remaining[script] = text.slice(part.length);
                consumed[script] = (consumed[script] ?? 0) + part.length;
            }
            pages.push([{ ...first, cells, offset }]);
        }
        index++;
    }
    return pages.length ? pages : [[]];
}

export function pageForAnchor(pages: readonly VisiblePage[], anchor?: Pick<PageRow, 'ordinal' | 'offset'>): number {
    if (!anchor) return 0;
    for (let i = pages.length - 1; i >= 0; i--) {
        const first = pages[i][0];
        if (first && (first.ordinal < anchor.ordinal || (first.ordinal === anchor.ordinal && first.offset <= anchor.offset))) return i;
    }
    return 0;
}
