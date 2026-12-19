import { useEffect, useState } from 'react';
import { Head } from '@/lib/router';
import { useSync } from '@/hooks/useSync';
import { PresentationStage } from '@/components/PresentationStage';
import { settingsManager } from '@/services/settingsService';
import { chromaColors } from '@/core/presentation/chromaBackground';

const iconUrl = `${import.meta.env.BASE_URL}icon.png`;

export default function ChromaMirror() {
    const { state, sourceStatus, reportStage } = useSync('receiver', 'chroma');
    const [background, setBackground] = useState(() => settingsManager.getSettings().chromaBackground);
    useEffect(() => {
        const syncBackground = () => setBackground(settingsManager.getSettings().chromaBackground);
        const fullscreen = () => {
            if (!document.fullscreenElement) void document.documentElement.requestFullscreen?.().catch(() => {});
        };
        window.addEventListener('storage', syncBackground);
        window.addEventListener('focus', syncBackground);
        document.addEventListener('click', fullscreen, { once: true });
        fullscreen();
        return () => {
            window.removeEventListener('storage', syncBackground);
            window.removeEventListener('focus', syncBackground);
            document.removeEventListener('click', fullscreen);
        };
    }, []);
    return (
        <div dir="rtl" className="hos-chroma-root relative h-screen w-screen overflow-hidden select-none"
            data-background={background} style={{ backgroundColor: chromaColors[background], cursor: 'none' }}>
            <Head title="Chroma Mode | Hos Erof" />
            <div className="hos-chroma-brand">
                <img src={iconUrl} width={44} height={44} className="object-contain" alt="" draggable={false} />
                <span>هوس إيروف</span>
            </div>
            <div className="hos-chroma-band">
                <PresentationStage page={state?.visiblePage} fontSize={state?.effectiveFontSize ?? 31} onSize={reportStage} alignBottom roleBadges />
            </div>
            {!state && <div className="absolute inset-x-0 top-[46%] px-6 text-center">
                <p className="hos-display-status pres-arabic-text text-xl font-semibold" role="status">
                    {sourceStatus === 'loading' ? 'جارٍ تجهيز العرض…' : 'في انتظار بدء العرض من شاشة التحكم'}
                </p>
            </div>}
        </div>
    );
}
