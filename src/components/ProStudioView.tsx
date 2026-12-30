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
  Square,
  Wand2,
} from 'lucide-react';
import type {
  ContentLanguage,
  DesignPalette,
  DesignProject,
  FormatKey,
  LuxuryStyleId,
  OccasionType,
  StudioAmbianceId,
  StudioBrief,
  UiLanguage,
} from '../types/karta.ts';
import { OCCASION_META, FORMAT_SPECS } from '../data/formats.ts';
import { LUXURY_STYLES } from '../data/luxuryStyles.ts';
import { STUDIO_AMBIANCES } from '../data/compositions.ts';
import {
  COLOR_PREFERENCE_SHORTCUTS,
  EVENT_STYLING_PROFILES,
} from '../data/eventStyling.ts';
import { PALETTES } from '../data/palettes.ts';
import { buildPhotoFilterCss, compressImageFor300Dpi } from '../utils/canvasRenderer.ts';
import {
  buildEventPack,
  generateStudioPropositions,
  requestPhotoStylingAssistant,
  requestStudioCopywriting,
  requestStudioDesignAssistant,
  type StudioProposition,
} from '../utils/studioComposer.ts';
import { MEDIA_LAYOUT_OPTIONS } from '../utils/smartMediaLayout.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';
import { ColorStudioPanel } from './ColorStudioPanel.tsx';

