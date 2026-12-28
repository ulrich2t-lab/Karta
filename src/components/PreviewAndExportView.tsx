import React, { useCallback, useEffect, useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  ArrowLeft,
  CalendarPlus,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Film,
  FolderArchive,
  Link2,
  Lock,
  MailOpen,
  MessageCircle,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  ScanLine,
  Share2,
  Ticket,
  Trash2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  CurrencyCode,
  DesignProject,
  GuestBatchEntry,
  MeasureUnit,
  PaperFinish,
  PrintSheetSize,
  SavedGuestList,
  StudioBrief,
  TicketPromoConfig,
  UiLanguage,
  UserProfile,
} from '../types/karta.ts';
import { formatDimensionLabel } from '../data/formats.ts';
import { CURRENCY_SPECS, formatMoney } from '../data/offers.ts';
import { t } from '../data/i18n.ts';
import {
  DEFAULT_GUEST_GROUP_COLORS,
  exportAnimatedInviteVideo,
  exportBatchGuests,
  exportHomePrintPdf,
  exportPackAsZip,
  exportProjectBlob,
  exportProjectPrintPdf,
  generateQualityCertificate,
} from '../utils/canvasRenderer.ts';
import { buildEventPack, clonePackForNewDate } from '../utils/studioComposer.ts';
import { buildWhatsAppTextUrl, downloadBlob, shareImageOnWhatsApp } from '../utils/shareUtils.ts';
import {
  buildStandaloneScannerHtml,
  exportFullOfflineTicketKitZip,
  exportQrTicketSheetPdf,
  generateQrTicketBatch,
  loadProjectQrBatch,
  saveProjectQrBatch,
  type OfflineTicketManifest,
  type SignedQrTicket,
} from '../utils/offlineScanner.ts';
import { dataRepository } from '../utils/dataRepository.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface PreviewAndExportViewProps {
  project: DesignProject;
  brief?: Partial<StudioBrief>;
  user: UserProfile | null;
  lang: UiLanguage;
  unit: MeasureUnit;
  onChangeProject: (next: DesignProject) => void;
  onSaveProject: (next: DesignProject) => Promise<void>;
  onSaveGuestList: (list: SavedGuestList) => Promise<void>;
  onBack: () => void;
  onRequireAuth: (reason: string) => boolean;
  onOpenPricing: (reason?: string) => void;
  onOpenPublicPreview: (id: string) => void;
  onOpenScanner?: (manifest: OfflineTicketManifest) => void;
}

