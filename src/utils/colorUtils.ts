import type { DesignPalette, MetallicFoilId } from '../types/karta.ts';
import { getMetallicFoilSpec } from '../data/palettes.ts';

export interface HslColor {
  h: number; // 0-360
  s: number; // 0-100
  l: number; // 0-100
}

function clamp(n: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, n));
}

export function normalizeHex(input: string, fallback = '#0D0C10'): string {
  const clean = input.trim().replace(/^#/, '');
  if (/^[0-9a-fA-F]{3}$/.test(clean)) {
    return `#${clean[0]}${clean[0]}${clean[1]}${clean[1]}${clean[2]}${clean[2]}`.toUpperCase();
  }
  if (/^[0-9a-fA-F]{6}$/.test(clean)) {
    return `#${clean}`.toUpperCase();
  }
  return fallback;
}

export function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const norm = normalizeHex(hex).slice(1);
  return {
    r: parseInt(norm.slice(0, 2), 16),
    g: parseInt(norm.slice(2, 4), 16),
    b: parseInt(norm.slice(4, 6), 16),
  };
}

export function rgbToHex(r: number, g: number, b: number): string {
  const toHex = (v: number) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0');
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}

export function hexToHsl(hex: string): HslColor {
  const { r: rRaw, g: gRaw, b: bRaw } = hexToRgb(hex);
  const r = rRaw / 255;
  const g = gRaw / 255;
  const b = bRaw / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      default:
        h = (r - g) / d + 4;
    }
    h /= 6;
  }
  return { h: Math.round(h * 360), s: Math.round(s * 100), l: Math.round(l * 100) };
}

