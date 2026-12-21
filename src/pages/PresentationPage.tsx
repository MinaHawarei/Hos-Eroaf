import React, { useState, useEffect, useCallback, useLayoutEffect, useRef, useMemo } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { loadLectionaryPresentation, loadLiturgyPresentation, PresentationData } from '@/services/presentationDataLoader';
import { loadPsalmodyPresentation, PSALMODY_DAY_LABELS } from '@/services/psalmodyDataLoader';
import { loadAgpeyaPresentation, loadAgpeyaIndex, loadIncenseIndex, loadIncensePresentation } from '@/services/serviceDataLoader';
import type { AgpeyaHour, IncenseService } from '@/core/services/ServiceConfigService';
import { getDashboardDataForDate } from '@/services/dashboardService';
import { Head, router } from '@/lib/router';
import { usePresentationNavigation } from '@/hooks/usePresentationNavigation';
import { useSync } from '@/hooks/useSync';
import { PresentationStage, createStageMeasure } from '@/components/PresentationStage';
import { PresentationHeader } from '@/components/PresentationHeader';
import { AGPEYA_STACK, allowedScripts, pageForAnchor, paginatePresentation, sourceRows, stageFont, type PageRow, type StageSize, type VisiblePage } from '@/core/presentation/presentationPages';
import { hoursBeforeMassId, isMassStartSection, isPreparationSection } from '@/core/liturgy/massSegments';
import { useIsMobile } from '@/hooks/use-mobile';
import type { ReadingLine } from '@/core/presentation/ReadingLineAssembler';
import { PresentationSidebar } from '@/components/PresentationSidebar';
import { SearchOverlay } from '@/components/SearchOverlay';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import {
    Search,
    Maximize,
    Minimize,
    ChevronLeft,
    ChevronRight,
    ChevronDown,
    Monitor,
    MonitorX,
    LogOut,
    BookOpen,
    Plus,
    Minus,
    RotateCcw,
    Tv,
    TvMinimalPlay,
    PanelRightOpen
} from 'lucide-react';
import { settingsManager } from '@/services/settingsService';

import { LiturgySection, SlideAlternativeItem, SlideAlternativeSection } from '@/types';
import { AlternativeSwitcher } from '@/components/Liturgy/AlternativeSwitcher';

/**
 * Represents a slide in the presentation deck.
 * Slides can be original content or results of splitting larger blocks.
 */
interface Slide {
    /** Unique identifier for the slide */
    id: string;
    /** Code identifying the liturgical section this slide belongs to */
    section_code: string;
    /** Human-readable name of the liturgical section */
    section_name: string;
    /** Optional intonation/intro text for the slide */
    intonation?: string | null;
    /** Optional conclusion text for the slide */
    conclusion?: string | null;
    /** Display title for the slide */
    title?: string;
    /** Array of text lines to be rendered */
    lines?: ReadingLine[];
    /** Whether Coptic script is present in the lines */
    has_coptic?: boolean;
    /** Whether this slide has alternative content versions (e.g., Seasonal variations) */
    has_alternatives?: boolean;
    /** Index of the currently active alternative if multiple exist */
    active_index?: number;
    /** List of alternative content items */
    alternatives?: SlideAlternativeItem[];
    /** Day key for the slide (used for navigation) */
    day_key?: string;
}

/**
 * Props for the PresentationPage component.
 */
interface PresentationPageProps {
    /** Unique key for the current liturgical day */
    dayKey: string;
    /** Formatted Coptic date string */
    copticDate: string;
    /** label for the current liturgical season */
    seasonLabel: string;
    /** Complete list of sections for navigation */
    sections: LiturgySection[];
    /** Initial list of slides to be processed and displayed */
    slides: Slide[];
    /** Default font size used if no persistent setting exists */
    defaultBaseFontSize?: number;
}

const ZOOM_STEP = 0.1;
const ZOOM_MIN = 0.5;
const ZOOM_MAX = 2;

const EMPTY_SECTIONS: LiturgySection[] = [];
const EMPTY_SLIDES: Slide[] = [];

const EMPTY_LINES: ReadingLine[] = [];

export type Anaphora = 'basil' | 'gregory' | 'cyril';

/**
 * A label names its anaphora when it carries the anaphora's own name — «باسيلي»,
 * «غريغوري», «كيرلسي» — as a whole label («باسيلي») or inside one
 * («صلاة الصلح باسيلي», «صلاة صلح للابن(القداس الغريغوري)»,
 * «كيرلسي - الأنافورا كاملة بالترتيب»). Labels naming no anaphora (the fraction
 * prayers, the patriarchs' peace prayers) carry nothing over.
 */
const ANAPHORA_WORDS: Array<[string, Anaphora]> = [
    ['كيرلسي', 'cyril'],
    ['غريغوري', 'gregory'],
    ['باسيلي', 'basil'],
];

export function anaphoraOf(label?: string): Anaphora | undefined {
    if (!label) return undefined;
    return ANAPHORA_WORDS.find(([word]) => label.includes(word))?.[1];
}

/**
 * Choice for one part. Keyed by the part itself, so changing one part never
 * changes another; a part the priest never touched opens on its first
 * alternative (Basil), and a part he changed stays changed until he changes it.
 */
export function alternativeIndex(slide: Slide, preferences: Record<string, number>) {
    const alternatives = slide.alternatives;
    if (!slide.has_alternatives || !alternatives?.length) return 0;
    const chosen = preferences[slide.section_code || slide.id];
    return chosen !== undefined && alternatives[chosen] ? chosen : 0;
}

/**
 * Picking Gregory (or Cyril) for one part carries that anaphora into the parts
 * that follow, so the priest keeps going in it without re-picking each part.
 * Only the parts after the one he touched are affected; Basil stays in the same
 * slot on every one of them, so he can switch back the same way.
 */
export function carryAnaphora(
    deck: Slide[],
    fromIndex: number,
    preferences: Record<string, number>,
): Record<string, number> {
    const current = deck[fromIndex];
    if (!current?.has_alternatives || !current.alternatives?.length) return preferences;
    const chosen = preferences[current.section_code || current.id] ?? 0;
    const anaphora = anaphoraOf(current.alternatives[chosen]?.label);
    if (!anaphora) return preferences;

    const next = { ...preferences };
    for (let i = fromIndex + 1; i < deck.length; i++) {
        const slide = deck[i];
        if (!slide.has_alternatives || !slide.alternatives?.length) continue;
        const match = slide.alternatives.findIndex(alt => anaphoraOf(alt.label) === anaphora);
        if (match >= 0) next[slide.section_code || slide.id] = match;
    }
    return next;
}

