import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  Palette,
  Printer,
  Sparkles,
  Square,
  Ticket,
  Wand2,
} from 'lucide-react';
import type {
  DesignPalette,
  MeasureUnit,
  OccasionType,
  TemplateItem,
  UiLanguage,
} from '../types/karta.ts';
import { t } from '../data/i18n.ts';
import { OCCASION_META, formatDimensionLabel, FORMAT_SPECS } from '../data/formats.ts';
import { COLOR_PREFERENCE_SHORTCUTS, EVENT_STYLING_PROFILES } from '../data/eventStyling.ts';
import { getPaletteById } from '../data/palettes.ts';
import { buildEventPack } from '../utils/studioComposer.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface HomeViewProps {
  lang: UiLanguage;
  unit: MeasureUnit;
  templates: TemplateItem[];
  onOpenCatalog: (occasion?: OccasionType, docType?: 'all' | 'invitation' | 'ticket' | 'remerciement') => void;
  onOpenStudio: (occasion?: OccasionType, scope?: 'invitation_seule' | 'ticket_seul' | 'pack_evenement') => void;
  onOpenPricing: () => void;
  onUseTemplate: (tpl: TemplateItem) => void;
}

const DEMO_PALETTE_IDS = [
  'emeraude_or',
  'bordeaux_or',
  'saphir_imperial',
  'terracotta_soleil',
  'rose_poudre',
  'lagon_turquoise',
  'or_imperial',
  'noir_or_studio',
];

