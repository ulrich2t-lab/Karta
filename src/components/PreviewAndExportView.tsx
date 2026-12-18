import React, { useMemo, useState } from 'react';
import * as XLSX from 'xlsx';
import {
  CheckCircle2,
  Crown,
  Download,
  Film,
  FlipHorizontal,
  Link2,
  MailOpen,
  Package,
  Printer,
  Share2,
  Sparkles,
  Upload,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import type {
  DesignProject,
  GuestBatchEntry,
  LocalUserAccount,
  PaperFinish,
  PaymentProvider,
  PricingGridConfig,
  PrintOrder,
} from '../types/fetecarte.ts';
import { FORMAT_SPECS } from '../data/formats.ts';
import { PAYMENT_PROVIDERS, calculatePrintPriceXof } from '../data/offers.ts';
import {
  exportAnimatedInviteVideo,
  exportBatchGuests,
  exportPackAsZip,
  exportProjectBlob,
  exportProjectPrintPdf,
  generateQualityCertificate,
} from '../utils/canvasRenderer.ts';
import {
  buildWhatsAppTextUrl,
  downloadBlob,
  shareImageOnWhatsApp,
} from '../utils/shareUtils.ts';
import { processSimulatedPayment } from '../utils/paymentService.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface PreviewAndExportViewProps {
  project: DesignProject;
  packProjects: DesignProject[];
  user: LocalUserAccount | null;
  pricingGrid: PricingGridConfig;
  onCreatePrintOrder: (order: PrintOrder) => Promise<void>;
  onOpenPricing: () => void;
  onBackToStudio: () => void;
}

function playCelebratoryChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      const start = ctx.currentTime + idx * 0.14;
      gain.gain.setValueAtTime(0.001, start);
      gain.gain.exponentialRampToValueAtTime(0.08, start + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.48);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(start);
      osc.stop(start + 0.5);
    });
  } catch {
    // Ignore audio block if autoplay restricted
  }
}

