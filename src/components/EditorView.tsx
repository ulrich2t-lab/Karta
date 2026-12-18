import React, { useState } from 'react';
import {
  AlertTriangle,
  Check,
  Crown,
  Download,
  ImagePlus,
  Plus,
  Redo2,
  Save,
  Share2,
  Trash2,
  Undo2,
} from 'lucide-react';
import type {
  DesignElement,
  DesignProject,
  FontFamilyName,
  PhotoFrameShape,
} from '../types/fetecarte.ts';
import { STANDARD_PALETTES } from '../data/templates.ts';
import {
  compressImageFor300Dpi,
  exportProjectBlob,
} from '../utils/canvasRenderer.ts';
import { downloadBlob, shareImageOnWhatsApp } from '../utils/shareUtils.ts';
import { DesignPreviewCard } from './DesignPreviewCard.tsx';

interface EditorViewProps {
  project: DesignProject;
  onSaveProject: (project: DesignProject) => Promise<void>;
  onOpenStudio: () => void;
  onBackToCatalog: () => void;
}

const FONT_OPTIONS: FontFamilyName[] = [
  'Playfair Display',
  'Bricolage Grotesque',
  'Plus Jakarta Sans',
  'Amiri',
  'JetBrains Mono',
];

export const EditorView: React.FC<EditorViewProps> = ({
  project: initialProject,
  onSaveProject,
  onOpenStudio,
  onBackToCatalog,
}) => {
  const [history, setHistory] = useState<DesignProject[]>([initialProject]);
  const [historyIndex, setHistoryIndex] = useState(0);
  const current = history[historyIndex];

  const [selectedId, setSelectedId] = useState<string | null>(
    current.elements[0]?.id ?? null
  );
  const [dpiWarning, setDpiWarning] = useState<string | null>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  const selectedEl = current.elements.find((el) => el.id === selectedId) ?? null;

  const commitChange = (next: DesignProject) => {
    const updated = { ...next, updatedAt: new Date().toISOString() };
    const nextHistory = history.slice(0, historyIndex + 1);
    nextHistory.push(updated);
    if (nextHistory.length > 35) nextHistory.shift();
    setHistory(nextHistory);
    setHistoryIndex(nextHistory.length - 1);
  };

  const canUndo = historyIndex > 0;
  const canRedo = historyIndex < history.length - 1;

  const handleUndo = () => {
    if (canUndo) setHistoryIndex(historyIndex - 1);
  };

  const handleRedo = () => {
    if (canRedo) setHistoryIndex(historyIndex + 1);
  };

  const updateElement = (id: string, patch: Partial<DesignElement>) => {
    commitChange({
      ...current,
      elements: current.elements.map((el) =>
        el.id === id ? { ...el, ...patch } : el
      ),
    });
  };

  const handleAddText = () => {
    const newEl: DesignElement = {
      id: `txt_${Date.now().toString(36)}`,
      kind: 'text',
      label: 'Nouveau texte',
      text: 'Votre texte ici',
      xPct: 14,
      yPct: 52,
      widthPct: 72,
      fontSizePt: 13,
      fontFamily: 'Plus Jakarta Sans',
      color: current.palette.textPrimary,
      align: 'center',
      fontWeight: '600',
    };
    commitChange({
      ...current,
      elements: [...current.elements, newEl],
    });
    setSelectedId(newEl.id);
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setDpiWarning(null);
    try {
      const res = await compressImageFor300Dpi(file, 900);
      if (res.lowResWarning) setDpiWarning(res.lowResWarning);
      const newImg: DesignElement = {
        id: `img_${Date.now().toString(36)}`,
        kind: 'image',
        label: file.name.slice(0, 24),
        imageUrl: res.dataUrl,
        imageWidthPx: res.widthPx,
        imageHeightPx: res.heightPx,
        photoSettings: {
          preset: 'auto',
          brightness: 100,
          contrast: 100,
          saturation: 100,
          warmth: 0,
          vignette: 0,
          frame: 'rounded',
          frameBorder: true,
        },
        xPct: 34,
        yPct: 18,
        widthPct: 32,
        fontSizePt: 12,
        fontFamily: 'Plus Jakarta Sans',
        color: current.palette.textPrimary,
        align: 'center',
        fontWeight: '400',
      };
      commitChange({
        ...current,
        elements: [...current.elements, newImg],
      });
      setSelectedId(newImg.id);
    } catch (err) {
      setDpiWarning(
        err instanceof Error ? err.message : 'Erreur chargement image.'
      );
    }
    e.target.value = '';
  };

  const handleDeleteSelected = () => {
    if (!selectedId) return;
    const remaining = current.elements.filter((el) => el.id !== selectedId);
    commitChange({ ...current, elements: remaining });
    setSelectedId(remaining[0]?.id ?? null);
  };

  const handleExport = async (format: 'png' | 'jpg') => {
    setExporting(true);
    setStatusMsg(null);
    try {
      await onSaveProject(current);
      const { blob, filename } = await exportProjectBlob(current, {
        format,
        watermark: true, // Standard gratuit : petit filigrane « FêteCarte »
      });
      downloadBlob(blob, filename);
      setStatusMsg(`Export ${format.toUpperCase()} téléchargé avec succès.`);
    } catch (err) {
      setStatusMsg(
        err instanceof Error ? err.message : 'Erreur lors de l’export.'
      );
    } finally {
      setExporting(false);
    }
  };

  const handleWhatsAppShare = async () => {
    setExporting(true);
    try {
      await onSaveProject(current);
      const { blob, filename } = await exportProjectBlob(current, {
        format: 'whatsapp_jpg',
        watermark: true,
      });
      const mode = await shareImageOnWhatsApp({
        blob,
        filename,
        title: current.title,
        message: `Voici notre invitation « ${current.title} » réalisée sur FêteCarte !`,
      });
      setStatusMsg(
        mode === 'web_share'
          ? 'Partage ouvert vers WhatsApp.'
          : 'Image téléchargée et lien WhatsApp ouvert.'
      );
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="space-y-6 pb-12">
      {/* BARRE HAUTE ÉDITEUR */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-stone-200 bg-white px-4 py-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onBackToCatalog}
            className="rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 hover:bg-stone-50 min-h-[40px]"
          >
            ← Modèles
          </button>
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#B45309]">
              Éditeur libre (Standard)
            </p>
            <input
              type="text"
              value={current.title}
              onChange={(e) => commitChange({ ...current, title: e.target.value })}
              className="font-display text-sm sm:text-base font-bold text-stone-900 bg-transparent border-b border-transparent focus:border-stone-300 outline-none"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleUndo}
            disabled={!canUndo}
            title="Annuler"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 disabled:opacity-40 min-h-[40px]"
          >
            <Undo2 className="w-4 h-4" />
            <span className="hidden sm:inline">Annuler</span>
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={!canRedo}
            title="Refaire"
            className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-3 py-2 text-xs font-semibold text-stone-700 disabled:opacity-40 min-h-[40px]"
          >
            <Redo2 className="w-4 h-4" />
            <span className="hidden sm:inline">Refaire</span>
          </button>
          <button
            type="button"
            onClick={async () => {
              await onSaveProject(current);
              setStatusMsg('Création sauvegardée dans « Mes créations ».');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-stone-100 px-3 py-2 text-xs font-semibold text-stone-800 hover:bg-stone-200 min-h-[40px]"
          >
            <Save className="w-4 h-4" />
            Enregistrer
          </button>
        </div>
      </div>

      {dpiWarning && (
        <div className="rounded-xl border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900 flex items-start gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
          <span>{dpiWarning}</span>
        </div>
      )}

      {statusMsg && (
        <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs font-semibold text-emerald-900 flex items-center gap-2">
          <Check className="w-4 h-4 text-emerald-700" />
          <span>{statusMsg}</span>
        </div>
      )}

      {/* ZONE PRINCIPALE : SCÈNE VISUELLE + PANNEAU OUTILS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-7 rounded-2xl border border-stone-200 bg-atelier-stage p-5 sm:p-8 flex flex-col items-center justify-center gap-4">
          <p className="text-[11px] font-medium text-stone-500">
            Touchez un texte ou une photo pour la modifier · Glissez pour déplacer
          </p>
          <DesignPreviewCard
            title={current.title}
            type={current.type}
            formatKey={current.formatKey}
            widthCm={current.widthCm}
            heightCm={current.heightCm}
            palette={current.palette}
            elements={current.elements}
            language={current.language}
            watermark
            interactive
            selectedElementId={selectedId}
            onSelectElement={setSelectedId}
            onMoveElement={(id, xPct, yPct) => updateElement(id, { xPct, yPct })}
            maxWidthPx={current.type === 'ticket' ? 460 : 340}
          />
          <p className="text-[11px] text-stone-500">
            Export Standard : PNG / JPG avec petit filigrane « FêteCarte ».
          </p>
        </div>

        {/* PANNEAU CONTRÔLES */}
        <div className="lg:col-span-5 space-y-5">
          {/* AJOUTER ÉLÉMENT & PALETTE */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-4">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={handleAddText}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50 min-h-[44px]"
              >
                <Plus className="w-4 h-4" />
                Ajouter un texte
              </button>
              <label className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50 cursor-pointer min-h-[44px]">
                <ImagePlus className="w-4 h-4" />
                Photo / Logo
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleUploadImage}
                  className="hidden"
                />
              </label>
            </div>

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-stone-500 mb-2">
                Palette de couleurs
              </p>
              <div className="grid grid-cols-4 gap-2">
                {STANDARD_PALETTES.map((pal) => (
                  <button
                    key={pal.id}
                    type="button"
                    onClick={() => commitChange({ ...current, palette: pal })}
                    title={pal.name}
                    className={`rounded-xl border p-2 text-left transition-all ${
                      current.palette.id === pal.id
                        ? 'border-[#1F1863] ring-2 ring-[#1F1863]/25'
                        : 'border-stone-200'
                    }`}
                  >
                    <div className="flex items-center gap-1">
                      <span
                        className="h-4 w-4 rounded-full border border-stone-300"
                        style={{ backgroundColor: pal.background }}
                      />
                      <span
                        className="h-4 w-4 rounded-full border border-stone-300"
                        style={{ backgroundColor: pal.accent }}
                      />
                    </div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* INSPECTEUR ÉLÉMENT SÉLECTIONNÉ */}
          {selectedEl && (
            <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-[#1F1863]">
                  Élément : {selectedEl.label}
                </p>
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-red-600 hover:underline"
                >
                  <Trash2 className="w-3.5 h-3.5" /> Supprimer
                </button>
              </div>

              {selectedEl.kind === 'text' ? (
                <>
                  <textarea
                    rows={3}
                    value={selectedEl.text ?? ''}
                    onChange={(e) =>
                      updateElement(selectedEl.id, { text: e.target.value })
                    }
                    className="w-full rounded-xl border border-stone-300 p-2.5 text-sm text-stone-900"
                  />

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[11px] font-semibold text-stone-500">
                        Police
                      </label>
                      <select
                        value={selectedEl.fontFamily}
                        onChange={(e) =>
                          updateElement(selectedEl.id, {
                            fontFamily: e.target.value as FontFamilyName,
                          })
                        }
                        className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-2 text-xs"
                      >
                        {FONT_OPTIONS.map((f) => (
                          <option key={f} value={f}>
                            {f}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="text-[11px] font-semibold text-stone-500">
                        Taille ({selectedEl.fontSizePt} pt)
                      </label>
                      <input
                        type="range"
                        min={8}
                        max={40}
                        value={selectedEl.fontSizePt}
                        onChange={(e) =>
                          updateElement(selectedEl.id, {
                            fontSizePt: Number(e.target.value),
                          })
                        }
                        className="mt-2 w-full accent-[#1F1863]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2 items-center">
                    <div>
                      <label className="text-[11px] font-semibold text-stone-500 block">
                        Couleur du texte
                      </label>
                      <input
                        type="color"
                        value={selectedEl.color}
                        onChange={(e) =>
                          updateElement(selectedEl.id, { color: e.target.value })
                        }
                        className="mt-1 h-9 w-full rounded border border-stone-300 cursor-pointer"
                      />
                    </div>
                    <div>
                      <label className="text-[11px] font-semibold text-stone-500 block">
                        Alignement
                      </label>
                      <div className="mt-1 grid grid-cols-3 gap-1">
                        {(['left', 'center', 'right'] as const).map((al) => (
                          <button
                            key={al}
                            type="button"
                            onClick={() => updateElement(selectedEl.id, { align: al })}
                            className={`rounded-lg border py-1.5 text-[11px] font-semibold ${
                              selectedEl.align === al
                                ? 'border-[#1F1863] bg-indigo-50 text-[#1F1863]'
                                : 'border-stone-200 text-stone-600'
                            }`}
                          >
                            {al === 'left' ? 'G' : al === 'center' ? 'C' : 'D'}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                </>
              ) : (
                <div className="space-y-3">
                  <div>
                    <label className="text-[11px] font-semibold text-stone-500">
                      Cadre de la photo
                    </label>
                    <select
                      value={selectedEl.photoSettings?.frame ?? 'rounded'}
                      onChange={(e) =>
                        updateElement(selectedEl.id, {
                          photoSettings: {
                            ...(selectedEl.photoSettings ?? {
                              preset: 'auto',
                              brightness: 100,
                              contrast: 100,
                              saturation: 100,
                              warmth: 0,
                              vignette: 0,
                              frame: 'rounded',
                            }),
                            frame: e.target.value as PhotoFrameShape,
                          },
                        })
                      }
                      className="mt-1 w-full rounded-lg border border-stone-300 px-2.5 py-2 text-xs"
                    >
                      <option value="rounded">Coins arrondis</option>
                      <option value="circle">Médaillon rond</option>
                      <option value="arch">Arche royale</option>
                      <option value="rect">Rectangle droit</option>
                    </select>
                  </div>
                </div>
              )}

              <div>
                <label className="text-[11px] font-semibold text-stone-500">
                  Largeur du bloc ({Math.round(selectedEl.widthPct)}%)
                </label>
                <input
                  type="range"
                  min={15}
                  max={90}
                  value={selectedEl.widthPct}
                  onChange={(e) =>
                    updateElement(selectedEl.id, {
                      widthPct: Number(e.target.value),
                    })
                  }
                  className="w-full accent-[#1F1863]"
                />
              </div>
            </div>
          )}

          {/* EXPORTS STANDARD */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-2.5">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-500">
              Télécharger & Partager (Standard)
            </p>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExport('png')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-stone-900 py-2.5 text-xs font-bold text-white hover:bg-stone-800 disabled:opacity-50 min-h-[44px]"
              >
                <Download className="w-4 h-4" />
                PNG
              </button>
              <button
                type="button"
                disabled={exporting}
                onClick={() => handleExport('jpg')}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-stone-300 py-2.5 text-xs font-bold text-stone-800 hover:bg-stone-50 disabled:opacity-50 min-h-[44px]"
              >
                <Download className="w-4 h-4" />
                JPG
              </button>
            </div>
            <button
              type="button"
              disabled={exporting}
              onClick={handleWhatsAppShare}
              className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-50 min-h-[44px]"
            >
              <Share2 className="w-4 h-4" />
              Envoyer sur WhatsApp
            </button>
          </div>

          {/* VITRINE PRO */}
          <div className="rounded-2xl bg-[#1F1863] text-white p-4 space-y-2">
            <p className="text-xs font-bold uppercase tracking-wider text-amber-300 flex items-center gap-1.5">
              <Crown className="w-3.5 h-3.5" /> Passer à FêteCarte Studio Pro
            </p>
            <p className="text-xs text-indigo-100 leading-relaxed">
              Zéro retouche manuelle, zéro filigrane, PDF 300 DPI avec traits de coupe, pack complet ZIP et invitations personnalisées jusqu’à 200+ invités.
            </p>
            <button
              type="button"
              onClick={onOpenStudio}
              className="w-full rounded-xl bg-amber-500 py-2.5 text-xs font-bold text-stone-950 hover:bg-amber-400 min-h-[40px]"
            >
              Essayer le Studio Pro
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
