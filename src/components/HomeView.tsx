import React, { useState } from 'react';
import {
  ArrowRight,
  Check,
  Crown,
  Layers,
  Printer,
  Sparkles,
  Wand2,
} from 'lucide-react';
import type { OccasionType, TemplateItem } from '../types/fetecarte.ts';
import { OCCASION_META } from '../data/formats.ts';
import { STUDIO_AMBIANCES } from '../data/compositions.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';
import craftGoldFoilImg from '../assets/images/craft_gold_foil_print_1797582840117.jpg';

interface HomeViewProps {
  templates: TemplateItem[];
  onOpenCatalog: (occasion?: OccasionType) => void;
  onOpenStudio: (occasion?: OccasionType) => void;
  onOpenPricing: () => void;
}

const DEMO_CARDS: Array<{
  id: string;
  label: string;
  occasion: OccasionType;
  names: string;
  title: string;
  date: string;
  venue: string;
  ambianceIdx: number;
}> = [
  {
    id: 'demo_mariage',
    label: 'Mariage Royal',
    occasion: 'mariage',
    names: 'Aïchatou & Ibrahim',
    title: 'Cérémonie d’Union & Dîner',
    date: 'Samedi 14 Nov 2026 · 16h30',
    venue: 'Palais des Congrès, Niamey',
    ambianceIdx: 0,
  },
  {
    id: 'demo_tabaski',
    label: 'Tabaski',
    occasion: 'tabaski',
    names: 'Famille Maïga',
    title: 'Grand Déjeuner de l’Aïd',
    date: 'Jour de Tabaski · 13h30',
    venue: 'Quartier Plateau, Niamey',
    ambianceIdx: 1,
  },
  {
    id: 'demo_concert',
    label: 'Concert Live',
    occasion: 'concert',
    names: 'Nuit du Sahel',
    title: 'Concert Acoustique & Étoiles',
    date: 'Sam 21 Nov 2026 · 20h30',
    venue: 'Palais du 29 Juillet, Niamey',
    ambianceIdx: 2,
  },
  {
    id: 'demo_gala',
    label: 'Gala de Prestige',
    occasion: 'gala',
    names: 'Lauréats du Niger',
    title: 'Dîner de Gala Annuel',
    date: '12 Déc 2026 · 19h30',
    venue: 'Hôtel Radisson Blu, Niamey',
    ambianceIdx: 0,
  },
];

