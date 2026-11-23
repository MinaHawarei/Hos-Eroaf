import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
import './index.css';
import { initializeTheme } from './composables/useAppearance';

// Fonts
import '@fontsource/amiri';
import '@fontsource/cairo';
import '@fontsource/noto-sans-coptic';

// Initialize theme preference on load
initializeTheme();

const rootElement = document.getElementById('root');
if (rootElement) {
  createRoot(rootElement).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>
  );
}