export default function PresentationPage(props: Partial<PresentationPageProps>) {
    const { dayKey: routeDayKey } = useParams<{ dayKey?: string }>();
    const location = useLocation();
    const searchParams = new URLSearchParams(location.search);
    const seasonQuery = searchParams.get('season') || undefined;
    const isLiturgyRoute = location.pathname.includes('/liturgy');
    const isPsalmodyRoute = location.pathname.includes('/psalmody');
    const isAgpeyaRoute = location.pathname.includes('/agpeya');
    const isIncenseRoute = location.pathname.includes('/incense');
    // خدمة رفع البخور: عشية أو باكر، والخدمة المختارة صراحةً إن وُجدت.
    const incenseKind: 'vespers' | 'matins' = searchParams.get('kind') === 'matins' ? 'matins' : 'vespers';
    const incenseServiceId = searchParams.get('service') || '';
    const agpeyaHourId = searchParams.get('hour') || '';
    // The mass splits into segments: the hours open from لحن البركة and the mass resumes at مجداً وإكراماً.
    const cameFromMass = searchParams.get('from') === 'mass';
    const resumeMass = searchParams.get('start') === 'mass';
    // التاريخ الميلادي الذي تُقرأ به قراءات اليوم من القطمارس.
    const dateParam = searchParams.get('date') || new Date().toISOString().slice(0, 10);
    // طقس اليوم لاختيار خدمة رفع البخور المطابقة (عيد بعينه أو صوم أو الشهر).
    // أي طلب بيقدر يحدد تاريخ اليوم القبطي صراحةً (?month=&day=&season=&dayName=)
    // بدل ما نعتمد على تاريخ الجهاز، زي ما التسبحة بتعمل مع الدفنار.
    const serviceDay = useMemo(() => {
        const today = getDashboardDataForDate();
        const monthParam = Number(searchParams.get('month'));
        const dayParam = Number(searchParams.get('day'));
        const seasonParam = searchParams.get('season');
        const dayNameParam = searchParams.get('dayName');
        return {
            season: seasonParam || today.season,
            dayName: dayNameParam || today.dayName,
            dayKey: searchParams.get('dayKey') || today.dayKey,
            month: Number.isInteger(monthParam) && monthParam >= 1 && monthParam <= 13
                ? monthParam
                : Math.min(13, Math.floor((today.copticDayIndex - 1) / 30) + 1),
            day: Number.isInteger(dayParam) && dayParam >= 1 && dayParam <= 30
                ? dayParam
                : today.copticDate.day,
        };
        // المفتاح نصّي وثابت، وإلا الكائن بيتغير كل رسمة ويسبب حلقة تحميل.
    }, [location.search]);
    // التنقل بين رفع البخور والقداس بنفس اليوم القبطي والطقس.
    const dayQuery = () => {
        const params = new URLSearchParams();
        params.set('season', serviceDay.season || 'annual');
        if (serviceDay.month) params.set('month', String(serviceDay.month));
        if (serviceDay.day) params.set('day', String(serviceDay.day));
        if (serviceDay.dayName) params.set('dayName', serviceDay.dayName);
        return params;
    };
    const continueToLiturgy = useCallback(() => {
        const params = dayQuery();
        params.set('dayKey', serviceDay.dayKey && serviceDay.dayKey !== '0'
            ? serviceDay.dayKey
            : `day-${serviceDay.month}-${serviceDay.day}`);
        router.visit(`/presentation/liturgy?${params.toString()}`);
    }, [serviceDay]);
    const backToMatins = useCallback(() => {
        const params = dayQuery();
        params.set('kind', 'matins');
        router.visit(`/presentation/incense?${params.toString()}`);
    }, [serviceDay]);
    // لحن البركة → صلوات السواعي: the hours of the day, carrying the day and the way back.
    const openHoursBeforeMass = useCallback(() => {
        const params = dayQuery();
        params.set('hour', hoursBeforeMassId(serviceDay.season, serviceDay.dayName));
        params.set('from', 'mass');
        router.visit(`/presentation/agpeya?${params.toString()}`);
    }, [serviceDay]);
    // آخر ساعة → قداس الكلمة: back to the mass, at مجداً وإكراماً.
    const resumeMassAtWord = useCallback(() => {
        const params = dayQuery();
        params.set('dayKey', serviceDay.dayKey && serviceDay.dayKey !== '0'
            ? serviceDay.dayKey
            : `day-${serviceDay.month}-${serviceDay.day}`);
        params.set('start', 'mass');
        router.visit(`/presentation/liturgy?${params.toString()}`);
    }, [serviceDay]);


    const [agpeyaHours, setAgpeyaHours] = useState<AgpeyaHour[]>([]);
    const [incenseServices, setIncenseServices] = useState<IncenseService[]>([]);
    // التسبحة تفتح على تسبحة الليلة الحالية: اليوم، وشهر اليوم القبطي لاختيار الدفنار.
    const psalmodyDefaults = useMemo(() => {
        const today = getDashboardDataForDate();
        const month = Math.min(13, Math.floor((today.copticDayIndex - 1) / 30) + 1);
        return { day: new Date().getDay(), month, dayOfMonth: today.copticDate.day };
    }, []);
    const psalmodyRite = searchParams.get('rite') === 'kiahk' ? 'kiahk' : 'annual';
    const psalmodyDayParam = Number(searchParams.get('day'));
    const psalmodyDay = Number.isInteger(psalmodyDayParam) && psalmodyDayParam >= 0 && psalmodyDayParam <= 6
        ? psalmodyDayParam
        : psalmodyDefaults.day;
    const psalmodyMonth = Number(searchParams.get('month')) || psalmodyDefaults.month;
    const psalmodyDayOfMonth = Number(searchParams.get('dom')) || psalmodyDefaults.dayOfMonth;

    const [loadedData, setLoadedData] = useState<PresentationData | null>(null);
    const [isLoadingData, setIsLoadingData] = useState(!props.slides);

    useEffect(() => {
        if (props.slides && props.slides.length > 0) {
            setIsLoadingData(false);
            return;
        }

        let isMounted = true;
        setIsLoadingData(true);

        const fetchPresentation = async () => {
            try {
                let res: PresentationData;
                if (isAgpeyaRoute) {
                    res = await loadAgpeyaPresentation(agpeyaHourId || undefined);
                } else if (isIncenseRoute) {
                    res = await loadIncensePresentation(incenseKind, serviceDay, dateParam, incenseServiceId || undefined);
                } else if (isPsalmodyRoute) {
                    res = await loadPsalmodyPresentation({
                        rite: psalmodyRite,
                        day: psalmodyDay,
                        month: psalmodyMonth,
                        dayOfMonth: psalmodyDayOfMonth,
                    });
                } else if (isLiturgyRoute) {
                    const dayKey = searchParams.get('dayKey') || routeDayKey || '0';
                    const dayName = searchParams.get('dayName') || '';
                    const season = seasonQuery || 'annual';
                    res = await loadLiturgyPresentation(season, dayKey, dayName);
                } else {
                    const dayKey = routeDayKey || props.dayKey || '1';
                    res = await loadLectionaryPresentation(dayKey, seasonQuery);
                }
                if (isMounted) {
                    setLoadedData(res);
                }
            } catch (err) {
                console.error('Failed to load presentation data', err);
            } finally {
                if (isMounted) {
                    setIsLoadingData(false);
                }
            }
        };

        fetchPresentation();

        return () => {
            isMounted = false;
        };
    }, [props.slides, routeDayKey, isLiturgyRoute, seasonQuery, props.dayKey, isPsalmodyRoute, psalmodyRite, psalmodyDay, psalmodyMonth, psalmodyDayOfMonth, isAgpeyaRoute, agpeyaHourId, isIncenseRoute, incenseKind, incenseServiceId, serviceDay]);

    // قوائم اختيار الخدمة: ساعات الأجبية وخدمات رفع البخور المتاحة في المحتوى.
    useEffect(() => {
        let active = true;
        if (isAgpeyaRoute) {
            loadAgpeyaIndex().then(index => {
                if (active && index) setAgpeyaHours(index.hours.slice().sort((a, b) => a.order - b.order));
            }).catch(() => undefined);
        }
        if (isIncenseRoute) {
            loadIncenseIndex().then(index => {
                if (active && index) setIncenseServices(index.services);
            }).catch(() => undefined);
        }
        return () => { active = false; };
    }, [isAgpeyaRoute, isIncenseRoute]);

    const copticDate = props.copticDate ?? loadedData?.copticDate ?? '';
    const seasonLabel = props.seasonLabel ?? loadedData?.seasonLabel ?? '';
    const sections = props.sections ?? loadedData?.sections ?? EMPTY_SECTIONS;
    const slidesProp = props.slides ?? loadedData?.slides ?? EMPTY_SLIDES;
    const defaultBaseFontSize = props.defaultBaseFontSize ?? loadedData?.defaultBaseFontSize ?? settingsManager.getSettings().baseFontSize;

    const [deck, setDeck] = useState<Slide[]>([]);
    const [currentSlideIndex, setCurrentSlideIndex] = useState(0);
    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [searchOpen, setSearchOpen] = useState(false);
    const [highlightQuery, setHighlightQuery] = useState<string | undefined>(undefined);
    const [altPreferences, setAltPreferences] = useState<Record<string, number>>({});

    // ✅ State for tracking updated sections
    const [currentSections, setCurrentSections] = useState<LiturgySection[]>(sections);

    const [baseFontSize] = useState(() => {
        return defaultBaseFontSize ?? settingsManager.getSettings().baseFontSize;
    });

    const [zoomScale, setZoomScale] = useState(() => {
        return settingsManager.getSettings().zoomScale ?? 1.0;
    });

    // Chroma preparation previews its safe band and separates speakers.
    const [presentationMode, setPresentationMode] = useState<'normal' | 'chroma'>('normal');

    // Phones scroll a whole reading instead of paging it, unless an external display needs pages.
    const isMobile = useIsMobile();
    // Mirror and Chroma open extra windows through the desktop app; a browser tab has no such thing.
    const isDesktopApp = typeof window !== 'undefined' && !!window.electronAPI;
    const [languages] = useState(() => settingsManager.getSettings().languages);
    // Arabic reads right-to-left, so the finger gestures that flip a page are mirrored from the English ones.
    const [appLanguage] = useState(() => settingsManager.getSettings().language);
    const allowed = useMemo(() => allowedScripts(languages), [languages]);
    // The Agpeya stacks its three texts in one column instead of drawing columns.
    const stack = isAgpeyaRoute ? AGPEYA_STACK : undefined;

    const mainRef = useRef<HTMLElement>(null);
    const [controllerSize, setControllerSize] = useState<StageSize | null>(null);
    const [fontRevision, setFontRevision] = useState(0);
    const [cursor, setCursor] = useState<{ key: string; anchor?: Pick<PageRow, 'ordinal' | 'offset'>; last?: boolean }>();
    const effectiveFontSize = Math.round(baseFontSize * zoomScale);

    // ✅ Sync currentSections with sections prop when it changes
    useEffect(() => {
        setCurrentSections(sections);
    }, [sections]);

    /**
     * ✅ Update sections when a new slide is inserted
     */
    const updateSectionsWithNewSlide = useCallback((newSlide: Slide, newDeck: Slide[]) => {
        const sectionCode = newSlide.section_code;

        // Find the section in current sections
        const sectionIndex = currentSections.findIndex(s => s.code === sectionCode);

        if (sectionIndex === -1) {
            // Section doesn't exist, create a new one
            const newSection: LiturgySection = {
                id: sectionCode,
                code: sectionCode,
                name_ar: newSlide.section_name || sectionCode,
                has_alternatives: false,
                readings: [{
                    id: 1,
                    title_ar: newSlide.title || newSlide.section_name || '',
                    intonation: newSlide.intonation || null,
                    conclusion: newSlide.conclusion || null,
                    has_coptic: newSlide.has_coptic || false,
                    lines: newSlide.lines || [],
                    style: 1,
                }]
            };

            setCurrentSections(prev => [...prev, newSection]);
            return;
        }

        // Add the slide to the existing section
        setCurrentSections(prev => {
            const updated = [...prev];
            const section = updated[sectionIndex];

            // If section has alternatives, convert to regular readings
            if (section.has_alternatives) {
                const newReading = {
                    id: 1,
                    title_ar: newSlide.title || newSlide.section_name || '',
                    intonation: newSlide.intonation || null,
                    conclusion: newSlide.conclusion || null,
                    has_coptic: newSlide.has_coptic || false,
                    lines: newSlide.lines || [],
                    style: 1,
                };

                updated[sectionIndex] = {
                    ...section,
                    has_alternatives: false,
                    readings: [newReading],
                } as LiturgySection;
            } else {
                // Add regular reading
                const newReading = {
                    id: (section.readings?.length || 0) + 1,
                    title_ar: newSlide.title || newSlide.section_name || '',
                    intonation: newSlide.intonation || null,
                    conclusion: newSlide.conclusion || null,
                    has_coptic: newSlide.has_coptic || false,
                    lines: newSlide.lines || [],
                    style: 1,
                };

                updated[sectionIndex] = {
                    ...section,
                    readings: [...(section.readings || []), newReading],
                };
            }

            return updated;
        });
    }, [currentSections]);

    // Keep source slides stable across zoom, fullscreen and output changes. Only the controlled pages reflow.
    useLayoutEffect(() => {
        setDeck(slidesProp);
        setCurrentSlideIndex(0);
        setCursor(undefined);
    }, [slidesProp]);

    // Coming back from the hours: the mass resumes at مجداً وإكراماً, not at its first slide.
    useEffect(() => {
        if (!resumeMass || !isLiturgyRoute || deck.length === 0) return;
        const index = deck.findIndex((slide) => isMassStartSection(slide.section_name));
        if (index > 0) setCurrentSlideIndex(index);
    }, [resumeMass, isLiturgyRoute, deck]);

    useEffect(() => {
        settingsManager.saveSettings({ zoomScale });
    }, [zoomScale]);

    useEffect(() => {
        let present = true;
        const refresh = () => { if (present) setFontRevision(revision => revision + 1); };
        document.fonts?.addEventListener('loadingdone', refresh);
        void document.fonts?.load('600 32px "CS New Athanasius"', 'Ou`wou Ⲡϭⲟⲓⲥ').then(refresh, refresh);
        return () => { present = false; document.fonts?.removeEventListener('loadingdone', refresh); };
    }, []);

    const reportControllerSize = useCallback((size: StageSize) => {
        if (size.width < 1 || size.height < 1) return;
        setControllerSize(prev => prev?.width === size.width && prev.height === size.height ? prev : size);
    }, []);

    const { broadcast, broadcastStatus, stages, openMirrorWindow, openChromaWindow, closeMirrors, mirrorCount, hasMirrors } = useSync('source');
    const currentSlide = deck[currentSlideIndex];
    const activeIdx = currentSlide ? alternativeIndex(currentSlide, altPreferences) : 0;
    const alt = currentSlide?.has_alternatives ? currentSlide.alternatives?.[activeIdx] : undefined;
    const lines = alt?.lines ?? currentSlide?.lines ?? EMPTY_LINES;
    const activeKey = currentSlide ? `${currentSlide.id}::${activeIdx}` : '';
    const rows = useMemo(() => sourceRows(lines, alt ? null : currentSlide?.intonation, alt ? null : currentSlide?.conclusion), [lines, alt, currentSlide]);
    const readingFont = stageFont(effectiveFontSize, rows);
    const externalDisplays = Object.keys(stages).length;
    const scrollMode = isMobile && externalDisplays === 0;
    // Three columns on a phone need a smaller face than a projector does.
    const stageFontSize = scrollMode ? Math.max(12, Math.min(readingFont, Math.round(window.innerWidth / 20))) : readingFont;
    const layout = useMemo(() => {
        if (!controllerSize && !scrollMode) return null;
        const displays = Object.values(stages);
        const sizes: StageSize[] = controllerSize ? [controllerSize, ...displays] : displays;
        if (presentationMode === 'chroma' && !displays.some(display => display.kind === 'chroma')) {
            // Preview the same lower-fifth band before an actual Chroma window reports its geometry.
            if (controllerSize) sizes.push({ width: controllerSize.width, height: Math.floor(window.innerHeight * 0.20) });
        }
        return { rows, sizes, readingFont: stageFontSize, oneSpeaker: presentationMode === 'chroma', fontRevision, allowed, scrollMode, stack };
    }, [controllerSize, stages, rows, stageFontSize, presentationMode, fontRevision, allowed, scrollMode, stack]);
    const [measured, setMeasured] = useState<{ layout: NonNullable<typeof layout>; pages: VisiblePage[] }>();
    useLayoutEffect(() => {
        if (!layout) return;
        if (layout.scrollMode) {
            // One continuous reading: no page split, the stage itself scrolls.
            setMeasured({ layout, pages: [layout.rows.map((row, ordinal) => ({ ...row, ordinal, offset: 0 }))] });
            return;
        }
        const probe = createStageMeasure(layout.readingFont, layout.sizes, true, layout.allowed, layout.stack);
        try {
            setMeasured({ layout, pages: paginatePresentation(layout.rows, probe.fits, layout.oneSpeaker, layout.stack ?? layout.allowed) });
        } finally {
            probe.dispose();
        }
    }, [layout]);
    const pages = measured?.layout === layout ? measured?.pages : undefined;
    const pageIndex = cursor?.key === activeKey && pages
        ? (cursor.last ? pages.length - 1 : pageForAnchor(pages, cursor.anchor)) : 0;
    const visiblePage = pages?.[pageIndex];
    const pageCount = pages?.length ?? 0;

    const goToSlide = useCallback((index: number) => {
        setCursor(undefined);
        setHighlightQuery(undefined);
        setCurrentSlideIndex(index);
    }, []);
    const handleNextSlide = useCallback(() => {
        if (!pages) return;
        if (pageIndex + 1 < pages.length) {
            setCursor({ key: activeKey, anchor: pages[pageIndex + 1][0] });
        } else if (currentSlideIndex + 1 < deck.length) {
            goToSlide(currentSlideIndex + 1);
        }
    }, [pages, pageIndex, activeKey, currentSlideIndex, deck.length, goToSlide]);
    const handlePrevSlide = useCallback(() => {
        if (!pages) return;
        if (pageIndex > 0) {
            setCursor({ key: activeKey, anchor: pages[pageIndex - 1][0] });
        } else if (currentSlideIndex > 0) {
            const previous = deck[currentSlideIndex - 1];
            setCursor({ key: `${previous.id}::${alternativeIndex(previous, altPreferences)}`, last: true });
            setHighlightQuery(undefined);
            setCurrentSlideIndex(currentSlideIndex - 1);
        }
    }, [pages, pageIndex, activeKey, currentSlideIndex, deck, altPreferences]);
    const { isFullscreen, toggleFullscreen } = usePresentationNavigation(deck, currentSlideIndex, goToSlide, handleNextSlide, handlePrevSlide);

    // Touch: a horizontal swipe flips slides exactly like the arrow buttons do.
    const swipeStart = useRef<{ x: number; y: number; t: number } | null>(null);
    const onTouchStart = useCallback((event: React.TouchEvent) => {
        const touch = event.touches[0];
        swipeStart.current = touch ? { x: touch.clientX, y: touch.clientY, t: Date.now() } : null;
    }, []);
    const onTouchEnd = useCallback((event: React.TouchEvent) => {
        const start = swipeStart.current;
        swipeStart.current = null;
        const touch = event.changedTouches[0];
        if (!start || !touch) return;
        const dx = touch.clientX - start.x;
        const dy = touch.clientY - start.y;
        if (Math.abs(dx) < 56 || Math.abs(dx) < Math.abs(dy) * 1.4 || Date.now() - start.t > 900) return;
        const forward = appLanguage === 'ar' ? dx > 0 : dx < 0;
        if (forward) handleNextSlide();
        else handlePrevSlide();
    }, [appLanguage, handleNextSlide, handlePrevSlide]);

    useLayoutEffect(() => {
        window.scrollTo(0, 0);
        if (mainRef.current) mainRef.current.scrollTop = 0;
    }, [activeKey]);

    useEffect(() => {
        if (isLoadingData || (slidesProp !== deck && !deck.length)) broadcastStatus('loading');
        else if (!currentSlide) broadcastStatus('idle');
        else if (visiblePage) {
            broadcast({
                slideId: currentSlide.id,
                sectionName: currentSlide.section_name,
                activeAlternativeIndex: activeIdx,
                currentSlideIndex,
                totalSlides: deck.length,
                effectiveFontSize: stageFontSize,
                readerPageIndex: pageIndex,
                pageCount,
                visiblePage,
                displayMode: presentationMode,
            });
        }
    }, [isLoadingData, slidesProp, deck, currentSlide, activeIdx, currentSlideIndex, readingFont, pageIndex, pageCount, visiblePage, presentationMode, broadcast, broadcastStatus]);

    useEffect(() => {
        const h = (e: KeyboardEvent) => {
            if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
                e.preventDefault();
                setSearchOpen(true);
            }
            if (e.key === 'f' && (e.target as HTMLElement).tagName !== 'INPUT') {
                e.preventDefault();
                toggleFullscreen();
            }
        };
        window.addEventListener('keydown', h);
        return () => window.removeEventListener('keydown', h);
    }, [toggleFullscreen]);

    /**
     * Jumps to a specific liturgical section in the presentation deck.
     * Used by the sidebar navigation.
     */
    const jumpToSection = useCallback((code: string) => {
        const idx = deck.findIndex((s) => s.section_code === code);
        if (idx !== -1) {
            goToSlide(idx);
            setSidebarOpen(false);
        }
    }, [deck, goToSlide]);

    const handleLocalSearchResult = useCallback((slideId: string, q: string) => {
        const idx = deck.findIndex((s) => s.id === slideId);
        if (idx !== -1) {
            goToSlide(idx);
            setHighlightQuery(q);
        }
    }, [deck, goToSlide]);

    /**
     * ✅ Handle global insert from search overlay
     * Inserts a new slide after the current slide and updates sections
     */
    const handleGlobalInsert = useCallback((slide: Record<string, unknown>, q: string) => {
        const s = slide as unknown as Slide;
        const inserted: Slide = {
            ...s,
            id: `${s.id}-ins-${Date.now()}`,
        };

        setCursor(undefined);

        setDeck((d) => {
            const next = [...d];
            const insertIndex = currentSlideIndex + 1;
            next.splice(insertIndex, 0, inserted);

            // ✅ Update sections after adding the slide
            updateSectionsWithNewSlide(inserted, next);

            return next;
        });

        setHighlightQuery(q);
        setCurrentSlideIndex((i) => i + 1);
    }, [currentSlideIndex, updateSectionsWithNewSlide]);

    // ── Early return: Loading state ──
    if (isLoadingData) {
        return (
            <div className="presentation-bg flex h-screen items-center justify-center p-8" dir="rtl">
                <Head title="جاري التحميل..." />
                <div className="text-center heritage-surface rounded-2xl p-12 max-w-md">
                    <h1 className="text-2xl pres-arabic-text font-bold text-foreground">جارٍ تجهيز العرض…</h1>
                </div>
            </div>
        );
    }

    // ── Early return: Empty state ──
    if (!deck || deck.length === 0) {
        return (
            <div className="presentation-bg flex h-screen items-center justify-center p-8" dir="rtl">
                <Head title="لا توجد قراءات" />
                <div className="text-center heritage-surface rounded-2xl p-12 max-w-md">
                    <BookOpen className="h-16 w-16 text-primary/30 mx-auto mb-6" />
                    <h1 className="text-2xl pres-arabic-text font-bold mb-4 text-foreground">لا توجد قراءات مسجلة لهذا اليوم</h1>
                    <p className="text-muted-foreground mb-8">لم يتم العثور على شرائح عرض لهذا التاريخ</p>
                    <Button onClick={() => router.visit('/')} className="rounded-full px-8">
                        العودة للرئيسية
                    </Button>
                </div>
            </div>
        );
    }

    // Guard: currentSlide may be undefined during deck transitions
    if (!currentSlide) {
        return null;
    }

    // The button on a hand-off slide is the default action: Enter, Space, PageDown
    // and a presenter's clicker all do what the button does, without aiming at it.
    const activeCta = useMemo<'hours' | 'word' | null>(() => {
        if (presentationMode !== 'normal') return null;
        if (isLiturgyRoute && pageIndex === 0 && isPreparationSection(currentSlide?.section_name)) return 'hours';
        if (isAgpeyaRoute && cameFromMass && deck.length > 0
            && currentSlideIndex === deck.length - 1 && pageIndex === (pages?.length ?? 1) - 1) return 'word';
        return null;
    }, [presentationMode, isLiturgyRoute, isAgpeyaRoute, cameFromMass, currentSlide?.section_name, pageIndex, currentSlideIndex, deck.length, pages?.length]);
    useEffect(() => {
        if (!activeCta) return;
        const onKey = (event: KeyboardEvent) => {
            if (event.key !== 'Enter' && event.key !== ' ' && event.key !== 'PageDown' && event.key !== 'ArrowLeft') return;
            event.preventDefault();
            event.stopPropagation();
            if (activeCta === 'hours') openHoursBeforeMass();
            else resumeMassAtWord();
        };
        window.addEventListener('keydown', onKey, true);
        return () => window.removeEventListener('keydown', onKey, true);
    }, [activeCta, openHoursBeforeMass, resumeMassAtWord]);

    // What the phone's title box shows: the hour for the Agpeya, the section name in its place for everything else.
    const sectionIndex = currentSections.findIndex(section => section.code === currentSlide.section_code);
    const mobileTitleLabel = isAgpeyaRoute
        ? (agpeyaHours.find(hour => hour.id === agpeyaHourId)?.label ?? 'الأجبية')
        : `${sectionIndex >= 0 ? `${sectionIndex + 1}. ` : ''}${currentSlide.section_name || currentSlide.section_code}`;

    return (
        <div
            className="presentation-bg relative h-screen overflow-hidden selection:bg-primary/30 flex flex-col font-sans"
            dir="rtl"
            style={
                {
                    '--pres-font-size': `${effectiveFontSize}px`,
                } as React.CSSProperties
            }
        >
            <Head title={`عرض - ${copticDate || 'القداس'}`} />

            <PresentationHeader
                title={currentSlide.section_name}
                titleSlot={isMobile ? (
                    // On a phone the section menu (or the Agpeya hour) sits between the two buttons. The visible label
                    // wraps onto a second line instead of cutting the name short; the select under it opens the list.
                    <span className="hos-title-select-wrap">
                        <span className="hos-title-select-label" aria-hidden="true">{mobileTitleLabel}</span>
                        {isAgpeyaRoute ? (
                            <select
                                aria-label="ساعة الأجبية"
                                value={agpeyaHourId}
                                onChange={(event) => router.visit(`/presentation/agpeya?hour=${event.target.value}`)}
                                className="hos-title-select"
                            >
                                {agpeyaHours.map((hour) => (
                                    <option key={hour.id} value={hour.id}>
                                        {hour.group === 'liturgy' ? `للقداس: ${hour.label}` : hour.label}
                                    </option>
                                ))}
                            </select>
                        ) : (
                            <select
                                aria-label="فهرس الصلاة"
                                value={currentSlide.section_code}
                                onChange={event => jumpToSection(event.target.value)}
                                className="hos-title-select"
                            >
                                {currentSections.map((section, index) => (
                                    <option key={section.id} value={section.code}>
                                        {index + 1}. {section.name_ar || section.code}
                                    </option>
                                ))}
                            </select>
                        )}
                        <ChevronDown className="hos-title-select-caret" aria-hidden="true" />
                    </span>
                ) : undefined}
                hideControls={isFullscreen}
                inlineTitle={isMobile}
                startControls={
                    <div className="hos-show-meta flex min-w-0 items-center gap-2 pres-toolbar px-3 py-1.5 rounded-full">
                        {isMobile && (
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setSidebarOpen(true)}
                                title="الفهرس والبحث"
                                aria-label="الفهرس والبحث"
                                className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted"
                            >
                                <PanelRightOpen className="h-4 w-4 rtl-flip" />
                            </Button>
                        )}
                        {!isMobile && (copticDate ? (
                            <>
                                <span className="text-sm font-bold text-primary truncate">{copticDate}</span>
                                <span className="hos-show-season text-xs text-muted-foreground truncate">{seasonLabel}</span>
                            </>
                        ) : (
                            <span className="text-sm font-bold text-primary truncate">القداس الإلهي</span>
                        ))}
                    </div>
                }
                endControls={
                    <div className="hos-show-tools flex items-center gap-1 pres-toolbar px-2 py-1.5 rounded-full">
                        {/* On a phone the index panel already holds the search, so the header keeps no search button. */}
                        {!isMobile && (
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={() => setSearchOpen(true)}
                                title="بحث (Ctrl+K)"
                                className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted"
                            >
                                <Search className="h-4 w-4" />
                            </Button>
                        )}
                        {/* Preparing the display belongs to the desktop app; a phone reads, it does not present. */}
                        {!isMobile && (
                            <div
                                className="relative flex items-center bg-muted/60 p-1 rounded-full border shadow-inner h-9 overflow-hidden"
                                role="radiogroup"
                                aria-label="نمط التجهيز والتقسيم"
                            >
                                <div
                                    className={cn(
                                        "absolute top-1 bottom-1 w-[calc(50%-4px)] bg-background rounded-full shadow-sm border transition-transform duration-300 ease-out pointer-events-none",
                                        presentationMode === 'normal' ? "translate-x-0" : "-translate-x-[calc(100%+4px)]"
                                    )}
                                />

                                <button
                                    role="radio"
                                    aria-checked={presentationMode === 'normal'}
                                    onClick={() => setPresentationMode('normal')}
                                    className={cn(
                                        "relative z-10 flex-1 flex items-center justify-center gap-1.5 px-2 h-full text-xs font-bold rounded-full transition-colors outline-none",
                                        presentationMode === 'normal' ? "text-primary" : "text-muted-foreground hover:text-foreground"
                                    )}
                                    title="نمط عادي"
                                >
                                    <TvMinimalPlay className="h-4 w-4" />
                                </button>

                                <button
                                    role="radio"
                                    aria-checked={presentationMode === 'chroma'}
                                    onClick={() => setPresentationMode('chroma')}
                                    className={cn(
                                        "relative z-10 flex-1 flex items-center justify-center gap-1.5 px-2 h-full text-xs font-bold rounded-full transition-colors outline-none",
                                        presentationMode === 'chroma' ? "text-primary" : "text-muted-foreground hover:text-foreground"
                                    )}
                                    title="بث مباشر (Chroma)"
                                >
                                    <Tv className="h-4 w-4" />
                                </button>
                            </div>
                        )}

                        {/* Mirror and Chroma need extra windows the browser does not have. */}
                        {!isMobile && isDesktopApp && (<>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={hasMirrors ? closeMirrors : openMirrorWindow}
                                title={hasMirrors ? 'إغلاق الشاشات الملحقة' : 'فتح شاشة عرض ملحقة'}
                                className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted relative"
                            >
                                {hasMirrors ? <MonitorX className="h-4 w-4" /> : <Monitor className="h-4 w-4" />}
                                {mirrorCount > 0 && (
                                    <span className="absolute -top-0.5 -right-0.5 h-4 w-4 bg-primary text-primary-foreground text-[10px] flex items-center justify-center rounded-full font-bold">
                                        {mirrorCount}
                                    </span>
                                )}
                            </Button>
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={openChromaWindow}
                                title="فتح شاشة كروما (بث مباشر)"
                                className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted relative"
                            >
                                <Tv className="h-4 w-4" />
                            </Button>
                        </>)}
                        {!isMobile && (
                            <Button
                                variant="ghost"
                                size="icon"
                                onClick={toggleFullscreen}
                                title="ملء الشاشة (F)"
                                className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted"
                            >
                                {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
                            </Button>
                        )}
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 gap-1.5 text-muted-foreground hover:text-foreground hover:bg-muted"
                            onClick={() => router.visit('/')}
                        >
                            <LogOut className="h-4 w-4 rtl-flip" />
                            <span className="hidden sm:inline">الخروج</span>
                        </Button>
                    </div>
                }
            />

            <PresentationSidebar
                isOpen={sidebarOpen}
                setIsOpen={setSidebarOpen}
                sections={currentSections}
                currentSlideCode={currentSlide.section_code}
                onJumpToSection={jumpToSection}
                onSearch={() => { setSidebarOpen(false); setSearchOpen(true); }}
                hideToggle={isMobile}
                extras={
                    <>
                        {isPsalmodyRoute && (
                            <div className="hos-psalmody-selects">
                                <select
                                    aria-label="نوع التسبحة"
                                    value={psalmodyRite}
                                    onChange={(event) => router.visit(
                                        `/presentation/psalmody?rite=${event.target.value}&day=${psalmodyDay}&month=${psalmodyMonth}&dom=${psalmodyDayOfMonth}`
                                    )}
                                >
                                    <option value="annual">سنوي</option>
                                    <option value="kiahk">كيهك</option>
                                </select>
                                <select
                                    aria-label="يوم التسبحة"
                                    value={String(psalmodyDay)}
                                    onChange={(event) => router.visit(
                                        `/presentation/psalmody?rite=${psalmodyRite}&day=${event.target.value}&month=${psalmodyMonth}&dom=${psalmodyDayOfMonth}`
                                    )}
                                >
                                    {PSALMODY_DAY_LABELS.map((label, index) => (
                                        <option key={label} value={index}>{label}</option>
                                    ))}
                                </select>
                            </div>
                        )}
                        {isIncenseRoute && (
                            <div className="hos-psalmody-selects">
                                <select
                                    aria-label="عشية أو باكر"
                                    value={incenseKind}
                                    onChange={(event) => router.visit(`/presentation/incense?kind=${event.target.value}`)}
                                >
                                    <option value="vespers">عشية</option>
                                    <option value="matins">باكر</option>
                                </select>
                                <select
                                    aria-label="الخدمة"
                                    value={incenseServiceId}
                                    onChange={(event) => router.visit(
                                        `/presentation/incense?kind=${incenseKind}${event.target.value ? `&service=${event.target.value}` : ''}`
                                    )}
                                >
                                    <option value="">المطابق لطقس اليوم</option>
                                    {incenseServices
                                        .filter((service) => service.kind === incenseKind)
                                        .map((service) => (
                                            <option key={service.id} value={service.id}>{service.label}</option>
                                        ))}
                                </select>
                            </div>
                        )}
                    </>
                }
            />

            <SearchOverlay
                open={searchOpen}
                onOpenChange={setSearchOpen}
                onLocalResult={handleLocalSearchResult}
                onGlobalInsert={handleGlobalInsert}
                slides={deck}
            />

            <main
                ref={mainRef}
                className={`relative flex min-h-0 flex-1 flex-col pb-20 ${scrollMode ? 'overflow-y-auto overscroll-contain' : 'overflow-hidden'}`}
                onTouchStart={onTouchStart}
                onTouchEnd={onTouchEnd}
            >
                <PresentationStage page={visiblePage} fontSize={stageFontSize} onSize={reportControllerSize} highlightQuery={highlightQuery} roleBadges allowedScripts={allowed} scroll={scrollMode} stack={stack} />
                {currentSlide.has_alternatives && currentSlide.alternatives && (
                    <div className="fixed bottom-2 left-16 z-40">
                        <AlternativeSwitcher section={{
                            id: currentSlide.id,
                            section_code: currentSlide.section_code,
                            section_name: currentSlide.section_name,
                            has_alternatives: true,
                            active_index: activeIdx,
                            alternatives: currentSlide.alternatives,
                        } satisfies SlideAlternativeSection}
                        onSelect={index => {
                            const partKey = currentSlide.section_code || currentSlide.id;
                            setAltPreferences(prev => {
                                const picked = { ...prev, [partKey]: index };
                                return carryAnaphora(deck, currentSlideIndex, picked);
                            });
                        }} />
                    </div>
                )}
            </main>

            {/* ── Pager: one arrow on each edge, nothing between them ── */}
            <div className="pointer-events-none fixed inset-y-0 start-0 z-30 flex items-center ps-1 sm:ps-2">
                <Button
                    size="icon"
                    variant="ghost"
                    className={`hos-pager pointer-events-auto h-9 w-9 rounded-full pres-nav-controls text-foreground hover:bg-muted disabled:opacity-30 md:h-12 md:w-12 ${isFullscreen ? 'opacity-0 hover:opacity-100' : ''}`}
                    onClick={handleNextSlide}
                    disabled={!pages || (currentSlideIndex === deck.length - 1 && pageIndex === pages.length - 1)}
                    aria-label="الشريحة التالية"
                >
                    <ChevronRight className="h-6 w-6 md:h-7 md:w-7" />
                </Button>
            </div>
            <div className="pointer-events-none fixed inset-y-0 end-0 z-30 flex items-center pe-1 sm:pe-2">
                <Button
                    size="icon"
                    variant="ghost"
                    className={`hos-pager pointer-events-auto h-9 w-9 rounded-full pres-nav-controls text-foreground hover:bg-muted disabled:opacity-30 md:h-12 md:w-12 ${isFullscreen ? 'opacity-0 hover:opacity-100' : ''}`}
                    onClick={handlePrevSlide}
                    disabled={!pages || (currentSlideIndex === 0 && pageIndex === 0)}
                    aria-label="الشريحة السابقة"
                >
                    <ChevronLeft className="h-6 w-6 md:h-7 md:w-7" />
                </Button>
            </div>

            {/* The two hand-offs between incense and the mass stay at the foot of the page. */}
            {((isIncenseRoute && currentSlideIndex === deck.length - 1 && pageIndex === (pages?.length ?? 1) - 1)
                || (isLiturgyRoute && currentSlideIndex === 0 && pageIndex === 0)
                || (isLiturgyRoute && isPreparationSection(currentSlide.section_name) && pageIndex === 0)
                || (isAgpeyaRoute && cameFromMass && currentSlideIndex === deck.length - 1 && pageIndex === (pages?.length ?? 1) - 1)) && (
                <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center pb-4">
                    <div className="pointer-events-auto flex items-center gap-2 rounded-full pres-nav-controls px-3 py-1.5">
                        {isIncenseRoute && currentSlideIndex === deck.length - 1 && pageIndex === (pages?.length ?? 1) - 1 && (
                            <Button
                                variant="ghost"
                                className="h-10 gap-1.5 rounded-full px-3 text-sm font-bold text-primary hover:bg-primary/10 md:h-11"
                                onClick={continueToLiturgy}
                                title="كمّل للقداس من أوله"
                            >
                                <span>كمّل للقداس</span>
                                <ChevronLeft className="h-5 w-5 rtl:rotate-0" />
                            </Button>
                        )}
                        {presentationMode === 'normal' && isLiturgyRoute && isPreparationSection(currentSlide.section_name) && pageIndex === 0 && (
                            <Button
                                className="h-12 gap-2 rounded-full bg-primary px-6 text-base font-bold text-primary-foreground shadow-lg hover:bg-primary/90 md:h-14 md:px-8 md:text-lg"
                                onClick={openHoursBeforeMass}
                                title="صلوات السواعي لهذا اليوم"
                            >
                                <span>صلوات السواعي</span>
                                <ChevronLeft className="h-5 w-5 md:h-6 md:w-6" />
                            </Button>
                        )}
                        {presentationMode === 'normal' && isAgpeyaRoute && cameFromMass && currentSlideIndex === deck.length - 1 && pageIndex === (pages?.length ?? 1) - 1 && (
                            <Button
                                className="h-12 gap-2 rounded-full bg-[#C9A34E] px-6 text-base font-bold text-[#4A2418] shadow-lg hover:bg-[#C9A34E]/90 md:h-14 md:px-8 md:text-lg"
                                onClick={resumeMassAtWord}
                                title="يبدأ القداس من مجداً وإكراماً"
                            >
                                <span>قداس الكلمة</span>
                                <ChevronLeft className="h-5 w-5 md:h-6 md:w-6" />
                            </Button>
                        )}
                        {isLiturgyRoute && currentSlideIndex === 0 && pageIndex === 0 && (
                            <Button
                                variant="ghost"
                                className="h-10 gap-1.5 rounded-full px-3 text-sm font-bold text-muted-foreground hover:bg-muted md:h-11"
                                onClick={backToMatins}
                                title="ارجع لرفع بخور باكر"
                            >
                                <ChevronRight className="h-5 w-5 rtl:rotate-0" />
                                <span>ارجع لباكر</span>
                            </Button>
                        )}
                    </div>
                </div>
            )}

            {/* ── Floating Zoom Controls (desktop only; a phone reads at the size that fits its columns) ── */}
            <div
                className={`fixed bottom-4 left-4 z-40 ${isMobile ? 'hidden' : 'flex'} flex-col gap-2 pointer-events-auto transition-all duration-500 ${isFullscreen ? 'opacity-0 hover:opacity-100' : 'opacity-100'
                    }`}
            >
                <Button
                    size="icon"
                    variant="secondary"
                    className="h-10 w-10 rounded-full shadow-lg opacity-80 hover:opacity-100"
                    onClick={() => setZoomScale((z) => Math.min(ZOOM_MAX, Math.round((z + ZOOM_STEP) * 100) / 100))}
                    title="تكبير العرض"
                >
                    <Plus className="h-5 w-5" />
                </Button>
                <Button
                    size="icon"
                    variant="secondary"
                    className="h-10 w-10 rounded-full shadow-lg opacity-80 hover:opacity-100"
                    onClick={() => setZoomScale((z) => Math.max(ZOOM_MIN, Math.round((z - ZOOM_STEP) * 100) / 100))}
                    title="تصغير العرض"
                >
                    <Minus className="h-5 w-5" />
                </Button>
                <Button
                    size="icon"
                    variant="secondary"
                    className="h-10 w-10 rounded-full shadow-lg opacity-80 hover:opacity-100"
                    onClick={() => setZoomScale(1)}
                    title="إعادة ضبط التكبير"
                >
                    <RotateCcw className="h-5 w-5" />
                </Button>
            </div>
        </div>
    );
}
