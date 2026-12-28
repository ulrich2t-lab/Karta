import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Camera,
  Check,
  ChevronDown,
  Palette,
  Printer,
  Sparkles,
  Square,
  Ticket,
  Wand2,
} from 'lucide-react';
import type {
  DesignPalette,
  LuxuryStyleId,
  MeasureUnit,
  OccasionType,
  TemplateItem,
  UiLanguage,
} from '../types/karta.ts';
import { t } from '../data/i18n.ts';
import { OCCASION_META, formatDimensionLabel, FORMAT_SPECS } from '../data/formats.ts';
import { COLOR_PREFERENCE_SHORTCUTS, EVENT_STYLING_PROFILES } from '../data/eventStyling.ts';
import { HAUTE_SHOWCASE_ITEMS } from '../data/luxuryStyles.ts';
import { getPaletteById } from '../data/palettes.ts';
import { buildEventPack } from '../utils/studioComposer.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface HomeViewProps {
  lang: UiLanguage;
  unit: MeasureUnit;
  templates: TemplateItem[];
  onOpenCatalog: (occasion?: OccasionType, docType?: 'all' | 'invitation' | 'ticket' | 'remerciement') => void;
  onOpenStudio: (
    occasion?: OccasionType,
    scope?: 'invitation_seule' | 'ticket_seul' | 'pack_evenement',
    luxuryStyle?: LuxuryStyleId
  ) => void;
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
    label: 'Cathédrale Émeraude',
    occasion: 'mariage',
    names: 'Amina & Thomas',
    venue: 'Domaine des Oliviers',
    date: 'Samedi 24 août · 18h30',
    dressCode: 'Tenue de cérémonie élégante',
    palette: {
      id: 'home_sc_emeraude',
      name: 'Émeraude & Or',
      family: 'verts',
      moods: ['royal', 'luxe'],
      background: '#0A3125',
      accent: '#E9C46A',
      textPrimary: '#FCF7EC',
      textSecondary: '#CFE0D7',
      borderColor: '#E4BD63',
      ornamentColor: '#E9C46A',
      stubColor: '#E4BD63',
      borderStyle: 'double-gold',
      luxuryStyle: 'royal_cathedral',
      metallicFoil: 'gold',
      gradient: { enabled: true, colors: ['#062119', '#0E3F30', '#07281E'], angleDeg: 145 },
      tier: 'standard',
    },
  },
  {
    id: 'bordeaux_champagne',
    label: 'Sceau Bordeaux',
    occasion: 'mariage',
    names: 'Élise & David',
    venue: 'Grand Salon Étoile',
    date: 'Vendredi 18 sept. · 20h00',
    dressCode: 'Bordeaux & Ivoire',
    palette: {
      id: 'home_sc_bordeaux',
      name: 'Ivoire & Sceau Bordeaux',
      family: 'rouges_bordeaux',
      moods: ['luxe', 'royal'],
      background: '#FBF9F4',
      accent: '#6F1426',
      textPrimary: '#4E111E',
      textSecondary: '#7A4750',
      borderColor: '#CBB8A0',
      ornamentColor: '#6F1426',
      stubColor: '#6F1426',
      borderStyle: 'minimal-hairline',
      luxuryStyle: 'wax_seal_ribbon',
      metallicFoil: 'none',
      tier: 'standard',
    },
  },
  {
    id: 'bleu_roi_blanc',
    label: 'Gatsby Nuit & Or',
    occasion: 'fin_annee',
    names: 'Réveillon 2027',
    venue: 'Terrasse Azur',
    date: 'Jeudi 31 déc. · 20h30',
    dressCode: 'Chic cocktail & touche dorée',
    palette: {
      id: 'home_sc_bleu',
      name: 'Nuit Gatsby & Champagne',
      family: 'turquoises_bleus',
      moods: ['festif', 'royal'],
      background: '#0F1A2E',
      accent: '#E8C574',
      textPrimary: '#FCF7EA',
      textSecondary: '#C4CEE0',
      borderColor: '#DFB85C',
      ornamentColor: '#E8C574',
      stubColor: '#DFB85C',
      borderStyle: 'geometric-motif',
      luxuryStyle: 'art_deco_gatsby',
      metallicFoil: 'champagne',
      gradient: { enabled: true, colors: ['#0A1221', '#162642', '#0B1526'], angleDeg: 150 },
      tier: 'standard',
    },
  },
  {
    id: 'olive_lin',
    label: 'Couronne Olivier',
    occasion: 'bapteme',
    names: 'Baptême de Maya',
    venue: 'Maison des Cèdres',
    date: 'Dimanche 6 sept. · 12h00',
    dressCode: 'Tons lin, sauge & naturel',
    palette: {
      id: 'home_sc_olive',
      name: 'Lin Sauge & Olivier',
      family: 'verts',
      moods: ['romantique', 'nature'],
      background: '#F8F5EE',
      accent: '#4F6950',
      textPrimary: '#243025',
      textSecondary: '#5D6E5E',
      borderColor: '#C2A66B',
      ornamentColor: '#5B7658',
      stubColor: '#C2A66B',
      borderStyle: 'festive-arch',
      luxuryStyle: 'botanical_olive_arch',
      metallicFoil: 'champagne',
      tier: 'standard',
    },
  },
  {
    id: 'rose_sauge',
    label: 'Nœud Satin & Perle',
    occasion: 'fiancailles',
    names: 'Clara & Mehdi',
    venue: 'Conservatoire du Jardin',
    date: 'Dimanche 20 sept. · 16h00',
    dressCode: 'Tenue claire & champagne',
    palette: {
      id: 'home_sc_rose',
      name: 'Perle & Satin Champagne',
      family: 'pastels',
      moods: ['romantique', 'luxe'],
      background: '#FDF4EC',
      accent: '#A78447',
      textPrimary: '#47251D',
      textSecondary: '#735046',
      borderColor: '#C9A461',
      ornamentColor: '#E5CFA8',
      stubColor: '#B89457',
      borderStyle: 'double-gold',
      luxuryStyle: 'satin_bow_pearl',
      metallicFoil: 'champagne',
      tier: 'standard',
    },
  },
  {
    id: 'saphir_imperial',
    label: 'Médaillon Saphir',
    occasion: 'gala',
    names: 'Gala de Prestige',
    venue: 'Palais des Congrès',
    date: 'Samedi 14 nov. · 19h30',
    dressCode: 'Black Tie & reflets or',
    palette: {
      id: 'home_sc_saphir',
      name: 'Saphir Impérial & Or',
      family: 'turquoises_bleus',
      moods: ['luxe', 'royal'],
      background: '#112548',
      accent: '#ECC872',
      textPrimary: '#FAF7F0',
      textSecondary: '#C8D4E8',
      borderColor: '#DFB85C',
      ornamentColor: '#ECC872',
      stubColor: '#DFB85C',
      borderStyle: 'double-gold',
      luxuryStyle: 'imperial_medallion',
      metallicFoil: 'gold',
      gradient: { enabled: true, colors: ['#0B1A33', '#193566', '#0D1E3A'], angleDeg: 145 },
      tier: 'standard',
    },
  },
];

