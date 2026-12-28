import type { DesignPalette, LuxuryStyleId } from '../types/karta.ts';
import {
  extractEventMonogram,
  isLightHex,
  shiftHexBrightness,
} from '../data/luxuryStyles.ts';

const HEX_RE = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})$/;

function safeHex(val: string | undefined, fallback: string): string {
  if (!val) return fallback;
  const trimmed = val.trim();
  return HEX_RE.test(trimmed) ? trimmed : fallback;
}

function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function roseSvg(
  x: number,
  y: number,
  scale: number,
  rotate: number,
  primary: string,
  highlight: string,
  deep: string,
  stroke: string,
  strokeWidth = 0.7
): string {
  return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">
    <path d="M0,-28 C12,-28 24,-18 22,-4 C27,8 17,22 4,22 C-4,28 -18,24 -22,12 C-28,2 -22,-14 -12,-20 C-8,-26 -4,-28 0,-28Z" fill="${primary}" stroke="${stroke}" stroke-width="${strokeWidth}" />
    <path d="M-2,-23 C9,-22 18,-13 17,-2 C20,8 12,17 2,18 C-7,20 -17,15 -19,5 C-21,-5 -15,-16 -5,-20Z" fill="${highlight}" stroke="${stroke}" stroke-width="${strokeWidth}" />
    <path d="M-12,-10 C-6,-18 8,-18 13,-8 C17,2 10,13 0,14 C-10,14 -16,4 -12,-10Z" fill="${primary}" stroke="${stroke}" stroke-width="${strokeWidth}" />
    <path d="M-8,-6 C-3,-13 7,-12 9,-4 C12,3 6,10 -1,10 C-8,10 -11,2 -8,-6Z" fill="${deep}" stroke="${stroke}" stroke-width="${strokeWidth}" opacity="0.72" />
    <path d="M-5,-2 C-2,-8 6,-7 6,-1 C6,5 -2,6 -4,2 C-5,-1 -2,-4 1,-3 C3,-2 3,2 0,2" fill="none" stroke="${highlight}" stroke-width="${(strokeWidth * 1.45).toFixed(2)}" stroke-linecap="round" />
    <path d="M-4,-1 C-2,-5 4,-5 4,-1 C4,3 -1,4 -2,1" fill="none" stroke="${stroke}" stroke-width="${(strokeWidth * 1.1).toFixed(2)}" stroke-linecap="round" opacity="0.85" />
  </g>`;
}

function leafSvg(
  x: number,
  y: number,
  rotate: number,
  scale: number,
  fill: string,
  stroke: string,
  vein?: string
): string {
  return `<g transform="translate(${x} ${y}) rotate(${rotate}) scale(${scale})">
    <path d="M0,0 C8,-6 18,-6 26,0 C18,6 8,6 0,0Z" fill="${fill}" stroke="${stroke}" stroke-width="0.65" />
    <path d="M2,0 L22,0" stroke="${vein || stroke}" stroke-width="0.55" opacity="0.65" />
  </g>`;
}

function tinyFlowerSvg(
  x: number,
  y: number,
  scale: number,
  petal: string,
  stroke: string,
  center: string
): string {
  const petals = [0, 72, 144, 216, 288]
    .map(
      (deg) =>
        `<ellipse cx="0" cy="-7" rx="4.2" ry="6" transform="rotate(${deg})" fill="${petal}" stroke="${stroke}" stroke-width="0.5" />`
    )
    .join('');
  return `<g transform="translate(${x} ${y}) scale(${scale})">${petals}<circle cx="0" cy="0" r="2.8" fill="${center}" stroke="${stroke}" stroke-width="0.45" /></g>`;
}

function wrapSvg(viewBox: string, widthPx: number, heightPx: number, body: string): string {
  const w = Math.max(300, Math.round(widthPx));
  const h = Math.max(156, Math.round(heightPx));
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="${viewBox}" preserveAspectRatio="none">${body}</svg>`;
}

