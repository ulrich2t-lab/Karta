import React, { useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  Crown,
  ImagePlus,
  Palette,
  RefreshCw,
  Send,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type {
  ContentLanguage,
  CustomDesignRequest,
  DesignProject,
  FormatKey,
  LocalUserAccount,
  OccasionType,
  StudioAmbianceId,
  StudioBrief,
} from '../types/fetecarte.ts';
import { FORMAT_SPECS, OCCASION_META } from '../data/formats.ts';
import { STUDIO_AMBIANCES, type CopyTone } from '../data/compositions.ts';
import { compressImageFor300Dpi } from '../utils/canvasRenderer.ts';
import {
  buildEventPack,
  generateStudioPropositions,
  requestStudioCopywriting,
  type StudioProposition,
} from '../utils/studioComposer.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface ProStudioViewProps {
  user: LocalUserAccount | null;
  initialOccasion?: OccasionType;
  customServicePriceXof: number;
  onSelectProposition: (project: DesignProject, packProjects: DesignProject[]) => Promise<void>;
  onSubmitCustomRequest: (req: CustomDesignRequest) => Promise<void>;
  onOpenPricing: () => void;
}

const ATELIER_STEPS = [
  'Analyse du style & des traditions visuelles',
  'Composition intelligente et marges de sécurité',
  'Harmonisation des couleurs et contrastes',
  'Mise en page typographique de niveau agence',
  'Contrôle qualité 300 DPI & fond perdu 3 mm',
];

