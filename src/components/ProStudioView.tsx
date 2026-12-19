import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ImagePlus,
  Palette,
  RefreshCw,
  Shuffle,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  ContentLanguage,
  DesignPalette,
  DesignProject,
  FormatKey,
  OccasionType,
  StudioAmbianceId,
  StudioBrief,
  UiLanguage,
} from '../types/karta.ts';
import { OCCASION_META, FORMAT_SPECS } from '../data/formats.ts';
import { STUDIO_AMBIANCES } from '../data/compositions.ts';
import { PALETTES } from '../data/palettes.ts';
import { compressImageFor300Dpi } from '../utils/canvasRenderer.ts';
import {
  generateStudioPropositions,
  requestStudioCopywriting,
  type StudioProposition,
} from '../utils/studioComposer.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';
import { ColorStudioPanel } from './ColorStudioPanel.tsx';

interface ProStudioViewProps {
  lang: UiLanguage;
  isPro: boolean;
  initialOccasion?: OccasionType;
  initialScope?: StudioBrief['contentScope'];
  favoritePaletteIds: string[];
  recentPaletteIds: string[];
  onToggleFavoritePalette: (id: string) => void;
  onRecordRecentPalette: (id: string) => void;
  onSelectProposition: (project: DesignProject, brief: StudioBrief) => void;
  onRequestPro: () => void;
}