function buildEmbossedRose(palette: DesignPalette, w: number, h: number): string {
  const paper = safeHex(palette.background, '#F6EFE3');
  const accent = safeHex(palette.accent, '#B89A68');
  const lightBg = isLightHex(paper);
  const hi = lightBg ? shiftHexBrightness(paper, 16) : shiftHexBrightness(paper, 28);
  const mid = lightBg ? shiftHexBrightness(paper, -4) : shiftHexBrightness(paper, 14);
  const deep = lightBg ? shiftHexBrightness(paper, -20) : shiftHexBrightness(paper, -14);
  const line = lightBg ? shiftHexBrightness(paper, -38) : accent;
  const frameAccent = lightBg ? shiftHexBrightness(paper, -24) : accent;

  return wrapSvg(
    '0 0 300 420',
    w,
    h,
    `<defs>
      <filter id="emb" x="-20%" y="-20%" width="140%" height="140%">
        <feDropShadow dx="1.8" dy="2.2" stdDeviation="1.9" flood-color="${deep}" flood-opacity="0.65" />
        <feDropShadow dx="-1.1" dy="-1.1" stdDeviation="1.2" flood-color="${hi}" flood-opacity="0.85" />
      </filter>
      <radialGradient id="embGlow" cx="50%" cy="46%" r="60%">
        <stop offset="0%" stop-color="${hi}" stop-opacity="0.28" />
        <stop offset="100%" stop-color="${deep}" stop-opacity="0.16" />
      </radialGradient>
    </defs>
    <rect x="0" y="0" width="300" height="420" fill="url(#embGlow)" />
    <g filter="url(#emb)">
      <rect x="14" y="14" width="272" height="392" rx="2" fill="none" stroke="${frameAccent}" stroke-width="2.4" opacity="0.85" />
      <rect x="20" y="20" width="260" height="380" rx="1" fill="none" stroke="${hi}" stroke-width="1.2" opacity="0.9" />
      <rect x="22" y="22" width="256" height="376" fill="none" stroke="${line}" stroke-width="0.7" opacity="0.55" />
      <g transform="translate(284 16)">
        <path d="M0,0 C-18,0 -34,4 -42,16 C-34,12 -22,12 -14,20 C-8,26 -10,36 -18,34 C-22,32 -22,26 -17,25" fill="${mid}" stroke="${line}" stroke-width="0.9" />
        <path d="M0,0 C0,18 -4,34 -16,42 C-12,34 -12,22 -20,14" fill="${mid}" stroke="${line}" stroke-width="0.9" />
        <circle cx="-10" cy="10" r="3" fill="${hi}" stroke="${line}" stroke-width="0.7" />
      </g>
      <g transform="translate(16 404) rotate(180)">
        <path d="M0,0 C-18,0 -34,4 -42,16 C-34,12 -22,12 -14,20 C-8,26 -10,36 -18,34 C-22,32 -22,26 -17,25" fill="${mid}" stroke="${line}" stroke-width="0.9" />
        <path d="M0,0 C0,18 -4,34 -16,42 C-12,34 -12,22 -20,14" fill="${mid}" stroke="${line}" stroke-width="0.9" />
        <circle cx="-10" cy="10" r="3" fill="${hi}" stroke="${line}" stroke-width="0.7" />
      </g>
      <g>
        <path d="M36,158 C18,128 24,84 44,54 C68,24 114,20 158,28" fill="none" stroke="${line}" stroke-width="1.2" />
        ${leafSvg(22, 84, -48, 1.08, mid, line, hi)}
        ${leafSvg(20, 118, -65, 0.95, mid, line, hi)}
        ${leafSvg(32, 142, 120, 0.85, mid, line, hi)}
        ${leafSvg(48, 66, 20, 1.02, mid, line, hi)}
        ${leafSvg(84, 24, -16, 1.08, mid, line, hi)}
        ${leafSvg(118, 22, 14, 0.98, mid, line, hi)}
        ${leafSvg(136, 32, 52, 0.82, mid, line, hi)}
        ${tinyFlowerSvg(56, 96, 0.95, hi, line, mid)}
        ${tinyFlowerSvg(112, 40, 0.82, hi, line, mid)}
        ${roseSvg(52, 46, 1.08, -15, mid, hi, deep, line)}
        ${roseSvg(29, 76, 0.56, 25, mid, hi, deep, line)}
      </g>
      <g transform="translate(300 420) rotate(180)">
        <path d="M36,158 C18,128 24,84 44,54 C68,24 114,20 158,28" fill="none" stroke="${line}" stroke-width="1.2" />
        ${leafSvg(22, 84, -48, 1.08, mid, line, hi)}
        ${leafSvg(20, 118, -65, 0.95, mid, line, hi)}
        ${leafSvg(32, 142, 120, 0.85, mid, line, hi)}
        ${leafSvg(48, 66, 20, 1.02, mid, line, hi)}
        ${leafSvg(84, 24, -16, 1.08, mid, line, hi)}
        ${leafSvg(118, 22, 14, 0.98, mid, line, hi)}
        ${tinyFlowerSvg(56, 96, 0.95, hi, line, mid)}
        ${tinyFlowerSvg(112, 40, 0.82, hi, line, mid)}
        ${roseSvg(52, 46, 1.08, 18, mid, hi, deep, line)}
        ${roseSvg(86, 32, 0.58, -22, mid, hi, deep, line)}
      </g>
    </g>`
  );
}

