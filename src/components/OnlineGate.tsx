import React, { useCallback, useEffect, useRef, useState } from 'react';
import { QrCode, RefreshCw, WifiOff } from 'lucide-react';

interface OnlineGateProps {
  children: React.ReactNode;
  bypass?: boolean;
  onOpenScanner?: () => void;
}

type ConnectionState = 'checking' | 'online' | 'offline';

const PROBE_INTERVAL_MS = 15000;
const PROBE_TIMEOUT_MS = 4500;

async function fetchWithTimeout(url: string): Promise<Response> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), PROBE_TIMEOUT_MS);
  try {
    return await fetch(url, {
      method: 'GET',
      cache: 'no-store',
      headers: {
        'Cache-Control': 'no-cache',
        Pragma: 'no-cache',
      },
      signal: controller.signal,
    });
  } finally {
    window.clearTimeout(timer);
  }
}

async function probeInternetConnection(): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return false;
  }

  try {
    const res = await fetchWithTimeout(`/api/ping?t=${Date.now()}`);
    if (res.ok) {
      const data = (await res.json()) as { ok?: boolean };
      return data.ok === true;
    }
    // If the server answered with 404/5xx (e.g. cold serverless function), confirm live reachability
    // via an uncached static JSON manifest fetch; captive portals return HTML so JSON check fails.
    const fallbackRes = await fetchWithTimeout(`/manifest.webmanifest?t=${Date.now()}`);
    if (!fallbackRes.ok) return false;
    const manifest = (await fallbackRes.json()) as { name?: string };
    return typeof manifest.name === 'string' && manifest.name.length > 0;
  } catch {
    return false;
  }
}

export const OnlineGate: React.FC<OnlineGateProps> = ({
  children,
  bypass = false,
  onOpenScanner,
}) => {
  const [status, setStatus] = useState<ConnectionState>('checking');
  const [retrying, setRetrying] = useState(false);
  const [lastAttemptFailed, setLastAttemptFailed] = useState(false);
  const inFlightRef = useRef(false);

  const checkNow = useCallback(async (isManualRetry = false) => {
    if (inFlightRef.current) return;
    inFlightRef.current = true;
    if (isManualRetry) {
      setRetrying(true);
      setLastAttemptFailed(false);
    }

    try {
      const ok = await probeInternetConnection();
      setStatus(ok ? 'online' : 'offline');
      if (isManualRetry && !ok) {
        setLastAttemptFailed(true);
      }
    } finally {
      inFlightRef.current = false;
      if (isManualRetry) {
        setRetrying(false);
      }
    }
  }, []);

  useEffect(() => {
    void checkNow(false);

    const handleOffline = () => {
      setStatus('offline');
      setLastAttemptFailed(false);
    };

    const handleOnline = () => {
      void checkNow(false);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkNow(false);
      }
    };

    const intervalId = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkNow(false);
      }
    }, PROBE_INTERVAL_MS);

    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    window.addEventListener('focus', handleOnline);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('focus', handleOnline);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [checkNow]);

  const isLocked = !bypass && status !== 'online';

  return (
    <>
      <div
        className={isLocked ? 'hidden' : 'contents'}
        aria-hidden={isLocked}
      >
        {children}
      </div>

      {!bypass && status === 'checking' && (
        <div
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#0F0E12] px-6 text-center text-[#FAF6EE]"
          role="status"
          aria-live="polite"
        >
          <div className="mb-5 inline-flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D9A441]/40 bg-[#17151D] font-serif text-2xl font-bold text-[#F2CE7A] shadow-lg">
            K
          </div>
          <p className="font-serif text-lg font-semibold text-[#FAF6EE]">Karta Services</p>
          <div className="mt-4 flex items-center gap-2 text-xs text-[#E6BE68]">
            <RefreshCw className="h-3.5 w-3.5 animate-spin" />
            <span>Vérification de la connexion internet...</span>
          </div>
        </div>
      )}

      {!bypass && status === 'offline' && (
        <div
          className="fixed inset-0 z-[9999] flex flex-col items-center justify-center bg-[#0F0E12] px-6 text-center text-[#FAF6EE]"
          role="alertdialog"
          aria-modal="true"
          aria-labelledby="karta-online-required-title"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#D9A441]/35 bg-[#17151D] p-8 shadow-2xl">
            <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-[#D9A441]/40 bg-[#0F0E12] text-[#F2CE7A]">
              <WifiOff className="h-8 w-8" />
            </div>

            <h1
              id="karta-online-required-title"
              className="font-serif text-2xl font-bold tracking-tight text-[#FAF6EE]"
            >
              Connexion Internet requise
            </h1>

            <p className="mt-3 text-sm leading-relaxed text-[#FAF6EE]/85">
              Karta Services fonctionne uniquement et strictement avec une connexion internet active
              (forfait mobile ou Wi-Fi).
            </p>

            <p className="mt-2 text-xs leading-relaxed text-[#E6BE68]/85">
              {onOpenScanner
                ? 'Activez vos données mobiles ou reconnectez-vous pour accéder à tout Karta, ou ouvrez votre scanner QR Pro hors connexion.'
                : 'Le scanner QR hors connexion et les tickets QR sont réservés aux comptes payants (Pro). Activez internet pour accéder à Karta.'}
            </p>

            {lastAttemptFailed && (
              <p className="mt-4 rounded-lg border border-red-500/35 bg-red-950/40 px-3 py-2 text-xs font-medium text-red-200">
                Aucune connexion internet active détectée. Réessayez après réactivation du réseau.
              </p>
            )}

            <button
              type="button"
              disabled={retrying}
              onClick={() => {
                void checkNow(true);
              }}
              className="mt-6 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#D9A441] via-[#E7B75A] to-[#F2CE7A] px-5 text-sm font-bold text-[#0F0E12] transition hover:brightness-105 disabled:opacity-60"
            >
              <RefreshCw className={`h-4 w-4 ${retrying ? 'animate-spin' : ''}`} />
              {retrying ? 'Vérification...' : 'Vérifier la connexion'}
            </button>

            {onOpenScanner && (
              <button
                type="button"
                onClick={onOpenScanner}
                className="mt-3 inline-flex min-h-[46px] w-full items-center justify-center gap-2 rounded-xl border border-[#D9A441]/50 bg-[#0F0E12] px-5 text-sm font-semibold text-[#F2CE7A] transition hover:bg-[#D9A441]/10"
              >
                <QrCode className="h-4 w-4" />
                Ouvrir le scanner QR (hors connexion)
              </button>
            )}
          </div>
        </div>
      )}
    </>
  );
};
