/**
 * Browser content source.
 *
 * The Electron build reads `resources/content` from disk through IPC. In a browser there is no
 * IPC, so the same files are served as static JSON next to the app and resolved here with the
 * same rules `electron/contentManager.ts` uses. Only the storage differs; the file names, the
 * rite order and the variable replacement are the same.
 */
import { LiturgyConfigService } from '@/core/liturgy/LiturgyConfigService';
import { PsalmodyConfigService, PsalmodyIndex, PsalmodySelection } from '@/core/psalmody/PsalmodyConfigService';
import {
    AgpeyaIndex,
    IncenseIndex,
    PrologueIndex,
    ServiceConfigService,
    ServiceDayContext,
} from '@/core/services/ServiceConfigService';

const liturgyConfigService = new LiturgyConfigService();
const psalmodyConfigService = new PsalmodyConfigService();
const serviceConfigService = new ServiceConfigService();

function phpScalarString(value: string | number | boolean): string {
    if (value === true) return '1';
    if (value === false) return '';
    return String(value);
}

const BASE = import.meta.env.BASE_URL || '/';
const cache = new Map<string, Promise<Record<string, unknown> | null>>();

async function readJson(rel: string): Promise<Record<string, unknown> | null> {
    const cached = cache.get(rel);
    if (cached) return cached;
    const request = (async () => {
        try {
            const response = await fetch(`${BASE}content/${rel}`, { cache: 'force-cache' });
            if (!response.ok) return null;
            const data = await response.json();
            return data && typeof data === 'object' ? data : null;
        } catch {
            return null;
        }
    })();
    cache.set(rel, request);
    return request;
}

function replaceVariables(content: unknown, variables: Record<string, unknown>): unknown {
    if (Array.isArray(content)) return content.map(item => replaceVariables(item, variables));
    if (content && typeof content === 'object') {
        const out: Record<string, unknown> = {};
        for (const [key, value] of Object.entries(content as Record<string, unknown>)) {
            out[key] = replaceVariables(value, variables);
        }
        return out;
    }
    if (typeof content === 'string') {
        let text = content;
        for (const [key, value] of Object.entries(variables)) {
            if (value !== undefined && value !== null && ['string', 'number', 'boolean'].includes(typeof value)) {
                text = text.replaceAll(`$${key}`, () => phpScalarString(value as string | number | boolean));
            }
        }
        return text;
    }
    return content;
}

async function lectionaryPath(day: string | number, _season?: string): Promise<string | null> {
    const raw = String(day);
    const exists = async (rel: string) => (await readJson(`lectionary/${rel}`)) ? rel : null;
    let match: RegExpMatchArray | null;

    if ((match = raw.match(/^day-(\d{1,2})-(\d{1,2})$/))) {
        return exists(`days/${Number(match[1])}/${Number(match[2])}.json`);
    }
    if ((match = raw.match(/^sunday-(\d{1,2})-(\d)$/))) {
        const month = Number(match[1]);
        for (let nth = Number(match[2]); nth >= 1; nth--) {
            const hit = await exists(`sundays/${month}/${nth}.json`);
            if (hit) return hit;
        }
        return null;
    }
    if ((match = raw.match(/^gl-(\d{1,2})-(\d)$/))) return exists(`great_lent/week-${Number(match[1])}/day-${Number(match[2])}.json`);
    if ((match = raw.match(/^pent-(\d)-(\d)$/))) return exists(`pentecost/week-${Number(match[1])}/day-${Number(match[2])}.json`);
    if (raw === 'm29') return exists('special/29_of_month.json');
    if ((match = raw.match(/^jonah-(\d)$/))) return exists(`jonah_fast/day-${Number(match[1])}.json`);
    if ((match = raw.match(/^hw-([a-z_]+)$/))) return exists(`holy_week/${match[1]}.json`);
    if (/^\d{1,3}$/.test(raw)) {
        const index = Number(raw);
        const month = Math.min(13, Math.floor((index - 1) / 30) + 1);
        const dom = index - 30 * (month - 1);
        return (await exists(`days/${month}/${dom}.json`)) ?? (await exists(`${raw.padStart(3, '0')}.json`));
    }
    return null;
}

