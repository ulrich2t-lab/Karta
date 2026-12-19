import React from 'react';
import { Download } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall.ts';

export const PWAInstallButton: React.FC = () => {
  const { isInstallable, isInstalled, install } = usePWAInstall();
  if (isInstalled || !isInstallable) return null;

  return (
    <button
      type="button"
      onClick={() => {
        void install();
      }}
      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-50"
      title="Installer Karta Services"
    >
      <Download className="h-3.5 w-3.5" />
      <span className="hidden sm:inline">Installer</span>
    </button>
  );
};