interface ProStudioViewProps {
  lang: UiLanguage;
  isPro: boolean;
  initialOccasion?: OccasionType;
  initialScope?: StudioBrief['contentScope'];
  initialLuxuryStyle?: LuxuryStyleId;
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
  initialLuxuryStyle,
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
    luxuryStyle: initialLuxuryStyle || 'wax_seal_ribbon',
    colorPreference: 'auto',
    preferredPaletteId: 'noir_or_studio',
    preferredHex: '#C99A3A',
    language: lang === 'ar' ? 'ar' : lang === 'en' ? 'en' : 'fr',
    contentScope: initialScope,
    formatKey:
      initialLuxuryStyle === 'floral_vintage_ticket' || initialScope === 'ticket_seul'
        ? 'ticket_souche'
        : initialLuxuryStyle === 'bronze_split_rings'
          ? 'carte_identite'
          : 'a5',
  });

  const [copyLoading, setCopyLoading] = useState(false);
  const [copyOptions, setCopyOptions] = useState<{
    formel: string;
    chaleureux: string;
    familial: string;
  } | null>(null);

  const [aiColorLoading, setAiColorLoading] = useState(false);
  const [aiColorError, setAiColorError] = useState<string | null>(null);
  const [aiColorAdvice, setAiColorAdvice] = useState<string | null>(null);

  const [photoAiLoading, setPhotoAiLoading] = useState(false);
  const [photoAiNote, setPhotoAiNote] = useState<string | null>(null);
  const [photoAiError, setPhotoAiError] = useState<string | null>(null);

  const [workingPhase, setWorkingPhase] = useState<'wizard' | 'atelier' | 'results'>('wizard');
  const [atelierStep, setAtelierStep] = useState(0);
  const [offset, setOffset] = useState(0);
  const [propositions, setPropositions] = useState<StudioProposition[]>([]);
  const [selectedPackPropId, setSelectedPackPropId] = useState<string | null>(null);
  const [colorDrawerPropId, setColorDrawerPropId] = useState<string | null>(null);

  const eventProfile = EVENT_STYLING_PROFILES[brief.occasion] ?? EVENT_STYLING_PROFILES.mariage;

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
    setSelectedPackPropId(generated[0]?.id ?? null);
    setOffset(nextOffset);
    setWorkingPhase('results');
  };

  const handleGenerateCopy = async () => {
    setCopyLoading(true);
    const res = await requestStudioCopywriting(brief);
    setCopyOptions(res.versions);
    setCopyLoading(false);
  };

  const handleAutoColorDesign = async () => {
    setAiColorLoading(true);
    setAiColorError(null);
    setAiColorAdvice(null);
    const res = await requestStudioDesignAssistant({
      occasion: brief.occasion,
      preferredColorsText:
        brief.preferredColorsText?.trim() || 'élégant, lumineux et chaleureux sans noir dominant',
      names: brief.names,
      title: brief.title,
      venue: brief.venue,
      date: brief.date,
      language: brief.language,
    });
    setAiColorLoading(false);
    if (!res.ok) {
      setAiColorError(res.error);
      return;
    }
    setBrief((prev) => ({
      ...prev,
      colorPreference: 'auto',
      aiPalettes: res.palettes,
      ambiance: res.ambianceId,
      message: prev.message.trim() ? prev.message : res.suggestedMessage,
      dressCode: prev.dressCode?.trim() ? prev.dressCode : res.dressCodeLine,
    }));
    setAiColorAdvice(res.eleganceAdvice || 'Harmonies sur mesure prêtes pour votre pack.');
  };

  const handleAutoPhotoStyling = async () => {
    setPhotoAiLoading(true);
    setPhotoAiError(null);
    setPhotoAiNote(null);
    const res = await requestPhotoStylingAssistant({
      occasion: brief.occasion,
      language: brief.language,
      photoDataUrl: brief.photoDataUrl,
      preferredColorsText: brief.preferredColorsText,
    });
    setPhotoAiLoading(false);
    if (!res.ok) {
      setPhotoAiError(res.error);
      return;
    }
    setBrief((prev) => ({
      ...prev,
      photoSettings: res.settings,
      mediaLayout: res.recommendedLayout ?? prev.mediaLayout ?? 'auto',
      dressCode: prev.dressCode?.trim() ? prev.dressCode : res.dressCodeLine,
      aiPalettes: res.matchedPalette
        ? [
            res.matchedPalette,
            ...(prev.aiPalettes || []).filter((p) => p.name !== res.matchedPalette?.name),
          ].slice(0, 5)
        : prev.aiPalettes,
    }));
    setPhotoAiNote(
      [res.retouchSummary, res.attireAdvice].filter(Boolean).join(' · ') ||
        'Retouche, placement et conseils d’élégance appliqués.'
    );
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
        photoSettings: prev.photoSettings ?? { ...eventProfile.settings },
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
              <h2 className="font-serif text-xl font-bold">
                Vos couleurs préférées & Assistant automatique
              </h2>

              {/* Automatic creation assistant using the client's preferred colors */}
              <div className="space-y-3 rounded-xl border border-[#D9A441]/40 bg-[#D9A441]/10 p-4">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#F6DA91]">
                  <Wand2 className="h-4 w-4" />
                  Création automatique selon vos couleurs
                </div>
                <p className="text-xs text-stone-200">
                  Décrivez vos couleurs idéales ou touchez une inspiration : le Studio compose vos invitations, carré 1:1, ticket, menu et remerciements exactement dans vos tons.
                </p>
                <div className="flex flex-wrap gap-1.5">
                  {COLOR_PREFERENCE_SHORTCUTS.map((sc) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() =>
                        setBrief((prev) => ({
                          ...prev,
                          preferredColorsText: sc.prompt,
                        }))
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 bg-black/30 px-2.5 py-1.5 text-[11px] font-semibold text-stone-100 hover:border-[#D9A441]"
                    >
                      <span className="flex -space-x-1">
                        {sc.swatches.map((hex, idx) => (
                          <span
                            key={idx}
                            className="h-3 w-3 rounded-full border border-white/40"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </span>
                      {sc.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    type="text"
                    placeholder="Ex : bordeaux velours et champagne, bleu roi et blanc..."
                    value={brief.preferredColorsText || ''}
                    onChange={(e) =>
                      setBrief((prev) => ({ ...prev, preferredColorsText: e.target.value }))
                    }
                    className="min-h-[44px] flex-1 rounded-lg border border-white/25 bg-black/35 px-3 text-sm text-white placeholder:text-stone-400"
                  />
                  <button
                    type="button"
                    disabled={aiColorLoading}
                    onClick={() => void handleAutoColorDesign()}
                    className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-lg bg-[#D9A441] px-4 text-xs font-bold text-[#0F0E12] hover:bg-[#E7B75A] disabled:opacity-60"
                  >
                    <Sparkles className="h-4 w-4" />
                    {aiColorLoading ? 'Création...' : 'Composer mes couleurs'}
                  </button>
                </div>

                {aiColorError && (
                  <div className="rounded-lg border border-rose-400/40 bg-rose-950/50 px-3 py-2 text-xs text-rose-200">
                    {aiColorError}
                  </div>
                )}

                {brief.aiPalettes && brief.aiPalettes.length > 0 && (
                  <div className="space-y-2 pt-1">
                    {aiColorAdvice && (
                      <div className="text-xs italic text-[#F6DA91]">✨ {aiColorAdvice}</div>
                    )}
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {brief.aiPalettes.map((pal) => (
                        <div
                          key={pal.id}
                          className="rounded-lg border border-[#D9A441]/50 bg-black/35 p-2 text-[11px]"
                        >
                          <div className="flex h-7 overflow-hidden rounded border border-white/20">
                            <span className="flex-1" style={{ backgroundColor: pal.background }} />
                            <span className="w-5" style={{ backgroundColor: pal.accent }} />
                            <span className="w-3" style={{ backgroundColor: pal.textPrimary }} />
                          </div>
                          <div className="mt-1 truncate font-semibold text-stone-100">
                            {pal.name}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                {(
                  [
                    ['auto', 'Auto / Assistant', 'Utilise vos harmonies sur mesure'],
                    ['palette', 'Palette précise', 'Choisissez parmi 66 palettes'],
                    ['custom', 'Couleur exacte', 'Saisissez un code HEX précis'],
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
                  {PALETTES.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() =>
                        setBrief((prev) => ({
                          ...prev,
                          preferredPaletteId: p.id,
                          aiPalettes: undefined,
                        }))
                      }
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
                    value={brief.preferredHex || '#B4583A'}
                    onChange={(e) =>
                      setBrief((prev) => ({
                        ...prev,
                        preferredHex: e.target.value,
                        aiPalettes: undefined,
                      }))
                    }
                    className="h-12 w-16 cursor-pointer rounded border border-white/20 bg-transparent"
                  />
                  <input
                    type="text"
                    value={brief.preferredHex || '#B4583A'}
                    onChange={(e) =>
                      setBrief((prev) => ({
                        ...prev,
                        preferredHex: e.target.value,
                        aiPalettes: undefined,
                      }))
                    }
                    className="min-h-[44px] w-32 rounded-lg border border-white/20 bg-black/35 px-3 font-mono text-sm uppercase text-white"
                  />
                </div>
              )}

              {/* Photo, Logo & Event Elegance Styling */}
              <div className="grid grid-cols-2 gap-3 pt-2">
                <label className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-white/25 bg-white/5 text-xs font-semibold hover:bg-white/10">
                  <ImagePlus className="h-4 w-4 text-[#E6BE68]" />
                  {brief.photoDataUrl ? 'Changer la photo' : 'Photo (optionnel)'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadMedia(e, 'photo')}
                  />
                </label>
                <label className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-white/25 bg-white/5 text-xs font-semibold hover:bg-white/10">
                  <ImagePlus className="h-4 w-4 text-[#E6BE68]" />
                  {brief.logoDataUrl ? 'Changer le logo' : 'Logo (optionnel)'}
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleUploadMedia(e, 'logo')}
                  />
                </label>
              </div>

              {(brief.photoDataUrl || brief.logoDataUrl) && (
                <div className="space-y-2 rounded-xl border border-white/15 bg-black/25 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                    <span className="font-bold text-[#F6DA91]">
                      Placement automatique sur vos cartes
                    </span>
                    <div className="flex items-center gap-3 text-[11px]">
                      {brief.photoDataUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setBrief((prev) => ({
                              ...prev,
                              photoDataUrl: undefined,
                              photoWidthPx: undefined,
                              photoHeightPx: undefined,
                            }))
                          }
                          className="text-rose-300 hover:underline"
                        >
                          Retirer photo
                        </button>
                      )}
                      {brief.logoDataUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setBrief((prev) => ({
                              ...prev,
                              logoDataUrl: undefined,
                              logoWidthPx: undefined,
                              logoHeightPx: undefined,
                            }))
                          }
                          className="text-rose-300 hover:underline"
                        >
                          Retirer logo
                        </button>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                    {MEDIA_LAYOUT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.description}
                        onClick={() => setBrief((prev) => ({ ...prev, mediaLayout: opt.id }))}
                        className={`min-h-[34px] rounded-lg border px-2 text-[11px] font-semibold transition ${
                          (brief.mediaLayout ?? 'auto') === opt.id
                            ? 'border-[#D9A441] bg-[#D9A441]/25 text-[#F6DA91]'
                            : 'border-white/15 bg-white/5 text-stone-200 hover:bg-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {brief.logoDataUrl && (
                <div className="flex items-center gap-3 rounded-xl border border-white/15 bg-white/5 p-3 text-xs">
                  <div className="flex h-14 w-20 shrink-0 items-center justify-center rounded-lg border border-white/15 bg-white/95 p-1.5">
                    <img
                      src={brief.logoDataUrl}
                      alt="Aperçu logo"
                      className="max-h-full max-w-full object-contain"
                    />
                  </div>
                  <div className="space-y-0.5">
                    <div className="font-bold text-[#F6DA91]">Logo prêt (proportions préservées)</div>
                    <div className="text-[11px] text-stone-300">
                      Intégré sans recadrage dans la zone libre de chaque proposition.
                    </div>
                  </div>
                </div>
              )}

              {brief.photoDataUrl && (
                <div className="flex flex-col gap-3 rounded-xl border border-white/15 bg-white/5 p-3.5 sm:flex-row sm:items-center">
                  <div
                    className={`relative h-24 w-24 shrink-0 overflow-hidden border border-[#D9A441]/60 bg-black/40 ${
                      (brief.photoSettings?.frame ?? eventProfile.recommendedFrame) === 'circle'
                        ? 'rounded-full'
                        : (brief.photoSettings?.frame ?? eventProfile.recommendedFrame) === 'arch'
                          ? 'rounded-t-full'
                          : 'rounded-lg'
                    }`}
                  >
                    <img
                      src={brief.photoDataUrl}
                      alt="Aperçu portrait"
                      className="h-full w-full object-cover"
                      style={{
                        filter: buildPhotoFilterCss(brief.photoSettings ?? eventProfile.settings),
                        objectPosition: `50% ${brief.photoSettings?.objectPositionY ?? 22}%`,
                      }}
                    />
                  </div>
                  <div className="flex-1 space-y-1.5 text-xs">
                    <div className="font-bold text-[#F6DA91]">
                      Retouche élégance : {brief.photoSettings?.preset ? brief.photoSettings.preset.replace(/_/g, ' ') : eventProfile.presetName} ({eventProfile.label[lang]})
                    </div>
                    <div className="text-stone-300">
                      Tenue conseillée : {eventProfile.attireSummary}
                    </div>
                    <div className="flex flex-wrap gap-2 pt-1">
                      <button
                        type="button"
                        disabled={photoAiLoading}
                        onClick={() => void handleAutoPhotoStyling()}
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg bg-[#D9A441]/25 px-3 text-[11px] font-bold text-[#F6DA91] hover:bg-[#D9A441]/35 disabled:opacity-60"
                      >
                        <Sparkles className="h-3.5 w-3.5" />
                        {photoAiLoading
                          ? 'Analyse en cours...'
                          : 'Assistant photo & tenue (IA)'}
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setBrief((prev) => ({
                            ...prev,
                            dressCode: eventProfile.dressCodeLine,
                          }))
                        }
                        className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-white/20 px-3 text-[11px] font-semibold text-stone-100 hover:bg-white/10"
                      >
                        Ajouter le dress code
                      </button>
                    </div>
                    {photoAiNote && (
                      <div className="text-[11px] text-emerald-300">✓ {photoAiNote}</div>
                    )}
                    {photoAiError && (
                      <div className="text-[11px] text-rose-300">{photoAiError}</div>
                    )}
                  </div>
                </div>
              )}

              <input
                type="text"
                placeholder={`Mention tenue / dress code (ex : ${eventProfile.dressCodeLine})`}
                value={brief.dressCode || ''}
                onChange={(e) => setBrief((prev) => ({ ...prev, dressCode: e.target.value }))}
                className="min-h-[42px] w-full rounded-lg border border-white/15 bg-white/5 px-3 text-xs text-white placeholder:text-stone-400"
              />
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

              {/* Haute Papeterie Couture Finish Selector */}
              <div className="space-y-2.5 border-t border-white/10 pt-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-serif text-lg font-bold text-[#F6DA91]">
                    Finition Haute Papeterie
                  </h3>
                  <span className="text-[11px] text-stone-400">
                    Sceaux, rubans, gaufrage &amp; fleurs
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                  {LUXURY_STYLES.map((lux) => {
                    const active = (brief.luxuryStyle || 'none') === lux.id;
                    return (
                      <button
                        key={lux.id}
                        type="button"
                        onClick={() =>
                          setBrief((prev) => ({
                            ...prev,
                            luxuryStyle: lux.id,
                            formatKey:
                              lux.id === 'floral_vintage_ticket' ||
                              lux.id === 'velvet_ribbon_pass'
                                ? 'ticket_souche'
                                : lux.id === 'bronze_split_rings'
                                  ? 'carte_identite'
                                  : prev.formatKey,
                          }))
                        }
                        className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-[#D9A441] bg-[#D9A441]/18 text-[#FAF6EE]'
                            : 'border-white/15 bg-white/5 text-stone-200 hover:border-white/35'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="text-xs font-bold text-[#F6DA91]">
                            {lux.label[lang]}
                          </span>
                          <span className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/30" style={{ backgroundColor: lux.signaturePalette.background }} />
                        </div>
                        <p className="mt-1 text-[11px] leading-snug text-stone-400">
                          {lux.subtitle[lang]}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {step === 5 && (
            <div className="space-y-4">
              <h2 className="font-serif text-xl font-bold">Langue, format & pack complet</h2>

              {/* Prominent quick format cards including Square 1:1 */}
              <div className="space-y-2">
                <div className="text-xs font-semibold text-stone-300">
                  Format de l’invitation principale
                </div>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                  {(
                    [
                      ['carre', 'Carré 1:1', '14 × 14 cm · Très tendance'],
                      ['carte_identite', 'Format ID / Poche', '8,6 × 5,4 cm · Style carte d’identité'],
                      ['a5', 'A5 Prestige', '14,8 × 21 cm · Mariage & Gala'],
                      ['a6', 'A6 Compact', '10,5 × 14,8 cm · 4 / feuille A4'],
                      ['statut_vertical', 'Statut 9:16', 'WhatsApp & Stories'],
                      ['ticket_souche', 'Ticket + souche', 'Billet événement détachable'],
                    ] as const
                  ).map(([fk, label, sub]) => (
                    <button
                      key={fk}
                      type="button"
                      onClick={() =>
                        setBrief((prev) => ({
                          ...prev,
                          formatKey: fk as FormatKey,
                          contentScope:
                            fk === 'ticket_souche' ? 'ticket_seul' : prev.contentScope === 'ticket_seul' ? 'pack_evenement' : prev.contentScope,
                        }))
                      }
                      className={`flex flex-col items-start rounded-xl border p-3 text-left transition ${
                        brief.formatKey === fk
                          ? 'border-[#D9A441] bg-[#D9A441]/15 text-[#F6DA91]'
                          : 'border-white/15 bg-white/5 text-stone-200 hover:border-white/35'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 text-sm font-bold">
                        {fk === 'carre' && <Square className="h-3.5 w-3.5" />}
                        {label}
                      </div>
                      <div className="mt-0.5 text-[11px] text-stone-400">{sub}</div>
                    </button>
                  ))}
                </div>
              </div>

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
                  Tous les formats disponibles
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
                    ['invitation_seule', 'Invitation seule', 'Votre format principal prêt à imprimer & partager'],
                    ['ticket_seul', 'Ticket seul', 'Billets avec souche (numéros en gratuit, QR en Pro)'],
                    ['pack_evenement', 'Pack événement complet (7 pièces)', 'Invitation + Carré 1:1 + Carte ID/Poche + Ticket + Statut 9:16 + Remerciement + Programme/Menu'],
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
                              ? 'carre'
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
                      qrLocked={!isPro}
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
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setColorDrawerPropId(prop.id)}
                      className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg border border-white/20 px-3 text-xs font-semibold text-white hover:bg-white/10"
                    >
                      <Palette className="h-3.5 w-3.5" />
                      Couleurs
                    </button>
                    {brief.contentScope === 'pack_evenement' && (
                      <button
                        type="button"
                        onClick={() => setSelectedPackPropId(prop.id)}
                        className={`inline-flex min-h-[42px] items-center justify-center rounded-lg border px-3 text-xs font-semibold ${
                          selectedPackPropId === prop.id
                            ? 'border-[#D9A441] bg-[#D9A441]/20 text-[#F6DA91]'
                            : 'border-white/20 text-stone-200 hover:bg-white/10'
                        }`}
                      >
                        Voir pack
                      </button>
                    )}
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

          {/* Complete 6-Piece Pack Live Preview */}
          {brief.contentScope === 'pack_evenement' && propositions.length > 0 && (() => {
            const activeProp =
              propositions.find((p) => p.id === selectedPackPropId) ?? propositions[0];
            const packItems = buildEventPack(activeProp.project, brief);
            return (
              <div className="mt-8 space-y-4 rounded-2xl border border-[#D9A441]/35 bg-black/35 p-4 sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-bold uppercase tracking-wider text-[#E6BE68]">
                      Pack événement complet · {packItems.length} pièces assorties
                    </div>
                    <h3 className="mt-1 font-serif text-xl font-bold text-[#FAF6EE]">
                      {activeProp.compositionName} — Aperçu de tout votre pack
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectProposition(activeProp.project, brief)}
                    className="min-h-[42px] rounded-lg bg-[#D9A441] px-4 text-xs font-bold text-[#0F0E12] hover:bg-[#E7B75A]"
                  >
                    Ouvrir & exporter le pack complet
                  </button>
                </div>

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {packItems.map((piece) => {
                    const label = piece.title.split(' · ').slice(1).join(' · ') || piece.title;
                    return (
                      <div
                        key={piece.id}
                        className="flex flex-col rounded-xl border border-white/10 bg-white/5 p-3"
                      >
                        <div className="flex min-h-[190px] items-center justify-center rounded-lg bg-black/35 p-2.5">
                          <div
                            className={
                              piece.type === 'ticket' || piece.formatKey === 'carte_identite'
                                ? 'w-[94%]'
                                : piece.formatKey === 'statut_vertical'
                                  ? 'w-[54%]'
                                  : piece.formatKey === 'carre'
                                    ? 'w-[76%]'
                                    : 'w-[72%]'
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
                              qrLocked={!isPro}
                              compact
                            />
                          </div>
                        </div>
                        <div className="mt-2.5 flex items-center justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-[#F6DA91]">{label}</div>
                            <div className="text-[11px] text-stone-400">
                              {FORMAT_SPECS[piece.formatKey].label[lang]}
                            </div>
                          </div>
                          <button
                            type="button"
                            onClick={() => onSelectProposition(piece, brief)}
                            className="rounded-lg border border-white/20 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-white/10"
                          >
                            Ouvrir
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })()}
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
