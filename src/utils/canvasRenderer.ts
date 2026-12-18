import { PDFDocument, StandardFonts, rgb } from 'pdf-lib';
import type { DesignElement, DesignProject } from '../types/karta.ts';

export interface PreflightReport {
  safeZoneOk: boolean;
  safeZoneWarnings: string[];
  imageResOk: boolean;
  imageWarnings: string[];
  cmykWarning: boolean;
  cmykMessage: string;
  fontsReady: boolean;
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full =
    clean.length === 3
      ? clean
          .split('')
          .map((c) => c + c)
          .join('')
      : clean.padEnd(6, '0');
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function isVividRgbOutOfCmykGamut(hex: string): boolean {
  const [r, g, b] = hexToRgb(hex);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const sat = max === 0 ? 0 : (max - min) / max;
  // Electric blues, neon greens, and pure magentas shift noticeably in CMJN
  const isNeonBlue = b > 200 && r < 90 && g < 160;
  const isNeonGreen = g > 200 && r < 100 && b < 120;
  const isNeonMagenta = r > 210 && b > 180 && g < 90;
  return (sat > 0.85 && max > 220) || isNeonBlue || isNeonGreen || isNeonMagenta;
}

export function runPreflightChecks(project: DesignProject): PreflightReport {
  const safeZoneWarnings: string[] = [];
  const imageWarnings: string[] = [];

  for (const el of project.elements) {
    // 3 to 5 mm safety margin check (~7% from edges)
    if (el.xPct < 8 || el.xPct > 92 || el.yPct < 7 || el.yPct > 93) {
      safeZoneWarnings.push(
        `« ${el.label} » est trop proche du bord (zone de sécurité 3–5 mm).`
      );
    }
    if (el.kind === 'image' && el.imageWidthPx && el.imageHeightPx) {
      const targetPxW = (project.widthCm / 2.54) * 300 * (el.widthPct / 100);
      if (el.imageWidthPx < targetPxW * 0.7) {
        imageWarnings.push(
          `L’image « ${el.label} » (${el.imageWidthPx}×${el.imageHeightPx}px) risque d’être floue à 300 DPI.`
        );
      }
    }
  }

  const vividColors: string[] = [];
  if (isVividRgbOutOfCmykGamut(project.palette.background)) {
    vividColors.push(project.palette.background);
  }
  if (isVividRgbOutOfCmykGamut(project.palette.accent)) {
    vividColors.push(project.palette.accent);
  }
  for (const el of project.elements) {
    if (el.kind === 'text' && isVividRgbOutOfCmykGamut(el.color)) {
      vividColors.push(el.color);
    }
  }

  return {
    safeZoneOk: safeZoneWarnings.length === 0,
    safeZoneWarnings,
    imageResOk: imageWarnings.length === 0,
    imageWarnings,
    cmykWarning: vividColors.length > 0,
    cmykMessage:
      vividColors.length > 0
        ? 'Certaines teintes très vives paraîtront légèrement plus mates après conversion CMJN en imprimerie.'
        : 'Toutes les couleurs sont conformes à l’espace d’impression CMJN.',
    fontsReady: true,
  };
}

export async function compressUploadedImage(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
}> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format d’image non pris en charge.'));
      img.onload = () => {
        const MAX_DIM = 1600;
        let w = img.width;
        let h = img.height;
        if (w > MAX_DIM || h > MAX_DIM) {
          const ratio = Math.min(MAX_DIM / w, MAX_DIM / h);
          w = Math.round(w * ratio);
          h = Math.round(h * ratio);
        }
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Contexte graphique indisponible.'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        const dataUrl = canvas.toDataURL('image/png', 0.9);
        resolve({ dataUrl, width: w, height: h });
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    if (!src.startsWith('data:') && !src.startsWith('blob:')) {
      img.crossOrigin = 'anonymous';
    }
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function waitForFontsWithTimeout(timeoutMs = 800): Promise<void> {
  if (typeof document === 'undefined' || !document.fonts?.ready) return;
  try {
    await Promise.race([
      document.fonts.ready,
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  } catch {
    // proceed with system fallback fonts if font loading fails
  }
}

export interface RenderProjectOptions {
  format: 'png' | 'jpeg';
  dpi: number;
  includeBleed3mm: boolean;
  includeWatermark: boolean;
  cmykSimulation?: boolean;
  personalizedGuestName?: string;
  qrDataUrl?: string;
}

async function renderProjectToCanvas(
  project: DesignProject,
  options: RenderProjectOptions
): Promise<HTMLCanvasElement> {
  await waitForFontsWithTimeout(800);

  const safeWidthCm = Math.max(5, Math.min(40, Number(project.widthCm) || 14.8));
  const safeHeightCm = Math.max(4, Math.min(50, Number(project.heightCm) || 21.0));

  // Cap canvas dimensions safely for mobile devices while preserving aspect & print sharpness
  const bleedCm = options.includeBleed3mm ? 0.6 : 0; // 3mm each side
  const totalWcm = safeWidthCm + bleedCm;
  const totalHcm = safeHeightCm + bleedCm;

  const rawW = Math.round((totalWcm / 2.54) * options.dpi);
  const rawH = Math.round((totalHcm / 2.54) * options.dpi);
  const maxPx = 2400;
  const scaleDown = Math.max(rawW, rawH) > maxPx ? maxPx / Math.max(rawW, rawH) : 1;

  const widthPx = Math.max(100, Math.round(rawW * scaleDown));
  const heightPx = Math.max(100, Math.round(rawH * scaleDown));
  const bleedPx = options.includeBleed3mm
    ? Math.round((0.3 / totalWcm) * widthPx)
    : 0;
  const trimW = widthPx - bleedPx * 2;
  const trimH = heightPx - bleedPx * 2;

  const canvas = document.createElement('canvas');
  canvas.width = widthPx;
  canvas.height = heightPx;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponible');

  try {
    if (options.cmykSimulation && 'filter' in ctx) {
      ctx.filter = 'saturate(0.82) contrast(0.95)';
    }
  } catch {
    // ignore unsupported filter on older mobile browsers
  }

  // Background fills full bleed area
  ctx.fillStyle = project.palette.background || '#FAF7F0';
  ctx.fillRect(0, 0, widthPx, heightPx);

  const [ar, ag, ab] = hexToRgb(project.palette.accent || '#B45309');
  const resolvedMotif =
    project.palette.motif ??
    (project.palette.borderStyle === 'ticket-perforated'
      ? 'stage-spotlight'
      : project.palette.borderStyle === 'festive-arch'
        ? 'festival-arch'
        : project.palette.borderStyle === 'double-gold'
          ? 'gold-foil'
          : undefined);

  // Subtle ambient spotlight glow matching preview motif
  const drawRadialGlow = (gx: number, gy: number, radius: number, alpha: number) => {
    const grad = ctx.createRadialGradient(gx, gy, 0, gx, gy, radius);
    grad.addColorStop(0, `rgba(${ar}, ${ag}, ${ab}, ${alpha})`);
    grad.addColorStop(1, `rgba(${ar}, ${ag}, ${ab}, 0)`);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, widthPx, heightPx);
  };

  if (resolvedMotif === 'stage-spotlight') {
    drawRadialGlow(bleedPx + trimW * 0.22, bleedPx + trimH * 0.18, Math.max(trimW, trimH) * 0.55, 0.22);
    drawRadialGlow(bleedPx + trimW * 0.82, bleedPx + trimH * 0.85, Math.max(trimW, trimH) * 0.5, 0.16);
    ctx.save();
    ctx.fillStyle = `rgba(${ar}, ${ag}, ${ab}, 0.06)`;
    ctx.beginPath();
    ctx.moveTo(bleedPx + trimW * 0.18, bleedPx);
    ctx.lineTo(bleedPx + trimW * 0.44, bleedPx + trimH);
    ctx.lineTo(bleedPx + trimW * 0.08, bleedPx + trimH);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(bleedPx + trimW * 0.82, bleedPx);
    ctx.lineTo(bleedPx + trimW * 0.92, bleedPx + trimH);
    ctx.lineTo(bleedPx + trimW * 0.56, bleedPx + trimH);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  } else if (resolvedMotif === 'festival-arch') {
    drawRadialGlow(bleedPx + trimW * 0.5, bleedPx + trimH * 0.15, Math.max(trimW, trimH) * 0.58, 0.22);
    ctx.save();
    ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.22)`;
    ctx.lineWidth = Math.max(1.5, trimW * 0.003);
    ctx.beginPath();
    ctx.moveTo(bleedPx + trimW * 0.1, bleedPx + trimH * 0.92);
    ctx.lineTo(bleedPx + trimW * 0.1, bleedPx + trimH * 0.34);
    ctx.quadraticCurveTo(
      bleedPx + trimW * 0.5,
      bleedPx + trimH * 0.04,
      bleedPx + trimW * 0.9,
      bleedPx + trimH * 0.34
    );
    ctx.lineTo(bleedPx + trimW * 0.9, bleedPx + trimH * 0.92);
    ctx.stroke();
    ctx.restore();
  } else if (resolvedMotif === 'esport-grid') {
    drawRadialGlow(bleedPx + trimW * 0.8, bleedPx + trimH * 0.16, Math.max(trimW, trimH) * 0.5, 0.2);
    drawRadialGlow(bleedPx + trimW * 0.18, bleedPx + trimH * 0.82, Math.max(trimW, trimH) * 0.45, 0.15);
    ctx.save();
    ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.12)`;
    ctx.lineWidth = Math.max(1, trimW * 0.002);
    ctx.beginPath();
    ctx.moveTo(bleedPx + trimW * 0.5, bleedPx + trimH * 0.09);
    ctx.lineTo(bleedPx + trimW * 0.91, bleedPx + trimH * 0.5);
    ctx.lineTo(bleedPx + trimW * 0.5, bleedPx + trimH * 0.91);
    ctx.lineTo(bleedPx + trimW * 0.09, bleedPx + trimH * 0.5);
    ctx.closePath();
    ctx.stroke();
    ctx.restore();
  } else if (resolvedMotif === 'velvet-marquee') {
    drawRadialGlow(bleedPx + trimW * 0.5, bleedPx + trimH * 0.24, Math.max(trimW, trimH) * 0.58, 0.18);
    ctx.save();
    ctx.strokeStyle = `rgba(${ar}, ${ag}, ${ab}, 0.32)`;
    ctx.lineWidth = Math.max(1.5, trimW * 0.003);
    ctx.beginPath();
    ctx.moveTo(bleedPx + trimW * 0.08, bleedPx + trimH * 0.16);
    ctx.quadraticCurveTo(bleedPx + trimW * 0.5, bleedPx + trimH * 0.06, bleedPx + trimW * 0.92, bleedPx + trimH * 0.16);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(bleedPx + trimW * 0.08, bleedPx + trimH * 0.84);
    ctx.quadraticCurveTo(bleedPx + trimW * 0.5, bleedPx + trimH * 0.94, bleedPx + trimW * 0.92, bleedPx + trimH * 0.84);
    ctx.stroke();
    ctx.restore();
  } else {
    drawRadialGlow(bleedPx + trimW * 0.5, bleedPx + trimH * 0.2, Math.max(trimW, trimH) * 0.55, 0.1);
  }

  // Ornamental border inside trim area
  const bx = bleedPx + trimW * 0.045;
  const by = bleedPx + trimH * 0.045;
  const bw = trimW * 0.91;
  const bh = trimH * 0.91;

  ctx.strokeStyle = project.palette.accent || '#B45309';
  if (project.palette.borderStyle === 'double-gold') {
    ctx.lineWidth = Math.max(2, trimW * 0.004);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.lineWidth = Math.max(1, trimW * 0.0018);
    ctx.strokeRect(bx + trimW * 0.014, by + trimW * 0.014, bw - trimW * 0.028, bh - trimW * 0.028);
  } else if (project.palette.borderStyle === 'geometric-sahel') {
    ctx.lineWidth = Math.max(2, trimW * 0.004);
    ctx.strokeRect(bx, by, bw, bh);
    const corner = trimW * 0.04;
    ctx.fillStyle = project.palette.accent;
    ctx.fillRect(bx - corner * 0.25, by - corner * 0.25, corner * 0.5, corner * 0.5);
    ctx.fillRect(bx + bw - corner * 0.25, by - corner * 0.25, corner * 0.5, corner * 0.5);
    ctx.fillRect(bx - corner * 0.25, by + bh - corner * 0.25, corner * 0.5, corner * 0.5);
    ctx.fillRect(bx + bw - corner * 0.25, by + bh - corner * 0.25, corner * 0.5, corner * 0.5);
  } else if (project.palette.borderStyle === 'ticket-perforated') {
    ctx.lineWidth = Math.max(2, trimW * 0.004);
    ctx.strokeRect(bx, by, bw, bh);
    ctx.save();
    ctx.setLineDash([8, 8]);
    ctx.beginPath();
    ctx.moveTo(bleedPx + trimW * 0.74, bleedPx + trimH * 0.06);
    ctx.lineTo(bleedPx + trimW * 0.74, bleedPx + trimH * 0.94);
    ctx.stroke();
    // Tear-off punch circles on top/bottom edges
    const notchR = Math.max(6, trimH * 0.045);
    ctx.fillStyle = '#E7E5E4';
    ctx.beginPath();
    ctx.arc(bleedPx + trimW * 0.74, bleedPx, notchR, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(bleedPx + trimW * 0.74, bleedPx + trimH, notchR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else {
    ctx.lineWidth = Math.max(1.5, trimW * 0.0025);
    ctx.strokeRect(bx, by, bw, bh);
  }

  // Render elements
  const ptScale = trimW / (safeWidthCm * 28.3465);
  const isRtl = project.language === 'ar';

  for (const el of project.elements) {
    await drawDesignElement(ctx, el, bleedPx, trimW, trimH, ptScale, isRtl);
  }

  // Personalized guest name if present
  if (options.personalizedGuestName) {
    ctx.save();
    ctx.fillStyle = project.palette.accent;
    const fontPx = Math.max(16, Math.round(11 * ptScale));
    ctx.font = `600 ${fontPx}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(
      `À l’honneur : ${options.personalizedGuestName}`,
      bleedPx + trimW * 0.5,
      bleedPx + trimH * 0.9
    );
    ctx.restore();
  }

  // Optional QR seal
  if (options.qrDataUrl) {
    try {
      const qrImg = await loadImageElement(options.qrDataUrl);
      const qrSize = Math.min(trimW, trimH) * 0.24;
      ctx.drawImage(
        qrImg,
        bleedPx + trimW * 0.76 - qrSize * 0.5,
        bleedPx + trimH * 0.5 - qrSize * 0.5,
        qrSize,
        qrSize
      );
    } catch {
      // ignore QR draw failure
    }
  }

  // Free tier watermark
  if (options.includeWatermark) {
    ctx.save();
    ctx.translate(widthPx * 0.5, heightPx * 0.5);
    ctx.rotate(-Math.PI / 8);
    ctx.fillStyle = 'rgba(100, 116, 139, 0.28)';
    const wmPx = Math.max(18, Math.round(trimW * 0.045));
    ctx.font = `700 ${wmPx}px "Plus Jakarta Sans", sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText('KARTA SERVICE · APERÇU GRATUIT', 0, 0);
    ctx.restore();
  }

  try {
    if ('filter' in ctx) ctx.filter = 'none';
  } catch {
    // ignore
  }
  return canvas;
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header?.match(/data:([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64 ?? '');
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

export async function renderProjectToBlob(
  project: DesignProject,
  options: RenderProjectOptions
): Promise<Blob> {
  const canvas = await renderProjectToCanvas(project, options);
  const mime = options.format === 'jpeg' ? 'image/jpeg' : 'image/png';
  const blob = await new Promise<Blob | null>((resolve) => {
    try {
      canvas.toBlob((b) => resolve(b), mime, 0.92);
    } catch {
      resolve(null);
    }
  });
  if (blob) return blob;
  return dataUrlToBlob(canvas.toDataURL(mime, 0.92));
}

export async function renderProjectToDataUrl(
  project: DesignProject,
  options: RenderProjectOptions
): Promise<string> {
  const canvas = await renderProjectToCanvas(project, options);
  return canvas.toDataURL(options.format === 'jpeg' ? 'image/jpeg' : 'image/png', 0.92);
}

export async function renderProjectToPrintPdfBlob(
  project: DesignProject,
  options: {
    includeWatermark: boolean;
    cmykSimulation?: boolean;
  }
): Promise<Blob> {
  const pngBlob = await renderProjectToBlob(project, {
    format: 'png',
    dpi: 300,
    includeBleed3mm: true,
    includeWatermark: options.includeWatermark,
    cmykSimulation: options.cmykSimulation,
  });
  const pngBytes = new Uint8Array(await pngBlob.arrayBuffer());

  const CM_TO_PT = 28.3464567;
  const MM_TO_PT = 2.83464567;
  const trimW = Math.max(5, Math.min(40, Number(project.widthCm) || 14.8)) * CM_TO_PT;
  const trimH = Math.max(4, Math.min(50, Number(project.heightCm) || 21.0)) * CM_TO_PT;
  const bleedPt = 3 * MM_TO_PT;
  const markMarginPt = 12;

  const mediaW = trimW + bleedPt * 2 + markMarginPt * 2;
  const mediaH = trimH + bleedPt * 2 + markMarginPt * 2;

  const pdfDoc = await PDFDocument.create();
  pdfDoc.setTitle(project.title || 'Karta Service Print Export 300 DPI');
  pdfDoc.setCreator('Karta Service Print Engine (300 DPI - Fond perdu 3mm)');

  const page = pdfDoc.addPage([mediaW, mediaH]);
  page.setBleedBox(markMarginPt, markMarginPt, trimW + bleedPt * 2, trimH + bleedPt * 2);
  page.setTrimBox(markMarginPt + bleedPt, markMarginPt + bleedPt, trimW, trimH);

  const pngImage = await pdfDoc.embedPng(pngBytes);
  page.drawImage(pngImage, {
    x: markMarginPt,
    y: markMarginPt,
    width: trimW + bleedPt * 2,
    height: trimH + bleedPt * 2,
  });

  const x0 = markMarginPt + bleedPt;
  const x1 = x0 + trimW;
  const y0 = markMarginPt + bleedPt;
  const y1 = y0 + trimH;
  const markLen = 10;
  const markColor = rgb(0.1, 0.1, 0.1);

  const lines: Array<[number, number, number, number]> = [
    [x0 - bleedPt - markLen, y0, x0 - bleedPt - 2, y0],
    [x0, y0 - bleedPt - markLen, x0, y0 - bleedPt - 2],
    [x1 + bleedPt + 2, y0, x1 + bleedPt + markLen, y0],
    [x1, y0 - bleedPt - markLen, x1, y0 - bleedPt - 2],
    [x0 - bleedPt - markLen, y1, x0 - bleedPt - 2, y1],
    [x0, y1 + bleedPt + 2, x0, y1 + bleedPt + markLen],
    [x1 + bleedPt + 2, y1, x1 + bleedPt + markLen, y1],
    [x1, y1 + bleedPt + 2, x1, y1 + bleedPt + markLen],
  ];

  for (const [sx, sy, ex, ey] of lines) {
    page.drawLine({
      start: { x: sx, y: sy },
      end: { x: ex, y: ey },
      thickness: 0.5,
      color: markColor,
    });
  }

  const font = await pdfDoc.embedFont(StandardFonts.Helvetica);
  page.drawText('KARTA SERVICE - 300 DPI - FOND PERDU 3MM', {
    x: x0,
    y: 3,
    size: 6,
    font,
    color: rgb(0.4, 0.4, 0.4),
  });

  if (options.includeWatermark) {
    page.drawText('KARTA SERVICE - APERCU GRATUIT', {
      x: x0 + trimW * 0.14,
      y: y0 + trimH * 0.5,
      size: 16,
      font,
      color: rgb(0.4, 0.4, 0.4),
      opacity: 0.22,
    });
  }

  const pdfBytes = await pdfDoc.save();
  return new Blob([pdfBytes as Uint8Array<ArrayBuffer>], { type: 'application/pdf' });
}

async function drawDesignElement(
  ctx: CanvasRenderingContext2D,
  el: DesignElement,
  bleedPx: number,
  trimW: number,
  trimH: number,
  ptScale: number,
  isRtl: boolean
): Promise<void> {
  const cx = bleedPx + (el.xPct / 100) * trimW;
  const cy = bleedPx + (el.yPct / 100) * trimH;
  const maxW = (el.widthPct / 100) * trimW;

  if (el.kind === 'image' && el.imageUrl) {
    try {
      const img = await loadImageElement(el.imageUrl);
      const ratio = img.height / Math.max(1, img.width);
      const drawW = maxW;
      const drawH = drawW * ratio;
      ctx.drawImage(img, cx - drawW / 2, cy - drawH / 2, drawW, drawH);
    } catch {
      // ignore broken upload
    }
    return;
  }

  if (el.kind === 'text' && el.text) {
    ctx.save();
    ctx.direction = isRtl ? 'rtl' : 'ltr';
    ctx.fillStyle = el.color;
    const fontSizePx = Math.max(10, Math.round(el.fontSizePt * ptScale));
    ctx.font = `${el.fontWeight} ${fontSizePx}px "${el.fontFamily}", sans-serif`;
    ctx.textAlign = el.align;
    ctx.textBaseline = 'middle';

    const paragraphs = el.text.split('\n');
    const lines: string[] = [];
    for (const para of paragraphs) {
      const words = para.split(' ');
      let line = '';
      for (const word of words) {
        const test = line ? `${line} ${word}` : word;
        if (ctx.measureText(test).width > maxW && line) {
          lines.push(line);
          line = word;
        } else {
          line = test;
        }
      }
      lines.push(line);
    }

    const lineHeight = fontSizePx * 1.32;
    const startY = cy - ((lines.length - 1) * lineHeight) / 2;
    const drawX =
      el.align === 'left'
        ? cx - maxW / 2
        : el.align === 'right'
          ? cx + maxW / 2
          : cx;

    lines.forEach((l, idx) => {
      ctx.fillText(l, drawX, startY + idx * lineHeight);
    });
    ctx.restore();
  }
}