function buildSatinBowPearl(palette: DesignPalette, w: number, h: number): string {
  const bg = safeHex(palette.background, '#FDF4EC');
  const accent = safeHex(palette.accent, '#C9A461');
  const lightBg = isLightHex(bg);
  const gold = safeHex(palette.borderColor, '#C9A461');
  const goldHi = shiftHexBrightness(gold, 42);
  const goldDk = shiftHexBrightness(gold, -32);
  const ribbonBase = palette.ornamentColor
    ? safeHex(palette.ornamentColor, '#E8CFA6')
    : lightBg
      ? '#E8CFA6'
      : shiftHexBrightness(accent, 8);
  const ribbonHi = isLightHex(ribbonBase) ? '#FFF5DF' : shiftHexBrightness(ribbonBase, 42);
  const ribbonDk = shiftHexBrightness(ribbonBase, -38);
  const leafFill = lightBg ? '#8FA068' : shiftHexBrightness(accent, -24);
  const leafStroke = lightBg ? '#5C6B3D' : '#3E4B28';
  const roseBase = lightBg ? '#F6E1CE' : shiftHexBrightness(accent, 22);
  const roseHi = '#FFF9F2';
  const roseDeep = lightBg ? '#DFB997' : shiftHexBrightness(accent, -16);

  const haloDots = [0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330]
    .map(
      (deg) =>
        `<circle cx="${(Math.cos((deg * Math.PI) / 180) * 8.6).toFixed(2)}" cy="${(Math.sin((deg * Math.PI) / 180) * 10.6).toFixed(2)}" r="1.15" fill="#FFFFFF" opacity="0.95" />`
    )
    .join('');

  return wrapSvg(
    '0 0 300 420',
    w,
    h,
    `<defs>
      <linearGradient id="rib" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${ribbonHi}" />
        <stop offset="32%" stop-color="${ribbonBase}" />
        <stop offset="68%" stop-color="${ribbonDk}" />
        <stop offset="100%" stop-color="${ribbonHi}" />
      </linearGradient>
      <linearGradient id="ribTail" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${ribbonDk}" />
        <stop offset="35%" stop-color="${ribbonBase}" />
        <stop offset="78%" stop-color="${ribbonHi}" />
        <stop offset="100%" stop-color="${ribbonBase}" />
      </linearGradient>
      <radialGradient id="pearl" cx="36%" cy="32%" r="65%">
        <stop offset="0%" stop-color="#FFFFFF" />
        <stop offset="48%" stop-color="#F5ECE1" />
        <stop offset="85%" stop-color="#D6C7B5" />
        <stop offset="100%" stop-color="#B8A38C" />
      </radialGradient>
      <filter id="shd" x="-25%" y="-25%" width="150%" height="150%">
        <feDropShadow dx="0" dy="3.5" stdDeviation="3.2" flood-color="#5C4426" flood-opacity="0.28" />
      </filter>
    </defs>
    <path d="M28,14 L272,14 Q272,28 286,28 L286,392 Q272,392 272,406 L28,406 Q28,392 14,392 L14,28 Q28,28 28,14 Z" fill="none" stroke="${gold}" stroke-width="1.5" opacity="0.92" />
    <path d="M32,19 L268,19 Q268,32 281,32 L281,388 Q268,388 268,401 L32,401 Q32,388 19,388 L19,32 Q32,32 32,19 Z" fill="none" stroke="${gold}" stroke-width="0.65" opacity="0.65" />
    <g opacity="0.92">
      <path d="M148,34 Q112,26 84,42" fill="none" stroke="${leafStroke}" stroke-width="1" />
      <path d="M152,34 Q188,26 216,42" fill="none" stroke="${leafStroke}" stroke-width="1" />
      ${leafSvg(122, 32, -160, 0.78, leafFill, leafStroke)}
      ${leafSvg(106, 35, 155, 0.72, leafFill, leafStroke)}
      ${leafSvg(112, 32, -125, 0.6, goldHi, goldDk)}
      ${leafSvg(178, 32, -20, 0.78, leafFill, leafStroke)}
      ${leafSvg(194, 35, 25, 0.72, leafFill, leafStroke)}
      ${leafSvg(188, 32, -55, 0.6, goldHi, goldDk)}
      <circle cx="96" cy="40" r="2.3" fill="${roseHi}" stroke="${gold}" stroke-width="0.5" />
      <circle cx="204" cy="40" r="2.3" fill="${roseHi}" stroke="${gold}" stroke-width="0.5" />
    </g>
    <g transform="translate(150 38)" filter="url(#shd)">
      <path d="M-6,4 C-22,22 -42,40 -62,48 L-48,35 L-56,28 C-38,22 -18,12 -6,0 Z" fill="url(#ribTail)" stroke="${ribbonDk}" stroke-width="0.6" />
      <path d="M6,4 C22,22 42,40 62,48 L48,35 L56,28 C38,22 18,12 6,0 Z" fill="url(#ribTail)" stroke="${ribbonDk}" stroke-width="0.6" />
      <path d="M-4,-2 C-24,-22 -52,-20 -54,-3 C-55,14 -28,15 -4,5 Z" fill="url(#rib)" stroke="${ribbonDk}" stroke-width="0.7" />
      <path d="M-6,1 C-22,-10 -41,-10 -43,-2 C-34,-2 -18,1 -6,3 Z" fill="${ribbonDk}" opacity="0.28" />
      <path d="M4,-2 C24,-22 52,-20 54,-3 C55,14 28,15 4,5 Z" fill="url(#rib)" stroke="${ribbonDk}" stroke-width="0.7" />
      <path d="M6,1 C22,-10 41,-10 43,-2 C34,-2 18,1 6,3 Z" fill="${ribbonDk}" opacity="0.28" />
      <rect x="-11" y="-10" width="22" height="20" rx="6" fill="url(#rib)" stroke="${ribbonDk}" stroke-width="0.6" />
      <ellipse cx="0" cy="0" rx="10.5" ry="12.5" fill="${goldHi}" stroke="${goldDk}" stroke-width="0.9" />
      ${haloDots}
      <ellipse cx="0" cy="0" rx="6.6" ry="8.4" fill="url(#pearl)" />
      <ellipse cx="-2" cy="-3" rx="2" ry="2.8" fill="#FFFFFF" opacity="0.72" />
    </g>
    <g opacity="0.94">
      ${leafSvg(222, 386, -150, 0.95, leafFill, leafStroke)}
      ${leafSvg(244, 362, -110, 0.9, leafFill, leafStroke)}
      ${leafSvg(264, 336, -85, 0.85, leafFill, leafStroke)}
      ${leafSvg(200, 396, -172, 0.78, goldHi, goldDk)}
      ${tinyFlowerSvg(236, 346, 0.65, roseHi, gold, gold)}
      ${roseSvg(256, 374, 0.86, -12, roseBase, roseHi, roseDeep, shiftHexBrightness(roseDeep, -22))}
      ${roseSvg(226, 390, 0.5, 18, roseBase, roseHi, roseDeep, shiftHexBrightness(roseDeep, -22))}
    </g>
    <g opacity="0.7">
      ${leafSvg(32, 394, -18, 0.72, leafFill, leafStroke)}
      ${leafSvg(42, 384, -46, 0.58, goldHi, goldDk)}
    </g>`
  );
}

function buildWaxSealRibbon(palette: DesignPalette, monogram: string, w: number, h: number): string {
  const ribbonColor = safeHex(palette.ornamentColor || palette.accent, '#6F1426');
  const borderCol = safeHex(palette.borderColor, ribbonColor);
  const isIvorySeal = isLightHex(ribbonColor);
  const ribHi = isIvorySeal ? shiftHexBrightness(ribbonColor, 18) : shiftHexBrightness(ribbonColor, 42);
  const ribDk = shiftHexBrightness(ribbonColor, -34);
  const sealHi = isIvorySeal ? '#FFFDF8' : shiftHexBrightness(ribbonColor, 54);
  const sealDk = shiftHexBrightness(ribbonColor, -42);
  const monogramColor = isIvorySeal ? shiftHexBrightness(ribbonColor, -56) : '#FCEFE3';

  return wrapSvg(
    '0 0 300 420',
    w,
    h,
    `<defs>
      <linearGradient id="wrib" x1="0%" y1="0%" x2="0%" y2="100%">
        <stop offset="0%" stop-color="${ribDk}" />
        <stop offset="22%" stop-color="${ribHi}" />
        <stop offset="48%" stop-color="${ribbonColor}" />
        <stop offset="72%" stop-color="${ribHi}" />
        <stop offset="100%" stop-color="${ribDk}" />
      </linearGradient>
      <radialGradient id="wax" cx="35%" cy="30%" r="68%">
        <stop offset="0%" stop-color="${sealHi}" />
        <stop offset="45%" stop-color="${ribbonColor}" />
        <stop offset="88%" stop-color="${sealDk}" />
        <stop offset="100%" stop-color="${shiftHexBrightness(sealDk, -18)}" />
      </radialGradient>
      <filter id="wshd" x="-25%" y="-25%" width="150%" height="150%">
        <feDropShadow dx="0" dy="3" stdDeviation="3.2" flood-color="#1A0C0F" flood-opacity="0.32" />
      </filter>
    </defs>
    <rect x="14" y="14" width="272" height="392" fill="none" stroke="${borderCol}" stroke-width="0.7" opacity="0.32" />
    <g filter="url(#wshd)">
      <rect x="0" y="346" width="300" height="20" fill="url(#wrib)" />
      <line x1="0" y1="350" x2="300" y2="350" stroke="${ribHi}" stroke-width="0.7" opacity="0.55" />
      <line x1="0" y1="362" x2="300" y2="362" stroke="${ribDk}" stroke-width="0.7" opacity="0.55" />
      <path d="M144,364 L126,404 L136,401 L142,408 L153,364 Z" fill="url(#wrib)" stroke="${ribDk}" stroke-width="0.5" />
      <path d="M156,364 L174,404 L164,401 L158,408 L147,364 Z" fill="url(#wrib)" stroke="${ribDk}" stroke-width="0.5" />
      <g transform="translate(150 356)">
        <path d="M0,-28 C9,-30 16,-25 22,-18 C28,-11 31,-2 28,8 C25,18 17,27 6,29 C-4,31 -15,27 -22,19 C-29,11 -31,0 -27,-10 C-24,-19 -17,-25 -8,-27 C-5,-28 -2,-28 0,-28 Z" fill="url(#wax)" stroke="${sealDk}" stroke-width="0.9" />
        <circle cx="0" cy="0" r="20.5" fill="${ribbonColor}" stroke="${sealDk}" stroke-width="1.4" />
        <circle cx="-0.8" cy="-0.8" r="18.2" fill="none" stroke="${sealHi}" stroke-width="0.9" opacity="0.5" />
        <text x="0" y="5.5" text-anchor="middle" font-family="Cormorant Garamond, Playfair Display, serif" font-size="14.5" font-weight="600" letter-spacing="0.5" fill="${monogramColor}">${escapeXml(monogram)}</text>
      </g>
    </g>`
  );
}

