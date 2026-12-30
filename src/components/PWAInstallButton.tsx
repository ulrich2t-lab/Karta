import React, { useState } from 'react';
import { Download, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) return null;

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={() => {
          void install();
        }}
        className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-50"
        title="Installer Karta Services pour l’ouvrir même sans internet"
      >
        <Download className="h-3.5 w-3.5" />
        <span className="hidden sm:inline">Installer</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-50"
          title="Ajouter sur l’écran d’accueil (iPhone / iPad)"
        >
          <Download className="h-3.5 w-3.5" />
          <span className="hidden sm:inline">Installer</span>
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm">
            <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-6 text-[#0F0E12] shadow-2xl">
              <div className="flex items-start justify-between gap-3">
                <h3 className="font-serif text-lg font-bold">
                  Installer sur iPhone / iPad
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Fermer"
                  className="rounded-lg p-1 text-stone-400 hover:text-stone-700"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-stone-700">
                <li>
                  1. Appuyez sur le bouton <strong>Partager</strong> en bas de Safari.
                </li>
                <li>
                  2. Faites défiler puis choisissez <strong>Sur l’écran d’accueil</strong>.
                </li>
                <li>
                  3. Appuyez sur <strong>Ajouter</strong> : Karta s’ouvrira ensuite même sans forfait internet.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 min-h-[42px] w-full rounded-xl bg-[#0F0E12] text-xs font-bold text-[#F2CE7A]"
              >
                Compris
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};