const SHOWCASE_PALETTES: Array<{
  id: string;
  label: string;
  palette: DesignPalette;
  occasion: OccasionType;
  names: string;
  venue: string;
  date: string;
  dressCode: string;
}> = [
  {
    id: 'emeraude_creme',
    label: 'Émeraude & Crème',
    occasion: 'mariage',
    names: 'Amina & Thomas',
    venue: 'Domaine des Oliviers',
    date: 'Samedi 24 août · 18h30',
    dressCode: 'Tenue de cérémonie élégante',
    palette: {
      id: 'home_sc_emeraude',
      name: 'Émeraude & Crème',
      family: 'verts',
      moods: ['royal', 'luxe'],
      background: '#113A2E',
      accent: '#E2BE68',
      textPrimary: '#FAF6EE',
      textSecondary: '#C8D8D1',
      borderColor: '#E2BE68',
      ornamentColor: '#E2BE68',
      stubColor: '#E2BE68',
      borderStyle: 'double-gold',
      metallicFoil: 'gold',
      tier: 'standard',
    },
  },
  {
    id: 'bordeaux_champagne',
    label: 'Bordeaux & Champagne',
    occasion: 'gala',
    names: 'Gala de Prestige',
    venue: 'Grand Salon Étoile',
    date: 'Vendredi 18 sept. · 20h00',
    dressCode: 'Tenue de gala / Black Tie',
    palette: {
      id: 'home_sc_bordeaux',
      name: 'Bordeaux & Champagne',
      family: 'rouges_bordeaux',
      moods: ['luxe', 'royal'],
      background: '#48131E',
      accent: '#E6C67E',
      textPrimary: '#FDF7EE',
      textSecondary: '#E3CFD1',
      borderColor: '#E6C67E',
      ornamentColor: '#E6C67E',
      stubColor: '#E6C67E',
      borderStyle: 'double-gold',
      metallicFoil: 'champagne',
      tier: 'standard',
    },
  },
  {
    id: 'bleu_roi_blanc',
    label: 'Bleu roi & Blanc',
    occasion: 'anniversaire',
    names: 'Nadia · 30 ans',
    venue: 'Terrasse Azur',
    date: 'Samedi 10 oct. · 19h30',
    dressCode: 'Chic cocktail & touche dorée',
    palette: {
      id: 'home_sc_bleu',
      name: 'Bleu roi & Blanc',
      family: 'turquoises_bleus',
      moods: ['festif', 'royal'],
      background: '#173B7A',
      accent: '#F0C76B',
      textPrimary: '#FFFFFF',
      textSecondary: '#D2DDF0',
      borderColor: '#F0C76B',
      ornamentColor: '#F0C76B',
      stubColor: '#F0C76B',
      borderStyle: 'double-gold',
      metallicFoil: 'gold',
      tier: 'standard',
    },
  },
  {
    id: 'terracotta_lin',
    label: 'Terracotta & Lin',
    occasion: 'fiancailles',
    names: 'Clara & Mehdi',
    venue: 'Jardin de la Cour',
    date: 'Dimanche 6 sept. · 16h00',
    dressCode: 'Tons lin, sable & terracotta',
    palette: {
      id: 'home_sc_terracotta',
      name: 'Terracotta & Lin',
      family: 'oranges_terracotta',
      moods: ['romantique', 'nature'],
      background: '#F6EFE6',
      accent: '#B4583A',
      textPrimary: '#2F1D15',
      textSecondary: '#6B5246',
      borderColor: '#B4583A',
      ornamentColor: '#B4583A',
      stubColor: '#B4583A',
      borderStyle: 'geometric-motif',
      metallicFoil: 'copper',
      tier: 'standard',
    },
  },
  {
    id: 'rose_sauge',
    label: 'Rose poudré & Sauge',
    occasion: 'bapteme',
    names: 'Baptême de Léa',
    venue: 'Maison Blanche',
    date: 'Dimanche 20 sept. · 12h30',
    dressCode: 'Tenue claire & pastel',
    palette: {
      id: 'home_sc_rose',
      name: 'Rose poudré & Sauge',
      family: 'pastels',
      moods: ['romantique', 'enfantin'],
      background: '#FBF4F2',
      accent: '#5C7762',
      textPrimary: '#2B2221',
      textSecondary: '#6B5A58',
      borderColor: '#C99B97',
      ornamentColor: '#5C7762',
      stubColor: '#5C7762',
      borderStyle: 'festive-arch',
      metallicFoil: 'rose_gold',
      tier: 'standard',
    },
  },
  {
    id: 'violet_argent',
    label: 'Prune & Argent',
    occasion: 'soiree',
    names: 'Soirée Éclipse',
    venue: 'Pavillon Lumière',
    date: 'Samedi 14 nov. · 21h00',
    dressCode: 'Chic nocturne & reflets argent',
    palette: {
      id: 'home_sc_prune',
      name: 'Prune & Argent',
      family: 'violets_lavande',
      moods: ['luxe', 'festif'],
      background: '#381B38',
      accent: '#D2D6E2',
      textPrimary: '#FCF5FA',
      textSecondary: '#DEC8DC',
      borderColor: '#D2D6E2',
      ornamentColor: '#D2D6E2',
      stubColor: '#D2D6E2',
      borderStyle: 'double-gold',
      metallicFoil: 'silver',
      tier: 'standard',
    },
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  lang,
  unit,
  templates,
  onOpenCatalog,
  onOpenStudio,
  onOpenPricing,
  onUseTemplate,
}) => {
  const copy = t(lang);
  const [demoPaletteId, setDemoPaletteId] = useState(DEMO_PALETTE_IDS[0]);
  const [showcaseId, setShowcaseId] = useState(SHOWCASE_PALETTES[0].id);
  const demoPalette = getPaletteById(demoPaletteId);
  const featured = templates.filter((tpl) => tpl.type !== 'ticket').slice(0, 4);
  const ticketTemplates = templates.filter((tpl) => tpl.published && tpl.type === 'ticket');

  const activeShowcase =
    SHOWCASE_PALETTES.find((s) => s.id === showcaseId) ?? SHOWCASE_PALETTES[0];
  const activeStyling = EVENT_STYLING_PROFILES[activeShowcase.occasion];
  const packShowcase = useMemo(() => {
    const baseSpec = FORMAT_SPECS.a5;
    const baseProject = {
      id: `home_pack_${activeShowcase.id}`,
      ownerId: 'showcase',
      source: 'studio_pro' as const,
      title: activeShowcase.names,
      type: 'invitation' as const,
      occasion: activeShowcase.occasion,
      language: lang === 'ar' ? ('ar' as const) : lang === 'en' ? ('en' as const) : ('fr' as const),
      formatKey: 'a5' as const,
      widthCm: baseSpec.widthCm,
      heightCm: baseSpec.heightCm,
      palette: activeShowcase.palette,
      elements: [],
      eventNames: activeShowcase.names,
      eventDate: activeShowcase.date,
      eventVenue: activeShowcase.venue,
      eventMessage:
        lang === 'en'
          ? 'Join us to celebrate this unforgettable moment together.'
          : lang === 'ar'
            ? 'يسعدنا حضوركم ومشاركتنا هذه اللحظات السعيدة.'
            : 'Nous avons la joie de vous convier à partager ce moment inoubliable.',
      metallicFoil: activeShowcase.palette.metallicFoil,
      status: 'draft' as const,
      createdAt: '',
      updatedAt: '',
    };
    return buildEventPack(baseProject, {
      names: activeShowcase.names,
      date: activeShowcase.date,
      venue: activeShowcase.venue,
      dressCode: activeShowcase.dressCode,
      colorPreference: 'palette',
    });
  }, [activeShowcase, lang]);

  return (
    <div className="space-y-14 pb-16">
      {/* Hero with Live Interactive Palette Switcher */}
      <section className="overflow-hidden rounded-2xl bg-[#0F0E12] bg-studio-stage px-5 py-10 text-[#FAF6EE] sm:px-10 sm:py-14">
        <div className="grid items-center gap-10 lg:grid-cols-[1.15fr_0.85fr]">
          <div className="space-y-6">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-[#E6BE68]">
              {copy.heroEyebrow}
            </div>
            <h1 className="font-serif text-3xl font-bold leading-[1.08] tracking-tight sm:text-5xl">
              {copy.heroTitle}
            </h1>
            <p className="max-w-xl text-sm leading-relaxed text-stone-300 sm:text-base">
              {copy.heroSub}
            </p>
            <div className="flex flex-wrap gap-3 pt-1">
              <button
                type="button"
                onClick={() => onOpenStudio()}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-lg bg-[#D9A441] px-5 text-sm font-bold text-[#0F0E12] transition hover:bg-[#E7B75A]"
              >
                <Sparkles className="h-4 w-4" />
                {copy.ctaLaunchStudio}
              </button>
              <button
                type="button"
                onClick={() => onOpenCatalog()}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-white/25 bg-white/5 px-5 text-sm font-semibold text-white transition hover:bg-white/10"
              >
                {copy.ctaBrowseFree}
                <ArrowRight className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => onOpenCatalog(undefined, 'ticket')}
                className="inline-flex min-h-[48px] items-center gap-2 rounded-lg border border-[#D9A441]/50 bg-[#D9A441]/10 px-5 text-sm font-semibold text-[#F2CE7A] transition hover:bg-[#D9A441]/20"
              >
                <Ticket className="h-4 w-4" />
                {lang === 'en' ? 'QR Tickets' : lang === 'ar' ? 'تذاكر QR' : 'Tickets QR'}
              </button>
            </div>
            <p className="text-xs text-stone-400">{copy.noPrintOrderNote}</p>
          </div>

          <div className="mx-auto w-full max-w-[300px] space-y-4">
            <DesignPreviewCard
              title="Claire & Karim"
              palette={demoPalette}
              widthCm={14.8}
              heightCm={21}
              type="invitation"
              language={lang}
              metallicFoil={demoPalette.metallicFoil}
              elements={[
                {
                  id: 'h1',
                  kind: 'text',
                  label: 'Eyebrow',
                  role: 'accent',
                  text: lang === 'ar' ? 'دعوة زفاف' : lang === 'en' ? 'Official Invitation' : 'Invitation officielle',
                  xPct: 10,
                  yPct: 18,
                  widthPct: 80,
                  fontSizePt: 9,
                  fontFamily: lang === 'ar' ? 'Noto Sans Arabic' : 'Plus Jakarta Sans',
                  color: demoPalette.accent,
                  align: 'center',
                  fontWeight: '600',
                  uppercase: lang !== 'ar',
                  letterSpacingEm: lang === 'ar' ? 0 : 0.16,
                },
                {
                  id: 'h2',
                  kind: 'text',
                  label: 'Names',
                  role: 'title',
                  text: lang === 'ar' ? 'ليلى وكريم' : 'Claire & Karim',
                  xPct: 8,
                  yPct: 34,
                  widthPct: 84,
                  fontSizePt: 26,
                  fontFamily: lang === 'ar' ? 'Amiri' : 'Playfair Display',
                  color: demoPalette.textPrimary,
                  align: 'center',
                  fontWeight: '700',
                },
                {
                  id: 'h3',
                  kind: 'text',
                  label: 'Message',
                  role: 'body',
                  text:
                    lang === 'ar'
                      ? 'يسعدنا دعوتكم لمشاركتنا هذه الأمسية السعيدة.'
                      : lang === 'en'
                        ? 'Join us for an evening of joy, music, and celebration.'
                        : 'Nous avons la joie de vous convier à notre célébration.',
                  xPct: 12,
                  yPct: 55,
                  widthPct: 76,
                  fontSizePt: 10.5,
                  fontFamily: lang === 'ar' ? 'Noto Sans Arabic' : 'Plus Jakarta Sans',
                  color: demoPalette.textSecondary,
                  align: 'center',
                  fontWeight: '400',
                },
                {
                  id: 'h4',
                  kind: 'text',
                  label: 'Date',
                  role: 'date',
                  text: '24 · 08 · 2026 · 19:00',
                  xPct: 10,
                  yPct: 75,
                  widthPct: 80,
                  fontSizePt: 11,
                  fontFamily: 'Plus Jakarta Sans',
                  color: demoPalette.accent,
                  align: 'center',
                  fontWeight: '700',
                },
              ]}
            />

            {/* Live palette switcher */}
            <div className="space-y-2 rounded-xl border border-white/10 bg-white/5 p-3">
              <div className="flex items-center justify-between text-[11px] font-medium text-stone-300">
                <span className="inline-flex items-center gap-1.5">
                  <Palette className="h-3.5 w-3.5 text-[#E6BE68]" />
                  Essayez une palette
                </span>
                <span className="text-[#E6BE68]">{demoPalette.name}</span>
              </div>
              <div className="flex flex-wrap justify-between gap-1.5">
                {DEMO_PALETTE_IDS.map((id) => {
                  const p = getPaletteById(id);
                  const active = id === demoPaletteId;
                  return (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setDemoPaletteId(id)}
                      aria-label={p.name}
                      title={p.name}
                      className={`h-7 w-7 overflow-hidden rounded-full border-2 transition ${
                        active ? 'scale-110 border-[#E6BE68]' : 'border-white/25 hover:scale-105'
                      }`}
                      style={{
                        background: `linear-gradient(135deg, ${p.background} 52%, ${p.accent} 52%)`,
                      }}
                    />
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Complete Suite Overview: Custom Colors + 6-Piece Pack + Square 1:1 + Photo Elegance */}
      <section className="space-y-6 rounded-2xl border border-stone-200 bg-white p-5 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-amber-800">
              <Sparkles className="h-3.5 w-3.5" />
              {lang === 'en'
                ? 'Complete event suite'
                : lang === 'ar'
                  ? 'نظرة شاملة على كل ما نصنعه'
                  : 'Aperçu complet de tout ce que vous pouvez créer'}
            </div>
            <h2 className="font-serif text-2xl font-bold text-[#0F0E12] sm:text-3xl">
              {lang === 'en'
                ? 'Your colors, 6 matching pieces, square 1:1 & photo styling'
                : lang === 'ar'
                  ? 'ألوانك المفضلة، باقة من 6 قطع، مقاس مربع وتنسيق صور'
                  : 'Vos propres couleurs, 6 pièces assorties, carré 1:1 & retouche élégance'}
            </h2>
            <p className="text-sm text-stone-600">
              {lang === 'en'
                ? 'Tap a color preference below to preview a complete coordinated event pack.'
                : lang === 'ar'
                  ? 'اختر تناغم الألوان أدناه لمعاينة باقة الحدث الكاملة المتناسقة.'
                  : 'Touchez une harmonie ci-dessous pour voir instantanément tout votre pack événement assorti — bien au-delà du noir & or.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenStudio(activeShowcase.occasion, 'pack_evenement')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A] transition hover:bg-stone-800"
          >
            <Wand2 className="h-4 w-4" />
            {lang === 'en'
              ? 'Create my full pack'
              : lang === 'ar'
                ? 'إنشاء باقتي الكاملة'
                : 'Créer mon pack complet'}
          </button>
        </div>

        {/* Interactive Color-Preference Bar */}
        <div className="flex flex-wrap gap-2">
          {COLOR_PREFERENCE_SHORTCUTS.map((sc) => {
            const active = sc.id === showcaseId;
            return (
              <button
                key={sc.id}
                type="button"
                onClick={() => setShowcaseId(sc.id)}
                className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3 text-xs font-semibold transition ${
                  active
                    ? 'border-[#0F0E12] bg-[#0F0E12] text-[#F2CE7A]'
                    : 'border-stone-200 bg-stone-50 text-stone-800 hover:border-amber-500'
                }`}
              >
                <span className="flex -space-x-1">
                  {sc.swatches.map((hex, i) => (
                    <span
                      key={i}
                      className="h-3.5 w-3.5 rounded-full border border-white/80 shadow-xs"
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                </span>
                {sc.label}
              </button>
            );
          })}
        </div>

        {/* Live 6-Piece Pack Preview Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {packShowcase.map((piece) => {
            const label = piece.title.split(' · ').slice(1).join(' · ') || piece.title;
            const spec = FORMAT_SPECS[piece.formatKey];
            const isSquare = piece.formatKey === 'carre';
            const isVertical = piece.formatKey === 'statut_vertical';
            const isTicket = piece.type === 'ticket';
            return (
              <div
                key={piece.id}
                className="flex flex-col rounded-xl border border-stone-200 bg-stone-50 p-3 transition hover:border-amber-400"
              >
                <div className="flex min-h-[195px] items-center justify-center rounded-lg bg-stone-200/70 p-3">
                  <div
                    className={
                      isTicket
                        ? 'w-full'
                        : isVertical
                          ? 'w-[52%]'
                          : isSquare
                            ? 'w-[74%]'
                            : 'w-[68%]'
                    }
                  >
                    <DesignPreviewCard
                      title={piece.title}
                      palette={piece.palette}
                      elements={piece.elements}
                      widthCm={spec.widthCm}
                      heightCm={spec.heightCm}
                      type={piece.type}
                      language={piece.language}
                      metallicFoil={piece.metallicFoil}
                      compact
                    />
                  </div>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#0F0E12]">{label}</div>
                    <div className="text-[11px] text-stone-500 tabular-nums">
                      {spec.label[lang]} · {formatDimensionLabel(spec.widthCm, spec.heightCm, unit)}
                      {isTicket ? ' · QR Pro' : ''}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenStudio(
                        activeShowcase.occasion,
                        isTicket ? 'ticket_seul' : 'pack_evenement'
                      )
                    }
                    className="shrink-0 rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-[11px] font-bold text-[#0F0E12] hover:bg-stone-100"
                  >
                    {lang === 'en' ? 'Try' : lang === 'ar' ? 'جرب' : 'Créer'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* 3 Feature Highlight Cards */}
        <div className="grid gap-3 pt-1 md:grid-cols-3">
          <div className="space-y-1.5 rounded-xl border border-stone-200 bg-[#FAF8F5] p-4">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#0F0E12]">
              <Palette className="h-4 w-4 text-amber-700" />
              Couleurs sur mesure automatiques
            </div>
            <p className="text-xs leading-relaxed text-stone-600">
              Décrivez vos teintes préférées (ex. bordeaux &amp; champagne, vert émeraude, bleu roi) : le Studio compose automatiquement des harmonies lisibles sur tout votre pack.
            </p>
          </div>
          <div className="space-y-1.5 rounded-xl border border-stone-200 bg-[#FAF8F5] p-4">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#0F0E12]">
              <Square className="h-4 w-4 text-amber-700" />
              Format carré 1:1 &amp; pack 6 pièces
            </div>
            <p className="text-xs leading-relaxed text-stone-600">
              Invitations carrées 14 × 14 cm prêtes pour WhatsApp, Instagram et l’impression, livrées avec ticket, statut 9:16, remerciement et programme/menu.
            </p>
          </div>
          <div className="space-y-1.5 rounded-xl border border-stone-200 bg-[#FAF8F5] p-4">
            <div className="inline-flex items-center gap-2 text-sm font-bold text-[#0F0E12]">
              <Camera className="h-4 w-4 text-amber-700" />
              Retouche photo, élégance &amp; tenue
            </div>
            <p className="text-xs leading-relaxed text-stone-600">
              Préréglages adaptés à chaque fête ({activeStyling.presetName}), cadres arche/cercle/carré doux, halo lumineux, cadrage visage et mention dress code en un clic.
            </p>
          </div>
        </div>
      </section>

      {/* Occasions Grid */}
      <section className="space-y-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 className="font-serif text-2xl font-bold text-[#0F0E12] sm:text-3xl">
              {copy.occasionsTitle}
            </h2>
            <p className="mt-1 text-sm text-stone-600">{copy.colorsShowcaseSub}</p>
          </div>
          <button
            type="button"
            onClick={() => onOpenCatalog()}
            className="text-sm font-semibold text-[#0F0E12] underline underline-offset-4"
          >
            {copy.ctaBrowseFree}
          </button>
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {OCCASION_META.map((occ) => (
            <button
              key={occ.id}
              type="button"
              onClick={() => onOpenStudio(occ.id)}
              className="flex flex-col items-start rounded-xl border border-stone-200 bg-white p-4 text-left transition hover:border-amber-500 hover:shadow-sm"
            >
              <span className="font-serif text-base font-bold text-[#0F0E12]">
                {occ.label[lang]}
              </span>
              <span className="mt-1 text-xs leading-snug text-stone-500">
                {occ.tagline[lang]}
              </span>
            </button>
          ))}
        </div>
      </section>

      {/* Two Distinct Offers */}
      <section className="grid gap-5 md:grid-cols-2">
        <div className="flex flex-col justify-between rounded-2xl border border-stone-200 bg-white p-6 sm:p-8">
          <div className="space-y-4">
            <div className="text-xs font-bold uppercase tracking-wider text-stone-500">
              {copy.standardLabel}
            </div>
            <h3 className="font-serif text-2xl font-bold text-[#0F0E12]">
              Personnalisez librement un modèle prêt
            </h3>
            <ul className="space-y-2 text-sm text-stone-700">
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>2 tests / créations gratuits (invitations & remerciements)</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>24+ palettes prêtes, sélecteur libre, photo & logo</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-700" />
                <span>Export PNG / JPG avec filigrane — sans ticket QR ni scanner</span>
              </li>
            </ul>
          </div>
          <button
            type="button"
            onClick={() => onOpenCatalog()}
            className="mt-6 min-h-[46px] rounded-lg border border-[#0F0E12] bg-white px-4 text-sm font-bold text-[#0F0E12] hover:bg-stone-50"
          >
            {copy.ctaBrowseFree}
          </button>
        </div>

        <div className="flex flex-col justify-between rounded-2xl bg-[#0F0E12] bg-studio-stage p-6 text-[#FAF6EE] sm:p-8">
          <div className="space-y-4">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#E6BE68]">
              <Wand2 className="h-3.5 w-3.5" />
              {copy.proLabel}
            </div>
            <h3 className="font-serif text-2xl font-bold">
              Zéro modèle, zéro retouche : le Studio compose tout
            </h3>
            <ul className="space-y-2 text-sm text-stone-300">
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E6BE68]" />
                <span>Tickets QR scannables + scanner QR hors connexion inclus</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E6BE68]" />
                <span>Pack complet 6 pièces (invitation, carré 1:1, ticket QR, 9:16, remerciement &amp; menu)</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E6BE68]" />
                <span>Couleurs sur mesure automatiques, retouche photo élégance &amp; PDF 300 DPI</span>
              </li>
            </ul>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => onOpenStudio()}
              className="min-h-[46px] flex-1 rounded-lg bg-[#D9A441] px-4 text-sm font-bold text-[#0F0E12] hover:bg-[#E7B75A]"
            >
              {copy.ctaLaunchStudio}
            </button>
            <button
              type="button"
              onClick={onOpenPricing}
              className="min-h-[46px] rounded-lg border border-white/25 px-4 text-sm font-semibold text-white hover:bg-white/10"
            >
              {copy.navPricing}
            </button>
          </div>
        </div>
      </section>

      {/* Featured Templates */}
      <section className="space-y-5">
        <div className="flex items-center justify-between">
          <h2 className="font-serif text-2xl font-bold text-[#0F0E12]">Modèles populaires</h2>
          <div className="inline-flex items-center gap-1.5 text-xs text-stone-500">
            <Printer className="h-3.5 w-3.5" />
            Prêt à imprimer chez vous ({unit.toUpperCase()})
          </div>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((tpl) => {
            const spec = FORMAT_SPECS[tpl.formatKey];
            return (
              <div
                key={tpl.id}
                className="flex flex-col rounded-xl border border-stone-200 bg-white p-3"
              >
                <div className="flex min-h-[210px] items-center justify-center rounded-lg bg-stone-50 p-3">
                  <div className={tpl.type === 'ticket' ? 'w-full' : 'w-[76%]'}>
                    <DesignPreviewCard
                      title={tpl.title}
                      palette={tpl.palette}
                      elements={tpl.elements}
                      widthCm={spec.widthCm}
                      heightCm={spec.heightCm}
                      type={tpl.type}
                      language={tpl.language}
                      compact
                      watermark
                    />
                  </div>
                </div>
                <div className="mt-3 flex flex-1 flex-col justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold text-[#0F0E12]">{tpl.title}</div>
                    <div className="text-xs text-stone-500 tabular-nums">
                      {spec.label[lang]} · {formatDimensionLabel(spec.widthCm, spec.heightCm, unit)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onUseTemplate(tpl)}
                    className="min-h-[40px] w-full rounded-lg bg-[#0F0E12] text-xs font-semibold text-white hover:bg-stone-800"
                  >
                    Personnaliser
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Decorative Printable Tickets Showcase */}
      {ticketTemplates.length > 0 && (
        <section className="space-y-5">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.16em] text-amber-800">
                <Ticket className="h-3.5 w-3.5" />
                {lang === 'en'
                  ? 'Scannable QR Tickets · Pro'
                  : lang === 'ar'
                    ? 'تذاكر QR للطباعة · Pro'
                    : 'Tickets QR scannables · Compte payant (Pro)'}
              </div>
              <h2 className="mt-1 font-serif text-2xl font-bold text-[#0F0E12] sm:text-3xl">
                {lang === 'en'
                  ? 'Concerts, parties & shows — ready to print'
                  : lang === 'ar'
                    ? 'حفلات وسهرات وعروض — جاهزة للطباعة'
                    : 'Concerts, soirées & spectacles — prêts à imprimer'}
              </h2>
              <p className="mt-1 text-sm text-stone-600">
                {lang === 'en'
                  ? 'Scannable QR tickets & offline entry scanner — included in paid Pro accounts only.'
                  : lang === 'ar'
                    ? 'تذاكر QR قابلة للمسح وماسح بدون إنترنت — متاحة في الحسابات المدفوعة (Pro) فقط.'
                    : 'Tickets QR scannables et scanner hors connexion — inclus uniquement dans les comptes payants (Pro), absents du compte gratuit.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenCatalog(undefined, 'ticket')}
                className="min-h-[40px] rounded-lg border border-stone-300 bg-white px-3.5 text-xs font-bold text-[#0F0E12] transition hover:bg-stone-50"
              >
                {lang === 'en' ? 'View all tickets' : lang === 'ar' ? 'عرض جميع التذاكر' : 'Voir tous les tickets'}
              </button>
              <button
                type="button"
                onClick={() => onOpenStudio('concert', 'ticket_seul')}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0F0E12] px-3.5 text-xs font-bold text-[#F2CE7A] transition hover:bg-stone-800"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {lang === 'en' ? 'Create in Studio' : lang === 'ar' ? 'إنشاء عبر الاستوديو' : 'Créer un ticket Studio'}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {ticketTemplates.map((tpl) => {
              const spec = FORMAT_SPECS[tpl.formatKey];
              return (
                <div
                  key={tpl.id}
                  className="flex flex-col rounded-xl border border-stone-200 bg-white p-3 transition hover:border-amber-500"
                >
                  <div className="flex min-h-[160px] items-center justify-center rounded-lg bg-stone-50 p-3">
                    <div className="w-full">
                      <DesignPreviewCard
                        title={tpl.title}
                        palette={tpl.palette}
                        elements={tpl.elements}
                        widthCm={spec.widthCm}
                        heightCm={spec.heightCm}
                        type={tpl.type}
                        language={tpl.language}
                        compact
                        watermark
                      />
                    </div>
                  </div>
                  <div className="mt-3 flex flex-1 flex-col justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-[#0F0E12]">{tpl.title}</div>
                      <div className="text-xs text-stone-500 tabular-nums">
                        {spec.label[lang]} · {formatDimensionLabel(spec.widthCm, spec.heightCm, unit)}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => onUseTemplate(tpl)}
                      className="min-h-[40px] w-full rounded-lg bg-[#0F0E12] text-xs font-semibold text-white transition hover:bg-stone-800"
                    >
                      {lang === 'en' ? 'Customize' : lang === 'ar' ? 'تخصيص' : 'Personnaliser'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
