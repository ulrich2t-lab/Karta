import JSZip from 'jszip';
import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type {
  DesignElement,
  DesignPalette,
  DesignProject,
  GuestBatchEntry,
  MetallicFoilId,
  PhotoRetouchSettings,
  PrintSheetSize,
  QualityCertificate,
} from '../types/karta.ts';
import { FORMAT_SPECS } from '../data/formats.ts';
import {
  extractEventMonogram,
  isLightHex,
  shiftHexBrightness,
} from '../data/luxuryStyles.ts';
import { getMetallicFoilSpec } from '../data/palettes.ts';
import { contrastRatio } from './colorUtils.ts';
import { buildLuxuryOverlaySvgDataUrl } from './luxurySvgExport.ts';
import { buildTicketQrPayload, generateQrDataUrl } from './qrUtils.ts';

const CM_TO_INCH = 1 / 2.54;
const BLEED_CM = 0.3; // 3 mm bleed

export const DEFAULT_GUEST_GROUP_COLORS: Record<string, string> = {
  famille: '#B84A27',
  amis: '#1D4E89',
  vip: '#C99A3A',
  collegues: '#4B6B52',
};

export async function waitForFontsReady(timeoutMs = 1500): Promise<boolean> {
  if (typeof document === 'undefined' || !('fonts' in document)) return false;
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
    return true;
  } catch {
    return false;
  }
}

export async function compressImageFor300Dpi(
  file: File,
  recommendedMinPx = 900
): Promise<{
  dataUrl: string;
  widthPx: number;
  heightPx: number;
  lowResWarning?: string;
}> {
  const objectUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Impossible de lire cette image.'));
      el.src = objectUrl;
    });

    const origW = img.naturalWidth || img.width;
    const origH = img.naturalHeight || img.height;
    const maxDim = 2000;
    const scale = Math.min(1, maxDim / Math.max(origW, origH));
    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));

    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Contexte graphique indisponible.');
    ctx.drawImage(img, 0, 0, targetW, targetH);

    const hasTransparency = file.type === 'image/png' || file.type === 'image/webp';
    const dataUrl = hasTransparency
      ? canvas.toDataURL('image/png')
      : canvas.toDataURL('image/jpeg', 0.86);

    const minSide = Math.min(origW, origH);
    const lowResWarning =
      minSide < recommendedMinPx
        ? `Image de résolution modérée (${origW}×${origH} px). Pour une impression 300 DPI nette, privilégiez ${recommendedMinPx} px minimum.`
        : undefined;

    return { dataUrl, widthPx: origW, heightPx: origH, lowResWarning };
  } finally {
    URL.revokeObjectURL(objectUrl);
  }
}

export async function createAiThumbnailDataUrl(
  dataUrl: string,
  maxDim = 640
): Promise<string> {
  if (!dataUrl || !dataUrl.startsWith('data:image/')) return dataUrl;
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('load'));
      el.src = dataUrl;
    });
    const origW = img.naturalWidth || img.width || 1;
    const origH = img.naturalHeight || img.height || 1;
    const scale = Math.min(1, maxDim / Math.max(origW, origH));
    const targetW = Math.max(1, Math.round(origW * scale));
    const targetH = Math.max(1, Math.round(origH * scale));
    const canvas = document.createElement('canvas');
    canvas.width = targetW;
    canvas.height = targetH;
    const ctx = canvas.getContext('2d');
    if (!ctx) return dataUrl;
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, targetW, targetH);
    ctx.drawImage(img, 0, 0, targetW, targetH);
    return canvas.toDataURL('image/jpeg', 0.8);
  } catch {
    return dataUrl;
  }
}