const HERO_STYLES: Array<{ id: LuxuryStyleId; label: string }> = [
  { id: 'royal_cathedral', label: 'Cathédrale' },
  { id: 'art_deco_gatsby', label: 'Art Déco' },
  { id: 'imperial_medallion', label: 'Médaillon' },
  { id: 'botanical_olive_arch', label: 'Olivier' },
  { id: 'embossed_rose', label: 'Gaufrage' },
  { id: 'wax_seal_ribbon', label: 'Sceau' },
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
  const [heroStyleId, setHeroStyleId] = useState<LuxuryStyleId>('royal_cathedral');
  const [showcaseId, setShowcaseId] = useState(SHOWCASE_PALETTES[0].id);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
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
              palette={{ ...demoPalette, luxuryStyle: heroStyleId }}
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
                  xPct: 12,
                  yPct: 18,
                  widthPct: 76,
                  fontSizePt: 8.5,
                  fontFamily: lang === 'ar' ? 'Noto Sans Arabic' : 'Cormorant Garamond',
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
                  xPct: 10,
                  yPct: 33,
                  widthPct: 80,
                  fontSizePt: 30,
                  fontFamily: lang === 'ar' ? 'Amiri' : 'Great Vibes',
                  color: demoPalette.textPrimary,
                  align: 'center',
                  fontWeight: '400',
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
                  xPct: 16,
                  yPct: 55,
                  widthPct: 68,
                  fontSizePt: 10.5,
                  fontFamily: lang === 'ar' ? 'Noto Sans Arabic' : 'Cormorant Garamond',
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
                  xPct: 14,
                  yPct: 73,
                  widthPct: 72,
                  fontSizePt: 10.5,
                  fontFamily: 'Cormorant Garamond',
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
              <div className="flex flex-wrap gap-1.5 pt-1">
                {HERO_STYLES.map((st) => {
                  const active = st.id === heroStyleId;
                  return (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => setHeroStyleId(st.id)}
                      className={`rounded-md px-2 py-1 text-[10px] font-semibold transition whitespace-nowrap ${
                        active
                          ? 'bg-[#D9A441] text-[#0F0E12]'
                          : 'bg-white/10 text-stone-300 hover:bg-white/20'
                      }`}
                    >
                      {st.label}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Collection Haute Papeterie — Matching & Surpassing Luxury Prototypes */}
      <section className="space-y-6 rounded-2xl border border-stone-200 bg-[#F6F1E9] p-5 shadow-xs sm:p-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-2xl space-y-1.5">
            <div className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-900">
              {lang === 'en'
                ? 'Haute Stationery Collection'
                : lang === 'ar'
                  ? 'مجموعة القرطاسية الفاخرة'
                  : 'Collection Haute Papeterie'}
            </div>
            <h2 className="font-serif text-2xl font-bold text-[#1A1612] sm:text-3xl">
              {lang === 'en'
                ? 'Wax seals, satin bows, embossed roses & vintage floral tickets'
                : lang === 'ar'
                  ? 'أختام شمع، شرائط ساتان، ورد بارز وتذاكر زهور'
                  : 'Sceaux de cire, rubans satin, relief floral & billets d’exception'}
            </h2>
            <p className="text-sm text-stone-600">
              {lang === 'en'
                ? 'Each finish adapts to your colors, your names/monogram and exports crisp at 300 DPI.'
                : lang === 'ar'
                  ? 'كل تصميم يتكيف تلقائياً مع ألوانكم وأسمائكم ويُطبع بدقة 300 DPI.'
                  : 'Chaque finition s’adapte automatiquement à vos couleurs, à vos initiales sur le sceau de cire, et s’imprime en 300 DPI.'}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onOpenStudio('mariage', 'pack_evenement', 'royal_cathedral')}
            className="inline-flex min-h-[44px] items-center gap-2 rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A] transition hover:bg-stone-800 whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4" />
            {lang === 'en' ? 'Open Couture Studio' : lang === 'ar' ? 'فتح الاستوديو الفاخر' : 'Créer dans le Studio'}
          </button>
        </div>

        {(() => {
          const portraitItems = HAUTE_SHOWCASE_ITEMS.filter(
            (i) => i.type !== 'ticket' && i.formatKey !== 'carte_identite'
          );
          const wideItems = HAUTE_SHOWCASE_ITEMS.filter(
            (i) => i.type === 'ticket' || i.formatKey === 'carte_identite'
          );
          const renderHauteCard = (item: (typeof HAUTE_SHOWCASE_ITEMS)[number]) => {
            const spec = FORMAT_SPECS[item.formatKey];
            const isTicket = item.type === 'ticket';
            const isIdCard = item.formatKey === 'carte_identite';
            const isBronze = item.styleId === 'bronze_split_rings';
            const isFloralTk = item.styleId === 'floral_vintage_ticket';
            const isVelvetTk = item.styleId === 'velvet_ribbon_pass';
            const isWide = isTicket || isIdCard;

            const previewEls = isBronze
              ? [
                  {
                    id: `${item.id}_k`,
                    kind: 'text' as const,
                    label: 'Titre',
                    role: 'accent' as const,
                    text: item.kicker,
                    xPct: 4,
                    yPct: 10,
                    widthPct: 58,
                    fontSizePt: 15,
                    fontFamily: 'Great Vibes' as const,
                    color: item.palette.accent,
                    align: 'center' as const,
                    fontWeight: '400' as const,
                  },
                  {
                    id: `${item.id}_n`,
                    kind: 'text' as const,
                    label: 'Noms',
                    role: 'title' as const,
                    text: item.names,
                    xPct: 4,
                    yPct: 31,
                    widthPct: 58,
                    fontSizePt: 15.5,
                    fontFamily: 'Great Vibes' as const,
                    color: item.palette.accent,
                    align: 'center' as const,
                    fontWeight: '400' as const,
                  },
                  {
                    id: `${item.id}_d`,
                    kind: 'text' as const,
                    label: 'Date',
                    role: 'date' as const,
                    text: item.date,
                    xPct: 4,
                    yPct: 57,
                    widthPct: 58,
                    fontSizePt: 8.2,
                    fontFamily: 'Plus Jakarta Sans' as const,
                    color: item.palette.textPrimary,
                    align: 'center' as const,
                    fontWeight: '700' as const,
                  },
                  {
                    id: `${item.id}_v`,
                    kind: 'text' as const,
                    label: 'Lieu',
                    role: 'venue' as const,
                    text: item.venue,
                    xPct: 5,
                    yPct: 72,
                    widthPct: 56,
                    fontSizePt: 7,
                    fontFamily: 'Plus Jakarta Sans' as const,
                    color: item.palette.textSecondary,
                    align: 'center' as const,
                    fontWeight: '400' as const,
                  },
                ]
              : isFloralTk
                ? [
                    {
                      id: `${item.id}_k`,
                      kind: 'text' as const,
                      label: 'En-tête',
                      role: 'accent' as const,
                      text: item.kicker,
                      xPct: 18,
                      yPct: 16,
                      widthPct: 48,
                      fontSizePt: 7.5,
                      fontFamily: 'Cormorant Garamond' as const,
                      color: item.palette.textSecondary,
                      align: 'center' as const,
                      fontWeight: '700' as const,
                      uppercase: true,
                      letterSpacingEm: 0.14,
                    },
                    {
                      id: `${item.id}_n`,
                      kind: 'text' as const,
                      label: 'Noms',
                      role: 'title' as const,
                      text: item.names,
                      xPct: 16,
                      yPct: 30,
                      widthPct: 52,
                      fontSizePt: 22,
                      fontFamily: 'Great Vibes' as const,
                      color: item.palette.textPrimary,
                      align: 'center' as const,
                      fontWeight: '400' as const,
                    },
                    {
                      id: `${item.id}_d`,
                      kind: 'text' as const,
                      label: 'Date',
                      role: 'date' as const,
                      text: item.date,
                      xPct: 18,
                      yPct: 60,
                      widthPct: 48,
                      fontSizePt: 9,
                      fontFamily: 'Cormorant Garamond' as const,
                      color: item.palette.accent,
                      align: 'center' as const,
                      fontWeight: '700' as const,
                    },
                    {
                      id: `${item.id}_v`,
                      kind: 'text' as const,
                      label: 'Lieu',
                      role: 'venue' as const,
                      text: item.venue,
                      xPct: 18,
                      yPct: 74,
                      widthPct: 48,
                      fontSizePt: 8.2,
                      fontFamily: 'Cormorant Garamond' as const,
                      color: item.palette.textSecondary,
                      align: 'center' as const,
                      fontWeight: '600' as const,
                    },
                  ]
                : isVelvetTk
                  ? [
                      {
                        id: `${item.id}_k`,
                        kind: 'text' as const,
                        label: 'En-tête',
                        role: 'accent' as const,
                        text: item.kicker,
                        xPct: 7,
                        yPct: 16,
                        widthPct: 58,
                        fontSizePt: 7.5,
                        fontFamily: 'Plus Jakarta Sans' as const,
                        color: item.palette.accent,
                        align: 'left' as const,
                        fontWeight: '700' as const,
                        uppercase: true,
                        letterSpacingEm: 0.14,
                      },
                      {
                        id: `${item.id}_n`,
                        kind: 'text' as const,
                        label: 'Titre',
                        role: 'title' as const,
                        text: item.names,
                        xPct: 7,
                        yPct: 30,
                        widthPct: 58,
                        fontSizePt: 18,
                        fontFamily: 'Bricolage Grotesque' as const,
                        color: item.palette.textPrimary,
                        align: 'left' as const,
                        fontWeight: '700' as const,
                      },
                      {
                        id: `${item.id}_d`,
                        kind: 'text' as const,
                        label: 'Date',
                        role: 'date' as const,
                        text: item.date,
                        xPct: 7,
                        yPct: 59,
                        widthPct: 58,
                        fontSizePt: 8.5,
                        fontFamily: 'Plus Jakarta Sans' as const,
                        color: item.palette.accent,
                        align: 'left' as const,
                        fontWeight: '700' as const,
                      },
                      {
                        id: `${item.id}_v`,
                        kind: 'text' as const,
                        label: 'Lieu',
                        role: 'venue' as const,
                        text: item.venue,
                        xPct: 7,
                        yPct: 74,
                        widthPct: 58,
                        fontSizePt: 7.8,
                        fontFamily: 'Plus Jakarta Sans' as const,
                        color: item.palette.textSecondary,
                        align: 'left' as const,
                        fontWeight: '400' as const,
                      },
                    ]
                : [
                    {
                      id: `${item.id}_k`,
                      kind: 'text' as const,
                      label: 'En-tête',
                      role: 'accent' as const,
                      text: item.kicker,
                      xPct: 12,
                      yPct:
                        item.styleId === 'satin_bow_pearl' ||
                        item.styleId === 'imperial_medallion'
                          ? 26
                          : item.styleId === 'botanical_olive_arch'
                            ? 24
                            : item.styleId === 'royal_cathedral' ||
                                item.styleId === 'art_deco_gatsby'
                              ? 21
                              : 22,
                      widthPct: 76,
                      fontSizePt: 8.5,
                      fontFamily: 'Cormorant Garamond' as const,
                      color: item.palette.textSecondary,
                      align: 'center' as const,
                      fontWeight: '600' as const,
                      italic: item.styleId === 'wax_seal_ribbon',
                    },
                    {
                      id: `${item.id}_n`,
                      kind: 'text' as const,
                      label: 'Noms',
                      role: 'title' as const,
                      text: item.names,
                      xPct: 10,
                      yPct:
                        item.styleId === 'satin_bow_pearl' ||
                        item.styleId === 'imperial_medallion'
                          ? 37
                          : item.styleId === 'botanical_olive_arch'
                            ? 35
                            : 33,
                      widthPct: 80,
                      fontSizePt:
                        item.styleId === 'wax_seal_ribbon' ||
                        item.styleId === 'satin_bow_pearl' ||
                        item.styleId === 'art_deco_gatsby' ||
                        item.styleId === 'imperial_medallion'
                          ? 23
                          : 29,
                      fontFamily:
                        item.styleId === 'wax_seal_ribbon' ||
                        item.styleId === 'satin_bow_pearl' ||
                        item.styleId === 'art_deco_gatsby' ||
                        item.styleId === 'imperial_medallion'
                          ? ('Cormorant Garamond' as const)
                          : ('Great Vibes' as const),
                      color:
                        item.styleId === 'royal_cathedral' ||
                        item.styleId === 'art_deco_gatsby' ||
                        item.styleId === 'imperial_medallion'
                          ? item.palette.accent
                          : item.palette.textPrimary,
                      align: 'center' as const,
                      fontWeight:
                        item.styleId === 'wax_seal_ribbon' ||
                        item.styleId === 'satin_bow_pearl' ||
                        item.styleId === 'art_deco_gatsby' ||
                        item.styleId === 'imperial_medallion'
                          ? ('700' as const)
                          : ('400' as const),
                    },
                    {
                      id: `${item.id}_d`,
                      kind: 'text' as const,
                      label: 'Date',
                      role: 'date' as const,
                      text: item.date,
                      xPct: 14,
                      yPct: item.styleId === 'wax_seal_ribbon' ? 58 : 61,
                      widthPct: 72,
                      fontSizePt: 9.5,
                      fontFamily: 'Cormorant Garamond' as const,
                      color: item.palette.accent,
                      align: 'center' as const,
                      fontWeight: '700' as const,
                    },
                    {
                      id: `${item.id}_v`,
                      kind: 'text' as const,
                      label: 'Lieu',
                      role: 'venue' as const,
                      text: item.venue,
                      xPct: 14,
                      yPct: item.styleId === 'wax_seal_ribbon' ? 67 : 72,
                      widthPct: 72,
                      fontSizePt: 8.5,
                      fontFamily: 'Cormorant Garamond' as const,
                      color: item.palette.textSecondary,
                      align: 'center' as const,
                      fontWeight: '400' as const,
                    },
                  ];

            return (
              <div
                key={item.id}
                className="flex flex-col justify-between rounded-xl border border-stone-200/90 bg-white p-3 transition hover:border-amber-500"
              >
                <div
                  className={`flex items-center justify-center rounded-lg bg-[#EBE3D7]/65 p-4 ${
                    isWide ? 'min-h-[185px]' : 'min-h-[245px]'
                  }`}
                >
                  <div className={isWide ? 'w-[96%]' : 'w-[80%]'}>
                    <DesignPreviewCard
                      title={item.names}
                      eventNames={item.names}
                      palette={item.palette}
                      elements={previewEls}
                      widthCm={spec.widthCm}
                      heightCm={spec.heightCm}
                      type={item.type}
                      language={lang}
                      metallicFoil={item.palette.metallicFoil}
                      compact
                    />
                  </div>
                </div>
                <div className="mt-3 flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="truncate text-xs font-bold text-[#1A1612]">{item.title}</div>
                    <div className="truncate text-[11px] text-stone-500">{item.subtitle}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      onOpenStudio(
                        item.occasion,
                        isTicket ? 'ticket_seul' : 'pack_evenement',
                        item.styleId
                      )
                    }
                    className="shrink-0 whitespace-nowrap rounded-lg bg-[#0F0E12] px-3 py-1.5 text-[11px] font-bold text-[#F2CE7A] transition hover:bg-stone-800"
                  >
                    Créer
                  </button>
                </div>
              </div>
            );
          };

          return (
            <div className="space-y-5">
              <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
                {portraitItems.map(renderHauteCard)}
              </div>
              <div className="grid grid-cols-1 gap-5 md:grid-cols-3">
                {wideItems.map(renderHauteCard)}
              </div>
            </div>
          );
        })()}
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
                ? 'Your colors, 7 matching pieces, square 1:1 & ID pocket card'
                : lang === 'ar'
                  ? 'ألوانك المفضلة، 7 قطع متناسقة، مربع وبطاقة جيب'
                  : 'Vos couleurs, 7 pièces assorties, carré 1:1 & carte format ID'}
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
            const isIdCard = piece.formatKey === 'carte_identite';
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
                      isTicket || isIdCard
                        ? 'w-[94%]'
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
              Carré 1:1 &amp; carte poche format ID
            </div>
            <p className="text-xs leading-relaxed text-stone-600">
              Invitations carrées 14 × 14 cm et petites cartes format identité (8,6 × 5,4 cm, 10 par feuille A4), livrées avec ticket, statut 9:16, remerciement et menu.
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
                <span>Pack complet 7 pièces (invitation, carré 1:1, carte ID/poche, ticket QR, 9:16, remerciement &amp; menu)</span>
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

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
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

      {/* Visual A4 Ready-to-Cut Sheet Preview */}
      <section className="space-y-6 rounded-2xl border border-stone-200 bg-[#F7F3EC] p-5 sm:p-8">
        <div className="grid items-center gap-8 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-[0.18em] text-amber-900">
              <Printer className="h-3.5 w-3.5" />
              Impression maison A4 / US Letter
            </div>
            <h2 className="font-serif text-2xl font-bold text-[#1A1612] sm:text-3xl">
              Prêt à imprimer et à découper, sans perte de papier
            </h2>
            <p className="text-sm leading-relaxed text-stone-600">
              Chaque PDF multi-cartes aligne automatiquement vos créations sur une feuille A4 ou US Letter avec de fins repères de coupe — jusqu’à 10 cartes format ID (8,6 × 5,4 cm) ou 4 tickets QR par page en qualité 300 DPI.
            </p>
            <div className="flex flex-wrap gap-x-4 gap-y-1.5 pt-1 text-xs font-medium text-stone-700">
              <span>• Échelle réelle 100 %</span>
              <span>• Papier conseillé 250–300 g</span>
              <span>• Fond perdu 3 mm (Pro)</span>
            </div>
            <div className="pt-2">
              <button
                type="button"
                onClick={() => onOpenStudio('mariage', 'pack_evenement', 'bronze_split_rings')}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A] transition hover:bg-stone-800"
              >
                Tester une planche A4
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Sheet 1: 10-up Pocket ID Cards */}
            <div className="space-y-2">
              <div className="aspect-[210/297] rounded-lg border border-stone-300 bg-white p-3 shadow-sm">
                <div className="grid h-full grid-cols-2 grid-rows-5 gap-1.5">
                  {Array.from({ length: 10 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="relative flex overflow-hidden rounded-[2px] border border-dashed border-stone-300"
                    >
                      <div className="w-2/3 bg-[#7D5726]" />
                      <div className="w-[3px] bg-[#E6C265]" />
                      <div className="flex-1 bg-[#FAF6EE]" />
                      <span className="pointer-events-none absolute inset-x-1 top-1/2 -translate-y-1/2 text-[6px] font-semibold tracking-wider text-[#FFF2C2] opacity-85">
                        A&amp;T
                      </span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-center text-[11px] font-semibold text-stone-600 tabular-nums">
                10 cartes poche (ID) · A4
              </div>
            </div>

            {/* Sheet 2: 4-up Scannable QR Tickets */}
            <div className="space-y-2">
              <div className="aspect-[210/297] rounded-lg border border-stone-300 bg-white p-3 shadow-sm">
                <div className="grid h-full grid-rows-4 gap-2">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <div
                      key={idx}
                      className="flex items-stretch overflow-hidden rounded-[3px] border border-dashed border-stone-300 bg-[#15121B]"
                    >
                      <div className="flex flex-1 flex-col justify-center px-2">
                        <span className="text-[6px] font-bold uppercase tracking-widest text-[#E6BE68]">
                          Pass VIP
                        </span>
                        <span className="mt-0.5 text-[7px] font-semibold text-[#FAF6EE] tabular-nums">
                          N° KS-000{idx + 1}
                        </span>
                      </div>
                      <div className="w-[1px] border-l border-dashed border-[#E6BE68]/70" />
                      <div className="flex w-[32%] items-center justify-center bg-white/95 p-1">
                        <div className="grid h-5 w-5 grid-cols-3 grid-rows-3 gap-[1px]">
                          {[1, 0, 1, 0, 1, 1, 1, 0, 1].map((on, j) => (
                            <span
                              key={j}
                              className={on ? 'bg-[#0F0E12]' : 'bg-transparent'}
                            />
                          ))}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div className="text-center text-[11px] font-semibold text-stone-600 tabular-nums">
                4 tickets QR uniques · A4
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* FAQ Section */}
      <section className="space-y-5">
        <div className="max-w-2xl space-y-1">
          <div className="text-xs font-semibold uppercase tracking-[0.18em] text-amber-800">
            Questions fréquentes
          </div>
          <h2 className="font-serif text-2xl font-bold text-[#0F0E12] sm:text-3xl">
            Tout savoir avant de créer
          </h2>
        </div>
        <div className="divide-y divide-stone-200 rounded-2xl border border-stone-200 bg-white">
          {[
            {
              q: 'Puis-je imprimer mes cartes chez moi sur une imprimante classique ?',
              a: 'Oui. Karta Services génère des planches PDF prêtes à imprimer au format A4 ou US Letter avec repères de coupe, en qualité 300 DPI. Imprimez à « échelle 100 % / taille réelle » sur du papier cartonné 250–300 g pour un rendu d’imprimerie.',
            },
            {
              q: 'Comment fonctionne le paiement sécurisé ?',
              a: 'Votre activation Pro se règle en quelques secondes par paiement sécurisé (Mobile Money ou carte bancaire selon votre devise). Votre compte passe immédiatement en Pro sans filigrane et avec reçu horodaté.',
            },
            {
              q: 'Le scanner de tickets QR fonctionne-t-il sans internet le jour J ?',
              a: 'Oui. Avec l’offre Pro, chaque ticket possède un QR code unique signé. Vous pouvez ouvrir le scanner intégré dans l’application ou télécharger un fichier scanner autonome (.html) qui contrôle les entrées hors connexion sur n’importe quel téléphone.',
            },
            {
              q: 'Quelle est la différence entre l’essai gratuit et l’offre Pro ?',
              a: 'L’essai gratuit vous permet de tester jusqu’à 2 créations avec filigrane et des billets numérotés sans QR code. L’offre Pro débloque les exports HD 300 DPI sans filigrane, le pack 7 pièces, les réponses RSVP reliées aux tickets QR scannables et le scanner hors connexion.',
            },
          ].map((item, idx) => {
            const isOpen = openFaq === idx;
            return (
              <div key={item.q} className="px-5 py-4">
                <button
                  type="button"
                  onClick={() => setOpenFaq(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 text-left text-sm font-bold text-[#0F0E12]"
                >
                  <span>{item.q}</span>
                  <ChevronDown
                    className={`h-4 w-4 shrink-0 text-stone-500 transition-transform ${
                      isOpen ? 'rotate-180 text-amber-800' : ''
                    }`}
                  />
                </button>
                {isOpen && (
                  <p className="mt-2.5 max-w-3xl text-sm leading-relaxed text-stone-600">
                    {item.a}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};
