import React, { useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import {
  AlertTriangle,
  Camera,
  CheckCircle2,
  CloudOff,
  Download,
  ExternalLink,
  Plus,
  QrCode,
  RefreshCw,
  ShieldAlert,
  Ticket,
  UploadCloud,
  XCircle,
} from 'lucide-react';
import { useOnlineStatus } from '../hooks/usePWAInstall.ts';
import type { EventRecord, ScanLog, SecureTicket, UserAccount } from '../types/karta.ts';

interface EventsAndScanViewProps {
  authToken: string | null;
  user: UserAccount | null;
  publicEvents: EventRecord[];
  onOpenAuth: () => void;
  onOpenPublicEvent: (eventId: string) => void;
}

interface OfflineBundleTicket {
  id: string;
  serial: string;
  categoryName: string;
  guestName: string;
  payloadHash: string;
  status: 'valid' | 'used' | 'cancelled';
  scannedAt?: string;
  scannedBy?: string;
}

interface OfflineQueuedScan {
  ticketId: string;
  serial: string;
  controllerName: string;
  deviceLabel: string;
  scannedAt: string;
}

async function sha256Hex(input: string): Promise<string> {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  return Array.from(new Uint8Array(buf))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export const EventsAndScanView: React.FC<EventsAndScanViewProps> = ({
  authToken,
  user,
  publicEvents,
  onOpenAuth,
  onOpenPublicEvent,
}) => {
  const isOnline = useOnlineStatus();
  const [subView, setSubView] = useState<'dashboard' | 'scanner'>('dashboard');
  const [events, setEvents] = useState<EventRecord[]>(publicEvents);
  const [selectedEventId, setSelectedEventId] = useState<string>(publicEvents[0]?.id ?? '');
  const [tickets, setTickets] = useState<SecureTicket[]>([]);
  const [scanLogs, setScanLogs] = useState<ScanLog[]>([]);
  const [notice, setNotice] = useState<string | null>(null);

  // Create event form
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newDate, setNewDate] = useState('2026-12-20');
  const [newTime, setNewTime] = useState('20:00');
  const [newVenue, setNewVenue] = useState('');
  const [newMapsUrl, setNewMapsUrl] = useState('');
  const [newCapacity, setNewCapacity] = useState(200);
  const [priceSimple, setPriceSimple] = useState(5000);
  const [priceVip, setPriceVip] = useState(15000);
  const [priceTable, setPriceTable] = useState(75000);

  // Batch generation
  const [batchCategory, setBatchCategory] = useState('VIP');
  const [batchCount, setBatchCount] = useState(5);
  const [batchGuestNames, setBatchGuestNames] = useState('');
  const [previewQrMap, setPreviewQrMap] = useState<Record<string, string>>({});

  // Controller & Offline Scanner
  const [accessCode, setAccessCode] = useState('SCAN2026');
  const [controllerName, setControllerName] = useState(user?.name || 'Contrôleur Porte A');
  const [offlineEvent, setOfflineEvent] = useState<{
    id: string;
    title: string;
    date: string;
    venue: string;
  } | null>(null);
  const [offlineTickets, setOfflineTickets] = useState<OfflineBundleTicket[]>(() => {
    try {
      const saved = localStorage.getItem('karta_offline_tickets');
      return saved ? (JSON.parse(saved) as OfflineBundleTicket[]) : [];
    } catch {
      return [];
    }
  });
  const [offlineQueue, setOfflineQueue] = useState<OfflineQueuedScan[]>(() => {
    try {
      const saved = localStorage.getItem('karta_offline_queue');
      return saved ? (JSON.parse(saved) as OfflineQueuedScan[]) : [];
    } catch {
      return [];
    }
  });
  const [manualInput, setManualInput] = useState('');
  const [cameraActive, setCameraActive] = useState(false);
  const [scanResultBanner, setScanResultBanner] = useState<{
    status: 'VALID' | 'ALREADY_USED' | 'INVALID' | 'RATE_LIMITED';
    title: string;
    detail: string;
    category?: string;
    guestName?: string;
  } | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);

  useEffect(() => {
    if (authToken) {
      fetch('/api/events', { headers: { Authorization: `Bearer ${authToken}` } })
        .then((r) => (r.ok ? r.json() : null))
        .then((data) => {
          if (data?.events) {
            setEvents(data.events);
            if (!selectedEventId && data.events[0]) setSelectedEventId(data.events[0].id);
          }
        })
        .catch(() => undefined);
    } else {
      setEvents(publicEvents);
    }
  }, [authToken, publicEvents, selectedEventId]);

  const loadDashboard = async (eventId: string) => {
    if (!authToken || !eventId) return;
    const resp = await fetch(`/api/events/${encodeURIComponent(eventId)}/dashboard`, {
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (resp.ok) {
      const data = await resp.json();
      setTickets(data.tickets ?? []);
      setScanLogs(data.scanLogs ?? []);
    }
  };

  useEffect(() => {
    if (authToken && selectedEventId) {
      loadDashboard(selectedEventId);
    }
  }, [authToken, selectedEventId]);

  const selectedEvent = events.find((e) => e.id === selectedEventId) ?? events[0];

  const handleCreateEvent = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) {
      onOpenAuth();
      return;
    }
    const resp = await fetch('/api/events', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        title: newTitle,
        date: newDate,
        time: newTime,
        venue: newVenue,
        mapsUrl: newMapsUrl,
        maxCapacity: newCapacity,
        categories: [
          { name: 'Simple', priceXof: priceSimple, quota: Math.round(newCapacity * 0.6) },
          { name: 'VIP', priceXof: priceVip, quota: Math.round(newCapacity * 0.3) },
          { name: 'Table', priceXof: priceTable, quota: Math.max(5, Math.round(newCapacity * 0.1)) },
        ],
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setNotice(data.error ?? 'Erreur lors de la création.');
      return;
    }
    setEvents((prev) => [data.event, ...prev]);
    setSelectedEventId(data.event.id);
    setShowCreateForm(false);
    setNewTitle('');
    setNotice(`Événement créé. Code contrôleur : ${data.event.controllerCode}`);
  };

  const handleGenerateBatch = async () => {
    if (!authToken || !selectedEvent) {
      onOpenAuth();
      return;
    }
    const names = batchGuestNames
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);
    const resp = await fetch(`/api/events/${encodeURIComponent(selectedEvent.id)}/tickets/batch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${authToken}`,
      },
      body: JSON.stringify({
        categoryName: batchCategory,
        count: batchCount,
        guestNames: names,
      }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setNotice(data.error ?? 'Erreur génération.');
      return;
    }
    setTickets((prev) => [...data.tickets, ...prev]);
    setNotice(`${data.tickets.length} ticket(s) QR signé(s) généré(s).`);
  };

  const handleShowQr = async (ticket: SecureTicket) => {
    if (previewQrMap[ticket.id]) return;
    const resp = await fetch('/api/qr/generate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ data: ticket.qrPayload }),
    });
    if (resp.ok) {
      const data = await resp.json();
      setPreviewQrMap((m) => ({ ...m, [ticket.id]: data.dataUrl }));
    }
  };

  const handleReissueTicket = async (ticketId: string) => {
    if (!authToken) return;
    const resp = await fetch(`/api/tickets/${encodeURIComponent(ticketId)}/reissue`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${authToken}` },
    });
    if (resp.ok) {
      await loadDashboard(selectedEventId);
      setNotice('Ancien ticket invalidé et nouveau QR code généré.');
    }
  };

  const handleExportCsv = () => {
    const header = 'Numero_Serie,Categorie,Invite,Prix_FCFA,Statut,Canal,Date_Scan,Controleur';
    const rows = tickets.map((t) =>
      [
        t.serial,
        t.categoryName,
        `"${t.guestName.replace(/"/g, '""')}"`,
        t.priceXof,
        t.status,
        t.channel,
        t.scannedAt ?? '',
        t.scannedBy ?? '',
      ].join(',')
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `tickets-${selectedEvent?.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') ?? 'event'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  // Connect Controller & Download Offline Bundle
  const handleConnectController = async () => {
    const resp = await fetch('/api/controller/connect', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ accessCode }),
    });
    const data = await resp.json();
    if (!resp.ok) {
      setNotice(data.error ?? 'Code contrôleur introuvable.');
      return;
    }
    setOfflineEvent(data.event);
    setOfflineTickets(data.offlineBundle);
    try {
      localStorage.setItem('karta_offline_tickets', JSON.stringify(data.offlineBundle));
      localStorage.setItem('karta_offline_event', JSON.stringify(data.event));
    } catch {
      // ignore
    }
    setNotice(
      `Liste hors connexion prête (${data.offlineBundle.length} tickets) pour « ${data.event.title} ».`
    );
  };

  const verifyTicket = async (qrOrSerial: string) => {
    const cleaned = qrOrSerial.trim();
    if (!cleaned) return;
    const now = new Date().toISOString();

    if (isOnline) {
      const resp = await fetch('/api/tickets/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          qrOrSerial: cleaned,
          eventId: offlineEvent?.id ?? selectedEvent?.id,
          controllerName,
          deviceLabel: navigator.userAgent.includes('Mobile') ? 'Téléphone Mobile' : 'Poste Entrée',
        }),
      });
      const data = await resp.json();
      setScanResultBanner({
        status: data.result,
        title:
          data.result === 'VALID'
            ? 'VALIDE — ENTRÉE AUTORISÉE'
            : data.result === 'ALREADY_USED'
              ? 'REFUSÉ — TICKET DÉJÀ UTILISÉ'
              : data.result === 'RATE_LIMITED'
                ? 'LIMITE ATTEINTE — PATIENTEZE'
                : 'REFUSÉ — TICKET INVALIDE',
        detail: data.message,
        category: data.ticket?.categoryName,
        guestName: data.ticket?.guestName,
      });
      if (authToken && selectedEventId) loadDashboard(selectedEventId);
      return;
    }

    // Offline verification via SHA-256 hash comparison
    const hash = cleaned.startsWith('KRT1.') ? await sha256Hex(cleaned) : '';
    const matchIdx = offlineTickets.findIndex(
      (t) =>
        (hash && t.payloadHash === hash) ||
        t.serial.toUpperCase() === cleaned.toUpperCase()
    );
    if (matchIdx < 0) {
      setScanResultBanner({
        status: 'INVALID',
        title: 'REFUSÉ — INCONNU (HORS LIGNE)',
        detail: 'Ce code ne figure pas dans la liste téléchargée pour cet événement.',
      });
      return;
    }
    const target = offlineTickets[matchIdx];
    if (target.status === 'cancelled') {
      setScanResultBanner({
        status: 'INVALID',
        title: 'REFUSÉ — TICKET ANNULÉ',
        detail: `Le ticket ${target.serial} a été révoqué.`,
      });
      return;
    }
    if (target.status === 'used') {
      setScanResultBanner({
        status: 'ALREADY_USED',
        title: 'REFUSÉ — DÉJÀ SCANNÉ',
        detail: `Déjà validé hors ligne à ${new Date(target.scannedAt ?? now).toLocaleTimeString('fr-FR')}.`,
        category: target.categoryName,
        guestName: target.guestName,
      });
      return;
    }

    const updated = offlineTickets.map((t, idx) =>
      idx === matchIdx ? { ...t, status: 'used' as const, scannedAt: now, scannedBy: controllerName } : t
    );
    setOfflineTickets(updated);
    const queued: OfflineQueuedScan = {
      ticketId: target.id,
      serial: target.serial,
      controllerName,
      deviceLabel: 'Mobile Hors Connexion',
      scannedAt: now,
    };
    const nextQueue = [...offlineQueue, queued];
    setOfflineQueue(nextQueue);
    try {
      localStorage.setItem('karta_offline_tickets', JSON.stringify(updated));
      localStorage.setItem('karta_offline_queue', JSON.stringify(nextQueue));
    } catch {
      // ignore
    }

    setScanResultBanner({
      status: 'VALID',
      title: 'VALIDE (MODE HORS CONNEXION)',
      detail: `Ticket ${target.serial} marqué utilisé localement · Synchronisation à la reconnexion.`,
      category: target.categoryName,
      guestName: target.guestName,
    });
  };

  const handleSyncOfflineQueue = async () => {
    const targetEventId = offlineEvent?.id ?? selectedEvent?.id;
    if (!targetEventId || offlineQueue.length === 0) return;
    const resp = await fetch(`/api/events/${encodeURIComponent(targetEventId)}/sync-scans`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ scans: offlineQueue }),
    });
    if (resp.ok) {
      const data = await resp.json();
      setOfflineQueue([]);
      try {
        localStorage.removeItem('karta_offline_queue');
      } catch {
        // ignore
      }
      setNotice(
        `Synchronisation terminée : ${data.syncedCount} entrée(s) validée(s)` +
          (data.conflicts?.length ? ` · ${data.conflicts.length} conflit(s) signalé(s)` : '.')
      );
      if (authToken && selectedEventId) loadDashboard(selectedEventId);
    }
  };

  // Camera Scanner loop using jsQR
  const stopCamera = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      setCameraActive(true);
      setTimeout(() => {
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.play();
          const tick = () => {
            if (!videoRef.current || !canvasRef.current || !streamRef.current) return;
            const v = videoRef.current;
            const c = canvasRef.current;
            if (v.readyState === v.HAVE_ENOUGH_DATA) {
              c.width = v.videoWidth;
              c.height = v.videoHeight;
              const ctx = c.getContext('2d');
              if (ctx) {
                ctx.drawImage(v, 0, 0, c.width, c.height);
                const imgData = ctx.getImageData(0, 0, c.width, c.height);
                const code = jsQR(imgData.data, imgData.width, imgData.height);
                if (code?.data) {
                  stopCamera();
                  verifyTicket(code.data);
                  return;
                }
              }
            }
            rafRef.current = requestAnimationFrame(tick);
          };
          rafRef.current = requestAnimationFrame(tick);
        }
      }, 100);
    } catch {
      setNotice('Caméra non autorisée ou indisponible. Utilisez la saisie du numéro de série.');
    }
  };

  useEffect(() => {
    return () => stopCamera();
  }, []);

  const validCount = tickets.filter((t) => t.status === 'valid').length;
  const usedCount = tickets.filter((t) => t.status === 'used').length;
  const alertsCount = scanLogs.filter((l) => l.result !== 'VALID').length;

  return (
    <div className="space-y-6 pb-16">
      {/* Sub-view Switcher */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-stone-200/80 pb-6">
        <div>
          <div className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#B47914] mb-1">
            Billetterie &amp; Contrôle d’accès
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-900">
            Événements, Tickets QR &amp; Scan
          </h2>
          <p className="text-sm text-stone-600 mt-1">
            Générez des billets signés cryptographiquement et contrôlez les entrées sur téléphone.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-1 rounded-xl bg-stone-200/75 p-1 shrink-0">
          <button
            type="button"
            onClick={() => {
              stopCamera();
              setSubView('dashboard');
            }}
            className={`rounded-lg px-4 py-2 text-xs font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
              subView === 'dashboard' ? 'bg-white text-[#1F1863] shadow-sm' : 'text-stone-700 hover:text-stone-900'
            }`}
          >
            Organisateur
          </button>
          <button
            type="button"
            onClick={() => setSubView('scanner')}
            className={`rounded-lg px-4 py-2 text-xs font-semibold min-h-[40px] whitespace-nowrap transition-colors ${
              subView === 'scanner' ? 'bg-white text-[#1F1863] shadow-sm' : 'text-stone-700 hover:text-stone-900'
            }`}
          >
            Contrôleur Scan
          </button>
        </div>
      </div>

      {notice && (
        <div className="rounded-xl border border-[#1F1863]/20 bg-[#F3EFE6] px-4 py-3 text-xs font-medium text-[#141126] flex items-center justify-between gap-3">
          <span>{notice}</span>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="text-[#1F1863] font-semibold hover:underline"
          >
            Fermer
          </button>
        </div>
      )}

      {/* SUBVIEW 1: ORGANISATEUR */}
      {subView === 'dashboard' && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Sélectionner un événement"
                value={selectedEvent?.id ?? ''}
                onChange={(e) => setSelectedEventId(e.target.value)}
                className="rounded-xl border border-stone-300 bg-white px-4 py-2.5 text-sm font-semibold text-stone-900 min-h-[44px]"
              >
                {events.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.title} ({ev.date})
                  </option>
                ))}
              </select>
              {selectedEvent && (
                <button
                  type="button"
                  onClick={() => onOpenPublicEvent(selectedEvent.id)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-3.5 py-2.5 text-xs font-semibold text-stone-800 hover:bg-stone-50 min-h-[44px] transition-colors"
                >
                  <ExternalLink className="w-3.5 h-3.5" />
                  Billetterie publique
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowCreateForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F1863] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#16104B] min-h-[44px] transition-colors"
            >
              <Plus className="w-4 h-4" />
              Nouvel événement
            </button>
          </div>

          {showCreateForm && (
            <form
              onSubmit={handleCreateEvent}
              className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-4"
            >
              <h3 className="text-base font-semibold text-stone-900">Créer un événement</h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  type="text"
                  placeholder="Nom de l’événement"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  className="rounded-lg border border-stone-300 px-3 py-2.5 text-sm"
                />
                <input
                  required
                  type="date"
                  value={newDate}
                  onChange={(e) => setNewDate(e.target.value)}
                  className="rounded-lg border border-stone-300 px-3 py-2.5 text-sm"
                />
                <input
                  required
                  type="time"
                  value={newTime}
                  onChange={(e) => setNewTime(e.target.value)}
                  className="rounded-lg border border-stone-300 px-3 py-2.5 text-sm"
                />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  required
                  type="text"
                  placeholder="Lieu exact"
                  value={newVenue}
                  onChange={(e) => setNewVenue(e.target.value)}
                  className="rounded-lg border border-stone-300 px-3 py-2.5 text-sm"
                />
                <input
                  type="url"
                  placeholder="Lien Google Maps (optionnel)"
                  value={newMapsUrl}
                  onChange={(e) => setNewMapsUrl(e.target.value)}
                  className="rounded-lg border border-stone-300 px-3 py-2.5 text-sm"
                />
                <input
                  type="number"
                  min={10}
                  max={50000}
                  placeholder="Capacité max"
                  value={newCapacity}
                  onChange={(e) => setNewCapacity(Number(e.target.value))}
                  className="rounded-lg border border-stone-300 px-3 py-2.5 text-sm font-mono tabular-nums"
                />
              </div>
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] text-stone-500 mb-1">Tarif Simple (FCFA)</label>
                  <input
                    type="number"
                    value={priceSimple}
                    onChange={(e) => setPriceSimple(Number(e.target.value))}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-stone-500 mb-1">Tarif VIP (FCFA)</label>
                  <input
                    type="number"
                    value={priceVip}
                    onChange={(e) => setPriceVip(Number(e.target.value))}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-stone-500 mb-1">Tarif Table (FCFA)</label>
                  <input
                    type="number"
                    value={priceTable}
                    onChange={(e) => setPriceTable(Number(e.target.value))}
                    className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs font-mono tabular-nums"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="rounded-lg border border-stone-300 px-4 py-2 text-xs font-semibold text-stone-700"
                >
                  Annuler
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-[#1F1863] px-5 py-2 text-xs font-semibold text-white hover:bg-[#16104B]"
                >
                  Enregistrer l’événement
                </button>
              </div>
            </form>
          )}

          {!authToken && (
            <div className="rounded-2xl border border-stone-200/90 bg-white p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <div className="text-sm font-semibold text-stone-900">
                  Connectez-vous pour gérer vos lots de tickets et voir les entrées en direct
                </div>
                <p className="text-xs text-stone-600 mt-1">
                  Vous pouvez aussi tester immédiatement l’onglet « Contrôleur Scan » avec le code{' '}
                  <span className="font-mono font-semibold text-[#1F1863]">SCAN2026</span>.
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenAuth}
                className="rounded-xl bg-[#141126] px-4 py-2.5 text-xs font-semibold text-white shrink-0 min-h-[44px] hover:bg-[#1F1863] transition-colors"
              >
                Se connecter / S’inscrire
              </button>
            </div>
          )}

          {selectedEvent && authToken && (
            <>
              {/* Live KPI Row */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="rounded-2xl border border-stone-200/90 bg-white p-4">
                  <div className="text-xs text-stone-500">Entrées validées</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-emerald-700 mt-1">
                    {usedCount}
                  </div>
                </div>
                <div className="rounded-2xl border border-stone-200/90 bg-white p-4">
                  <div className="text-xs text-stone-500">Tickets non utilisés</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-stone-900 mt-1">
                    {validCount}
                  </div>
                </div>
                <div className="rounded-2xl border border-stone-200/90 bg-white p-4">
                  <div className="text-xs text-stone-500">Places restantes</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-[#1F1863] mt-1">
                    {Math.max(0, selectedEvent.maxCapacity - tickets.length)}
                  </div>
                </div>
                <div className="rounded-2xl border border-stone-200/90 bg-white p-4">
                  <div className="text-xs text-stone-500">Alertes / doubles scans</div>
                  <div className="text-2xl font-bold font-mono tabular-nums text-rose-700 mt-1">
                    {alertsCount}
                  </div>
                </div>
              </div>

              {/* Event Metadata & Controller Code */}
              <div className="rounded-2xl border border-stone-200/90 bg-white p-4 flex flex-wrap items-center justify-between gap-4">
                <div className="text-xs text-stone-600 space-y-1">
                  <div>
                    <span className="font-semibold text-stone-900">{selectedEvent.venue}</span> ·{' '}
                    {selectedEvent.date} à {selectedEvent.time}
                  </div>
                  <div>
                    Code contrôleur d’entrée :{' '}
                    <span className="font-mono font-bold text-[#1F1863]">
                      {selectedEvent.controllerCode}
                    </span>{' '}
                    · Commission billetterie :{' '}
                    <span className="font-mono tabular-nums">{selectedEvent.commissionRatePct}%</span>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleExportCsv}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 bg-white px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-50 min-h-[40px]"
                >
                  <Download className="w-3.5 h-3.5" />
                  Exporter CSV / Excel
                </button>
              </div>

              {/* Batch Ticket Generator */}
              <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-4">
                <h3 className="text-sm font-semibold text-stone-900">
                  Génération en lot de tickets QR signés
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] text-stone-500 mb-1">Catégorie</label>
                    <select
                      value={batchCategory}
                      onChange={(e) => setBatchCategory(e.target.value)}
                      className="w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-xs min-h-[40px]"
                    >
                      {selectedEvent.categories.map((c) => (
                        <option key={c.id} value={c.name}>
                          {c.name} ({c.priceXof.toLocaleString('fr-FR')} FCFA)
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-stone-500 mb-1">Quantité</label>
                    <input
                      type="number"
                      min={1}
                      max={100}
                      value={batchCount}
                      onChange={(e) => setBatchCount(Number(e.target.value))}
                      className="w-full rounded-lg border border-stone-300 px-3 py-2 text-xs font-mono tabular-nums min-h-[40px]"
                    />
                  </div>
                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={handleGenerateBatch}
                      className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F1863] px-4 py-2 text-xs font-semibold text-white hover:bg-[#16104B] min-h-[40px] transition-colors"
                    >
                      <Ticket className="w-4 h-4" />
                      Générer les tickets
                    </button>
                  </div>
                </div>
                <textarea
                  rows={2}
                  placeholder="Noms des invités (optionnel, 1 nom par ligne)"
                  value={batchGuestNames}
                  onChange={(e) => setBatchGuestNames(e.target.value)}
                  className="w-full rounded-lg border border-stone-300 bg-[#FAF9F6] p-2.5 text-xs"
                />
              </div>

              {/* Ticket List */}
              <div className="rounded-2xl border border-stone-200/90 bg-white overflow-hidden">
                <div className="p-4 border-b border-stone-200/80 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-stone-900">
                    Tickets émis ({tickets.length})
                  </h3>
                </div>
                <div className="divide-y divide-stone-100">
                  {tickets.slice(0, 30).map((t) => (
                    <div
                      key={t.id}
                      className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-bold text-stone-900">{t.serial}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[#1F1863]">{t.categoryName}</span>
                          <span aria-hidden="true">·</span>
                          <span
                            className={
                              t.status === 'valid'
                                ? 'font-semibold text-emerald-700'
                                : t.status === 'used'
                                  ? 'font-semibold text-stone-500'
                                  : 'font-semibold text-rose-700'
                            }
                          >
                            {t.status === 'valid'
                              ? 'Valide'
                              : t.status === 'used'
                                ? `Utilisé (${new Date(t.scannedAt ?? t.createdAt).toLocaleTimeString('fr-FR')})`
                                : 'Annulé'}
                          </span>
                        </div>
                        <div className="text-stone-600">
                          {t.guestName} · Canal : {t.channel}
                        </div>
                      </div>

                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleShowQr(t)}
                          className="rounded-lg border border-stone-200 px-2.5 py-1.5 font-medium text-stone-700 hover:bg-stone-50"
                        >
                          Afficher QR
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setSubView('scanner');
                            verifyTicket(t.qrPayload);
                          }}
                          className="rounded-lg bg-[#F3EFE6] px-2.5 py-1.5 font-semibold text-[#1F1863] hover:bg-stone-200/70"
                        >
                          Tester scan
                        </button>
                        {t.status === 'valid' && (
                          <button
                            type="button"
                            onClick={() => handleReissueTicket(t.id)}
                            className="rounded-lg border border-rose-200 px-2.5 py-1.5 font-medium text-rose-700 hover:bg-rose-50"
                          >
                            Réémettre
                          </button>
                        )}
                      </div>

                      {previewQrMap[t.id] && (
                        <div className="flex items-center gap-3 pt-2 sm:pt-0">
                          <img
                            src={previewQrMap[t.id]}
                            alt={`QR ${t.serial}`}
                            className="w-20 h-20 rounded border border-stone-200 bg-white p-1"
                          />
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* SUBVIEW 2: CONTRÔLEUR D'ENTRÉE (SCAN CAMÉRA + HORS CONNEXION) */}
      {subView === 'scanner' && (
        <div className="space-y-5">
          {/* Controller Connection & Offline Prep */}
          <div className="rounded-2xl border border-stone-200/90 bg-white p-4 sm:p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-sm font-semibold text-stone-900">
                Poste de contrôle à l’entrée
              </div>
              <div className="text-xs text-stone-500">
                {isOnline ? 'En ligne · Synchronisation temps réel' : 'Hors connexion · Cache local'}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <input
                type="text"
                placeholder="Code événement (ex: SCAN2026)"
                value={accessCode}
                onChange={(e) => setAccessCode(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2.5 text-xs font-mono uppercase min-h-[44px]"
              />
              <input
                type="text"
                placeholder="Nom du contrôleur"
                value={controllerName}
                onChange={(e) => setControllerName(e.target.value)}
                className="rounded-lg border border-stone-300 px-3 py-2.5 text-xs min-h-[44px]"
              />
              <button
                type="button"
                onClick={handleConnectController}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#141126] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1F1863] min-h-[44px] transition-colors"
              >
                <CloudOff className="w-4 h-4" />
                Télécharger la liste hors ligne
              </button>
            </div>

            {offlineTickets.length > 0 && (
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-[#F6F3EC] p-3 border border-stone-200 text-xs">
                <span>
                  Base locale prête :{' '}
                  <strong className="font-mono tabular-nums">{offlineTickets.length}</strong> tickets
                  {offlineEvent ? ` (${offlineEvent.title})` : ''}
                </span>
                {offlineQueue.length > 0 && isOnline && (
                  <button
                    type="button"
                    onClick={handleSyncOfflineQueue}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#1F1863] px-3 py-1.5 font-semibold text-white"
                  >
                    <UploadCloud className="w-3.5 h-3.5" />
                    Synchroniser ({offlineQueue.length})
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Immediate Full-Contrast Green / Red Scan Verdict */}
          {scanResultBanner && (
            <div
              className={`rounded-2xl p-6 text-white shadow-lg flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                scanResultBanner.status === 'VALID' ? 'bg-emerald-700' : 'bg-rose-700'
              }`}
            >
              <div className="flex items-start gap-4">
                {scanResultBanner.status === 'VALID' ? (
                  <CheckCircle2 className="w-10 h-10 shrink-0" />
                ) : scanResultBanner.status === 'ALREADY_USED' ? (
                  <ShieldAlert className="w-10 h-10 shrink-0" />
                ) : (
                  <XCircle className="w-10 h-10 shrink-0" />
                )}
                <div>
                  <div className="text-lg sm:text-xl font-bold">{scanResultBanner.title}</div>
                  {(scanResultBanner.guestName || scanResultBanner.category) && (
                    <div className="text-sm font-semibold mt-1">
                      {scanResultBanner.guestName} · Catégorie : {scanResultBanner.category}
                    </div>
                  )}
                  <p className="text-xs opacity-90 mt-1">{scanResultBanner.detail}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setScanResultBanner(null)}
                className="rounded-xl bg-white/20 px-4 py-2 text-xs font-semibold text-white hover:bg-white/30 self-start sm:self-center"
              >
                Scan suivant
              </button>
            </div>
          )}

          {/* Camera & Manual Scan Input */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold text-stone-900">Scanner avec la caméra</h3>
                {cameraActive ? (
                  <button
                    type="button"
                    onClick={stopCamera}
                    className="rounded-lg bg-rose-100 px-3 py-1.5 text-xs font-semibold text-rose-800"
                  >
                    Arrêter
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={startCamera}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F1863] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#16104B] min-h-[44px] transition-colors"
                  >
                    <Camera className="w-4 h-4" />
                    Activer caméra
                  </button>
                )}
              </div>

              <div className="relative rounded-xl bg-[#141126] aspect-[4/3] overflow-hidden flex items-center justify-center border border-stone-800">
                {cameraActive ? (
                  <video ref={videoRef} playsInline muted className="w-full h-full object-cover" />
                ) : (
                  <div className="text-center p-6 text-stone-400 space-y-2">
                    <QrCode className="w-10 h-10 mx-auto text-[#D99B26]/80" />
                    <p className="text-xs">
                      Pointez la caméra du téléphone vers le QR code du ticket.
                    </p>
                  </div>
                )}
                <canvas ref={canvasRef} className="hidden" />
              </div>
            </div>

            <div className="rounded-2xl border border-stone-200/90 bg-white p-5 space-y-4">
              <h3 className="text-sm font-semibold text-stone-900">
                Vérification par numéro de série ou QR chiffré
              </h3>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  verifyTicket(manualInput);
                }}
                className="space-y-3"
              >
                <input
                  type="text"
                  placeholder="Ex: KRT-2026-0001 ou KRT1...."
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  className="w-full rounded-xl border border-stone-300 px-3.5 py-3 text-xs font-mono min-h-[44px]"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl bg-[#141126] py-3 text-xs font-semibold text-white hover:bg-[#1F1863] min-h-[44px] transition-colors"
                >
                  Valider l’entrée
                </button>
              </form>

              <div className="border-t border-stone-100 pt-4 space-y-2">
                <div className="text-xs font-medium text-stone-600">Tests rapides anti-fraude :</div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => verifyTicket('KRT-2026-0001')}
                    className="rounded-lg border border-stone-200 px-3 py-1.5 text-xs font-mono text-stone-700 hover:bg-stone-50"
                  >
                    Valider KRT-2026-0001
                  </button>
                  <button
                    type="button"
                    onClick={() => verifyTicket('KRT1.fake.evt.nonce.badsignature')}
                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-3 py-1.5 text-xs text-rose-700 hover:bg-rose-50"
                  >
                    <AlertTriangle className="w-3.5 h-3.5" />
                    Simuler faux QR
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (offlineEvent) handleConnectController();
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-1.5 text-xs text-stone-700 hover:bg-stone-50"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    Actualiser liste
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
