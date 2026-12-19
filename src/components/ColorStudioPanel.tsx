import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Check,
  Lock,
  Pipette,
  Shuffle,
  Sparkles,
  Star,
  Unlock,
  Wand2,
} from 'lucide-react';
import type {
  DesignPalette,
  MetallicFoilId,
  PaletteFamily,
  PaletteMood,
  UiLanguage,
} from '../types/karta.ts';
import {
  GRADIENT_PRESETS,
  METALLIC_FOILS,
  PALETTE_FAMILY_LABELS,
  PALETTE_MOOD_LABELS,
  PALETTES,
} from '../data/palettes.ts';
import {
  contrastRatio,
  extractDominantColors,
  generateHarmonies,
  hexToHsl,
  hslToHex,
  normalizeHex,
  paletteHasVividWarning,
  randomizePaletteWithLocks,
  suggestHighContrastText,
  type PaletteLocks,
} from '../utils/colorUtils.ts';

type ColorTarget = 'background' | 'textPrimary' | 'textSecondary' | 'borderColor' | 'ornamentColor' | 'stubColor';

interface ColorStudioPanelProps {
  palette: DesignPalette;
  onChangePalette: (next: DesignPalette, recordRecent?: boolean) => void;
  isPro: boolean;
  lang: UiLanguage;
  favoriteIds: string[];
  recentIds: string[];
  onToggleFavorite: (id: string) => void;
  uploadedImageDataUrl?: string;
  cmykPreview: boolean;
  onToggleCmyk: () => void;
  ecoBwPreview: boolean;
  onToggleEcoBw: () => void;
  onRequestPro?: () => void;
}

const TARGET_LABELS: Record<ColorTarget, string> = {
  background: 'Fond',
  textPrimary: 'Titre',
  textSecondary: 'Texte',
  borderColor: 'Bordure',
  ornamentColor: 'Ornements',
  stubColor: 'Souche',
};