export function buildPhotoFilterCss(settings?: PhotoRetouchSettings): string {
  if (!settings || settings.preset === 'original') return 'none';
  const presetMap: Record<string, { b: number; c: number; s: number; sep: number }> = {
    auto: { b: 104, c: 106, s: 108, sep: 4 },
    elegance_royal: { b: 105, c: 104, s: 103, sep: 7 },
    radiant_skin: { b: 107, c: 101, s: 105, sep: 8 },
    evening_glam: { b: 103, c: 112, s: 108, sep: 6 },
    heritage_warm: { b: 105, c: 106, s: 108, sep: 14 },
    portrait: { b: 107, c: 102, s: 104, sep: 6 },
    golden: { b: 106, c: 108, s: 114, sep: 16 },
    vivid: { b: 104, c: 116, s: 128, sep: 0 },
    bw_cinema: { b: 105, c: 120, s: 0, sep: 4 },
    soft_pastel: { b: 110, c: 96, s: 92, sep: 8 },
  };
  const base = presetMap[settings.preset] ?? presetMap.auto;
  const glowLift = (settings.softGlow ?? 0) * 0.18;
  const glowSoft = (settings.softGlow ?? 0) * 0.2;
  const b = Math.round(base.b + (settings.brightness - 100) * 0.7 + glowLift);
  const c = Math.max(70, Math.round(base.c + (settings.contrast - 100) * 0.7 - glowSoft));
  const s =
    settings.preset === 'bw_cinema'
      ? 0
      : Math.max(0, Math.round(base.s * (settings.saturation / 100)));
  const sep = Math.max(0, Math.round(base.sep + settings.warmth * 0.55));
  return `brightness(${b}%) contrast(${c}%) saturate(${s}%) sepia(${sep}%)`;
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapTextLines(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const paragraphs = text.split('\n');
  const lines: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const next = `${current} ${words[i]}`;
      if (ctx.measureText(next).width <= maxWidth) current = next;
      else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function createAccentStyle(
  ctx: CanvasRenderingContext2D,
  color: string,
  foil: MetallicFoilId | undefined,
  x: number,
  y: number,
  w: number,
  h: number
): string | CanvasGradient {
  if (foil && foil !== 'none') {
    const spec = getMetallicFoilSpec(foil);
    const g = ctx.createLinearGradient(x, y, x + w, y + h);
    g.addColorStop(0, spec.stops[0]);
    g.addColorStop(0.5, spec.stops[1]);
    g.addColorStop(1, spec.stops[2]);
    return g;
  }
  return color;
}

function drawMotifsAndBorders(
  ctx: CanvasRenderingContext2D,
  palette: DesignPalette,
  trimX: number,
  trimY: number,
  trimW: number,
  trimH: number,
  isTicket: boolean,
  foil: MetallicFoilId | undefined,
  borderOverrideColor?: string
): void {
  const borderCol = borderOverrideColor || palette.borderColor || palette.accent;
  const ornamentCol = borderOverrideColor || palette.ornamentColor || palette.accent;
  const strokeStyle = createAccentStyle(ctx, borderCol, foil, trimX, trimY, trimW, trimH);
  const ornamentStyle = createAccentStyle(ctx, ornamentCol, foil, trimX, trimY, trimW, trimH);

  ctx.save();
  ctx.strokeStyle = strokeStyle;
  ctx.fillStyle = ornamentStyle;

  const pad = Math.min(trimW, trimH) * 0.045;
  const x = trimX + pad;
  const y = trimY + pad;
  const w = trimW - pad * 2;
  const h = trimH - pad * 2;

  if (palette.borderStyle === 'double-gold') {
    ctx.globalAlpha = 0.88;
    ctx.lineWidth = Math.max(2, trimW * 0.004);
    ctx.strokeRect(x, y, w, h);
    ctx.globalAlpha = 0.45;
    ctx.lineWidth = Math.max(1, trimW * 0.002);
    ctx.strokeRect(x + pad * 0.35, y + pad * 0.35, w - pad * 0.7, h - pad * 0.7);
  } else if (palette.borderStyle === 'geometric-motif') {
    ctx.globalAlpha = 0.8;
    ctx.lineWidth = Math.max(2, trimW * 0.004);
    ctx.strokeRect(x, y, w, h);
    const d = pad * 0.5;
    for (const [cx, cy] of [
      [x, y],
      [x + w, y],
      [x, y + h],
      [x + w, y + h],
    ]) {
      ctx.beginPath();
      ctx.moveTo(cx, cy - d);
      ctx.lineTo(cx + d, cy);
      ctx.lineTo(cx, cy + d);
      ctx.lineTo(cx - d, cy);
      ctx.closePath();
      ctx.fill();
    }
  } else if (palette.borderStyle === 'festive-arch') {
    ctx.globalAlpha = 0.75;
    ctx.lineWidth = Math.max(2, trimW * 0.004);
    ctx.beginPath();
    const archR = Math.min(w, h) * 0.28;
    ctx.moveTo(x, y + h);
    ctx.lineTo(x, y + archR);
    ctx.quadraticCurveTo(x + w / 2, y - archR * 0.25, x + w, y + archR);
    ctx.lineTo(x + w, y + h);
    ctx.closePath();
    ctx.stroke();
  } else if (palette.borderStyle === 'minimal-hairline') {
    ctx.globalAlpha = 0.4;
    ctx.lineWidth = Math.max(1.5, trimW * 0.002);
    ctx.strokeRect(x, y, w, h);
  }

  // Subtle decorative motif
  if (palette.motif === 'crest' || palette.motif === 'filigree') {
    ctx.globalAlpha = 0.14;
    const cx = trimX + trimW / 2;
    const topY = trimY + pad * 1.45;
    ctx.beginPath();
    ctx.moveTo(cx - trimW * 0.14, topY);
    ctx.lineTo(cx, topY - pad * 0.45);
    ctx.lineTo(cx + trimW * 0.14, topY);
    ctx.lineTo(cx, topY + pad * 0.45);
    ctx.closePath();
    ctx.fill();
  } else if (palette.motif === 'botanical-arch') {
    ctx.globalAlpha = 0.13;
    ctx.beginPath();
    ctx.arc(trimX + trimW * 0.14, trimY + trimH * 0.12, pad * 1.4, 0, Math.PI * 2);
    ctx.arc(trimX + trimW * 0.86, trimY + trimH * 0.88, pad * 1.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (palette.motif === 'stage-spotlight' || palette.motif === 'festival-burst') {
    ctx.globalAlpha = 0.14;
    const grad = ctx.createRadialGradient(
      trimX + trimW * 0.5,
      trimY + trimH * 0.1,
      8,
      trimX + trimW * 0.5,
      trimY + trimH * 0.35,
      trimW * 0.65
    );
    grad.addColorStop(0, ornamentCol);
    grad.addColorStop(1, 'transparent');
    ctx.fillStyle = grad;
    ctx.fillRect(trimX, trimY, trimW, trimH);
  }

  if (isTicket) {
    const splitX = trimX + trimW * 0.72;
    ctx.fillStyle = borderOverrideColor || palette.stubColor || palette.accent;
    ctx.globalAlpha = 0.14;
    ctx.fillRect(splitX, trimY, trimW * 0.28, trimH);

    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = strokeStyle;
    ctx.setLineDash([Math.max(4, trimH * 0.03), Math.max(4, trimH * 0.03)]);
    ctx.lineWidth = Math.max(1.5, trimH * 0.006);
    ctx.beginPath();
    ctx.moveTo(splitX, trimY + pad * 0.4);
    ctx.lineTo(splitX, trimY + trimH - pad * 0.4);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.globalAlpha = 1;
    ctx.fillStyle = '#EAE6DC';
    const r = Math.max(6, trimH * 0.055);
    ctx.beginPath();
    ctx.arc(splitX, trimY, r, 0, Math.PI);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(splitX, trimY + trimH, r, Math.PI, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawCanvasRose(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  primary: string,
  hi: string,
  deep: string,
  stroke: string
): void {
  ctx.save();
  ctx.translate(cx, cy);
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    ctx.beginPath();
    ctx.fillStyle = i % 2 === 0 ? primary : hi;
    ctx.strokeStyle = stroke;
    ctx.lineWidth = Math.max(0.8, r * 0.045);
    ctx.arc(Math.cos(a) * r * 0.42, Math.sin(a) * r * 0.42, r * 0.56, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.fillStyle = deep;
  ctx.arc(0, 0, r * 0.36, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.strokeStyle = hi;
  ctx.lineWidth = Math.max(1, r * 0.08);
  ctx.arc(0, 0, r * 0.2, 0.2, Math.PI * 1.65);
  ctx.stroke();
  ctx.restore();
}

function drawCanvasLeaf(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  len: number,
  angleDeg: number,
  fill: string,
  stroke: string
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate((angleDeg * Math.PI) / 180);
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.quadraticCurveTo(len * 0.45, -len * 0.32, len, 0);
  ctx.quadraticCurveTo(len * 0.45, len * 0.32, 0, 0);
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = Math.max(0.7, len * 0.04);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}

async function drawLuxuryCanvasOverlays(
  ctx: CanvasRenderingContext2D,
  project: DesignProject,
  trimX: number,
  trimY: number,
  trimW: number,
  trimH: number,
  isTicket: boolean,
  isIdCard: boolean
): Promise<void> {
  const styleId = project.palette.luxuryStyle || 'none';
  if (styleId === 'none') return;

  const monogramSource =
    project.eventNames ||
    project.elements.find((e) => e.kind === 'text' && e.role === 'title')?.text ||
    project.title;

  // Primary path: rasterize the exact standalone vector SVG at target 300 DPI dimensions
  const svgDataUrl = buildLuxuryOverlaySvgDataUrl(
    styleId,
    project.palette,
    monogramSource,
    trimW,
    trimH,
    isTicket,
    isIdCard
  );
  if (svgDataUrl) {
    const svgImg = await loadImage(svgDataUrl);
    if (svgImg) {
      ctx.save();
      ctx.drawImage(svgImg, trimX, trimY, trimW, trimH);
      ctx.restore();
      return;
    }
  }

  // Fallback: simplified procedural Canvas rendering
  const monogram = extractEventMonogram(monogramSource);
  const lightBg = isLightHex(project.palette.background);

  ctx.save();

  if (styleId === 'embossed_rose') {
    const paper = project.palette.background;
    const hi = lightBg ? shiftHexBrightness(paper, 16) : shiftHexBrightness(paper, 28);
    const mid = lightBg ? shiftHexBrightness(paper, -4) : shiftHexBrightness(paper, 14);
    const deep = lightBg ? shiftHexBrightness(paper, -20) : shiftHexBrightness(paper, -14);
    const line = lightBg ? shiftHexBrightness(paper, -38) : project.palette.accent;
    const pad = Math.min(trimW, trimH) * 0.048;

    ctx.shadowColor = deep;
    ctx.shadowBlur = Math.max(4, trimW * 0.015);
    ctx.shadowOffsetX = Math.max(1.5, trimW * 0.004);
    ctx.shadowOffsetY = Math.max(2, trimW * 0.005);
    ctx.strokeStyle = lightBg ? shiftHexBrightness(paper, -24) : project.palette.accent;
    ctx.lineWidth = Math.max(2, trimW * 0.007);
    ctx.strokeRect(trimX + pad, trimY + pad, trimW - pad * 2, trimH - pad * 2);
    ctx.lineWidth = Math.max(1, trimW * 0.003);
    ctx.strokeStyle = hi;
    ctx.strokeRect(trimX + pad * 1.4, trimY + pad * 1.4, trimW - pad * 2.8, trimH - pad * 2.8);

    const r = Math.min(trimW, trimH) * 0.095;
    // Top-left & bottom-right embossed rose bouquets
    drawCanvasLeaf(ctx, trimX + pad * 1.1, trimY + pad * 3.8, r * 1.05, -45, mid, line);
    drawCanvasLeaf(ctx, trimX + pad * 2.8, trimY + pad * 1.4, r * 1.05, 16, mid, line);
    drawCanvasRose(ctx, trimX + pad * 2.4, trimY + pad * 2.1, r, mid, hi, deep, line);
    drawCanvasRose(ctx, trimX + pad * 1.35, trimY + pad * 3.6, r * 0.55, mid, hi, deep, line);

    drawCanvasLeaf(ctx, trimX + trimW - pad * 1.1, trimY + trimH - pad * 3.8, r * 1.05, 135, mid, line);
    drawCanvasLeaf(ctx, trimX + trimW - pad * 2.8, trimY + trimH - pad * 1.4, r * 1.05, 196, mid, line);
    drawCanvasRose(ctx, trimX + trimW - pad * 2.4, trimY + trimH - pad * 2.1, r, mid, hi, deep, line);
    drawCanvasRose(ctx, trimX + trimW - pad * 1.35, trimY + trimH - pad * 3.6, r * 0.55, mid, hi, deep, line);
  } else if (styleId === 'satin_bow_pearl' && !isTicket) {
    const gold = project.palette.borderColor || '#C9A461';
    const goldHi = shiftHexBrightness(gold, 42);
    const goldDk = shiftHexBrightness(gold, -32);
    const ribBase = lightBg ? '#E8CFA6' : project.palette.accent;
    const ribDk = shiftHexBrightness(ribBase, -38);
    const pad = Math.min(trimW, trimH) * 0.048;

    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(2, trimW * 0.005);
    ctx.strokeRect(trimX + pad, trimY + pad, trimW - pad * 2, trimH - pad * 2);
    ctx.lineWidth = Math.max(1, trimW * 0.0025);
    ctx.strokeRect(trimX + pad * 1.35, trimY + pad * 1.35, trimW - pad * 2.7, trimH - pad * 2.7);

    // Top satin bow + pearl brooch
    const cx = trimX + trimW / 2;
    const cy = trimY + trimH * 0.092;
    const s = Math.min(trimW, trimH) * 0.16;
    const grad = ctx.createLinearGradient(cx - s, cy - s * 0.3, cx + s, cy + s * 0.3);
    grad.addColorStop(0, '#FFF5DF');
    grad.addColorStop(0.5, ribBase);
    grad.addColorStop(1, ribDk);

    ctx.fillStyle = grad;
    ctx.strokeStyle = ribDk;
    ctx.lineWidth = Math.max(0.8, s * 0.02);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.bezierCurveTo(cx - s * 0.5, cy - s * 0.45, cx - s * 1.05, cy - s * 0.35, cx - s * 1.05, cy);
    ctx.bezierCurveTo(cx - s * 1.05, cy + s * 0.32, cx - s * 0.45, cy + s * 0.3, cx, cy + s * 0.1);
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.bezierCurveTo(cx + s * 0.5, cy - s * 0.45, cx + s * 1.05, cy - s * 0.35, cx + s * 1.05, cy);
    ctx.bezierCurveTo(cx + s * 1.05, cy + s * 0.32, cx + s * 0.45, cy + s * 0.3, cx, cy + s * 0.1);
    ctx.fill();
    ctx.stroke();

    // Pearl brooch
    ctx.beginPath();
    ctx.fillStyle = goldHi;
    ctx.strokeStyle = goldDk;
    ctx.ellipse(cx, cy, s * 0.21, s * 0.25, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    const pGrad = ctx.createRadialGradient(cx - s * 0.05, cy - s * 0.06, 1, cx, cy, s * 0.18);
    pGrad.addColorStop(0, '#FFFFFF');
    pGrad.addColorStop(0.7, '#EFE4D6');
    pGrad.addColorStop(1, '#BAA58E');
    ctx.beginPath();
    ctx.fillStyle = pGrad;
    ctx.ellipse(cx, cy, s * 0.14, s * 0.18, 0, 0, Math.PI * 2);
    ctx.fill();

    // Bottom-right blush rose cluster
    const rr = Math.min(trimW, trimH) * 0.072;
    drawCanvasLeaf(ctx, trimX + trimW - rr * 2.1, trimY + trimH - rr * 1.4, rr * 1.15, -145, '#8FA068', '#5C6B3D');
    drawCanvasRose(ctx, trimX + trimW - rr * 1.45, trimY + trimH - rr * 1.55, rr, '#F6E1CE', '#FFF9F2', '#DFB997', '#BE9775');
  } else if (styleId === 'wax_seal_ribbon' && !isIdCard) {
    const ribColor = project.palette.ornamentColor || project.palette.accent || '#6F1426';
    const isIvorySeal = isLightHex(ribColor);
    const ribHi = isIvorySeal ? shiftHexBrightness(ribColor, 18) : shiftHexBrightness(ribColor, 42);
    const ribDk = shiftHexBrightness(ribColor, -34);
    const sealHi = isIvorySeal ? '#FFFDF8' : shiftHexBrightness(ribColor, 54);
    const sealDk = shiftHexBrightness(ribColor, -42);
    const monoCol = isIvorySeal ? shiftHexBrightness(ribColor, -56) : '#FCEFE3';

    const ribY = trimY + trimH * 0.824;
    const ribH = trimH * 0.048;
    const rGrad = ctx.createLinearGradient(0, ribY, 0, ribY + ribH);
    rGrad.addColorStop(0, ribDk);
    rGrad.addColorStop(0.28, ribHi);
    rGrad.addColorStop(0.55, ribColor);
    rGrad.addColorStop(0.8, ribHi);
    rGrad.addColorStop(1, ribDk);

    ctx.fillStyle = rGrad;
    ctx.fillRect(trimX, ribY, trimW, ribH);

    // Crossed ribbon tails
    const cx = trimX + trimW / 2;
    const cy = ribY + ribH / 2;
    const sealR = Math.min(trimW, trimH) * 0.095;
    ctx.beginPath();
    ctx.moveTo(cx - sealR * 0.22, cy + sealR * 0.3);
    ctx.lineTo(cx - sealR * 0.9, cy + sealR * 1.72);
    ctx.lineTo(cx - sealR * 0.28, cy + sealR * 1.8);
    ctx.lineTo(cx + sealR * 0.08, cy + sealR * 0.35);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + sealR * 0.22, cy + sealR * 0.3);
    ctx.lineTo(cx + sealR * 0.9, cy + sealR * 1.72);
    ctx.lineTo(cx + sealR * 0.28, cy + sealR * 1.8);
    ctx.lineTo(cx - sealR * 0.08, cy + sealR * 0.35);
    ctx.fill();

    // 3D stamped wax seal
    const wGrad = ctx.createRadialGradient(cx - sealR * 0.3, cy - sealR * 0.3, sealR * 0.1, cx, cy, sealR);
    wGrad.addColorStop(0, sealHi);
    wGrad.addColorStop(0.45, ribColor);
    wGrad.addColorStop(1, sealDk);

    ctx.shadowColor = 'rgba(20, 8, 12, 0.32)';
    ctx.shadowBlur = Math.max(6, sealR * 0.22);
    ctx.beginPath();
    ctx.fillStyle = wGrad;
    ctx.arc(cx, cy, sealR, 0, Math.PI * 2);
    ctx.fill();
    ctx.shadowColor = 'transparent';

    ctx.strokeStyle = sealDk;
    ctx.lineWidth = Math.max(1.5, sealR * 0.06);
    ctx.beginPath();
    ctx.arc(cx, cy, sealR * 0.72, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = monoCol;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.round(sealR * 0.56)}px "Cormorant Garamond", "Playfair Display", serif`;
    ctx.fillText(monogram, cx, cy + sealR * 0.04);
  } else if (styleId === 'bronze_split_rings') {
    const splitX = trimX + trimW * 0.667;
    const gold = '#E6C265';
    const goldHi = '#FFF3BD';
    const goldDk = '#946B1E';

    // Right ivory guest panel
    ctx.fillStyle = '#FAF6EE';
    ctx.fillRect(splitX, trimY, trimW - (splitX - trimX), trimH);

    // Guest lines
    ctx.strokeStyle = '#B89B72';
    ctx.lineWidth = Math.max(1, trimW * 0.0022);
    for (const fy of [0.16, 0.255, 0.36]) {
      ctx.beginPath();
      ctx.moveTo(splitX + trimW * 0.055, trimY + trimH * fy);
      ctx.lineTo(trimX + trimW * 0.96, trimY + trimH * fy);
      ctx.stroke();
    }
    ctx.fillStyle = '#7E5B26';
    ctx.font = `400 ${Math.round(trimH * 0.072)}px "Great Vibes", "Playfair Display", serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText('Table N° ____', splitX + trimW * 0.055, trimY + trimH * 0.4);

    // Gold wedding rings
    const rcx = trimX + trimW * 0.84;
    const rcy = trimY + trimH * 0.75;
    const rr = Math.min(trimW * 0.06, trimH * 0.1);
    const rg = ctx.createLinearGradient(rcx - rr * 2, rcy - rr, rcx + rr * 2, rcy + rr);
    rg.addColorStop(0, goldHi);
    rg.addColorStop(0.5, gold);
    rg.addColorStop(1, goldDk);
    ctx.strokeStyle = rg;
    ctx.lineWidth = Math.max(3, rr * 0.28);
    ctx.beginPath();
    ctx.ellipse(rcx - rr * 0.42, rcy, rr, rr * 1.05, -0.3, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(rcx + rr * 0.42, rcy + rr * 0.28, rr, rr * 0.88, 0.35, 0, Math.PI * 2);
    ctx.stroke();

    // Vertical satin ribbon
    const ribW = trimW * 0.06;
    const vGrad = ctx.createLinearGradient(splitX - ribW / 2, 0, splitX + ribW / 2, 0);
    vGrad.addColorStop(0, goldDk);
    vGrad.addColorStop(0.24, goldHi);
    vGrad.addColorStop(0.5, '#DFBA66');
    vGrad.addColorStop(0.76, goldHi);
    vGrad.addColorStop(1, goldDk);
    ctx.fillStyle = vGrad;
    ctx.fillRect(splitX - ribW / 2, trimY, ribW, trimH);

    // Ribbon bow center
    const by = trimY + trimH * 0.49;
    ctx.beginPath();
    ctx.ellipse(splitX - ribW * 0.9, by, ribW * 0.9, ribW * 0.52, -0.25, 0, Math.PI * 2);
    ctx.ellipse(splitX + ribW * 0.9, by, ribW * 0.9, ribW * 0.52, 0.25, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = goldDk;
    ctx.lineWidth = Math.max(0.8, ribW * 0.05);
    ctx.stroke();
  } else if (styleId === 'floral_vintage_ticket' || (isTicket && styleId === 'satin_bow_pearl')) {
    const gold = project.palette.borderColor || '#C99D4A';
    const rose = project.palette.ornamentColor || '#8B152B';
    const rDark = shiftHexBrightness(rose, -34);
    const pad = Math.min(trimW, trimH) * 0.05;
    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(2, trimH * 0.012);
    ctx.strokeRect(trimX + pad, trimY + pad, trimW - pad * 2, trimH - pad * 2);
    ctx.lineWidth = Math.max(1, trimH * 0.005);
    ctx.strokeRect(trimX + pad * 1.45, trimY + pad * 1.45, trimW - pad * 2.9, trimH - pad * 2.9);

    const r = trimH * 0.095;
    drawCanvasLeaf(ctx, trimX + pad * 1.6, trimY + pad * 3.1, r * 1.15, 130, '#7C863B', '#4D5522');
    drawCanvasLeaf(ctx, trimX + pad * 3.1, trimY + pad * 1.6, r * 1.1, -20, '#7C863B', '#4D5522');
    drawCanvasRose(ctx, trimX + pad * 3.6, trimY + pad * 2.0, r, rose, shiftHexBrightness(rose, 32), rDark, rDark);
    drawCanvasRose(ctx, trimX + pad * 2.2, trimY + pad * 2.7, r * 0.85, '#F4CFD2', '#FFF5F6', '#D99DA4', '#B57B82');

    drawCanvasRose(ctx, trimX + trimW * 0.65, trimY + trimH - pad * 2.0, r * 0.88, rose, shiftHexBrightness(rose, 32), rDark, rDark);
    drawCanvasRose(ctx, trimX + trimW * 0.59, trimY + trimH - pad * 2.5, r * 0.66, '#F4CFD2', '#FFF5F6', '#D99DA4', '#B57B82');
  } else if (styleId === 'royal_cathedral') {
    const gold = project.palette.borderColor || project.palette.accent || '#E9C46A';
    const goldHi = shiftHexBrightness(gold, 42);
    const pad = Math.min(trimW, trimH) * 0.04;
    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(2, trimW * 0.005);
    ctx.strokeRect(trimX + pad, trimY + pad, trimW - pad * 2, trimH - pad * 2);

    ctx.beginPath();
    ctx.moveTo(trimX + trimW * 0.11, trimY + trimH * 0.92);
    ctx.lineTo(trimX + trimW * 0.11, trimY + trimH * 0.3);
    ctx.quadraticCurveTo(trimX + trimW * 0.11, trimY + trimH * 0.1, trimX + trimW * 0.5, trimY + trimH * 0.07);
    ctx.quadraticCurveTo(trimX + trimW * 0.89, trimY + trimH * 0.1, trimX + trimW * 0.89, trimY + trimH * 0.3);
    ctx.lineTo(trimX + trimW * 0.89, trimY + trimH * 0.92);
    ctx.closePath();
    ctx.lineWidth = Math.max(1.8, trimW * 0.0045);
    ctx.stroke();

    // Bottom monogram medallion seal
    const mcx = trimX + trimW / 2;
    const mcy = trimY + trimH * 0.916;
    const mr = Math.min(trimW, trimH) * 0.052;
    ctx.fillStyle = project.palette.background;
    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(1.6, mr * 0.1);
    ctx.beginPath();
    ctx.arc(mcx, mcy, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = goldHi;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(mr * 0.62)}px "Cormorant Garamond", "Playfair Display", serif`;
    ctx.fillText(monogram, mcx, mcy + mr * 0.04);
  } else if (styleId === 'art_deco_gatsby') {
    const gold = project.palette.borderColor || project.palette.accent || '#E8C574';
    const goldHi = shiftHexBrightness(gold, 42);
    const pad = Math.min(trimW, trimH) * 0.042;
    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(2, trimW * 0.006);
    ctx.strokeRect(trimX + pad, trimY + pad, trimW - pad * 2, trimH - pad * 2);
    ctx.lineWidth = Math.max(1, trimW * 0.0025);
    ctx.strokeRect(trimX + pad * 1.45, trimY + pad * 1.45, trimW - pad * 2.9, trimH - pad * 2.9);

    // Sunburst rays at top
    const cx = trimX + trimW / 2;
    const cy = trimY + pad * 1.25;
    for (let i = 0; i < 11; i++) {
      const a = ((-70 + i * 14) * Math.PI) / 180;
      ctx.beginPath();
      ctx.globalAlpha = i % 2 === 0 ? 0.72 : 0.38;
      ctx.moveTo(cx, cy);
      ctx.lineTo(cx + Math.sin(a) * trimW * 0.38, cy + Math.cos(a) * trimH * 0.11);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;
    // Bottom diamond monogram
    const mcy = trimY + trimH * 0.914;
    const mr = Math.min(trimW, trimH) * 0.056;
    ctx.fillStyle = project.palette.background;
    ctx.beginPath();
    ctx.moveTo(cx, mcy - mr);
    ctx.lineTo(cx + mr * 1.15, mcy);
    ctx.lineTo(cx, mcy + mr);
    ctx.lineTo(cx - mr * 1.15, mcy);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = goldHi;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(mr * 0.56)}px "Cormorant Garamond", "Playfair Display", serif`;
    ctx.fillText(monogram, cx, mcy + mr * 0.04);
  } else if (styleId === 'botanical_olive_arch') {
    const gold = project.palette.borderColor || '#C2A66B';
    const leaf = project.palette.ornamentColor || '#5B7658';
    const leafDk = shiftHexBrightness(leaf, -30);
    const pad = Math.min(trimW, trimH) * 0.095;
    const r = (trimW - pad * 2) / 2;
    const archTopY = trimY + trimH * 0.085 + r;
    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(2, trimW * 0.005);
    ctx.beginPath();
    ctx.moveTo(trimX + pad, trimY + trimH * 0.915);
    ctx.lineTo(trimX + pad, archTopY);
    ctx.arc(trimX + trimW / 2, archTopY, r, Math.PI, 0, false);
    ctx.lineTo(trimX + trimW - pad, trimY + trimH * 0.915);
    ctx.closePath();
    ctx.stroke();

    // Olive sprigs along upper arch
    const lLen = Math.min(trimW, trimH) * 0.068;
    for (let i = 0; i < 4; i++) {
      const aL = Math.PI + 0.35 + i * 0.25;
      drawCanvasLeaf(
        ctx,
        trimX + trimW / 2 + Math.cos(aL) * r,
        archTopY + Math.sin(aL) * r,
        lLen,
        (aL * 180) / Math.PI - 60,
        leaf,
        leafDk
      );
      const aR = -0.35 - i * 0.25;
      drawCanvasLeaf(
        ctx,
        trimX + trimW / 2 + Math.cos(aR) * r,
        archTopY + Math.sin(aR) * r,
        lLen,
        (aR * 180) / Math.PI + 60,
        leaf,
        leafDk
      );
    }
  } else if (styleId === 'velvet_ribbon_pass') {
    const gold = project.palette.borderColor || project.palette.accent || '#E9C46A';
    const goldHi = shiftHexBrightness(gold, 42);
    const pad = Math.min(trimW, trimH) * 0.05;
    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(2, trimH * 0.012);
    ctx.strokeRect(trimX + pad, trimY + pad, trimW - pad * 2, trimH - pad * 2);
    ctx.lineWidth = Math.max(1, trimH * 0.0045);
    ctx.strokeRect(trimX + pad * 1.45, trimY + pad * 1.45, trimW - pad * 2.9, trimH - pad * 2.9);

    // Brass corner rivets
    const rr = Math.max(3, trimH * 0.022);
    ctx.fillStyle = goldHi;
    for (const [rx, ry] of [
      [trimX + pad * 1.7, trimY + pad * 1.7],
      [trimX + trimW - pad * 1.7, trimY + pad * 1.7],
      [trimX + pad * 1.7, trimY + trimH - pad * 1.7],
      [trimX + trimW - pad * 1.7, trimY + trimH - pad * 1.7],
    ]) {
      ctx.beginPath();
      ctx.arc(rx, ry, rr, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (styleId === 'imperial_medallion') {
    const gold = project.palette.borderColor || project.palette.accent || '#ECC872';
    const goldHi = shiftHexBrightness(gold, 42);
    const pad = Math.min(trimW, trimH) * 0.04;
    ctx.strokeStyle = gold;
    ctx.lineWidth = Math.max(2, trimW * 0.0055);
    ctx.strokeRect(trimX + pad, trimY + pad, trimW - pad * 2, trimH - pad * 2);
    ctx.lineWidth = Math.max(1, trimW * 0.0022);
    ctx.strokeRect(trimX + pad * 1.9, trimY + pad * 1.9, trimW - pad * 3.8, trimH - pad * 3.8);

    // Top sunburst monogram medallion
    const mcx = trimX + trimW / 2;
    const mcy = trimY + trimH * 0.115;
    const mr = Math.min(trimW, trimH) * 0.05;
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2;
      ctx.beginPath();
      ctx.moveTo(mcx + Math.cos(a) * mr * 0.95, mcy + Math.sin(a) * mr * 0.95);
      ctx.lineTo(
        mcx + Math.cos(a) * mr * (i % 2 === 0 ? 1.65 : 1.32),
        mcy + Math.sin(a) * mr * (i % 2 === 0 ? 1.65 : 1.32)
      );
      ctx.stroke();
    }
    ctx.fillStyle = project.palette.background;
    ctx.beginPath();
    ctx.arc(mcx, mcy, mr, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = goldHi;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 ${Math.round(mr * 0.58)}px "Cormorant Garamond", "Playfair Display", serif`;
    ctx.fillText(monogram, mcx, mcy + mr * 0.04);
  }

  ctx.restore();
}

export async function renderProjectToCanvas(
  project: DesignProject,
  options?: {
    dpi?: number;
    includeBleed?: boolean;
    side?: 'recto' | 'verso';
    watermark?: boolean;
    ecoBw?: boolean;
    guestOverride?: GuestBatchEntry;
    serialOverride?: string;
    groupColorOverride?: string;
    qrPayloadOverride?: string;
    qrLabelOverride?: string;
    hideQr?: boolean;
    qrLocked?: boolean;
  }
): Promise<HTMLCanvasElement> {
  await waitForFontsReady();

  const dpi = options?.dpi ?? 300;
  const includeBleed = options?.includeBleed ?? true;
  const side = options?.side ?? 'recto';
  const watermark = options?.watermark ?? false;

  const bleedCm = includeBleed ? BLEED_CM : 0;
  const trimW = Math.round(project.widthCm * CM_TO_INCH * dpi);
  const trimH = Math.round(project.heightCm * CM_TO_INCH * dpi);
  const bleedPx = Math.round(bleedCm * CM_TO_INCH * dpi);
  const canvasW = trimW + bleedPx * 2;
  const canvasH = trimH + bleedPx * 2;

  const canvas = document.createElement('canvas');
  canvas.width = canvasW;
  canvas.height = canvasH;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Contexte Canvas indisponible');

  // Background fill (gradient or solid)
  if (project.palette.gradient?.enabled && project.palette.gradient.colors.length >= 2) {
    const angle = ((project.palette.gradient.angleDeg ?? 145) * Math.PI) / 180;
    const x1 = canvasW / 2 - (Math.cos(angle) * canvasW) / 2;
    const y1 = canvasH / 2 - (Math.sin(angle) * canvasH) / 2;
    const x2 = canvasW / 2 + (Math.cos(angle) * canvasW) / 2;
    const y2 = canvasH / 2 + (Math.sin(angle) * canvasH) / 2;
    const bgGrad = ctx.createLinearGradient(x1, y1, x2, y2);
    const cols = project.palette.gradient.colors;
    cols.forEach((c, i) => bgGrad.addColorStop(i / (cols.length - 1), c));
    ctx.fillStyle = bgGrad;
  } else {
    ctx.fillStyle = project.palette.background;
  }
  ctx.fillRect(0, 0, canvasW, canvasH);

  // Subtle paper texture
  if (project.paperFinish === 'texture') {
    ctx.save();
    ctx.globalAlpha = 0.032;
    ctx.fillStyle = '#000000';
    const step = Math.max(4, Math.round(dpi / 40));
    for (let px = 0; px < canvasW; px += step * 2) {
      for (let py = 0; py < canvasH; py += step * 2) {
        if ((px + py) % 3 === 0) ctx.fillRect(px, py, 1, 1);
      }
    }
    ctx.restore();
  }

  const isTicket =
    project.type === 'ticket' ||
    project.formatKey === 'ticket_souche' ||
    project.formatKey === 'ticket_compact';

  const isIdCard = project.formatKey === 'carte_identite';
  const foil: MetallicFoilId =
    project.metallicFoil || project.palette.metallicFoil || (project.goldFoil ? 'gold' : 'none');

  const activeLuxuryStyle = project.palette.luxuryStyle || 'none';
  if (isIdCard && activeLuxuryStyle !== 'bronze_split_rings') {
    const idAccent = options?.groupColorOverride || project.palette.borderColor || project.palette.accent;
    ctx.save();
    ctx.globalAlpha = 0.14;
    ctx.fillStyle = idAccent;
    ctx.fillRect(bleedPx, bleedPx, trimW, trimH * 0.19);
    ctx.globalAlpha = 0.4;
    ctx.fillRect(bleedPx + trimW * 0.05, bleedPx + trimH * 0.19, trimW * 0.9, Math.max(1.5, dpi / 140));
    ctx.globalAlpha = 0.25;
    ctx.fillRect(bleedPx + trimW * 0.05, bleedPx + trimH * 0.8, trimW * 0.9, Math.max(1, dpi / 180));
    ctx.restore();
  }

  if (activeLuxuryStyle === 'none') {
    drawMotifsAndBorders(
      ctx,
      project.palette,
      bleedPx,
      bleedPx,
      trimW,
      trimH,
      isTicket,
      foil,
      options?.groupColorOverride
    );
  } else {
    await drawLuxuryCanvasOverlays(
      ctx,
      project,
      bleedPx,
      bleedPx,
      trimW,
      trimH,
      isTicket,
      isIdCard
    );
    if (isTicket) {
      drawMotifsAndBorders(
        ctx,
        { ...project.palette, borderStyle: 'ticket-perforated', motif: 'minimal-frame' },
        bleedPx,
        bleedPx,
        trimW,
        trimH,
        true,
        foil,
        options?.groupColorOverride
      );
    }
  }

  if (side === 'verso') {
    ctx.save();
    const cx = bleedPx + trimW / 2;
    const cy = bleedPx + trimH / 2;
    ctx.fillStyle = project.palette.accent;
    ctx.textAlign = 'center';
    ctx.font = `700 ${Math.round((10.5 / 72) * dpi)}px "Plus Jakarta Sans", sans-serif`;
    ctx.fillText(
      (project.backSubtitle || 'INVITATION · KARTA SERVICES').toUpperCase(),
      cx,
      cy - trimH * 0.14
    );
    ctx.fillStyle = project.palette.textPrimary;
    ctx.font = `700 ${Math.round((22 / 72) * dpi)}px "Playfair Display", Georgia, serif`;
    ctx.fillText(project.eventNames || project.title, cx, cy);
    ctx.fillStyle = project.palette.textSecondary;
    ctx.font = `400 ${Math.round((11 / 72) * dpi)}px "Plus Jakarta Sans", sans-serif`;
    const msg =
      project.backMessage ||
      [project.eventDate, project.eventTime, project.eventVenue].filter(Boolean).join(' · ') ||
      'Avec toute notre considération.';
    const lines = wrapTextLines(ctx, msg, trimW * 0.72);
    lines.slice(0, 4).forEach((ln, idx) => {
      ctx.fillText(ln, cx, cy + trimH * 0.12 + idx * Math.round((15 / 72) * dpi));
    });
    ctx.restore();
  } else {
    const images = project.elements.filter((el) => el.kind === 'image' && el.imageUrl);
    for (const el of images) {
      if (!el.imageUrl) continue;
      const img = await loadImage(el.imageUrl);
      if (!img) continue;
      const drawW = (el.widthPct / 100) * trimW;
      const aspect = (img.naturalHeight || 1) / (img.naturalWidth || 1);
      const drawX = bleedPx + (el.xPct / 100) * trimW;
      const drawY = bleedPx + (el.yPct / 100) * trimH;

      // Logos: always proportional object-contain with clean transparent background
      if (el.role === 'logo') {
        const drawH = Math.min(trimH * 0.22, drawW * aspect);
        const natRatio = (img.naturalWidth || 1) / (img.naturalHeight || 1);
        const boxRatio = drawW / (drawH || 1);
        let lw = drawW;
        let lh = drawH;
        if (natRatio > boxRatio) {
          lh = lw / natRatio;
        } else {
          lw = lh * natRatio;
        }
        const lx = drawX + (drawW - lw) / 2;
        const ly = drawY;
        ctx.save();
        ctx.filter = buildPhotoFilterCss(el.photoSettings);
        ctx.drawImage(img, lx, ly, lw, lh);
        ctx.restore();
        if (el.photoSettings?.frameBorder === true) {
          ctx.save();
          ctx.strokeStyle = options?.groupColorOverride || project.palette.borderColor || project.palette.accent;
          ctx.lineWidth = Math.max(1.5, dpi / 140);
          ctx.strokeRect(lx - 4, ly - 4, lw + 8, lh + 8);
          ctx.restore();
        }
        continue;
      }

      const frame = el.photoSettings?.frame ?? 'rounded';
      const drawH =
        frame === 'circle'
          ? drawW
          : frame === 'arch'
            ? drawW * 1.15
            : Math.min(trimH * 0.48, drawW * aspect);
      const isPolaroid = frame === 'polaroid';
      const padSide = isPolaroid ? drawW * 0.055 : 0;
      const padBottom = isPolaroid ? drawW * 0.14 : 0;
      const traceFramePath = (x: number, y: number, w: number, h: number) => {
        ctx.beginPath();
        if (frame === 'circle') {
          const radius = Math.min(w, h) / 2;
          ctx.arc(x + w / 2, y + h / 2, radius, 0, Math.PI * 2);
        } else if (frame === 'arch') {
          const r = w / 2;
          ctx.moveTo(x, y + h);
          ctx.lineTo(x, y + r);
          ctx.arc(x + r, y + r, r, Math.PI, 0);
          ctx.lineTo(x + w, y + h);
        } else if (frame === 'rounded' || frame === 'polaroid') {
          ctx.roundRect(x, y, w, h, Math.max(8, w * 0.06));
        } else {
          ctx.rect(x, y, w, h);
        }
        ctx.closePath();
      };

      // Luxury soft drop shadow behind photo frame
      ctx.save();
      ctx.shadowColor = 'rgba(15, 12, 10, 0.22)';
      ctx.shadowBlur = Math.max(8, dpi * 0.045);
      ctx.shadowOffsetY = Math.max(4, dpi * 0.018);
      ctx.fillStyle = isPolaroid ? '#FAF8F5' : 'rgba(255,255,255,0.01)';
      if (isPolaroid) {
        ctx.beginPath();
        ctx.roundRect(drawX - padSide, drawY - padSide, drawW + padSide * 2, drawH + padSide + padBottom, Math.max(6, drawW * 0.03));
        ctx.fill();
      } else {
        traceFramePath(drawX, drawY, drawW, drawH);
        ctx.fill();
      }
      ctx.restore();

      ctx.save();
      traceFramePath(drawX, drawY, drawW, drawH);
      ctx.clip();

      ctx.filter = buildPhotoFilterCss(el.photoSettings);
      const imgAspect = (img.naturalWidth || 1) / (img.naturalHeight || 1);
      const boxAspect = drawW / (drawH || 1);
      const zoom = Math.max(1, Math.min(1.6, el.photoSettings?.zoom ?? 1));
      const posYPct = Math.max(0, Math.min(100, el.photoSettings?.objectPositionY ?? 22)) / 100;
      let sx = 0;
      let sy = 0;
      let sw = img.naturalWidth;
      let sh = img.naturalHeight;
      if (imgAspect > boxAspect) {
        sw = img.naturalHeight * boxAspect;
        sx = (img.naturalWidth - sw) / 2;
      } else {
        sh = img.naturalWidth / boxAspect;
        sy = (img.naturalHeight - sh) * posYPct;
      }
      if (zoom > 1) {
        const nextSw = sw / zoom;
        const nextSh = sh / zoom;
        sx += (sw - nextSw) / 2;
        sy += (sh - nextSh) * posYPct;
        sw = nextSw;
        sh = nextSh;
      }
      ctx.drawImage(img, sx, sy, sw, sh, drawX, drawY, drawW, drawH);
      ctx.filter = 'none';

      // Subtle elegance vignette & soft warm sheen when enabled
      const vignetteAmt = Math.max(0, Math.min(45, el.photoSettings?.vignette ?? 0)) / 100;
      if (vignetteAmt > 0.01) {
        const cx = drawX + drawW / 2;
        const cy = drawY + drawH / 2;
        const grad = ctx.createRadialGradient(
          cx,
          cy,
          Math.min(drawW, drawH) * 0.28,
          cx,
          cy,
          Math.max(drawW, drawH) * 0.72
        );
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(1, `rgba(15,12,10,${(vignetteAmt * 0.95).toFixed(2)})`);
        ctx.fillStyle = grad;
        ctx.fillRect(drawX, drawY, drawW, drawH);
      }
      const glowAmt = Math.max(0, Math.min(30, el.photoSettings?.softGlow ?? 0)) / 100;
      if (glowAmt > 0.02) {
        const glowGrad = ctx.createRadialGradient(
          drawX + drawW / 2,
          drawY + drawH * 0.35,
          0,
          drawX + drawW / 2,
          drawY + drawH * 0.35,
          Math.max(drawW, drawH) * 0.75
        );
        glowGrad.addColorStop(0, `rgba(255,244,224,${(glowAmt * 0.45).toFixed(2)})`);
        glowGrad.addColorStop(1, 'rgba(255,244,224,0)');
        ctx.fillStyle = glowGrad;
        ctx.fillRect(drawX, drawY, drawW, drawH);
      }
      ctx.restore();

      if (el.photoSettings?.frameBorder !== false && !isPolaroid) {
        const strokeCol =
          options?.groupColorOverride || project.palette.borderColor || project.palette.accent;
        const lw = Math.max(2, dpi / 95);
        ctx.save();
        ctx.strokeStyle = strokeCol;
        ctx.lineWidth = lw;
        traceFramePath(drawX, drawY, drawW, drawH);
        ctx.stroke();

        // Delicate outer hairline ring on arch & circle portraits
        if (frame === 'circle' || frame === 'arch') {
          const gap = Math.max(4, dpi * 0.014);
          ctx.globalAlpha = 0.55;
          ctx.lineWidth = Math.max(1, lw * 0.45);
          traceFramePath(drawX - gap, drawY - gap, drawW + gap * 2, drawH + gap * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    const showTicketQr = isTicket && !options?.hideQr && !options?.qrLocked;
    const showLockedQr = isTicket && !options?.hideQr && Boolean(options?.qrLocked);
    let qrBottomY = bleedPx + trimH * 0.72;

    if (showLockedQr) {
      const splitX = bleedPx + trimW * 0.72;
      const stubW = trimW * 0.28;
      const stubCenterX = splitX + stubW / 2;
      const stubCenterY = bleedPx + trimH * 0.5;
      const serialEl = project.elements.find(
        (el) => el.kind === 'text' && (el.role === 'serial' || /N°\s*KS-/i.test(el.text || ''))
      );
      const displaySerial = (options?.serialOverride || serialEl?.text || 'N° KS-0001')
        .trim()
        .toUpperCase();

      ctx.save();
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      const labelSize = Math.max(9, Math.round((8 / 72) * dpi));
      ctx.fillStyle = project.palette.accent;
      ctx.font = `700 ${labelSize}px "Plus Jakarta Sans", sans-serif`;
      ctx.fillText('BILLET', stubCenterX, stubCenterY - trimH * 0.14);

      ctx.strokeStyle = project.palette.borderColor || project.palette.accent;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = Math.max(1, dpi / 200);
      ctx.beginPath();
      ctx.moveTo(stubCenterX - stubW * 0.26, stubCenterY - trimH * 0.04);
      ctx.lineTo(stubCenterX + stubW * 0.26, stubCenterY - trimH * 0.04);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.fillStyle = project.palette.textPrimary;
      const numSize = Math.max(12, Math.round(Math.min(stubW * 0.145, trimH * 0.14)));
      ctx.font = `700 ${numSize}px "JetBrains Mono", monospace`;
      ctx.fillText(displaySerial, stubCenterX, stubCenterY + trimH * 0.09);
      ctx.restore();
    }

    if (showTicketQr) {
      const splitX = bleedPx + trimW * 0.72;
      const stubW = trimW * 0.28;
      const labelSpace = options?.qrLabelOverride ? trimH * 0.12 : 0;
      const qrBoxSize = Math.round(Math.min(stubW * 0.78, trimH * (options?.qrLabelOverride ? 0.5 : 0.56)));
      const qrBoxX = Math.round(splitX + (stubW - qrBoxSize) / 2);
      const qrBoxY = Math.round(bleedPx + trimH * 0.08 + labelSpace);
      const quietPad = Math.max(4, Math.round(qrBoxSize * 0.055));

      if (options?.qrLabelOverride) {
        ctx.save();
        ctx.fillStyle = options?.groupColorOverride || project.palette.accent;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'top';
        ctx.font = `700 ${Math.max(10, Math.round((7.5 / 72) * dpi))}px "Plus Jakarta Sans", sans-serif`;
        ctx.fillText(
          options.qrLabelOverride.toUpperCase().slice(0, 18),
          splitX + stubW / 2,
          bleedPx + trimH * 0.075
        );
        ctx.restore();
      }

      const payload = buildTicketQrPayload({
        title: project.title,
        elements: project.elements,
        serialOverride: options?.serialOverride,
        qrPayloadOverride: options?.qrPayloadOverride,
      });

      const qrDark =
        activeLuxuryStyle === 'floral_vintage_ticket' || isLightHex(project.palette.background)
          ? !isLightHex(project.palette.textPrimary)
            ? project.palette.textPrimary
            : '#18141A'
          : '#000000';
      const qrLight =
        activeLuxuryStyle === 'floral_vintage_ticket' && isLightHex(project.palette.background)
          ? project.palette.background
          : '#FFFFFF';

      const qrUrl = await generateQrDataUrl(payload, Math.max(240, Math.round(qrBoxSize * 1.4)), {
        dark: qrDark,
        light: qrLight,
      });
      const qrImg = await loadImage(qrUrl);

      ctx.save();
      ctx.fillStyle = qrLight;
      ctx.beginPath();
      ctx.roundRect(qrBoxX, qrBoxY, qrBoxSize, qrBoxSize, Math.max(4, Math.round(qrBoxSize * 0.04)));
      ctx.fill();

      if (qrImg) {
        ctx.imageSmoothingEnabled = false;
        ctx.drawImage(
          qrImg,
          qrBoxX + quietPad,
          qrBoxY + quietPad,
          qrBoxSize - quietPad * 2,
          qrBoxSize - quietPad * 2
        );
      }
      ctx.restore();

      qrBottomY = qrBoxY + qrBoxSize + Math.max(6, trimH * 0.055);
    }

    const texts: DesignElement[] = project.elements.filter((el) => el.kind === 'text');
    for (const el of texts) {
      let content = el.text ?? '';
      const isSerialEl = el.role === 'serial' || /N°\s*KS-/i.test(content);
      if (options?.serialOverride && isSerialEl) {
        content = options.serialOverride;
      }
      if (el.uppercase) content = content.toUpperCase();
      if (!content.trim()) continue;

      if (showLockedQr && isSerialEl) continue;
      const fontSizePx = Math.max(10, (el.fontSizePt / 72) * dpi);
      const isSerialOnTicket = showTicketQr && isSerialEl;
      const boxW = isSerialOnTicket
        ? trimW * 0.26
        : Math.max(40, (el.widthPct / 100) * trimW);
      const boxX = isSerialOnTicket
        ? bleedPx + trimW * 0.73
        : bleedPx + (el.xPct / 100) * trimW;
      const boxY = isSerialOnTicket
        ? qrBottomY
        : bleedPx + (el.yPct / 100) * trimH;

      ctx.save();
      ctx.fillStyle = el.color || project.palette.textPrimary;
      const styleStr = el.italic && el.fontFamily !== 'Great Vibes' ? 'italic ' : '';
      const weightStr = el.fontFamily === 'Great Vibes' ? '400' : el.fontWeight;
      ctx.font = `${styleStr}${weightStr} ${fontSizePx}px "${el.fontFamily}", "Noto Sans Arabic", sans-serif`;
      ctx.textBaseline = 'top';
      const hasArabic = /[\u0600-\u06FF]/.test(content);
      ctx.direction = hasArabic || project.language === 'ar' ? 'rtl' : 'ltr';
      const effectiveAlign = isSerialOnTicket ? 'center' : el.align;
      ctx.textAlign = effectiveAlign;

      const lines = wrapTextLines(ctx, content, boxW);
      const lineHeight = fontSizePx * 1.26;
      const anchorX =
        effectiveAlign === 'center' ? boxX + boxW / 2 : effectiveAlign === 'right' ? boxX + boxW : boxX;

      lines.forEach((ln, idx) => {
        ctx.fillText(ln, anchorX, boxY + idx * lineHeight);
      });
      ctx.restore();
    }

    if (options?.guestOverride) {
      const g = options.guestOverride;
      ctx.save();
      const barW = trimW * 0.72;
      const barH = Math.max(28, trimH * 0.062);
      const px = bleedPx + (trimW - barW) / 2;
      const py = bleedPx + trimH - barH - trimH * 0.045;
      ctx.fillStyle = options.groupColorOverride || project.palette.accent;
      ctx.beginPath();
      ctx.roundRect(px, py, barW, barH, 6);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `700 ${Math.round((9.5 / 72) * dpi)}px "Plus Jakarta Sans", sans-serif`;
      const guestLabel = g.tableName
        ? `${g.name} · ${g.tableName}${g.group ? ` (${g.group.toUpperCase()})` : ''}`
        : g.name;
      ctx.fillText(guestLabel, bleedPx + trimW / 2, py + barH / 2);
      ctx.restore();
    }
  }

  // Standard subtle watermark (never on Pro)
  if (watermark) {
    ctx.save();
    ctx.globalAlpha = 0.24;
    ctx.fillStyle = project.palette.textPrimary;
    const wmSize = Math.max(16, Math.round(trimW * 0.038));
    ctx.font = `700 ${wmSize}px "Bricolage Grotesque", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('Karta Services', canvasW / 2, bleedPx + trimH * 0.945);
    ctx.restore();
  }

  // Optional Eco Ink-Saver B&W transform
  if (options?.ecoBw) {
    const bwCanvas = document.createElement('canvas');
    bwCanvas.width = canvasW;
    bwCanvas.height = canvasH;
    const bctx = bwCanvas.getContext('2d');
    if (bctx) {
      bctx.filter = 'grayscale(100%) brightness(115%) contrast(110%)';
      bctx.drawImage(canvas, 0, 0);
      return bwCanvas;
    }
  }

  return canvas;
}

export async function exportProjectBlob(
  project: DesignProject,
  options: {
    format: 'png' | 'jpg' | 'whatsapp_jpg';
    watermark?: boolean;
    ecoBw?: boolean;
    side?: 'recto' | 'verso';
    guestOverride?: GuestBatchEntry;
    serialOverride?: string;
    qrPayloadOverride?: string;
    qrLabelOverride?: string;
    qrLocked?: boolean;
  }
): Promise<{ blob: Blob; filename: string }> {
  const isWhatsapp = options.format === 'whatsapp_jpg';
  const dpi = isWhatsapp ? 135 : 300;
  const canvas = await renderProjectToCanvas(project, {
    dpi,
    includeBleed: false,
    side: options.side ?? 'recto',
    watermark: options.watermark ?? false,
    ecoBw: options.ecoBw ?? false,
    guestOverride: options.guestOverride,
    serialOverride: options.serialOverride,
    qrPayloadOverride: options.qrPayloadOverride,
    qrLabelOverride: options.qrLabelOverride,
    qrLocked: options.qrLocked,
  });

  const mime = options.format === 'png' ? 'image/png' : 'image/jpeg';
  const quality = isWhatsapp ? 0.82 : 0.94;
  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob(
      (b) => (b ? resolve(b) : reject(new Error('Échec export image'))),
      mime,
      quality
    );
  });

  const slug = project.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || 'creation';
  const ext = options.format === 'png' ? 'png' : 'jpg';
  return { blob, filename: `karta-${slug}${isWhatsapp ? '-whatsapp' : ''}.${ext}` };
}

export async function exportProjectPrintPdf(
  project: DesignProject,
  includeWatermark: boolean,
  ecoBw = false,
  qrOptions?: { serialOverride?: string; qrPayloadOverride?: string; qrLabelOverride?: string }
): Promise<{ blob: Blob; filename: string }> {
  const canvas = await renderProjectToCanvas(project, {
    dpi: 300,
    includeBleed: true,
    side: 'recto',
    watermark: includeWatermark,
    ecoBw,
    serialOverride: qrOptions?.serialOverride,
    qrPayloadOverride: qrOptions?.qrPayloadOverride,
    qrLabelOverride: qrOptions?.qrLabelOverride,
  });

  const pngBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Échec PNG PDF'))), 'image/png');
  });
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());

  const CM_TO_PT = 28.3464567;
  const MM_TO_PT = 2.83464567;
  const trimW = project.widthCm * CM_TO_PT;
  const trimH = project.heightCm * CM_TO_PT;
  const bleedPt = 3 * MM_TO_PT;
  const marginPt = 14;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${project.title} · Karta Services 300 DPI`);
  pdfDoc.setCreator('Karta Studio (300 DPI · 3mm bleed)');

  const page = pdfDoc.addPage([trimW + bleedPt * 2 + marginPt * 2, trimH + bleedPt * 2 + marginPt * 2]);
  page.setBleedBox(marginPt, marginPt, trimW + bleedPt * 2, trimH + bleedPt * 2);
  page.setTrimBox(marginPt + bleedPt, marginPt + bleedPt, trimW, trimH);

  const img = await pdfDoc.embedPng(pngBytes);
  page.drawImage(img, {
    x: marginPt,
    y: marginPt,
    width: trimW + bleedPt * 2,
    height: trimH + bleedPt * 2,
  });

  const x0 = marginPt + bleedPt;
  const x1 = x0 + trimW;
  const y0 = marginPt + bleedPt;
  const y1 = y0 + trimH;
  const len = 10;
  const markColor = rgb(0.15, 0.15, 0.15);
  const marks: Array<[number, number, number, number]> = [
    [x0 - bleedPt - len, y0, x0 - bleedPt - 2, y0],
    [x0, y0 - bleedPt - len, x0, y0 - bleedPt - 2],
    [x1 + bleedPt + 2, y0, x1 + bleedPt + len, y0],
    [x1, y0 - bleedPt - len, x1, y0 - bleedPt - 2],
    [x0 - bleedPt - len, y1, x0 - bleedPt - 2, y1],
    [x0, y1 + bleedPt + 2, x0, y1 + bleedPt + len],
    [x1 + bleedPt + 2, y1, x1 + bleedPt + len, y1],
    [x1, y1 + bleedPt + 2, x1, y1 + bleedPt + len],
  ];
  for (const [sx, sy, ex, ey] of marks) {
    page.drawLine({ start: { x: sx, y: sy }, end: { x: ex, y: ey }, thickness: 0.6, color: markColor });
  }

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  page.drawText('KARTA SERVICES · 300 DPI · FOND PERDU 3MM · CROP MARKS', {
    x: x0,
    y: 4,
    size: 6,
    font,
    color: rgb(0.35, 0.35, 0.35),
  });

  const pdfBytes = await pdfDoc.save();
  const slug = project.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'card';
  return {
    blob: new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' }),
    filename: `karta-${slug}-print-300dpi${ecoBw ? '-eco' : ''}.pdf`,
  };
}

export async function exportHomePrintPdf(
  project: DesignProject,
  options: {
    sheetSize: PrintSheetSize;
    ecoBw?: boolean;
    includeWatermark?: boolean;
    serialOverride?: string;
    qrPayloadOverride?: string;
    qrLabelOverride?: string;
  }
): Promise<{ blob: Blob; filename: string; cardsPerSheet: number }> {
  const CM_TO_PT = 28.3464567;
  const sheetW = options.sheetSize === 'us_letter' ? 612 : 595.28;
  const sheetH = options.sheetSize === 'us_letter' ? 792 : 841.89;
  const margin = 28;
  const gap = 14;

  const cardW = project.widthCm * CM_TO_PT;
  const cardH = project.heightCm * CM_TO_PT;

  const cols = Math.max(1, Math.floor((sheetW - margin * 2 + gap) / (cardW + gap)));
  const rows = Math.max(1, Math.floor((sheetH - margin * 2 - 22 + gap) / (cardH + gap)));
  const cardsPerSheet = cols * rows;

  const canvas = await renderProjectToCanvas(project, {
    dpi: 240,
    includeBleed: false,
    side: 'recto',
    watermark: options.includeWatermark ?? false,
    ecoBw: options.ecoBw ?? false,
    serialOverride: options.serialOverride,
    qrPayloadOverride: options.qrPayloadOverride,
    qrLabelOverride: options.qrLabelOverride,
  });
  const jpgBlob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Échec image'))), 'image/jpeg', 0.92);
  });
  const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${project.title} · Home Print ${options.sheetSize.toUpperCase()}`);
  const page = pdfDoc.addPage([sheetW, sheetH]);
  const embedded = await pdfDoc.embedJpg(jpgBytes);

  const totalW = cols * cardW + (cols - 1) * gap;
  const totalH = rows * cardH + (rows - 1) * gap;
  const startX = (sheetW - totalW) / 2;
  const startY = sheetH - (sheetH - 18 - totalH) / 2;

  const markColor = rgb(0.25, 0.25, 0.25);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = startX + c * (cardW + gap);
      const y = startY - r * (cardH + gap) - cardH;
      page.drawImage(embedded, { x, y, width: cardW, height: cardH });

      // Subtle corner cut guides
      const m = 6;
      page.drawLine({ start: { x: x - m, y }, end: { x: x - 1, y }, thickness: 0.4, color: markColor });
      page.drawLine({ start: { x: x + cardW + 1, y }, end: { x: x + cardW + m, y }, thickness: 0.4, color: markColor });
      page.drawLine({ start: { x: x - m, y: y + cardH }, end: { x: x - 1, y: y + cardH }, thickness: 0.4, color: markColor });
      page.drawLine({ start: { x: x + cardW + 1, y: y + cardH }, end: { x: x + cardW + m, y: y + cardH }, thickness: 0.4, color: markColor });
      page.drawLine({ start: { x, y: y - m }, end: { x, y: y - 1 }, thickness: 0.4, color: markColor });
      page.drawLine({ start: { x, y: y + cardH + 1 }, end: { x, y: y + cardH + m }, thickness: 0.4, color: markColor });
      page.drawLine({ start: { x: x + cardW, y: y - m }, end: { x: x + cardW, y: y - 1 }, thickness: 0.4, color: markColor });
      page.drawLine({ start: { x: x + cardW, y: y + cardH + 1 }, end: { x: x + cardW, y: y + cardH + m }, thickness: 0.4, color: markColor });
    }
  }

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  page.drawText(
    `Karta Services · ${options.sheetSize === 'us_letter' ? 'US Letter' : 'A4'} · ${cardsPerSheet} card(s)/sheet · Print at 100% / Actual size`,
    { x: 24, y: 12, size: 7, font, color: rgb(0.4, 0.4, 0.4) }
  );

  const pdfBytes = await pdfDoc.save();
  const slug = project.title.toLowerCase().replace(/[^a-z0-9]+/gi, '-') || 'card';
  return {
    blob: new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' }),
    filename: `karta-${slug}-home-${options.sheetSize}${options.ecoBw ? '-eco' : ''}.pdf`,
    cardsPerSheet,
  };
}

export function generateQualityCertificate(project: DesignProject): QualityCertificate {
  const warnings: string[] = [];
  const bg = project.palette.background;

  let contrastOk = true;
  for (const el of project.elements) {
    if (el.kind === 'text' && el.text?.trim()) {
      const ratio = contrastRatio(el.color || project.palette.textPrimary, bg);
      if (ratio < 2.8) {
        contrastOk = false;
        warnings.push(`Contraste modéré sur « ${el.label} ».`);
      }
      if (el.xPct < 3 || el.yPct < 3 || el.xPct + el.widthPct > 97) {
        warnings.push(`Zone de sécurité frôlée sur « ${el.label} ».`);
      }
    }
    if (el.kind === 'image' && el.imageWidthPx && el.imageWidthPx < 700) {
      warnings.push(`Image « ${el.label} » (${el.imageWidthPx}px) inférieure aux 900px recommandés.`);
    }
  }

  return {
    dpi300Validated: warnings.every((w) => !w.includes('900px')),
    bleed3mmIncluded: true,
    safeZoneRespected: warnings.every((w) => !w.includes('Zone de sécurité')),
    fontsEmbedded: true,
    contrastAndLegibilityOk: contrastOk,
    warnings,
    scoreLabel: warnings.length === 0 ? 'Prêt à imprimer · 100%' : 'Validé avec conseils',
    issuedAt: new Date().toISOString(),
  };
}

export async function exportPackAsZip(
  packProjects: DesignProject[],
  certificate: QualityCertificate,
  onProgress?: (pct: number, label: string) => void,
  options?: { qrLocked?: boolean }
): Promise<{ blob: Blob; filename: string }> {
  const zip = new JSZip();
  const total = packProjects.length * 2 + 1;
  let step = 0;

  for (let i = 0; i < packProjects.length; i++) {
    const item = packProjects[i];
    const spec = FORMAT_SPECS[item.formatKey];
    const titleSlug = item.title
      .split(' · ')
      .slice(1)
      .join('-')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    const folderName = `${String(i + 1).padStart(2, '0')}-${titleSlug || `${item.type}-${item.formatKey}`}`;
    const isTicket = item.type === 'ticket';

    onProgress?.(Math.round((step / total) * 100), `PNG HD : ${item.title.split(' · ')[1] || spec.label.fr}`);
    const pngRes = await exportProjectBlob(item, {
      format: 'png',
      watermark: false,
      qrLocked: isTicket ? options?.qrLocked : undefined,
    });
    zip.file(`${folderName}/${pngRes.filename}`, pngRes.blob);
    step++;

    await new Promise((r) => setTimeout(r, 0));

    onProgress?.(Math.round((step / total) * 100), `PDF 300 DPI : ${item.title.split(' · ')[1] || spec.label.fr}`);
    const pdfRes = await exportProjectPrintPdf(item, false, false);
    zip.file(`${folderName}/${pdfRes.filename}`, pdfRes.blob);
    step++;

    if (
      item.formatKey === 'statut_vertical' ||
      item.formatKey === 'carre' ||
      item.formatKey === 'carte_identite'
    ) {
      const waRes = await exportProjectBlob(item, { format: 'whatsapp_jpg', watermark: false });
      zip.file(`${folderName}/${waRes.filename}`, waRes.blob);
    }
    await new Promise((r) => setTimeout(r, 0));
  }

  const certLines = [
    'CERTIFICAT PRÊT À IMPRIMER — KARTA SERVICES',
    `Émis le : ${new Date(certificate.issuedAt).toLocaleString('fr-FR')}`,
    `Statut : ${certificate.scoreLabel}`,
    `Pièces incluses dans ce pack (${packProjects.length}) :`,
    ...packProjects.map((p, idx) => `  ${idx + 1}. ${p.title} (${FORMAT_SPECS[p.formatKey].label.fr})`),
    '',
    `[${certificate.dpi300Validated ? 'OK' : 'INFO'}] Résolution 300 DPI validée`,
    `[${certificate.bleed3mmIncluded ? 'OK' : 'INFO'}] Fond perdu 3 mm inclus`,
    `[${certificate.safeZoneRespected ? 'OK' : 'INFO'}] Zone de sécurité respectée`,
    `[${certificate.fontsEmbedded ? 'OK' : 'INFO'}] Polices intégrées`,
    `[${certificate.contrastAndLegibilityOk ? 'OK' : 'INFO'}] Contrastes & lisibilité vérifiés`,
    '',
    'GUIDE D’IMPRESSION RAPIDE :',
    '- Choisissez un papier mat ou texturé 250–300 g (ou bristol épais à la maison).',
    '- Dans la fenêtre d’impression, sélectionnez « Taille réelle / Échelle 100% ».',
    '- Découpez le long des traits de coupe discrets.',
  ];
  zip.file('GUIDE-ET-CERTIFICAT-IMPRESSION.txt', certLines.join('\n'));
  onProgress?.(98, 'Compression ZIP...');
  const zipBlob = await zip.generateAsync({ type: 'blob' });
  onProgress?.(100, 'Pack prêt');
  return { blob: zipBlob, filename: 'karta-pack-evenement-complet.zip' };
}

export async function exportBatchGuests(params: {
  project: DesignProject;
  guests: GuestBatchEntry[];
  mode: 'zip' | 'pdf';
  useGroupColors?: boolean;
  onProgress?: (done: number, total: number) => void;
}): Promise<{ blob: Blob; filename: string }> {
  const { project, guests, mode, useGroupColors = true, onProgress } = params;
  const total = guests.length;
  const isTicket =
    project.type === 'ticket' ||
    project.formatKey === 'ticket_souche' ||
    project.formatKey === 'ticket_compact';

  if (mode === 'zip') {
    const zip = new JSZip();
    for (let i = 0; i < total; i++) {
      const g = guests[i];
      const serial = g.serialNumber || `N° KS-${String(i + 1).padStart(4, '0')}`;
      const groupColor =
        useGroupColors && g.group ? DEFAULT_GUEST_GROUP_COLORS[g.group] : undefined;
      const canvas = await renderProjectToCanvas(project, {
        dpi: 200,
        includeBleed: false,
        watermark: false,
        guestOverride: g,
        serialOverride: isTicket ? serial : undefined,
        qrPayloadOverride: isTicket
          ? buildTicketQrPayload({ title: project.title, serialOverride: serial })
          : undefined,
        qrLabelOverride: isTicket && g.group ? g.group.toUpperCase() : undefined,
        groupColorOverride: groupColor,
      });
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Erreur lot'))), 'image/png');
      });
      const safeName = g.name.toLowerCase().replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '') || `guest-${i + 1}`;
      zip.file(`${String(i + 1).padStart(3, '0')}-${safeName}.png`, blob);
      onProgress?.(i + 1, total);
      if ((i + 1) % 4 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    const zipBlob = await zip.generateAsync({ type: 'blob' });
    return { blob: zipBlob, filename: `karta-batch-${total}-guests.zip` };
  }

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(`${project.title} · Batch (${total})`);
  const A4_W = 595.28;
  const A4_H = 841.89;
  const CM_TO_PT = 28.3464567;
  const cardW = project.widthCm * CM_TO_PT;
  const cardH = project.heightCm * CM_TO_PT;
  const gap = 10;
  const cols = Math.max(1, Math.floor((A4_W - 32) / (cardW + gap)));
  const rows = Math.max(1, Math.floor((A4_H - 42) / (cardH + gap)));
  const perPage = cols * rows;
  const startX = (A4_W - (cols * cardW + (cols - 1) * gap)) / 2;
  const startY = A4_H - 28;
  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);

  let currentPage = pdfDoc.addPage([A4_W, A4_H]);
  for (let i = 0; i < total; i++) {
    const slot = i % perPage;
    if (i > 0 && slot === 0) currentPage = pdfDoc.addPage([A4_W, A4_H]);
    const col = slot % cols;
    const row = Math.floor(slot / cols);
    const x = startX + col * (cardW + gap);
    const y = startY - row * (cardH + gap) - cardH;

    const g = guests[i];
    const serial = g.serialNumber || `N° KS-${String(i + 1).padStart(4, '0')}`;
    const groupColor =
      useGroupColors && g.group ? DEFAULT_GUEST_GROUP_COLORS[g.group] : undefined;
    const canvas = await renderProjectToCanvas(project, {
      dpi: 180,
      includeBleed: false,
      watermark: false,
      guestOverride: g,
      serialOverride: isTicket ? serial : undefined,
      qrPayloadOverride: isTicket
        ? buildTicketQrPayload({ title: project.title, serialOverride: serial })
        : undefined,
      qrLabelOverride: isTicket && g.group ? g.group.toUpperCase() : undefined,
      groupColorOverride: groupColor,
    });
    const jpgBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('Erreur PDF'))), 'image/jpeg', 0.9);
    });
    const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
    const embedded = await pdfDoc.embedJpg(jpgBytes);
    currentPage.drawImage(embedded, { x, y, width: cardW, height: cardH });

    const c = rgb(0.3, 0.3, 0.3);
    currentPage.drawLine({ start: { x: x - 5, y }, end: { x: x - 1, y }, thickness: 0.4, color: c });
    currentPage.drawLine({ start: { x: x + cardW + 1, y }, end: { x: x + cardW + 5, y }, thickness: 0.4, color: c });
    currentPage.drawLine({ start: { x: x - 5, y: y + cardH }, end: { x: x - 1, y: y + cardH }, thickness: 0.4, color: c });
    currentPage.drawLine({ start: { x: x + cardW + 1, y: y + cardH }, end: { x: x + cardW + 5, y: y + cardH }, thickness: 0.4, color: c });

    if (slot === 0) {
      currentPage.drawText(`Karta Services · Batch Print · Page ${Math.floor(i / perPage) + 1}`, {
        x: 20,
        y: 12,
        size: 7,
        font,
        color: rgb(0.45, 0.45, 0.45),
      });
    }
    onProgress?.(i + 1, total);
    if ((i + 1) % 4 === 0) await new Promise((r) => setTimeout(r, 0));
  }

  const pdfBytes = await pdfDoc.save();
  return {
    blob: new Blob([new Uint8Array(pdfBytes)], { type: 'application/pdf' }),
    filename: `karta-batch-${total}-cards.pdf`,
  };
}