export const HomeView: React.FC<HomeViewProps> = ({
  templates,
  onOpenCatalog,
  onOpenStudio,
  onOpenPricing,
}) => {
  const [activeDemoIdx, setActiveDemoIdx] = useState(0);
  const demo = DEMO_CARDS[activeDemoIdx];
  const ambiance = STUDIO_AMBIANCES[demo.ambianceIdx];
  const demoPalette = ambiance.palettes[activeDemoIdx % ambiance.palettes.length];

  const featuredTemplates = templates.slice(0, 3);

  return (
    <div className="space-y-14 pb-12">
      {/* HERO EDITORIAL + LIVE STUDIO DEMO */}
      <section className="relative overflow-hidden rounded-3xl bg-[#1F1863] text-[#FAF9F6] px-5 py-9 sm:px-10 sm:py-12 shadow-xl">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 h-80 w-80 rounded-full bg-amber-400/15 blur-3xl"
        />
        <div className="relative z-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-5">
            <p className="text-xs font-bold uppercase tracking-[0.22em] text-amber-300">
              Atelier numérique & Papeterie d’exception · Niger
            </p>
            <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight leading-[1.08]">
              Des invitations et tickets dignes d’une grande maison, en quelques secondes.
            </h1>
            <p className="text-base sm:text-lg text-indigo-100/90 max-w-xl leading-relaxed">
              Mariages, baptêmes, Tabaski, galas ou concerts : modifiez librement un modèle gratuit ou confiez vos informations à{' '}
              <strong className="text-amber-300">FêteCarte Studio</strong> pour un rendu automatique prêt à imprimer et à partager sur WhatsApp.
            </p>

            <div className="flex flex-col sm:flex-row gap-3 pt-2">
              <button
                type="button"
                onClick={() => onOpenStudio()}
                className="inline-flex items-center justify-center gap-2.5 rounded-xl bg-amber-500 px-6 py-3.5 text-sm font-bold text-stone-950 hover:bg-amber-400 transition-colors min-h-[48px]"
              >
                <Sparkles className="w-4 h-4" />
                Lancer FêteCarte Studio (Pro)
              </button>
              <button
                type="button"
                onClick={() => onOpenCatalog()}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/30 bg-white/10 px-6 py-3.5 text-sm font-semibold text-white hover:bg-white/20 transition-colors min-h-[48px]"
              >
                Modèles gratuits (Standard)
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-4 pt-4 border-t border-white/15 max-w-lg text-xs">
              <div>
                <p className="font-mono text-lg font-bold text-amber-300 tabular-nums">300 DPI</p>
                <p className="text-indigo-200">Prêt imprimeur · Fond perdu 3 mm</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-amber-300 tabular-nums">200+</p>
                <p className="text-indigo-200">Invités personnalisés en 1 clic</p>
              </div>
              <div>
                <p className="font-mono text-lg font-bold text-amber-300 tabular-nums">9:16</p>
                <p className="text-indigo-200">Invitation animée & WhatsApp</p>
              </div>
            </div>
          </div>

          {/* DÉMONSTRATION VISUELLE INTERACTIVE DU STUDIO */}
          <div className="lg:col-span-5 space-y-3">
            <div className="flex flex-wrap gap-1.5 justify-center lg:justify-start">
              {DEMO_CARDS.map((item, idx) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveDemoIdx(idx)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors min-h-[36px] ${
                    activeDemoIdx === idx
                      ? 'bg-amber-400 text-stone-950'
                      : 'bg-white/10 text-indigo-100 hover:bg-white/20'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="rounded-2xl bg-white/10 p-4 backdrop-blur-sm border border-white/15">
              <div className="flex items-center justify-between text-[11px] text-indigo-100 mb-3">
                <span className="font-semibold">Aperçu FêteCarte Studio · {ambiance.name}</span>
                <span className="font-mono text-amber-300">Auto-composé</span>
              </div>
              <DesignPreviewCard
                title={demo.title}
                type="invitation"
                formatKey="a5"
                widthCm={14.8}
                heightCm={21}
                palette={demoPalette}
                goldFoil
                maxWidthPx={260}
                elements={[
                  {
                    id: 'd_k',
                    kind: 'text',
                    label: 'En-tête',
                    text: `INVITATION · ${demo.label.toUpperCase()}`,
                    xPct: 10,
                    yPct: 14,
                    widthPct: 80,
                    fontSizePt: 9,
                    fontFamily: 'Plus Jakarta Sans',
                    color: demoPalette.accent,
                    align: 'center',
                    fontWeight: '700',
                    letterSpacingEm: 0.18,
                  },
                  {
                    id: 'd_n',
                    kind: 'text',
                    label: 'Noms',
                    text: demo.names,
                    xPct: 10,
                    yPct: 28,
                    widthPct: 80,
                    fontSizePt: 24,
                    fontFamily: ambiance.titleFont,
                    color: demoPalette.textPrimary,
                    align: 'center',
                    fontWeight: '700',
                  },
                  {
                    id: 'd_t',
                    kind: 'text',
                    label: 'Titre',
                    text: demo.title,
                    xPct: 12,
                    yPct: 48,
                    widthPct: 76,
                    fontSizePt: 11,
                    fontFamily: 'Plus Jakarta Sans',
                    color: demoPalette.textSecondary,
                    align: 'center',
                    fontWeight: '600',
                  },
                  {
                    id: 'd_d',
                    kind: 'text',
                    label: 'Date',
                    text: demo.date,
                    xPct: 12,
                    yPct: 68,
                    widthPct: 76,
                    fontSizePt: 11,
                    fontFamily: 'Bricolage Grotesque',
                    color: demoPalette.textPrimary,
                    align: 'center',
                    fontWeight: '700',
                  },
                  {
                    id: 'd_v',
                    kind: 'text',
                    label: 'Lieu',
                    text: demo.venue,
                    xPct: 12,
                    yPct: 79,
                    widthPct: 76,
                    fontSizePt: 10,
                    fontFamily: 'Plus Jakarta Sans',
                    color: demoPalette.accent,
                    align: 'center',
                    fontWeight: '600',
                  },
                ]}
              />
            </div>
          </div>
        </div>
      </section>

      {/* CATÉGORIES D'OCCASIONS */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B45309]">
              Tous vos grands moments
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-900 mt-1">
              9 univers festifs & culturels
            </h2>
          </div>
          <button
            type="button"
            onClick={() => onOpenCatalog()}
            className="text-sm font-semibold text-[#1F1863] hover:underline inline-flex items-center gap-1 self-start sm:self-auto"
          >
            Voir tout le catalogue <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {OCCASION_META.map((cat) => (
            <div
              key={cat.id}
              className="group rounded-2xl border border-stone-200 bg-white p-5 hover:border-[#1F1863]/40 hover:shadow-md transition-all flex flex-col justify-between gap-4"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-lg font-bold text-stone-900">
                    {cat.label}
                  </h3>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[#B45309]">
                    {cat.defaultType === 'ticket' ? 'Ticket & Affiche' : 'Invitation'}
                  </span>
                </div>
                <p className="text-sm text-stone-600 mt-1">{cat.tagline}</p>
              </div>
              <div className="flex items-center gap-2 pt-2 border-t border-stone-100">
                <button
                  type="button"
                  onClick={() => onOpenCatalog(cat.id)}
                  className="flex-1 rounded-lg border border-stone-200 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 min-h-[40px]"
                >
                  Modèles gratuits
                </button>
                <button
                  type="button"
                  onClick={() => onOpenStudio(cat.id)}
                  className="flex-1 rounded-lg bg-[#1F1863] py-2 text-xs font-semibold text-white hover:bg-[#17124A] min-h-[40px]"
                >
                  Créer au Studio
                </button>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* APERÇU DES DEUX OFFRES : STANDARD VS PRO */}
      <section className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B45309]">
              Deux façons de créer
            </p>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-900 mt-1">
              Liberté gratuite ou magie automatisée
            </h2>
          </div>
          <button
            type="button"
            onClick={onOpenPricing}
            className="text-sm font-semibold text-[#1F1863] hover:underline inline-flex items-center gap-1 self-start sm:self-auto"
          >
            Comparer Standard et Pro <ArrowRight className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <div className="rounded-2xl border border-stone-200 bg-white p-6 sm:p-8 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-stone-800">
                <Layers className="w-5 h-5 text-[#1F1863]" />
                <span className="text-xs font-bold uppercase tracking-wider text-stone-500">
                  Offre Standard
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold text-stone-900 mt-2">
                Gratuite · Éditeur libre
              </h3>
              <p className="text-sm text-stone-600 mt-2 leading-relaxed">
                Choisissez parmi nos modèles gratuits, personnalisez chaque texte, police, couleur ou photo à la main, puis partagez sur WhatsApp.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-stone-700">
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>16 modèles prêts (mariage, baptême, Tabaski, tickets…)</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Déplacement, tailles, polices et palettes libres</span>
                </li>
                <li className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Export PNG / JPG avec petit filigrane « FêteCarte »</span>
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => onOpenCatalog()}
              className="mt-7 w-full rounded-xl border border-[#1F1863] py-3 text-sm font-bold text-[#1F1863] hover:bg-indigo-50 transition-colors min-h-[44px]"
            >
              Ouvrir le catalogue gratuit
            </button>
          </div>

          <div className="rounded-2xl bg-gradient-to-br from-[#1F1863] to-[#31258F] text-white p-6 sm:p-8 flex flex-col justify-between shadow-lg">
            <div>
              <div className="flex items-center gap-2 text-amber-300">
                <Crown className="w-5 h-5" />
                <span className="text-xs font-bold uppercase tracking-wider">
                  Offre Pro · FêteCarte Studio
                </span>
              </div>
              <h3 className="font-display text-2xl font-bold mt-2">
                Zéro retouche : l’atelier fait tout pour vous
              </h3>
              <p className="text-sm text-indigo-100 mt-2 leading-relaxed">
                Donnez vos informations en 4 étapes : le Studio rédige vos textes, compose 5 propositions exclusives, vérifie la qualité d’impression et prépare tout votre pack.
              </p>
              <ul className="mt-5 space-y-2.5 text-sm text-indigo-50">
                <li className="flex items-start gap-2">
                  <Wand2 className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>Pack complet ZIP (A5/A6, Carré, Statut 9:16, Remerciement, Ticket numéroté)</span>
                </li>
                <li className="flex items-start gap-2">
                  <Wand2 className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>Invitation animée (enveloppe + dorure) & export vidéo 9:16</span>
                </li>
                <li className="flex items-start gap-2">
                  <Printer className="w-4 h-4 text-amber-300 shrink-0 mt-0.5" />
                  <span>Série 200+ invités (Excel/CSV → PDF imprimeur + Certificat 300 DPI)</span>
                </li>
              </ul>
            </div>
            <button
              type="button"
              onClick={() => onOpenStudio()}
              className="mt-7 w-full rounded-xl bg-amber-500 py-3 text-sm font-bold text-stone-950 hover:bg-amber-400 transition-colors min-h-[44px]"
            >
              Essayer FêteCarte Studio maintenant
            </button>
          </div>
        </div>
      </section>

      {/* APERÇU FINITION IMPRESSION & MODÈLES */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center rounded-3xl border border-stone-200 bg-white p-6 sm:p-8">
        <div className="lg:col-span-5">
          <img
            src={craftGoldFoilImg}
            alt="Carton imprimé avec finition dorure chaude"
            className="w-full h-64 object-cover rounded-2xl shadow-md"
          />
        </div>
        <div className="lg:col-span-7 space-y-4">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B45309]">
            Qualité Imprimeur & Finitions
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-stone-900">
            Du téléphone jusqu’au papier cartonné avec dorure
          </h2>
          <p className="text-sm sm:text-base text-stone-600 leading-relaxed">
            Chaque création Pro intègre un fond perdu de 3 mm, des traits de coupe précis et un certificat de conformité 300 DPI. Vous pouvez exporter votre PDF imprimeur ou commander l’impression directement sur papier mat, brillant, texturé ou carton épais.
          </p>
          <div className="flex flex-wrap gap-3 pt-1">
            {featuredTemplates.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onOpenCatalog(tpl.occasion)}
                className="rounded-lg border border-stone-200 bg-[#FAF9F6] px-3.5 py-2 text-xs font-semibold text-stone-800 hover:border-[#1F1863]"
              >
                {tpl.title}
              </button>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
