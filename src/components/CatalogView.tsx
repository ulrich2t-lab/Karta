import React, { useMemo, useState } from 'react';
import type {
  MeasureUnit,
  OccasionType,
  StandardStyleType,
  TemplateItem,
  UiLanguage,
} from '../types/karta.ts';
import {
  FORMAT_SPECS,
  OCCASION_META,
  STANDARD_STYLE_LABELS,
  formatDimensionLabel,
} from '../data/formats.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface CatalogViewProps {
  templates: TemplateItem[];
  lang: UiLanguage;
  unit: MeasureUnit;
  initialOccasion?: OccasionType | 'all';
  onSelectTemplate: (tpl: TemplateItem) => void;
  onOpenStudio: () => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  templates,
  lang,
  unit,
  initialOccasion = 'all',
  onSelectTemplate,
  onOpenStudio,
}) => {
  const [occasion, setOccasion] = useState<OccasionType | 'all'>(initialOccasion);
  const [styleFilter, setStyleFilter] = useState<StandardStyleType | 'all'>('all');
  const [docType, setDocType] = useState<'all' | 'invitation' | 'ticket' | 'remerciement'>('all');

  const filtered = useMemo(
    () =>
      templates.filter((tpl) => {
        if (!tpl.published) return false;
        if (occasion !== 'all' && tpl.occasion !== occasion) return false;
        if (styleFilter !== 'all' && tpl.style !== styleFilter) return false;
        if (docType !== 'all' && tpl.type !== docType) return false;
        return true;
      }),
    [templates, occasion, styleFilter, docType]
  );

  return (
    <div className="space-y-6 pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[#E3DDD2] pb-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#2B2E34]">
            Bibliothèque Standard (Gratuite)
          </h1>
          <p className="mt-1 text-sm text-[#5C616A]">
            {filtered.length} modèle(s) prêt(s) à personnaliser librement et imprimer chez vous.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenStudio}
          className="min-h-[44px] rounded-lg bg-[#3F434A] px-4 text-xs font-bold text-[#EFE1BD] transition hover:bg-[#2F3339]"
        >
          Préférez le tout-automatique ? Karta Studio
        </button>
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <select
          value={occasion}
          onChange={(e) => setOccasion(e.target.value as OccasionType | 'all')}
          className="min-h-[44px] rounded-lg border border-stone-300 bg-white px-3 text-sm font-medium"
        >
          <option value="all">Toutes les occasions</option>
          {OCCASION_META.map((o) => (
            <option key={o.id} value={o.id}>
              {o.label[lang]}
            </option>
          ))}
        </select>

        <select
          value={styleFilter}
          onChange={(e) => setStyleFilter(e.target.value as StandardStyleType | 'all')}
          className="min-h-[44px] rounded-lg border border-stone-300 bg-white px-3 text-sm font-medium"
        >
          <option value="all">Tous les styles</option>
          {(Object.keys(STANDARD_STYLE_LABELS) as StandardStyleType[]).map((s) => (
            <option key={s} value={s}>
              {STANDARD_STYLE_LABELS[s][lang]}
            </option>
          ))}
        </select>

        <select
          value={docType}
          onChange={(e) =>
            setDocType(e.target.value as 'all' | 'invitation' | 'ticket' | 'remerciement')
          }
          className="min-h-[44px] rounded-lg border border-stone-300 bg-white px-3 text-sm font-medium"
        >
          <option value="all">Tous les types</option>
          <option value="invitation">Invitations</option>
          <option value="ticket">Tickets décoratifs</option>
          <option value="remerciement">Remerciements</option>
        </select>
      </div>

      {/* Grid */}
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
        {filtered.map((tpl) => {
          const spec = FORMAT_SPECS[tpl.formatKey];
          return (
            <div
              key={tpl.id}
              className="flex flex-col rounded-xl border border-stone-200 bg-white p-3 transition hover:border-stone-400"
            >
              <div className="flex min-h-[220px] items-center justify-center rounded-lg bg-stone-50 p-3">
                <div className={tpl.type === 'ticket' ? 'w-full' : 'w-[78%]'}>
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
              <div className="mt-3 flex flex-1 flex-col justify-between gap-3">
                <div>
                  <div className="text-xs font-semibold text-[#8C6F38]">
                    {STANDARD_STYLE_LABELS[tpl.style][lang]}
                  </div>
                  <div className="text-base font-bold text-[#2B2E34]">{tpl.title}</div>
                  <div className="mt-0.5 text-xs text-[#6B7078] tabular-nums">
                    {spec.label[lang]} · {formatDimensionLabel(spec.widthCm, spec.heightCm, unit)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTemplate(tpl)}
                  className="min-h-[42px] w-full rounded-lg bg-[#3F434A] text-xs font-bold text-[#EFE1BD] transition hover:bg-[#2F3339]"
                >
                  Modifier dans l’éditeur
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