export const PreviewAndExportView: React.FC<PreviewAndExportViewProps> = ({
  project: initialProject,
  packProjects,
  user,
  pricingGrid,
  onCreatePrintOrder,
  onOpenPricing,
  onBackToStudio,
}) => {
  const [activePackIdx, setActivePackIdx] = useState(0);
  const activeBase = packProjects[activePackIdx] ?? initialProject;

  const [side, setSide] = useState<'recto' | 'verso'>('recto');
  const [paperFinish, setPaperFinish] = useState<PaperFinish>(
    activeBase.paperFinish ?? 'mat'
  );
  const [goldFoil, setGoldFoil] = useState<boolean>(activeBase.goldFoil ?? true);

  const currentProject: DesignProject = useMemo(
    () => ({
      ...activeBase,
      paperFinish,
      goldFoil,
    }),
    [activeBase, paperFinish, goldFoil]
  );

  const certificate = useMemo(
    () => generateQualityCertificate(currentProject),
    [currentProject]
  );

  const isProUnlocked = user?.plan === 'pro';
  const [busyLabel, setBusyLabel] = useState<string | null>(null);
  const [progressPct, setProgressPct] = useState<number>(0);
  const [feedbackMsg, setFeedbackMsg] = useState<string | null>(null);

  // Invitation animée + lien en ligne
  const [envelopeOpen, setEnvelopeOpen] = useState(false);
  const [musicOn, setMusicOn] = useState(true);
  const [onlineLink, setOnlineLink] = useState<string | null>(null);

  // Production en série (Excel/CSV)
  const [guests, setGuests] = useState<GuestBatchEntry[]>([]);
  const [batchProgress, setBatchProgress] = useState<{ done: number; total: number } | null>(
    null
  );

  // Commande d'impression
  const [showPrintModal, setShowPrintModal] = useState(false);
  const [printQty, setPrintQty] = useState(100);
  const [printPaper, setPrintPaper] = useState<PaperFinish>('carton_epais');
  const [printFinish, setPrintFinish] = useState<
    'standard' | 'pelliculage' | 'dorure' | 'coins_arrondis'
  >('dorure');
  const [deliveryMode, setDeliveryMode] = useState<'retrait' | 'livraison'>('retrait');
  const [deliveryAddress, setDeliveryAddress] = useState('');
  const [printProvider, setPrintProvider] = useState<PaymentProvider>('orange_money');
  const [printRef, setPrintRef] = useState(user?.phone ?? '');
  const [printSubmitting, setPrintSubmitting] = useState(false);

  const printTotalXof = calculatePrintPriceXof(pricingGrid, {
    formatKey: currentProject.formatKey,
    quantity: printQty,
    paper: printPaper,
    finish: printFinish,
    deliveryMode,
  });

  const requireProOrNotify = (): boolean => {
    if (isProUnlocked) return true;
    setFeedbackMsg(
      'Activez l’offre FêteCarte Studio Pro dans Tarifs pour exporter en HD sans filigrane, télécharger le Pack ZIP et lancer la série.'
    );
    return false;
  };

  const handleDownloadPng = async () => {
    if (!requireProOrNotify()) return;
    setBusyLabel('Rendu PNG HD 300 DPI...');
    try {
      const { blob, filename } = await exportProjectBlob(currentProject, {
        format: 'png',
        watermark: false,
        side,
      });
      downloadBlob(blob, filename);
      setFeedbackMsg('PNG haute définition sans filigrane téléchargé.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (!requireProOrNotify()) return;
    setBusyLabel('Génération PDF imprimeur 300 DPI (fond perdu 3 mm)...');
    try {
      const { blob, filename } = await exportProjectPrintPdf(currentProject, false);
      downloadBlob(blob, filename);
      setFeedbackMsg('PDF imprimeur 300 DPI avec traits de coupe téléchargé.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleShareWhatsApp = async () => {
    setBusyLabel('Préparation image légère WhatsApp...');
    try {
      const { blob, filename } = await exportProjectBlob(currentProject, {
        format: 'whatsapp_jpg',
        watermark: !isProUnlocked,
      });
      await shareImageOnWhatsApp({
        blob,
        filename,
        title: currentProject.title,
        message: `Invitation « ${currentProject.title} » — ${currentProject.eventDate || ''} ${currentProject.eventVenue || ''}`.trim(),
      });
      setFeedbackMsg('Visuel prêt pour WhatsApp.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleDownloadPackZip = async () => {
    if (!requireProOrNotify()) return;
    setBusyLabel('Préparation du Pack événement ZIP...');
    setProgressPct(5);
    try {
      const items = packProjects.length > 0 ? packProjects : [currentProject];
      const { blob, filename } = await exportPackAsZip(
        items.map((p) => ({ ...p, paperFinish, goldFoil })),
        certificate,
        (pct, lbl) => {
          setProgressPct(pct);
          setBusyLabel(lbl);
        }
      );
      downloadBlob(blob, filename);
      setFeedbackMsg('Pack événement complet + Certificat prêt à imprimer téléchargé !');
    } finally {
      setBusyLabel(null);
      setProgressPct(0);
    }
  };

  const handlePublishOnlineInvite = async () => {
    setBusyLabel('Création du lien d’invitation animée...');
    try {
      const res = await fetch('/api/public/invitation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          project: currentProject,
          musicEnabled: musicOn,
        }),
      });
      if (!res.ok) throw new Error('Serveur indisponible');
      const data = (await res.json()) as { id: string };
      const url = `${window.location.origin}${window.location.pathname}#/invitation/${data.id}`;
      setOnlineLink(url);
      setFeedbackMsg('Lien d’invitation animée en ligne créé !');
    } catch {
      setFeedbackMsg('Impossible de joindre le serveur pour publier le lien en ligne.');
    } finally {
      setBusyLabel(null);
    }
  };

  const handleExportVideo = async () => {
    if (!requireProOrNotify()) return;
    setBusyLabel('Enregistrement vidéo verticale 9:16...');
    setProgressPct(0);
    try {
      const res = await exportAnimatedInviteVideo(currentProject, (pct) =>
        setProgressPct(pct)
      );
      if (res.supported && res.blob && res.filename) {
        downloadBlob(res.blob, res.filename);
        setFeedbackMsg('Vidéo verticale 9:16 prête pour statut WhatsApp !');
      } else {
        setFeedbackMsg(
          res.fallbackNote ||
            'Export vidéo indisponible sur cet appareil : utilisez le lien d’invitation animée.'
        );
      }
    } finally {
      setBusyLabel(null);
      setProgressPct(0);
    }
  };

  const handleImportGuestSheet = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const buffer = await file.arrayBuffer();
      const workbook = XLSX.read(buffer, { type: 'array' });
      const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);
      const parsed = rows
        .map((row, idx): GuestBatchEntry | null => {
          const nameVal =
            row.nom ?? row.Nom ?? row.NOM ?? row.name ?? row.Name ?? Object.values(row)[0];
          const phoneVal =
            row.telephone ?? row.Téléphone ?? row.tel ?? row.phone ?? row.Phone ?? '';
          const tableVal =
            row.table ?? row.Table ?? row.TABLE ?? row.place ?? '';
          const nameStr = String(nameVal ?? '').trim();
          if (!nameStr) return null;
          return {
            id: `gst_${idx}_${Date.now().toString(36)}`,
            name: nameStr.slice(0, 60),
            phone: String(phoneVal ?? '').trim().slice(0, 24),
            tableName: String(tableVal ?? '').trim().slice(0, 30),
            serialNumber: `N° FC-${String(idx + 1).padStart(4, '0')}`,
          };
        })
        .filter((x): x is GuestBatchEntry => x !== null);
      setGuests(parsed);
      setFeedbackMsg(`${parsed.length} invité(s) importé(s) avec succès.`);
    } catch {
      setFeedbackMsg(
        'Format non reconnu. Utilisez un fichier Excel (.xlsx) ou CSV avec colonnes : nom, telephone, table.'
      );
    }
    e.target.value = '';
  };

  const handleGenerateSampleBatch = (count: number) => {
    const firstNames = [
      'Aïchatou',
      'Moussa',
      'Fati',
      'Ibrahim',
      'Mariama',
      'Oumarou',
      'Zeinabou',
      'Abdoulaye',
      'Hadiza',
      'Soumana',
    ];
    const lastNames = ['Maïga', 'Issoufou', 'Diallo', 'Abdou', 'Garba', 'Amadou', 'Sani'];
    const list: GuestBatchEntry[] = Array.from({ length: count }, (_, idx) => ({
      id: `demo_${idx}`,
      name: `${firstNames[idx % firstNames.length]} ${lastNames[idx % lastNames.length]}`,
      phone: `90${String(100000 + idx).slice(0, 6)}`,
      tableName: `Table ${Math.floor(idx / 8) + 1}`,
      serialNumber: `N° FC-${String(idx + 1).padStart(4, '0')}`,
    }));
    setGuests(list);
    setFeedbackMsg(`${count} invités prêts pour test de production en série.`);
  };

  const handleRunBatchExport = async (mode: 'zip' | 'pdf') => {
    if (!requireProOrNotify() || guests.length === 0) return;
    setBatchProgress({ done: 0, total: guests.length });
    try {
      const { blob, filename } = await exportBatchGuests({
        project: currentProject,
        guests,
        mode,
        onProgress: (done, total) => setBatchProgress({ done, total }),
      });
      downloadBlob(blob, filename);
      setFeedbackMsg(
        mode === 'pdf'
          ? `PDF imprimeur multi-pages généré pour ${guests.length} invités.`
          : `Archive ZIP générée avec ${guests.length} visuels nommés.`
      );
    } finally {
      setBatchProgress(null);
    }
  };

  const handleSubmitPrintOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setPrintSubmitting(true);
    try {
      await processSimulatedPayment({
        user,
        provider: printProvider,
        accountRef: printRef,
        kind: 'impression',
        label: `Impression ${printQty}× ${FORMAT_SPECS[currentProject.formatKey].label}`,
        amountXof: printTotalXof,
      });

      const now = new Date().toISOString();
      const order: PrintOrder = {
        id: `prt_${Date.now().toString(36)}`,
        userId: user?.id ?? 'local_user',
        userName: user?.firstName ?? 'Client FêteCarte',
        userPhone: user?.phone ?? printRef,
        projectId: currentProject.id,
        projectTitle: currentProject.title,
        formatLabel: FORMAT_SPECS[currentProject.formatKey].label,
        quantity: printQty,
        paper: printPaper,
        finish: printFinish,
        deliveryMode,
        deliveryAddress: deliveryMode === 'livraison' ? deliveryAddress : undefined,
        totalXof: printTotalXof,
        paymentProvider: printProvider,
        status: 'Reçue',
        createdAt: now,
        updatedAt: now,
      };
      await onCreatePrintOrder(order);
      setShowPrintModal(false);
      setFeedbackMsg(
        `Commande d’impression reçue (${printQty} ex. · ${printTotalXof.toLocaleString('fr-FR')} FCFA). Suivi disponible dans « Mes créations ».`
      );
    } catch (err) {
      setFeedbackMsg(
        err instanceof Error ? err.message : 'Erreur commande d’impression.'
      );
    } finally {
      setPrintSubmitting(false);
    }
  };

  return (
    <div className="space-y-8 pb-12">
      {/* EN-TÊTE */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <button
            type="button"
            onClick={onBackToStudio}
            className="text-xs font-semibold text-stone-600 hover:text-stone-900"
          >
            ← Retour au Studio
          </button>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-stone-900 mt-1">
            Aperçu réaliste, Exports HD & Série
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowPrintModal(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-5 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400 min-h-[44px]"
        >
          <Printer className="w-4 h-4" />
          Commander l’impression
        </button>
      </div>

      {feedbackMsg && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-3.5 text-xs sm:text-sm font-medium text-[#1F1863] flex flex-wrap items-center justify-between gap-2">
          <span>{feedbackMsg}</span>
          {!isProUnlocked && (
            <button
              type="button"
              onClick={onOpenPricing}
              className="rounded-lg bg-[#1F1863] px-3 py-1.5 text-xs font-bold text-white"
            >
              Activer Pro
            </button>
          )}
        </div>
      )}

      {busyLabel && (
        <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-2">
          <p className="text-xs font-bold text-[#1F1863]">{busyLabel}</p>
          {progressPct > 0 && (
            <div className="h-2 w-full rounded-full bg-stone-100 overflow-hidden">
              <div
                className="h-full bg-[#1F1863] transition-all"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          )}
        </div>
      )}

      {/* SÉLECTEUR DE PIÈCE DU PACK */}
      {packProjects.length > 1 && (
        <div className="flex flex-wrap gap-2">
          {packProjects.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActivePackIdx(idx)}
              className={`rounded-xl px-3.5 py-2 text-xs font-bold transition-colors min-h-[40px] ${
                activePackIdx === idx
                  ? 'bg-[#1F1863] text-white'
                  : 'bg-white border border-stone-200 text-stone-700 hover:bg-stone-50'
              }`}
            >
              {FORMAT_SPECS[item.formatKey].product} · {FORMAT_SPECS[item.formatKey].label.split(' ')[0]}
            </button>
          ))}
        </div>
      )}

      {/* APERÇU RÉALISTE RECTO/VERSO + CERTIFICAT + EXPORTS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-3xl border border-stone-200 bg-atelier-stage p-5 sm:p-8 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setSide((s) => (s === 'recto' ? 'verso' : 'recto'))}
              className="inline-flex items-center gap-1.5 rounded-xl bg-white border border-stone-300 px-3.5 py-2 text-xs font-bold text-stone-800 hover:bg-stone-50 min-h-[40px]"
            >
              <FlipHorizontal className="w-4 h-4 text-[#1F1863]" />
              Retourner ({side === 'recto' ? 'Voir Verso' : 'Voir Recto'})
            </button>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'mat', label: 'Mat' },
                  { id: 'brillant', label: 'Brillant' },
                  { id: 'texture', label: 'Texturé' },
                ] as const
              ).map((pf) => (
                <button
                  key={pf.id}
                  type="button"
                  onClick={() => setPaperFinish(pf.id)}
                  className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                    paperFinish === pf.id
                      ? 'bg-[#1F1863] text-white'
                      : 'bg-white text-stone-700 border border-stone-200'
                  }`}
                >
                  {pf.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setGoldFoil((g) => !g)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold ${
                  goldFoil
                    ? 'bg-amber-500 text-stone-950'
                    : 'bg-white text-stone-700 border border-stone-200'
                }`}
              >
                Dorure {goldFoil ? 'ON' : 'OFF'}
              </button>
            </div>
          </div>

          <div className="py-2 flex items-center justify-center transition-transform duration-500">
            <DesignPreviewCard
              title={currentProject.title}
              type={currentProject.type}
              formatKey={currentProject.formatKey}
              widthCm={currentProject.widthCm}
              heightCm={currentProject.heightCm}
              palette={currentProject.palette}
              elements={currentProject.elements}
              language={currentProject.language}
              side={side}
              eventNames={currentProject.eventNames}
              backMessage={`${currentProject.eventDate || ''} · ${currentProject.eventVenue || ''}`}
              paperFinish={paperFinish}
              goldFoil={goldFoil}
              watermark={!isProUnlocked}
              maxWidthPx={currentProject.type === 'ticket' ? 460 : 320}
            />
          </div>
        </div>

        {/* COLONNE DROITE : CERTIFICAT + EXPORTS + PACK ZIP */}
        <div className="lg:col-span-5 space-y-5">
          {/* CERTIFICAT PRÊT À IMPRIMER */}
          <div className="rounded-2xl border border-emerald-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                Certificat « Prêt à imprimer »
              </p>
              <span className="text-xs font-bold text-emerald-700">
                {certificate.scoreLabel}
              </span>
            </div>
            <ul className="space-y-2 text-xs text-stone-700">
              {[
                { ok: certificate.dpi300Validated, label: 'Résolution 300 DPI validée' },
                { ok: certificate.bleed3mmIncluded, label: 'Fond perdu 3 mm inclus' },
                { ok: certificate.safeZoneRespected, label: 'Zone de sécurité respectée' },
                { ok: certificate.fontsEmbedded, label: 'Polices Google Fonts intégrées' },
                {
                  ok: certificate.contrastAndLegibilityOk,
                  label: 'Contrastes & lisibilité vérifiés',
                },
              ].map((row) => (
                <li key={row.label} className="flex items-center gap-2">
                  <CheckCircle2
                    className={`w-4 h-4 shrink-0 ${
                      row.ok ? 'text-emerald-600' : 'text-amber-500'
                    }`}
                  />
                  <span>{row.label}</span>
                </li>
              ))}
            </ul>
          </div>

          {/* EXPORTS HD & PACK */}
          <div className="rounded-2xl border border-stone-200 bg-white p-5 space-y-3">
            <div className="flex items-center justify-between">
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Téléchargement HD sans filigrane
              </p>
              {!isProUnlocked && (
                <span className="text-[11px] font-bold text-[#B45309] flex items-center gap-1">
                  <Crown className="w-3.5 h-3.5" /> Pro requis
                </span>
              )}
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleDownloadPng}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 py-3 text-xs font-bold text-white hover:bg-stone-800 min-h-[44px]"
              >
                <Download className="w-4 h-4" />
                PNG HD 300 DPI
              </button>
              <button
                type="button"
                onClick={handleDownloadPdf}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1F1863] py-3 text-xs font-bold text-white hover:bg-[#17124A] min-h-[44px]"
              >
                <Printer className="w-4 h-4" />
                PDF Imprimeur
              </button>
            </div>

            <button
              type="button"
              onClick={handleDownloadPackZip}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-500 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400 min-h-[44px]"
            >
              <Package className="w-4 h-4" />
              Télécharger le Pack Événement complet (ZIP)
            </button>

            <button
              type="button"
              onClick={handleShareWhatsApp}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-xs font-bold text-white hover:bg-emerald-700 min-h-[44px]"
            >
              <Share2 className="w-4 h-4" />
              Partager version légère WhatsApp
            </button>
          </div>
        </div>
      </div>

      {/* SECTION INVITATION ANIMÉE & EXPORT VIDÉO 9:16 */}
      <section className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
        <div className="lg:col-span-6 space-y-4">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B45309]">
            Expérience Numérique Mémorable
          </p>
          <h2 className="font-display text-2xl font-bold text-stone-900">
            Invitation animée : enveloppe, dorure & vidéo 9:16
          </h2>
          <p className="text-sm text-stone-600 leading-relaxed">
            Touchez l’enveloppe pour voir l’ouverture animée avec carillon optionnel, générez votre page d’invitation en ligne ou exportez une courte vidéo verticale 9:16 prête pour vos statuts WhatsApp.
          </p>

          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !envelopeOpen;
                setEnvelopeOpen(next);
                if (next && musicOn) playCelebratoryChime();
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-[#1F1863] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#17124A] min-h-[44px]"
            >
              <MailOpen className="w-4 h-4" />
              {envelopeOpen ? 'Refermer l’enveloppe' : 'Ouvrir l’invitation animée'}
            </button>

            <button
              type="button"
              onClick={() => setMusicOn((m) => !m)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-3.5 py-2.5 text-xs font-bold text-stone-700 min-h-[44px]"
            >
              {musicOn ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              Musique {musicOn ? 'active' : 'coupée'}
            </button>
          </div>

          <div className="flex flex-wrap gap-2 pt-2">
            <button
              type="button"
              onClick={handlePublishOnlineInvite}
              className="inline-flex items-center gap-2 rounded-xl border border-[#1F1863] px-4 py-2.5 text-xs font-bold text-[#1F1863] hover:bg-indigo-50 min-h-[44px]"
            >
              <Link2 className="w-4 h-4" />
              Créer le lien d’invitation en ligne
            </button>
            <button
              type="button"
              onClick={handleExportVideo}
              className="inline-flex items-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-stone-800 min-h-[44px]"
            >
              <Film className="w-4 h-4" />
              Exporter vidéo 9:16 WhatsApp
            </button>
          </div>

          {onlineLink && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs space-y-2">
              <p className="font-bold text-emerald-950">Lien d’invitation prêt :</p>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  readOnly
                  value={onlineLink}
                  className="flex-1 rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-xs font-mono"
                />
                <a
                  href={onlineLink}
                  className="rounded-lg bg-emerald-700 px-3 py-1.5 font-bold text-white"
                >
                  Ouvrir
                </a>
              </div>
            </div>
          )}
        </div>

        <div className="lg:col-span-6 flex items-center justify-center">
          <div className="relative w-full max-w-sm rounded-3xl bg-gradient-to-br from-[#171449] to-[#2D1E12] p-6 text-center shadow-xl overflow-hidden min-h-[340px] flex flex-col items-center justify-center">
            {!envelopeOpen ? (
              <button
                type="button"
                onClick={() => {
                  setEnvelopeOpen(true);
                  if (musicOn) playCelebratoryChime();
                }}
                className="group space-y-4 cursor-pointer"
              >
                <div className="mx-auto w-56 h-36 rounded-2xl border-2 border-amber-400/70 bg-[#FAF6EE] relative shadow-2xl flex items-center justify-center transition-transform group-hover:scale-105">
                  <div className="w-12 h-12 rounded-full bg-amber-500 text-stone-950 font-display font-bold flex items-center justify-center shadow-md">
                    FC
                  </div>
                </div>
                <p className="text-xs font-bold uppercase tracking-[0.2em] text-amber-300">
                  Touchez pour ouvrir l’invitation
                </p>
              </button>
            ) : (
              <div className="w-full space-y-3 animate-[fadeIn_0.5s_ease-out]">
                <DesignPreviewCard
                  title={currentProject.title}
                  type={currentProject.type}
                  formatKey={currentProject.formatKey}
                  widthCm={currentProject.widthCm}
                  heightCm={currentProject.heightCm}
                  palette={currentProject.palette}
                  elements={currentProject.elements}
                  goldFoil
                  maxWidthPx={210}
                />
                <p className="text-xs text-amber-200 font-semibold flex items-center justify-center gap-1">
                  <Sparkles className="w-3.5 h-3.5" /> Enveloppe ouverte · Dorure animée
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* SECTION PRODUCTION EN SÉRIE PERSONNALISÉE (200+ INVITÉS) */}
      <section className="rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B45309] flex items-center gap-1.5">
              <Users className="w-4 h-4" /> Production en série · Jusqu’à 200+ invités
            </p>
            <h2 className="font-display text-2xl font-bold text-stone-900 mt-1">
              Une carte personnalisée avec le nom et la table de chaque invité
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Importez un fichier Excel (.xlsx) ou CSV (colonnes : nom, téléphone, table). Les tickets reçoivent aussi une numérotation décorative automatique en série.
            </p>
          </div>

          <div className="flex flex-wrap gap-2 shrink-0">
            <label className="inline-flex items-center gap-2 rounded-xl bg-[#1F1863] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#17124A] cursor-pointer min-h-[44px]">
              <Upload className="w-4 h-4" />
              Importer Excel / CSV
              <input
                type="file"
                accept=".xlsx,.xls,.csv"
                onChange={handleImportGuestSheet}
                className="hidden"
              />
            </label>
            <button
              type="button"
              onClick={() => handleGenerateSampleBatch(200)}
              className="rounded-xl border border-stone-300 px-4 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50 min-h-[44px]"
            >
              Simuler 200 invités
            </button>
          </div>
        </div>

        {batchProgress && (
          <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold text-[#1F1863]">
              <span>Traitement par petits groupes (pour préserver votre téléphone)…</span>
              <span className="font-mono tabular-nums">
                {batchProgress.done} / {batchProgress.total}
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-white overflow-hidden">
              <div
                className="h-full bg-[#1F1863] transition-all"
                style={{
                  width: `${Math.round(
                    (batchProgress.done / Math.max(1, batchProgress.total)) * 100
                  )}%`,
                }}
              />
            </div>
          </div>
        )}

        {guests.length > 0 && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm font-bold text-stone-800">
                {guests.length} invité(s) prêt(s) pour la série
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={Boolean(batchProgress)}
                  onClick={() => void handleRunBatchExport('pdf')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-50 min-h-[44px]"
                >
                  <Printer className="w-4 h-4" />
                  PDF multi-pages imprimeur
                </button>
                <button
                  type="button"
                  disabled={Boolean(batchProgress)}
                  onClick={() => void handleRunBatchExport('zip')}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-stone-950 hover:bg-amber-400 disabled:opacity-50 min-h-[44px]"
                >
                  <Package className="w-4 h-4" />
                  ZIP d’images nommées
                </button>
              </div>
            </div>

            <div className="max-h-72 overflow-y-auto rounded-xl border border-stone-200 divide-y divide-stone-100">
              {guests.slice(0, 50).map((g) => (
                <div
                  key={g.id}
                  className="flex flex-wrap items-center justify-between gap-2 px-4 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-bold text-stone-900">{g.name}</span>
                    {g.tableName && (
                      <span className="ml-2 text-stone-500">· {g.tableName}</span>
                    )}
                    <span className="ml-2 font-mono text-[#B45309]">{g.serialNumber}</span>
                  </div>
                  <a
                    href={buildWhatsAppTextUrl(
                      `Bonjour ${g.name}, voici votre invitation personnelle pour « ${currentProject.title} » (${g.tableName || 'Table réservée'}).`,
                      g.phone
                    )}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 border border-emerald-200 px-3 py-1.5 font-bold text-emerald-800 hover:bg-emerald-100"
                  >
                    <Share2 className="w-3.5 h-3.5" />
                    WhatsApp
                  </a>
                </div>
              ))}
              {guests.length > 50 && (
                <p className="px-4 py-2 text-[11px] text-stone-500">
                  + {guests.length - 50} autres invités inclus dans l’export ZIP / PDF…
                </p>
              )}
            </div>
          </div>
        )}
      </section>

      {/* MODALE COMMANDE D'IMPRESSION */}
      {showPrintModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-stone-950/60 p-4 overflow-y-auto">
          <form
            onSubmit={handleSubmitPrintOrder}
            className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl border border-stone-200 space-y-4 my-6"
          >
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
                  Atelier d’impression · Niger
                </p>
                <h3 className="font-display text-xl font-bold text-stone-900">
                  Commander l’impression papier
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShowPrintModal(false)}
                className="rounded-lg p-1.5 text-stone-500 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Quantité
                </label>
                <input
                  type="number"
                  min={10}
                  max={5000}
                  step={10}
                  value={printQty}
                  onChange={(e) => setPrintQty(Math.max(10, Number(e.target.value)))}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm font-mono"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Papier
                </label>
                <select
                  value={printPaper}
                  onChange={(e) => setPrintPaper(e.target.value as PaperFinish)}
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                >
                  <option value="mat">Couché mat 300g</option>
                  <option value="brillant">Couché brillant 300g</option>
                  <option value="texture">Papier texturé création</option>
                  <option value="carton_epais">Carton épais 400g</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Finition
                </label>
                <select
                  value={printFinish}
                  onChange={(e) =>
                    setPrintFinish(
                      e.target.value as
                        | 'standard'
                        | 'pelliculage'
                        | 'dorure'
                        | 'coins_arrondis'
                    )
                  }
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                >
                  <option value="standard">Coupe standard</option>
                  <option value="pelliculage">Pelliculage doux</option>
                  <option value="dorure">Dorure à chaud</option>
                  <option value="coins_arrondis">Coins arrondis</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Réception
                </label>
                <select
                  value={deliveryMode}
                  onChange={(e) =>
                    setDeliveryMode(e.target.value as 'retrait' | 'livraison')
                  }
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                >
                  <option value="retrait">Retrait atelier</option>
                  <option value="livraison">
                    Livraison (+{pricingGrid.deliveryFeeXof} F)
                  </option>
                </select>
              </div>
            </div>

            {deliveryMode === 'livraison' && (
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Adresse de livraison
                </label>
                <input
                  type="text"
                  required
                  value={deliveryAddress}
                  onChange={(e) => setDeliveryAddress(e.target.value)}
                  placeholder="Quartier, repère, ville..."
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Moyen de paiement
                </label>
                <select
                  value={printProvider}
                  onChange={(e) =>
                    setPrintProvider(e.target.value as PaymentProvider)
                  }
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                >
                  {PAYMENT_PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Numéro / Réf.
                </label>
                <input
                  type="text"
                  required
                  value={printRef}
                  onChange={(e) => setPrintRef(e.target.value)}
                  placeholder="Ex : 90 12 34 56"
                  className="w-full rounded-xl border border-stone-300 px-3 py-2 text-sm"
                />
              </div>
            </div>

            <div className="rounded-xl bg-[#FAF9F6] border border-stone-200 p-3.5 flex items-center justify-between">
              <span className="text-xs font-bold text-stone-600 uppercase">Total calculé</span>
              <span className="font-mono text-xl font-bold text-[#1F1863] tabular-nums">
                {printTotalXof.toLocaleString('fr-FR')} FCFA
              </span>
            </div>

            <button
              type="submit"
              disabled={printSubmitting}
              className="w-full rounded-xl bg-[#1F1863] py-3 text-sm font-bold text-white hover:bg-[#17124A] disabled:opacity-50 min-h-[48px]"
            >
              {printSubmitting
                ? 'Enregistrement...'
                : 'Confirmer la commande d’impression'}
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