export async function getLectionary(day: string | number, season?: string): Promise<Record<string, unknown> | null> {
    const rel = await lectionaryPath(day, season);
    if (!rel) return null;
    const file = await readJson(`lectionary/${rel}`);
    if (!file) return null;

    const parts = (file.parts && typeof file.parts === 'object' ? file.parts : file) as Record<string, unknown>;
    const data: Record<string, unknown> = {
        Day: typeof file.label === 'string' ? file.label : '',
        style: 1,
        ...parts,
    };

    const month = Number(file.coptic_month);
    const dom = Number(file.coptic_day);
    if (month >= 1 && month <= 13 && dom >= 1) {
        const synaxarium = await readJson(`lectionary/synaxarium/${month}/${dom}.json`);
        const entries = Array.isArray((synaxarium as any)?.entries) ? (synaxarium as any).entries : [];
        const textAr: string[] = [];
        for (const entry of entries) {
            if (entry?.title_ar) textAr.push(String(entry.title_ar));
            const lines = Array.isArray(entry?.text_ar) ? entry.text_ar : [];
            for (const line of lines) textAr.push(String(line));
            textAr.push('');
        }
        if (textAr.length > 0) {
            data.synaxarium = [{ title_ar: 'السنكسار', intonation: null, conclusion: null, text_ar: textAr, text_co: [], text_ar_co: [] }];
        }
    }
    return data;
}

function lectionarySections(data: Record<string, unknown> | null, keys: string[]): Array<Record<string, unknown>> {
    if (!data) return [];
    const sections: Array<Record<string, unknown>> = [];
    for (const key of keys) {
        const items = data[key];
        if (!Array.isArray(items)) continue;
        for (const item of items as Array<Record<string, unknown>>) {
            sections.push({
                title: (item.title_ar as string) ?? key,
                style: (data.style as number) ?? 1,
                has_alternatives: false,
                intonation: item.intonation ?? null,
                conclusion: item.conclusion ?? null,
                content: [{ speaker: '', text_ar: item.text_ar ?? [], text_ar_co: item.text_ar_co ?? [], text_co: item.text_co ?? [] }],
            });
        }
    }
    return sections;
}

/**
 * A bishop counts as present when the diocesan bishop's name or any visiting
 * bishop's name is set. Mirrors `ContentManager.hasPresentBishop` in the desktop
 * path; before this, the web path called `getConfig` without the flag and so
 * always included مارو إتشاسف and ني صافيف, even with no bishop named.
 */
export function hasPresentBishop(data: Record<string, unknown>): boolean {
    const names: unknown[] = [];
    const diocesan = data.diocesan_bishop;
    if (diocesan && typeof diocesan === 'object') {
        names.push((diocesan as Record<string, unknown>).name);
    }
    names.push(data.bishopname);
    if (Array.isArray(data.visiting_bishops)) {
        for (const bishop of data.visiting_bishops) {
            if (bishop && typeof bishop === 'object') {
                names.push((bishop as Record<string, unknown>).name);
            }
        }
    }
    return names.some((n) => typeof n === 'string' && n.trim().length > 0);
}

/** Same shape `contentManager.getLiturgy` returns: "<position>_<configKey>" -> section. */
/**
 * One liturgy unit together with its text.
 *
 * A unit file carries the unit's own identity — code, title, style, the source it
 * came from — and a `text` id. The words live once, in `liturgy/texts/<id>.json`,
 * so twenty-three decks that chant the same hymn read the same file. Merging the
 * two here keeps every caller on the shape the desktop build returns.
 */
async function readLiturgyUnit(name: string): Promise<Record<string, unknown> | null> {
    const unit = await readJson(`liturgy/${encodeURIComponent(name)}.json`);
    if (!unit) return null;
    if (typeof unit.text !== 'string') return unit;
    const text = await readJson(`liturgy/texts/${encodeURIComponent(unit.text)}.json`);
    if (!text) {
        // A unit whose text is missing is reported as a missing unit, not as an empty slide.
        return { ...unit, content: [], missing: [name] };
    }
    return {
        ...unit,
        speaker: text.speaker ?? null,
        intonation: text.intonation ?? null,
        conclusion: text.conclusion ?? null,
        content: text.content ?? [],
    };
}

function isLectionaryEntry(entry: unknown): boolean {
    return !!entry && typeof entry === 'object' && !Array.isArray(entry)
        && (entry as Record<string, unknown>).type === 'lectionary';
}

