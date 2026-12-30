import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Redo2,
  Save,
  Sparkles,
  Trash2,
  Undo2,
  CheckCircle2,
} from 'lucide-react';
import type {
  DesignElement,
  DesignPalette,
  DesignProject,
  FontFamilyName,
  FormatKey,
  LuxuryStyleId,
  MeasureUnit,
  PhotoFrameShape,
  PhotoRetouchSettings,
  UiLanguage,
} from '../types/karta.ts';
import { formatDimensionLabel } from '../data/formats.ts';
import { LUXURY_STYLES } from '../data/luxuryStyles.ts';
import {
  EVENT_STYLING_PROFILES,
  PHOTO_RETOUCH_PRESET_LABELS,
} from '../data/eventStyling.ts';
import { compressImageFor300Dpi } from '../utils/canvasRenderer.ts';
import {
  reflowProjectToFormat,
  requestPhotoStylingAssistant,
} from '../utils/studioComposer.ts';
import {
  MEDIA_LAYOUT_OPTIONS,
  applySmartMediaLayout,
  smartInsertMediaElement,
  type MediaLayoutPreset,
} from '../utils/smartMediaLayout.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';
import { ColorStudioPanel } from './ColorStudioPanel.tsx';

interface EditorViewProps {
  project: DesignProject;
  isPro: boolean;
  lang: UiLanguage;
  unit: MeasureUnit;
  favoritePaletteIds: string[];
  recentPaletteIds: string[];
  onToggleFavoritePalette: (id: string) => void;
  onRecordRecentPalette: (id: string) => void;
  onChangeProject: (next: DesignProject) => void;
  onSaveProject: (project: DesignProject) => Promise<void>;
  onProceedToExport: (project: DesignProject) => void;
  onBack: () => void;
  onRequestPro: () => void;
}

const FONTS: FontFamilyName[] = [
  'Playfair Display',
  'Great Vibes',
  'Cormorant Garamond',
  'Bricolage Grotesque',
  'Plus Jakarta Sans',
  'Amiri',
  'Noto Sans Arabic',
  'JetBrains Mono',
];

const FRAME_OPTIONS: Array<{ id: PhotoFrameShape; label: string }> = [
  { id: 'arch', label: 'Arche' },
  { id: 'circle', label: 'Cercle' },
  { id: 'rounded', label: 'Carré doux' },
  { id: 'rect', label: 'Rectangle' },
  { id: 'polaroid', label: 'Polaroid' },
];

const QUICK_FORMATS: Array<{ key: FormatKey; label: string }> = [
  { key: 'carre', label: 'Carré 1:1' },
  { key: 'carte_identite', label: 'Format ID' },
  { key: 'a5', label: 'A5' },
  { key: 'a6', label: 'A6' },
  { key: 'five_by_seven', label: '5×7' },
  { key: 'statut_vertical', label: '9:16' },
  { key: 'ticket_souche', label: 'Ticket' },
];