function buildBronzeSplitRings(palette: DesignPalette, w: number, h: number): string {
  const splitX = 200;
  const ribbonBase = palette.ornamentColor ? safeHex(palette.ornamentColor, '#DFBA66') : '#DFBA66';
  const gold = safeHex(palette.borderColor, '#E6C265');
  const goldHi = shiftHexBrightness(ribbonBase, 42);
  const goldDk = shiftHexBrightness(ribbonBase, -44);

  return wrapSvg(
    '0 0 300 188',
    w,
    h,
    `<defs>
      <linearGradient id="brRib" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="${goldDk}" />
        <stop offset="22%" stop-color="${goldHi}" />
        <stop offset="50%" stop-color="${ribbonBase}" />
        <stop offset="78%" stop-color="${goldHi}" />
        <stop offset="100%" stop-color="${goldDk}" />
      </linearGradient>
      <linearGradient id="ring" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#FFF3BD" />
        <stop offset="40%" stop-color="${gold}" />
        <stop offset="78%" stop-color="#946B1E" />
        <stop offset="100%" stop-color="#FFF3BD" />
      </linearGradient>
      <filter id="bshd" x="-25%" y="-25%" width="150%" height="150%">
        <feDropShadow dx="1" dy="2" stdDeviation="2.2" flood-color="#2A1B08" flood-opacity="0.34" />
      </filter>
    </defs>
    <g opacity="0.14" stroke="#FFF4D0" fill="none" stroke-width="1.2">
      <path d="M-6,36 C30,12 52,58 24,78 C4,92 10,122 36,118 C64,114 78,76 58,48" />
      <path d="M136,10 C110,28 118,64 146,66 C172,68 182,102 156,124 C132,144 142,174 176,178" />
      <path d="M26,158 C56,136 86,150 96,176" />
      <circle cx="152" cy="40" r="14" stroke-dasharray="3 4" />
      <circle cx="38" cy="126" r="11" stroke-dasharray="2 3" />
    </g>
    <rect x="${splitX}" y="0" width="${300 - splitX}" height="188" fill="#FAF6EE" />
    <g stroke="#B89B72" stroke-width="0.6" opacity="0.72">
      <line x1="${splitX + 16}" y1="30" x2="288" y2="30" />
      <line x1="${splitX + 16}" y1="48" x2="288" y2="48" />
      <line x1="${splitX + 16}" y1="68" x2="288" y2="68" />
    </g>
    <text x="${splitX + 16}" y="86" font-family="Great Vibes, Playfair Display, serif" font-size="13.5" fill="#7E5B26">Table N° ____</text>
    <g transform="translate(252 142)" filter="url(#bshd)">
      <ellipse cx="-8" cy="0" rx="18" ry="19" transform="rotate(-18 -8 0)" fill="none" stroke="url(#ring)" stroke-width="5.2" />
      <ellipse cx="-8" cy="0" rx="18" ry="19" transform="rotate(-18 -8 0)" fill="none" stroke="#FFF3BD" stroke-width="1" opacity="0.75" />
      <ellipse cx="8" cy="6" rx="18" ry="16" transform="rotate(22 8 6)" fill="none" stroke="url(#ring)" stroke-width="5.4" />
      <ellipse cx="8" cy="6" rx="18" ry="16" transform="rotate(22 8 6)" fill="none" stroke="#FFF3BD" stroke-width="1" opacity="0.75" />
      <g transform="translate(-4 -20)">
        <polygon points="0,-6 5,-1 0,5 -5,-1" fill="#FFFFFF" stroke="${gold}" stroke-width="0.9" />
        <line x1="-5" y1="-1" x2="5" y2="-1" stroke="#DCE8FF" stroke-width="0.6" />
        <line x1="0" y1="-6" x2="0" y2="5" stroke="#EEF4FF" stroke-width="0.5" />
        <path d="M0,-12 L0,12 M-10,0 L10,0 M-5,-5 L5,5 M5,-5 L-5,5" stroke="#FFF9D6" stroke-width="0.9" opacity="0.85" />
      </g>
    </g>
    <g filter="url(#bshd)">
      <rect x="${splitX - 9}" y="0" width="18" height="188" fill="url(#brRib)" />
      <line x1="${splitX - 5}" y1="0" x2="${splitX - 5}" y2="188" stroke="${goldHi}" stroke-width="0.6" opacity="0.6" />
      <line x1="${splitX + 5}" y1="0" x2="${splitX + 5}" y2="188" stroke="${goldDk}" stroke-width="0.6" opacity="0.45" />
      <g transform="translate(${splitX} 92)">
        <path d="M-3,3 C-16,18 -26,38 -20,52 L-10,36 L-4,44 Z" fill="url(#brRib)" stroke="${goldDk}" stroke-width="0.5" />
        <path d="M3,3 C16,18 26,38 20,52 L10,36 L4,44 Z" fill="url(#brRib)" stroke="${goldDk}" stroke-width="0.5" />
        <path d="M-2,-2 C-18,-20 -36,-12 -32,4 C-28,18 -12,12 -2,4 Z" fill="url(#brRib)" stroke="${goldDk}" stroke-width="0.6" />
        <path d="M2,-2 C18,-20 36,-12 32,4 C28,18 12,12 2,4 Z" fill="url(#brRib)" stroke="${goldDk}" stroke-width="0.6" />
        <rect x="-7" y="-8" width="14" height="16" rx="4.5" fill="url(#brRib)" stroke="${goldDk}" stroke-width="0.6" />
      </g>
    </g>
    <rect x="3" y="3" width="294" height="182" fill="none" stroke="${gold}" stroke-width="0.7" opacity="0.55" />`
  );
}