export const ProStudioView: React.FC<ProStudioViewProps> = ({
  user,
  initialOccasion,
  customServicePriceXof,
  onSelectProposition,
  onSubmitCustomRequest,
  onOpenPricing,
}) => {
  const [mode, setMode] = useState<'studio' | 'sur_mesure'>('studio');
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [phase, setPhase] = useState<'wizard' | 'working' | 'results'>('wizard');
  const [workingStepIdx, setWorkingStepIdx] = useState(0);

  const [brief, setBrief] = useState<StudioBrief>({
    occasion: initialOccasion ?? 'mariage',
    names: '',
    title: '',
    date: '',
    time: '',
    venue: '',
    message: '',
    contact: '',
    ambiance: 'elegance_doree',
    language: 'fr',
    contentScope: 'pack_evenement',
    formatKey: 'a5',
  });

  const [copyLoading, setCopyLoading] = useState(false);
  const [copyVersions, setCopyVersions] = useState<Record<CopyTone, string> | null>(null);
  const [copySource, setCopySource] = useState<'gemini' | 'library' | null>(null);
  const [imageWarning, setImageWarning] = useState<string | null>(null);

  const [variationOffset, setVariationOffset] = useState(0);
  const [propositions, setPropositions] = useState<StudioProposition[]>([]);
  const [paletteIndexByProp, setPaletteIndexByProp] = useState<Record<string, number>>({});

  // État Service Sur Mesure
  const [customTitle, setCustomTitle] = useState('');
  const [customDetails, setCustomDetails] = useState('');
  const [customColors, setCustomColors] = useState('Or chaud, ivoire & indigo');
  const [customAmbiance, setCustomAmbiance] = useState('Prestige sur mesure');
  const [customImages, setCustomImages] = useState<string[]>([]);
  const [customSubmitted, setCustomSubmitted] = useState(false);

  const handleGenerateCopy = async () => {
    setCopyLoading(true);
    try {
      const res = await requestStudioCopywriting(brief);
      setCopyVersions(res.versions);
      setCopySource(res.source);
    } finally {
      setCopyLoading(false);
    }
  };

  const handleImageUpload = async (
    target: 'photo' | 'logo',
    e: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImageWarning(null);
    try {
      const res = await compressImageFor300Dpi(file, target === 'photo' ? 900 : 500);
      if (res.lowResWarning) setImageWarning(res.lowResWarning);
      if (target === 'photo') {
        setBrief((prev) => ({
          ...prev,
          photoDataUrl: res.dataUrl,
          photoWidthPx: res.widthPx,
          photoHeightPx: res.heightPx,
        }));
      } else {
        setBrief((prev) => ({
          ...prev,
          logoDataUrl: res.dataUrl,
          logoWidthPx: res.widthPx,
          logoHeightPx: res.heightPx,
        }));
      }
    } catch (err) {
      setImageWarning(
        err instanceof Error ? err.message : 'Erreur chargement image.'
      );
    }
    e.target.value = '';
  };

  const handleSurpriseMe = () => {
    const randomAmbiance =
      STUDIO_AMBIANCES[Math.floor(Math.random() * STUDIO_AMBIANCES.length)];
    setBrief((prev) => ({ ...prev, ambiance: randomAmbiance.id }));
  };

  const launchAtelier = async (nextOffset = 0, customBrief?: StudioBrief) => {
    const activeBrief = customBrief ?? brief;
    setPhase('working');
    setWorkingStepIdx(0);

    for (let i = 0; i < ATELIER_STEPS.length; i++) {
      setWorkingStepIdx(i);
      await new Promise((r) => setTimeout(r, 420));
    }

    const generated = generateStudioPropositions(activeBrief, nextOffset);
    setPropositions(generated);
    setPaletteIndexByProp({});
    setPhase('results');
  };

  const handleCyclePalette = (prop: StudioProposition) => {
    const currentIdx = paletteIndexByProp[prop.id] ?? 0;
    const nextIdx = (currentIdx + 1) % prop.palettes.length;
    const nextPalette = prop.palettes[nextIdx];
    setPaletteIndexByProp((prev) => ({ ...prev, [prop.id]: nextIdx }));
    setPropositions((prev) =>
      prev.map((item) => {
        if (item.id !== prop.id) return item;
        const updatedElements = item.project.elements.map((el) => {
          if (el.kind !== 'text') return el;
          if (el.label === 'En-tête' || el.label === 'Lieu' || el.label === 'Souche') {
            return { ...el, color: nextPalette.accent };
          }
          if (el.label === 'Message' || el.label === 'Date & Lieu') {
            return { ...el, color: nextPalette.textSecondary };
          }
          return { ...el, color: nextPalette.textPrimary };
        });
        return {
          ...item,
          project: {
            ...item.project,
            palette: nextPalette,
            elements: updatedElements,
          },
        };
      })
    );
  };

  const handleChooseProposition = async (prop: StudioProposition) => {
    const pack =
      brief.contentScope === 'pack_evenement'
        ? buildEventPack(prop.project, brief)
        : [prop.project];
    await onSelectProposition(prop.project, pack);
  };

  const handleSubmitCustomBrief = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customTitle.trim() || !customDetails.trim()) return;
    const now = new Date().toISOString();
    const reqItem: CustomDesignRequest = {
      id: `custom_${Date.now().toString(36)}`,
      userId: user?.id ?? 'local_user',
      userName: user?.firstName ?? 'Client FêteCarte',
      userPhone: user?.phone ?? 'Non renseigné',
      occasion: brief.occasion,
      title: customTitle.trim(),
      details: customDetails.trim(),
      ambiance: customAmbiance,
      colors: customColors,
      inspirationImages: customImages,
      status: 'Reçue',
      priceXof: customServicePriceXof,
      createdAt: now,
      updatedAt: now,
    };
    await onSubmitCustomRequest(reqItem);
    setCustomSubmitted(true);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* EN-TÊTE STUDIO */}
      <div className="rounded-3xl bg-[#1F1863] text-white p-6 sm:p-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300 flex items-center gap-1.5">
            <Crown className="w-4 h-4" /> FêteCarte Studio · Offre Pro Automatisée
          </p>
          <h1 className="font-display text-2xl sm:text-3xl font-bold mt-1">
            Donnez vos informations, le Studio crée tout pour vous
          </h1>
          <p className="text-sm text-indigo-100 mt-1 max-w-2xl">
            Aucun modèle à bricoler : nos algorithmes de composition appliquent les règles d’un directeur artistique et livrent 5 propositions finies prêtes à imprimer.
          </p>
        </div>

        <div className="flex flex-wrap gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setMode('studio')}
            className={`rounded-xl px-4 py-2.5 text-xs font-bold transition-colors min-h-[42px] ${
              mode === 'studio'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Atelier Automatique
          </button>
          <button
            type="button"
            onClick={() => setMode('sur_mesure')}
            className={`rounded-xl px-4 py-2.5 text-xs font-bold transition-colors min-h-[42px] ${
              mode === 'sur_mesure'
                ? 'bg-amber-500 text-stone-950'
                : 'bg-white/10 text-white hover:bg-white/20'
            }`}
          >
            Service Sur Mesure
          </button>
        </div>
      </div>

      {user?.plan !== 'pro' && (
        <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
          <p className="text-xs sm:text-sm text-amber-950 font-medium">
            Vous pouvez tester la création complète du Studio dès maintenant. L’activation Pro ({' '}
            <strong>Tarifs</strong>) débloque ensuite l’export HD sans filigrane, le Pack ZIP et les séries 200+ invités.
          </p>
          <button
            type="button"
            onClick={onOpenPricing}
            className="rounded-xl bg-[#1F1863] px-4 py-2 text-xs font-bold text-white hover:bg-[#17124A] shrink-0 min-h-[40px]"
          >
            Voir les tarifs Pro
          </button>
        </div>
      )}

      {mode === 'sur_mesure' ? (
        <div className="max-w-3xl mx-auto rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 space-y-6">
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
              Accompagnement dédié · {customServicePriceXof.toLocaleString('fr-FR')} FCFA
            </p>
            <h2 className="font-display text-2xl font-bold text-stone-900 mt-1">
              Confiez une création 100 % sur mesure à nos graphistes
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Votre demande arrive directement dans notre atelier. Suivez son avancée (Reçue, En conception, À valider, Terminée) depuis « Mes créations ».
            </p>
          </div>

          {customSubmitted ? (
            <div className="rounded-2xl border border-emerald-200 bg-emerald-50 p-6 text-center space-y-3">
              <Check className="w-8 h-8 text-emerald-700 mx-auto" />
              <h3 className="font-display text-xl font-bold text-emerald-950">
                Demande sur mesure reçue !
              </h3>
              <p className="text-sm text-emerald-800">
                Retrouvez votre commande dans « Mes créations » pour valider la maquette ou demander des retouches.
              </p>
              <button
                type="button"
                onClick={() => {
                  setCustomSubmitted(false);
                  setCustomTitle('');
                  setCustomDetails('');
                  setCustomImages([]);
                }}
                className="rounded-xl bg-emerald-700 px-5 py-2.5 text-xs font-bold text-white"
              >
                Envoyer une autre demande
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmitCustomBrief} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                    Occasion
                  </label>
                  <select
                    value={brief.occasion}
                    onChange={(e) =>
                      setBrief((p) => ({
                        ...p,
                        occasion: e.target.value as OccasionType,
                      }))
                    }
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                  >
                    {OCCASION_META.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                    Titre du projet *
                  </label>
                  <input
                    type="text"
                    required
                    value={customTitle}
                    onChange={(e) => setCustomTitle(e.target.value)}
                    placeholder="Ex : Mariage Haoua & Boubacar"
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                    Ambiance souhaitée
                  </label>
                  <input
                    type="text"
                    value={customAmbiance}
                    onChange={(e) => setCustomAmbiance(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                    Couleurs préférées
                  </label>
                  <input
                    type="text"
                    value={customColors}
                    onChange={(e) => setCustomColors(e.target.value)}
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase text-stone-600 mb-1">
                  Informations complètes (date, lieu, textes, souhaits) *
                </label>
                <textarea
                  rows={4}
                  required
                  value={customDetails}
                  onChange={(e) => setCustomDetails(e.target.value)}
                  placeholder="Décrivez votre événement et vos préférences..."
                  className="w-full rounded-xl border border-stone-300 p-3 text-sm"
                />
              </div>

              <div>
                <label className="inline-flex items-center gap-2 rounded-xl border border-stone-300 px-4 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50 cursor-pointer">
                  <ImagePlus className="w-4 h-4" />
                  Ajouter des images d’inspiration ({customImages.length})
                  <input
                    type="file"
                    accept="image/*"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      const res = await compressImageFor300Dpi(file, 400);
                      setCustomImages((prev) => [...prev.slice(0, 3), res.dataUrl]);
                    }}
                    className="hidden"
                  />
                </label>
              </div>

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F1863] py-3.5 text-sm font-bold text-white hover:bg-[#17124A] min-h-[48px]"
              >
                <Send className="w-4 h-4" />
                Envoyer mon brief sur mesure
              </button>
            </form>
          )}
        </div>
      ) : phase === 'working' ? (
        /* ÉCRAN ATELIER EN DIRECT */
        <div className="max-w-xl mx-auto rounded-3xl border border-stone-200 bg-white p-8 sm:p-10 text-center space-y-6 shadow-lg">
          <div className="mx-auto w-14 h-14 rounded-2xl bg-[#1F1863] text-amber-300 flex items-center justify-center">
            <Wand2 className="w-7 h-7 animate-spin" />
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B45309]">
              Votre studio travaille
            </p>
            <h2 className="font-display text-2xl font-bold text-stone-900 mt-1">
              Création de vos propositions sur mesure…
            </h2>
          </div>

          <div className="space-y-3 text-left">
            {ATELIER_STEPS.map((label, idx) => {
              const done = idx < workingStepIdx;
              const active = idx === workingStepIdx;
              return (
                <div
                  key={label}
                  className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm transition-all ${
                    done
                      ? 'border-emerald-200 bg-emerald-50 text-emerald-900'
                      : active
                        ? 'border-[#1F1863] bg-indigo-50 text-[#1F1863] font-semibold'
                        : 'border-stone-200 text-stone-400'
                  }`}
                >
                  <Check
                    className={`w-4 h-4 shrink-0 ${
                      done
                        ? 'text-emerald-600'
                        : active
                          ? 'text-[#1F1863]'
                          : 'text-stone-300'
                    }`}
                  />
                  <span>{label}</span>
                </div>
              );
            })}
          </div>
        </div>
      ) : phase === 'results' ? (
        /* RÉSULTATS : 5 PROPOSITIONS FINIES SANS OUTILS DE DESSIN */
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-emerald-700">
                Contrôle qualité validé · 5 créations exclusives
              </p>
              <h2 className="font-display text-xl sm:text-2xl font-bold text-stone-900">
                Choisissez votre coup de cœur
              </h2>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setPhase('wizard')}
                className="rounded-xl border border-stone-300 px-4 py-2.5 text-xs font-bold text-stone-700 hover:bg-stone-50 min-h-[42px]"
              >
                ← Modifier mes infos
              </button>
              <button
                type="button"
                onClick={() => {
                  const next = variationOffset + 1;
                  setVariationOffset(next);
                  void launchAtelier(next);
                }}
                className="inline-flex items-center gap-2 rounded-xl bg-[#1F1863] px-4 py-2.5 text-xs font-bold text-white hover:bg-[#17124A] min-h-[42px]"
              >
                <RefreshCw className="w-4 h-4" />
                Autres propositions
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {propositions.map((prop) => (
              <div
                key={prop.id}
                className="rounded-2xl border border-stone-200 bg-white p-5 flex flex-col justify-between gap-4 shadow-sm hover:shadow-md transition-shadow"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-bold text-stone-800">{prop.compositionName}</span>
                    <span className="font-semibold text-emerald-700">
                      {prop.certificate.scoreLabel}
                    </span>
                  </div>
                  <div className="bg-atelier-stage rounded-xl p-4 flex items-center justify-center min-h-[290px]">
                    <DesignPreviewCard
                      title={prop.project.title}
                      type={prop.project.type}
                      formatKey={prop.project.formatKey}
                      widthCm={prop.project.widthCm}
                      heightCm={prop.project.heightCm}
                      palette={prop.project.palette}
                      elements={prop.project.elements}
                      language={prop.project.language}
                      goldFoil={prop.project.goldFoil}
                      watermark={false}
                      maxWidthPx={prop.project.type === 'ticket' ? 320 : 220}
                    />
                  </div>
                  <p className="text-[11px] text-stone-500">
                    Palette : <strong>{prop.project.palette.name}</strong>
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleCyclePalette(prop)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50 min-h-[44px]"
                  >
                    <Palette className="w-4 h-4 text-[#B45309]" />
                    Changer les couleurs
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChooseProposition(prop)}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1F1863] py-2.5 text-xs font-bold text-white hover:bg-[#17124A] min-h-[44px]"
                  >
                    <Check className="w-4 h-4" />
                    Choisir
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      ) : (
        /* FORMULAIRE GUIDÉ : UN ÉCRAN PAR ÉTAPE */
        <div className="max-w-3xl mx-auto rounded-3xl border border-stone-200 bg-white p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-[#B45309]">
              Étape {step} sur 4
            </span>
            <div className="flex gap-1.5">
              {[1, 2, 3, 4].map((s) => (
                <div
                  key={s}
                  className={`h-2 w-8 rounded-full ${
                    s <= step ? 'bg-[#1F1863]' : 'bg-stone-200'
                  }`}
                />
              ))}
            </div>
          </div>

          {step === 1 && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-stone-900">
                Quelle occasion célébrez-vous ?
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {OCCASION_META.map((o) => {
                  const active = brief.occasion === o.id;
                  return (
                    <button
                      key={o.id}
                      type="button"
                      onClick={() =>
                        setBrief((prev) => ({
                          ...prev,
                          occasion: o.id,
                          formatKey: o.defaultType === 'ticket' ? 'ticket_souche' : 'a5',
                        }))
                      }
                      className={`rounded-2xl border p-4 text-left transition-all min-h-[76px] ${
                        active
                          ? 'border-[#1F1863] bg-indigo-50 ring-2 ring-[#1F1863]/20'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <p className="font-display text-base font-bold text-stone-900">
                        {o.label}
                      </p>
                      <p className="text-xs text-stone-500 mt-0.5">{o.tagline}</p>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="space-y-4">
              <h2 className="font-display text-2xl font-bold text-stone-900">
                Dites-nous l’essentiel de l’événement
              </h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    Noms / Organisateur
                  </label>
                  <input
                    type="text"
                    value={brief.names}
                    onChange={(e) => setBrief((p) => ({ ...p, names: e.target.value }))}
                    placeholder="Ex : Aïchatou & Ibrahim"
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    Titre de l’événement
                  </label>
                  <input
                    type="text"
                    value={brief.title}
                    onChange={(e) => setBrief((p) => ({ ...p, title: e.target.value }))}
                    placeholder="Ex : Cérémonie de mariage"
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    Date
                  </label>
                  <input
                    type="text"
                    value={brief.date}
                    onChange={(e) => setBrief((p) => ({ ...p, date: e.target.value }))}
                    placeholder="Ex : Samedi 14 Novembre 2026"
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    Heure
                  </label>
                  <input
                    type="text"
                    value={brief.time}
                    onChange={(e) => setBrief((p) => ({ ...p, time: e.target.value }))}
                    placeholder="Ex : 16h30"
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    Lieu / Quartier / Ville
                  </label>
                  <input
                    type="text"
                    value={brief.venue}
                    onChange={(e) => setBrief((p) => ({ ...p, venue: e.target.value }))}
                    placeholder="Ex : Palais des Congrès, Niamey"
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-stone-600 mb-1">
                    Contact / RSVP
                  </label>
                  <input
                    type="text"
                    value={brief.contact}
                    onChange={(e) => setBrief((p) => ({ ...p, contact: e.target.value }))}
                    placeholder="Ex : +227 90 12 34 56"
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-stone-600 mb-1">
                  Langue de l’invitation
                </label>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                  {(
                    [
                      { id: 'fr', label: 'Français' },
                      { id: 'en', label: 'English' },
                      { id: 'ar', label: 'العربية (RTL)' },
                      { id: 'bilingue', label: 'Bilingue FR/AR' },
                    ] as const
                  ).map((l) => (
                    <button
                      key={l.id}
                      type="button"
                      onClick={() =>
                        setBrief((p) => ({ ...p, language: l.id as ContentLanguage }))
                      }
                      className={`rounded-xl border py-2 text-xs font-bold min-h-[40px] ${
                        brief.language === l.id
                          ? 'border-[#1F1863] bg-indigo-50 text-[#1F1863]'
                          : 'border-stone-200 text-stone-700'
                      }`}
                    >
                      {l.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-bold text-stone-600">
                    Message ou programme
                  </label>
                  <button
                    type="button"
                    onClick={handleGenerateCopy}
                    disabled={copyLoading}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-900 hover:bg-amber-200"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {copyLoading ? 'Rédaction...' : 'Proposer 3 textes élégants'}
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={brief.message}
                  onChange={(e) => setBrief((p) => ({ ...p, message: e.target.value }))}
                  placeholder="Laissez vide ou choisissez une proposition ci-dessus..."
                  className="w-full rounded-xl border border-stone-300 p-3 text-sm"
                />

                {copyVersions && (
                  <div className="space-y-2 pt-1">
                    <p className="text-[11px] font-semibold text-stone-500">
                      Cliquez sur un style pour l’appliquer (
                      {copySource === 'gemini'
                        ? 'Rédaction IA Gemini'
                        : 'Bibliothèque éditoriale FêteCarte'}
                      ) :
                    </p>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                      {(
                        [
                          { key: 'formel', label: 'Formel' },
                          { key: 'chaleureux', label: 'Chaleureux' },
                          { key: 'familial', label: 'Familial' },
                        ] as const
                      ).map((tone) => (
                        <button
                          key={tone.key}
                          type="button"
                          onClick={() =>
                            setBrief((p) => ({ ...p, message: copyVersions[tone.key] }))
                          }
                          className="rounded-xl border border-stone-200 bg-[#FAF9F6] p-3 text-left hover:border-[#1F1863] transition-colors"
                        >
                          <p className="text-xs font-bold text-[#1F1863]">{tone.label}</p>
                          <p className="text-[11px] text-stone-600 mt-1 line-clamp-3">
                            {copyVersions[tone.key]}
                          </p>
                        </button>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="space-y-5">
              <div>
                <h2 className="font-display text-2xl font-bold text-stone-900">
                  Vos photos ou logo (optionnel)
                </h2>
                <p className="text-sm text-stone-600 mt-1">
                  Le Studio recadre automatiquement vos propres photos avec une retouche douce. Aucune image artificielle de personnes n’est générée.
                </p>
              </div>

              {imageWarning && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0 text-amber-700" />
                  <span>{imageWarning}</span>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-2xl border border-stone-200 p-4 space-y-3">
                  <p className="text-sm font-bold text-stone-900">Photo principale</p>
                  <p className="text-xs text-stone-500">
                    Idéal pour un couple, un portrait ou la vedette d’une soirée.
                  </p>
                  {brief.photoDataUrl && (
                    <img
                      src={brief.photoDataUrl}
                      alt="Aperçu photo"
                      className="h-32 w-full object-cover rounded-xl"
                    />
                  )}
                  <label className="inline-flex items-center justify-center gap-2 w-full rounded-xl border border-stone-300 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50 cursor-pointer min-h-[44px]">
                    <ImagePlus className="w-4 h-4" />
                    {brief.photoDataUrl ? 'Changer la photo' : 'Importer une photo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload('photo', e)}
                      className="hidden"
                    />
                  </label>
                </div>

                <div className="rounded-2xl border border-stone-200 p-4 space-y-3">
                  <p className="text-sm font-bold text-stone-900">Logo ou blason</p>
                  <p className="text-xs text-stone-500">
                    Monogramme familial, logo d’événement ou d’entreprise.
                  </p>
                  {brief.logoDataUrl && (
                    <img
                      src={brief.logoDataUrl}
                      alt="Aperçu logo"
                      className="h-32 w-full object-contain rounded-xl bg-stone-50 p-2"
                    />
                  )}
                  <label className="inline-flex items-center justify-center gap-2 w-full rounded-xl border border-stone-300 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50 cursor-pointer min-h-[44px]">
                    <ImagePlus className="w-4 h-4" />
                    {brief.logoDataUrl ? 'Changer le logo' : 'Importer un logo'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={(e) => handleImageUpload('logo', e)}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-2xl font-bold text-stone-900">
                  Ambiance & contenu souhaité
                </h2>
                <button
                  type="button"
                  onClick={handleSurpriseMe}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-amber-100 px-3.5 py-2 text-xs font-bold text-amber-900 hover:bg-amber-200 min-h-[40px]"
                >
                  <Sparkles className="w-4 h-4" />
                  Surprends-moi !
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {STUDIO_AMBIANCES.map((amb) => {
                  const selected = brief.ambiance === amb.id;
                  return (
                    <button
                      key={amb.id}
                      type="button"
                      onClick={() =>
                        setBrief((p) => ({
                          ...p,
                          ambiance: amb.id as StudioAmbianceId,
                        }))
                      }
                      className={`rounded-2xl border p-4 text-left transition-all ${
                        selected
                          ? 'border-[#1F1863] bg-indigo-50 ring-2 ring-[#1F1863]/20'
                          : 'border-stone-200 hover:border-stone-300'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 mb-2.5">
                        {amb.previewSwatches.map((hex) => (
                          <span
                            key={hex}
                            className="h-5 w-5 rounded-full border border-stone-300"
                            style={{ backgroundColor: hex }}
                          />
                        ))}
                      </div>
                      <p className="font-display text-base font-bold text-stone-900">
                        {amb.name}
                      </p>
                      <p className="text-xs text-stone-600 mt-1">{amb.subtitle}</p>
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-stone-100">
                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-2">
                    Contenu à générer
                  </label>
                  <div className="grid grid-cols-1 gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setBrief((p) => ({ ...p, contentScope: 'pack_evenement' }))
                      }
                      className={`rounded-xl border p-3 text-left text-xs ${
                        brief.contentScope === 'pack_evenement'
                          ? 'border-[#1F1863] bg-indigo-50'
                          : 'border-stone-200'
                      }`}
                    >
                      <p className="font-bold text-stone-900">
                        Pack événement complet (Recommandé)
                      </p>
                      <p className="text-stone-500 mt-0.5">
                        A5/A6 imprimable + Carré + Statut 9:16 + Remerciement + Ticket numéroté
                      </p>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        setBrief((p) => ({ ...p, contentScope: 'invitation_seule' }))
                      }
                      className={`rounded-xl border p-3 text-left text-xs ${
                        brief.contentScope === 'invitation_seule'
                          ? 'border-[#1F1863] bg-indigo-50'
                          : 'border-stone-200'
                      }`}
                    >
                      <p className="font-bold text-stone-900">Création principale seule</p>
                      <p className="text-stone-500 mt-0.5">
                        Uniquement le format principal choisi ci-contre
                      </p>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold uppercase text-stone-600 mb-2">
                    Format principal
                  </label>
                  <select
                    value={brief.formatKey}
                    onChange={(e) =>
                      setBrief((p) => ({
                        ...p,
                        formatKey: e.target.value as FormatKey,
                      }))
                    }
                    className="w-full rounded-xl border border-stone-300 px-3.5 py-2.5 text-sm"
                  >
                    {(Object.keys(FORMAT_SPECS) as FormatKey[]).map((fk) => (
                      <option key={fk} value={fk}>
                        {FORMAT_SPECS[fk].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          )}

          {/* NAVIGATION ÉTAPES */}
          <div className="flex items-center justify-between pt-4 border-t border-stone-100">
            <button
              type="button"
              disabled={step === 1}
              onClick={() => setStep((s) => (s > 1 ? ((s - 1) as 1 | 2 | 3 | 4) : s))}
              className="inline-flex items-center gap-1.5 rounded-xl border border-stone-300 px-4 py-2.5 text-xs font-bold text-stone-700 disabled:opacity-40 min-h-[44px]"
            >
              <ArrowLeft className="w-4 h-4" />
              Précédent
            </button>

            {step < 4 ? (
              <button
                type="button"
                onClick={() => setStep((s) => ((s + 1) as 1 | 2 | 3 | 4))}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1F1863] px-5 py-2.5 text-xs font-bold text-white hover:bg-[#17124A] min-h-[44px]"
              >
                Suivant
                <ArrowRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void launchAtelier(0)}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-500 px-6 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400 min-h-[44px]"
              >
                <Wand2 className="w-4 h-4" />
                Composer mes 5 propositions
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
