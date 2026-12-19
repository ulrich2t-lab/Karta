import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  ArrowLeft,
  Camera,
  CameraOff,
  CheckCircle2,
  Download,
  RefreshCw,
  ShieldAlert,
  Upload,
} from 'lucide-react';
import {
  buildScanLogCsv,
  explainQrMismatch,
  listSavedManifests,
  loadManifestFromLocalScanner,
  loadScanState,
  saveManifestToLocalScanner,
  saveScanState,
  sha256Hex,
  type OfflineScanRecord,
  type OfflineTicketManifest,
} from '../utils/offlineScanner.ts';
import {
  decodeQrFromImage,
  diagnoseCameraError,
  openCameraStreamWithFallback,
} from '../utils/qrUtils.ts';
import { downloadBlob } from '../utils/shareUtils.ts';

interface OfflineScannerViewProps {
  initialManifest?: OfflineTicketManifest | null;
  onExit: () => void;
}

export const OfflineScannerView: React.FC<OfflineScannerViewProps> = ({
  initialManifest,
  onExit,
}) => {
  const [manifest, setManifest] = useState<OfflineTicketManifest | null>(
    () => initialManifest ?? loadManifestFromLocalScanner()
  );
  const [savedEvents, setSavedEvents] = useState<OfflineTicketManifest[]>(() =>
    listSavedManifests()
  );
  const [used, setUsed] = useState<Record<string, string>>({});
  const [log, setLog] = useState<OfflineScanRecord[]>([]);
  const [cameraOn, setCameraOn] = useState(false);
  const [facing, setFacing] = useState<'environment' | 'user'>('environment');
  const [manualCode, setManualCode] = useState('');
  const [verdict, setVerdict] = useState<{
    ok: boolean;
    title: string;
    main: string;
    sub: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number>(0);
  const detectingRef = useRef(false);
  const frameCountRef = useRef(0);
  const verdictOpenRef = useRef(false);
  const lastScanRef = useRef<{ code: string; at: number }>({ code: '', at: 0 });
  const usedRef = useRef<Record<string, string>>({});
  const logRef = useRef<OfflineScanRecord[]>([]);
  const manifestRef = useRef<OfflineTicketManifest | null>(manifest);
  const detectorRef = useRef<{
    detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
  } | null>(null);

  manifestRef.current = manifest;
  usedRef.current = used;
  logRef.current = log;
  verdictOpenRef.current = Boolean(verdict);

  useEffect(() => {
    try {
      const BD = (window as unknown as {
        BarcodeDetector?: new (opts: { formats: string[] }) => {
          detect: (src: ImageBitmapSource) => Promise<Array<{ rawValue?: string }>>;
        };
      }).BarcodeDetector;
      if (BD) detectorRef.current = new BD({ formats: ['qr_code'] });
    } catch {
      detectorRef.current = null;
    }
  }, []);

  useEffect(() => {
    if (initialManifest) {
      saveManifestToLocalScanner(initialManifest);
      setManifest(initialManifest);
      setSavedEvents(listSavedManifests());
    }
  }, [initialManifest]);

  useEffect(() => {
    if (!manifest) return;
    const saved = loadScanState(manifest.eventId);
    setUsed(saved.used);
    setLog(saved.log);
  }, [manifest?.eventId]);

  const stopCamera = () => {
    if (rafRef.current) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = 0;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((tr) => tr.stop());
      streamRef.current = null;
    }
    setCameraOn(false);
  };

  useEffect(() => {
    return () => {
      stopCamera();
    };
  }, []);

  const beep = (ok: boolean) => {
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext })
          .webkitAudioContext;
      const ctx = new AudioCtx();
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = ok ? 'sine' : 'sawtooth';
      osc.frequency.value = ok ? 880 : 210;
      gain.gain.value = 0.08;
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + (ok ? 0.16 : 0.35));
    } catch {
      // ignore audio restrictions
    }
    try {
      navigator.vibrate?.(ok ? [80] : [180, 80, 180]);
    } catch {
      // ignore
    }
  };

  const verifyCode = async (raw: string, allowSerialLookup: boolean) => {
    const activeManifest = manifestRef.current;
    if (!activeManifest) return;
    const code = raw.trim();
    if (!code) return;

    const now = Date.now();
    if (lastScanRef.current.code === code && now - lastScanRef.current.at < 1800) return;
    lastScanRef.current = { code, at: now };

    const h = await sha256Hex(code);
    let matched = activeManifest.tickets.find((t) => t.hash === h) ?? null;
    if (!matched && allowSerialLookup) {
      matched =
        activeManifest.tickets.find(
          (t) => t.serial.toUpperCase() === code.toUpperCase()
        ) ?? null;
    }

    const ts = new Date().toISOString();
    if (!matched) {
      const nextLog: OfflineScanRecord[] = [
        {
          serial: '—',
          category: 'Inconnu',
          verdict: 'invalid',
          scannedAt: ts,
          rawCode: code.slice(0, 64),
        },
        ...logRef.current,
      ];
      setLog(nextLog);
      saveScanState(activeManifest.eventId, { used: usedRef.current, log: nextLog });
      setErrorMsg(null);
      beep(false);
      setVerdict({
        ok: false,
        title: 'INVALIDE',
        main: 'Ticket non reconnu',
        sub: explainQrMismatch(code, activeManifest.eventId),
      });
      return;
    }

    if (usedRef.current[matched.serial]) {
      const prevTime = new Date(usedRef.current[matched.serial]).toLocaleTimeString();
      const nextLog: OfflineScanRecord[] = [
        {
          serial: matched.serial,
          category: matched.category,
          verdict: 'duplicate',
          scannedAt: ts,
        },
        ...logRef.current,
      ];
      setLog(nextLog);
      saveScanState(activeManifest.eventId, { used: usedRef.current, log: nextLog });
      setErrorMsg(null);
      beep(false);
      setVerdict({
        ok: false,
        title: 'DÉJÀ UTILISÉ',
        main: `${matched.serial} · ${matched.category}`,
        sub: `Déjà validé à ${prevTime}`,
      });
      return;
    }

    const nextUsed = { ...usedRef.current, [matched.serial]: ts };
    const nextLog: OfflineScanRecord[] = [
      {
        serial: matched.serial,
        category: matched.category,
        verdict: 'valid',
        scannedAt: ts,
      },
      ...logRef.current,
    ];
    setUsed(nextUsed);
    setLog(nextLog);
    saveScanState(activeManifest.eventId, { used: nextUsed, log: nextLog });
    setErrorMsg(null);
    beep(true);
    setVerdict({
      ok: true,
      title: 'VALIDE',
      main: `${matched.serial} · ${matched.category}`,
      sub: 'Entrée autorisée',
    });
  };

  const scanLoop = async () => {
    if (!streamRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;

    if (
      !verdictOpenRef.current &&
      !detectingRef.current &&
      video &&
      canvas &&
      video.readyState >= 2 &&
      video.videoWidth > 0
    ) {
      detectingRef.current = true;
      try {
        let hit: string | null = null;
        if (detectorRef.current) {
          try {
            const codes = await detectorRef.current.detect(video);
            if (codes?.[0]?.rawValue) hit = codes[0].rawValue.trim();
          } catch {
            // fallback to jsQR
          }
        }
        if (!hit) {
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            const vw = video.videoWidth;
            const vh = video.videoHeight;
            frameCountRef.current += 1;
            const isCropPass = frameCountRef.current % 2 === 0;
            const sx = isCropPass ? Math.round(vw * 0.175) : 0;
            const sy = isCropPass ? Math.round(vh * 0.175) : 0;
            const sw = isCropPass ? Math.round(vw * 0.65) : vw;
            const sh = isCropPass ? Math.round(vh * 0.65) : vh;
            const maxDim = isCropPass ? 520 : 720;
            const scale = Math.min(1, maxDim / Math.max(sw, sh));
            const dw = Math.max(1, Math.round(sw * scale));
            const dh = Math.max(1, Math.round(sh * scale));
            canvas.width = dw;
            canvas.height = dh;
            ctx.drawImage(video, sx, sy, sw, sh, 0, 0, dw, dh);
            const img = ctx.getImageData(0, 0, dw, dh);
            const found = jsQR(img.data, img.width, img.height, {
              inversionAttempts: 'attemptBoth',
            });
            if (found?.data) hit = found.data.trim();
          }
        }
        if (hit) void verifyCode(hit, false);
      } finally {
        detectingRef.current = false;
      }
    }

    rafRef.current = requestAnimationFrame(() => {
      void scanLoop();
    });
  };

  const startCamera = async (nextFacing: 'environment' | 'user' = facing) => {
    stopCamera();
    setErrorMsg(null);
    try {
      const stream = await openCameraStreamWithFallback(nextFacing);
      streamRef.current = stream;
      const video = videoRef.current;
      if (video) {
        video.setAttribute('playsinline', 'true');
        video.setAttribute('autoplay', 'true');
        video.muted = true;
        video.srcObject = stream;
        await video.play();
      }
      setFacing(nextFacing);
      setCameraOn(true);
      rafRef.current = requestAnimationFrame(() => {
        void scanLoop();
      });
    } catch (err) {
      stopCamera();
      setErrorMsg(diagnoseCameraError(err));
    }
  };

  const handleImportManifest = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const parsed = JSON.parse(await file.text()) as OfflineTicketManifest;
      if (!parsed.eventId || !Array.isArray(parsed.tickets)) {
        throw new Error('invalid');
      }
      saveManifestToLocalScanner(parsed);
      setManifest(parsed);
      setSavedEvents(listSavedManifests());
      setErrorMsg(null);
    } catch {
      setErrorMsg('Fichier manifeste JSON invalide.');
    }
    e.target.value = '';
  };

  const handleImageScan = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !canvasRef.current) return;
    setErrorMsg(null);
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = async () => {
      try {
        const hit = await decodeQrFromImage(img, canvasRef.current!);
        if (hit) {
          void verifyCode(hit, false);
        } else {
          setErrorMsg(
            'Aucun QR code détecté sur cette image. Cadrez plus près le carré blanc du QR code (à droite du ticket) puis réessayez.'
          );
        }
      } finally {
        URL.revokeObjectURL(url);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      setErrorMsg('Impossible de lire cette image.');
    };
    img.src = url;
    e.target.value = '';
  };

  const handleMergeBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !manifest) return;
    try {
      const other = JSON.parse(await file.text()) as {
        eventId?: string;
        used?: Record<string, string>;
      };
      if (other.eventId !== manifest.eventId) {
        setErrorMsg('Ce fichier appartient à un autre événement.');
      } else {
        const mergedUsed = { ...(other.used || {}), ...used };
        setUsed(mergedUsed);
        saveScanState(manifest.eventId, { used: mergedUsed, log });
        setErrorMsg(null);
      }
    } catch {
      setErrorMsg('Sauvegarde JSON invalide.');
    }
    e.target.value = '';
  };

  const validCount = Object.keys(used).length;
  const refusedCount = log.filter((r) => r.verdict !== 'valid').length;
  const totalCount = manifest?.tickets.length ?? 0;

  return (
    <div className="min-h-screen bg-[#0F0E12] text-[#FAF6EE] px-4 py-6">
      <div className="mx-auto max-w-lg space-y-4">
        <div className="flex items-center justify-between border-b border-[#D9A441]/30 pb-3">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              onExit();
            }}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-semibold hover:bg-white/10"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour
          </button>
          <span className="rounded-full border border-[#D9A441]/50 px-2.5 py-1 text-[11px] font-bold text-[#F2CE7A]">
            Mode hors connexion
          </span>
        </div>

        {savedEvents.length > 1 && (
          <div className="space-y-1">
            <label className="block text-[11px] font-semibold text-stone-400">
              Événement actif
            </label>
            <select
              value={manifest?.eventId || ''}
              onChange={(e) => {
                const found = savedEvents.find((m) => m.eventId === e.target.value);
                if (found) {
                  saveManifestToLocalScanner(found);
                  setManifest(found);
                  setErrorMsg(null);
                }
              }}
              className="min-h-[40px] w-full rounded-lg border border-white/20 bg-[#17151D] px-3 text-xs font-semibold text-white"
            >
              {savedEvents.map((ev) => (
                <option key={ev.eventId} value={ev.eventId}>
                  {ev.eventName} · {ev.eventId} ({ev.tickets.length} billets)
                </option>
              ))}
            </select>
          </div>
        )}

        {!manifest ? (
          <div className="space-y-4 rounded-2xl border border-white/15 bg-[#17151D] p-6 text-center">
            <h1 className="font-serif text-2xl font-bold text-[#F2CE7A]">
              Scanner de tickets hors ligne
            </h1>
            <p className="text-xs leading-relaxed text-stone-300">
              Importez le fichier <span className="font-mono">manifest-*.json</span> généré avec vos tickets QR pour contrôler les entrées sans connexion internet.
            </p>
            <label className="inline-flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-5 text-sm font-bold text-[#0F0E12] hover:bg-[#E7B75A]">
              <Upload className="h-4 w-4" />
              Importer un événement (.json)
              <input
                type="file"
                accept=".json"
                className="hidden"
                onChange={(e) => void handleImportManifest(e)}
              />
            </label>
          </div>
        ) : (
          <>
            <div>
              <h1 className="font-serif text-2xl font-bold text-[#FAF6EE]">
                {manifest.eventName}
              </h1>
              <p className="text-xs text-stone-400">
                {[manifest.eventDate, manifest.eventVenue, `${totalCount} billets`, `ID ${manifest.eventId}`]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div className="rounded-xl border border-white/10 bg-[#17151D] p-3 text-center">
                <div className="text-2xl font-bold text-emerald-400 tabular-nums">
                  {validCount}
                </div>
                <div className="text-[11px] text-stone-400">Validés</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#17151D] p-3 text-center">
                <div className="text-2xl font-bold text-[#F2CE7A] tabular-nums">
                  {Math.max(0, totalCount - validCount)}
                </div>
                <div className="text-[11px] text-stone-400">Restants</div>
              </div>
              <div className="rounded-xl border border-white/10 bg-[#17151D] p-3 text-center">
                <div className="text-2xl font-bold text-rose-400 tabular-nums">
                  {refusedCount}
                </div>
                <div className="text-[11px] text-stone-400">Refusés</div>
              </div>
            </div>

            <div className="relative flex aspect-square items-center justify-center overflow-hidden rounded-2xl border-2 border-[#D9A441]/50 bg-black">
              <video
                ref={videoRef}
                playsInline
                autoPlay
                muted
                className="h-full w-full object-cover"
              />
              <div className="pointer-events-none absolute h-[64%] w-[64%] rounded-xl border-2 border-[#F2CE7A]" />
              {!cameraOn && (
                <div className="absolute px-6 text-center text-xs text-stone-300">
                  Appuyez sur « Démarrer la caméra » ou « Prendre en photo le QR ».
                </div>
              )}
            </div>

            {errorMsg && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                {errorMsg}
              </div>
            )}

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => (cameraOn ? stopCamera() : void startCamera())}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-3 text-xs font-bold text-[#0F0E12] hover:bg-[#E7B75A]"
              >
                {cameraOn ? <CameraOff className="h-4 w-4" /> : <Camera className="h-4 w-4" />}
                {cameraOn ? 'Arrêter la caméra' : 'Démarrer la caméra'}
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = facing === 'environment' ? 'user' : 'environment';
                  if (cameraOn) void startCamera(next);
                  else setFacing(next);
                }}
                className="inline-flex min-h-[46px] items-center justify-center gap-2 rounded-lg border border-white/20 bg-[#17151D] px-3 text-xs font-bold hover:bg-white/10"
              >
                <RefreshCw className="h-4 w-4" />
                Changer caméra
              </button>
            </div>

            <label className="flex min-h-[46px] w-full cursor-pointer items-center justify-center gap-2 rounded-lg border border-[#D9A441]/60 bg-[#D9A441]/15 px-4 text-xs font-bold text-[#F2CE7A] hover:bg-[#D9A441]/25">
              <Camera className="h-4 w-4" />
              Prendre en photo le QR (caméra native)
              <input
                type="file"
                accept="image/*"
                capture="environment"
                className="hidden"
                onChange={handleImageScan}
              />
            </label>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const val = manualCode;
                setManualCode('');
                void verifyCode(val, true);
              }}
              className="flex gap-2"
            >
              <input
                type="text"
                value={manualCode}
                onChange={(e) => setManualCode(e.target.value)}
                placeholder="N° de série (ex : KS-0001)"
                className="min-h-[44px] flex-1 rounded-lg border border-white/20 bg-[#17151D] px-3 text-sm text-white"
              />
              <button
                type="submit"
                className="min-h-[44px] rounded-lg bg-[#D9A441] px-4 text-xs font-bold text-[#0F0E12]"
              >
                Vérifier
              </button>
            </form>

            <div className="grid grid-cols-2 gap-2">
              <label className="inline-flex min-h-[42px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-white/20 bg-[#17151D] text-xs font-bold hover:bg-white/10">
                <Upload className="h-3.5 w-3.5" />
                Choisir une image
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={handleImageScan}
                />
              </label>
              <button
                type="button"
                onClick={() =>
                  downloadBlob(
                    new Blob([buildScanLogCsv(log)], {
                      type: 'text/csv;charset=utf-8',
                    }),
                    `journal-scan-${manifest.eventId}.csv`
                  )
                }
                className="inline-flex min-h-[42px] items-center justify-center gap-2 rounded-lg border border-white/20 bg-[#17151D] text-xs font-bold hover:bg-white/10"
              >
                <Download className="h-3.5 w-3.5" />
                Journal CSV
              </button>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 text-[11px] font-semibold">
                Importer manifeste
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => void handleImportManifest(e)}
                />
              </label>
              <label className="inline-flex min-h-[38px] cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/15 bg-white/5 text-[11px] font-semibold">
                Fusionner sauvegarde
                <input
                  type="file"
                  accept=".json"
                  className="hidden"
                  onChange={(e) => void handleMergeBackup(e)}
                />
              </label>
            </div>

            <div className="rounded-xl border border-white/10 bg-[#17151D] p-3">
              <div className="mb-2 text-xs font-bold text-[#F2CE7A]">
                Derniers contrôles ({log.length})
              </div>
              <div className="max-h-[180px] divide-y divide-white/10 overflow-y-auto text-xs">
                {log.length === 0 ? (
                  <div className="py-3 text-center text-stone-500">
                    Aucun billet scanné pour le moment.
                  </div>
                ) : (
                  log.slice(0, 35).map((r, i) => (
                    <div key={`${r.scannedAt}_${i}`} className="flex items-center justify-between py-1.5">
                      <span>
                        <strong>{r.serial}</strong> · {r.category}
                      </span>
                      <span
                        className={
                          r.verdict === 'valid'
                            ? 'font-bold text-emerald-400'
                            : 'font-bold text-rose-400'
                        }
                      >
                        {r.verdict === 'valid'
                          ? 'VALIDE'
                          : r.verdict === 'duplicate'
                            ? 'DÉJÀ UTILISÉ'
                            : 'INVALIDE'}{' '}
                        ({new Date(r.scannedAt).toLocaleTimeString()})
                      </span>
                    </div>
                  ))
                )}
              </div>
            </div>
          </>
        )}
      </div>

      {/* Full-screen Instant Verdict */}
      {verdict && (
        <div
          className={`fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center text-white ${
            verdict.ok ? 'bg-emerald-600' : 'bg-rose-600'
          }`}
        >
          {verdict.ok ? (
            <CheckCircle2 className="h-20 w-20" />
          ) : (
            <ShieldAlert className="h-20 w-20" />
          )}
          <h2 className="mt-4 text-4xl font-black tracking-wide">{verdict.title}</h2>
          <p className="mt-2 text-xl font-bold">{verdict.main}</p>
          <p className="mt-1 max-w-sm text-sm opacity-90">{verdict.sub}</p>
          <button
            type="button"
            onClick={() => setVerdict(null)}
            className="mt-8 min-h-[48px] min-w-[220px] rounded-xl bg-white px-6 text-sm font-bold text-stone-900"
          >
            Continuer le scan
          </button>
        </div>
      )}

      <canvas ref={canvasRef} className="hidden" />
    </div>
  );
};