export const ProStudioView: React.FC<ProStudioViewProps> = ({
  lang,
  isPro,
  initialOccasion = 'mariage',
  initialScope = 'pack_evenement',
  favoritePaletteIds,
  recentPaletteIds,
  onToggleFavoritePalette,
  onRecordRecentPalette,
  onSelectProposition,
  onRequestPro,
}) => {
  const [step, setStep] = useState(1);
  const [brief, setBrief] = useState<StudioBrief>({
    occasion: initialOccasion,
    names: '',
    title: '',
    date: '',
    time: '',
    venue: '',
    message: '',
    contact: '',
    ambiance: 'elegance_doree',
    colorPreference: 'auto',
    preferredPaletteId: 'noir_or_studio',
    preferredHex: '#C99A3A',
    language: lang === 'ar' ? 'ar' : lang === 'en' ? 'en' : 'fr',
    contentScope: initialScope,
    formatKey: initialScope === 'ticket_seul' ? 'ticket_souche' : 'a5',
  });

  const [copyLoading, setCopyLoading] = useState(false);
  const [copyOptions, setCopyOptions] = useState<{
    formel: string;
    chaleureux: string;
    familial: string;
  } | null>(null);

  const [workingPhase, setWorkingPhase] = useState<'wizard' | 'atelier' | 'results'>('wizard');
  const [atelierStep, setAtelierStep] = useState(0);
  const [offset, setOffset] = useState(0);
  const [propositions, setPropositions] = useState<StudioProposition[]>([]);
  const [colorDrawerPropId, setColorDrawerPropId] = useState<string | null>(null);

  const atelierSteps = [
    'Analyse de votre occasion et des harmonies choisies',
    'Composition intelligente parmi 24+ architectures',
    'Équilibrage typographique & dorures métalliques',
    'Vérification des contrastes & marges 300 DPI',
  ];

  const runAtelier = async (nextOffset = 0) => {
    setWorkingPhase('atelier');
    setAtelierStep(0);
    for (let i = 0; i < atelierSteps.length; i++) {
      setAtelierStep(i);
      await new Promise((r) => setTimeout(r, 420));
    }
    const generated = generateStudioPropositions(brief, nextOffset);
    setPropositions(generated);
    setOffset(nextOffset);
    setWorkingPhase('results');
  };

  const handleGenerateCopy = async () => {
    setCopyLoading(true);
    const res = await requestStudioCopywriting(brief);
    setCopyOptions(res.versions);
    setCopyLoading(false);
  };

  const handleUploadMedia = async (
    e: React.ChangeEvent<HTMLInputElement>,
    kind: 'logo' | 'photo'
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { dataUrl, widthPx, heightPx } = await compressImageFor300Dpi(file);
    if (kind === 'logo') {
      setBrief((prev) => ({
        ...prev,
        logoDataUrl: dataUrl,
        logoWidthPx: widthPx,
        logoHeightPx: heightPx,
      }));
    } else {
      setBrief((prev) => ({
        ...prev,
        photoDataUrl: dataUrl,
        photoWidthPx: widthPx,
        photoHeightPx: heightPx,
      }));
    }
    e.target.value = '';
  };

  const updatePropPalette = (propId: string, nextPalette: DesignPalette, recordRecent = false) => {
    if (recordRecent) onRecordRecentPalette(nextPalette.id);
    setPropositions((prev) =>
      prev.map((p) => {
        if (p.id !== propId) return p;
        const elements = p.project.elements.map((el) => {
          if (el.kind !== 'text') return el;
          if (el.role === 'accent' || el.role === 'serial') return { ...el, color: nextPalette.accent };
          if (el.role === 'body' || el.role === 'venue') return { ...el, color: nextPalette.textSecondary };
          return { ...el, color: nextPalette.textPrimary };
        });
        return {
          ...p,
          project: {
            ...p.project,
            palette: nextPalette,
            metallicFoil: nextPalette.metallicFoil ?? 'none',
            elements,
          },
        };
      })
    );
  };

  const activeColorProp = propositions.find((p) => p.id === colorDrawerPropId) ?? null;

  return (
    <div className="min-h-[75vh] rounded-2xl bg-[#0D0C10] bg-studio-stage p-5 text-[#FAF6EE] sm:p-8">
      {/* Studio Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.2em] text-[#E6BE68]">
            <Sparkles className="h-3.5 w-3.5" />
            Karta Studio · Direction artistique automatique
          </div>
          <h1 className="mt-1 font-serif text-2xl font-bold sm:text-3xl">
            {workingPhase === 'results'
              ? 'Vos 5 créations prêtes à télécharger'
              : 'Confiez-nous vos détails, le Studio crée tout'}
          </h1>
        </div>
        {workingPhase === 'results' && (
          <button
            type="button"
            onClick={() => setWorkingPhase('wizard')}
            className="min-h-[42px] rounded-lg border border-white/20 px-4 text-xs font-semibold hover:bg-white/10"
          >
            Modifier le brief
          </button>
        )}
      </div>

      {/* PHASE 1: GUIDED WIZARD */}
      {workingPhase === 'wizard' && (
        <div className="mx-auto mt-6 max-w-3xl space-y-6">
          <div className="flex items-center justify-between text-xs text-stone-400">
            <span>Étape {step} / 5</span>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4, 5].map((s) => (
                <span
                  key={s}
                  className={`h-1.5 w-8 rounded-full ${s <= step ? 'bg-[#D9A441]' : 'bg-white/15'}`}
                />
              ))}
            </div>
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="font-serif text-xl font-bold">Quelle occasion célébrez-vous ?</h2>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3">
                {OCCASION_META.map((o) => (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => setBrief((prev) => ({ ...prev, occasion: o.id }))}
                    className={`min-h-[54px] rounded-xl border p-3 text-left transition ${
                      brief.occasion === o.id
                        ? 'border-[#D9A441] bg-[#D9A441]/15 text-[#F6DA91]'
                        : 'border-white/15 bg-white/5 text-stone-200 hover:border-white/35'
                    }`}
                  >
                    <div className="text-sm font-bold">{o.label[lang]}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="font-serif text-xl font-bold">Les informations de votre événement</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  placeholder="Noms / Hôtes (ex : Claire & Karim)"
                  value={brief.names}
                  onChange={(e) => setBrief((prev) => ({ ...prev, names: e.target.value }))}
                  className="min-h-[46px] rounded-lg border border-white/20 bg-white/5 px-3 text-sm text-white placeholder:text-stone-400"
                />
                <input
                  type="text"
                  placeholder="Titre (ex : Célébration de mariage)"
                  value={brief.title}
                  onChange={(e) => setBrief((prev) => ({ ...prev, title: e.target.value }))}
                  className="min-h-[46px] rounded-lg border border-white/20 bg-white/5 px-3 text-sm text-white placeholder:text-stone-400"
                />
                <input
                  type="text"
                  placeholder="Date (ex : Samedi 24 août 2026)"
                  value={brief.date}
                  onChange={(e) => setBrief((prev) => ({ ...prev, date: e.target.value }))}
                  className="min-h-[46px] rounded-lg border border-white/20 bg-white/5 px-3 text-sm text-white placeholder:text-stone-400"
                />
                <input
                  type="text"
                  placeholder="Heure (ex : 19h00)"
                  value={brief.time}
                  onChange={(e) => setBrief((prev) => ({ ...prev, time: e.target.value }))}
                  className="min-h-[46px] rounded-lg border border-white/20 bg-white/5 px-3 text-sm text-white placeholder:text-stone-400"
                />
                <input
                  type="text"
                  placeholder="Lieu / Salle"
                  value={brief.venue}
                  onChange={(e) => setBrief((prev) => ({ ...prev, venue: e.target.value }))}
                  className="min-h-[46px] rounded-lg border border-white/20 bg-white/5 px-3 text-sm text-white placeholder:text-stone-400"
                />
                <input
                  type="text"
                  placeholder="Contact / RSVP"
                  value={brief.contact}
                  onChange={(e) => setBrief((prev) => ({ ...prev, contact: e.target.value }))}
                  className="min-h-[46px] rounded-lg border border-white/20 bg-white/5 px-3 text-sm text-white placeholder:text-stone-400"
                />
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-stone-300">Message sur la carte</span>
                  <button
                    type="button"
                    disabled={copyLoading}
                    onClick={() => void handleGenerateCopy()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9A441]/20 px-3 py-1.5 text-xs font-bold text-[#F2CE7A] hover:bg-[#D9A441]/30"
                  >
                    <Wand2 className="h-3.5 w-3.5" />
                    {copyLoading ? 'Rédaction...' : 'Rédiger automatiquement (3 tons)'}
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={brief.message}
                  onChange={(e) => setBrief((prev) => ({ ...prev, message: e.target.value }))}
                  placeholder="Laissez vide pour que le Studio rédige un message élégant."
                  className="w-full rounded-lg border border-white/20 bg-white/5 p-3 text-sm text-white placeholder:text-stone-400"
                />
                {copyOptions && (
                  <div className="grid gap-2 sm:grid-cols-3">
                    {(['formel', 'chaleureux', 'familial'] as const).map((tone) => (
                      <button
                        key={tone}
                        type="button"
                        onClick={() => setBrief((prev) => ({ ...prev, message: copyOptions[tone] }))}
                        className="rounded-lg border border-[#D9A441]/40 bg-white/5 p-2.5 text-left text-xs text-stone-200 hover:bg-[#D9A441]/15"
                      >
                        <div className="font-bold capitalize text-[#E6BE68]">{tone}</div>
                        <p className="mt-1 line-clamp-3">{copyOptions[tone]}</p>
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-4">
              <h2 className="font-serif text-xl font-bold">Vos couleurs préférées</h2>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    ['auto', 'Choisis pour moi', 'Le Studio crée des accords parfaits'],
                    ['palette', 'Palette précise', 'Choisissez parmi 66 palettes'],
                    ['custom', 'Couleur sur mesure', 'Saisissez un code HEX précis'],
                  ] as const
                ).map(([id, title, sub]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setBrief((prev) => ({ ...prev, colorPreference: id }))}
                    className={`rounded-xl border p-3.5 text-left transition ${
                      brief.colorPreference === id
                        ? 'border-[#D9A441] bg-[#D9A441]/15'
                        : 'border-white/15 bg-white/5 hover:border-white/35'
                    }`}
                  >
                    <div className="text-sm font-bold text-[#F6DA91]">{title}</div>
                    <div className="mt-1 text-xs text-stone-400">{sub}</div>
                  </button>
                ))}
              </div>

              {brief.colorPreference === 'palette' && (
                <div className="grid max-h-[220px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
                  {PALETTES.slice(0, 24).map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setBrief((prev) => ({ ...prev, preferredPaletteId: p.id }))}
                      className={`flex items-center gap-2 rounded-lg border p-2 text-left text-xs ${
                        brief.preferredPaletteId === p.id
                          ? 'border-[#D9A441] bg-[#D9A441]/20'
                          : 'border-white/15 bg-white/5'
                      }`}
                    >
                      <span
                        className="h-6 w-6 shrink-0 rounded border border-white/20"
                        style={{
                          background: `linear-gradient(135deg, ${p.background} 55%, ${p.accent} 55%)`,
                        }}
                      />
                      <span className="truncate">{p.name}</span>
                    </button>
                  ))}
                </div>
              )}

              {brief.colorPreference === 'custom' && (
                <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 p-4">
                  <input
                    type="color"
                    value={brief.preferredHex || '#C99A3A'}
                    onChange={(e) => setBrief((prev) => ({ ...prev, preferredHex: e.target.value }))}
                    className="h-12 w-16 cursor-pointer rounded border border-white/20 bg-transparent"
                  />
                  <input
                    type="text"
                    value={brief.preferredHex || '#C99A3A'}
                    onChange={(e) => setBrief((prev) => ({ ...prev, preferredHex: e.target.value }))}
                    className="min-h-[44px] w-32 rounded-lg border border-white/20 bg-black/35 px-3 font-mono text-sm uppercase text-white"
                  />
                </div>
              )}

              <div className="grid grid-cols-2 gap-3 pt-2">
                <label className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-white/25 bg-white/5 text-xs font-semibold hover:bg-white/10">
                  <ImagePlus className="h-4 w-4 text-[#E6BE68]" />
                  {brief.photoDataUrl ? 'Photo ajoutée' : 'Photo (optionnel)'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadMedia(e, 'photo')}
                  />
                </label>
                <label className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-white/25 bg-white/5 text-xs font-semibold hover:bg-white/10">
                  <ImagePlus className="h-4 w-4 text-[#E6BE68]" />
                  {brief.logoDataUrl ? 'Logo ajouté' : 'Logo (optionnel)'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadMedia(e, 'logo')}
                  />
                </label>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-serif text-xl font-bold">Choisissez l’ambiance souhaitée</h2>
                <button
                  type="button"
                  onClick={() => {
                    const rand =
                      STUDIO_AMBIANCES[Math.floor(Math.random() * STUDIO_AMBIANCES.length)];
                    setBrief((prev) => ({ ...prev, ambiance: rand.id }));
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-[#D9A441]/20 px-3 py-1.5 text-xs font-bold text-[#F2CE7A]"
                >
                  <Shuffle className="h-3.5 w-3.5" />
                  Surprends-moi
                </button>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                {STUDIO_AMBIANCES.map((amb) => (
                  <button
                    key={amb.id}
                    type="button"
                    onClick={() =>
                      setBrief((prev) => ({ ...prev, ambiance: amb.id as StudioAmbianceId }))
                    }
                    className={`rounded-xl border p-4 text-left transition ${
                      brief.ambiance === amb.id
                        ? 'border-[#D9A441] bg-[#D9A441]/15'
                        : 'border-white/15 bg-white/5 hover:border-white/35'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-serif text-lg font-bold text-[#F6DA91]">
                        {lang === 'ar' ? amb.labelAr : lang === 'en' ? amb.labelEn : amb.label}
                      </span>
                      <div className="flex gap-1">
                        {[amb.primaryPalette.background, amb.primaryPalette.accent].map((c, idx) => (
                          <span
                            key={idx}
                            className="h-4 w-4 rounded-full border border-white/25"
                            style={{ background: c }}
                          />
                        ))}
                      </div>
                    </div>
                    <p className="mt-1.5 text-xs text-stone-300">{amb.subtitle}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h2 className="font-serif text-xl font-bold">Langue, format et contenu</h2>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block space-y-1.5 text-xs font-semibold text-stone-300">
                  Langue de la carte
                  <select
                    value={brief.language}
                    onChange={(e) =>
                      setBrief((prev) => ({
                        ...prev,
                        language: e.target.value as ContentLanguage,
                      }))
                    }
                    className="min-h-[46px] w-full rounded-lg border border-white/20 bg-[#17151D] px-3 text-sm text-white"
                  >
                    <option value="fr">Français</option>
                    <option value="en">English</option>
                    <option value="ar">العربية (droite à gauche)</option>
                    <option value="bilingue">Bilingue (FR / EN)</option>
                  </select>
                </label>

                <label className="block space-y-1.5 text-xs font-semibold text-stone-300">
                  Format principal
                  <select
                    value={brief.formatKey}
                    onChange={(e) =>
                      setBrief((prev) => ({ ...prev, formatKey: e.target.value as FormatKey }))
                    }
                    className="min-h-[46px] w-full rounded-lg border border-white/20 bg-[#17151D] px-3 text-sm text-white"
                  >
                    {Object.values(FORMAT_SPECS).map((f) => (
                      <option key={f.key} value={f.key}>
                        {f.label[lang]}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3">
                {(
                  [
                    ['invitation_seule', 'Invitation seule', 'Format principal HD prêt à imprimer'],
                    ['ticket_seul', 'Ticket seul', 'Tickets imprimables avec souche et QR scannable'],
                    ['pack_evenement', 'Pack événement complet', 'Carte + carré + 9:16 + remerciement + ticket'],
                  ] as const
                ).map(([scope, title, desc]) => (
                  <button
                    key={scope}
                    type="button"
                    onClick={() =>
                      setBrief((prev) => ({
                        ...prev,
                        contentScope: scope,
                        formatKey:
                          scope === 'ticket_seul' &&
                          prev.formatKey !== 'ticket_souche' &&
                          prev.formatKey !== 'ticket_compact'
                            ? 'ticket_souche'
                            : scope !== 'ticket_seul' &&
                                (prev.formatKey === 'ticket_souche' ||
                                  prev.formatKey === 'ticket_compact')
                              ? 'a5'
                              : prev.formatKey,
                      }))
                    }
                    className={`rounded-xl border p-4 text-left ${
                      brief.contentScope === scope
                        ? 'border-[#D9A441] bg-[#D9A441]/15'
                        : 'border-white/15 bg-white/5'
                    }`}
                  >
                    <div className="text-sm font-bold text-[#F6DA91]">{title}</div>
                    <div className="mt-1 text-xs text-stone-300">{desc}</div>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Wizard Navigation */}
          <div className="flex items-center justify-between pt-4">
            <button
              type="button"
              onClick={() => setStep((s) => Math.max(1, s - 1))}
              disabled={step === 1}
              className="inline-flex min-h-[46px] items-center gap-1.5 rounded-lg border border-white/20 px-4 text-sm font-semibold disabled:opacity-40"
            >
              <ArrowLeft className="h-4 w-4" />
              Précédent
            </button>

            {step < 5 ? (
              <button
                type="button"
                onClick={() => setStep((s) => Math.min(5, s + 1))}
                className="inline-flex min-h-[46px] items-center gap-1.5 rounded-lg bg-[#D9A441] px-6 text-sm font-bold text-[#0F0E12] hover:bg-[#E7B75A]"
              >
                Suivant
                <ArrowRight className="h-4 w-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void runAtelier(0)}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#D9A441] px-6 text-sm font-bold text-[#0F0E12] hover:bg-[#E7B75A]"
              >
                <Sparkles className="h-4 w-4" />
                Générer mes 5 créations
              </button>
            )}
          </div>
        </div>
      )}

      {/* PHASE 2: LIVE ATELIER */}
      {workingPhase === 'atelier' && (
        <div className="mx-auto max-w-lg py-16 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#D9A441]/50 bg-[#D9A441]/10">
            <Sparkles className="h-7 w-7 text-[#E6BE68]" />
          </div>
          <h2 className="mt-5 font-serif text-2xl font-bold">Votre studio travaille...</h2>
          <p className="mt-2 text-sm text-stone-400">
            Composition automatique sans modèle · Contrôle qualité 300 DPI
          </p>
          <div className="mt-8 space-y-2.5 text-left">
            {atelierSteps.map((label, idx) => (
              <div
                key={label}
                className={`flex items-center gap-3 rounded-lg border px-4 py-3 text-sm transition ${
                  idx <= atelierStep
                    ? 'border-[#D9A441]/40 bg-[#D9A441]/10 text-[#FAF6EE]'
                    : 'border-white/10 bg-white/5 text-stone-500'
                }`}
              >
                <Check
                  className={`h-4 w-4 shrink-0 ${
                    idx <= atelierStep ? 'text-[#E6BE68]' : 'text-stone-600'
                  }`}
                />
                <span>{label}</span>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* PHASE 3: 5 FINISHED PROPOSITIONS */}
      {workingPhase === 'results' && (
        <div className="mt-6 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-stone-300">
              Aucune retouche manuelle requise. Choisissez votre proposition favorite ou changez ses couleurs instantanément.
            </p>
            <button
              type="button"
              onClick={() => void runAtelier(offset + 1)}
              className="inline-flex min-h-[42px] items-center gap-1.5 rounded-lg border border-[#D9A441]/50 bg-[#D9A441]/10 px-4 text-xs font-bold text-[#F2CE7A] hover:bg-[#D9A441]/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Autres propositions
            </button>
          </div>

          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {propositions.map((prop) => (
              <div
                key={prop.id}
                className="flex flex-col rounded-2xl border border-white/12 bg-white/5 p-3.5"
              >
                <div className="flex min-h-[250px] items-center justify-center rounded-xl bg-black/35 p-3">
                  <div className={prop.project.type === 'ticket' ? 'w-full' : 'w-[80%]'}>
                    <DesignPreviewCard
                      title={prop.project.title}
                      palette={prop.project.palette}
                      elements={prop.project.elements}
                      widthCm={prop.project.widthCm}
                      heightCm={prop.project.heightCm}
                      type={prop.project.type}
                      language={prop.project.language}
                      metallicFoil={prop.project.metallicFoil}
                      compact
                    />
                  </div>
                </div>
                <div className="mt-3 flex flex-1 flex-col justify-between gap-3">
                  <div>
                    <div className="font-serif text-base font-bold text-[#F6DA91]">
                      {prop.compositionName}
                    </div>
                    <div className="text-xs text-stone-400">
                      Palette : {prop.project.palette.name}
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => setColorDrawerPropId(prop.id)}
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      <Palette className="h-3.5 w-3.5" />
                      Couleurs
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectProposition(prop.project, brief)}
                      className="min-h-[42px] flex-1 rounded-lg bg-[#D9A441] px-3 text-xs font-bold text-[#0F0E12] hover:bg-[#E7B75A]"
                    >
                      Choisir
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Full Palette Library Modal for Studio Proposition */}
      {activeColorProp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-stone-50 p-4 text-stone-900">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-serif text-lg font-bold">
                Changer les couleurs · {activeColorProp.compositionName}
              </h3>
              <button
                type="button"
                onClick={() => setColorDrawerPropId(null)}
                className="min-h-[38px] rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A]"
              >
                Terminé
              </button>
            </div>
            <ColorStudioPanel
              palette={activeColorProp.project.palette}
              onChangePalette={(next, rec) => updatePropPalette(activeColorProp.id, next, rec)}
              isPro={isPro}
              lang={lang}
              favoriteIds={favoritePaletteIds}
              recentIds={recentPaletteIds}
              onToggleFavorite={onToggleFavoritePalette}
              uploadedImageDataUrl={brief.photoDataUrl || brief.logoDataUrl}
              cmykPreview={false}
              onToggleCmyk={() => undefined}
              ecoBwPreview={false}
              onToggleEcoBw={() => undefined}
              onRequestPro={onRequestPro}
            />
          </div>
        </div>
      )}
    </div>
  );
};
