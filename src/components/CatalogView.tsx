import React, { useEffect, useMemo, useState } from 'react';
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
  initialDocType?: 'all' | 'invitation' | 'ticket' | 'remerciement';
  onSelectTemplate: (tpl: TemplateItem) => void;
  onOpenStudio: () => void;
}

export const CatalogView: React.FC<CatalogViewProps> = ({
  templates,
  lang,
  unit,
  initialOccasion = 'all',
  initialDocType = 'all',
  onSelectTemplate,
  onOpenStudio,
}) => {
  const [occasion, setOccasion] = useState<OccasionType | 'all'>(initialOccasion);
  const [styleFilter, setStyleFilter] = useState<StandardStyleType | 'all'>('all');
  const [docType, setDocType] = useState<'all' | 'invitation' | 'ticket' | 'remerciement'>(
    initialDocType
  );

  useEffect(() => {
    setDocType(initialDocType);
  }, [initialDocType]);

  useEffect(() => {
    setOccasion(initialOccasion);
  }, [initialOccasion]);

  const counts = useMemo(() => {
    const published = templates.filter((t) => t.published);
    return {
      all: published.length,
      invitation: published.filter((t) => t.type === 'invitation').length,
      ticket: published.filter((t) => t.type === 'ticket').length,
      remerciement: published.filter((t) => t.type === 'remerciement').length,
    };
  }, [templates]);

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
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-[#0F0E12]">
            Bibliothèque de modèles
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            {filtered.length} modèle(s) · Gratuit : 2 tests sans ticket QR ni scanner. Tickets QR & scanner hors connexion inclus en Pro.
          </p>
        </div>
        <button
          type="button"
          onClick={onOpenStudio}
          className="min-h-[44px] rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A] transition hover:bg-stone-800"
        >
          Préférez le tout-automatique ? Karta Studio
        </button>
      </div>

      {/* Quick Document-Type Tabs */}
      <div className="flex flex-wrap gap-2">
        {(
          [
            ['all', 'Tout', counts.all],
            ['invitation', 'Invitations', counts.invitation],
            ['ticket', 'Tickets QR (Pro)', counts.ticket],
            ['remerciement', 'Remerciements', counts.remerciement],
          ] as const
        ).map(([id, label, count]) => {
          const active = docType === id;
          return (
            <button
              key={id}
              type="button"
              onClick={() => setDocType(id)}
              className={`inline-flex min-h-[42px] items-center gap-2 rounded-lg px-4 text-xs font-bold transition ${
                active
                  ? 'bg-[#0F0E12] text-[#F2CE7A]'
                  : 'border border-stone-200 bg-white text-stone-700 hover:border-stone-400'
              }`}
            >
              <span>{label}</span>
              <span
                className={`rounded px-1.5 py-0.5 text-[11px] tabular-nums ${
                  active ? 'bg-white/15 text-[#F6DA91]' : 'bg-stone-100 text-stone-500'
                }`}
              >
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filters */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  <div className="text-xs font-semibold text-amber-800">
                    {STANDARD_STYLE_LABELS[tpl.style][lang]}
                  </div>
                  <div className="text-base font-bold text-[#0F0E12]">{tpl.title}</div>
                  <div className="mt-0.5 text-xs text-stone-500 tabular-nums">
                    {spec.label[lang]} · {formatDimensionLabel(spec.widthCm, spec.heightCm, unit)}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => onSelectTemplate(tpl)}
                  className="min-h-[42px] w-full rounded-lg bg-[#0F0E12] text-xs font-bold text-white transition hover:bg-stone-800"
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
