import { useEffect } from 'react';
import { Head } from '@/lib/router';
import { useSync } from '@/hooks/useSync';
import { PresentationStage } from '@/components/PresentationStage';

export default function MirrorComponent() {
    const { state, sourceStatus, reportStage } = useSync('receiver', 'mirror');
    useEffect(() => {
        const fullscreen = () => {
            if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
        };
        fullscreen();
        document.addEventListener('click', fullscreen, { once: true });
        return () => document.removeEventListener('click', fullscreen);
    }, []);
    return (
        <div className="presentation-bg relative flex h-screen w-screen flex-col overflow-hidden select-none" dir="rtl" style={{ cursor: 'none' }}>
            <Head title="Mirror View | Hos Erof" />
            <header className="flex shrink-0 flex-col items-center px-5 pt-5" aria-hidden={!state} style={{ visibility: state ? undefined : 'hidden' }}>
                <div className="slide-section-header pres-section-header-scale mb-3 text-center">
                    <span className="ornament" aria-hidden="true" />
                    <span>{state?.sectionName || 'العرض'}</span>
                    <span className="ornament" aria-hidden="true" />
                </div>
                <div className="ornamental-rule mb-3"><span className="ornament-diamond" /></div>
            </header>
            <div className="flex min-h-0 flex-1 flex-col pb-5">
                <PresentationStage page={state?.visiblePage} fontSize={state?.effectiveFontSize ?? 31} onSize={reportStage} />
            </div>
            {!state && <div className="absolute inset-0 flex items-center justify-center p-6 text-center">
                <p className="hos-display-status pres-arabic-text text-xl font-semibold text-foreground" role="status">
                    {sourceStatus === 'loading' ? 'جارٍ تجهيز العرض…' : 'في انتظار بدء العرض من شاشة التحكم'}
                </p>
            </div>}
        </div>
    );
}