function buildFloralVintageTicket(palette: DesignPalette, w: number, h: number): string {
  const gold = safeHex(palette.borderColor, '#C99D4A');
  const roseMid = safeHex(palette.ornamentColor, '#8B152B');
  const bg = safeHex(palette.background, '#FBF6EB');
  const roseHi = isLightHex(bg) ? '#F9DCE0' : shiftHexBrightness(roseMid, 48);
  const roseDark = shiftHexBrightness(roseMid, -34);

  return wrapSvg(
    '0 0 420 156',
    w,
    h,
    `<path d="M22,8 L294,8 A8,8 0 0,0 310,8 L398,8 Q398,22 412,22 L412,134 Q398,134 398,148 L310,148 A8,8 0 0,0 294,148 L22,148 Q22,134 8,134 L8,22 Q22,22 22,8 Z" fill="none" stroke="${gold}" stroke-width="1.9" />
    <path d="M25,13 L291,13 A11,11 0 0,0 313,13 L395,13 Q395,25 407,25 L407,131 Q395,131 395,143 L313,143 A11,11 0 0,0 291,143 L25,143 Q25,131 13,131 L13,25 Q25,25 25,13 Z" fill="none" stroke="${gold}" stroke-width="0.7" opacity="0.7" />
    <g>
      ${leafSvg(22, 56, 135, 0.78, '#7C863B', '#4D5522')}
      ${leafSvg(48, 32, -25, 0.82, '#7C863B', '#4D5522')}
      ${leafSvg(74, 22, -10, 0.74, '#7C863B', '#4D5522')}
      ${leafSvg(18, 36, 95, 0.62, '#7C863B', '#4D5522')}
      ${leafSvg(84, 32, 32, 0.65, gold, '#4D5522')}
      ${roseSvg(62, 26, 0.66, 15, roseMid, shiftHexBrightness(roseMid, 30), roseDark, roseDark)}
      ${roseSvg(38, 36, 0.56, -20, '#F4CFD2', '#FFF5F6', '#D99DA4', '#B57B82')}
      ${roseSvg(28, 54, 0.44, 12, roseMid, roseHi, roseDark, roseDark)}
    </g>
    <g transform="translate(298 148) rotate(180)">
      ${leafSvg(18, 40, 140, 0.7, '#7C863B', '#4D5522')}
      ${leafSvg(46, 26, -20, 0.74, '#7C863B', '#4D5522')}
      ${leafSvg(66, 20, 12, 0.62, gold, '#4D5522')}
      ${roseSvg(34, 24, 0.58, 10, roseMid, shiftHexBrightness(roseMid, 30), roseDark, roseDark)}
      ${roseSvg(56, 34, 0.44, -28, '#F4CFD2', '#FFF5F6', '#D99DA4', '#B57B82')}
    </g>`
  );
}

function buildRoyalCathedral(palette: DesignPalette, monogram: string, w: number, h: number): string {
  const gold = safeHex(palette.ornamentColor || palette.borderColor || palette.accent, '#E9C46A');
  const bg = safeHex(palette.background, '#0A3125');
  const goldHi = shiftHexBrightness(gold, 42);
  const goldDk = shiftHexBrightness(gold, -38);
  const corners = [
    'translate(18 18)',
    'translate(282 18) scale(-1 1)',
    'translate(18 402) scale(1 -1)',
    'translate(282 402) scale(-1 -1)',
  ]
    .map(
      (tf) =>
        `<g transform="${tf}" stroke="${gold}" fill="none" stroke-width="1.05" opacity="0.88">
          <path d="M0,26 C8,18 18,8 26,0" />
          <path d="M0,40 C16,32 32,16 40,0" stroke-width="0.7" opacity="0.7" />
          <circle cx="9" cy="9" r="2.2" fill="${goldHi}" />
        </g>`
    )
    .join('');

  return wrapSvg(
    '0 0 300 420',
    w,
    h,
    `<defs>
      <linearGradient id="catGold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${goldHi}" />
        <stop offset="48%" stop-color="${gold}" />
        <stop offset="100%" stop-color="${goldDk}" />
      </linearGradient>
      <radialGradient id="catGlow" cx="50%" cy="38%" r="55%">
        <stop offset="0%" stop-color="${goldHi}" stop-opacity="0.16" />
        <stop offset="65%" stop-color="${gold}" stop-opacity="0.04" />
        <stop offset="100%" stop-color="#000000" stop-opacity="0.22" />
      </radialGradient>
    </defs>
    <rect x="0" y="0" width="300" height="420" fill="url(#catGlow)" />
    <rect x="12" y="12" width="276" height="396" rx="4" fill="none" stroke="url(#catGold)" stroke-width="1.8" />
    <rect x="17" y="17" width="266" height="386" rx="2" fill="none" stroke="${gold}" stroke-width="0.65" opacity="0.55" />
    <path d="M32,390 L32,126 C32,68 92,36 150,28 C208,36 268,68 268,126 L268,390 Z" fill="none" stroke="url(#catGold)" stroke-width="1.5" opacity="0.92" />
    <path d="M38,384 L38,128 C38,76 96,44 150,36 C204,44 262,76 262,128 L262,384 Z" fill="none" stroke="${gold}" stroke-width="0.65" opacity="0.45" />
    ${corners}
    <g transform="translate(150 30)">
      <polygon points="0,-10 7,0 0,8 -7,0" fill="url(#catGold)" />
      <circle cx="-18" cy="2" r="2.1" fill="${goldHi}" />
      <circle cx="18" cy="2" r="2.1" fill="${goldHi}" />
      <path d="M-36,4 Q-20,0 -10,2 M10,2 Q20,0 36,4" stroke="${gold}" stroke-width="0.9" fill="none" />
    </g>
    <g transform="translate(150 385)">
      <circle cx="0" cy="0" r="16" fill="${bg}" stroke="url(#catGold)" stroke-width="1.6" />
      <circle cx="0" cy="0" r="12.5" fill="none" stroke="${gold}" stroke-width="0.6" opacity="0.75" />
      <text x="0" y="4" text-anchor="middle" font-family="Cormorant Garamond, Playfair Display, serif" font-size="9.5" font-weight="700" fill="${goldHi}">${escapeXml(monogram)}</text>
    </g>`
  );
}

