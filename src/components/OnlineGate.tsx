import React, { useEffect, useState } from 'react';
import { QrCode, WifiOff, X } from 'lucide-react';

interface OnlineGateProps {
  children: React.ReactNode;
  bypass?: boolean;
  onOpenScanner?: () => void;
}

export const OnlineGate: React.FC<OnlineGateProps> = ({
  children,
  bypass = false,
  onOpenScanner,
}) => {
  const [isOffline, setIsOffline] = useState<boolean>(() =>
    typeof navigator !== 'undefined' ? navigator.onLine === false : false
  );
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const handleOffline = () => {
      setIsOffline(true);
      setDismissed(false);
    };
    const handleOnline = () => {
      setIsOffline(false);
      setDismissed(false);
    };

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  return (
    <>
      {children}

      {!bypass && isOffline && !dismissed && (
        <div
          className="fixed bottom-20 left-3 right-3 z-40 mx-auto flex max-w-md items-center gap-2.5 rounded-xl border border-[#D9A441]/50 bg-[#0F0E12]/95 px-3.5 py-2.5 text-xs text-[#FAF6EE] shadow-xl backdrop-blur-md md:bottom-4 md:left-4 md:right-auto md:mx-0"
          role="status"
          aria-live="polite"
        >
          <WifiOff className="h-4 w-4 shrink-0 text-[#F2CE7A]" />
          <div className="min-w-0 flex-1 leading-snug">
            <div className="font-bold text-[#F2CE7A]">Mode hors connexion actif</div>
            <div className="text-[11px] text-[#FAF6EE]/80">
              Création, édition et exports fonctionnent sans forfait. Synchro, IA et paiements reprendront dès le retour du réseau.
            </div>
          </div>
          {onOpenScanner && (
            <button
              type="button"
              onClick={onOpenScanner}
              className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-[#D9A441] px-2.5 py-1.5 text-[11px] font-bold text-[#0F0E12]"
              title="Ouvrir le scanner QR"
            >
              <QrCode className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Scanner</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label="Fermer le bandeau hors connexion"
            className="shrink-0 rounded-md p-1 text-stone-400 hover:text-white"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </>
  );
};