export const ColorStudioPanel: React.FC<ColorStudioPanelProps> = ({
  palette,
  onChangePalette,
  isPro,
  lang,
  favoriteIds,
  recentIds,
  onToggleFavorite,
  uploadedImageDataUrl,
  cmykPreview,
  onToggleCmyk,
  ecoBwPreview,
  onToggleEcoBw,
  onRequestPro,
}) => {
  const [tab, setTab] = useState<'palettes' | 'picker' | 'effects' | 'harmonies'>('palettes');
  const [familyFilter, setFamilyFilter] = useState<PaletteFamily | 'all' | 'favorites'>('all');
  const [moodFilter, setMoodFilter] = useState<PaletteMood | 'all'>('all');
  const [target, setTarget] = useState<ColorTarget>('background');
  const [locks, setLocks] = useState<PaletteLocks>({});
  const [extracted, setExtracted] = useState<string[]>([]);
  const [extracting, setExtracting] = useState(false);

  const visiblePalettes = useMemo(() => {
    return PALETTES.filter((p) => {
      if (familyFilter === 'favorites') return favoriteIds.includes(p.id);
      if (familyFilter !== 'all' && p.family !== familyFilter) return false;
      if (moodFilter !== 'all' && !p.moods.includes(moodFilter)) return false;
      return true;
    });
  }, [familyFilter, moodFilter, favoriteIds]);

  const recentPalettes = useMemo(
    () =>
      recentIds
        .map((id) => PALETTES.find((p) => p.id === id))
        .filter((p): p is DesignPalette => Boolean(p))
        .slice(0, 6),
    [recentIds]
  );

  const activeHex = useMemo(() => {
    if (target === 'borderColor') return palette.borderColor || palette.accent;
    if (target === 'ornamentColor') return palette.ornamentColor || palette.accent;
    if (target === 'stubColor') return palette.stubColor || palette.accent;
    return palette[target] || palette.background;
  }, [palette, target]);

  const hsl = useMemo(() => hexToHsl(activeHex), [activeHex]);
  const titleContrast = useMemo(
    () => contrastRatio(palette.textPrimary, palette.background),
    [palette.textPrimary, palette.background]
  );
  const vividWarning = useMemo(() => paletteHasVividWarning(palette), [palette]);
  const harmonies = useMemo(() => generateHarmonies(palette.accent), [palette.accent]);

  const applyHexToTarget = (rawHex: string) => {
    const hex = normalizeHex(rawHex, activeHex);
    const next: DesignPalette = {
      ...palette,
      [target]: hex,
      ...(target === 'borderColor' ? { accent: hex } : {}),
    };
    if (target === 'background') {
      next.gradient = undefined;
    }
    onChangePalette(next, false);
  };

  const handleEyeDropper = async () => {
    const w = window as unknown as {
      EyeDropper?: new () => { open: () => Promise<{ sRGBHex: string }> };
    };
    if (!w.EyeDropper) return;
    try {
      const result = await new w.EyeDropper().open();
      if (result?.sRGBHex) applyHexToTarget(result.sRGBHex);
    } catch {
      // cancelled
    }
  };

  const handleExtractFromPhoto = async () => {
    if (!uploadedImageDataUrl) return;
    if (!isPro) {
      onRequestPro?.();
      return;
    }
    setExtracting(true);
    const colors = await extractDominantColors(uploadedImageDataUrl, 5);
    setExtracted(colors);
    setExtracting(false);
  };

  const applyFoil = (foil: MetallicFoilId) => {
    if (!isPro && foil !== 'none' && foil !== 'gold') {
      onRequestPro?.();
      return;
    }
    onChangePalette({ ...palette, metallicFoil: foil }, false);
  };

  const toggleAutoContrast = () => {
    const suggested = suggestHighContrastText(palette.background);
    onChangePalette({ ...palette, ...suggested }, false);
  };

  return (
    <div className="space-y-4 rounded-xl border border-stone-200 bg-white p-3 sm:p-4">
      {/* Mode Tabs */}
      <div className="flex flex-wrap items-center gap-1 border-b border-stone-200 pb-2">
        {(
          [
            ['palettes', 'Palettes (66)'],
            ['picker', 'Sélecteur libre'],
            ['effects', 'Métal & Dégradés'],
            ['harmonies', 'Harmonies'],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`min-h-[38px] rounded-md px-3 text-xs font-semibold transition ${
              tab === id
                ? 'bg-[#0F0E12] text-[#F2CE7A]'
                : 'text-stone-600 hover:bg-stone-100'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Print Preview & Readability Strip */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-stone-50 px-3 py-2 text-xs">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleCmyk}
            className={`rounded border px-2.5 py-1 font-medium transition ${
              cmykPreview
                ? 'border-amber-600 bg-amber-50 text-amber-900'
                : 'border-stone-200 bg-white text-stone-700'
            }`}
          >
            {cmykPreview ? 'Aperçu imprimé CMJN' : 'RVB écran'}
          </button>
          <button
            type="button"
            onClick={onToggleEcoBw}
            className={`rounded border px-2.5 py-1 font-medium transition ${
              ecoBwPreview
                ? 'border-[#0F0E12] bg-[#0F0E12] text-white'
                : 'border-stone-200 bg-white text-stone-700'
            }`}
          >
            Éco N&B
          </button>
        </div>

        <div className="flex items-center gap-2 tabular-nums">
          <span
            className={`font-semibold ${
              titleContrast >= 4.5
                ? 'text-emerald-700'
                : titleContrast >= 3
                  ? 'text-amber-700'
                  : 'text-rose-700'
            }`}
          >
            Contraste {titleContrast.toFixed(1)}:1
          </span>
          {titleContrast < 4.5 && (
            <button
              type="button"
              onClick={toggleAutoContrast}
              className="rounded bg-[#0F0E12] px-2 py-0.5 text-[11px] font-semibold text-white"
            >
              Corriger
            </button>
          )}
        </div>
      </div>

      {vividWarning && (
        <div className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
          <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            Couleur très vive détectée : elle peut paraître légèrement plus douce à l’impression (CMJN).
          </span>
        </div>
      )}

      {/* TAB 1: PALETTES */}
      {tab === 'palettes' && (
        <div className="space-y-3">
          {/* Surprise + Locks */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => onChangePalette(randomizePaletteWithLocks(palette, locks), true)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-md bg-amber-500 px-3 text-xs font-bold text-[#0F0E12] transition hover:bg-amber-400"
            >
              <Shuffle className="h-3.5 w-3.5" />
              Surprends-moi
            </button>
            <div className="flex items-center gap-1.5 text-[11px]">
              {(['background', 'accent', 'text'] as const).map((key) => {
                const locked = Boolean(locks[key]);
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLocks((prev) => ({ ...prev, [key]: !prev[key] }))}
                    className={`inline-flex items-center gap-1 rounded border px-2 py-1 ${
                      locked
                        ? 'border-[#0F0E12] bg-[#0F0E12] text-white'
                        : 'border-stone-200 bg-white text-stone-600'
                    }`}
                  >
                    {locked ? <Lock className="h-3 w-3" /> : <Unlock className="h-3 w-3" />}
                    {key === 'background' ? 'Fond' : key === 'accent' ? 'Accent' : 'Texte'}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Recent palettes */}
          {recentPalettes.length > 0 && (
            <div className="space-y-1">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                Récents
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recentPalettes.map((rp) => (
                  <button
                    key={rp.id}
                    type="button"
                    onClick={() => onChangePalette(rp, true)}
                    className="flex items-center gap-1 rounded border border-stone-200 bg-white px-2 py-1 text-[11px] hover:border-stone-400"
                  >
                    <span className="h-3 w-3 rounded-full border border-black/10" style={{ background: rp.background }} />
                    <span className="h-3 w-3 rounded-full border border-black/10" style={{ background: rp.accent }} />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Family & Mood Filters */}
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <select
              value={familyFilter}
              onChange={(e) => setFamilyFilter(e.target.value as PaletteFamily | 'all' | 'favorites')}
              className="min-h-[38px] rounded-md border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-800"
            >
              <option value="all">Toutes les familles (14)</option>
              <option value="favorites">Favoris ({favoriteIds.length})</option>
              {(Object.keys(PALETTE_FAMILY_LABELS) as PaletteFamily[]).map((fam) => (
                <option key={fam} value={fam}>
                  {PALETTE_FAMILY_LABELS[fam][lang]}
                </option>
              ))}
            </select>
            <select
              value={moodFilter}
              onChange={(e) => setMoodFilter(e.target.value as PaletteMood | 'all')}
              className="min-h-[38px] rounded-md border border-stone-200 bg-white px-2.5 text-xs font-medium text-stone-800"
            >
              <option value="all">Toutes les ambiances</option>
              {(Object.keys(PALETTE_MOOD_LABELS) as PaletteMood[]).map((m) => (
                <option key={m} value={m}>
                  {PALETTE_MOOD_LABELS[m][lang]}
                </option>
              ))}
            </select>
          </div>

          {/* Swatch Grid */}
          <div className="grid max-h-[260px] grid-cols-2 gap-2 overflow-y-auto pr-1 sm:grid-cols-3">
            {visiblePalettes.map((p) => {
              const lockedByPlan = p.tier === 'pro' && !isPro;
              const isSelected = palette.id === p.id;
              const isFav = favoriteIds.includes(p.id);
              return (
                <div
                  key={p.id}
                  onMouseEnter={() => {
                    if (!lockedByPlan && window.innerWidth > 900) {
                      onChangePalette(p, false);
                    }
                  }}
                  className={`relative flex flex-col gap-1.5 rounded-lg border p-2 transition ${
                    isSelected
                      ? 'border-amber-500 bg-amber-50/40 ring-1 ring-amber-400'
                      : 'border-stone-200 bg-white hover:border-stone-400'
                  }`}
                >
                  <button
                    type="button"
                    onClick={() => {
                      if (lockedByPlan) {
                        onRequestPro?.();
                        return;
                      }
                      onChangePalette(p, true);
                    }}
                    className="flex flex-col gap-1.5 text-left"
                  >
                    <div className="flex h-7 w-full overflow-hidden rounded border border-black/10">
                      <span className="flex-1" style={{ background: p.background }} />
                      <span className="w-5" style={{ background: p.accent }} />
                      <span className="w-4" style={{ background: p.textPrimary }} />
                    </div>
                    <div className="flex items-center justify-between gap-1">
                      <span className="truncate text-[11px] font-semibold text-stone-800">
                        {p.name}
                      </span>
                      {lockedByPlan ? (
                        <Lock className="h-3 w-3 shrink-0 text-amber-600" />
                      ) : isSelected ? (
                        <Check className="h-3 w-3 shrink-0 text-emerald-700" />
                      ) : null}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label="Favori"
                    onClick={() => onToggleFavorite(p.id)}
                    className="absolute top-1.5 right-1.5 rounded bg-white/85 p-0.5 text-stone-500 hover:text-amber-500"
                  >
                    <Star className={`h-3 w-3 ${isFav ? 'fill-amber-400 text-amber-500' : ''}`} />
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* TAB 2: FREE PICKER & PER-ELEMENT TARGETS */}
      {tab === 'picker' && (
        <div className="space-y-3">
          <div className="flex flex-wrap gap-1.5">
            {(Object.keys(TARGET_LABELS) as ColorTarget[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setTarget(k)}
                className={`min-h-[34px] rounded border px-2.5 text-xs font-semibold ${
                  target === k
                    ? 'border-[#0F0E12] bg-[#0F0E12] text-[#F2CE7A]'
                    : 'border-stone-200 bg-white text-stone-700'
                }`}
              >
                {TARGET_LABELS[k]}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <input
              type="color"
              value={normalizeHex(activeHex)}
              onChange={(e) => applyHexToTarget(e.target.value)}
              className="h-11 w-14 cursor-pointer rounded border border-stone-300 bg-white p-0.5"
            />
            <input
              type="text"
              value={activeHex}
              onChange={(e) => applyHexToTarget(e.target.value)}
              className="h-11 w-28 rounded-md border border-stone-300 px-2.5 font-mono text-xs font-semibold uppercase"
              placeholder="#0D0C10"
            />
            <button
              type="button"
              onClick={handleEyeDropper}
              className="inline-flex h-11 items-center gap-1.5 rounded-md border border-stone-300 bg-stone-50 px-3 text-xs font-semibold text-stone-800 hover:bg-stone-100"
            >
              <Pipette className="h-3.5 w-3.5" />
              Pipette
            </button>
          </div>

          {/* HSL Sliders */}
          <div className="space-y-2 rounded-lg bg-stone-50 p-3 text-xs">
            <label className="block">
              <div className="mb-1 flex justify-between font-medium text-stone-700">
                <span>Teinte (H)</span>
                <span className="tabular-nums">{hsl.h}°</span>
              </div>
              <input
                type="range"
                min={0}
                max={360}
                value={hsl.h}
                onChange={(e) => applyHexToTarget(hslToHex(Number(e.target.value), hsl.s, hsl.l))}
                className="w-full accent-amber-500"
              />
            </label>
            <label className="block">
              <div className="mb-1 flex justify-between font-medium text-stone-700">
                <span>Saturation (S)</span>
                <span className="tabular-nums">{hsl.s}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={hsl.s}
                onChange={(e) => applyHexToTarget(hslToHex(hsl.h, Number(e.target.value), hsl.l))}
                className="w-full accent-amber-500"
              />
            </label>
            <label className="block">
              <div className="mb-1 flex justify-between font-medium text-stone-700">
                <span>Luminosité (L)</span>
                <span className="tabular-nums">{hsl.l}%</span>
              </div>
              <input
                type="range"
                min={0}
                max={100}
                value={hsl.l}
                onChange={(e) => applyHexToTarget(hslToHex(hsl.h, hsl.s, Number(e.target.value)))}
                className="w-full accent-amber-500"
              />
            </label>
          </div>
        </div>
      )}

      {/* TAB 3: METALLIC FOILS & GRADIENTS */}
      {tab === 'effects' && (
        <div className="space-y-4">
          <div className="space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold text-stone-800">
              <span>Effets métalliques (dorure)</span>
              {!isPro && <span className="text-[11px] text-amber-700">Complet avec Pro</span>}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
              {METALLIC_FOILS.map((f) => {
                const active = (palette.metallicFoil || 'none') === f.id;
                const locked = !isPro && f.id !== 'none' && f.id !== 'gold';
                return (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => applyFoil(f.id)}
                    className={`flex min-h-[42px] items-center gap-2 rounded-lg border px-2.5 text-xs font-semibold transition ${
                      active
                        ? 'border-amber-500 bg-amber-50 text-stone-900'
                        : 'border-stone-200 bg-white text-stone-700'
                    }`}
                  >
                    <span
                      className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                      style={{
                        background:
                          f.id === 'none'
                            ? '#D6D3D1'
                            : `linear-gradient(125deg, ${f.stops[0]}, ${f.stops[1]}, ${f.stops[2]})`,
                      }}
                    />
                    <span className="truncate">{f.label[lang]}</span>
                    {locked && <Lock className="ml-auto h-3 w-3 text-amber-600" />}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="space-y-2 border-t border-stone-200 pt-3">
            <div className="flex items-center justify-between text-xs font-semibold text-stone-800">
              <span>Dégradés de fond</span>
              {palette.gradient?.enabled && (
                <button
                  type="button"
                  onClick={() => onChangePalette({ ...palette, gradient: undefined }, false)}
                  className="text-[11px] font-medium text-stone-500 underline"
                >
                  Retirer
                </button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {GRADIENT_PRESETS.map((gp) => (
                <button
                  key={gp.id}
                  type="button"
                  onClick={() => {
                    if (!isPro) {
                      onRequestPro?.();
                      return;
                    }
                    onChangePalette(
                      {
                        ...palette,
                        background: gp.colors[0],
                        gradient: { enabled: true, colors: gp.colors, angleDeg: gp.angleDeg },
                      },
                      false
                    );
                  }}
                  className="flex flex-col gap-1 rounded-md border border-stone-200 p-1.5 text-left hover:border-amber-500"
                >
                  <div
                    className="h-7 w-full rounded"
                    style={{
                      background: `linear-gradient(${gp.angleDeg}deg, ${gp.colors.join(', ')})`,
                    }}
                  />
                  <span className="truncate text-[11px] font-medium text-stone-700">
                    {gp.label}
                  </span>
                </button>
              ))}
            </div>
            {palette.gradient?.enabled && isPro && (
              <div className="flex items-center gap-3 pt-1 text-xs">
                <span className="font-medium text-stone-700">Angle :</span>
                <input
                  type="range"
                  min={0}
                  max={360}
                  value={palette.gradient.angleDeg}
                  onChange={(e) =>
                    onChangePalette(
                      {
                        ...palette,
                        gradient: {
                          ...palette.gradient!,
                          angleDeg: Number(e.target.value),
                        },
                      },
                      false
                    )
                  }
                  className="flex-1 accent-amber-500"
                />
                <span className="w-10 text-right tabular-nums">{palette.gradient.angleDeg}°</span>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: HARMONIES & PHOTO EXTRACTION */}
      {tab === 'harmonies' && (
        <div className="space-y-3">
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-stone-800">
              <Sparkles className="h-3.5 w-3.5 text-amber-600" />
              Harmonies générées autour de votre couleur d’accent
            </div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {harmonies.map((h) => (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => {
                    if (!isPro) {
                      onRequestPro?.();
                      return;
                    }
                    onChangePalette(
                      {
                        ...palette,
                        background: h.background,
                        accent: h.accent,
                        borderColor: h.accent,
                        ornamentColor: h.accent,
                        stubColor: h.accent,
                        textPrimary: h.textPrimary,
                        textSecondary: h.textSecondary,
                        gradient: undefined,
                      },
                      false
                    );
                  }}
                  className="flex items-center justify-between rounded-lg border border-stone-200 bg-white p-2 text-left hover:border-amber-500"
                >
                  <div className="flex items-center gap-2">
                    <span className="h-6 w-6 rounded border border-black/10" style={{ background: h.background }} />
                    <span className="h-6 w-6 rounded border border-black/10" style={{ background: h.accent }} />
                    <span className="text-xs font-semibold text-stone-800">{h.label}</span>
                  </div>
                  {!isPro && <Lock className="h-3 w-3 text-amber-600" />}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-stone-200 pt-3">
            <button
              type="button"
              disabled={!uploadedImageDataUrl || extracting}
              onClick={handleExtractFromPhoto}
              className="inline-flex min-h-[40px] w-full items-center justify-center gap-2 rounded-md border border-stone-300 bg-stone-50 px-3 text-xs font-semibold text-stone-800 disabled:opacity-50"
            >
              <Wand2 className="h-3.5 w-3.5" />
              {extracting
                ? 'Analyse de votre image...'
                : uploadedImageDataUrl
                  ? 'Extraire la palette depuis mon logo / photo'
                  : 'Ajoutez un logo ou une photo pour extraire ses couleurs'}
            </button>
            {extracted.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-2">
                {extracted.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() =>
                      onChangePalette(
                        {
                          ...palette,
                          accent: hex,
                          borderColor: hex,
                          ornamentColor: hex,
                        },
                        false
                      )
                    }
                    className="inline-flex items-center gap-1.5 rounded border border-stone-200 bg-white px-2.5 py-1 font-mono text-[11px]"
                  >
                    <span className="h-4 w-4 rounded-full border border-black/10" style={{ background: hex }} />
                    {hex}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