function buildArtDecoGatsby(palette: DesignPalette, monogram: string, w: number, h: number): string {
  const gold = safeHex(palette.ornamentColor || palette.borderColor || palette.accent, '#E8C574');
  const bg = safeHex(palette.background, '#0F1A2E');
  const goldHi = shiftHexBrightness(gold, 42);
  const goldDk = shiftHexBrightness(gold, -38);
  const lightBg = isLightHex(bg);

  const rays = Array.from({ length: 11 }, (_, i) => {
    const a = (-70 + i * 14) * (Math.PI / 180);
    const x2 = (150 + Math.sin(a) * 112).toFixed(1);
    const y2 = (26 + Math.cos(a) * 44).toFixed(1);
    return `<line x1="150" y1="20" x2="${x2}" y2="${y2}" stroke="url(#decoGold)" stroke-width="${i % 2 === 0 ? '1.1' : '0.6'}" opacity="${i % 2 === 0 ? '0.78' : '0.42'}" />`;
  }).join('');

  const corners = [
    'translate(12 12)',
    'translate(288 12) scale(-1 1)',
    'translate(12 408) scale(1 -1)',
    'translate(288 408) scale(-1 -1)',
  ]
    .map(
      (tf) =>
        `<g transform="${tf}" stroke="${gold}" fill="none" stroke-width="0.9">
          <path d="M0,40 L40,40 L40,0" opacity="0.65" />
          <path d="M0,52 L52,52 L52,0" stroke-width="0.55" opacity="0.4" />
          <line x1="12" y1="12" x2="40" y2="40" opacity="0.65" />
          <line x1="12" y1="12" x2="46" y2="18" opacity="0.45" />
          <line x1="12" y1="12" x2="18" y2="46" opacity="0.45" />
          <polygon points="10,4 16,10 10,16 4,10" fill="${goldHi}" stroke="none" opacity="0.85" />
        </g>`
    )
    .join('');

  return wrapSvg(
    '0 0 300 420',
    w,
    h,
    `<defs>
      <linearGradient id="decoGold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${goldHi}" />
        <stop offset="50%" stop-color="${gold}" />
        <stop offset="100%" stop-color="${goldDk}" />
      </linearGradient>
      <radialGradient id="decoGlow" cx="50%" cy="22%" r="60%">
        <stop offset="0%" stop-color="${goldHi}" stop-opacity="${lightBg ? '0.16' : '0.2'}" />
        <stop offset="100%" stop-color="#000000" stop-opacity="0" />
      </radialGradient>
    </defs>
    <rect x="0" y="0" width="300" height="420" fill="url(#decoGlow)" />
    <path d="M28,12 L272,12 L272,22 L288,22 L288,398 L272,398 L272,408 L28,408 L28,398 L12,398 L12,22 L28,22 Z" fill="none" stroke="url(#decoGold)" stroke-width="1.9" />
    <path d="M34,18 L266,18 L266,28 L282,28 L282,392 L266,392 L266,402 L34,402 L34,392 L18,392 L18,28 L34,28 Z" fill="none" stroke="${gold}" stroke-width="0.7" opacity="0.7" />
    ${corners}
    <g opacity="0.72">
      ${rays}
      <path d="M84,22 A66,34 0 0,0 216,22" fill="none" stroke="${gold}" stroke-width="0.9" opacity="0.75" />
      <polygon points="150,11 161,22 150,33 139,22" fill="${bg}" stroke="url(#decoGold)" stroke-width="1.2" />
      <polygon points="150,16 156,22 150,28 144,22" fill="${goldHi}" />
    </g>
    <g transform="translate(150 384)">
      <path d="M-86,0 L-22,0 M22,0 L86,0" stroke="${gold}" stroke-width="0.9" opacity="0.7" />
      <path d="M-54,7 L-18,7 M18,7 L54,7" stroke="${gold}" stroke-width="0.55" opacity="0.45" />
      <polygon points="0,-16 19,0 0,16 -19,0" fill="${bg}" stroke="url(#decoGold)" stroke-width="1.4" />
      <polygon points="0,-12 14,0 0,12 -14,0" fill="none" stroke="${gold}" stroke-width="0.55" opacity="0.7" />
      <text x="0" y="3.5" text-anchor="middle" font-family="Cormorant Garamond, Playfair Display, serif" font-size="9" font-weight="700" letter-spacing="0.6" fill="${goldHi}">${escapeXml(monogram)}</text>
    </g>`
  );
}

