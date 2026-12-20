import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import { OnlineGate } from './components/OnlineGate.tsx';
import './index.css';

// Purge any previously registered service worker and offline caches so Karta stays strictly online-only.
if (typeof window !== 'undefined') {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        registrations.forEach((registration) => {
          void registration.unregister();
        });
      })
      .catch(() => {
        // Ignore browser restrictions
      });
  }
  if ('caches' in window) {
    window.caches
      .keys()
      .then((keys) => {
        keys.forEach((key) => {
          void window.caches.delete(key);
        });
      })
      .catch(() => {
        // Ignore browser restrictions
      });
  }
}

createRoot(document.getElementById('root')!).render(
  <OnlineGate>
    <App />
  </OnlineGate>
);
