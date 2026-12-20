import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import {ErrorBoundary} from './components/ErrorBoundary.tsx';
import '@fontsource-variable/inter';
import '@fontsource-variable/inter/wght-italic.css';
import './index.css';

const PRELOAD_RELOAD_KEY = 'sipram_preload_reload_ts';

if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    try {
      const last = Number(sessionStorage.getItem(PRELOAD_RELOAD_KEY) || '0');
      const now = Date.now();
      if (now - last > 15_000) {
        sessionStorage.setItem(PRELOAD_RELOAD_KEY, String(now));
        window.location.reload();
      }
    } catch {
      window.location.reload();
    }
  });

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => {
      navigator.serviceWorker
        .register('/sw.js')
        .catch((error) => {
          console.warn('Service worker registration error:', error);
        });
    });
  }
}

const rootEl = document.getElementById('root');
if (rootEl) {
  createRoot(rootEl).render(
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  );
}
