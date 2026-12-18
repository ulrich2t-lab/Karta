import React, { useMemo, useState } from 'react';
import { ArrowRight, Printer, QrCode } from 'lucide-react';
import type {
  ContentLanguage,
  CreationType,
  OccasionType,
  StyleType,
  TemplateItem,
} from '../types/karta.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface CatalogViewProps {
  templates: TemplateItem[];
  onSelectTemplate: (tpl: TemplateItem) => void;
  onNavigate: (tab: 'editor' | 'events' | 'print' | 'pricing' | 'help') => void;
}

const OCCASION_LABELS: Record<OccasionType | 'all', string> = {
  all: 'Toutes occasions',
  concert_gala: 'Concert & Gala',
  festival: 'Festival & Plein Air',
  soiree_club: 'Soirée DJ & Clubbing',
  gaming_esport: 'Gaming & E-Sport',
  cinema_humour: 'Cinéma & Stand-Up',
  mariage: 'Mariage',
  bapteme: 'Baptême',
  anniversaire: 'Anniversaire',
  tabaski: 'Tabaski',
  noel: 'Noël',
  nouvel_an: 'Nouvel An',
};

const ENTERTAINMENT_SHOWCASES: Array<{
  id: string;
  occasion: OccasionType;
  templateId: string;
  kicker: string;
  title: string;
  meta: string;
  image: string;
  alt: string;
}> = [
  {
    id: 'show_concert',
    occasion: 'concert_gala',
    templateId: 'tpl_ticket_souche_concert',
    kicker: 'Scène Live',
    title: 'Concerts & Galas VIP',
    meta: 'Pass souche · QR anti-fraude',
    image: '/src/assets/images/concert_stage_showcase_1797582838086.jpg',
    alt: 'Scène de concert live et soirée gala éclairée par des projecteurs ambre',
  },
  {
    id: 'show_festival',
    occasion: 'festival',
    templateId: 'tpl_festival_afrobeats_vip',
    kicker: 'Plein Air',
    title: 'Festivals & Shows',
    meta: 'Pass multi-scènes · Billetterie',
    image: '/src/assets/images/festival_night_vip_1797582838548.jpg',
    alt: 'Festival musical en plein air au crépuscule avec scène illuminée',
  },
  {
    id: 'show_gaming',
    occasion: 'gaming_esport',
    templateId: 'tpl_gaming_esport_cup',
    kicker: 'Compétition',
    title: 'Tournois E-Sport & Gaming',
    meta: 'Affiche carrée · Pass joueur',
    image: '/src/assets/images/gaming_esport_arena_1797582840990.jpg',
    alt: 'Arène e-sport et compétition gaming sur grand écran',
  },
  {
    id: 'show_cinema',
    occasion: 'cinema_humour',
    templateId: 'tpl_cinema_standup_night',
    kicker: 'Salle & Théâtre',
    title: 'Cinéma, Stand-Up & Club',
    meta: 'A5 dorure · Réservation QR',
    image: '/src/assets/images/cinema_comedy_premiere_1797582839083.jpg',
    alt: 'Salle de première cinéma et spectacle stand-up au velours chaleureux',
  },
];

const TYPE_LABELS: Record<CreationType | 'all', string> = {
  all: 'Tous types',
  invitation: 'Invitation',
  ticket: 'Ticket',
  remerciement: 'Remerciement',
};

const LANG_LABELS: Record<ContentLanguage | 'all', string> = {
  all: 'Toutes langues',
  fr: 'Français',
  en: 'Anglais',
  ha: 'Haoussa',
  dz: 'Zarma',
  ar: 'Arabe (RTL)',
};

const STYLE_LABELS: Record<StyleType | 'all', string> = {
  all: 'Tous styles',
  classique: 'Classique',
  moderne: 'Moderne',
  traditionnel: 'Traditionnel',
  festif: 'Festif',
  minimaliste: 'Minimaliste',
};

