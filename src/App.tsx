import { HashRouter, Routes, Route, Navigate } from 'react-router-dom';
import { DayProvider } from '@/contexts/DayContext';
import Dashboard from '@/pages/Dashboard';
import PresentationPage from '@/pages/PresentationPage';
import ContentManager from '@/pages/ContentManager';
import Settings from '@/pages/Settings';
import Appearance from '@/pages/settings/Appearance';
import Reader from '@/pages/Reader';
import MirrorComponent from '@/pages/MirrorComponent';
import ChromaMirror from '@/pages/ChromaMirror';
import ContentFamilyPage from '@/pages/ContentFamilyPage';

export default function App() {
  return (
    <DayProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/presentation/liturgy" element={<PresentationPage />} />
          <Route path="/presentation/sequence/:sequenceId" element={<PresentationPage />} />
          <Route path="/presentation/unit/:unitId" element={<PresentationPage />} />
          <Route path="/content/:family" element={<ContentFamilyPage />} />
          <Route path="/presentation/lectionary/:dayKey" element={<PresentationPage />} />
          <Route path="/presentation/:dayKey" element={<PresentationPage />} />
          <Route path="/presentation/mirror" element={<MirrorComponent />} />
          <Route path="/presentation/croma" element={<ChromaMirror />} />
          <Route path="/admin/content" element={<ContentManager />} />
          <Route path="/admin/content/:category/:filename" element={<ContentManager />} />
          <Route path="/settings" element={<Settings />} />
          <Route path="/settings/appearance" element={<Appearance />} />
          <Route path="/reader" element={<Reader />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
    </DayProvider>
  );
}
