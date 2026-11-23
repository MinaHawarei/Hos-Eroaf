import React, { useState, useEffect, useCallback } from 'react';
import { useParams } from 'react-router-dom';
import { Head, useForm, router } from '@/lib/router';
import {
    FileJson, ChevronRight, Save, Undo2, Plus, Trash2, Code,
    LayoutList, FileText, Music, ChevronDown, Search, X,
    FilePlus, AlertTriangle, LayoutDashboard, RotateCcw,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

// ─── Types ────────────────────────────────────────────────────────────────────

/**
 * State representing a file currently being edited.
 */
interface EditingState {
    /** Category slug (e.g., 'liturgy', 'readings') */
    category: string;
    /** The filename including the .json extension */
    filename: string;
    /** The parsed JSON content of the file */
    content: any;
}

export interface FileEntry {
    name: string;
    userModified?: boolean;
}

/**
 * Props for the ContentManager component.
 */
interface ManagerProps {
    /** Map of categories to their respective lists of filenames or file objects */
    files: Record<string, Array<string | FileEntry>>;
    /** Optional state if a file is already selected for editing */
    editing?: EditingState;
}

type Category = 'liturgy' | 'readings' | 'lectionary' | 'lyrics' | 'hymns';

const CATEGORY_TEMPLATES: Record<Category, any> = {
    liturgy: { code: '', title: '', style: 1, content: [] },
    readings: {
        Day: '', style: 1,
        vespers_psalm: [], vespers_gospel: [],
        matins_psalm: [], matins_gospel: [],
        pauline: [], catholic: [], praxis: [],
        synaxarium: [], liturgy_psalm: [], liturgy_gospel: [],
    },
    lectionary: {
        Day: '', style: 1,
        vespers_psalm: [], vespers_gospel: [],
        matins_psalm: [], matins_gospel: [],
        pauline: [], catholic: [], praxis: [],
        synaxarium: [], liturgy_psalm: [], liturgy_gospel: [],
    },
    lyrics: { title: '', lyrics: [] },
    hymns: { title: '', lyrics: [] },
};

const READINGS_TABS = [
    { id: 'vespers_psalm',  label: 'مزمور عشية' }, // Vespers Psalm
    { id: 'vespers_gospel', label: 'إنجيل عشية' }, // Vespers Gospel
    { id: 'matins_psalm',   label: 'مزمور باكر' }, // Matins Psalm
    { id: 'matins_gospel',  label: 'إنجيل باكر' }, // Matins Gospel
    { id: 'pauline',        label: 'البولس' }, // Paulin Epistle
    { id: 'catholic',       label: 'الكاثوليكون' }, // Catholic Epistle
    { id: 'praxis',         label: 'الابركسيس' }, // Praxis (Acts)
    { id: 'synaxarium',     label: 'السنكسار' }, // Synaxarium
    { id: 'liturgy_psalm',  label: 'مزمور القداس' }, // Liturgy Psalm
    { id: 'liturgy_gospel', label: 'إنجيل القداس' }, // Liturgy Gospel
];

// ─── Helper ───────────────────────────────────────────────────────────────────

/**
 * Converts an array of strings to a newline-separated string for textarea editing.
 */
function arrToText(arr: string[] | undefined): string {
    return Array.isArray(arr) ? arr.join('\n') : '';
}

/**
 * Converts a newline-separated string back into an array of strings.
 */
function textToArr(text: string): string[] {
    return text.split('\n');
}

// ─── Sub-forms ────────────────────────────────────────────────────────────────

/**
 * Specialized form for editing 'liturgy' category files.
 * Manages top-level metadata and a dynamic list of content blocks.
 */
function LiturgyForm({ content, onChange }: { content: any; onChange: (c: any) => void }) {
    if (!content) return null;
    const blocks: any[] = Array.isArray(content.content) ? content.content : [];

    /** Updates a top-level property of the liturgy JSON */
    const setTop = (key: string, val: any) => onChange({ ...content, [key]: val });

    /** Updates a specific property within a content block */
    const setBlock = (idx: number, key: string, val: any) => {
        const next = [...blocks];
        next[idx] = { ...next[idx], [key]: val };
        onChange({ ...content, content: next });
    };

    const setRow = (blockIndex: number, rowIndex: number, key: 'ar' | 'arCo' | 'co', value: string) => {
        const next = [...blocks];
        const rows = [...(next[blockIndex].rows || [])];
        rows[rowIndex] = { ...rows[rowIndex], [key]: value };
        next[blockIndex] = { ...next[blockIndex], rows };
        onChange({ ...content, content: next });
    };

    const addRow = (blockIndex: number) => {
        const next = [...blocks];
        const rows = [...(next[blockIndex].rows || [])];
        rows.push({ id: `${content.id || 'unit'}-block${blockIndex + 1}-row${rows.length + 1}`, ar: '', arCo: '', co: '' });
        next[blockIndex] = { ...next[blockIndex], rows };
        onChange({ ...content, content: next });
    };

    /** Adds a new empty قطعة/block to the content list */
    const addBlock = () => {
        const block = content.schemaVersion === '2.0.0'
            ? { speaker: '', rows: [] }
            : { speaker: '', text_ar: [], text_ar_co: [], text_co: [] };
        onChange({ ...content, content: [...blocks, block] });
    };

    /** Removes a content block by index */
    const removeBlock = (idx: number) => {
        const next = [...blocks];
        next.splice(idx, 1);
        onChange({ ...content, content: next });
    };

    return (
        <div className="space-y-6">
            {/* Top-level metadata fields (Title, Internal Code, Visual Style) */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 p-5 bg-muted/30 rounded-2xl border border-border/10">
                <div>
                    <label className="label-xs">Tit+le (Arabic)</label>
                    <input className="field-input !bg-white text-black" dir="rtl" value={content.title || ''} onChange={e => setTop('title', e.target.value)} />
                </div>
                <div>
                    <label className="label-xs">Internal Code</label>
                    <input className="field-input !bg-white text-black" value={content.code || ''} onChange={e => setTop('code', e.target.value)} />
                </div>
                <div>
                    <label className="label-xs">Visual Style (Int)</label>
                    <input className="field-input !bg-white text-black" type="number" value={content.style ?? 1} onChange={e => setTop('style', Number(e.target.value))} />
                </div>
            </div>

            {/* List of editable content blocks */}
            <div className="space-y-4">
                {blocks.map((block: any, idx: number) => (
                    <div key={idx} className="relative p-5 bg-muted/20 rounded-2xl border border-border/10 group">
                        <button
                            type="button"
                            onClick={() => removeBlock(idx)}
                            className="absolute -top-2.5  h-6 w-6 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-md z-10"
                        >
                            <X className="h-3 w-3" />
                        </button>

                        <div className="flex items-center gap-2 mb-4">
                            <span className="text-[10px] font-bold uppercase tracking-widest text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                                قطعة #{idx + 1}
                            </span>
                            <select
                                className="field-input !bg-white text-black flex-1"
                                dir="rtl"
                                value={block.speaker || ''}
                                onChange={e => setBlock(idx, 'speaker', e.target.value)}
                            >
                                <option value="">— اختيار المتكلم —</option>
                                <option value="الشعب">الشعب</option>
                                <option value="الكاهن">الكاهن</option>
                                <option value="الشماس">الشماس</option>
                            </select>
                        </div>

                        {Array.isArray(block.rows) ? <div className="space-y-3" dir="rtl">
                            {block.rows.map((row: any, rowIndex: number) => <div key={row.id} className="grid grid-cols-1 md:grid-cols-3 gap-3 rounded-xl border border-border/30 p-3">
                                <textarea aria-label={`عربي، سطر ${rowIndex + 1}`} className="field-textarea min-h-16 !bg-white text-black" dir="rtl" value={row.ar || ''} onChange={e => setRow(idx, rowIndex, 'ar', e.target.value)} placeholder="عربي" />
                                <textarea aria-label={`قبطي معرب، سطر ${rowIndex + 1}`} className="field-textarea min-h-16 !bg-white text-black" dir="rtl" value={row.arCo || ''} onChange={e => setRow(idx, rowIndex, 'arCo', e.target.value)} placeholder="قبطي معرب" />
                                <textarea aria-label={`قبطي، سطر ${rowIndex + 1}`} className="field-textarea min-h-16 !bg-white text-black" value={row.co || ''} onChange={e => setRow(idx, rowIndex, 'co', e.target.value)} placeholder="قبطي" />
                                {row.flags?.length > 0 && <p className="md:col-span-3 text-xs text-amber-700">مراجعة مطلوبة: {row.flags.join('، ')}</p>}
                            </div>)}
                            <button type="button" onClick={() => addRow(idx)} className="rounded-lg border px-3 py-2 text-sm">إضافة سطر مرتبط باللغات</button>
                        </div> : <div className="grid grid-cols-1 md:grid-cols-3 gap-4" dir="rtl">
                            <div>
                                <label className="label-xs">النص عربي</label>
                                <textarea
                                    className="field-textarea h-36 !bg-white text-black"
                                    dir="rtl"
                                    value={arrToText(block.text_ar)}
                                    onChange={e => setBlock(idx, 'text_ar', textToArr(e.target.value))}
                                    placeholder="One line per قطعة..."
                                />
                            </div>
                            <div>
                                <label className="label-xs">قبطي معرب</label>
                                <textarea
                                    className="field-textarea h-36 !bg-white text-black"
                                    dir="rtl"
                                    value={arrToText(block.text_ar_co)}
                                    onChange={e => setBlock(idx, 'text_ar_co', textToArr(e.target.value))}
                                    placeholder="One line per قطعة..."
                                />
                            </div>
                            <div>
                                <label className="label-xs">قبطي</label>
                                <textarea
                                    className="field-textarea h-36 !bg-white text-black"
                                    value={arrToText(block.text_co)}
                                    onChange={e => setBlock(idx, 'text_co', textToArr(e.target.value))}
                                    placeholder="Native Coptic characters..."
                                />
                            </div>
                        </div>}
                    </div>
                ))}
            </div>

            <button
                type="button"
                onClick={addBlock}
                className="w-full py-5 border-2 border-dashed border-border/30 rounded-2xl text-sm text-muted-foreground hover:border-primary/40 hover:text-primary hover:bg-primary/5 transition-all flex items-center justify-center gap-2"
            >
                <Plus className="h-4 w-4" />
                اضافة قطعة جديدة
            </button>
        </div>
    );
}

/**
 * Specialized form for editing 'readings' and 'lectionary' category files.
 * Features a tabbed interface for different liturgical readings (Vespers, Matins, Liturgy, etc.).
 */
function ReadingsForm({ content, onChange }: { content: any; onChange: (c: any) => void }) {
    const [activeTab, setActiveTab] = useState(READINGS_TABS[0].id);
    if (!content) return null;

    /** Updates a top-level property (e.g., 'Day') */
    const setTop = (key: string, val: any) => onChange({ ...content, [key]: val });

    const readings: any[] = Array.isArray(content[activeTab]) ? content[activeTab] : [];

    /** Updates a specific reading block within the active tab */
    const setReading = (rIdx: number, key: string, val: any) => {
        const next = [...readings];
        next[rIdx] = { ...next[rIdx], [key]: val };
        onChange({ ...content, [activeTab]: next });
    };

    /** Adds a new empty reading block to the active tab */
    const addReading = () => {
        const next = [...readings, { title_ar: '', intonation: '', conclusion: '', text_ar: [], text_ar_co: [] }];
        onChange({ ...content, [activeTab]: next });
    };

    /** Removes a reading block by index */
    const removeReading = (rIdx: number) => {
        const next = [...readings];
        next.splice(rIdx, 1);
        onChange({ ...content, [activeTab]: next });
    };

    return (
        <div className="space-y-5">
            {/* Top-level metadata (Day Name, Design Style) */}
            <div className="grid grid-cols-2 gap-4 p-4 bg-muted/30 rounded-2xl border border-border/10">
                <div>
                    <label className="label-xs">Liturgy Day</label>
                    <input className="field-input !bg-white text-black" dir="rtl" value={content.Day || ''} onChange={e => setTop('Day', e.target.value)} placeholder="e.g.: 2 Tute" />
                </div>
                <div>
                    <label className="label-xs">Visual Style (Int)</label>
                    <input className="field-input !bg-white text-black" type="number" value={content.style ?? 1} onChange={e => setTop('style', Number(e.target.value))} />
                </div>
            </div>

            <div className="flex flex-col md:flex-row gap-5">
                {/* Vertical Tab Navigation for Reading Sections */}
                <div className="md:w-52 flex-shrink-0 space-y-1">
                    {READINGS_TABS.map(tab => {
                        const count = Array.isArray(content[tab.id]) ? content[tab.id].length : 0;
                        return (
                            <button
                                key={tab.id}
                                type="button"
                                onClick={() => setActiveTab(tab.id)}
                                className={cn(
                                    'w-full text-right px-4 py-2 rounded-xl text-sm transition-all flex items-center justify-between gap-2',
                                    activeTab === tab.id
                                        ? 'bg-primary text-primary-foreground font-bold shadow-sm'
                                        : 'hover:bg-muted text-muted-foreground'
                                )}
                                dir="rtl"
                            >
                                <span>{tab.label}</span>
                                {count > 0 && (
                                    <span className={cn('text-[10px] px-1.5 py-0.5 rounded-full font-mono',
                                        activeTab === tab.id ? 'bg-primary-foreground/20 text-primary-foreground' : 'bg-muted text-muted-foreground'
                                    )}>{count}</span>
                                )}
                            </button>
                        );
                    })}
                </div>

                {/* Content Area for the selected reading tab */}
                <div className="flex-1 space-y-4">
                    {readings.length === 0 && (
                        <div className="text-center py-12 border-2 border-dashed border-border/20 rounded-2xl text-muted-foreground text-sm">
                            No readings defined for this section.
                        </div>
                    )}
                    {readings.map((r: any, rIdx: number) => (
                        <div key={rIdx} className="relative p-5 bg-muted/20 rounded-2xl border border-border/10 group space-y-4">
                            <button
                                type="button"
                                onClick={() => removeReading(rIdx)}
                                className="absolute -top-2.5 -left-2.5 h-6 w-6 rounded-full bg-destructive text-destructive-foreground flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shadow-md"
                            >
                                <X className="h-3 w-3" />
                            </button>

                            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                                <div className="md:col-span-3">
                                    <label className="label-xs">Title/Header</label>
                                    <input className="field-input !bg-white text-black" dir="rtl" value={r.title_ar || ''} onChange={e => setReading(rIdx, 'title_ar', e.target.value)} />
                                </div>
                                <div>
                                    <label className="label-xs">Intonation (Intro)</label>
                                    <input className="field-input !bg-white text-black" dir="rtl" value={r.intonation || ''} onChange={e => setReading(rIdx, 'intonation', e.target.value)} />
                                </div>
                                <div className="md:col-span-2">
                                    <label className="label-xs">Conclusion/Ending</label>
                                    <input className="field-input !bg-white text-black" dir="rtl" value={r.conclusion || ''} onChange={e => setReading(rIdx, 'conclusion', e.target.value)} />
                                </div>
                            </div>

                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                <div>
                                    <label className="label-xs">Arabic Text Content</label>
                                    <textarea
                                        className="field-textarea h-40"
                                        dir="rtl"
                                        value={arrToText(r.text_ar)}
                                        onChange={e => setReading(rIdx, 'text_ar', textToArr(e.target.value))}
                                        placeholder="One line per sentence..."
                                    />
                                </div>
                                <div>
                                    <label className="label-xs">Coptic (Arabized)</label>
                                    <textarea
                                        className="field-textarea h-40"
                                        dir="rtl"
                                        value={arrToText(r.text_ar_co)}
                                        onChange={e => setReading(rIdx, 'text_ar_co', textToArr(e.target.value))}
                                        placeholder="One line per sentence..."
                                    />
                                </div>
                            </div>
                        </div>
                    ))}

                    <button
                        type="button"
                        onClick={addReading}
                        className="w-full py-4 border-2 border-dashed border-border/30 rounded-2xl text-sm text-muted-foreground hover:border-primary/40 hover:text-primary hover:bg-primary/5 transition-all flex items-center justify-center gap-2"
                    >
                        <Plus className="h-4 w-4" />
                        Add Reading Entry
                    </button>
                </div>
            </div>
        </div>
    );
}

/**
 * Specialized form for editing 'lyrics' or 'hymns' category files.
 * Provides a simple list of lines for song/hymn lyrics.
 */
function LyricsForm({ content, onChange }: { content: any; onChange: (c: any) => void }) {
    if (!content) return null;
    const lines: string[] = Array.isArray(content.lyrics) ? content.lyrics : [];

    /** Updates a specific line by index */
    const setLine = (idx: number, val: string) => {
        const next = [...lines];
        next[idx] = val;
        onChange({ ...content, lyrics: next });
    };

    /** Appends a new empty line to the lyrics list */
    const addLine = () => onChange({ ...content, lyrics: [...lines, ''] });

    /** Removes a lyric line by index */
    const removeLine = (idx: number) => {
        const next = [...lines];
        next.splice(idx, 1);
        onChange({ ...content, lyrics: next });
    };

    return (
        <div className="space-y-5">
            {/* Lyric/Hymn Title */}
            <div className="p-4 bg-muted/30 rounded-2xl border border-border/10">
                <label className="label-xs">Title</label>
                <input
                    className="field-input !bg-white text-black"
                    dir="rtl"
                    value={content.title || ''}
                    onChange={e => onChange({ ...content, title: e.target.value })}
                />
            </div>

            {/* Editable list of lyric lines */}
            <div className="p-5 bg-muted/20 rounded-2xl border border-border/10 space-y-2">
                <label className="label-xs mb-3 block">Lyric Content</label>
                {lines.map((line: string, idx: number) => (
                    <div key={idx} className="flex items-center gap-2 group">
                        <span className="text-[10px] text-muted-foreground w-5 text-right flex-shrink-0 font-mono">{idx + 1}</span>
                        <input
                            type="text"
                            className="field-input !bg-white text-black flex-1"
                            value={line}
                            dir="rtl"
                            onChange={e => setLine(idx, e.target.value)}
                            placeholder="Line text..."
                        />
                        <button
                            type="button"
                            onClick={() => removeLine(idx)}
                            className="text-muted-foreground/30 hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                ))}
                <button
                    type="button"
                    onClick={addLine}
                    className="mt-3 w-full py-3 border-2 border-dashed border-border/30 rounded-xl text-sm text-muted-foreground hover:border-primary/40 hover:text-primary hover:bg-primary/5 transition-all flex items-center justify-center gap-2"
                >
                    <Plus className="h-4 w-4" />
                    Add Line
                </button>
            </div>
        </div>
    );
}

// ─── New File Modal ───────────────────────────────────────────────────────────

/**
 * Modal dialog for creating a new JSON content file.
 * Requires selecting a category and providing a unique filename.
 */
function NewFileModal({ onClose }: { onClose: () => void }) {
    const [category, setCategory] = useState<Category>('liturgy');
    const [filename, setFilename] = useState('');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);

    /** Submits the creation request to the backend controller */
    const handleCreate = async () => {
        const trimmed = filename.trim();
        if (!trimmed) { setError('Filename is required'); return; }
        setError('');
        setLoading(true);

        const finalName = trimmed.endsWith('.json') ? trimmed : trimmed + '.json';

        try {
            if (typeof window !== 'undefined' && window.electronAPI?.content?.createFile) {
                await window.electronAPI.content.createFile(category, finalName, CATEGORY_TEMPLATES[category]);
                onClose();
                router.visit(route('content.show', { category, filename: finalName }));
            }
        } catch (err: any) {
            setError(err.message || 'An error occurred');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
            <div
                className="bg-background border border-border/20 rounded-3xl shadow-2xl w-full max-w-md p-8 space-y-6"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex items-center justify-between">
                    <h2 className="text-xl font-black">ملف جديد</h2>
                    <button type="button" onClick={onClose} className="text-muted-foreground hover:text-foreground">
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <div className="space-y-4">
                    <div>
                        <label className="label-xs">التصنيف</label>
                        <select
                            className="field-input !bg-white text-black"
                            value={category}
                            onChange={e => setCategory(e.target.value as Category)}
                        >
                            <option value="liturgy">liturgy — قداسات</option>
                            <option value="readings">readings — قراءات</option>
                            <option value="lectionary">lectionary — قطمارس</option>
                            <option value="lyrics">lyrics — كلمات</option>
                            <option value="hymns">hymns — تسابيح</option>
                        </select>
                    </div>
                    <div>
                        <label className="label-xs">اسم الملف</label>
                        <input
                            className={cn('field-input !bg-white text-black', error && 'border-destructive ring-1 ring-destructive')}
                            placeholder="اسم الملف (بدون .json)"
                            value={filename}
                            onChange={e => setFilename(e.target.value)}
                            onKeyDown={e => e.key === 'Enter' && handleCreate()}
                            autoFocus
                        />
                        {error && <p className="text-xs text-destructive mt-1">{error}</p>}
                    </div>
                </div>

                <div className="flex gap-3 pt-2">
                    <Button type="button" variant="ghost" onClick={onClose} className="flex-1">إلغاء</Button>
                    <Button type="button" onClick={handleCreate} disabled={loading} className="flex-1 rounded-full shadow-lg shadow-primary/20">
                        {loading ? 'جاري الإنشاء...' : (
                            <><FilePlus className="h-4 w-4 mr-2" />إنشاء</>
                        )}
                    </Button>
                </div>
            </div>
        </div>
    );
}

// ─── Delete Confirm Modal ─────────────────────────────────────────────────────

/**
 * Modal dialog for confirming file deletion.
 */
function DeleteModal({ category, filename, onClose }: { category: string; filename: string; onClose: () => void }) {
    const [loading, setLoading] = useState(false);

    /** Submits the deletion request to the backend */
    const handleDelete = async () => {
        setLoading(true);
        try {
            if (typeof window !== 'undefined' && window.electronAPI?.content?.deleteFile) {
                await window.electronAPI.content.deleteFile(category, filename);
            }
        } catch (err) {
            console.error('Delete error', err);
        } finally {
            setLoading(false);
            onClose();
            router.visit(route('content.index'));
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm" onClick={onClose}>
            <div
                className="bg-background border border-border/20 rounded-3xl shadow-2xl w-full max-w-sm p-8 space-y-5 text-center"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex flex-col items-center gap-3">
                    <div className="h-14 w-14 rounded-full bg-destructive/10 flex items-center justify-center">
                        <AlertTriangle className="h-7 w-7 text-destructive" />
                    </div>
                    <h2 className="text-xl font-black">Delete File?</h2>
                    <p className="text-sm text-muted-foreground">
                        <span className="font-bold text-foreground">{filename}</span> will be permanently deleted. This action cannot be undone.
                    </p>
                </div>
                <div className="flex gap-3">
                    <Button type="button" variant="ghost" onClick={onClose} className="flex-1">Cancel</Button>
                    <Button type="button" variant="destructive" onClick={handleDelete} disabled={loading} className="flex-1 rounded-full">
                        {loading ? 'Deleting...' : 'Delete'}
                    </Button>
                </div>
            </div>
        </div>
    );
}

/**
 * ContentManager Page Component
 *
 * The primary administrative interface for managing the application's liturgical
 * and reading JSON content files.
 *
 * Features:
 * - Sidebar file explorer with search and category filtering.
 * - Dynamic form generation based on the selected file's category.
 * - Raw JSON editing mode for advanced users or unsupported categories.
 * - Integrated Create/Delete workflows.
 * - Responsive layout with a sticky toolbar for saving/undoing changes.
 */
function normalizeFileList(raw: Record<string, any>): Record<string, FileEntry[]> {
    const res: Record<string, FileEntry[]> = {};
    for (const [k, v] of Object.entries(raw || {})) {
        if (Array.isArray(v)) {
            res[k] = v.map((item) => (typeof item === 'string' ? { name: item, userModified: false } : item));
        }
    }
    return res;
}

export default function ContentManager(props: Partial<ManagerProps>) {
    const { category: paramCat, filename: paramFile } = useParams<{ category?: string; filename?: string }>();
    const [files, setFiles] = useState<Record<string, FileEntry[]>>(normalizeFileList(props.files || {}));
    const [viewMode, setViewMode] = useState<'form' | 'raw'>('form');
    const [searchQuery, setSearchQuery] = useState('');
    const [selectedCategory, setSelectedCategory] = useState<string | null>(paramCat || props.editing?.category || null);
    const [showNewModal, setShowNewModal] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<{ category: string; filename: string } | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [isRestoring, setIsRestoring] = useState(false);
    const [saveSuccess, setSaveSuccess] = useState(false);

    const { data, setData, reset } = useForm({
        category: props.editing?.category || paramCat || '',
        filename: props.editing?.filename || paramFile || '',
        content: props.editing?.content || null,
    });

    const editing = data.filename ? data : null;

    useEffect(() => {
        if (!props.files && typeof window !== 'undefined' && window.electronAPI?.content?.listFiles) {
            window.electronAPI.content.listFiles().then((f) => setFiles(normalizeFileList(f || {})));
        }
    }, [props.files]);

    useEffect(() => {
        if (paramCat && paramFile && typeof window !== 'undefined' && window.electronAPI?.content?.readFile) {
            window.electronAPI.content.readFile(paramCat, paramFile).then((c) => {
                setData({ category: paramCat, filename: paramFile, content: c });
                setSelectedCategory(paramCat);
                setViewMode('form');
            }).catch(console.error);
        } else if (props.editing) {
            setData({ category: props.editing.category, filename: props.editing.filename, content: props.editing.content });
            setViewMode('form');
        }
    }, [paramCat, paramFile, props.editing]);

    const handleSave = async (e: React.FormEvent) => {
        e.preventDefault();
        setIsSaving(true);
        try {
            if (typeof window !== 'undefined' && window.electronAPI?.content?.saveFile) {
                await window.electronAPI.content.saveFile(data.category, data.filename, data.content);
                setSaveSuccess(true);
                setTimeout(() => setSaveSuccess(false), 2000);
                const refreshed = await window.electronAPI.content.listFiles();
                setFiles(normalizeFileList(refreshed));
            }
        } catch (err) {
            console.error('Save error', err);
        } finally {
            setIsSaving(false);
        }
    };

    const handleRestoreDefault = async () => {
        if (!editing) return;
        if (!window.confirm(`Restore "${editing.filename}" to the default bundled version? Any local modifications will be replaced.`)) {
            return;
        }
        setIsRestoring(true);
        try {
            if (typeof window !== 'undefined' && window.electronAPI?.content?.restoreDefault) {
                await window.electronAPI.content.restoreDefault(editing.category, editing.filename);
                const reloaded = await window.electronAPI.content.readFile(editing.category, editing.filename);
                setData('content', reloaded);
                const refreshed = await window.electronAPI.content.listFiles();
                setFiles(normalizeFileList(refreshed));
            }
        } catch (err: any) {
            console.error('Restore default error', err);
            alert(err.message || 'Failed to restore default');
        } finally {
            setIsRestoring(false);
        }
    };

    const isCurrentFileModified = Boolean(
        editing && files[editing.category]?.find((f) => f.name === editing.filename)?.userModified
    );

    const loadFile = (category: string, filename: string) => {
        router.visit(route('content.show', { category, filename }));
    };

    const handleContentChange = useCallback((newContent: any) => {
        setData('content', newContent);
    }, []);

    const catIcon = (cat: string) => {
        if (cat === 'liturgy') return <LayoutList className="h-3.5 w-3.5" />;
        if (cat === 'lyrics' || cat === 'hymns') return <Music className="h-3.5 w-3.5" />;
        return <FileText className="h-3.5 w-3.5" />;
    };

    return (
        <>
            {/* Utility CSS injected in head via style tag */}
            <style>{`
                .label-xs { display: block; font-size: 10px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.08em; color: hsl(var(--muted-foreground)); margin-bottom: 5px; }
                .field-input !bg-white text-black { width: 100%; background: hsl(var(--background)); border: 1px solid hsl(var(--border) / 0.3); border-radius: 8px; padding: 6px 10px; font-size: 14px; outline: none; transition: border-color 0.15s, box-shadow 0.15s; }
                .field-input !bg-white text-black:focus { border-color: hsl(var(--primary)); box-shadow: 0 0 0 2px hsl(var(--primary) / 0.15); }
                .field-textarea { width: 100%; background: hsl(var(--background)); border: 1px solid hsl(var(--border) / 0.3); border-radius: 8px; padding: 8px 10px; font-size: 14px; line-height: 1.7; outline: none; resize: vertical; transition: border-color 0.15s, box-shadow 0.15s; font-family: inherit; }
                .field-textarea:focus { border-color: hsl(var(--primary)); box-shadow: 0 0 0 2px hsl(var(--primary) / 0.15); }
            `}</style>

            <div className="min-h-screen bg-background text-foreground font-sans" dir="ltr">
                <Head title="Content Manager" />

                <div className="max-w-[1700px] mx-auto p-4 md:p-6 flex flex-col md:flex-row gap-6 h-screen overflow-hidden">

                    {/* ── Sidebar ── */}
                    <aside className="w-full md:w-72 flex-shrink-0">
                        <div className="heritage-surface p-5 rounded-2xl h-full flex flex-col gap-4 overflow-hidden">
                            <div className="flex items-center justify-between flex-shrink-0">
                                <h2 className="text-base font-black flex items-center gap-2">
                                    <FileJson className="h-4 w-4 text-primary" />
                                    Explorer
                                </h2>
                                <Button
                                    type="button"
                                    size="sm"
                                    className="h-8 rounded-full text-xs px-3 shadow-sm shadow-primary/20"
                                    onClick={() => setShowNewModal(true)}
                                >
                                    <FilePlus className="h-3.5 w-3.5 mr-1.5" />
                                    New
                                </Button>
                            </div>

                            <div className="relative flex-shrink-0">
                                <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-muted-foreground" />
                                <input
                                    type="text"
                                    placeholder="Search files..."
                                    className="w-full bg-muted/30 pl-8 pr-3 py-2 rounded-xl text-xs border-none outline-none focus:ring-1 focus:ring-primary"
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                />
                            </div>

                            <div className="flex-1 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                                {(['liturgy', 'lectionary', 'readings', 'hymns', 'lyrics'] as const).map(cat => {
                                    const catFiles = (files[cat] || []).filter(f =>
                                        f.name.toLowerCase().includes(searchQuery.toLowerCase())
                                    );
                                    const isOpen = selectedCategory === cat || editing?.category === cat;

                                    return (
                                        <div key={cat}>
                                            <button
                                                type="button"
                                                className={cn(
                                                    'w-full flex items-center justify-between text-[11px] font-bold uppercase tracking-widest px-2 py-1.5 rounded-lg transition-colors',
                                                    isOpen ? 'text-primary' : 'text-muted-foreground hover:text-foreground'
                                                )}
                                                onClick={() => setSelectedCategory(isOpen ? null : cat)}
                                            >
                                                <div className="flex items-center gap-2">
                                                    {catIcon(cat)}
                                                    <span>{cat}</span>
                                                    <span className="text-[9px] opacity-50 font-normal normal-case">({(files[cat] || []).length})</span>
                                                </div>
                                                <ChevronDown className={cn('h-3 w-3 transition-transform', isOpen ? 'rotate-180' : '')} />
                                            </button>

                                            {isOpen && (
                                                <div className="ml-3 pl-2 border-l border-primary/10 py-0.5 flex flex-col gap-0.5">
                                                    {catFiles.length === 0 && (
                                                        <span className="text-[11px] text-muted-foreground/50 px-3 py-1 italic">No files found</span>
                                                    )}
                                                    {catFiles.map(fileObj => {
                                                        const fileName = fileObj.name;
                                                        const isModified = Boolean(fileObj.userModified);
                                                        return (
                                                            <div key={fileName} className="flex items-center group/item">
                                                                <button
                                                                    type="button"
                                                                    onClick={() => loadFile(cat, fileName)}
                                                                    className={cn(
                                                                        'flex-1 text-[12px] px-3 py-1.5 rounded-lg text-left transition-all truncate flex items-center justify-between',
                                                                        editing?.filename === fileName && editing?.category === cat
                                                                            ? 'bg-primary/15 text-primary font-bold'
                                                                            : 'hover:bg-muted text-muted-foreground hover:text-foreground'
                                                                    )}
                                                                >
                                                                    <span className="truncate">{fileName}</span>
                                                                    {isModified && (
                                                                        <span className="ml-1 text-[9px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-700 dark:text-amber-300 font-semibold uppercase flex-shrink-0">
                                                                            Modified
                                                                        </span>
                                                                    )}
                                                                </button>
                                                                <button
                                                                    type="button"
                                                                    onClick={() => setDeleteTarget({ category: cat, filename: fileName })}
                                                                    className="h-6 w-6 flex items-center justify-center text-muted-foreground/30 hover:text-destructive opacity-0 group-hover/item:opacity-100 transition-all flex-shrink-0 mr-1"
                                                                >
                                                                    <Trash2 className="h-3 w-3" />
                                                                </button>
                                                            </div>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    );
                                })}
                            </div>
                        </div>
                    </aside>

                    {/* ── Main Workspace ── */}
                    <main className="flex-1 min-w-0 overflow-y-auto">
                        {/* Breadcrumbs */}
                        <nav className="flex items-center gap-2 text-xs text-muted-foreground mb-5 overflow-x-auto whitespace-nowrap">
                            <button type="button" onClick={() => router.visit(route('content.index'))} className="hover:text-primary flex items-center gap-1.5">
                                <LayoutDashboard className="h-3.5 w-3.5" />
                                <span>Content</span>
                            </button>
                            {editing && (
                                <>
                                    <ChevronRight className="h-3 w-3 opacity-40" />
                                    <span className="capitalize">{editing.category}</span>
                                    <ChevronRight className="h-3 w-3 opacity-40" />
                                    <span className="font-bold text-foreground">{editing.filename}</span>
                                </>
                            )}
                        </nav>

                        {!editing ? (
                            <div className="flex flex-col items-center justify-center h-[60vh] text-center border-2 border-dashed border-border/10 rounded-3xl opacity-30">
                                <FileJson className="h-20 w-20 mb-4 text-muted-foreground/30" />
                                <h3 className="text-xl font-serif">Select a file to begin</h3>
                                <p className="text-sm mt-2 text-muted-foreground">Manage liturgies, readings, and hymns</p>
                            </div>
                        ) : (
                            <form onSubmit={handleSave} className="space-y-6 pb-32">
                                {/* Toolbar */}
                                <div className="flex items-center justify-between gap-4 sticky top-0 z-20 bg-background/90 backdrop-blur-md py-3 border-b border-border/10">
                                    <div className="flex items-center gap-4 min-w-0">
                                        <h1 className="text-xl font-black truncate">{data.filename.replace('.json', '')}</h1>
                                        <div className="flex bg-muted rounded-full p-1 flex-shrink-0">
                                            <button
                                                type="button"
                                                className={cn('px-3 py-1 text-xs rounded-full transition-all', viewMode === 'form' ? 'bg-background shadow font-bold' : 'text-muted-foreground')}
                                                onClick={() => setViewMode('form')}
                                            >
                                                Interface
                                            </button>
                                            <button
                                                type="button"
                                                className={cn('px-3 py-1 text-xs rounded-full transition-all', viewMode === 'raw' ? 'bg-background shadow font-bold' : 'text-muted-foreground')}
                                                onClick={() => setViewMode('raw')}
                                            >
                                                JSON
                                            </button>
                                        </div>
                                    </div>

                                    <div className="flex items-center gap-2 flex-shrink-0">
                                        {isCurrentFileModified && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={handleRestoreDefault}
                                                disabled={isRestoring || isSaving}
                                                className="border-amber-500/40 text-amber-700 dark:text-amber-400 hover:bg-amber-500/10 text-xs"
                                                title="Restore to default bundled version"
                                            >
                                                <RotateCcw className="h-3.5 w-3.5 mr-1.5" />
                                                {isRestoring ? 'Restoring...' : 'Restore Default'}
                                            </Button>
                                        )}
                                        <Button type="button" variant="ghost" size="sm" onClick={() => reset()} disabled={!editing}>
                                            <Undo2 className="h-3.5 w-3.5 mr-1.5" />
                                            Reset
                                        </Button>
                                        <Button type="submit" disabled={isSaving} className="px-6 rounded-full shadow-lg shadow-primary/20 text-sm">
                                            {isSaving ? 'Saving...' : <><Save className="h-3.5 w-3.5 mr-1.5" />Save</>}
                                        </Button>
                                    </div>
                                </div>

                                {/* Editor */}
                                {viewMode === 'raw' ? (
                                    <div className="rounded-2xl overflow-hidden border border-border/10">
                                        <div className="px-4 py-2 bg-muted/50 border-b border-border/10 flex items-center gap-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                            <Code className="h-3 w-3" />
                                            Raw JSON Editor
                                        </div>
                                        <textarea
                                            className="w-full bg-[#0d1117] p-6 font-mono text-sm leading-relaxed text-green-400 min-h-[600px] outline-none"
                                            value={JSON.stringify(data.content, null, 4)}
                                            onChange={e => {
                                                try { setData('content', JSON.parse(e.target.value)); } catch {}
                                            }}
                                            dir="ltr"
                                            spellCheck={false}
                                        />
                                    </div>
                                ) : (
                                    <div className="space-y-6">
                                        {data.category === 'liturgy' && (
                                            <LiturgyForm content={data.content} onChange={handleContentChange} />
                                        )}
                                        {(data.category === 'readings' || data.category === 'lectionary') && (
                                            <ReadingsForm content={data.content} onChange={handleContentChange} />
                                        )}
                                        {(data.category === 'lyrics' || data.category === 'hymns') && (
                                            <LyricsForm content={data.content} onChange={handleContentChange} />
                                        )}
                                        {!['liturgy', 'readings', 'lectionary', 'lyrics', 'hymns'].includes(data.category) && (
                                            <div className="text-center p-16 bg-muted/20 rounded-3xl border-2 border-dashed border-border/10 text-muted-foreground text-sm">
                                                This category does not have a specialized interface. Use JSON mode.
                                            </div>
                                        )}
                                    </div>
                                )}
                            </form>
                        )}
                    </main>
                </div>

                {/* Success toast */}
                {saveSuccess && (
                    <div className="fixed bottom-8 right-8 z-50 animate-in slide-in-from-bottom-10 fade-in duration-500">
                        <div className="bg-primary text-primary-foreground px-6 py-3 rounded-full shadow-2xl flex items-center gap-3">
                            <Save className="h-4 w-4" />
                            <span className="font-bold text-sm">Saved successfully</span>
                        </div>
                    </div>
                )}
            </div>

            {/* Modals */}
            {showNewModal && <NewFileModal onClose={() => setShowNewModal(false)} />}
            {deleteTarget && (
                <DeleteModal
                    category={deleteTarget.category}
                    filename={deleteTarget.filename}
                    onClose={() => setDeleteTarget(null)}
                />
            )}
        </>
    );
}