export async function getLiturgy(data: Record<string, unknown>): Promise<Record<string, unknown> | null> {
    const season = typeof data.season === 'string' ? data.season : 'annual';
    const dayName = typeof data.dayName === 'string' ? data.dayName : '';
    const config = liturgyConfigService.getConfig(season, dayName, hasPresentBishop(data)) as Record<string, unknown>;
    if (!config) return null;

    // Every unit this mass needs, fetched at once instead of one after another:
    // the mass used to open with one round trip per unit in deck order.
    const names = new Set<string>();
    for (const entry of Object.values(config)) {
        if (Array.isArray(entry)) {
            for (const alternative of entry as Array<Record<string, unknown>>) {
                const fileName = String(alternative.file ?? '');
                if (fileName) names.add(fileName);
            }
        } else if (typeof entry === 'string') {
            names.add(entry);
        }
    }
    const ordered = [...names];
    const needsLectionary = Object.values(config).some(isLectionaryEntry);
    const [prologue, lectionary, ...units] = await Promise.all([
        prologueSections(data),
        needsLectionary ? getLectionary(String(data.dayKey ?? ''), season) : Promise.resolve(null),
        ...ordered.map(name => readLiturgyUnit(name)),
    ]);
    const byName = new Map<string, Record<string, unknown> | null>();
    ordered.forEach((name, index) => byName.set(name, units[index]));

    const combined: Record<string, unknown> = prologue;
    let counter = Object.keys(combined).length + 1;

    for (const [configKey, entry] of Object.entries(config)) {
        if (isLectionaryEntry(entry)) {
            for (const section of lectionarySections(lectionary, [configKey])) {
                combined[`${counter}_${configKey}`] = section;
                counter++;
            }
            continue;
        }

        if (Array.isArray(entry)) {
            const alternatives: Array<Record<string, unknown>> = [];
            const missing: string[] = [];
            for (const alternative of entry as Array<Record<string, unknown>>) {
                const fileName = String(alternative.file ?? '');
                const file = byName.get(fileName) ?? null;
                if (!file || file.missing) {
                    missing.push(fileName);
                    continue;
                }
                alternatives.push({
                    label: alternative.label,
                    title: file.title ?? '',
                    style: file.style ?? 1,
                    content: replaceVariables(file.content ?? [], data),
                });
            }
            if (alternatives.length > 0) {
                combined[`${counter}_${configKey}`] = {
                    title: alternatives[0].title,
                    style: alternatives[0].style,
                    has_alternatives: true,
                    active_index: 0,
                    alternatives,
                };
                counter++;
            } else if (missing.length > 0) {
                combined[`${counter}_${configKey}`] = { title: configKey, style: 1, has_alternatives: false, missing, content: [] };
                counter++;
            }
            continue;
        }

        if (typeof entry === 'string') {
            const file = byName.get(entry) ?? null;
            if (!file || file.missing) {
                combined[`${counter}_${configKey}`] = { title: configKey, style: 1, has_alternatives: false, missing: [entry], content: [] };
                counter++;
                continue;
            }
            const slug = (file.code as string) ?? configKey;
            combined[`${counter}_${slug}`] = {
                title: file.title ?? '',
                style: file.style ?? 1,
                has_alternatives: false,
                content: replaceVariables(file.content ?? [], data),
            };
            counter++;
        }
    }

    return Object.keys(combined).length > 0 ? combined : null;
}

/**
 * Psalmody index and one night's worth of units, read from the served content.
 * Same shape `contentManager.getPsalmody` returns, so the loader does not care
 * whether it is running in Electron or in a browser.
 */
export async function getPsalmodyIndex(): Promise<PsalmodyIndex | null> {
    const file = await readJson('psalmody/index.json');
    return (file as unknown as PsalmodyIndex) ?? null;
}

export async function getPsalmody(selection: PsalmodySelection): Promise<Record<string, unknown> | null> {
    const index = await getPsalmodyIndex();
    if (!index) return null;

    const plan = psalmodyConfigService.plan(index, selection);
    const files = await Promise.all(plan.entries.map(entry => readJson(`psalmody/${entry.path}`)));

    const combined: Record<string, unknown> = {};
    let counter = 1;
    files.forEach((file, position) => {
        if (!file) {
            combined[`${counter}_missing`] = {
                title: `[ناقص] ${plan.entries[position].path}`,
                style: 1,
                has_alternatives: false,
                missing: true,
                content: [{ speaker: null, text_ar: [`[ناقص: الملف غير موجود — ${plan.entries[position].path}]`], text_ar_co: [], text_co: [] }],
            };
            counter++;
            return;
        }
        const code = typeof file.code === 'string' ? file.code : `psalmody-${counter}`;
        const title = typeof file.section_label === 'string'
            ? file.section_label
            : typeof file.title === 'string' ? file.title : '';
        combined[`${counter}_${code}`] = {
            title,
            style: typeof file.style === 'number' ? file.style : 1,
            has_alternatives: false,
            intonation: file.intonation ?? null,
            conclusion: file.conclusion ?? null,
            book: file.book ?? '',
            deck_label: file.deck_label ?? '',
            source: file.source ?? null,
            content: Array.isArray(file.content) ? file.content : [],
        };
        counter++;
    });

    for (const miss of plan.missing) {
        combined[`${counter}_missing`] = {
            title: `[ناقص] ${miss.label_ar}`,
            style: 1,
            has_alternatives: false,
            missing: true,
            content: [{ speaker: null, text_ar: [`[ناقص: ${miss.reason} — ${miss.label_ar}]`], text_ar_co: [], text_co: [] }],
        };
        counter++;
    }

    return Object.keys(combined).length > 0 ? combined : null;
}