function buildBotanicalOliveArch(palette: DesignPalette, w: number, h: number): string {
  const bg = safeHex(palette.background, '#F8F5EE');
  const lightBg = isLightHex(bg);
  const gold = safeHex(palette.borderColor, '#C2A66B');
  const leaf = safeHex(palette.ornamentColor, lightBg ? '#5B7658' : '#8EB08A');
  const leafDk = shiftHexBrightness(leaf, -30);
  const leafLt = shiftHexBrightness(leaf, 28);
  const berry = lightBg ? '#F7EFE0' : shiftHexBrightness(gold, 40);

  const branchContent = `
    <path d="M126,34 C72,42 36,92 32,162 C29,212 34,264 46,306" fill="none" stroke="${leafDk}" stroke-width="1.15" />
    ${leafSvg(108, 38, -162, 0.78, leaf, leafDk, leafLt)}
    ${leafSvg(84, 48, -140, 0.85, leafLt, leafDk)}
    ${leafSvg(66, 66, 152, 0.88, leaf, leafDk, leafLt)}
    ${leafSvg(50, 88, 125, 0.8, leafLt, leafDk)}
    ${leafSvg(38, 118, 104, 0.9, leaf, leafDk, leafLt)}
    ${leafSvg(32, 154, 84, 0.84, leafLt, leafDk)}
    ${leafSvg(34, 194, 76, 0.86, leaf, leafDk)}
    ${leafSvg(38, 236, 68, 0.78, leafLt, leafDk)}
    ${leafSvg(44, 272, 52, 0.7, leaf, leafDk)}
    <circle cx="96" cy="46" r="3" fill="${berry}" stroke="${gold}" stroke-width="0.6" />
    <circle cx="58" cy="78" r="2.7" fill="${berry}" stroke="${gold}" stroke-width="0.6" />
    <circle cx="40" cy="136" r="2.8" fill="${berry}" stroke="${gold}" stroke-width="0.6" />
    <circle cx="40" cy="214" r="2.4" fill="${berry}" stroke="${gold}" stroke-width="0.6" />`;

  return wrapSvg(
    '0 0 300 420',
    w,
    h,
    `<defs>
      <linearGradient id="oliveGold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${shiftHexBrightness(gold, 34)}" />
        <stop offset="55%" stop-color="${gold}" />
        <stop offset="100%" stop-color="${shiftHexBrightness(gold, -28)}" />
      </linearGradient>
    </defs>
    <rect x="14" y="14" width="272" height="392" rx="3" fill="none" stroke="${gold}" stroke-width="0.7" opacity="0.45" />
    <path d="M28,386 L28,148 A122,122 0 0,1 272,148 L272,386 Z" fill="none" stroke="url(#oliveGold)" stroke-width="1.5" opacity="0.88" />
    <path d="M34,380 L34,150 A116,116 0 0,1 266,150 L266,380 Z" fill="none" stroke="${gold}" stroke-width="0.6" opacity="0.48" />
    <g opacity="0.94">${branchContent}</g>
    <g transform="translate(300 0) scale(-1 1)" opacity="0.94">${branchContent}</g>
    <g transform="translate(150 32)">
      <path d="M-2,0 C-14,-11 -26,-6 -24,3 C-22,10 -10,6 -2,2 Z" fill="url(#oliveGold)" />
      <path d="M2,0 C14,-11 26,-6 24,3 C22,10 10,6 2,2 Z" fill="url(#oliveGold)" />
      <path d="M-2,3 L-11,16 M2,3 L11,16" stroke="${gold}" stroke-width="1.4" stroke-linecap="round" />
      <circle cx="0" cy="1" r="3.4" fill="${berry}" stroke="${gold}" stroke-width="0.9" />
    </g>
    <g transform="translate(150 385)">
      <path d="M-64,0 L-18,0 M18,0 L64,0" stroke="${gold}" stroke-width="0.85" />
      ${leafSvg(-2, 0, -172, 0.58, leaf, leafDk)}
      ${leafSvg(2, 0, -8, 0.58, leaf, leafDk)}
      <circle cx="0" cy="0" r="2.6" fill="${gold}" />
    </g>`
  );
}

function buildVelvetRibbonPass(palette: DesignPalette, w: number, h: number): string {
  const gold = safeHex(palette.ornamentColor || palette.borderColor || palette.accent, '#E9C46A');
  const goldHi = shiftHexBrightness(gold, 42);
  const goldDk = shiftHexBrightness(gold, -38);
  const rivets = [
    [20, 20],
    [400, 20],
    [20, 136],
    [400, 136],
  ]
    .map(
      ([cx, cy]) =>
        `<g><circle cx="${cx}" cy="${cy}" r="3.4" fill="url(#vpGold)" stroke="${goldDk}" stroke-width="0.6" /><circle cx="${cx - 0.8}" cy="${cy - 0.8}" r="1" fill="#FFFFFF" opacity="0.65" /></g>`
    )
    .join('');

  return wrapSvg(
    '0 0 420 156',
    w,
    h,
    `<defs>
      <linearGradient id="vpGold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${goldHi}" />
        <stop offset="48%" stop-color="${gold}" />
        <stop offset="100%" stop-color="${goldDk}" />
      </linearGradient>
      <radialGradient id="vpSpot" cx="34%" cy="18%" r="58%">
        <stop offset="0%" stop-color="${goldHi}" stop-opacity="0.2" />
        <stop offset="60%" stop-color="${gold}" stop-opacity="0.05" />
        <stop offset="100%" stop-color="#000000" stop-opacity="0.24" />
      </radialGradient>
    </defs>
    <rect x="0" y="0" width="420" height="156" fill="url(#vpSpot)" />
    <path d="M20,8 L294,8 A9,9 0 0,0 310,8 L400,8 L412,20 L412,136 L400,148 L310,148 A9,9 0 0,0 294,148 L20,148 L8,136 L8,20 Z" fill="none" stroke="url(#vpGold)" stroke-width="2" />
    <path d="M23,13 L291,13 A12,12 0 0,0 313,13 L397,13 L407,23 L407,133 L397,143 L313,143 A12,12 0 0,0 291,143 L23,143 L13,133 L13,23 Z" fill="none" stroke="${gold}" stroke-width="0.7" opacity="0.65" />
    ${rivets}
    <g stroke="${gold}" stroke-width="0.65" opacity="0.52">
      <line x1="26" y1="36" x2="282" y2="36" />
      <line x1="26" y1="126" x2="282" y2="126" />
    </g>
    <polygon points="282,36 286,32 290,36 286,40" fill="${goldHi}" opacity="0.85" />
    <polygon points="282,126 286,122 290,126 286,130" fill="${goldHi}" opacity="0.85" />
    <g stroke="${goldHi}" stroke-width="0.55" opacity="0.14" fill="none">
      <circle cx="24" cy="140" r="32" />
      <circle cx="24" cy="140" r="54" />
      <circle cx="24" cy="140" r="76" />
    </g>`
  );
}