function getTemplateDims(formatKey: TemplateItem['formatKey']): { w: number; h: number } {
  if (formatKey === 'a6') return { w: 10.5, h: 14.8 };
  if (formatKey === 'carre') return { w: 14, h: 14 };
  if (formatKey === 'ticket_souche') return { w: 21, h: 7 };
  if (formatKey === 'ticket_simple') return { w: 15, h: 5 };
  return { w: 14.8, h: 21 };
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  templates,
  onSelectTemplate,
  onNavigate,
}) => {
  const [typeFilter, setTypeFilter] = useState<CreationType | 'all'>('all');
  const [occasionFilter, setOccasionFilter] = useState<OccasionType | 'all'>('all');
  const [styleFilter, setStyleFilter] = useState<StyleType | 'all'>('all');
  const [langFilter, setLangFilter] = useState<ContentLanguage | 'all'>('all');
  const [tierFilter, setTierFilter] = useState<'all' | 'gratuit' | 'premium'>('all');

  // Interactive Hero Press Bench Showcase (leads with vibrant Entertainment pieces)
  const heroShowcaseTemplates = useMemo(() => {
    const ticket =
      templates.find((t) => t.id === 'tpl_festival_afrobeats_vip') ??
      templates.find((t) => t.type === 'ticket') ??
      templates[0];
    const inv =
      templates.find((t) => t.id === 'tpl_soiree_rooftop_dj') ??
      templates.find((t) => t.type === 'invitation') ??
      templates[0];
    const square =
      templates.find((t) => t.id === 'tpl_gaming_esport_cup') ??
      templates.find((t) => t.formatKey === 'carre') ??
      templates.find((t) => t.id !== inv?.id && t.id !== ticket?.id) ??
      templates[0];
    const list: Array<{ key: 'ticket' | 'invitation' | 'carre'; label: string; tpl: TemplateItem }> = [];
    if (ticket) list.push({ key: 'ticket', label: 'Pass Festival QR', tpl: ticket });
    if (inv) list.push({ key: 'invitation', label: 'Soirée & Gala', tpl: inv });
    if (square && square.id !== inv?.id) list.push({ key: 'carre', label: 'Tournoi Carré', tpl: square });
    return list;
  }, [templates]);

  const [showcaseKey, setShowcaseKey] = useState<'ticket' | 'invitation' | 'carre'>('ticket');
  const activeShowcase =
    heroShowcaseTemplates.find((s) => s.key === showcaseKey) ?? heroShowcaseTemplates[0];
  const showcaseDims = activeShowcase ? getTemplateDims(activeShowcase.tpl.formatKey) : { w: 21, h: 7 };

  const ticketSpotlight = useMemo(
    () =>
      templates.find((t) => t.id === 'tpl_festival_afrobeats_vip') ??
      templates.find((t) => t.type === 'ticket') ??
      templates[0],
    [templates]
  );

  const filtered = useMemo(() => {
    return templates.filter((t) => {
      if (typeFilter !== 'all' && t.type !== typeFilter) return false;
      if (occasionFilter !== 'all' && t.occasion !== occasionFilter) return false;
      if (styleFilter !== 'all' && t.style !== styleFilter) return false;
      if (langFilter !== 'all' && t.language !== langFilter) return false;
      if (tierFilter !== 'all' && t.tier !== tierFilter) return false;
      return true;
    });
  }, [templates, typeFilter, occasionFilter, styleFilter, langFilter, tierFilter]);

  const hasActiveFilters =
    typeFilter !== 'all' ||
    occasionFilter !== 'all' ||
    styleFilter !== 'all' ||
    langFilter !== 'all' ||
    tierFilter !== 'all';

  return (
    <div className="space-y-16 pb-12">
      {/* 1. HERO SECTION: Architectural Studio Composition */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-stretch pt-2 sm:pt-6">
        {/* Left Column: Typography, Value Proposition, Primary CTA */}
        <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
          <div className="flex flex-wrap items-center gap-2 text-xs font-semibold tracking-wide text-[#9A630D]">
            <span>Karta Service</span>
            <span aria-hidden="true">·</span>
            <span>Divertissement, billetterie QR & impression 300 DPI</span>
          </div>

          <h1 className="text-[clamp(2.25rem,4.1vw,3.65rem)] font-bold tracking-[-0.025em] text-stone-950 leading-[1.06] max-w-2xl [text-wrap:balance]">
            Des visuels &amp; billets{' '}
            <span className="font-editorial italic font-semibold text-[#1F1863]">
              qui remplissent vos salles
            </span>{' '}
            en 5 minutes.
          </h1>

          <p className="text-[15px] sm:text-base text-stone-600 max-w-xl leading-[1.65]">
            Créez des pass VIP, affiches de concert, soirées DJ, tournois gaming, spectacles ou
            faire-part sur téléphone en 5 langues. Vendez vos billets en ligne, scannez par QR
            chiffré hors connexion et imprimez en 300 DPI.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                if (activeShowcase?.tpl) onSelectTemplate(activeShowcase.tpl);
                else onNavigate('editor');
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F1863] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#16104B] transition-colors duration-150 ease-atelier min-h-[48px] whitespace-nowrap shrink-0"
            >
              Créer un visuel ou pass
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3.5 text-sm font-semibold text-stone-800 hover:border-stone-400 hover:bg-stone-50 transition-colors duration-150 ease-atelier min-h-[48px] whitespace-nowrap shrink-0"
            >
              <QrCode className="w-4 h-4 text-[#1F1863]" />
              Billetterie &amp; Scan QR
            </button>
          </div>

          {/* Quick occasion selector leading with Entertainment */}
          <div className="pt-3 border-t border-stone-200/80">
            <div className="text-xs font-medium text-stone-500 mb-2.5">
              Lancer par univers
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                [
                  'concert_gala',
                  'festival',
                  'soiree_club',
                  'gaming_esport',
                  'cinema_humour',
                  'mariage',
                ] as OccasionType[]
              ).map((occ) => (
                <button
                  key={occ}
                  type="button"
                  onClick={() => {
                    setOccasionFilter(occ);
                    document.getElementById('catalogue-section')?.scrollIntoView({
                      behavior: 'smooth',
                    });
                  }}
                  className="rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:border-[#1F1863] hover:text-[#1F1863] transition-colors duration-150 min-h-[40px] whitespace-nowrap shrink-0"
                >
                  {OCCASION_LABELS[occ]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column: Interactive Atelier Press Bench */}
        <div className="lg:col-span-5 flex flex-col justify-center">
          {activeShowcase && (
            <div className="rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-6 shadow-[0_14px_38px_-18px_rgba(31,24,99,0.18)] flex flex-col justify-between h-full">
              {/* Interactive format switcher inside Press Bench */}
              <div className="flex items-center justify-between gap-3 mb-4">
                <div className="flex items-center gap-1 rounded-lg bg-stone-100 p-1 overflow-x-auto">
                  {heroShowcaseTemplates.map((item) => (
                    <button
                      key={item.key}
                      type="button"
                      onClick={() => setShowcaseKey(item.key)}
                      className={`px-2.5 py-1.5 rounded-md text-xs font-medium transition-colors duration-150 whitespace-nowrap shrink-0 min-h-[34px] ${
                        activeShowcase.key === item.key
                          ? 'bg-white text-[#1F1863] shadow-sm font-semibold'
                          : 'text-stone-600 hover:text-stone-950'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>

                {/* Authentic 4-ink CMJN print calibration bars */}
                <div className="hidden sm:flex items-center gap-1 shrink-0" aria-hidden="true">
                  <span className="h-2 w-2 rounded-xs bg-cyan-600" />
                  <span className="h-2 w-2 rounded-xs bg-rose-700" />
                  <span className="h-2 w-2 rounded-xs bg-amber-500" />
                  <span className="h-2 w-2 rounded-xs bg-stone-900" />
                </div>
              </div>

              {/* Drafting Mat Stage with registration crop marks */}
              <div className="relative rounded-xl bg-atelier-stage p-5 sm:p-7 flex items-center justify-center min-h-[300px]">
                <span className="pointer-events-none absolute top-3 left-3 w-3.5 h-3.5 border-t border-l border-stone-400/80" />
                <span className="pointer-events-none absolute top-3 right-3 w-3.5 h-3.5 border-t border-r border-stone-400/80" />
                <span className="pointer-events-none absolute bottom-3 left-3 w-3.5 h-3.5 border-b border-l border-stone-400/80" />
                <span className="pointer-events-none absolute bottom-3 right-3 w-3.5 h-3.5 border-b border-r border-stone-400/80" />

                <div
                  className={`transition-transform duration-200 ease-atelier ${
                    showcaseDims.w > showcaseDims.h ? 'w-full max-w-[350px]' : 'w-[200px] sm:w-[220px]'
                  }`}
                >
                  <DesignPreviewCard
                    widthCm={showcaseDims.w}
                    heightCm={showcaseDims.h}
                    language={activeShowcase.tpl.language}
                    palette={activeShowcase.tpl.palette}
                    elements={activeShowcase.tpl.elements}
                    realisticMockup={activeShowcase.key === 'ticket' ? 'hand' : 'table'}
                    compact={activeShowcase.key !== 'ticket'}
                  />
                </div>
              </div>

              {/* Clean unboxed footer row */}
              <div className="mt-4 pt-3 border-t border-stone-100 flex items-center justify-between gap-4">
                <div className="text-xs text-stone-600 min-w-0">
                  <div className="font-semibold text-stone-950 truncate">
                    {activeShowcase.tpl.title}
                  </div>
                  <div className="font-mono text-[11px] text-stone-500 tabular-nums mt-0.5">
                    {showcaseDims.w} × {showcaseDims.h} cm · 300 DPI ·{' '}
                    {activeShowcase.tpl.tier === 'premium' ? 'Pro (Offert)' : 'Gratuit'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTemplate(activeShowcase.tpl)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-stone-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-[#1F1863] transition-colors duration-150 whitespace-nowrap shrink-0 min-h-[40px]"
                >
                  Personnaliser
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* 2. UNIVERS DIVERTISSEMENT À LA UNE (Photographic 4-card Editorial Grid) */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <div className="text-xs font-semibold tracking-wide text-[#9A630D] mb-1">
              Spectacles, festivals &amp; nightlife
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-950">
              Univers Divertissement à la une
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('pricing')}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1F1863] hover:underline whitespace-nowrap shrink-0"
          >
            Voir nos offres événements
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {ENTERTAINMENT_SHOWCASES.map((item) => {
            const matchedTemplate =
              templates.find((t) => t.id === item.templateId) ??
              templates.find((t) => t.occasion === item.occasion);

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (matchedTemplate) {
                    onSelectTemplate(matchedTemplate);
                  } else {
                    setOccasionFilter(item.occasion);
                    document.getElementById('catalogue-section')?.scrollIntoView({
                      behavior: 'smooth',
                    });
                  }
                }}
                className="group relative aspect-[4/3] w-full overflow-hidden rounded-2xl bg-[#141126] text-left border border-stone-200/80 shadow-[0_12px_28px_-14px_rgba(20,17,38,0.45)]"
              >
                <img
                  src={item.image}
                  alt={item.alt}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover transition-transform duration-500 ease-atelier group-hover:scale-[1.05]"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#141126]/95 via-[#141126]/45 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5 space-y-1 text-white">
                  <div className="text-[11px] font-semibold tracking-wide text-[#E8B24A]">
                    {item.kicker}
                  </div>
                  <div className="text-base font-bold leading-snug">{item.title}</div>
                  <div className="flex items-center justify-between gap-2 pt-1 text-[11px] text-stone-300">
                    <span className="truncate">{item.meta}</span>
                    <ArrowRight className="w-3.5 h-3.5 shrink-0 text-[#E8B24A] transition-transform duration-200 group-hover:translate-x-0.5" />
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </section>

      {/* 3. EDITORIAL CAPABILITIES INDEX (4-column hairline architectural strip) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border-y border-stone-200/90 divide-y sm:divide-y-0 sm:divide-x divide-stone-200/80">
        {[
          {
            num: '01.',
            title: 'Précision 300 DPI',
            desc: 'PDF vectoriel avec fond perdu 3 mm, traits de coupe et contrôle des couleurs CMJN.',
          },
          {
            num: '02.',
            title: 'Tickets QR anti-fraude',
            desc: 'Signature cryptographique unique et validation en moins de 0,3 s même hors ligne.',
          },
          {
            num: '03.',
            title: 'Multilingue & WhatsApp',
            desc: 'Textes prêts en FR, EN, Haoussa, Zarma et Arabe RTL avec RSVP et Google Maps.',
          },
          {
            num: '04.',
            title: 'Encaissement local',
            desc: 'Billetterie et commandes d’impression via FedaPay, Mobile Money ou carte bancaire.',
          },
        ].map((item) => (
          <div key={item.num} className="py-6 sm:px-5 first:sm:pl-0 last:sm:pr-0 space-y-2">
            <div className="font-mono text-xs font-semibold text-[#B47914] tabular-nums">
              {item.num}
            </div>
            <div className="text-sm font-semibold text-stone-950">{item.title}</div>
            <p className="text-xs text-stone-600 leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </section>

      {/* 4. ASYMMETRIC SPOTLIGHT PAIR (7 + 5 columns) */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
        {/* Dark Obsidian Showcase: QR Ticketing & Gate Control */}
        <div className="relative overflow-hidden lg:col-span-7 rounded-2xl bg-[#141126] text-white p-6 sm:p-8 flex flex-col justify-between gap-6 border border-stone-800">
          <img
            src="/src/assets/images/concert_stage_showcase_1797582838086.jpg"
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-20"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-br from-[#141126] via-[#141126]/90 to-[#141126]/80"
          />

          <div className="relative z-10 flex flex-col sm:flex-row sm:items-start justify-between gap-6">
            <div className="space-y-3 max-w-md">
              <div className="text-xs font-semibold tracking-wide text-[#E8B24A]">
                Billetterie &amp; Contrôle d’accès
              </div>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight leading-tight [text-wrap:balance]">
                Vendez vos billets et scannez à l’entrée sans connexion.
              </h2>
              <p className="text-xs sm:text-sm text-stone-300 leading-relaxed tracking-[0.01em]">
                Chaque billet de concert, soirée ou tournoi génère un QR code chiffré impossible à
                dupliquer. Contrôlez les entrées en direct sur téléphone.
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#D99B26] px-4 py-3 text-xs font-semibold text-stone-950 hover:bg-[#E8B24A] transition-colors whitespace-nowrap shrink-0 min-h-[44px]"
            >
              <QrCode className="w-4 h-4" />
              Ouvrir la billetterie
            </button>
          </div>

          {ticketSpotlight && (
            <div className="relative z-10 rounded-xl border border-white/10 bg-white/5 backdrop-blur-[2px] p-4 sm:p-5">
              <div className="max-w-[430px] mx-auto">
                <DesignPreviewCard
                  widthCm={21}
                  heightCm={7}
                  language={ticketSpotlight.language}
                  palette={ticketSpotlight.palette}
                  elements={ticketSpotlight.elements}
                  compact
                />
              </div>
            </div>
          )}
        </div>

        {/* Warm Parchment Showcase: Print Craft & Partner Network */}
        <div className="lg:col-span-5 rounded-2xl border border-stone-200/90 bg-[#F3EFE6] p-6 sm:p-8 flex flex-col justify-between gap-5">
          <div className="space-y-3">
            <div className="text-xs font-semibold tracking-wide text-[#9A630D]">
              Impression directe 300 DPI
            </div>
            <h2 className="text-2xl font-bold tracking-tight text-stone-950 leading-tight [text-wrap:balance]">
              Du design validé jusqu’au papier entre vos mains.
            </h2>
            <p className="text-xs sm:text-sm text-stone-600 leading-relaxed">
              Transmettez vos pass VIP, flyers ou cartons à une imprimerie partenaire avec dorure à
              chaud, papier épais et tirage test.
            </p>
          </div>

          <div className="overflow-hidden rounded-xl border border-stone-300/70 bg-[#141126] aspect-[16/9]">
            <img
              src="/src/assets/images/craft_gold_foil_print_1797582840117.jpg"
              alt="Cartons d'invitation et billets VIP imprimés avec dorure à chaud"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>

          <div className="border-t border-stone-300/70 pt-3.5 space-y-2 text-xs">
            {[
              ['Papiers atelier', 'Couché mat 300 g · Texturé · Carton 400 g'],
              ['Finitions', 'Dorure à chaud · Pelliculage · Coins arrondis'],
              ['Tirage test', '5 exemplaires à 2 500 FCFA'],
            ].map(([label, val]) => (
              <div key={label} className="flex items-baseline justify-between gap-4">
                <span className="font-medium text-stone-500">{label}</span>
                <span className="font-semibold text-stone-900 text-right tabular-nums">{val}</span>
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={() => onNavigate('print')}
            className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-5 py-3.5 text-xs font-semibold text-white hover:bg-[#1F1863] transition-colors min-h-[46px] whitespace-nowrap shrink-0"
          >
            <Printer className="w-4 h-4" />
            Commander une impression
          </button>
        </div>
      </section>

      {/* 5. CATALOGUE DE MODÈLES */}
      <section id="catalogue-section" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-950">
              Catalogue de modèles
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Pass VIP, affiches de soirée, tournois gaming, spectacles et faire-part prêts à
              personnaliser.
            </p>
          </div>
          <div className="flex items-center gap-4 text-xs text-stone-500 tabular-nums">
            <span>
              {filtered.length} modèle{filtered.length > 1 ? 's' : ''} affiché
              {filtered.length > 1 ? 's' : ''}
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={() => {
                  setTypeFilter('all');
                  setOccasionFilter('all');
                  setStyleFilter('all');
                  setLangFilter('all');
                  setTierFilter('all');
                }}
                className="font-semibold text-[#1F1863] hover:underline whitespace-nowrap shrink-0"
              >
                Tout afficher
              </button>
            )}
          </div>
        </div>

        {/* Filter Bar */}
        <div className="rounded-2xl border border-stone-200/90 bg-white p-4 sm:p-5 space-y-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {(Object.keys(TYPE_LABELS) as Array<CreationType | 'all'>).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setTypeFilter(t)}
                className={`px-3.5 py-2 rounded-lg text-xs font-medium transition-colors duration-150 min-h-[40px] whitespace-nowrap shrink-0 ${
                  typeFilter === t
                    ? 'bg-[#1F1863] text-white'
                    : 'bg-stone-100 text-stone-700 hover:bg-stone-200/80'
                }`}
              >
                {TYPE_LABELS[t]}
              </button>
            ))}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-1">
            <select
              aria-label="Filtrer par occasion"
              value={occasionFilter}
              onChange={(e) => setOccasionFilter(e.target.value as OccasionType | 'all')}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 min-h-[44px]"
            >
              {(Object.keys(OCCASION_LABELS) as Array<OccasionType | 'all'>).map((k) => (
                <option key={k} value={k}>
                  {OCCASION_LABELS[k]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrer par style"
              value={styleFilter}
              onChange={(e) => setStyleFilter(e.target.value as StyleType | 'all')}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 min-h-[44px]"
            >
              {(Object.keys(STYLE_LABELS) as Array<StyleType | 'all'>).map((k) => (
                <option key={k} value={k}>
                  {STYLE_LABELS[k]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrer par langue"
              value={langFilter}
              onChange={(e) => setLangFilter(e.target.value as ContentLanguage | 'all')}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 min-h-[44px]"
            >
              {(Object.keys(LANG_LABELS) as Array<ContentLanguage | 'all'>).map((k) => (
                <option key={k} value={k}>
                  {LANG_LABELS[k]}
                </option>
              ))}
            </select>

            <select
              aria-label="Filtrer par offre"
              value={tierFilter}
              onChange={(e) => setTierFilter(e.target.value as 'all' | 'gratuit' | 'premium')}
              className="w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-xs font-medium text-stone-800 min-h-[44px]"
            >
              <option value="all">Tous (Gratuit &amp; Pro offert)</option>
              <option value="gratuit">Gratuit</option>
              <option value="premium">Modèles Pro (0 FCFA en test)</option>
            </select>
          </div>
        </div>

        {/* Grid of templates */}
        {filtered.length === 0 ? (
          <div className="rounded-2xl border border-stone-200 bg-white p-10 text-center space-y-3">
            <p className="text-sm font-medium text-stone-800">
              Aucun modèle ne correspond à ces filtres.
            </p>
            <button
              type="button"
              onClick={() => {
                setTypeFilter('all');
                setOccasionFilter('all');
                setStyleFilter('all');
                setLangFilter('all');
                setTierFilter('all');
              }}
              className="rounded-xl bg-[#1F1863] px-4 py-2.5 text-xs font-semibold text-white"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((tpl) => {
              const dims = getTemplateDims(tpl.formatKey);

              return (
                <article
                  key={tpl.id}
                  className="group rounded-2xl border border-stone-200/90 bg-white p-4 flex flex-col justify-between hover:border-stone-300 hover:-translate-y-0.5 transition-all duration-200 ease-atelier"
                >
                  <div>
                    <div className="relative rounded-xl bg-atelier-stage p-5 flex items-center justify-center min-h-[228px] overflow-hidden">
                      <span className="pointer-events-none absolute top-2.5 left-2.5 w-2.5 h-2.5 border-t border-l border-stone-400/50 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                      <span className="pointer-events-none absolute top-2.5 right-2.5 w-2.5 h-2.5 border-t border-r border-stone-400/50 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                      <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-2.5 h-2.5 border-b border-l border-stone-400/50 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />
                      <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-2.5 h-2.5 border-b border-r border-stone-400/50 opacity-0 group-hover:opacity-100 transition-opacity duration-200" />

                      <div
                        className={`transition-transform duration-200 ease-atelier group-hover:scale-[1.02] ${
                          dims.w > dims.h ? 'w-full' : 'w-[144px]'
                        }`}
                      >
                        <DesignPreviewCard
                          widthCm={dims.w}
                          heightCm={dims.h}
                          language={tpl.language}
                          palette={tpl.palette}
                          elements={tpl.elements}
                          compact
                        />
                      </div>
                    </div>

                    <div className="mt-4">
                      <div className="flex items-baseline justify-between gap-2">
                        <h3 className="text-base font-semibold text-stone-950 truncate">
                          {tpl.title}
                        </h3>
                        <span className="font-mono text-[11px] text-stone-400 tabular-nums shrink-0">
                          {dims.w}×{dims.h} cm
                        </span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
                        <span>{TYPE_LABELS[tpl.type]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{OCCASION_LABELS[tpl.occasion]}</span>
                        <span aria-hidden="true">·</span>
                        <span>{LANG_LABELS[tpl.language]}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={
                            tpl.tier === 'premium'
                              ? 'font-semibold text-[#9A630D]'
                              : 'font-semibold text-emerald-700'
                          }
                        >
                          {tpl.tier === 'premium' ? 'Pro · Offert' : 'Gratuit'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl)}
                    className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white group-hover:bg-[#1F1863] transition-colors duration-150 min-h-[44px] whitespace-nowrap shrink-0"
                  >
                    Personnaliser
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