/**
 * مقدمة القداس: كل وحدة تُقرأ من content/liturgy/prologue بنفس ترتيب الفهرس.
 */
async function prologueSections(data: Record<string, unknown>): Promise<Record<string, unknown>> {
    const index = (await readJson('liturgy/prologue/index.json')) as unknown as PrologueIndex | null;
    if (!index) return {};
    const rawDayKey = String(data.dayKey ?? '');
    const match = rawDayKey.match(/^day-(\d{1,2})-(\d{1,2})$/);
    const context: ServiceDayContext = {
        season: typeof data.season === 'string' ? data.season : 'annual',
        dayName: typeof data.dayName === 'string' ? data.dayName : '',
        dayKey: rawDayKey,
        month: match ? Number(match[1]) : undefined,
        day: match ? Number(match[2]) : undefined,
    };
    const resolution = serviceConfigService.prologue(index, context);
    if (!resolution.entry) return {};

    // The prologue is a dozen or so units; they are read together, not one by one.
    const files = await Promise.all(resolution.entry.files.map(
        rel => readJson(`liturgy/prologue/${rel.split('/').map(encodeURIComponent).join('/')}`)
    ));

    const out: Record<string, unknown> = {};
    let position = 1;
    for (const [index, rel] of resolution.entry.files.entries()) {
        const file = files[index];
        if (!file) {
            out[`0_${position}_missing`] = {
                title: `[ناقص] ${resolution.entry.label}`,
                style: 1,
                has_alternatives: false,
                missing: true,
                content: [{ speaker: null, text_ar: [`[ناقص: الملف غير موجود — ${rel}]`], text_ar_co: [], text_co: [] }],
            };
            position++;
            continue;
        }
        const code = typeof file.code === 'string' ? file.code : `prologue-${position}`;
        out[`0_${position}_${code}`] = {
            title: file.title ?? '',
            style: typeof file.style === 'number' ? file.style : 1,
            has_alternatives: false,
            intonation: file.intonation ?? null,
            conclusion: file.conclusion ?? null,
            content: replaceVariables(file.content ?? [], data),
        };
        position++;
    }
    return out;
}

export async function getAgpeyaIndex(): Promise<AgpeyaIndex | null> {
    const file = await readJson('agpeya/index.json');
    return (file as unknown as AgpeyaIndex) ?? null;
}

export async function getAgpeya(hourId: string): Promise<Record<string, unknown> | null> {
    const index = await getAgpeyaIndex();
    const hour = serviceConfigService.agpeyaHour(index, hourId);
    if (!hour) return null;
    return readServiceUnits('agpeya', hour.files);
}

export async function getIncenseIndex(): Promise<IncenseIndex | null> {
    const file = await readJson('incense/index.json');
    return (file as unknown as IncenseIndex) ?? null;
}

export async function getIncense(serviceId: string): Promise<Record<string, unknown> | null> {
    const index = await getIncenseIndex();
    const service = (index?.services ?? []).find(entry => entry.id === serviceId);
    if (!service) return null;
    return readServiceUnits('incense', service.files);
}

async function readServiceUnits(category: 'agpeya' | 'incense', files: string[]): Promise<Record<string, unknown> | null> {
    const loaded = await Promise.all(files.map(rel => readJson(`${category}/${rel.split('/').map(encodeURIComponent).join('/')}`)));
    const combined: Record<string, unknown> = {};
    let counter = 1;
    loaded.forEach((file, position) => {
        if (!file) {
            combined[`${counter}_missing`] = {
                title: `[ناقص] ${files[position]}`,
                style: 1,
                has_alternatives: false,
                missing: true,
                content: [{ speaker: null, text_ar: [`[ناقص: الملف غير موجود — ${files[position]}`], text_ar_co: [], text_co: [] }],
            };
            counter++;
            return;
        }
        const code = typeof file.code === 'string' ? file.code : `${category}-${counter}`;
        combined[`${counter}_${code}`] = {
            title: typeof file.title === 'string' ? file.title : '',
            style: typeof file.style === 'number' ? file.style : 1,
            has_alternatives: false,
            intonation: file.intonation ?? null,
            conclusion: file.conclusion ?? null,
            source: file.source ?? null,
            content: Array.isArray(file.content) ? file.content : [],
        };
        counter++;
    });
    return Object.keys(combined).length > 0 ? combined : null;
}

export const webContentSource = { getLectionary, getLiturgy, getPsalmodyIndex, getPsalmody, getAgpeyaIndex, getAgpeya, getIncenseIndex, getIncense };