function buildImperialMedallion(palette: DesignPalette, monogram: string, w: number, h: number): string {
  const gold = safeHex(palette.ornamentColor || palette.borderColor || palette.accent, '#ECC872');
  const bg = safeHex(palette.background, '#112548');
  const goldHi = shiftHexBrightness(gold, 42);
  const goldDk = shiftHexBrightness(gold, -38);
  const lightBg = isLightHex(bg);

  const dots: string[] = [];
  for (let x = 32; x <= 268; x += 14) {
    dots.push(`<circle cx="${x}" cy="18" r="1.2" fill="${goldHi}" opacity="0.72" />`);
    dots.push(`<circle cx="${x}" cy="402" r="1.2" fill="${goldHi}" opacity="0.72" />`);
  }
  for (let y = 32; y <= 388; y += 14) {
    dots.push(`<circle cx="18" cy="${y}" r="1.2" fill="${goldHi}" opacity="0.72" />`);
    dots.push(`<circle cx="282" cy="${y}" r="1.2" fill="${goldHi}" opacity="0.72" />`);
  }

  const corners = [
    'translate(12 12)',
    'translate(288 12) scale(-1 1)',
    'translate(12 408) scale(1 -1)',
    'translate(288 408) scale(-1 -1)',
  ]
    .map(
      (tf) =>
        `<g transform="${tf}" stroke="${gold}" fill="none" stroke-width="1.15" opacity="0.9">
          <path d="M0,44 C10,44 14,32 22,22 C32,14 44,10 44,0" />
          <path d="M10,24 C16,24 24,16 24,10" stroke-width="0.75" />
          <circle cx="14" cy="14" r="2.6" fill="${goldHi}" stroke="none" />
        </g>`
    )
    .join('');

  const rays = Array.from({ length: 16 }, (_, i) => {
    const a = (i / 16) * Math.PI * 2;
    const r2 = i % 2 === 0 ? 25 : 20;
    return `<line x1="${(Math.cos(a) * 14).toFixed(1)}" y1="${(Math.sin(a) * 14).toFixed(1)}" x2="${(Math.cos(a) * r2).toFixed(1)}" y2="${(Math.sin(a) * r2).toFixed(1)}" stroke="${gold}" stroke-width="${i % 2 === 0 ? '1' : '0.6'}" opacity="0.72" />`;
  }).join('');

  return wrapSvg(
    '0 0 300 420',
    w,
    h,
    `<defs>
      <linearGradient id="impGold" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${goldHi}" />
        <stop offset="50%" stop-color="${gold}" />
        <stop offset="100%" stop-color="${goldDk}" />
      </linearGradient>
      <radialGradient id="impGlow" cx="50%" cy="42%" r="55%">
        <stop offset="0%" stop-color="${goldHi}" stop-opacity="${lightBg ? '0.14' : '0.15'}" />
        <stop offset="100%" stop-color="#000000" stop-opacity="${lightBg ? '0.04' : '0.24'}" />
      </radialGradient>
    </defs>
    <rect x="0" y="0" width="300" height="420" fill="url(#impGlow)" />
    <rect x="12" y="12" width="276" height="396" rx="3" fill="none" stroke="url(#impGold)" stroke-width="1.7" />
    <rect x="24" y="24" width="252" height="372" rx="1" fill="none" stroke="${gold}" stroke-width="0.6" opacity="0.55" />
    ${dots.join('')}
    ${corners}
    <g transform="translate(150 48)">
      ${rays}
      <circle cx="0" cy="0" r="15" fill="${bg}" stroke="url(#impGold)" stroke-width="1.4" />
      <circle cx="0" cy="0" r="11.5" fill="none" stroke="${gold}" stroke-width="0.55" opacity="0.65" />
      <text x="0" y="3.5" text-anchor="middle" font-family="Cormorant Garamond, Playfair Display, serif" font-size="8.5" font-weight="700" fill="${goldHi}">${escapeXml(monogram)}</text>
    </g>
    <g transform="translate(150 380)">
      <path d="M-64,-7 L64,-7 L56,0 L64,7 L-64,7 L-56,0 Z" fill="none" stroke="url(#impGold)" stroke-width="1.05" opacity="0.88" />
      <line x1="-44" y1="0" x2="-12" y2="0" stroke="${gold}" stroke-width="0.65" opacity="0.65" />
      <line x1="12" y1="0" x2="44" y2="0" stroke="${gold}" stroke-width="0.65" opacity="0.65" />
      <polygon points="0,-4 4,0 0,4 -4,0" fill="${goldHi}" />
    </g>`
  );
}

/**
 * Generates an exact standalone SVG data URL matching LuxuryOrnaments.tsx
 * rasterized at the target 300 DPI canvas pixel dimensions.
 */
export function buildLuxuryOverlaySvgDataUrl(
  styleId: LuxuryStyleId,
  palette: DesignPalette,
  monogramSource: string,
  widthPx: number,
  heightPx: number,
  isTicket: boolean,
  isIdCard: boolean
): string | null {
  if (!styleId || styleId === 'none') return null;
  const monogram = extractEventMonogram(monogramSource || '');
  let svg: string | null = null;

  if (styleId === 'floral_vintage_ticket' || (isTicket && styleId === 'satin_bow_pearl')) {
    svg = buildFloralVintageTicket(palette, widthPx, heightPx);
  } else if (styleId === 'velvet_ribbon_pass') {
    svg = buildVelvetRibbonPass(palette, widthPx, heightPx);
  } else if (styleId === 'bronze_split_rings') {
    svg = buildBronzeSplitRings(palette, widthPx, heightPx);
  } else if (styleId === 'embossed_rose') {
    svg = buildEmbossedRose(palette, widthPx, heightPx);
  } else if (styleId === 'satin_bow_pearl') {
    svg = buildSatinBowPearl(palette, widthPx, heightPx);
  } else if (styleId === 'wax_seal_ribbon') {
    if (isIdCard) return null;
    svg = buildWaxSealRibbon(palette, monogram, widthPx, heightPx);
  } else if (styleId === 'royal_cathedral') {
    svg = buildRoyalCathedral(palette, monogram, widthPx, heightPx);
  } else if (styleId === 'art_deco_gatsby') {
    svg = buildArtDecoGatsby(palette, monogram, widthPx, heightPx);
  } else if (styleId === 'botanical_olive_arch') {
    svg = buildBotanicalOliveArch(palette, widthPx, heightPx);
  } else if (styleId === 'imperial_medallion') {
    svg = buildImperialMedallion(palette, monogram, widthPx, heightPx);
  }

  if (!svg) return null;
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}
