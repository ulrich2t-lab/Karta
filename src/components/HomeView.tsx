import React, { useState } from 'react';
import { ArrowRight, Check, Palette, Printer, Sparkles, Ticket, Wand2 } from 'lucide-react';
import type { MeasureUnit, OccasionType, TemplateItem, UiLanguage } from '../types/karta.ts';
import { t } from '../data/i18n.ts';
import { OCCASION_META, formatDimensionLabel, FORMAT_SPECS } from '../data/formats.ts';
import { getPaletteById } from '../data/palettes.ts';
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
  'noir_or_studio',
  'emeraude_or',
  'bordeaux_or',
  'saphir_imperial',
  'rose_poudre',
  'terracotta_soleil',
  'lagon_turquoise',
  'or_imperial',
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
  const demoPalette = getPaletteById(demoPaletteId);
  const featured = templates.filter((tpl) => tpl.type !== 'ticket').slice(0, 4);
  const ticketTemplates = templates.filter((tpl) => tpl.published && tpl.type === 'ticket');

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
                <span>Exports HD sans filigrane, PDF 300 DPI & impression maison A4</span>
              </li>
              <li className="flex items-start gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#E6BE68]" />
                <span>Pack ZIP, enveloppe animée 9:16 & série 200+ invités par groupe</span>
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
