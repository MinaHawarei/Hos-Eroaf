import { Suspense, lazy } from 'react';
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DayProvider } from '@/contexts/DayContext';
import Dashboard from '@/pages/Dashboard';

/**
 * Home ships with the app because it is what opens. Everything else is fetched
 * when it is opened, so a phone shows the app immediately instead of waiting for
 * the mass, the agpeya and the content manager to arrive first.
 */
const PresentationPage = lazy(() => import('@/pages/PresentationPage'));
const ContentManager = lazy(() => import('@/pages/ContentManager'));
const ContentStudio = lazy(() => import('@/pages/ContentStudio'));
const Settings = lazy(() => import('@/pages/Settings'));
const Appearance = lazy(() => import('@/pages/settings/Appearance'));
const Reader = lazy(() => import('@/pages/Reader'));
const MirrorComponent = lazy(() => import('@/pages/MirrorComponent'));
const ChromaMirror = lazy(() => import('@/pages/ChromaMirror'));

/** What the app shows while a screen's own code is on its way. */
function RouteLoading() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-background" dir="rtl">
      <div className="flex flex-col items-center gap-3">
        <span className="h-9 w-9 animate-pulse rounded-[10px] bg-primary/70" />
        <p className="text-sm text-muted-foreground">جارٍ التحميل…</p>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <HashRouter>
      <DayProvider>
        <Suspense fallback={<RouteLoading />}>
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/presentation/liturgy" element={<PresentationPage />} />
            <Route path="/presentation/psalmody" element={<PresentationPage />} />
            <Route path="/presentation/agpeya" element={<PresentationPage />} />
            <Route path="/presentation/incense" element={<PresentationPage />} />
            <Route path="/presentation/lectionary/:dayKey" element={<PresentationPage />} />
            <Route path="/presentation/:dayKey" element={<PresentationPage />} />
            <Route path="/presentation/mirror" element={<MirrorComponent />} />
            <Route path="/presentation/croma" element={<ChromaMirror />} />
            <Route path="/studio" element={<ContentStudio />} />
            <Route path="/admin/content" element={<ContentManager />} />
            <Route path="/admin/content/:category/:filename" element={<ContentManager />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/settings/appearance" element={<Appearance />} />
            <Route path="/reader" element={<Reader />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </DayProvider>
    </HashRouter>
  );
}