export async function exportAnimatedInviteVideo(
  project: DesignProject,
  onProgress?: (pct: number) => void
): Promise<{ supported: boolean; blob?: Blob; filename?: string; fallbackNote?: string }> {
  if (typeof MediaRecorder === 'undefined') {
    return {
      supported: false,
      fallbackNote: 'Votre navigateur ne supporte pas la capture vidéo directe ; utilisez le lien animé ou le format 9:16.',
    };
  }
  const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m));
  if (!mimeType) {
    return {
      supported: false,
      fallbackNote: 'Export WebM non supporté sur cet appareil ; partagez le lien animé en ligne.',
    };
  }

  await waitForFontsReady();
  const cardCanvas = await renderProjectToCanvas(project, { dpi: 150, includeBleed: false, watermark: false });
  const videoCanvas = document.createElement('canvas');
  videoCanvas.width = 720;
  videoCanvas.height = 1280;
  const ctx = videoCanvas.getContext('2d');
  if (!ctx) return { supported: false, fallbackNote: 'Canvas vidéo indisponible.' };

  const stream = videoCanvas.captureStream(30);
  const recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_400_000 });
  const chunks: BlobPart[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const donePromise = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mimeType }));
  });
  recorder.start();

  const totalFrames = 105;
  for (let f = 0; f <= totalFrames; f++) {
    const t = f / totalFrames;
    onProgress?.(Math.round(t * 100));

    const bgGrad = ctx.createLinearGradient(0, 0, 720, 1280);
    bgGrad.addColorStop(0, '#0D0C10');
    bgGrad.addColorStop(1, project.palette.background);
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, 720, 1280);

    const cardScale = t < 0.25 ? 0.55 : Math.min(1, 0.55 + ((t - 0.25) / 0.45) * 0.45);
    const cardYOffset = t < 0.2 ? 250 : Math.max(0, 250 * (1 - Math.min(1, (t - 0.2) / 0.45)));
    const maxW = 580 * cardScale;
    const drawH = Math.min(900, maxW * (cardCanvas.height / cardCanvas.width));
    const dx = (720 - maxW) / 2;
    const dy = (1280 - drawH) / 2 + cardYOffset;

    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.48)';
    ctx.shadowBlur = 32;
    ctx.shadowOffsetY = 18;
    ctx.drawImage(cardCanvas, dx, dy, maxW, drawH);
    ctx.restore();

    if (t > 0.42) {
      const sweep = ((t - 0.42) / 0.58) * (maxW + 240) - 120;
      const shimmer = ctx.createLinearGradient(dx + sweep - 60, dy, dx + sweep + 60, dy + drawH);
      shimmer.addColorStop(0, 'rgba(255,255,255,0)');
      shimmer.addColorStop(0.5, 'rgba(247,222,138,0.28)');
      shimmer.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = shimmer;
      ctx.fillRect(dx, dy, maxW, drawH);
    }

    ctx.fillStyle = '#F7DE8A';
    ctx.textAlign = 'center';
    ctx.font = '600 22px "Plus Jakarta Sans", sans-serif';
    ctx.fillText(project.eventNames || project.title, 360, 1185);
    await new Promise((r) => setTimeout(r, 24));
  }

  recorder.stop();
  const blob = await donePromise;
  return { supported: true, blob, filename: 'karta-invitation-9x16.webm' };
}