export const EditorView: React.FC<EditorViewProps> = ({
  project,
  isPro,
  lang,
  unit,
  favoritePaletteIds,
  recentPaletteIds,
  onToggleFavoritePalette,
  onRecordRecentPalette,
  onChangeProject,
  onSaveProject,
  onProceedToExport,
  onBack,
  onRequestPro,
}) => {
  const [history, setHistory] = useState<DesignProject[]>([project]);
  const [histIdx, setHistIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(
    project.elements[1]?.id ?? project.elements[0]?.id ?? null
  );
  const [activeTab, setActiveTab] = useState<'content' | 'colors' | 'media'>('content');
  const [cmykPreview, setCmykPreview] = useState(false);
  const [ecoBwPreview, setEcoBwPreview] = useState(false);
  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [stylingLoading, setStylingLoading] = useState(false);
  const [stylingError, setStylingError] = useState<string | null>(null);
  const [stylingAdvice, setStylingAdvice] = useState<{
    retouchSummary: string;
    attireAdvice: string;
    dressCodeLine: string;
    recommendedLayout?: MediaLayoutPreset;
    matchedPalette: DesignPalette | null;
  } | null>(null);
  const [activeMediaLayout, setActiveMediaLayout] = useState<MediaLayoutPreset>('auto');
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const eventProfile = EVENT_STYLING_PROFILES[project.occasion] ?? EVENT_STYLING_PROFILES.mariage;

  const selectedEl = useMemo(
    () => project.elements.find((e) => e.id === selectedId) ?? null,
    [project.elements, selectedId]
  );

  const uploadedImageDataUrl = useMemo(
    () => project.elements.find((e) => e.kind === 'image' && e.imageUrl)?.imageUrl,
    [project.elements]
  );

  const commit = (next: DesignProject) => {
    const updated = { ...next, updatedAt: new Date().toISOString() };
    const nextHist = history.slice(0, histIdx + 1);
    nextHist.push(updated);
    if (nextHist.length > 35) nextHist.shift();
    setHistory(nextHist);
    setHistIdx(nextHist.length - 1);
    onChangeProject(updated);
  };

  const undo = () => {
    if (histIdx <= 0) return;
    const prev = history[histIdx - 1];
    setHistIdx(histIdx - 1);
    onChangeProject(prev);
  };

  const redo = () => {
    if (histIdx >= history.length - 1) return;
    const next = history[histIdx + 1];
    setHistIdx(histIdx + 1);
    onChangeProject(next);
  };

  const updateElement = (id: string, patch: Partial<DesignElement>) => {
    commit({
      ...project,
      elements: project.elements.map((el) => (el.id === id ? { ...el, ...patch } : el)),
    });
  };

  const handlePaletteChange = (nextPalette: DesignPalette, recordRecent = false) => {
    if (recordRecent) onRecordRecentPalette(nextPalette.id);
    const updatedElements = project.elements.map((el) => {
      if (el.kind !== 'text') return el;
      if (el.role === 'title') return { ...el, color: nextPalette.textPrimary };
      if (el.role === 'accent' || el.role === 'serial') return { ...el, color: nextPalette.accent };
      if (el.role === 'body' || el.role === 'venue') return { ...el, color: nextPalette.textSecondary };
      return { ...el, color: nextPalette.textPrimary };
    });
    commit({
      ...project,
      palette: nextPalette,
      metallicFoil: nextPalette.metallicFoil ?? project.metallicFoil,
      elements: updatedElements,
    });
  };

  const handlePointerDown = (e: React.PointerEvent, id: string) => {
    const targetEl = project.elements.find((x) => x.id === id);
    if (!targetEl || !containerRef.current) return;
    setSelectedId(id);
    dragRef.current = {
      id,
      startX: e.clientX,
      startY: e.clientY,
      origX: targetEl.xPct,
      origY: targetEl.yPct,
    };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!dragRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dxPct = ((e.clientX - dragRef.current.startX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragRef.current.startY) / rect.height) * 100;
    const id = dragRef.current.id;
    onChangeProject({
      ...project,
      elements: project.elements.map((el) =>
        el.id === id
          ? {
              ...el,
              xPct: Math.max(2, Math.min(88, dragRef.current!.origX + dxPct)),
              yPct: Math.max(2, Math.min(92, dragRef.current!.origY + dyPct)),
            }
          : el
      ),
    });
  };

  const handlePointerUp = () => {
    if (dragRef.current) {
      dragRef.current = null;
      commit(project);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>, role: 'photo' | 'logo') => {
    const file = e.target.files?.[0];
    if (!file) return;
    const { dataUrl, widthPx, heightPx } = await compressImageFor300Dpi(file);
    const { project: laidOut, insertedId } = smartInsertMediaElement(project, {
      role,
      imageUrl: dataUrl,
      widthPx,
      heightPx,
      defaultPhotoSettings: { ...eventProfile.settings },
    });
    commit(laidOut);
    setActiveMediaLayout('auto');
    setSelectedId(insertedId);
    setActiveTab('media');
    e.target.value = '';
  };

  const handleApplyMediaLayout = (preset: MediaLayoutPreset) => {
    setActiveMediaLayout(preset);
    const next = applySmartMediaLayout(project, preset);
    commit(next);
  };

  const upsertDressCodeElement = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    const existing = project.elements.find(
      (e) =>
        e.kind === 'text' &&
        (e.label.toLowerCase().includes('tenue') || e.label.toLowerCase().includes('dress'))
    );
    if (existing) {
      updateElement(existing.id, { text: clean });
      return;
    }
    const newEl: DesignElement = {
      id: `el_dress_${Date.now().toString(36)}`,
      kind: 'text',
      label: 'Tenue / Dress code',
      role: 'accent',
      text: clean,
      xPct: 10,
      yPct: 90.5,
      widthPct: 80,
      fontSizePt: project.formatKey === 'carre' ? 7.5 : 8.5,
      fontFamily: project.language === 'ar' ? 'Noto Sans Arabic' : 'Plus Jakarta Sans',
      color: project.palette.textSecondary,
      align: 'center',
      fontWeight: '600',
      italic: project.language !== 'ar',
    };
    commit({ ...project, elements: [...project.elements, newEl] });
  };

  const handleRunPhotoStylingAi = async () => {
    const targetImg =
      selectedEl && selectedEl.kind === 'image' && selectedEl.role === 'photo'
        ? selectedEl
        : project.elements.find((e) => e.kind === 'image' && e.role === 'photo' && e.imageUrl);
    setStylingLoading(true);
    setStylingError(null);
    const res = await requestPhotoStylingAssistant({
      occasion: project.occasion,
      language: project.language,
      photoDataUrl: targetImg?.imageUrl,
    });
    setStylingLoading(false);
    if (!res.ok) {
      setStylingError(res.error);
      return;
    }
    setStylingAdvice({
      retouchSummary: res.retouchSummary,
      attireAdvice: res.attireAdvice,
      dressCodeLine: res.dressCodeLine,
      recommendedLayout: res.recommendedLayout,
      matchedPalette: res.matchedPalette,
    });
    if (targetImg) {
      const updatedElements = project.elements.map((el) =>
        el.id === targetImg.id
          ? {
              ...el,
              photoSettings: {
                ...res.settings,
                zoom: targetImg.photoSettings?.zoom ?? 1,
              },
            }
          : el
      );
      const nextProject = applySmartMediaLayout(
        { ...project, elements: updatedElements },
        res.recommendedLayout || 'auto'
      );
      if (res.recommendedLayout) setActiveMediaLayout(res.recommendedLayout);
      commit(nextProject);
      setSelectedId(targetImg.id);
    }
  };

  const updateSelectedPhotoSettings = (patch: Partial<PhotoRetouchSettings>) => {
    if (!selectedEl || selectedEl.kind !== 'image') return;
    const base: PhotoRetouchSettings = selectedEl.photoSettings ?? { ...eventProfile.settings };
    updateElement(selectedEl.id, {
      photoSettings: { ...base, ...patch },
    });
  };

  const handleSaveClick = async () => {
    setSaving(true);
    await onSaveProject({ ...project, status: 'saved' });
    setSaving(false);
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 2200);
  };

  return (
    <div className="space-y-4 pb-16">
      {/* Top Editor Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-stone-200 bg-white px-3 py-2.5">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex min-h-[40px] items-center gap-1 rounded-lg border border-stone-200 px-3 text-xs font-semibold text-stone-700 hover:bg-stone-50"
          >
            <ArrowLeft className="h-4 w-4" />
            Retour
          </button>
          <input
            type="text"
            value={project.title}
            onChange={(e) => onChangeProject({ ...project, title: e.target.value })}
            className="min-h-[40px] w-40 rounded-lg border border-stone-200 px-2.5 text-sm font-semibold sm:w-64"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={undo}
            disabled={histIdx <= 0}
            className="rounded-lg border border-stone-200 p-2 disabled:opacity-40"
            title="Annuler"
          >
            <Undo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={histIdx >= history.length - 1}
            className="rounded-lg border border-stone-200 p-2 disabled:opacity-40"
            title="Refaire"
          >
            <Redo2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={handleSaveClick}
            disabled={saving}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-stone-300 bg-white px-3 text-xs font-semibold hover:bg-stone-50"
          >
            {savedNotice ? (
              <>
                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                Enregistré
              </>
            ) : (
              <>
                <Save className="h-3.5 w-3.5" />
                {saving ? '...' : 'Enregistrer'}
              </>
            )}
          </button>
          <button
            type="button"
            onClick={() => onProceedToExport(project)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg bg-[#0F0E12] px-4 text-xs font-bold text-[#F2CE7A] transition hover:bg-stone-800"
          >
            Aperçu & Export
            <ArrowRight className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Main Split Workspace */}
      <div className="grid gap-5 lg:grid-cols-[1.05fr_0.95fr]">
        {/* Interactive Canvas */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-stone-200 bg-stone-100 p-4 sm:p-8">
          <div
            ref={containerRef}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            className={
              project.type === 'ticket' || project.formatKey === 'carte_identite'
                ? 'w-full max-w-[520px]'
                : 'w-full max-w-[380px]'
            }
          >
            <DesignPreviewCard
              title={project.title}
              palette={project.palette}
              elements={project.elements}
              widthCm={project.widthCm}
              heightCm={project.heightCm}
              type={project.type}
              language={project.language}
              metallicFoil={project.metallicFoil}
              watermark={!isPro}
              qrLocked={!isPro}
              cmykPreview={cmykPreview}
              ecoBwPreview={ecoBwPreview}
              selectedElementId={selectedId}
              onSelectElement={setSelectedId}
              onPointerDownElement={handlePointerDown}
            />
          </div>
          <div className="mt-3 text-xs text-stone-500 tabular-nums">
            Format : {formatDimensionLabel(project.widthCm, project.heightCm, unit)} · Glissez un élément pour le déplacer
          </div>
        </div>

        {/* Right Panel */}
        <div className="space-y-4">
          <div className="flex gap-1 rounded-xl border border-stone-200 bg-white p-1">
            {(
              [
                ['content', 'Textes & Mise en page'],
                ['colors', 'Couleurs (66)'],
                ['media', 'Photos & Logo'],
              ] as const
            ).map(([id, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setActiveTab(id)}
                className={`min-h-[40px] flex-1 rounded-lg text-xs font-bold transition ${
                  activeTab === id
                    ? 'bg-[#0F0E12] text-[#F2CE7A]'
                    : 'text-stone-600 hover:bg-stone-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {activeTab === 'content' && (
            <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-4">
              {/* Quick Format Switcher including Square 1:1 */}
              <div className="space-y-1.5 border-b border-stone-100 pb-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Format de la carte (bascule rapide)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {QUICK_FORMATS.map((fmt) => (
                    <button
                      key={fmt.key}
                      type="button"
                      onClick={() => {
                        if (fmt.key === project.formatKey) return;
                        commit(reflowProjectToFormat(project, fmt.key));
                      }}
                      className={`min-h-[32px] rounded-md border px-2.5 text-xs font-semibold transition ${
                        project.formatKey === fmt.key
                          ? 'border-[#0F0E12] bg-[#0F0E12] text-[#F2CE7A]'
                          : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-stone-400'
                      }`}
                    >
                      {fmt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Haute Papeterie Finish Switcher */}
              <div className="space-y-1.5 border-b border-stone-100 pb-3">
                <div className="text-[11px] font-bold uppercase tracking-wider text-stone-500">
                  Finition Haute Papeterie
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {LUXURY_STYLES.map((lux) => {
                    const active = (project.palette.luxuryStyle || 'none') === lux.id;
                    return (
                      <button
                        key={lux.id}
                        type="button"
                        onClick={() => {
                          const nextPalette: DesignPalette = {
                            ...project.palette,
                            luxuryStyle: lux.id as LuxuryStyleId,
                            ornamentColor:
                              lux.id === 'wax_seal_ribbon' &&
                              project.palette.luxuryStyle !== 'wax_seal_ribbon'
                                ? lux.signaturePalette.ornamentColor
                                : project.palette.ornamentColor || project.palette.accent,
                          };
                          commit({ ...project, palette: nextPalette });
                        }}
                        className={`min-h-[30px] rounded-md border px-2 text-[11px] font-semibold transition ${
                          active
                            ? 'border-[#0F0E12] bg-[#0F0E12] text-[#F2CE7A]'
                            : 'border-stone-200 bg-stone-50 text-stone-700 hover:border-amber-400'
                        }`}
                      >
                        {lux.label[lang]}
                      </button>
                    );
                  })}
                </div>

                {(project.palette.luxuryStyle || 'none') !== 'none' && (
                  <div className="pt-2 space-y-1.5">
                    <div className="flex items-center justify-between text-[11px] font-semibold text-stone-600">
                      <span>Couleur du sceau / ruban / ornements</span>
                      <span className="font-mono text-[10px] uppercase text-stone-500">
                        {project.palette.ornamentColor || project.palette.accent}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {[
                        { label: 'Bordeaux', hex: '#6F1426' },
                        { label: 'Or impérial', hex: '#C9A461' },
                        { label: 'Ivoire', hex: '#EAE1D2' },
                        { label: 'Émeraude', hex: '#0F4C3A' },
                        { label: 'Terracotta', hex: '#A9492C' },
                        { label: 'Bleu nuit', hex: '#1A2B4C' },
                        { label: 'Prune', hex: '#51234E' },
                        { label: 'Noir encre', hex: '#1E2430' },
                      ].map((sw) => {
                        const currentHex = (
                          project.palette.ornamentColor ||
                          project.palette.accent ||
                          ''
                        ).toLowerCase();
                        const isSelected = currentHex === sw.hex.toLowerCase();
                        return (
                          <button
                            key={sw.hex}
                            type="button"
                            title={sw.label}
                            aria-label={sw.label}
                            onClick={() =>
                              commit({
                                ...project,
                                palette: {
                                  ...project.palette,
                                  ornamentColor: sw.hex,
                                  borderColor:
                                    project.palette.luxuryStyle === 'wax_seal_ribbon'
                                      ? project.palette.borderColor
                                      : sw.hex,
                                },
                              })
                            }
                            className={`h-6 w-6 rounded-full border transition ${
                              isSelected
                                ? 'scale-110 border-[#0F0E12] ring-2 ring-amber-400/70'
                                : 'border-stone-300 hover:scale-105'
                            }`}
                            style={{ backgroundColor: sw.hex }}
                          />
                        );
                      })}
                      <label
                        title="Couleur personnalisée"
                        className="ml-1 inline-flex h-7 items-center gap-1 rounded-md border border-stone-300 bg-white px-2 text-[10px] font-semibold text-stone-700 cursor-pointer hover:border-stone-500"
                      >
                        <input
                          type="color"
                          value={
                            /^#[0-9a-fA-F]{6}$/.test(
                              project.palette.ornamentColor || project.palette.accent || ''
                            )
                              ? project.palette.ornamentColor || project.palette.accent
                              : '#6F1426'
                          }
                          onChange={(e) =>
                            commit({
                              ...project,
                              palette: {
                                ...project.palette,
                                ornamentColor: e.target.value,
                                borderColor:
                                  project.palette.luxuryStyle === 'wax_seal_ribbon'
                                    ? project.palette.borderColor
                                    : e.target.value,
                              },
                            })
                          }
                          className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
                        />
                        Libre
                      </label>
                    </div>
                  </div>
                )}
              </div>

              <div className="flex flex-wrap gap-1.5">
                {project.elements
                  .filter((e) => e.kind === 'text')
                  .map((el) => (
                    <button
                      key={el.id}
                      type="button"
                      onClick={() => setSelectedId(el.id)}
                      className={`min-h-[34px] rounded border px-2.5 text-xs font-medium ${
                        selectedId === el.id
                          ? 'border-[#0F0E12] bg-[#0F0E12] text-white'
                          : 'border-stone-200 bg-[#FAF8F5] text-stone-700'
                      }`}
                    >
                      {el.label}
                    </button>
                  ))}
              </div>

              {selectedEl && selectedEl.kind === 'text' ? (
                <div className="space-y-3">
                  <textarea
                    rows={2}
                    value={selectedEl.text || ''}
                    onChange={(e) => updateElement(selectedEl.id, { text: e.target.value })}
                    className="w-full rounded-lg border border-stone-300 p-2.5 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      value={selectedEl.fontFamily}
                      onChange={(e) =>
                        updateElement(selectedEl.id, {
                          fontFamily: e.target.value as FontFamilyName,
                        })
                      }
                      className="min-h-[40px] rounded-lg border border-stone-300 px-2 text-xs"
                    >
                      {FONTS.map((f) => (
                        <option key={f} value={f}>
                          {f}
                        </option>
                      ))}
                    </select>
                    <input
                      type="color"
                      value={selectedEl.color}
                      onChange={(e) => updateElement(selectedEl.id, { color: e.target.value })}
                      className="h-10 w-full cursor-pointer rounded-lg border border-stone-300 bg-white p-0.5"
                    />
                  </div>
                  <label className="block text-xs font-medium text-stone-700">
                    Taille : {selectedEl.fontSizePt} pt
                    <input
                      type="range"
                      min={7}
                      max={40}
                      value={selectedEl.fontSizePt}
                      onChange={(e) =>
                        updateElement(selectedEl.id, { fontSizePt: Number(e.target.value) })
                      }
                      className="mt-1 w-full accent-amber-500"
                    />
                  </label>
                  <div className="flex gap-2">
                    {(['left', 'center', 'right'] as const).map((a) => (
                      <button
                        key={a}
                        type="button"
                        onClick={() => updateElement(selectedEl.id, { align: a })}
                        className={`min-h-[36px] flex-1 rounded border text-xs font-semibold ${
                          selectedEl.align === a
                            ? 'border-[#0F0E12] bg-[#0F0E12] text-white'
                            : 'border-stone-200 bg-white'
                        }`}
                      >
                        {a === 'left' ? 'Gauche' : a === 'center' ? 'Centre' : 'Droite'}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <p className="text-xs text-stone-500">Sélectionnez un bloc texte à modifier.</p>
              )}
            </div>
          )}

          {activeTab === 'colors' && (
            <ColorStudioPanel
              palette={project.palette}
              onChangePalette={handlePaletteChange}
              isPro={isPro}
              lang={lang}
              favoriteIds={favoritePaletteIds}
              recentIds={recentPaletteIds}
              onToggleFavorite={onToggleFavoritePalette}
              uploadedImageDataUrl={uploadedImageDataUrl}
              cmykPreview={cmykPreview}
              onToggleCmyk={() => setCmykPreview((v) => !v)}
              ecoBwPreview={ecoBwPreview}
              onToggleEcoBw={() => setEcoBwPreview((v) => !v)}
              onRequestPro={onRequestPro}
            />
          )}

          {activeTab === 'media' && (
            <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-4">
              <div className="grid grid-cols-2 gap-2">
                <label className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-stone-400 bg-stone-50 text-xs font-semibold text-stone-800 hover:bg-stone-100">
                  <ImagePlus className="h-4 w-4" />
                  Ajouter photo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImageUpload(e, 'photo')}
                  />
                </label>
                <label className="flex min-h-[46px] cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-stone-400 bg-stone-50 text-xs font-semibold text-stone-800 hover:bg-stone-100">
                  <ImagePlus className="h-4 w-4" />
                  Ajouter logo
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => void handleImageUpload(e, 'logo')}
                  />
                </label>
              </div>

              {/* Automatic gorgeous photo & logo placement */}
              {project.elements.some((el) => el.kind === 'image' && el.imageUrl) && (
                <div className="space-y-2 rounded-xl border border-stone-200 bg-[#FAF8F5] p-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="text-[11px] font-bold text-[#0F0E12]">
                      Placement automatique photo &amp; logo
                    </div>
                    <button
                      type="button"
                      onClick={() => handleApplyMediaLayout('auto')}
                      className="text-[10px] font-bold text-amber-800 underline underline-offset-2 hover:text-amber-950"
                    >
                      Rééquilibrer
                    </button>
                  </div>
                  <div className="grid grid-cols-3 gap-1.5">
                    {MEDIA_LAYOUT_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        title={opt.description}
                        onClick={() => handleApplyMediaLayout(opt.id)}
                        className={`min-h-[34px] rounded-lg border px-2 text-[11px] font-semibold transition ${
                          activeMediaLayout === opt.id
                            ? 'border-[#0F0E12] bg-[#0F0E12] text-[#F2CE7A]'
                            : 'border-stone-200 bg-white text-stone-700 hover:bg-stone-50'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Event Elegance & Attire Assistant */}
              <div className="space-y-2.5 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="font-bold text-[#0F0E12]">
                    Assistant Élégance & Tenue · {eventProfile.label[lang]}
                  </div>
                  <button
                    type="button"
                    disabled={stylingLoading}
                    onClick={() => void handleRunPhotoStylingAi()}
                    className="inline-flex min-h-[34px] items-center gap-1.5 rounded-lg bg-[#0F0E12] px-3 text-[11px] font-bold text-[#F2CE7A] hover:bg-stone-800 disabled:opacity-60"
                  >
                    <Sparkles className="h-3.5 w-3.5" />
                    {stylingLoading ? 'Analyse...' : 'Retouche & Tenue (IA)'}
                  </button>
                </div>
                <p className="text-stone-700">
                  <strong>Style vestimentaire :</strong> {eventProfile.attireSummary}.
                </p>
                <p className="text-stone-600">{eventProfile.eleganceTips[0]}</p>

                {stylingError && (
                  <div className="rounded-lg border border-rose-200 bg-rose-50 px-2.5 py-1.5 text-rose-700">
                    {stylingError}
                  </div>
                )}

                {stylingAdvice && (
                  <div className="space-y-2 rounded-lg border border-emerald-200 bg-white p-2.5">
                    {stylingAdvice.retouchSummary && (
                      <div className="text-emerald-900">
                        <strong>Retouche :</strong> {stylingAdvice.retouchSummary}
                      </div>
                    )}
                    {stylingAdvice.attireAdvice && (
                      <div className="text-stone-700">
                        <strong>Tenue :</strong> {stylingAdvice.attireAdvice}
                      </div>
                    )}
                    <div className="flex flex-wrap gap-2 pt-1">
                      {stylingAdvice.dressCodeLine && (
                        <button
                          type="button"
                          onClick={() => upsertDressCodeElement(stylingAdvice.dressCodeLine)}
                          className="rounded-md bg-emerald-700 px-2.5 py-1 text-[11px] font-bold text-white"
                        >
                          Ajouter « {stylingAdvice.dressCodeLine} »
                        </button>
                      )}
                      {stylingAdvice.matchedPalette && (
                        <button
                          type="button"
                          onClick={() => handlePaletteChange(stylingAdvice.matchedPalette!, false)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-stone-300 bg-stone-50 px-2.5 py-1 text-[11px] font-bold text-stone-800"
                        >
                          <span
                            className="h-3 w-3 rounded-full border border-stone-300"
                            style={{ backgroundColor: stylingAdvice.matchedPalette.background }}
                          />
                          Assortir la carte à la tenue
                        </button>
                      )}
                      {stylingAdvice.recommendedLayout && (
                        <button
                          type="button"
                          onClick={() => handleApplyMediaLayout(stylingAdvice.recommendedLayout!)}
                          className="rounded-md border border-amber-300 bg-amber-50 px-2.5 py-1 text-[11px] font-bold text-amber-950"
                        >
                          Appliquer le placement conseillé
                        </button>
                      )}
                    </div>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => upsertDressCodeElement(eventProfile.dressCodeLine)}
                  className="rounded-md border border-amber-300 bg-white px-2.5 py-1.5 text-[11px] font-semibold text-amber-950 hover:bg-amber-100"
                >
                  + Ajouter la mention : « {eventProfile.dressCodeLine} »
                </button>
              </div>

              {/* Select any existing image easily */}
              {project.elements.some((el) => el.kind === 'image') && (
                <div className="flex flex-wrap gap-1.5">
                  {project.elements
                    .filter((el) => el.kind === 'image')
                    .map((el) => (
                      <button
                        key={el.id}
                        type="button"
                        onClick={() => setSelectedId(el.id)}
                        className={`min-h-[32px] rounded-md border px-2.5 text-xs font-semibold ${
                          selectedId === el.id
                            ? 'border-[#0F0E12] bg-[#0F0E12] text-white'
                            : 'border-stone-200 bg-stone-50 text-stone-700'
                        }`}
                      >
                        {el.label}
                      </button>
                    ))}
                </div>
              )}

              {selectedEl && selectedEl.kind === 'image' && (() => {
                const ps = selectedEl.photoSettings ?? { ...eventProfile.settings };
                return (
                  <div className="space-y-3 border-t border-stone-200 pt-3">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span>Retouche photo ({selectedEl.label})</span>
                      <button
                        type="button"
                        onClick={() => {
                          commit({
                            ...project,
                            elements: project.elements.filter((el) => el.id !== selectedEl.id),
                          });
                          setSelectedId(null);
                        }}
                        className="inline-flex items-center gap-1 text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        Retirer
                      </button>
                    </div>

                    {/* Frame shapes */}
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-stone-600">Cadre élégant</div>
                      <div className="flex flex-wrap gap-1.5">
                        {FRAME_OPTIONS.map((fr) => (
                          <button
                            key={fr.id}
                            type="button"
                            onClick={() => updateSelectedPhotoSettings({ frame: fr.id })}
                            className={`rounded border px-2.5 py-1 text-xs font-medium ${
                              ps.frame === fr.id
                                ? 'border-[#0F0E12] bg-[#0F0E12] text-[#F2CE7A]'
                                : 'border-stone-200 bg-white text-stone-700'
                            }`}
                          >
                            {fr.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Elegance presets */}
                    <div className="space-y-1">
                      <div className="text-[11px] font-semibold text-stone-600">
                        Préréglages élégance (recommandé : {eventProfile.presetName})
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {PHOTO_RETOUCH_PRESET_LABELS.map((pr) => (
                          <button
                            key={pr.id}
                            type="button"
                            onClick={() =>
                              updateSelectedPhotoSettings({
                                preset: pr.id,
                                ...pr.defaults,
                              })
                            }
                            className={`rounded border px-2.5 py-1 text-xs font-medium ${
                              ps.preset === pr.id
                                ? 'border-[#0F0E12] bg-[#0F0E12] text-white'
                                : pr.id === eventProfile.retouchPreset
                                  ? 'border-amber-400 bg-amber-50 text-amber-950'
                                  : 'border-stone-200 bg-white text-stone-700'
                            }`}
                          >
                            {pr.label}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Precision Retouch Sliders */}
                    <div className="grid grid-cols-2 gap-x-3 gap-y-2 pt-1 text-[11px] font-medium text-stone-700">
                      <label>
                        Luminosité ({ps.brightness}%)
                        <input
                          type="range"
                          min={80}
                          max={125}
                          value={ps.brightness}
                          onChange={(e) =>
                            updateSelectedPhotoSettings({ brightness: Number(e.target.value) })
                          }
                          className="mt-0.5 w-full accent-amber-500"
                        />
                      </label>
                      <label>
                        Contraste ({ps.contrast}%)
                        <input
                          type="range"
                          min={80}
                          max={130}
                          value={ps.contrast}
                          onChange={(e) =>
                            updateSelectedPhotoSettings({ contrast: Number(e.target.value) })
                          }
                          className="mt-0.5 w-full accent-amber-500"
                        />
                      </label>
                      <label>
                        Éclat couleurs ({ps.saturation}%)
                        <input
                          type="range"
                          min={0}
                          max={140}
                          value={ps.saturation}
                          onChange={(e) =>
                            updateSelectedPhotoSettings({ saturation: Number(e.target.value) })
                          }
                          className="mt-0.5 w-full accent-amber-500"
                        />
                      </label>
                      <label>
                        Chaleur dorée ({ps.warmth})
                        <input
                          type="range"
                          min={0}
                          max={30}
                          value={ps.warmth}
                          onChange={(e) =>
                            updateSelectedPhotoSettings({ warmth: Number(e.target.value) })
                          }
                          className="mt-0.5 w-full accent-amber-500"
                        />
                      </label>
                      <label>
                        Douceur / Halo ({ps.softGlow ?? 0})
                        <input
                          type="range"
                          min={0}
                          max={28}
                          value={ps.softGlow ?? 0}
                          onChange={(e) =>
                            updateSelectedPhotoSettings({ softGlow: Number(e.target.value) })
                          }
                          className="mt-0.5 w-full accent-amber-500"
                        />
                      </label>
                      <label>
                        Vignettage ({ps.vignette})
                        <input
                          type="range"
                          min={0}
                          max={40}
                          value={ps.vignette}
                          onChange={(e) =>
                            updateSelectedPhotoSettings({ vignette: Number(e.target.value) })
                          }
                          className="mt-0.5 w-full accent-amber-500"
                        />
                      </label>
                      <label>
                        Cadrage visage ({ps.objectPositionY ?? 22}%)
                        <input
                          type="range"
                          min={0}
                          max={60}
                          value={ps.objectPositionY ?? 22}
                          onChange={(e) =>
                            updateSelectedPhotoSettings({ objectPositionY: Number(e.target.value) })
                          }
                          className="mt-0.5 w-full accent-amber-500"
                        />
                      </label>
                      <label>
                        Zoom ({(ps.zoom ?? 1).toFixed(2)}×)
                        <input
                          type="range"
                          min={100}
                          max={150}
                          value={Math.round((ps.zoom ?? 1) * 100)}
                          onChange={(e) =>
                            updateSelectedPhotoSettings({ zoom: Number(e.target.value) / 100 })
                          }
                          className="mt-0.5 w-full accent-amber-500"
                        />
                      </label>
                    </div>

                    <label className="block text-xs font-medium text-stone-700">
                      Largeur sur la carte : {Math.round(selectedEl.widthPct)}%
                      <input
                        type="range"
                        min={10}
                        max={80}
                        value={selectedEl.widthPct}
                        onChange={(e) =>
                          updateElement(selectedEl.id, { widthPct: Number(e.target.value) })
                        }
                        className="mt-1 w-full accent-amber-500"
                      />
                    </label>

                    <label className="flex items-center gap-2 text-xs text-stone-700">
                      <input
                        type="checkbox"
                        checked={ps.frameBorder !== false}
                        onChange={(e) =>
                          updateSelectedPhotoSettings({ frameBorder: e.target.checked })
                        }
                        className="rounded accent-amber-500"
                      />
                      Afficher la bordure assortie autour de la photo
                    </label>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
