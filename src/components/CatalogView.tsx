import React, { useMemo, useState } from 'react';
import { ArrowRight, QrCode } from 'lucide-react';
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
  mariage: 'Mariage',
  bapteme: 'Baptême',
  anniversaire: 'Anniversaire',
  tabaski: 'Tabaski',
  noel: 'Noël',
  nouvel_an: 'Nouvel An',
  concert_gala: 'Concert & Gala',
};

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

  const featured = templates[0];

  return (
    <div className="space-y-14 pb-12">
      {/* Hero Section: Editorial Studio Aesthetic */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch pt-3 sm:pt-6">
        <div className="lg:col-span-7 flex flex-col justify-center space-y-6">
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-[#9A630D]">
            <span>Karta Service</span>
            <span aria-hidden="true">·</span>
            <span>Invitations, Tickets QR & Impression 300 DPI</span>
          </div>

          <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-stone-950 leading-[1.08] max-w-2xl [text-wrap:balance]">
            Des invitations & tickets{' '}
            <span className="font-editorial italic font-semibold text-[#231B6B]">
              prêts pour l’imprimerie
            </span>{' '}
            en 5 minutes.
          </h1>

          <p className="text-base sm:text-lg text-stone-600 max-w-xl leading-relaxed">
            Conçu pour le téléphone en français et en langues locales. Partagez en un lien
            WhatsApp, confirmez les présences en 1 clic ou exportez un PDF 300 DPI avec fond perdu
            de 3 mm.
          </p>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <button
              type="button"
              onClick={() => {
                if (featured) onSelectTemplate(featured);
                else onNavigate('editor');
              }}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#231B6B] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#1A1452] transition-colors duration-150 min-h-[48px] whitespace-nowrap shrink-0"
            >
              Créer gratuitement
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => onNavigate('events')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-stone-300 bg-white px-5 py-3.5 text-sm font-semibold text-stone-800 hover:bg-stone-50 transition-colors duration-150 min-h-[48px] whitespace-nowrap shrink-0"
            >
              <QrCode className="w-4 h-4 text-[#231B6B]" />
              Tickets QR & Scan
            </button>
          </div>

          {/* Quick occasion buttons */}
          <div className="pt-2">
            <div className="text-xs font-medium text-stone-500 mb-2.5">
              Démarrer par occasion
            </div>
            <div className="flex flex-wrap gap-2">
              {(
                ['mariage', 'bapteme', 'anniversaire', 'tabaski', 'concert_gala'] as OccasionType[]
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
                  className="rounded-lg border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium text-stone-700 hover:border-[#231B6B] hover:text-[#231B6B] transition-colors duration-150 min-h-[40px] whitespace-nowrap shrink-0"
                >
                  {OCCASION_LABELS[occ]}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Hero Visual Anchor: Press-sheet studio stage with registration crop marks */}
        <div className="lg:col-span-5 flex flex-col justify-center">
          {featured && (
            <div className="relative rounded-2xl border border-stone-200/90 bg-white p-5 sm:p-7 shadow-[0_1px_4px_rgba(28,25,23,0.05)]">
              <div className="flex items-center justify-between text-xs text-stone-500 mb-4">
                <span>Aperçu atelier · Format A5</span>
                <span className="font-mono">300 DPI · Fond perdu 3 mm</span>
              </div>

              <div className="relative rounded-xl bg-[#F3EFE6] p-5 sm:p-6">
                {/* Subtle print-shop corner crop marks */}
                <span className="pointer-events-none absolute top-2.5 left-2.5 w-3 h-3 border-t border-l border-stone-400/70" />
                <span className="pointer-events-none absolute top-2.5 right-2.5 w-3 h-3 border-t border-r border-stone-400/70" />
                <span className="pointer-events-none absolute bottom-2.5 left-2.5 w-3 h-3 border-b border-l border-stone-400/70" />
                <span className="pointer-events-none absolute bottom-2.5 right-2.5 w-3 h-3 border-b border-r border-stone-400/70" />

                <DesignPreviewCard
                  widthCm={14.8}
                  heightCm={21.0}
                  language={featured.language}
                  palette={featured.palette}
                  elements={featured.elements}
                  realisticMockup="table"
                  compact
                />
              </div>

              <div className="mt-4 flex items-center justify-between gap-4">
                <div className="text-xs text-stone-600">
                  <span className="font-semibold text-stone-900">{featured.title}</span>
                  <span className="mx-1.5" aria-hidden="true">
                    ·
                  </span>
                  <span>Gratuit</span>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTemplate(featured)}
                  className="text-xs font-semibold text-[#231B6B] hover:underline whitespace-nowrap shrink-0"
                >
                  Personnaliser ce modèle
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      {/* Proof / Capabilities Strip (Editorial numbered 4-column row) */}
      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 border-y border-stone-200/90 py-7">
        {[
          {
            num: '01.',
            title: 'Qualité imprimerie garantie',
            desc: 'PDF 300 DPI, fond perdu 3 mm, traits de coupe vectoriels et contrôle CMJN.',
          },
          {
            num: '02.',
            title: 'Tickets QR anti-fraude',
            desc: 'Signature cryptographique, validation unique et scan hors connexion à l’entrée.',
          },
          {
            num: '03.',
            title: 'Partage WhatsApp & RSVP',
            desc: 'Lien personnalisé par invité, confirmation en 1 clic et plan Google Maps.',
          },
          {
            num: '04.',
            title: 'Paiement Mobile Money & FedaPay',
            desc: 'Encaissement sécurisé Mobile Money, carte bancaire ou paiement à la livraison.',
          },
        ].map((item) => (
          <div key={item.num} className="space-y-1.5">
            <div className="font-mono text-xs font-semibold text-[#9A630D]">{item.num}</div>
            <div className="text-sm font-semibold text-stone-900">{item.title}</div>
            <p className="text-xs text-stone-600 leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </section>

      {/* Catalogue de modèles */}
      <section id="catalogue-section" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-stone-950">
              Catalogue de modèles
            </h2>
            <p className="text-sm text-stone-600 mt-1">
              Créations dessinées par nos graphistes, adaptées aux cérémonies et galas locaux.
            </p>
          </div>
          <div className="text-xs text-stone-500 tabular-nums">
            {filtered.length} modèle{filtered.length > 1 ? 's' : ''} affiché
            {filtered.length > 1 ? 's' : ''}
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
                    ? 'bg-[#231B6B] text-white'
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
              <option value="all">Gratuit & Premium</option>
              <option value="gratuit">Gratuit uniquement</option>
              <option value="premium">Premium uniquement</option>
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
              className="rounded-xl bg-[#231B6B] px-4 py-2.5 text-xs font-semibold text-white"
            >
              Réinitialiser les filtres
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((tpl) => {
              const dims =
                tpl.formatKey === 'a6'
                  ? { w: 10.5, h: 14.8 }
                  : tpl.formatKey === 'carre'
                    ? { w: 14, h: 14 }
                    : tpl.formatKey === 'ticket_souche'
                      ? { w: 21, h: 7 }
                      : tpl.formatKey === 'ticket_simple'
                        ? { w: 15, h: 5 }
                        : { w: 14.8, h: 21 };

              return (
                <article
                  key={tpl.id}
                  className="group rounded-2xl border border-stone-200/90 bg-white p-4 flex flex-col justify-between hover:border-stone-300 hover:-translate-y-0.5 transition-all duration-200"
                >
                  <div>
                    <div className="rounded-xl bg-[#F4F1EA] p-5 flex items-center justify-center min-h-[224px]">
                      <div className={dims.w > dims.h ? 'w-full' : 'w-[144px]'}>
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
                      <h3 className="text-base font-semibold text-stone-900">{tpl.title}</h3>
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
                          {tpl.tier === 'premium' ? 'Pro' : 'Gratuit'}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl)}
                    className="mt-4 w-full inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 px-4 py-2.5 text-xs font-semibold text-white group-hover:bg-[#231B6B] transition-colors duration-150 min-h-[44px]"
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