export const PreviewAndExportView: React.FC<PreviewAndExportViewProps> = ({
  project,
  brief,
  user,
  lang,
  unit,
  onChangeProject,
  onSaveProject,
  onSaveGuestList,
  onBack,
  onRequireAuth,
  onOpenPricing,
  onOpenPublicPreview,
  onOpenScanner,
}) => {
  const copy = t(lang);
  const isPro = user?.plan === 'pro';
  const [side, setSide] = useState<'recto' | 'verso'>('recto');
  const [cmykPreview, setCmykPreview] = useState(false);
  const [ecoBw, setEcoBw] = useState(false);
  const [sheetSize, setSheetSize] = useState<PrintSheetSize>('a4');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [progressText, setProgressText] = useState<string | null>(null);

  // Public Animated Invite & Video
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [publicLink, setPublicLink] = useState<string | null>(null);

  // Batch Guests
  const [guests, setGuests] = useState<GuestBatchEntry[]>(project.savedGuests || []);
  const [useGroupColors, setUseGroupColors] = useState(true);

  // Live Cloud RSVPs
  const [rsvps, setRsvps] = useState<
    Array<{
      id: string;
      name: string;
      phone?: string;
      attending: boolean;
      message?: string;
      createdAt: string;
    }>
  >([]);
  const [rsvpsLoading, setRsvpsLoading] = useState(false);

  // Clone for new date
  const [redateOpen, setRedateOpen] = useState(false);
  const [newDate, setNewDate] = useState(project.eventDate || '');
  const [newTime, setNewTime] = useState(project.eventTime || '');
  const [newVenue, setNewVenue] = useState(project.eventVenue || '');

  // Direct-to-creator Ticket Marketing & Reservation Showcase
  const [ticketPromo, setTicketPromo] = useState<TicketPromoConfig>(
    project.ticketPromo ?? {
      enabled: project.type === 'ticket',
      headline: `Réservez vos places — ${project.title}`,
      description:
        project.eventMessage ||
        'Contactez directement l’organisateur pour réserver et régler vos places.',
      currency: user?.currency ?? 'EUR',
      creatorWhatsapp: project.eventContact || '',
      creatorPhone: '',
      creatorEmail: user?.email || '',
      tiers: [
        { id: 'tier_std', label: 'Standard', price: 10, seatsInfo: 'Places disponibles' },
        { id: 'tier_vip', label: 'VIP', price: 25, seatsInfo: 'Places limitées' },
      ],
    }
  );
  const [promoLink, setPromoLink] = useState<string | null>(null);

  // Offline QR Tickets & Standalone Scanner Kit (Pro only)
  const [qrBatches, setQrBatches] = useState<Array<{ id: string; category: string; count: number }>>([
    { id: 'qb_std', category: 'Standard', count: 30 },
    { id: 'qb_vip', category: 'VIP', count: 10 },
  ]);
  const [qrManifest, setQrManifest] = useState<OfflineTicketManifest | null>(
    () => (isPro ? (loadProjectQrBatch(project.id)?.manifest ?? null) : null)
  );
  const [qrTickets, setQrTickets] = useState<SignedQrTicket[]>(
    () => (isPro ? (loadProjectQrBatch(project.id)?.tickets ?? []) : [])
  );

  const activeTicketQr =
    isPro && project.type === 'ticket' && qrTickets[0]
      ? {
          serialOverride: `N° ${qrTickets[0].serial}`,
          qrPayloadOverride: qrTickets[0].qrPayload,
          qrLabelOverride: qrTickets[0].category,
        }
      : undefined;

  const certificate = useMemo(() => generateQualityCertificate(project), [project]);
  const packItems = useMemo(() => buildEventPack(project, brief), [project, brief]);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 4000);
  };

  const refreshRsvps = useCallback(async () => {
    if (!user) {
      setRsvps([]);
      return;
    }
    setRsvpsLoading(true);
    try {
      const list = await dataRepository.listPublicRsvps(project.id);
      setRsvps(list);
    } finally {
      setRsvpsLoading(false);
    }
  }, [project.id, user]);

  useEffect(() => {
    void refreshRsvps();
  }, [refreshRsvps]);

  const attendingRsvps = useMemo(() => rsvps.filter((r) => r.attending), [rsvps]);
  const decliningCount = rsvps.length - attendingRsvps.length;

  const handleExportRsvpsCsv = () => {
    if (rsvps.length === 0) return;
    const esc = (v: string) => `"${v.replace(/"/g, '""')}"`;
    const rows = [
      ['Nom', 'Statut', 'Telephone', 'Message', 'Date'].join(','),
      ...rsvps.map((r) =>
        [
          esc(r.name),
          esc(r.attending ? 'Present' : 'Absent'),
          esc(r.phone || ''),
          esc(r.message || ''),
          esc(r.createdAt ? r.createdAt.slice(0, 10) : ''),
        ].join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${rows.join('\n')}`], {
      type: 'text/csv;charset=utf-8',
    });
    downloadBlob(blob, `rsvp-${project.id}.csv`);
    notify(`${rsvps.length} réponse(s) RSVP exportée(s) en CSV.`);
  };

  const handleImportRsvpsToBatch = async () => {
    if (!isPro) {
      onOpenPricing(
        'L’import direct des présents RSVP vers la série personnalisée et les tickets QR est réservé à l’offre Pro.'
      );
      return;
    }
    if (attendingRsvps.length === 0) {
      notify('Aucun invité confirmé présent pour le moment.');
      return;
    }
    const imported: GuestBatchEntry[] = attendingRsvps.map((r, idx) => ({
      id: `rsvp_${r.id}`,
      name: r.name,
      phone: r.phone || '',
      tableName: '',
      group: '',
      serialNumber: `N° KS-${String(idx + 1).padStart(4, '0')}`,
    }));
    setGuests(imported);
    if (project.type === 'ticket') {
      setQrBatches([{ id: 'qb_rsvp', category: 'Confirmés RSVP', count: imported.length }]);
      setBusy(true);
      setProgressText('Génération des tickets QR pour les présents RSVP...');
      try {
        const { manifest, tickets } = await generateQrTicketBatch({
          eventName: project.title,
          eventDate: project.eventDate,
          eventVenue: project.eventVenue,
          batches: [{ category: 'Confirmés RSVP', count: imported.length }],
        });
        saveProjectQrBatch(project.id, manifest, tickets);
        setQrManifest(manifest);
        setQrTickets(tickets);
        notify(`${tickets.length} ticket(s) QR généré(s) depuis les présents RSVP !`);
      } finally {
        setBusy(false);
        setProgressText(null);
      }
    } else {
      if (user) {
        await onSaveGuestList({
          id: `gl_rsvp_${project.id}`,
          ownerId: user.uid,
          name: `RSVP · ${project.title}`,
          guests: imported,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        });
      }
      notify(`${imported.length} invité(s) présent(s) transféré(s) dans votre série personnalisée.`);
    }
  };

  const handleDeleteRsvp = async (rsvpId: string) => {
    try {
      await dataRepository.deletePublicRsvp(project.id, rsvpId);
      setRsvps((prev) => prev.filter((r) => r.id !== rsvpId));
      notify('Réponse supprimée.');
    } catch {
      notify('Suppression impossible pour le moment.');
    }
  };

  const playChime = () => {
    if (!musicEnabled) return;
    try {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const ctx = new AudioCtx();
      [523.25, 659.25, 783.99].forEach((freq, idx) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0.06, ctx.currentTime + idx * 0.14);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + idx * 0.14 + 0.55);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + idx * 0.14);
        osc.stop(ctx.currentTime + idx * 0.14 + 0.6);
      });
    } catch {
      // silent if blocked
    }
  };

  const ensureAuth = (msg: string) => onRequireAuth(msg);

  const handleExportImage = async (format: 'png' | 'jpg' | 'whatsapp_jpg') => {
    if (!ensureAuth('Créez un compte gratuit pour télécharger vos créations.')) return;
    setBusy(true);
    try {
      const { blob, filename } = await exportProjectBlob(project, {
        format,
        watermark: !isPro,
        qrLocked: !isPro,
        ecoBw,
        side,
        ...activeTicketQr,
      });
      downloadBlob(blob, filename);
      await onSaveProject({ ...project, status: 'exported' });
      notify(`Fichier téléchargé : ${filename}`);
    } finally {
      setBusy(false);
    }
  };

  const handleWhatsAppShare = async () => {
    if (!ensureAuth('Connectez-vous pour partager votre création.')) return;
    setBusy(true);
    try {
      const { blob, filename } = await exportProjectBlob(project, {
        format: 'whatsapp_jpg',
        watermark: !isPro,
        qrLocked: !isPro,
        ...activeTicketQr,
      });
      await shareImageOnWhatsApp({
        blob,
        filename,
        title: project.title,
        message: `${project.eventNames || project.title} — ${project.eventDate || ''} ${project.eventVenue || ''}`.trim(),
      });
      notify('Partage WhatsApp prêt.');
    } finally {
      setBusy(false);
    }
  };

  const handleProPdf = async () => {
    if (!isPro) return onOpenPricing();
    setBusy(true);
    try {
      const { blob, filename } = await exportProjectPrintPdf(
        project,
        false,
        ecoBw,
        activeTicketQr
      );
      downloadBlob(blob, filename);
      notify(`PDF 300 DPI téléchargé (${filename}).`);
    } finally {
      setBusy(false);
    }
  };

  const handleHomePdf = async () => {
    if (!ensureAuth('Connectez-vous pour générer votre PDF d’impression maison.')) return;
    if (!isPro) {
      return onOpenPricing(
        'Le PDF d’impression maison multi-cartes (A4 / US Letter) est réservé à l’offre Pro.'
      );
    }
    setBusy(true);
    try {
      const { blob, filename, cardsPerSheet } = await exportHomePrintPdf(project, {
        sheetSize,
        ecoBw,
        includeWatermark: !isPro,
        ...activeTicketQr,
      });
      downloadBlob(blob, filename);
      notify(
        `PDF ${sheetSize === 'us_letter' ? 'US Letter' : 'A4'} prêt (${cardsPerSheet} carte(s) par feuille).`
      );
    } finally {
      setBusy(false);
    }
  };

  const handlePackZip = async () => {
    if (!isPro) return onOpenPricing();
    setBusy(true);
    try {
      const { blob, filename } = await exportPackAsZip(
        packItems,
        certificate,
        (pct, lbl) => {
          setProgressText(`${pct}% · ${lbl}`);
        },
        { qrLocked: !isPro }
      );
      downloadBlob(blob, filename);
      notify(`Pack événement complet (${packItems.length} pièces) téléchargé !`);
    } finally {
      setBusy(false);
      setProgressText(null);
    }
  };

  const handlePublishOnline = async () => {
    if (!ensureAuth('Connectez-vous pour créer votre lien d’invitation animée.')) return;
    if (!isPro) return onOpenPricing();
    setBusy(true);
    try {
      const id = await dataRepository.publishPublicInvitation(user!.uid, project, musicEnabled);
      const url = `${window.location.origin}/?invite=${id}`;
      setPublicLink(url);
      notify('Invitation en ligne publiée !');
    } catch {
      // fallback server endpoint
      try {
        const res = await fetch('/api/public/invitation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ project, musicEnabled }),
        });
        const data = (await res.json()) as { id?: string };
        if (data.id) {
          setPublicLink(`${window.location.origin}/?invite=${data.id}`);
          notify('Invitation en ligne publiée !');
        }
      } catch {
        notify('Impossible de publier le lien actuellement.');
      }
    } finally {
      setBusy(false);
    }
  };

  const handlePublishTicketPromo = async () => {
    if (!ensureAuth('Connectez-vous pour publier votre page de vente directe.')) return;
    if (!isPro) {
      return onOpenPricing(
        'La publication de votre vitrine promo / vente directe est réservée à l’offre Pro.'
      );
    }
    setBusy(true);
    const promoPayload: DesignProject = {
      ...project,
      ticketPromo: { ...ticketPromo, enabled: true },
    };
    try {
      const id = await dataRepository.publishPublicInvitation(
        user!.uid,
        promoPayload,
        false
      );
      const url = `${window.location.origin}/?invite=${id}`;
      setPromoLink(url);
      setPublicLink(url);
      onChangeProject(promoPayload);
      notify('Vitrine de vente directe publiée !');
    } catch {
      try {
        const res = await fetch('/api/public/invitation', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ project: promoPayload, musicEnabled: false }),
        });
        const data = (await res.json()) as { id?: string };
        if (data.id) {
          const url = `${window.location.origin}/?invite=${data.id}`;
          setPromoLink(url);
          setPublicLink(url);
          onChangeProject(promoPayload);
          notify('Vitrine de vente directe publiée !');
        }
      } catch {
        notify('Impossible de publier la vitrine actuellement.');
      }
    } finally {
      setBusy(false);
    }
  };

  const buildPromoMarketingMessage = (): string => {
    const tiersText = ticketPromo.tiers
      .filter((tr) => tr.label.trim())
      .map(
        (tr) =>
          `• ${tr.label}: ${formatMoney(tr.price, ticketPromo.currency, lang)}${
            tr.seatsInfo ? ` (${tr.seatsInfo})` : ''
          }`
      )
      .join('\n');
    const lines = [
      `🎟️ ${ticketPromo.headline || project.title}`,
      project.eventDate || project.eventTime
        ? `📅 ${[project.eventDate, project.eventTime].filter(Boolean).join(' · ')}`
        : '',
      project.eventVenue ? `📍 ${project.eventVenue}` : '',
      tiersText ? `\nTarifs :\n${tiersText}` : '',
      promoLink ? `\n👉 Infos & réservation directe : ${promoLink}` : '',
    ].filter(Boolean);
    return lines.join('\n');
  };

  const handleGenerateQrKit = async () => {
    if (!isPro) {
      return onOpenPricing(
        'Les tickets QR scannables et la génération de billets QR sont réservés uniquement aux comptes payants (Pro).'
      );
    }
    const total = qrBatches.reduce((sum, b) => sum + Math.max(0, Math.floor(b.count)), 0);
    if (total === 0) return notify('Indiquez au moins 1 billet à générer.');
    setBusy(true);
    setProgressText('Signature des billets QR...');
    try {
      const { manifest, tickets } = await generateQrTicketBatch({
        eventName: project.title,
        eventDate: project.eventDate,
        eventVenue: project.eventVenue,
        batches: qrBatches.map((b) => ({ category: b.category, count: b.count })),
      });
      saveProjectQrBatch(project.id, manifest, tickets);
      setQrManifest(manifest);
      setQrTickets(tickets);
      notify(`${tickets.length} billets QR uniques générés et signés !`);
    } finally {
      setBusy(false);
      setProgressText(null);
    }
  };

  const handleDownloadStandaloneScanner = async () => {
    if (!isPro) {
      return onOpenPricing(
        'Le scanner QR (intégré et fichier autonome .html) est réservé uniquement aux comptes payants (Pro).'
      );
    }
    if (!qrManifest) return;
    setBusy(true);
    try {
      const { blob, filename } = await buildStandaloneScannerHtml(qrManifest);
      downloadBlob(blob, filename);
      notify(`Scanner hors connexion prêt : ${filename}`);
    } finally {
      setBusy(false);
    }
  };

  const handleDownloadQrPdf = async () => {
    if (!isPro) {
      return onOpenPricing(
        'La planche PDF A4 prête à imprimer avec tous vos tickets QR uniques est réservée à l’offre Pro.'
      );
    }
    if (!qrManifest || qrTickets.length === 0) return;
    setBusy(true);
    setProgressText('Création de la planche PDF avec QR codes...');
    try {
      const { blob, filename } = await exportQrTicketSheetPdf(project, qrManifest, qrTickets);
      downloadBlob(blob, filename);
      notify(`Planche PDF QR téléchargée : ${filename}`);
    } finally {
      setBusy(false);
      setProgressText(null);
    }
  };

  const handleDownloadQrZip = async () => {
    if (!isPro) {
      return onOpenPricing(
        'Le kit complet ZIP (tickets QR, planche PDF, liste & scanner autonome) est réservé à l’offre Pro.'
      );
    }
    if (!qrManifest || qrTickets.length === 0) return;
    setBusy(true);
    setProgressText('Assemblage du kit complet (.zip)...');
    try {
      const { blob, filename } = await exportFullOfflineTicketKitZip(
        project,
        qrManifest,
        qrTickets
      );
      downloadBlob(blob, filename);
      notify(`Kit complet téléchargé : ${filename}`);
    } finally {
      setBusy(false);
      setProgressText(null);
    }
  };

  const handleExportVideo = async () => {
    if (!isPro) return onOpenPricing();
    setBusy(true);
    try {
      const res = await exportAnimatedInviteVideo(project, (pct) => {
        setProgressText(`Vidéo 9:16 : ${pct}%`);
      });
      if (res.supported && res.blob && res.filename) {
        downloadBlob(res.blob, res.filename);
        notify('Vidéo verticale 9:16 téléchargée.');
      } else {
        notify(res.fallbackNote || 'Export vidéo indisponible sur ce navigateur.');
      }
    } finally {
      setBusy(false);
      setProgressText(null);
    }
  };

  const handleImportGuests = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const buffer = await file.arrayBuffer();
    const wb = XLSX.read(buffer, { type: 'array' });
    const ws = wb.Sheets[wb.SheetNames[0]];
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(ws);
    const parsed: GuestBatchEntry[] = rows
      .map((row, idx): GuestBatchEntry | null => {
        const name = String(row.nom ?? row.name ?? row.Nom ?? row.Name ?? '').trim();
        if (!name) return null;
        const phone = String(row.telephone ?? row.phone ?? row.tel ?? '').trim();
        const tableName = String(row.table ?? row.Table ?? '').trim();
        const rawGroup = String(row.groupe ?? row.group ?? '').trim().toLowerCase();
        const group: GuestBatchEntry['group'] =
          rawGroup === 'famille' || rawGroup === 'amis' || rawGroup === 'vip' || rawGroup === 'collegues'
            ? rawGroup
            : '';
        return {
          id: `g_${Date.now()}_${idx}`,
          name,
          phone,
          tableName,
          group,
          serialNumber: `N° KS-${String(idx + 1).padStart(4, '0')}`,
        };
      })
      .filter((x): x is GuestBatchEntry => x !== null)
      .slice(0, 250);

    setGuests(parsed);
    if (user && parsed.length > 0) {
      await onSaveGuestList({
        id: `gl_${Date.now()}`,
        ownerId: user.uid,
        name: `Invités · ${project.title}`,
        guests: parsed,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      });
    }
    notify(`${parsed.length} invité(s) importé(s).`);
    e.target.value = '';
  };

  const handleBatchExport = async (mode: 'zip' | 'pdf') => {
    if (!isPro) return onOpenPricing();
    if (guests.length === 0) return notify('Importez d’abord votre liste CSV / Excel.');
    setBusy(true);
    try {
      const { blob, filename } = await exportBatchGuests({
        project,
        guests,
        mode,
        useGroupColors,
        onProgress: (done, total) => setProgressText(`Série : ${done} / ${total}`),
      });
      downloadBlob(blob, filename);
      notify(`Série générée : ${filename}`);
    } finally {
      setBusy(false);
      setProgressText(null);
    }
  };

  const handleConfirmRedate = async () => {
    const cloned = clonePackForNewDate(project, newDate, newTime, newVenue);
    onChangeProject(cloned);
    await onSaveProject(cloned);
    setRedateOpen(false);
    notify('Projet dupliqué pour la nouvelle date !');
  };

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200 pb-4">
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[42px] items-center gap-1 rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour
          </button>
          <div>
            <h1 className="font-serif text-xl font-bold text-[#0F0E12] sm:text-2xl">
              {project.title}
            </h1>
            <div className="text-xs text-stone-500 tabular-nums">
              {formatDimensionLabel(project.widthCm, project.heightCm, unit)} ·{' '}
              {isPro ? 'Export HD sans filigrane' : 'Standard avec filigrane'}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setRedateOpen(true)}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold hover:bg-stone-50"
        >
          <CalendarPlus className="h-4 w-4" />
          Refaire pour une nouvelle date
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm font-medium text-emerald-900">
          {statusMsg}
        </div>
      )}

      {progressText && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-2.5 text-sm font-semibold text-amber-900">
          {progressText}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Realistic Recto/Verso Stage */}
        <div className="space-y-4 rounded-2xl border border-stone-200 bg-stone-100 p-5 sm:p-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex gap-1 rounded-lg bg-white p-1">
              {(['recto', 'verso'] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setSide(s)}
                  className={`rounded px-3 py-1.5 text-xs font-bold capitalize ${
                    side === s ? 'bg-[#0F0E12] text-[#F2CE7A]' : 'text-stone-600'
                  }`}
                >
                  {s}
                </button>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {(['mat', 'brillant', 'texture'] as PaperFinish[]).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => onChangeProject({ ...project, paperFinish: f })}
                  className={`rounded border px-2.5 py-1 text-[11px] font-semibold capitalize ${
                    (project.paperFinish || 'mat') === f
                      ? 'border-[#0F0E12] bg-[#0F0E12] text-white'
                      : 'border-stone-300 bg-white text-stone-700'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-h-[340px] items-center justify-center py-4">
            <div
              className={
                project.type === 'ticket' || project.formatKey === 'carte_identite'
                  ? 'w-full max-w-[500px]'
                  : 'w-full max-w-[330px]'
              }
            >
              <DesignPreviewCard
                title={project.title}
                palette={project.palette}
                elements={project.elements}
                widthCm={project.widthCm}
                heightCm={project.heightCm}
                type={project.type}
                language={project.language}
                side={side}
                backSubtitle={project.backSubtitle}
                backMessage={project.backMessage}
                eventNames={project.eventNames}
                eventDate={project.eventDate}
                eventTime={project.eventTime}
                eventVenue={project.eventVenue}
                paperFinish={project.paperFinish}
                metallicFoil={project.metallicFoil}
                watermark={!isPro}
                qrLocked={!isPro}
                cmykPreview={cmykPreview}
                ecoBwPreview={ecoBw}
                qrPayload={isPro ? qrTickets[0]?.qrPayload : undefined}
                qrLabel={isPro ? qrTickets[0]?.category : undefined}
              />
              {project.type === 'ticket' && (
                isPro ? (
                  <div className="mt-2.5 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-emerald-800">
                    <QrCode className="h-3.5 w-3.5" />
                    {qrTickets.length > 0
                      ? `QR scannable signé actif (${qrTickets[0].serial} · série de ${qrTickets.length})`
                      : 'QR code scannable intégré sur la souche (prêt à imprimer)'}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() =>
                      onOpenPricing(
                        'Les tickets QR scannables et le scanner QR sont réservés aux comptes payants (Pro).'
                      )
                    }
                    className="mx-auto mt-2.5 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-amber-800 hover:underline"
                  >
                    <Lock className="h-3.5 w-3.5" />
                    Billet numéroté sans QR en gratuit · Débloquer les tickets QR avec Pro
                  </button>
                )
              )}
            </div>
          </div>

          <div className="flex flex-wrap justify-center gap-2 text-xs">
            <button
              type="button"
              onClick={() => setCmykPreview((v) => !v)}
              className={`rounded-lg border px-3 py-1.5 font-semibold ${
                cmykPreview
                  ? 'border-amber-600 bg-amber-50 text-amber-900'
                  : 'border-stone-300 bg-white text-stone-700'
              }`}
            >
              {cmykPreview ? copy.cmykMode : copy.screenMode}
            </button>
            <button
              type="button"
              onClick={() => setEcoBw((v) => !v)}
              className={`rounded-lg border px-3 py-1.5 font-semibold ${
                ecoBw
                  ? 'border-[#0F0E12] bg-[#0F0E12] text-white'
                  : 'border-stone-300 bg-white text-stone-700'
              }`}
            >
              {copy.ecoMode}
            </button>
          </div>
        </div>

        {/* Downloads, Home Printing, Certificate & Pro Extras */}
        <div className="space-y-4">
          {/* Quick Digital Export */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
            <h2 className="font-serif text-lg font-bold text-[#0F0E12]">Télécharger & Partager</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportImage('png')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#0F0E12] text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-50"
              >
                <Download className="h-3.5 w-3.5" />
                PNG {isPro ? 'HD' : '(filigrane)'}
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportImage('jpg')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg border border-stone-300 bg-white text-xs font-bold hover:bg-stone-50"
              >
                <Download className="h-3.5 w-3.5" />
                JPG léger
              </button>
            </div>
            <button
              type="button"
              disabled={busy}
              onClick={() => void handleWhatsAppShare()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-emerald-700 text-xs font-bold text-white hover:bg-emerald-800"
            >
              <Share2 className="h-4 w-4" />
              Partager sur WhatsApp
            </button>
          </div>

          {/* Home & Pro Printing (NO print ordering!) */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-3">
            <div className="flex items-center gap-2 font-serif text-lg font-bold text-[#0F0E12]">
              <Printer className="h-4 w-4 text-amber-700" />
              Imprimer chez vous ou en imprimerie
            </div>
            <p className="text-xs text-stone-600">{copy.noPrintOrderNote}</p>

            <div className="flex items-center gap-2">
              <select
                value={sheetSize}
                onChange={(e) => setSheetSize(e.target.value as PrintSheetSize)}
                className="min-h-[42px] rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-semibold"
              >
                <option value="a4">Feuille A4</option>
                <option value="us_letter">Feuille US Letter</option>
              </select>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleHomePdf()}
                className="inline-flex min-h-[42px] flex-1 items-center justify-center gap-1.5 rounded-lg bg-amber-500 px-3 text-xs font-bold text-[#0F0E12] hover:bg-amber-400"
              >
                {!isPro && <Lock className="h-3.5 w-3.5" />}
                {isPro ? 'PDF Maison (multi-cartes)' : 'PDF Maison · Pro'}
              </button>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleProPdf()}
              className="min-h-[44px] w-full rounded-lg border border-[#0F0E12] bg-[#0F0E12] px-3 text-xs font-bold text-[#F2CE7A] hover:bg-stone-800"
            >
              {isPro ? 'PDF Imprimeur 300 DPI (fond perdu 3 mm)' : 'PDF 300 DPI · Débloquer avec Pro'}
            </button>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePackZip()}
              className="inline-flex min-h-[42px] w-full items-center justify-center gap-2 rounded-lg border border-stone-300 bg-stone-50 text-xs font-bold text-stone-800 hover:bg-stone-100"
            >
              <FolderArchive className="h-4 w-4" />
              {isPro
                ? `Télécharger le Pack Complet (${packItems.length} pièces · ZIP)`
                : `Pack Événement ${packItems.length} pièces ZIP (Pro)`}
            </button>

            {/* Quick Print Guide */}
            <div className="rounded-lg bg-stone-50 p-3 text-xs text-stone-700 space-y-1">
              <div className="font-bold text-[#0F0E12]">{copy.printGuideTitle}</div>
              <div>• Papier recommandé : cartonné mat ou texturé 250–300 g.</div>
              <div>• Réglage d’impression : « Taille réelle / Échelle 100 % ».</div>
              <div>• Découpez proprement le long des fins traits de coupe.</div>
              <div>• Astuce couleur : activez « Aperçu CMJN » pour les tons très vifs.</div>
            </div>
          </div>

          {/* Ready-to-Print Certificate */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[#0F0E12]">Certificat Prêt à Imprimer</span>
              <span className="text-emerald-700">{certificate.scoreLabel}</span>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[11px] text-stone-700">
              {[
                ['300 DPI validé', certificate.dpi300Validated],
                ['Fond perdu 3 mm', certificate.bleed3mmIncluded],
                ['Zone de sécurité', certificate.safeZoneRespected],
                ['Polices & contrastes', certificate.fontsEmbedded && certificate.contrastAndLegibilityOk],
              ].map(([label, ok]) => (
                <div key={String(label)} className="flex items-center gap-1.5">
                  <CheckCircle2
                    className={`h-3.5 w-3.5 ${ok ? 'text-emerald-600' : 'text-amber-500'}`}
                  />
                  <span>{label}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Complete 6-Piece Coordinated Event Pack Preview */}
      <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-serif text-xl font-bold text-[#0F0E12]">
              Pack Événement complet ({packItems.length} pièces assorties)
            </h2>
            <p className="mt-0.5 text-xs text-stone-600">
              Invitation, carré 1:1, carte poche (format ID), ticket, statut WhatsApp 9:16, carte de remerciement et programme/menu — cliquez sur une pièce pour la prévisualiser ou la télécharger.
            </p>
          </div>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePackZip()}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A] hover:bg-stone-800"
          >
            <FolderArchive className="h-4 w-4" />
            {isPro ? 'Tout télécharger (ZIP)' : 'Débloquer le ZIP · Pro'}
          </button>
        </div>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {packItems.map((piece) => {
            const pieceLabel = piece.title.split(' · ').slice(1).join(' · ') || piece.title;
            return (
              <div
                key={piece.id}
                className="flex flex-col rounded-xl border border-stone-200 bg-stone-50 p-3"
              >
                <div className="flex min-h-[185px] items-center justify-center rounded-lg bg-stone-200/70 p-2.5">
                  <div
                    className={
                      piece.type === 'ticket' || piece.formatKey === 'carte_identite'
                        ? 'w-[94%]'
                        : piece.formatKey === 'statut_vertical'
                          ? 'w-[52%]'
                          : piece.formatKey === 'carre'
                            ? 'w-[74%]'
                            : 'w-[68%]'
                    }
                  >
                    <DesignPreviewCard
                      title={piece.title}
                      palette={piece.palette}
                      elements={piece.elements}
                      widthCm={piece.widthCm}
                      heightCm={piece.heightCm}
                      type={piece.type}
                      language={piece.language}
                      metallicFoil={piece.metallicFoil}
                      watermark={!isPro}
                      qrLocked={!isPro}
                      compact
                    />
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#0F0E12]">{pieceLabel}</div>
                    <div className="text-[11px] text-stone-500">
                      {formatDimensionLabel(piece.widthCm, piece.heightCm, unit)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onChangeProject(piece)}
                    className="shrink-0 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0F0E12] hover:bg-stone-100"
                  >
                    Ouvrir
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Animated Envelope Invitation & 9:16 Video */}
      <section className="rounded-2xl bg-[#0F0E12] p-5 text-[#FAF6EE] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl font-bold text-[#F2CE7A]">
              Invitation animée & Vidéo verticale 9:16
            </h2>
            <p className="mt-1 text-xs text-stone-300">
              Enveloppe accordée à votre palette ({project.palette.name}), dorure et mélodie optionnelle.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMusicEnabled((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-semibold"
          >
            {musicEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
            Son {musicEnabled ? 'activé' : 'coupé'}
          </button>
        </div>

        <div className="mt-4 flex flex-wrap gap-3">
          <button
            type="button"
            onClick={() => {
              setEnvelopeOpen((v) => !v);
              playChime();
            }}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#D9A441] px-4 text-xs font-bold text-[#0F0E12]"
          >
            <MailOpen className="h-4 w-4" />
            {envelopeOpen ? 'Refermer l’enveloppe' : 'Tester l’ouverture animée'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePublishOnline()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/25 px-4 text-xs font-semibold hover:bg-white/10"
          >
            <Link2 className="h-4 w-4" />
            Publier le lien animé en ligne
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportVideo()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-white/25 px-4 text-xs font-semibold hover:bg-white/10"
          >
            <Film className="h-4 w-4" />
            Exporter vidéo 9:16
          </button>
        </div>

        {envelopeOpen && (
          <div className="mt-5 flex justify-center">
            <div
              className="w-full max-w-[300px] rounded-xl border-2 p-4 shadow-2xl transition-all duration-500"
              style={{
                borderColor: project.palette.accent,
                background: project.palette.background,
              }}
            >
              <DesignPreviewCard
                title={project.title}
                palette={project.palette}
                elements={project.elements}
                widthCm={project.widthCm}
                heightCm={project.heightCm}
                type={project.type}
                language={project.language}
                metallicFoil={project.metallicFoil}
                qrPayload={qrTickets[0]?.qrPayload}
                qrLabel={qrTickets[0]?.category}
                compact
              />
            </div>
          </div>
        )}

        {publicLink && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-[#D9A441]/40 bg-white/5 p-3 text-xs">
            <span className="truncate font-mono text-[#F2CE7A]">{publicLink}</span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(publicLink);
                notify('Lien copié !');
              }}
              className="rounded bg-white px-2.5 py-1 font-bold text-[#0F0E12]"
            >
              Copier
            </button>
            <button
              type="button"
              onClick={() => {
                const id = new URL(publicLink).searchParams.get('invite');
                if (id) onOpenPublicPreview(id);
              }}
              className="rounded border border-white/25 px-2.5 py-1 font-semibold text-white"
            >
              Ouvrir
            </button>
          </div>
        )}
      </section>

      {/* Direct-to-Creator Ticket Marketing & Sales Showcase */}
      {project.type === 'ticket' && (
        <section className="space-y-4 rounded-2xl border border-amber-300/70 bg-amber-50/40 p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 font-serif text-xl font-bold text-[#0F0E12]">
                <Ticket className="h-5 w-5 text-amber-700" />
                Vente directe & Marketing (vers le créateur)
              </div>
              <p className="mt-1 text-xs text-stone-600">
                Publiez une vitrine présentant votre ticket QR scannable, vos tarifs et vos contacts : les acheteurs réservent et règlent directement auprès de vous, sans commission.
              </p>
            </div>
            <select
              value={ticketPromo.currency}
              onChange={(e) =>
                setTicketPromo((prev) => ({
                  ...prev,
                  currency: e.target.value as CurrencyCode,
                }))
              }
              className="h-10 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-bold"
            >
              {Object.values(CURRENCY_SPECS).map((c) => (
                <option key={c.code} value={c.code}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block space-y-1 text-xs font-semibold text-stone-700">
              Accroche de l’annonce
              <input
                type="text"
                value={ticketPromo.headline}
                onChange={(e) =>
                  setTicketPromo((prev) => ({ ...prev, headline: e.target.value }))
                }
                placeholder="Ex : Réservez vos places dès maintenant"
                className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-white px-3 text-sm font-normal"
              />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-stone-700">
              WhatsApp du créateur (avec indicatif)
              <input
                type="text"
                value={ticketPromo.creatorWhatsapp || ''}
                onChange={(e) =>
                  setTicketPromo((prev) => ({ ...prev, creatorWhatsapp: e.target.value }))
                }
                placeholder="Ex : +33 6 12 34 56 78"
                className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-white px-3 text-sm font-normal"
              />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-stone-700">
              Téléphone (optionnel)
              <input
                type="text"
                value={ticketPromo.creatorPhone || ''}
                onChange={(e) =>
                  setTicketPromo((prev) => ({ ...prev, creatorPhone: e.target.value }))
                }
                placeholder="Numéro d’appel direct"
                className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-white px-3 text-sm font-normal"
              />
            </label>
            <label className="block space-y-1 text-xs font-semibold text-stone-700">
              E-mail de contact (optionnel)
              <input
                type="email"
                value={ticketPromo.creatorEmail || ''}
                onChange={(e) =>
                  setTicketPromo((prev) => ({ ...prev, creatorEmail: e.target.value }))
                }
                placeholder="contact@exemple.com"
                className="min-h-[42px] w-full rounded-lg border border-stone-300 bg-white px-3 text-sm font-normal"
              />
            </label>
          </div>

          <label className="block space-y-1 text-xs font-semibold text-stone-700">
            Message marketing / programme
            <textarea
              rows={2}
              value={ticketPromo.description}
              onChange={(e) =>
                setTicketPromo((prev) => ({ ...prev, description: e.target.value }))
              }
              className="w-full rounded-lg border border-stone-300 bg-white p-2.5 text-sm font-normal"
            />
          </label>

          {/* Ticket Tiers */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-[#0F0E12]">
                Catégories & tarifs affichés
              </span>
              <button
                type="button"
                onClick={() =>
                  setTicketPromo((prev) => ({
                    ...prev,
                    tiers: [
                      ...prev.tiers,
                      {
                        id: `tier_${Date.now().toString(36)}`,
                        label: 'Table',
                        price: 50,
                        seatsInfo: '',
                      },
                    ],
                  }))
                }
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-stone-300 bg-white px-2.5 text-xs font-bold hover:bg-stone-50"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter un tarif
              </button>
            </div>
            <div className="space-y-2">
              {ticketPromo.tiers.map((tier, idx) => (
                <div
                  key={tier.id}
                  className="grid grid-cols-[1fr_110px_1fr_auto] items-center gap-2"
                >
                  <input
                    type="text"
                    value={tier.label}
                    onChange={(e) =>
                      setTicketPromo((prev) => ({
                        ...prev,
                        tiers: prev.tiers.map((x, i) =>
                          i === idx ? { ...x, label: e.target.value } : x
                        ),
                      }))
                    }
                    placeholder="Ex : Standard, VIP"
                    className="min-h-[38px] rounded-lg border border-stone-300 bg-white px-2.5 text-xs"
                  />
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={tier.price}
                    onChange={(e) =>
                      setTicketPromo((prev) => ({
                        ...prev,
                        tiers: prev.tiers.map((x, i) =>
                          i === idx ? { ...x, price: Number(e.target.value) } : x
                        ),
                      }))
                    }
                    className="min-h-[38px] rounded-lg border border-stone-300 bg-white px-2.5 text-xs tabular-nums"
                  />
                  <input
                    type="text"
                    value={tier.seatsInfo || ''}
                    onChange={(e) =>
                      setTicketPromo((prev) => ({
                        ...prev,
                        tiers: prev.tiers.map((x, i) =>
                          i === idx ? { ...x, seatsInfo: e.target.value } : x
                        ),
                      }))
                    }
                    placeholder="Ex : Places limitées"
                    className="min-h-[38px] rounded-lg border border-stone-300 bg-white px-2.5 text-xs"
                  />
                  <button
                    type="button"
                    aria-label="Supprimer tarif"
                    onClick={() =>
                      setTicketPromo((prev) => ({
                        ...prev,
                        tiers: prev.tiers.filter((_, i) => i !== idx),
                      }))
                    }
                    className="rounded-lg border border-rose-200 bg-white p-2 text-rose-600 hover:bg-rose-50"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              disabled={busy}
              onClick={() => void handlePublishTicketPromo()}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A] transition hover:bg-stone-800 disabled:opacity-60"
            >
              {isPro ? <Link2 className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
              {isPro ? 'Publier la vitrine de vente directe' : 'Publier la vitrine · Pro'}
            </button>
            <a
              href={buildWhatsAppTextUrl(buildPromoMarketingMessage())}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-emerald-700 px-4 text-xs font-bold text-white transition hover:bg-emerald-800"
            >
              <MessageCircle className="h-4 w-4" />
              Diffuser l’annonce sur WhatsApp
            </a>
          </div>

          {promoLink && (
            <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-300 bg-white p-3 text-xs">
              <span className="truncate font-mono text-[#0F0E12]">{promoLink}</span>
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard.writeText(promoLink);
                  notify('Lien de la vitrine copié !');
                }}
                className="rounded bg-[#0F0E12] px-2.5 py-1 font-bold text-[#F2CE7A]"
              >
                Copier
              </button>
              <button
                type="button"
                onClick={() => {
                  const id = new URL(promoLink).searchParams.get('invite');
                  if (id) onOpenPublicPreview(id);
                }}
                className="rounded border border-stone-300 px-2.5 py-1 font-semibold text-[#0F0E12]"
              >
                Voir la vitrine
              </button>
            </div>
          )}
        </section>
      )}

      {/* Offline Standalone QR Scanner & Signed Tickets Kit */}
      {project.type === 'ticket' && (
        <section className="space-y-4 rounded-2xl bg-[#0F0E12] bg-studio-stage p-5 text-[#FAF6EE]">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-2 font-serif text-xl font-bold text-[#F2CE7A]">
                <QrCode className="h-5 w-5" />
                Billets QR & Scanner hors connexion (hors application)
              </div>
              <p className="mt-1 text-xs text-stone-300">
                Générez des billets numérotés avec QR code unique et téléchargez un{' '}
                <strong className="text-[#F2CE7A]">scanner autonome (.html)</strong> qui fonctionne
                sur n’importe quel téléphone sans internet et en dehors de Karta Services.
              </p>
            </div>
            {!isPro && (
              <div className="rounded-lg border border-[#D9A441]/60 bg-[#D9A441]/15 px-3 py-1.5 text-[11px] font-semibold text-[#F6DA91]">
                Compte payant uniquement · Sans ticket QR ni scanner en gratuit
              </div>
            )}
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-stone-200">
                Quantités de billets à générer
              </span>
              <button
                type="button"
                onClick={() =>
                  setQrBatches((prev) => [
                    ...prev,
                    { id: `qb_${Date.now().toString(36)}`, category: 'Table', count: 5 },
                  ])
                }
                className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-white/25 bg-white/5 px-2.5 text-xs font-bold text-[#F2CE7A] hover:bg-white/10"
              >
                <Plus className="h-3.5 w-3.5" />
                Ajouter une catégorie
              </button>
            </div>
            <div className="space-y-2">
              {qrBatches.map((batch, idx) => (
                <div key={batch.id} className="grid grid-cols-[1fr_110px_auto] items-center gap-2">
                  <input
                    type="text"
                    value={batch.category}
                    onChange={(e) =>
                      setQrBatches((prev) =>
                        prev.map((x, i) => (i === idx ? { ...x, category: e.target.value } : x))
                      )
                    }
                    placeholder="Catégorie (ex : Standard, VIP)"
                    className="min-h-[40px] rounded-lg border border-white/20 bg-white/5 px-3 text-xs text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={batch.count}
                    onChange={(e) =>
                      setQrBatches((prev) =>
                        prev.map((x, i) =>
                          i === idx ? { ...x, count: Math.max(0, Number(e.target.value)) } : x
                        )
                      )
                    }
                    className="min-h-[40px] rounded-lg border border-white/20 bg-white/5 px-3 text-xs text-white tabular-nums"
                  />
                  <button
                    type="button"
                    aria-label="Retirer catégorie"
                    onClick={() => setQrBatches((prev) => prev.filter((_, i) => i !== idx))}
                    className="rounded-lg border border-rose-500/40 bg-rose-950/30 p-2 text-rose-300 hover:bg-rose-950/60"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleGenerateQrKit()}
            className="inline-flex min-h-[46px] items-center gap-2 rounded-lg bg-[#D9A441] px-5 text-xs font-bold text-[#0F0E12] transition hover:bg-[#E7B75A] disabled:opacity-60"
          >
            {isPro ? <QrCode className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
            {isPro
              ? qrManifest
                ? 'Régénérer une nouvelle série QR'
                : 'Générer les billets QR signés'
              : 'Débloquer les tickets QR & le scanner · Pro'}
          </button>

          {qrManifest && qrTickets.length > 0 && (
            <div className="space-y-3 rounded-xl border border-[#D9A441]/40 bg-white/5 p-4">
              <div className="text-xs text-[#F6DA91]">
                Série prête : <strong>{qrTickets.length} billets</strong> · ID{' '}
                <span className="font-mono">{qrManifest.eventId}</span>
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDownloadStandaloneScanner()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-3 text-xs font-bold text-[#0F0E12] hover:bg-[#E7B75A]"
                >
                  {isPro ? <Download className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {isPro ? 'Scanner hors connexion (.html)' : 'Scanner autonome (.html) · Pro'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDownloadQrPdf()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/5 px-3 text-xs font-bold text-white hover:bg-white/10"
                >
                  {isPro ? <Printer className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {isPro ? 'Planche PDF tickets QR (A4)' : 'Planche PDF QR (A4) · Pro'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleDownloadQrZip()}
                  className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-white/25 bg-white/5 px-3 text-xs font-bold text-white hover:bg-white/10"
                >
                  {isPro ? <FolderArchive className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                  {isPro ? 'Kit complet (.zip)' : 'Kit complet (.zip) · Pro'}
                </button>
                {onOpenScanner && (
                  <button
                    type="button"
                    onClick={() => {
                      if (!isPro) {
                        onOpenPricing(
                          'Le scanner QR hors connexion est réservé uniquement aux comptes payants (Pro).'
                        );
                        return;
                      }
                      onOpenScanner(qrManifest);
                    }}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg border border-[#D9A441]/60 bg-[#D9A441]/15 px-3 text-xs font-bold text-[#F2CE7A] hover:bg-[#D9A441]/25"
                  >
                    {isPro ? <ScanLine className="h-4 w-4" /> : <Lock className="h-4 w-4" />}
                    {isPro ? 'Ouvrir le scanner intégré' : 'Scanner QR intégré · Pro'}
                  </button>
                )}
              </div>
              <p className="text-[11px] text-stone-400">
                Chaque billet scanné passe au VERT une seule fois (DÉJÀ UTILISÉ en ROUGE au second scan). Envoyez le fichier HTML à vos contrôleurs par WhatsApp, câble ou e-mail : il fonctionne sans internet ni compte.
              </p>
            </div>
          )}
        </section>
      )}

      {/* Live Cloud RSVPs Panel */}
      {user && (
        <section className="space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-bold text-[#0F0E12]">
                Réponses RSVP reçues
              </h2>
              <p className="mt-0.5 text-xs text-stone-600 tabular-nums">
                {rsvps.length} réponse(s) · {attendingRsvps.length} présent(s) · {decliningCount} absent(s)
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void refreshRsvps()}
                disabled={rsvpsLoading}
                className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-300 bg-stone-50 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-100 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${rsvpsLoading ? 'animate-spin' : ''}`} />
                Actualiser
              </button>
              {rsvps.length > 0 && (
                <button
                  type="button"
                  onClick={handleExportRsvpsCsv}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold text-stone-800 hover:bg-stone-50"
                >
                  <Download className="h-3.5 w-3.5" />
                  Exporter CSV
                </button>
              )}
              {attendingRsvps.length > 0 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleImportRsvpsToBatch()}
                  className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg bg-[#0F0E12] px-3 text-xs font-bold text-[#F2CE7A] hover:bg-stone-800 disabled:opacity-60"
                >
                  {isPro ? <QrCode className="h-3.5 w-3.5" /> : <Lock className="h-3.5 w-3.5" />}
                  {project.type === 'ticket'
                    ? `Générer ${attendingRsvps.length} tickets QR`
                    : `Importer les présents (${attendingRsvps.length})`}
                </button>
              )}
            </div>
          </div>

          {rsvps.length === 0 ? (
            <p className="rounded-lg bg-stone-50 p-3.5 text-xs text-stone-600">
              Aucune réponse RSVP reçue pour le moment. Publiez votre lien d’invitation en ligne ci-dessus et partagez-le sur WhatsApp pour collecter les confirmations automatiquement.
            </p>
          ) : (
            <div className="max-h-[220px] overflow-y-auto rounded-lg border border-stone-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 text-stone-500">
                  <tr>
                    <th className="px-3 py-2">Invité</th>
                    <th className="px-3 py-2">Réponse</th>
                    <th className="px-3 py-2">Téléphone</th>
                    <th className="px-3 py-2">Message</th>
                    <th className="px-3 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {rsvps.map((r) => (
                    <tr key={r.id}>
                      <td className="px-3 py-2 font-medium text-[#0F0E12]">{r.name}</td>
                      <td className="px-3 py-2 font-semibold">
                        <span className={r.attending ? 'text-emerald-700' : 'text-rose-700'}>
                          {r.attending ? 'Présent(e)' : 'Absent(e)'}
                        </span>
                      </td>
                      <td className="px-3 py-2 text-stone-600 tabular-nums">{r.phone || '—'}</td>
                      <td className="px-3 py-2 text-stone-600 max-w-[200px] truncate">{r.message || '—'}</td>
                      <td className="px-3 py-2 text-right">
                        <button
                          type="button"
                          aria-label={`Supprimer ${r.name}`}
                          onClick={() => void handleDeleteRsvp(r.id)}
                          className="rounded p-1 text-stone-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* 200+ Guest Batch Personalization */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 font-serif text-xl font-bold text-[#0F0E12]">
              <Users className="h-5 w-5 text-amber-700" />
              Série personnalisée (200+ invités)
            </div>
            <p className="text-xs text-stone-600">
              Colonnes Excel/CSV acceptées : <span className="font-mono">nom, telephone, table, groupe</span> (famille, amis, vip, collegues).
            </p>
          </div>
          <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-lg border border-stone-300 bg-stone-50 px-3 text-xs font-bold hover:bg-stone-100">
            <FileSpreadsheet className="h-4 w-4" />
            Importer Excel / CSV
            <input
              type="file"
              accept=".csv,.xlsx,.xls"
              className="hidden"
              onChange={(e) => void handleImportGuests(e)}
            />
          </label>
        </div>

        <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
          <input
            type="checkbox"
            checked={useGroupColors}
            onChange={(e) => setUseGroupColors(e.target.checked)}
            className="h-4 w-4 accent-amber-600"
          />
          Différencier automatiquement les bordures selon le groupe :
          <span className="inline-flex flex-wrap gap-1.5">
            {Object.entries(DEFAULT_GUEST_GROUP_COLORS).map(([g, col]) => (
              <span key={g} className="inline-flex items-center gap-1 capitalize">
                <span className="h-2.5 w-2.5 rounded-full" style={{ background: col }} />
                {g}
              </span>
            ))}
          </span>
        </label>

        {guests.length > 0 && (
          <>
            <div className="max-h-[160px] overflow-y-auto rounded-lg border border-stone-200">
              <table className="w-full text-left text-xs">
                <thead className="bg-stone-50 text-stone-500">
                  <tr>
                    <th className="px-3 py-2">Invité</th>
                    <th className="px-3 py-2">Table</th>
                    <th className="px-3 py-2">Groupe</th>
                    <th className="px-3 py-2 text-right">WhatsApp</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-stone-100">
                  {guests.slice(0, 40).map((g) => (
                    <tr key={g.id}>
                      <td className="px-3 py-1.5 font-medium">{g.name}</td>
                      <td className="px-3 py-1.5 text-stone-600">{g.tableName || '—'}</td>
                      <td className="px-3 py-1.5 capitalize text-stone-600">{g.group || '—'}</td>
                      <td className="px-3 py-1.5 text-right">
                        <a
                          href={buildWhatsAppTextUrl(
                            `Bonjour ${g.name}, vous êtes invité(e) à ${project.eventNames || project.title} (${project.eventDate || ''}).`,
                            g.phone
                          )}
                          target="_blank"
                          rel="noreferrer"
                          className="font-semibold text-emerald-700 underline"
                        >
                          Envoyer
                        </a>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleBatchExport('pdf')}
                className="min-h-[42px] rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A]"
              >
                PDF multi-pages ({guests.length})
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleBatchExport('zip')}
                className="min-h-[42px] rounded-lg border border-stone-300 bg-white px-4 text-xs font-bold text-stone-800"
              >
                ZIP d’images nommées
              </button>
            </div>
          </>
        )}
      </section>

      {/* Redate Modal */}
      {redateOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
          <div className="w-full max-w-sm space-y-3 rounded-2xl bg-white p-5">
            <h3 className="font-serif text-lg font-bold">Refaire pour une nouvelle date</h3>
            <input
              type="text"
              placeholder="Nouvelle date"
              value={newDate}
              onChange={(e) => setNewDate(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-stone-300 px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Nouvelle heure"
              value={newTime}
              onChange={(e) => setNewTime(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-stone-300 px-3 text-sm"
            />
            <input
              type="text"
              placeholder="Nouveau lieu (optionnel)"
              value={newVenue}
              onChange={(e) => setNewVenue(e.target.value)}
              className="min-h-[42px] w-full rounded-lg border border-stone-300 px-3 text-sm"
            />
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRedateOpen(false)}
                className="min-h-[40px] rounded-lg border border-stone-300 px-3 text-xs font-semibold"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmRedate()}
                className="min-h-[40px] rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A]"
              >
                Dupliquer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