export function hslToHex(h: number, s: number, l: number): string {
  const hNorm = (((h % 360) + 360) % 360) / 360;
  const sNorm = clamp(s, 0, 100) / 100;
  const lNorm = clamp(l, 0, 100) / 100;

  if (sNorm === 0) {
    const val = Math.round(lNorm * 255);
    return rgbToHex(val, val, val);
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = lNorm < 0.5 ? lNorm * (1 + sNorm) : lNorm + sNorm - lNorm * sNorm;
  const p = 2 * lNorm - q;
  return rgbToHex(
    hue2rgb(p, q, hNorm + 1 / 3) * 255,
    hue2rgb(p, q, hNorm) * 255,
    hue2rgb(p, q, hNorm - 1 / 3) * 255
  );
}

export function relativeLuminance(hex: string): number {
  const { r, g, b } = hexToRgb(hex);
  const chan = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * chan[0] + 0.7152 * chan[1] + 0.0722 * chan[2];
}

export function contrastRatio(hexA: string, hexB: string): number {
  const l1 = relativeLuminance(hexA);
  const l2 = relativeLuminance(hexB);
  const lighter = Math.max(l1, l2);
  const darker = Math.min(l1, l2);
  return (lighter + 0.05) / (darker + 0.05);
}

export function suggestHighContrastText(bgHex: string): {
  textPrimary: string;
  textSecondary: string;
} {
  const bgLum = relativeLuminance(bgHex);
  if (bgLum < 0.42) {
    return { textPrimary: '#FAF5E8', textSecondary: '#D8CEBC' };
  }
  return { textPrimary: '#1A161F', textSecondary: '#585060' };
}

export function isVividRgbColor(hex: string): boolean {
  const hsl = hexToHsl(hex);
  return hsl.s >= 82 && hsl.l >= 35 && hsl.l <= 72;
}

export function paletteHasVividWarning(palette: DesignPalette): boolean {
  return (
    isVividRgbColor(palette.background) ||
    isVividRgbColor(palette.accent) ||
    (palette.gradient?.enabled
      ? palette.gradient.colors.some((c) => isVividRgbColor(c))
      : false)
  );
}

export interface HarmonySuggestion {
  id: string;
  label: string;
  background: string;
  accent: string;
  textPrimary: string;
  textSecondary: string;
}

export function generateHarmonies(baseHex: string): HarmonySuggestion[] {
  const { h, s, l } = hexToHsl(normalizeHex(baseHex, '#B8893A'));
  const safeS = clamp(s, 28, 78);

  const compAccent = hslToHex(h + 180, safeS, clamp(l, 42, 68));
  const darkBg = hslToHex(h, clamp(s, 22, 58), 14);
  const lightBg = hslToHex(h, clamp(s * 0.35, 8, 28), 96);
  const analogAccent = hslToHex(h + 32, safeS, clamp(l, 42, 64));
  const triadAccent = hslToHex(h + 120, clamp(safeS, 32, 72), clamp(l, 44, 65));
  const monoBg = hslToHex(h, clamp(s * 0.45, 16, 42), 22);
  const monoAccent = hslToHex(h, clamp(safeS, 28, 65), 76);

  return [
    {
      id: 'complementary',
      label: 'Complémentaire',
      background: darkBg,
      accent: compAccent,
      ...suggestHighContrastText(darkBg),
    },
    {
      id: 'analogous',
      label: 'Analogue',
      background: lightBg,
      accent: analogAccent,
      ...suggestHighContrastText(lightBg),
    },
    {
      id: 'triad',
      label: 'Triade',
      background: lightBg,
      accent: triadAccent,
      ...suggestHighContrastText(lightBg),
    },
    {
      id: 'monochrome',
      label: 'Monochrome',
      background: monoBg,
      accent: monoAccent,
      ...suggestHighContrastText(monoBg),
    },
    {
      id: 'gold_pairing',
      label: 'Accord doré',
      background: hslToHex(h, clamp(s, 30, 62), 18),
      accent: '#E1B862',
      textPrimary: '#FAF5E8',
      textSecondary: '#D6CCB8',
    },
  ];
}

export interface PaletteLocks {
  background?: boolean;
  accent?: boolean;
  text?: boolean;
}

export function randomizePaletteWithLocks(
  current: DesignPalette,
  locks: PaletteLocks
): DesignPalette {
  const baseHue = Math.floor(Math.random() * 360);
  const isDark = Math.random() > 0.48;
  const bg = locks.background
    ? current.background
    : isDark
    ? hslToHex(baseHue, 32 + Math.floor(Math.random() * 34), 11 + Math.floor(Math.random() * 14))
    : hslToHex(baseHue, 16 + Math.floor(Math.random() * 22), 93 + Math.floor(Math.random() * 5));

  const accentHue = (baseHue + (Math.random() > 0.5 ? 42 : 165)) % 360;
  const accent = locks.accent
    ? current.accent
    : isDark
    ? hslToHex(accentHue, 58 + Math.floor(Math.random() * 22), 62 + Math.floor(Math.random() * 16))
    : hslToHex(accentHue, 48 + Math.floor(Math.random() * 28), 32 + Math.floor(Math.random() * 16));

  const textSuggestion = suggestHighContrastText(bg);
  return {
    ...current,
    id: `custom_${Date.now()}`,
    name: 'Palette surprise',
    background: bg,
    accent,
    borderColor: accent,
    ornamentColor: accent,
    stubColor: accent,
    textPrimary: locks.text ? current.textPrimary : textSuggestion.textPrimary,
    textSecondary: locks.text ? current.textSecondary : textSuggestion.textSecondary,
    gradient: undefined,
  };
}

export async function extractDominantColors(dataUrl: string, count = 4): Promise<string[]> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) return resolve([]);
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);
        const buckets = new Map<string, { count: number; r: number; g: number; b: number }>();
        for (let i = 0; i < data.length; i += 4) {
          const a = data[i + 3];
          if (a < 180) continue;
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const key = `${Math.floor(r / 32)}_${Math.floor(g / 32)}_${Math.floor(b / 32)}`;
          const entry = buckets.get(key) ?? { count: 0, r: 0, g: 0, b: 0 };
          entry.count += 1;
          entry.r += r;
          entry.g += g;
          entry.b += b;
          buckets.set(key, entry);
        }
        const sorted = Array.from(buckets.values())
          .sort((a, b) => b.count - a.count)
          .slice(0, count)
          .map((e) => rgbToHex(e.r / e.count, e.g / e.count, e.b / e.count));
        resolve(sorted);
      } catch {
        resolve([]);
      }
    };
    img.onerror = () => resolve([]);
    img.src = dataUrl;
  });
}

export function buildBackgroundCss(palette: DesignPalette): string {
  if (palette.gradient?.enabled && palette.gradient.colors.length >= 2) {
    const angle = palette.gradient.angleDeg ?? 145;
    return `linear-gradient(${angle}deg, ${palette.gradient.colors.join(', ')})`;
  }
  return palette.background;
}

export function buildMetallicGradientCss(foilId: MetallicFoilId | undefined): string | null {
  if (!foilId || foilId === 'none') return null;
  const spec = getMetallicFoilSpec(foilId);
  return `linear-gradient(125deg, ${spec.stops[0]} 0%, ${spec.stops[1]} 48%, ${spec.stops[2]} 100%)`;
}
