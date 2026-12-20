import { useCallback, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { pageTracks, scripts as allScripts, type Script, type StageSize, type VisiblePage } from '@/core/presentation/presentationPages';

export type SpeakerRole = 'priest' | 'deacon' | 'congregation';

interface Cell {
    tag: 'p' | 'div';
    kind: 'text' | 'space' | 'speaker' | 'cue' | 'rule';
    row: number | string;
    column: number | string;
    key: string;
    text?: string;
    script?: Script;
    role?: SpeakerRole;
}

/** Roles the shipped content actually uses; anything else keeps the plain label. */
export function speakerRole(speaker?: string): SpeakerRole | undefined {
    const name = speaker?.trim();
    if (!name) return undefined;
    if (name.includes('الكاهن')) return 'priest';
    if (name.includes('الشماس')) return 'deacon';
    if (name.includes('الشعب')) return 'congregation';
    return undefined;
}

function describeGrid(page: VisiblePage, forcedTracks?: Script[], allowed: readonly Script[] = allScripts, stack?: readonly Script[]) {
    if (stack && stack.length > 0) return describeStackedGrid(page, stack);
    const tracks = forcedTracks ?? pageTracks(page, allowed);
    const cells: Cell[] = [];
    let row = 0;
    const runs: Array<{ first: number; last: number }> = [];
    let speaker: string | undefined;
    for (const item of page) {
        const key = `${item.id}@${item.offset}`;
        if (item.cue) {
            cells.push({ tag: 'p', kind: 'cue', row: ++row, column: '1 / -1', key, text: item.cells.arabic, script: 'arabic' });
            continue;
        }
        if (item.speaker && item.speaker !== speaker) {
            cells.push({ tag: 'div', kind: 'speaker', row: ++row, column: '1 / -1', key: `${key}-speaker`, text: item.speaker, role: speakerRole(item.speaker) });
        }
        speaker = item.speaker;
        row++;
        const run = runs.at(-1);
        if (run?.last === row - 1) run.last = row;
        else runs.push({ first: row, last: row });
        tracks.forEach((script, i) => {
            const text = item.cells[script];
            const hasText = !!text?.trim();
            cells.push({ tag: hasText ? 'p' : 'div', kind: hasText ? 'text' : 'space', row, column: i * 2 + 1, key: `${key}-${script}`, text, script });
        });
    }
    for (const run of runs) {
        for (let i = 1; i < tracks.length; i++) {
            cells.push({ tag: 'div', kind: 'rule', row: `${run.first} / ${run.last + 1}`, column: i * 2, key: `rule-${i}-${run.first}` });
        }
    }
    return {
        cells,
        tracks,
        style: {
            gridTemplateColumns: tracks.map(() => 'minmax(0, 1fr)').join(' 1px ') || 'minmax(0, 1fr)',
            gridTemplateRows: row > 0 ? `repeat(${row}, auto)` : undefined,
        },
    };
}

/**
 * One column, the scripts of each reading stacked in the given order. Every
 * script keeps its own line, so Coptic stays left-to-right and Arabic stays
 * right-to-left, and the fit probe measures the real stacked height.
 */
function describeStackedGrid(page: VisiblePage, stack: readonly Script[]) {
    const cells: Cell[] = [];
    let row = 0;
    let speaker: string | undefined;
    for (const item of page) {
        const key = `${item.id}@${item.offset}`;
        if (item.cue) {
            cells.push({ tag: 'p', kind: 'cue', row: ++row, column: 1, key, text: item.cells.arabic, script: 'arabic' });
            continue;
        }
        if (item.speaker && item.speaker !== speaker) {
            cells.push({ tag: 'div', kind: 'speaker', row: ++row, column: 1, key: `${key}-speaker`, text: item.speaker, role: speakerRole(item.speaker) });
        }
        speaker = item.speaker;
        let wrote = false;
        for (const script of stack) {
            const text = item.cells[script];
            if (!text?.trim()) continue;
            cells.push({ tag: 'p', kind: 'text', row: ++row, column: 1, key: `${key}-${script}`, text, script });
            wrote = true;
        }
        // A row with nothing to show still holds its place, so a page never collapses.
        if (!wrote) cells.push({ tag: 'div', kind: 'space', row: ++row, column: 1, key: `${key}-space` });
    }
    return {
        cells,
        tracks: [...stack],
        style: {
            gridTemplateColumns: 'minmax(0, 1fr)',
            gridTemplateRows: row > 0 ? `repeat(${row}, auto)` : undefined,
        },
    };
}

const cellClass = (cell: Cell) => `hos-stage-${cell.kind}${cell.kind === 'text' || cell.kind === 'cue' ? (cell.script === 'coptic' ? ' pres-coptic-text' : ' pres-arabic-text') : ''}`;
const isBadge = (cell: Pick<Cell, 'kind' | 'role'>, badges: boolean) => badges && cell.kind === 'speaker' && !!cell.role;
const direction = (cell: Pick<Cell, 'script'>) => cell.script === 'coptic' ? 'ltr' : 'rtl';

/** Reuse the live cell descriptors and CSS in the controller's invisible measurement grid. */
export function createStageMeasure(fontSize: number, targets: readonly StageSize[], badges = false, allowed: readonly Script[] = allScripts, stack?: readonly Script[]) {
    const grid = document.createElement('div');
    grid.className = 'hos-stage-grid hos-stage-probe';
    grid.setAttribute('aria-hidden', 'true');
    grid.style.fontSize = `${fontSize}px`;
    document.body.append(grid);
    const sizes = new Map<number, number>();
    for (const size of targets) {
        if (size.width <= 0 || size.height <= 0) continue;
        const width = Math.max(1, Math.floor(size.width * 0.89));
        sizes.set(width, Math.min(sizes.get(width) ?? Infinity, size.height));
    }
    return {
        fits(page: VisiblePage, forcedTracks?: Script[]) {
            const model = describeGrid(page, forcedTracks, allowed, stack);
            Object.assign(grid.style, model.style);
            if (!model.style.gridTemplateRows) grid.style.gridTemplateRows = '';
            grid.replaceChildren(...model.cells.map(cell => {
                const node = document.createElement(cell.tag);
                node.className = cellClass(cell);
                node.dir = direction(cell);
                node.style.gridRow = String(cell.row);
                node.style.gridColumn = String(cell.column);
                if (isBadge(cell, badges)) {
                    const badge = document.createElement('span');
                    badge.className = 'hos-stage-role';
                    badge.dataset.role = cell.role;
                    badge.textContent = cell.text ?? '';
                    node.append(badge);
                } else if (cell.kind !== 'space') node.textContent = cell.text ?? '';
                return node;
            }));
            for (const [width, height] of sizes) {
                grid.style.width = `${width}px`;
                // Keep a small inset for native glyphs and Chroma outline, not just CSS line boxes.
                if (grid.getBoundingClientRect().height > height - 12) return false;
            }
            return true;
        },
        dispose: () => grid.remove(),
    };
}

function highlighted(text: string, query?: string) {
    const needle = query?.trim();
    if (!needle) return text;
    const pattern = new RegExp(`(${needle.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')})`, 'giu');
    return text.split(pattern).map((piece, i) => i % 2 ? <mark key={i}>{piece}</mark> : piece);
}

interface PresentationStageProps {
    page?: VisiblePage;
    fontSize: number;
    highlightQuery?: string;
    onSize?: (size: StageSize) => void;
    alignBottom?: boolean;
    /** Filled rectangular role badge on the speaker label. Controller and Chroma only; Mirror keeps the plain label. */
    roleBadges?: boolean;
    /** Language columns the reader may show; native Coptic can be turned off in Settings. */
    allowedScripts?: readonly Script[];
    /** Phone layout: render the page at natural height and scroll it instead of scaling to the slot. */
    scroll?: boolean;
    /** Stack these scripts one under the other in a single column instead of side by side. */
    stack?: readonly Script[];
}

export function PresentationStage({ page, fontSize, highlightQuery, onSize, alignBottom, roleBadges, allowedScripts, scroll, stack }: PresentationStageProps) {
    const slotRef = useRef<HTMLDivElement>(null);
    const gridRef = useRef<HTMLDivElement>(null);
    const [scale, setScale] = useState(1);
    const reportSize = useRef(onSize);
    useLayoutEffect(() => { reportSize.current = onSize; }, [onSize]);
    const measure = useCallback(() => {
        const slot = slotRef.current;
        if (!slot) return;
        if (scroll) {
            // A scrolling page has no fixed slot to fit, and reporting its height would feed
            // the growing content back into the layout.
            setScale(1);
            return;
        }
        reportSize.current?.({ width: slot.clientWidth, height: slot.clientHeight });
        const fullHeight = gridRef.current?.offsetHeight ?? 0;
        // During resize/font changes, fit the exact received page without clipping or locally choosing other text.
        setScale(fullHeight ? Math.min(1, Math.max(0, (slot.clientHeight - 8) / fullHeight)) : 1);
    }, [scroll]);
    useLayoutEffect(measure, [page, fontSize, allowedScripts, stack, measure]);
    useLayoutEffect(() => {
        const observer = new ResizeObserver(measure);
        if (slotRef.current) observer.observe(slotRef.current);
        if (gridRef.current) observer.observe(gridRef.current);
        return () => observer.disconnect();
    }, [measure]);
    const model = describeGrid(page ?? [], undefined, allowedScripts, stack);
    return (
        <div className={`hos-stage-slot${alignBottom ? ' hos-stage-slot-bottom' : ''}${scroll ? ' hos-stage-slot-scroll' : ''}`} ref={slotRef}>
            <div className="hos-stage-grid" ref={gridRef} data-tracks={model.tracks.join(',')} data-stack={stack?.join(',')}
                style={{ ...model.style, fontSize, transform: scale < 1 ? `scale(${scale})` : undefined }}>
                {model.cells.map(({ tag: Tag, ...cell }) => (
                    <Tag key={cell.key} dir={direction(cell)} className={cellClass({ tag: Tag, ...cell })}
                        data-script={cell.script} data-row-id={cell.key.replace(/-(arabic|coptic_arabized|coptic)$/, '')}
                        aria-hidden={cell.kind === 'space' || cell.kind === 'rule' ? true : undefined}
                        style={{ gridRow: cell.row, gridColumn: cell.column } as CSSProperties}>
                        {isBadge(cell, !!roleBadges)
                            ? <span className="hos-stage-role" data-role={cell.role}>{cell.text}</span>
                            : cell.kind === 'text' ? highlighted(cell.text ?? '', highlightQuery) : cell.kind !== 'space' ? cell.text : undefined}
                    </Tag>
                ))}
            </div>
        </div>
    );
}
