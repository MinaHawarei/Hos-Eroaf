import React, { useState, useEffect, useCallback, useLayoutEffect, useRef, useMemo } from 'react';
import { useParams, useLocation } from 'react-router-dom';
import { loadLectionaryPresentation, loadLiturgyPresentation, PresentationData } from '@/services/presentationDataLoader';
import { Head, router } from '@/lib/router';
import { usePresentationNavigation } from '@/hooks/usePresentationNavigation';
import { useSync } from '@/hooks/useSync';
import { SplitViewReader, SplitViewReaderRef, Line } from '@/components/SplitViewReader';
import { paginateSlideLines } from '@/utils/paginateSlideLines';
import { intonationBarReservePx } from '@/utils/presentationLayout';
import { PresentationSidebar } from '@/components/PresentationSidebar';
import { SearchOverlay } from '@/components/SearchOverlay';
import { Button } from '@/components/ui/button';
import { splitLargeSlides, SplitResult } from '@/utils/splitLargeSlides';
import { TextPaginator } from '@/utils/TextPaginator';
import { cn } from '@/lib/utils';
import {
    Search,
    Maximize,
    Minimize,
    ChevronLeft,
    ChevronRight,
    Monitor,
    MonitorX,
    LogOut,
    BookOpen,
    Plus,
    Minus,
    RotateCcw,
    Loader2,
    Tv,
    TvMinimalPlay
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
    lines?: any[];
    /** Column width ratios used when this slide was measured — the render must use the same ones */
    columnRatios?: number[];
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

/**
 * Splits a slide into multiple slides if it contains lines from more than one speaker.
 * Used in chroma mode to ensure each resulting slide shows only one speaker group.
 */
function splitBySpeaker(slide: Slide): Slide[] {
    if (!slide.lines || slide.lines.length === 0) return [slide];

    const speakers = [...new Set(slide.lines.map((l: any) => l.speaker ?? '__none__'))];
    if (speakers.length <= 1) return [slide]; // single speaker — no split needed

    // Group lines by speaker, preserving order
    const groups: { speaker: string | undefined; lines: any[] }[] = [];
    let currentSpeaker: string | undefined = undefined;
    let currentGroup: any[] = [];

    for (const line of slide.lines) {
        const sp = line.speaker;
        if (sp !== currentSpeaker && currentGroup.length > 0) {
            groups.push({ speaker: currentSpeaker, lines: currentGroup });
            currentGroup = [];
        }
        currentSpeaker = sp;
        currentGroup.push(line);
    }
    if (currentGroup.length > 0) {
        groups.push({ speaker: currentSpeaker, lines: currentGroup });
    }

    return groups.map((g, i) => ({
        ...slide,
        id: `${slide.id}_sp${i}`,
        lines: g.lines,
        intonation: i === 0 ? slide.intonation : null,
        conclusion: i === groups.length - 1 ? slide.conclusion : null,
    }));
}

export default function PresentationPage(props: Partial<PresentationPageProps>) {
    const { dayKey: routeDayKey } = useParams<{ dayKey?: string }>();
    const location = useLocation();
    const searchParams = new URLSearchParams(location.search);
    const seasonQuery = searchParams.get('season') || undefined;
    const isLiturgyRoute = location.pathname.includes('/liturgy');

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
                if (isLiturgyRoute) {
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
    }, [props.slides, routeDayKey, isLiturgyRoute, seasonQuery, props.dayKey]);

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
    const [isSplitting, setIsSplitting] = useState(true);
    const [splitInfo, setSplitInfo] = useState<SplitResult | null>(null);
    // Pages for every deck slide (and each alternative), computed up front at
    // presentation preparation time so no slide re-paginates lazily mid-show.
    const [slidePages, setSlidePages] = useState<Record<string, Line[][]>>({});
    const [altPreferences, setAltPreferences] = useState<Record<string, number>>({});

    // ✅ State for tracking updated sections
    const [currentSections, setCurrentSections] = useState<LiturgySection[]>(sections);

    const [baseFontSize] = useState(() => {
        return defaultBaseFontSize ?? settingsManager.getSettings().baseFontSize;
    });

    const [zoomScale, setZoomScale] = useState(() => {
        return settingsManager.getSettings().zoomScale ?? 1.0;
    });

    // Presentation mode (affects slide segmentation height)
    const [presentationMode, setPresentationMode] = useState<'normal' | 'chroma'>('normal');

    // Track current slide ID for index restoration after deck rebuild
    const currentSlideIdRef = useRef<string | null>(null);

    const readerRef = React.useRef<SplitViewReaderRef>(null);
    const readerSlotRef = useRef<HTMLDivElement>(null);

    const mainRef = useRef<HTMLElement>(null);
    const [readerSlotHeight, setReaderSlotHeight] = useState(400);
    // Navigation and state synchronization metadata
    const [readerNav, setReaderNav] = useState({
        isFirstPage: true,
        isLastPage: true,
        pageIndex: 0,
        pageCount: 1,
    });

    // Font size calculation including the user-controlled zoom scale
    const effectiveFontSize = Math.round(baseFontSize * zoomScale);

    /**
     * Calculate the actual available height for the SplitViewReader.
     * readerSlotRef is attached to the content-only div (below header),
     * so no deductions are needed.
     */
    const effectiveReaderHeight = Math.max(200, readerSlotHeight);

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

    // Token identifying the latest split run; a stale async run must not
    // overwrite the deck of a newer run (the re-split after the real slot
    // measurement races the first split that used the height fallback).
    const splitRunIdRef = useRef(0);

    const processAndSplitSlides = useCallback(async () => {
        if (!slidesProp || slidesProp.length === 0) {
            setDeck([]);
            setIsSplitting(false);
            return;
        }

        const runId = ++splitRunIdRef.current;
        setIsSplitting(true);

        try {
            // Must match the real reader content width: main has px-10 (40px)
            // below md and md:px-16 (64px) at md+, and the reader itself adds
            // px-8 (32px) / md:px-10 (40px) — total horizontal padding is
            // 144px / 208px. The old value (innerWidth - 64) measured a width
            // wider than the reader, so slides that 'fit' here overflowed the
            // reader and got re-paginated lazily when they appeared on screen.
            const horizontalPadding = typeof window !== 'undefined' && window.innerWidth >= 768 ? 208 : 144;
            const containerWidth = typeof window !== 'undefined'
                ? Math.max(280, window.innerWidth - horizontalPadding)
                : 960;

            const paginator = new TextPaginator(
                'slide-content-enter',
                effectiveFontSize,
                containerWidth
            );
            paginator.setContentWidth(containerWidth);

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
                splitOverflowRow: (a: string, b: string, c: string, t: boolean, m: number) =>
                    paginator.splitOverflowRow(a, b, c, t, m),
            };

            // Read height directly from DOM at call time — avoids stale state on first render
            const slotEl = readerSlotRef.current;
            const measuredHeight = slotEl
                ? Math.floor(slotEl.getBoundingClientRect().height)
                : Math.floor(window.innerHeight * 0.75);
            let availableHeight = Math.max(300, measuredHeight);
            if (presentationMode === 'chroma') {
                // Ensure text block does not exceed 20% of the viewport height as per strict broadcast requirements
                const chromaConstraint = typeof window !== 'undefined'
                    ? Math.max(120, window.innerHeight * 0.20)
                    : 120;
                availableHeight = Math.min(availableHeight, chromaConstraint);
            }

            console.log(`Chroma mode: using ${availableHeight}px (${Math.round(window.innerHeight * 0.20)}px = 20% of ${window.innerHeight}px viewport)`);


            const result = await splitLargeSlides(
                slidesProp,
                availableHeight,
                effectiveFontSize,
                containerWidth,
                measureAdapter
            );

            // In chroma mode, apply a second pass: split slides by speaker
            if (presentationMode === 'chroma') {
                const chromaSplit: Slide[] = [];
                for (const slide of result.slides) {
                    const subSlides = splitBySpeaker(slide);
                    chromaSplit.push(...subSlides);
                }
                result.slides = chromaSplit;
                result.totalSplitSlides = chromaSplit.length;
            }

            // Pre-paginate every slide (and every alternative) with the exact
            // reader pipeline, so the show never paginates lazily mid-show.
            const prePages: Record<string, Line[][]> = {};
            for (const slide of result.slides) {
                // Slides with an intonation bar (first page) or conclusion bar
                // (last page) reserve that bar's height from the page budget.
                const barReserve = (slide.intonation || slide.conclusion) ? intonationBarReservePx() : 0;
                if (slide.has_alternatives && slide.alternatives) {
                    slide.alternatives.forEach((alt, altIdx) => {
                        if (alt?.lines && alt.lines.length > 0) {
                            prePages[`${slide.id}::${altIdx}`] = paginateSlideLines(
                                alt.lines,
                                alt.has_coptic ?? false,
                                availableHeight,
                                effectiveFontSize,
                                containerWidth,
                                slide.columnRatios,
                                barReserve
                            );
                        }
                    });
                } else if (slide.lines && slide.lines.length > 0) {
                    prePages[slide.id] = paginateSlideLines(
                        slide.lines,
                        slide.has_coptic ?? false,
                        availableHeight,
                        effectiveFontSize,
                        containerWidth,
                        slide.columnRatios,
                        barReserve
                    );
                }
            }
            paginator.cleanup();
            if (runId !== splitRunIdRef.current) return; // a newer split superseded this one

            setSlidePages(prePages);
            setDeck(result.slides);
            setSplitInfo(result);

            // Log segmentation results for debugging/optimisation
            if (result.totalSplitSlides > result.totalOriginalSlides) {
                console.log(
                    `Slides segmented: ${result.totalOriginalSlides} → ${result.totalSplitSlides} slides ` +
                    `(+${result.totalSplitSlides - result.totalOriginalSlides} new segments generated)`
                );
            }
        } catch (error) {
            if (runId === splitRunIdRef.current) {
                console.error('خطأ في تقسيم الشرائح:', error);
                setDeck(slidesProp);
            }
        } finally {
            if (runId === splitRunIdRef.current) {
                setIsSplitting(false);
            }
        }
    }, [slidesProp, effectiveFontSize, presentationMode]);

    useEffect(() => {
        processAndSplitSlides();
    }, [processAndSplitSlides]);

    // Re-split once webfonts finish loading: the Coptic font (CS New
    // Athanasius, font-display: swap) is wider/narrower than the fallback
    // serif, so rows measured before it loads get wrong wrap points (measured
    // two lines where the render fits one) and every page under-fills. The
    // run token inside processAndSplitSlides makes this extra pass safe.
    useEffect(() => {
        if (typeof document === 'undefined' || !document.fonts?.ready) return;
        let cancelled = false;
        document.fonts.ready.then(() => {
            if (!cancelled) processAndSplitSlides();
        });
        return () => { cancelled = true; };
    }, [processAndSplitSlides]);

    // Re-split whenever the measured slot height changes materially. The old
    // one-shot effect fired at mount (initial state 400 > 200) before the
    // ResizeObserver ever measured, so the deck stayed split for the
    // innerHeight*0.75 fallback (810px at 1080p) instead of the real slot
    // height (970px) — every page left ~160px unused at the bottom.
    const lastSplitHeightRef = useRef(0);
    useEffect(() => {
        if (!readerSlotHeight || readerSlotHeight <= 0) return;
        if (!readerSlotRef.current) return; // slot not mounted yet; the callback ref will retrigger
        if (Math.abs(readerSlotHeight - lastSplitHeightRef.current) < 8) return;
        lastSplitHeightRef.current = readerSlotHeight;
        processAndSplitSlides();
    }, [readerSlotHeight, processAndSplitSlides]);

    // Restore slide index after deck rebuild (fixes zoom reset bug)
    useEffect(() => {
        if (!deck || deck.length === 0) return;
        const savedId = currentSlideIdRef.current;
        if (!savedId) {
            // First load — start at 0
            setCurrentSlideIndex(0);
            currentSlideIdRef.current = deck[0]?.id ?? null;
            return;
        }
        // Try to find the same slide (or closest match by section_code prefix)
        const exactIdx = deck.findIndex(s => s.id === savedId);
        if (exactIdx !== -1) {
            setCurrentSlideIndex(exactIdx);
            return;
        }
        // Fallback: find slide with same section_code prefix
        const prefix = savedId.split('-').slice(0, 2).join('-');
        const prefixIdx = deck.findIndex(s => s.id.startsWith(prefix));
        if (prefixIdx !== -1) {
            setCurrentSlideIndex(prev => Math.min(prev, deck.length - 1));
            return;
        }
        // Last resort: clamp to valid range
        setCurrentSlideIndex(prev => Math.min(prev, deck.length - 1));
    }, [deck]);

    useEffect(() => {
        settingsManager.saveSettings({ zoomScale });
    }, [zoomScale]);

    // Callback ref on the reader slot: fires exactly when the element mounts
    // or unmounts (the slot only renders once loading/splitting finishes), so
    // unlike a mount-time effect it never misses the element. Measures the
    // slot and keeps a ResizeObserver on it.
    const slotObserverRef = useRef<ResizeObserver | null>(null);
    const slotCallbackRef = useCallback((el: HTMLDivElement | null) => {
        (readerSlotRef as React.MutableRefObject<HTMLDivElement | null>).current = el;
        slotObserverRef.current?.disconnect();
        slotObserverRef.current = null;
        if (!el || typeof ResizeObserver === 'undefined') return;
        const ro = new ResizeObserver((entries) => {
            const h = entries[0]?.contentRect.height;
            if (h && h > 0) {
                setReaderSlotHeight(Math.floor(h));
            }
        });
        ro.observe(el);
        slotObserverRef.current = ro;
        const h = Math.floor(el.getBoundingClientRect().height);
        if (h > 0) setReaderSlotHeight(h);
    }, []);

    const resetScrollPositions = useCallback(() => {
        window.scrollTo(0, 0);
        document.documentElement.scrollTop = 0;
        document.body.scrollTop = 0;
        if (mainRef.current) {
            mainRef.current.scrollTop = 0;
            mainRef.current.scrollLeft = 0;
        }
    }, []);

    useLayoutEffect(() => {
        resetScrollPositions();
    }, [currentSlideIndex, deck, resetScrollPositions]);

    const handleNextSlide = useCallback(() => {
        if (readerRef.current?.nextPage()) {
            return;
        }
        setCurrentSlideIndex((prev) => {
            if (prev < deck.length - 1) {
                return prev + 1;
            }
            return prev;
        });
    }, [deck.length]);

    const handlePrevSlide = useCallback(() => {
        if (readerRef.current?.prevPage()) {
            return;
        }
        setCurrentSlideIndex((prev) => {
            if (prev > 0) {
                return prev - 1;
            }
            return prev;
        });
    }, []);

    const { isFullscreen, toggleFullscreen } = usePresentationNavigation(
        deck,
        currentSlideIndex,
        setCurrentSlideIndex,
        handleNextSlide,
        handlePrevSlide
    );

    const { broadcast, openMirrorWindow, openChromaWindow, closeMirrors, mirrorCount, hasMirrors } =
        useSync('source');

    const currentSlide = useMemo(() => deck?.[currentSlideIndex], [deck, currentSlideIndex]);

    // Keep the ref in sync with current slide
    useEffect(() => {
        if (currentSlide?.id) {
            currentSlideIdRef.current = currentSlide.id;
        }
    }, [currentSlide?.id]);

    useEffect(() => {
        setHighlightQuery(undefined);
        setReaderNav({ isFirstPage: true, isLastPage: true, pageIndex: 0, pageCount: 1 });
    }, [currentSlideIndex]);

    useEffect(() => {
        if (currentSlide) {
            const signature = currentSlide.alternatives?.map((a: any) => a.label).join('|') || '';
            const activeAlternativeIndex = altPreferences[signature] ?? currentSlide.active_index ?? 0;

            broadcast({
                slideId: currentSlide.id,
                currentSlide: currentSlide,
                activeAlternativeIndex: activeAlternativeIndex,
                currentSlideIndex: currentSlideIndex,
                totalSlides: deck.length,
                copticDate,
                seasonLabel,
                effectiveFontSize,
                readerPageIndex: readerNav.pageIndex,
                displayMode: presentationMode,
            });
        }
    }, [currentSlideIndex, currentSlide, copticDate, seasonLabel, deck.length, effectiveFontSize, readerNav.pageIndex, broadcast, altPreferences, presentationMode]);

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
            setCurrentSlideIndex(idx);
            setSidebarOpen(false);
        }
    }, [deck]);

    const handleLocalSearchResult = useCallback((slideId: string, q: string) => {
        const idx = deck.findIndex((s) => s.id === slideId);
        if (idx !== -1) {
            setHighlightQuery(q);
            setCurrentSlideIndex(idx);
        }
    }, [deck]);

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

        currentSlideIdRef.current = inserted.id;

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
    if (isLoadingData || isSplitting) {
        return (
            <div className="presentation-bg flex h-screen items-center justify-center p-8" dir="rtl">
                <Head title="جاري التحميل..." />
                <div className="text-center heritage-surface rounded-2xl p-12 max-w-md">
                    <Loader2 className="h-16 w-16 text-primary/30 mx-auto mb-6 animate-spin" />
                    <h1 className="text-2xl pres-arabic-text font-bold mb-4 text-foreground">جاري تجهيز العرض</h1>
                    <p className="text-muted-foreground">يتم تقسيم الشرائح الكبيرة لتحسين العرض...</p>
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

            {/* ── Toolbar ── */}
            <div
                className={`fixed top-0 left-0 right-15 z-30 p-3 md:p-4 transition-all duration-500 ${isFullscreen ? 'opacity-0 hover:opacity-100' : ''}`}
            >
                <div className="max-w-screen-xl mx-auto flex items-center justify-between">
                    <div className="flex items-center gap-3 pres-toolbar px-4 py-2 rounded-full">
                        <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 gap-1.5 text-muted-foreground hover:text-foreground hover:bg-muted"
                            onClick={() => router.visit('/')}
                        >
                            <LogOut className="h-4 w-4 rtl-flip" />
                            <span className="hidden sm:inline">الخروج</span>
                        </Button>
                        <div className="w-px h-4 bg-border" />
                        {copticDate ? (
                            <>
                                <span className="text-sm md:text-base font-bold text-primary hidden sm:inline-block">
                                    {copticDate}
                                </span>
                                <span className="text-xs text-muted-foreground hidden md:inline-block">{seasonLabel}</span>
                            </>
                        ) : (
                            <span className="text-sm font-bold text-primary">القداس الإلهي</span>
                        )}
                    </div>

                    <div className="flex items-center gap-1.5 pres-toolbar px-2 py-1.5 rounded-full">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setSearchOpen(true)}
                            title="بحث (Ctrl+K)"
                            className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted"
                        >
                            <Search className="h-4 w-4" />
                        </Button>
                        {/* Mode Segmented Control */}
                        <div
                            className="relative flex items-center bg-muted/60 p-1 rounded-full border shadow-inner h-9 overflow-hidden"
                            role="radiogroup"
                            aria-label="نمط التجهيز والتقسيم"
                        >
                            {/* Animated Background Pill */}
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
                                    "relative z-10 flex-1 flex items-center justify-center gap-1.5 px-3 h-full text-xs font-bold rounded-full transition-colors outline-none",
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
                                    "relative z-10 flex-1 flex items-center justify-center gap-1.5 px-3 h-full text-xs font-bold rounded-full transition-colors outline-none",
                                    presentationMode === 'chroma' ? "text-primary" : "text-muted-foreground hover:text-foreground"
                                )}
                                title="بث مباشر (Chroma)"
                            >
                                <Tv className="h-4 w-4" />
                            </button>
                        </div>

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
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={toggleFullscreen}
                            title="ملء الشاشة (F)"
                            className="h-9 w-9 text-muted-foreground hover:text-foreground hover:bg-muted"
                        >
                            {isFullscreen ? <Minimize className="h-4 w-4" /> : <Maximize className="h-4 w-4" />}
                        </Button>
                    </div>
                </div>
            </div>

            <PresentationSidebar
                isOpen={sidebarOpen}
                setIsOpen={setSidebarOpen}
                sections={currentSections}
                currentSlideCode={currentSlide.section_code}
                onJumpToSection={jumpToSection}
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
                className="flex min-h-0 flex-1 flex-col items-stretch justify-start overflow-hidden px-10 pt-3 pb-24 md:px-16 md:pt-4 md:pb-24"
            >
                <div className="pres-slide-column flex min-h-0 w-full max-w-none flex-1 flex-col justify-start">

                    {/*
                     * ── Slide Header ──
                     * هذا الـ div بيتقاس ارتفاعه بـ ResizeObserver
                     * وبيتخصم من effectiveReaderHeight قبل ما يتبعت للـ SplitViewReader
                     */}
                    <div className="flex w-full flex-shrink-0 flex-col items-center">
                        <div className="slide-section-header pres-section-header-scale mb-3 text-center md:mb-4">
                            <span className="ornament" aria-hidden="true" />
                            <span>{currentSlide.section_name}</span>
                            <span className="ornament" aria-hidden="true" />
                        </div>
                        <div className="ornamental-rule mb-3 md:mb-4">
                            <span className="ornament-diamond" />
                        </div>
                    </div>

                    {/*
                     * ── Reader Slot ──
                     * Measures the total available height for the viewport.
                     * SplitViewReader receives effectiveReaderHeight, which accounts for the header.
                     */}
                    <div
                        ref={slotCallbackRef}
                        style={{ transition: 'opacity 0.15s ease' }}
                        className="flex min-h-0 w-full flex-1 flex-col justify-center overflow-hidden"
                    >
                        {currentSlide.has_alternatives && currentSlide.alternatives ? (() => {
                            const signature = currentSlide.alternatives.map(a => a.label).join('|');
                            const activeIdx = altPreferences[signature] ?? currentSlide.active_index ?? 0;
                            const activeAlt = currentSlide.alternatives[activeIdx];
                            const slideAsSection: SlideAlternativeSection = {
                                id: currentSlide.id,
                                section_code: currentSlide.section_code,
                                section_name: currentSlide.section_name,
                                has_alternatives: true,
                                active_index: activeIdx,
                                alternatives: currentSlide.alternatives,
                            };
                            return (
                                <>
                                    <SplitViewReader
                                        key={`${currentSlide.id}-alt-${activeIdx}`}
                                        ref={readerRef}
                                        lines={activeAlt?.lines ?? []}
                                        hasCoptic={activeAlt?.has_coptic ?? false}
                                        precomputedPages={slidePages[`${currentSlide.id}::${activeIdx}`] ?? null}
                                        justified={true}
                                        className="flex min-h-0 w-full min-w-0 flex-1 flex-col justify-center"
                                        maxContentHeight={effectiveReaderHeight}
                                        fontSizePx={effectiveFontSize}
                                        highlightQuery={highlightQuery}
                                        onPaginationMetaChange={setReaderNav}
                                    />
                                    <div className="fixed bottom-2 left-16 z-40">
                                        <AlternativeSwitcher
                                            section={slideAsSection}
                                            onSelect={(index) => {
                                                setAltPreferences((prev) => ({
                                                    ...prev,
                                                    [signature]: index,
                                                }));
                                            }}
                                        />
                                    </div>
                                </>
                            );
                        })() : (
                            <SplitViewReader
                                key={currentSlide.id}
                                ref={readerRef}
                                lines={currentSlide.lines ?? []}
                                hasCoptic={currentSlide.has_coptic ?? false}
                                columnRatios={currentSlide.columnRatios ?? null}
                                precomputedPages={slidePages[currentSlide.id] ?? null}
                                justified={true}
                                className="flex min-h-0 w-full min-w-0 flex-1 flex-col justify-center"
                                maxContentHeight={effectiveReaderHeight}
                                fontSizePx={effectiveFontSize}
                                highlightQuery={highlightQuery}
                                intonation={currentSlide.intonation}
                                conclusion={currentSlide.conclusion}
                                onPaginationMetaChange={setReaderNav}
                            />
                        )}
                    </div>
                </div>
            </main>

            {/* ── Floating Navigation Controls ── */}
            <div
                className="fixed bottom-0 left-0 right-0 z-30 flex h-24 items-end justify-center pb-6 pointer-events-none"
            >
                <div
                    className={`flex items-center gap-3 pointer-events-auto pres-nav-controls rounded-full px-4 py-2 transition-all duration-500 ${isFullscreen ? 'opacity-0 hover:opacity-100' : 'opacity-100'
                        }`}
                >
                    <Button
                        size="icon"
                        variant="ghost"
                        className="h-10 w-10 md:h-12 md:w-12 rounded-full hover:bg-muted disabled:opacity-30 text-foreground"
                        onClick={handleNextSlide}
                        disabled={currentSlideIndex === deck.length - 1 && readerNav.isLastPage}
                        aria-label="الشريحة التالية"
                    >
                        <ChevronRight className="h-6 w-6 md:h-7 md:w-7" />
                    </Button>
                    <span className="flex items-center px-3 md:px-4 font-mono text-base md:text-lg text-muted-foreground select-none whitespace-nowrap">
                        <span>{deck.length}</span>
                        <span className="mx-1.5 text-border">/</span>
                        <span className="text-foreground font-bold">{currentSlideIndex + 1}</span>
                    </span>
                    <Button
                        size="icon"
                        variant="ghost"
                        className="h-10 w-10 md:h-12 md:w-12 rounded-full hover:bg-muted disabled:opacity-30 text-foreground"
                        onClick={handlePrevSlide}
                        disabled={currentSlideIndex === 0 && readerNav.isFirstPage}
                        aria-label="الشريحة السابقة"
                    >
                        <ChevronLeft className="h-6 w-6 md:h-7 md:w-7" />
                    </Button>
                </div>
            </div>

            {/* ── Floating Zoom Controls ── */}
            <div
                className={`fixed bottom-4 left-4 z-40 flex flex-col gap-2 pointer-events-auto transition-all duration-500 ${isFullscreen ? 'opacity-0 hover:opacity-100' : 'opacity-100'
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
