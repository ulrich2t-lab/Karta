import React, { useMemo, useState } from 'react';
import { Crown, Edit3, Search, Sparkles } from 'lucide-react';
import type {
  OccasionType,
  StandardStyleType,
  TemplateItem,
} from '../types/fetecarte.ts';
import {
  FORMAT_SPECS,
  OCCASION_META,
  STANDARD_STYLE_LABELS,
} from '../data/formats.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface CatalogViewProps {
  templates: TemplateItem[];
  initialOccasion?: OccasionType | 'all';
  onSelectTemplate: (template: TemplateItem) => void;
  onOpenStudio: (occasion?: OccasionType) => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  templates,
  initialOccasion = 'all',
  onSelectTemplate,
  onOpenStudio,
}) => {
  const [selectedOccasion, setSelectedOccasion] = useState<OccasionType | 'all'>(
    initialOccasion
  );
  const [selectedStyle, setSelectedStyle] = useState<StandardStyleType | 'all'>('all');
  const [selectedType, setSelectedType] = useState<
    'all' | 'invitation' | 'ticket' | 'remerciement'
  >('all');
  const [query, setQuery] = useState('');

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return templates.filter((t) => {
      if (!t.published) return false;
      if (selectedOccasion !== 'all' && t.occasion !== selectedOccasion) return false;
      if (selectedStyle !== 'all' && t.style !== selectedStyle) return false;
      if (selectedType !== 'all' && t.type !== selectedType) return false;
      if (q) {
        const occLabel =
          OCCASION_META.find((o) => o.id === t.occasion)?.label.toLowerCase() ?? '';
        const styleLabel = STANDARD_STYLE_LABELS[t.style].toLowerCase();
        return (
          t.title.toLowerCase().includes(q) ||
          occLabel.includes(q) ||
          styleLabel.includes(q)
        );
      }
      return true;
    });
  }, [templates, selectedOccasion, selectedStyle, selectedType, query]);

  return (
    <div className="space-y-8 pb-12">
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#B45309]">
            Offre Standard · Gratuite
          </p>
          <h1 className="font-display text-2xl sm:text-4xl font-bold text-stone-900 mt-1">
            Bibliothèque de modèles gratuits
          </h1>
          <p className="text-sm text-stone-600 mt-1 max-w-2xl">
            Choisissez une base et modifiez-la librement dans l’éditeur. Export PNG et JPG avec un discret filigrane « FêteCarte ».
          </p>
        </div>

        <button
          type="button"
          onClick={() =>
            onOpenStudio(selectedOccasion === 'all' ? undefined : selectedOccasion)
          }
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1F1863] px-5 py-3 text-xs font-bold text-white hover:bg-[#17124A] transition-colors shrink-0 min-h-[44px]"
        >
          <Crown className="w-4 h-4 text-amber-300" />
          Ou laissez le Studio Pro créer sans modèle
        </button>
      </div>

      {/* BARRE DE RECHERCHE ET FILTRES */}
      <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Rechercher un modèle (mariage, concert, or...)"
              className="w-full rounded-xl border border-stone-200 bg-[#FAF9F6] pl-10 pr-3 py-2.5 text-sm text-stone-900"
            />
          </div>

          <select
            value={selectedOccasion}
            onChange={(e) =>
              setSelectedOccasion(e.target.value as OccasionType | 'all')
            }
            aria-label="Filtrer par occasion"
            className="rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-stone-800"
          >
            <option value="all">Toutes les occasions (9)</option>
            {OCCASION_META.map((o) => (
              <option key={o.id} value={o.id}>
                {o.label}
              </option>
            ))}
          </select>

          <select
            value={selectedStyle}
            onChange={(e) =>
              setSelectedStyle(e.target.value as StandardStyleType | 'all')
            }
            aria-label="Filtrer par style"
            className="rounded-xl border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm text-stone-800"
          >
            <option value="all">Tous les styles (5)</option>
            {(Object.keys(STANDARD_STYLE_LABELS) as StandardStyleType[]).map((s) => (
              <option key={s} value={s}>
                {STANDARD_STYLE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: 'all', label: 'Tous les formats' },
              { id: 'invitation', label: 'Invitations' },
              { id: 'ticket', label: 'Tickets décoratifs' },
              { id: 'remerciement', label: 'Remerciements' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedType(tab.id)}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold transition-colors min-h-[36px] ${
                selectedType === tab.id
                  ? 'bg-[#1F1863] text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* GRILLE DES MODÈLES */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center space-y-3">
          <p className="text-sm font-semibold text-stone-700">
            Aucun modèle standard ne correspond exactement à ce filtre.
          </p>
          <button
            type="button"
            onClick={() => {
              setSelectedOccasion('all');
              setSelectedStyle('all');
              setSelectedType('all');
              setQuery('');
            }}
            className="rounded-lg bg-stone-100 px-4 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-200"
          >
            Réinitialiser les filtres
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {filtered.map((tpl) => {
            const spec = FORMAT_SPECS[tpl.formatKey];
            const occLabel =
              OCCASION_META.find((o) => o.id === tpl.occasion)?.label ?? tpl.occasion;
            return (
              <div
                key={tpl.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 flex flex-col justify-between gap-4 hover:shadow-md transition-shadow"
              >
                <div className="bg-atelier-stage rounded-xl p-4 flex items-center justify-center min-h-[250px]">
                  <DesignPreviewCard
                    title={tpl.title}
                    type={tpl.type}
                    formatKey={tpl.formatKey}
                    widthCm={spec.widthCm}
                    heightCm={spec.heightCm}
                    palette={tpl.palette}
                    elements={tpl.elements}
                    language={tpl.language}
                    watermark
                    maxWidthPx={tpl.type === 'ticket' ? 320 : 210}
                  />
                </div>

                <div className="space-y-3">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-[11px] font-semibold text-[#B45309] uppercase tracking-wider">
                      <span>{occLabel}</span>
                      <span>{STANDARD_STYLE_LABELS[tpl.style]}</span>
                    </div>
                    <h3 className="font-display text-lg font-bold text-stone-900 mt-0.5">
                      {tpl.title}
                    </h3>
                    <p className="text-xs text-stone-500">{spec.label}</p>
                  </div>

                  <button
                    type="button"
                    onClick={() => onSelectTemplate(tpl)}
                    className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-stone-900 py-2.5 text-xs font-bold text-white hover:bg-[#1F1863] transition-colors min-h-[44px]"
                  >
                    <Edit3 className="w-3.5 h-3.5" />
                    Personnaliser gratuitement
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* INVITATION VERS LE STUDIO PRO */}
      <div className="rounded-2xl bg-[#1F1863] text-white p-6 flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="space-y-1">
          <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
            <Sparkles className="w-4 h-4" /> Envie d’un résultat vraiment unique ?
          </p>
          <p className="text-sm sm:text-base font-semibold">
            Avec FêteCarte Studio (Pro), aucun modèle ni retouche : le Studio crée 5 propositions exclusives à votre image.
          </p>
        </div>
        <button
          type="button"
          onClick={() => onOpenStudio()}
          className="rounded-xl bg-amber-500 px-5 py-3 text-xs font-bold text-stone-950 hover:bg-amber-400 shrink-0 min-h-[44px]"
        >
          Découvrir le Studio Pro
        </button>
      </div>
    </div>
  );
};
