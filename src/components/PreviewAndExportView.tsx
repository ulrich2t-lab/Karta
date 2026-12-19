import React, { useMemo, useState } from 'react';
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
  MailOpen,
  Printer,
  Share2,
  Users,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  DesignProject,
  GuestBatchEntry,
  MeasureUnit,
  PaperFinish,
  PrintSheetSize,
  SavedGuestList,
  StudioBrief,
  UiLanguage,
  UserProfile,
} from '../types/karta.ts';
import { formatDimensionLabel } from '../data/formats.ts';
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
  onOpenPricing: () => void;
  onOpenPublicPreview: (id: string) => void;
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

  // Clone for new date
  const [redateOpen, setRedateOpen] = useState(false);
  const [newDate, setNewDate] = useState(project.eventDate || '');
  const [newTime, setNewTime] = useState(project.eventTime || '');
  const [newVenue, setNewVenue] = useState(project.eventVenue || '');

  const certificate = useMemo(() => generateQualityCertificate(project), [project]);

  const notify = (msg: string) => {
    setStatusMsg(msg);
    setTimeout(() => setStatusMsg(null), 4000);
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
        ecoBw,
        side,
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
      const { blob, filename } = await exportProjectPrintPdf(project, false, ecoBw);
      downloadBlob(blob, filename);
      notify(`PDF 300 DPI téléchargé (${filename}).`);
    } finally {
      setBusy(false);
    }
  };

  const handleHomePdf = async () => {
    if (!ensureAuth('Connectez-vous pour générer votre PDF d’impression maison.')) return;
    setBusy(true);
    try {
      const { blob, filename, cardsPerSheet } = await exportHomePrintPdf(project, {
        sheetSize,
        ecoBw,
        includeWatermark: !isPro,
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
      const pack = buildEventPack(project, brief);
      const { blob, filename } = await exportPackAsZip(pack, certificate, (pct, lbl) => {
        setProgressText(`${pct}% · ${lbl}`);
      });
      downloadBlob(blob, filename);
      notify('Pack événement ZIP complet téléchargé.');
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
            <h1 className="font-serif text-xl font-bold text-[#2B2E34] sm:text-2xl">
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
                    side === s ? 'bg-[#3F434A] text-[#EFE1BD]' : 'text-[#5C616A]'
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
                      ? 'border-[#3F434A] bg-[#3F434A] text-white'
                      : 'border-[#DDD6C8] bg-white text-[#4A4E57]'
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          </div>

          <div className="flex min-h-[340px] items-center justify-center py-4">
            <div className={project.type === 'ticket' ? 'w-full max-w-[520px]' : 'w-full max-w-[330px]'}>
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
                cmykPreview={cmykPreview}
                ecoBwPreview={ecoBw}
              />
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
                  ? 'border-[#3F434A] bg-[#3F434A] text-white'
                  : 'border-[#DDD6C8] bg-white text-[#4A4E57]'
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
            <h2 className="font-serif text-lg font-bold text-[#2B2E34]">Télécharger & Partager</h2>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => void handleExportImage('png')}
                className="inline-flex min-h-[44px] items-center justify-center gap-1.5 rounded-lg bg-[#3F434A] text-xs font-bold text-[#EFE1BD] hover:bg-[#2F3339] disabled:opacity-50"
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
            <div className="flex items-center gap-2 font-serif text-lg font-bold text-[#2B2E34]">
              <Printer className="h-4 w-4 text-[#8C6F38]" />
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
                className="min-h-[42px] flex-1 rounded-lg bg-[#C9A96A] px-3 text-xs font-bold text-[#2B2E34] hover:bg-[#B89552]"
              >
                PDF Maison (multi-cartes)
              </button>
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void handleProPdf()}
              className="min-h-[44px] w-full rounded-lg border border-[#3F434A] bg-[#3F434A] px-3 text-xs font-bold text-[#EFE1BD] hover:bg-[#2F3339]"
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
              {isPro ? 'Télécharger le Pack Événement (ZIP)' : 'Pack Événement ZIP (Pro)'}
            </button>

            {/* Quick Print Guide */}
            <div className="rounded-lg bg-stone-50 p-3 text-xs text-stone-700 space-y-1">
              <div className="font-bold text-[#2B2E34]">{copy.printGuideTitle}</div>
              <div>• Papier recommandé : cartonné mat ou texturé 250–300 g.</div>
              <div>• Réglage d’impression : « Taille réelle / Échelle 100 % ».</div>
              <div>• Découpez proprement le long des fins traits de coupe.</div>
              <div>• Astuce couleur : activez « Aperçu CMJN » pour les tons très vifs.</div>
            </div>
          </div>

          {/* Ready-to-Print Certificate */}
          <div className="rounded-xl border border-stone-200 bg-white p-4 space-y-2">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="text-[#2B2E34]">Certificat Prêt à Imprimer</span>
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

      {/* Animated Envelope Invitation & 9:16 Video */}
      <section className="rounded-2xl border border-[#D8C7A4] bg-[#EFEAE0] bg-studio-stage p-5 text-[#2B2E34] sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-serif text-xl font-bold text-[#8C6F38]">
              Invitation animée & Vidéo verticale 9:16
            </h2>
            <p className="mt-1 text-xs text-[#5C616A]">
              Enveloppe accordée à votre palette ({project.palette.name}), dorure et mélodie optionnelle.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setMusicEnabled((v) => !v)}
            className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-[#C9C2B6] bg-white/80 px-3 text-xs font-semibold text-[#2B2E34]"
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
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#3F434A] px-4 text-xs font-bold text-[#EFE1BD] hover:bg-[#2F3339]"
          >
            <MailOpen className="h-4 w-4" />
            {envelopeOpen ? 'Refermer l’enveloppe' : 'Tester l’ouverture animée'}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePublishOnline()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#C9A96A] bg-white/80 px-4 text-xs font-semibold text-[#2B2E34] hover:bg-white"
          >
            <Link2 className="h-4 w-4" />
            Publier le lien animé en ligne
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => void handleExportVideo()}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg border border-[#C9A96A] bg-white/80 px-4 text-xs font-semibold text-[#2B2E34] hover:bg-white"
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
                compact
              />
            </div>
          </div>
        )}

        {publicLink && (
          <div className="mt-4 flex flex-wrap items-center gap-2 rounded-lg border border-[#C9A96A]/70 bg-white/85 p-3 text-xs">
            <span className="truncate font-mono text-[#6E5425]">{publicLink}</span>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(publicLink);
                notify('Lien copié !');
              }}
              className="rounded bg-[#3F434A] px-2.5 py-1 font-bold text-[#EFE1BD]"
            >
              Copier
            </button>
            <button
              type="button"
              onClick={() => {
                const id = new URL(publicLink).searchParams.get('invite');
                if (id) onOpenPublicPreview(id);
              }}
              className="rounded border border-[#C9A96A] bg-white px-2.5 py-1 font-semibold text-[#2B2E34]"
            >
              Ouvrir
            </button>
          </div>
        )}
      </section>

      {/* 200+ Guest Batch Personalization */}
      <section className="rounded-2xl border border-stone-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="inline-flex items-center gap-2 font-serif text-xl font-bold text-[#2B2E34]">
              <Users className="h-5 w-5 text-[#8C6F38]" />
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
                className="min-h-[42px] rounded-lg bg-[#3F434A] px-4 text-xs font-bold text-[#EFE1BD] hover:bg-[#2F3339]"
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
                className="min-h-[40px] rounded-lg bg-[#3F434A] px-4 text-xs font-bold text-[#EFE1BD] hover:bg-[#2F3339]"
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
