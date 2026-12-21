import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { ReadingLineAssembler, type ReadingLine } from '../core/presentation/ReadingLineAssembler';
import { pieceFile } from './helpers/units';
import {
    AGPEYA_STACK,
    allowedScripts,
    pageTracks,
    paginatePresentation,
    sourceRows,
} from '../core/presentation/presentationPages';

/**
 * The Agpeya is printed as one column, never as columns: each reading stacks its
 * Coptic line, then its Arabic line, then its Arabic-letters line. This file is
 * the guard for that layout and for the content behind it — nothing is deleted,
 * and every Coptic line keeps its Arabic-letters line.
 */

const contentDir = path.join(process.cwd(), 'resources', 'content');
const agpeyaIndex = JSON.parse(fs.readFileSync(path.join(contentDir, 'agpeya', 'index.json'), 'utf-8'));
const COPTIC = /[\u2c80-\u2cff\u03e2-\u03ef]/;

interface Unit {
    content?: { speaker?: string | null; text_ar?: unknown[]; text_co?: unknown[]; text_ar_co?: unknown[] }[];
}

/** Every piece the Agpeya points at, by code: the hours are the only index of the Agpeya. */
function unitFiles(): string[] {
    const codes = new Set<string>();
    for (const hour of agpeyaIndex.hours as Array<{ files: string[] }>) {
        for (const code of hour.files) codes.add(code);
    }
    return [...codes].sort();
}

function linesOf(data: Unit): ReadingLine[] {
    const lines: ReadingLine[] = [];
    (data.content ?? []).forEach((block, index) => lines.push(...ReadingLineAssembler.buildLines(block, String(index))));
    return lines;
}

const files = unitFiles();
const units = files.map(rel => ({ rel, data: JSON.parse(fs.readFileSync(pieceFile(rel), 'utf-8')) as Unit }));

describe('Agpeya single column', () => {
    it('finds the agpeya content', () => {
        expect(files.length).toBeGreaterThan(200);
    });

    it('stacks the Coptic line first, then the Arabic, then the Arabic letters', () => {
        expect([...AGPEYA_STACK]).toEqual(['coptic', 'arabic', 'coptic_arabized']);
    });

    it('keeps every script of a reading on its page', () => {
        for (const { rel, data } of units) {
            const rows = sourceRows(linesOf(data));
            if (rows.length === 0) continue;
            const oneRowAtATime = (page: readonly { id: string }[]) => page.length <= 1;
            const pages = paginatePresentation(rows, oneRowAtATime, false, AGPEYA_STACK);
            const shown = pages.flat().map(row => row.cells);
            expect({ rel, rows: shown.length }).toEqual({ rel, rows: rows.length });
            expect({ rel, cells: shown }).toEqual({ rel, cells: rows.map(row => row.cells) });
        }
    });

    it('gives every Coptic-script line its Arabic-letters line in the same entry', () => {
        const missing: string[] = [];
        let copticStrings = 0;
        for (const { rel, data } of units) {
            for (const block of data.content ?? []) {
                const co = (block.text_co ?? []).map(String).filter(text => COPTIC.test(text));
                if (co.length === 0) continue;
                copticStrings += co.length;
                const arCo = (block.text_ar_co ?? []).map(String).filter(text => text.trim());
                if (arCo.length === 0) missing.push(`${rel}: ${co[0].slice(0, 40)}`);
            }
        }
        // Nothing was deleted: the ten مقدمة الصلاة entries still carry their Coptic line.
        expect(copticStrings).toBe(10);
        expect(missing).toEqual([]);
    });
});

describe('Other services keep their columns', () => {
    it('still draws the Coptic script column in the psalmody when Settings asks for it', () => {
        const index = JSON.parse(fs.readFileSync(path.join(contentDir, 'psalmody', 'index.json'), 'utf-8'));
        const codes = new Set<string>();
        const walk = (node: unknown): void => {
            if (Array.isArray(node)) { node.forEach(walk); return; }
            if (node && typeof node === 'object') {
                const record = node as Record<string, unknown>;
                if (typeof record.path === 'string') codes.add(record.path);
                Object.values(record).forEach(walk);
            }
        };
        walk(index.rites);
        const all = allowedScripts(['ar', 'ar_co', 'co']);
        const withCoptic = [...codes].filter(code => {
            const data = JSON.parse(fs.readFileSync(pieceFile(code), 'utf-8')) as Unit;
            return pageTracks(sourceRows(linesOf(data)), all).includes('coptic');
        });
        expect(withCoptic.length).toBeGreaterThan(50);
    });
});
