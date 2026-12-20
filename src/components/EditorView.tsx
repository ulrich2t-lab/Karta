import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ImagePlus,
  Redo2,
  Save,
  Trash2,
  Undo2,
  CheckCircle2,
} from 'lucide-react';
import type {
  DesignElement,
  DesignPalette,
  DesignProject,
  FontFamilyName,
  MeasureUnit,
  PhotoRetouchPreset,
  UiLanguage,
} from '../types/karta.ts';
import { formatDimensionLabel } from '../data/formats.ts';
import { compressImageFor300Dpi } from '../utils/canvasRenderer.ts';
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
  'Bricolage Grotesque',
  'Plus Jakarta Sans',
  'Amiri',
  'Noto Sans Arabic',
  'JetBrains Mono',
];

const RETOUCH_PRESETS: Array<{ id: PhotoRetouchPreset; label: string }> = [
  { id: 'auto', label: 'Auto' },
  { id: 'portrait', label: 'Portrait' },
  { id: 'golden', label: 'Doré' },
  { id: 'vivid', label: 'Vif' },
  { id: 'soft_pastel', label: 'Doux' },
  { id: 'bw_cinema', label: 'N&B' },
  { id: 'original', label: 'Original' },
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
  const containerRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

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
    const newEl: DesignElement = {
      id: `img_${role}_${Date.now()}`,
      kind: 'image',
      label: role === 'logo' ? 'Logo' : 'Photo',
      role,
      imageUrl: dataUrl,
      imageWidthPx: widthPx,
      imageHeightPx: heightPx,
      photoSettings: {
        preset: 'auto',
        brightness: 100,
        contrast: 100,
        saturation: 100,
        warmth: 0,
        vignette: 0,
        frame: role === 'logo' ? 'rounded' : 'circle',
        frameBorder: role === 'photo',
      },
      xPct: role === 'logo' ? 42 : 34,
      yPct: role === 'logo' ? 7 : 18,
      widthPct: role === 'logo' ? 16 : 32,
      fontSizePt: 10,
      fontFamily: 'Plus Jakarta Sans',
      color: project.palette.textPrimary,
      align: 'center',
      fontWeight: '400',
    };
    commit({ ...project, elements: [...project.elements, newEl] });
    setSelectedId(newEl.id);
    setActiveTab('media');
    e.target.value = '';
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
            className={project.type === 'ticket' ? 'w-full max-w-[560px]' : 'w-full max-w-[380px]'}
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

              {selectedEl && selectedEl.kind === 'image' && (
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
                  <div className="flex flex-wrap gap-1.5">
                    {RETOUCH_PRESETS.map((pr) => (
                      <button
                        key={pr.id}
                        type="button"
                        onClick={() =>
                          updateElement(selectedEl.id, {
                            photoSettings: {
                              ...(selectedEl.photoSettings || {
                                preset: 'auto',
                                brightness: 100,
                                contrast: 100,
                                saturation: 100,
                                warmth: 0,
                                vignette: 0,
                                frame: 'circle',
                              }),
                              preset: pr.id,
                            },
                          })
                        }
                        className={`rounded border px-2.5 py-1 text-xs font-medium ${
                          selectedEl.photoSettings?.preset === pr.id
                            ? 'border-[#0F0E12] bg-[#0F0E12] text-white'
                            : 'border-stone-200 bg-white'
                        }`}
                      >
                        {pr.label}
                      </button>
                    ))}
                  </div>
                  <label className="block text-xs font-medium text-stone-700">
                    Largeur : {Math.round(selectedEl.widthPct)}%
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
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
