import HosLayout from '@/layouts/HosLayout';
import {
  BookOpen,
  Calendar,
  Clock,
  Music4,
  Search,
  Sparkles,
  Sun,
  Flame,
  FileMusic,
} from 'lucide-react';
import { useMemo, useEffect, useState, useCallback, useRef } from 'react';
import { DateSelector } from '@/components/DateSelector';
import { router } from '@/lib/router';
import { useDayContext } from '@/contexts/DayContext';
import { SearchOverlay } from '@/components/SearchOverlay';
import { ServiceCard, FeatureCard } from '@/components/ui/service-card';
import { useLocation } from 'react-router-dom';
import { getDashboardDataForDate } from '@/services/dashboardService';

type Props = {
  copticDate: {
    day: number;
    month: string;
    year: number;
    formatted: string;
  };
  gregorianDate: string;
  gregorianDateISO: string;
  season: string;
  seasonLabel: string;
  dayKey: string;
  dayName: string;
};

export default function Dashboard(props: Partial<Props>) {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  const dayParam = searchParams.get('day') || searchParams.get('date');
  const resolvedData = useMemo(() => getDashboardDataForDate(dayParam), [dayParam]);

  const copticDate = props.copticDate || resolvedData.copticDate;
  const gregorianDate = props.gregorianDate || resolvedData.gregorianDate;
  const gregorianDateISO = props.gregorianDateISO || resolvedData.gregorianDateISO;
  const season = props.season || resolvedData.season;
  const seasonLabel = props.seasonLabel || resolvedData.seasonLabel;
  const dayKey = props.dayKey || resolvedData.dayKey;
  const dayName = props.dayName || resolvedData.dayName;
  const { setDateContext, changeDate } = useDayContext();

  // التسبحة: كيهك في شهر كيهك، ودفنار اليوم القبطي يُختار من نفس الرابط.
  const psalmodyRite = copticDate.month === 'كيهك' ? 'kiahk' : 'annual';
  const psalmodyWeekday = new Date(gregorianDateISO).getDay();
  const psalmodyHref = `/presentation/psalmody?rite=${psalmodyRite}&day=${psalmodyWeekday}`
    + `&month=${Math.min(13, Math.floor((resolvedData.copticDayIndex - 1) / 30) + 1)}&dom=${copticDate.day}`;

  // State for search overlays
  const [lectionarySearchOpen, setLectionarySearchOpen] = useState(false);
  const [liturgySearchOpen, setLiturgySearchOpen] = useState(false);

  // ✅ استخدام useRef لتتبع ما إذا تم تحديث السياق بالفعل
  const contextUpdatedRef = useRef(false);

  /**
   * ✅ Handle search result from Dashboard
   * When a user selects a result from the search overlay in Dashboard,
   * navigate to the Presentation page with the selected dayKey.
   */
  const handleDashboardSearchResult = useCallback((slide: Record<string, unknown>) => {
    const slideId = (slide.id as string) || '';
    const dayKeyFromSlide = (slide.day_key as string) || '';

    if (dayKeyFromSlide) {
      router.visit(`/presentation/lectionary/${dayKeyFromSlide}?season=${season}`);
      setLectionarySearchOpen(false);
      setLiturgySearchOpen(false);
      return;
    }

    const match = slideId.match(/^(lectionary|synaxarium)-([a-zA-Z0-9_]+)/);
    if (match) {
      router.visit(`/presentation/lectionary/${match[2]}?season=${season}`);
      setLectionarySearchOpen(false);
      setLiturgySearchOpen(false);
      return;
    }

    const possibleDayKey =
      (slide.day_key as string) ||
      (slide.dayKey as string) ||
      (slide.date_key as string) ||
      (slide.key as string);

    if (possibleDayKey) {
      router.visit(`/presentation/lectionary/${possibleDayKey}?season=${season}`);
      setLectionarySearchOpen(false);
      setLiturgySearchOpen(false);
    }
  }, [season]);

  const handleLocalResult = useCallback((slideId: string) => {
    const match = slideId.match(/^(lectionary|synaxarium)-([a-zA-Z0-9_]+)/);
    if (match) {
      router.visit(`/presentation/lectionary/${match[2]}?season=${season}`);
      setLectionarySearchOpen(false);
      setLiturgySearchOpen(false);
    }
  }, [season]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault();
        setLectionarySearchOpen(true);
      }

      if ((e.ctrlKey || e.metaKey) && e.shiftKey && e.key === 'K') {
        e.preventDefault();
        setLiturgySearchOpen(true);
      }

      if (e.key === 'f' && (e.target as HTMLElement).tagName !== 'INPUT') {
        e.preventDefault();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // ✅ Update day context - مع منع التحديثات المتكررة
  useEffect(() => {
    if (contextUpdatedRef.current) {
      return;
    }

    setDateContext(
      gregorianDateISO,
      copticDate.formatted,
      season,
      []
    );

    contextUpdatedRef.current = true;

    const timeout = setTimeout(() => {
      contextUpdatedRef.current = false;
    }, 100);

    return () => clearTimeout(timeout);
  }, [gregorianDateISO, copticDate.formatted, season, setDateContext]);

  const navigateToLectionary = useCallback(() => {
    router.visit(`/presentation/lectionary/${dayKey}?season=${season}`);
  }, [dayKey, season]);

  const navigateToLiturgy = useCallback(() => {
    const params = new URLSearchParams({
      season: season,
      dayKey: dayKey,
      dayName: dayName
    });
    router.visit(`/presentation/liturgy?${params.toString()}`);
  }, [dayKey, season, dayName]);

  return (
    <HosLayout title="قراءات اليوم">
      <SearchOverlay
        open={lectionarySearchOpen}
        onOpenChange={setLectionarySearchOpen}
        onGlobalInsert={handleDashboardSearchResult}
        onLocalResult={handleLocalResult}
        searchType="lectionary"
      />

      <SearchOverlay
        open={liturgySearchOpen}
        onOpenChange={setLiturgySearchOpen}
        onGlobalInsert={handleDashboardSearchResult}
        onLocalResult={handleLocalResult}
        searchType="liturgy"
      />

      <div className="page-wrap space-y-6">
        {/* اليوم */}
        <section className="hero-band">
          <div className="flex flex-wrap items-start justify-between gap-6">
            <div className="min-w-0">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-primary/30 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary">
                <Sparkles className="h-3 w-3" />
                {seasonLabel}
              </span>

              <h1 className="mt-2.5 font-serif text-[30px] font-bold leading-tight text-foreground sm:text-[40px]">
                {copticDate.formatted}
              </h1>

              <div className="mt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
                <span>{gregorianDate}</span>
              </div>

              <div className="mt-4">
                <DateSelector
                  key={gregorianDateISO}
                  currentDate={gregorianDateISO}
                  onDateChange={changeDate}
                />
              </div>
            </div>

            <div className="flex w-full flex-col gap-2 sm:w-[210px]">
              <button type="button" onClick={navigateToLiturgy} className="btn-heritage">
                <BookOpen className="h-4 w-4" />
                عرض القداس
              </button>
              <button type="button" onClick={navigateToLectionary} className="btn-heritage-outline">
                <Calendar className="h-4 w-4" />
                القطمارس
              </button>
              <button
                type="button"
                onClick={() => setLectionarySearchOpen(true)}
                className="inline-flex items-center justify-center gap-2 rounded-[12px] px-4 py-2.5 text-sm font-semibold text-muted-foreground transition-colors hover:text-foreground"
              >
                <Search className="h-4 w-4" />
                بحث في المحتوى
              </button>
            </div>
          </div>
        </section>

        {/* بحث */}
        <button
          type="button"
          onClick={() => setLectionarySearchOpen(true)}
          className="flex w-full items-center gap-2.5 rounded-[12px] border border-border bg-card px-4 py-3 text-start text-sm text-muted-foreground shadow-sm transition-colors hover:border-primary/40"
        >
          <Search className="h-4 w-4" />
          <span className="truncate">ابحث في القداس والقطمارس والتسبحة…</span>
          <span className="ms-auto hidden shrink-0 rounded-md border border-border bg-secondary px-1.5 py-0.5 text-[11px] sm:inline">
            Ctrl K
          </span>
        </button>

        <div className="rule-label">
          <span>خدمات اليوم</span>
        </div>

        <div className="service-grid">
          <FeatureCard
            icon={<BookOpen className="h-5 w-5" />}
            title="القداس الإلهي"
            note={`من مقدمة القداس وتقديم الحمل إلى الختام — بالطقس المطابق لليوم`}
            badge="الطقس المطابق"
            cta="ابدأ العرض"
            onClick={navigateToLiturgy}
          />

          <ServiceCard
            icon={<BookOpen className="h-[18px] w-[18px]" />}
            title="القطمارس"
            note="قراءات اليوم — مزمور عشية، إنجيل باكر، البولس"
            onClick={navigateToLectionary}
          />

          <ServiceCard
            icon={<Flame className="h-[18px] w-[18px]" />}
            title="رفع بخور عشية"
            note="حسب طقس اليوم"
            href="/presentation/incense?kind=vespers"
          />

          <ServiceCard
            icon={<Sun className="h-[18px] w-[18px]" />}
            title="رفع بخور باكر"
            note="حسب طقس اليوم"
            href="/presentation/incense?kind=matins"
          />

          <ServiceCard
            icon={<Clock className="h-[18px] w-[18px]" />}
            title="الأجبية"
            note="باكر، الثالثة، السادسة، التاسعة، الغروب، النوم"
            href="/presentation/agpeya"
          />

          <ServiceCard
            icon={<Music4 className="h-[18px] w-[18px]" />}
            title="التسبحة"
            note={`${psalmodyRite === 'kiahk' ? 'تسبحة كيهك' : 'التسبحة السنوية'} — ${dayName}`}
            href={psalmodyHref}
          />

          <ServiceCard
            icon={<FileMusic className="h-[18px] w-[18px]" />}
            title="الترانيم"
            note="ترانيم اليوم من القطمارس"
            href={`/presentation/lectionary/${dayKey}?season=${season}&mode=hymns`}
          />
        </div>
      </div>
    </HosLayout>
  );
}
