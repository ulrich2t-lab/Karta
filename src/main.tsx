import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App.tsx';
import './index.css';

// Register the offline-ready service worker so Karta opens without mobile data / Wi-Fi after first visit.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  registerSW({
    immediate: true,
    onRegisterError() {
      // Ignore registration errors in restricted preview sandboxes
    },
  });
}

createRoot(document.getElementById('root')!).render(<App />);
