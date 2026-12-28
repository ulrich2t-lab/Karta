import React, { useId } from 'react';
import type { DesignPalette, LuxuryStyleId } from '../types/karta.ts';
import {
  extractEventMonogram,
  isLightHex,
  shiftHexBrightness,
} from '../data/luxuryStyles.ts';

interface LuxuryOrnamentsProps {
  styleId: LuxuryStyleId;
  palette: DesignPalette;
  monogramSource?: string;
  isTicket?: boolean;
  isIdCard?: boolean;
  compact?: boolean;
}

/**
 * Reusable layered botanical rose rendered purely in crisp vector SVG.
 * Supports both full-color shaded petals (satin bow / vintage floral ticket)
 * and blind-embossed tone-on-tone 3D letterpress relief.
 */
const RoseBlossom: React.FC<{
  x: number;
  y: number;
  scale?: number;
  rotate?: number;
  primary: string;
  highlight: string;
  deep: string;
  stroke: string;
  strokeWidth?: number;
}> = ({ x, y, scale = 1, rotate = 0, primary, highlight, deep, stroke, strokeWidth = 0.7 }) => (
  <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
    {/* Outer petals */}
    <path
      d="M0,-28 C12,-28 24,-18 22,-4 C27,8 17,22 4,22 C-4,28 -18,24 -22,12 C-28,2 -22,-14 -12,-20 C-8,-26 -4,-28 0,-28Z"
      fill={primary}
      stroke={stroke}
      strokeWidth={strokeWidth}
    />
    <path
      d="M-2,-23 C9,-22 18,-13 17,-2 C20,8 12,17 2,18 C-7,20 -17,15 -19,5 C-21,-5 -15,-16 -5,-20Z"
      fill={highlight}
      stroke={stroke}
      strokeWidth={strokeWidth}
    />
    {/* Mid petals */}
    <path
      d="M-12,-10 C-6,-18 8,-18 13,-8 C17,2 10,13 0,14 C-10,14 -16,4 -12,-10Z"
      fill={primary}
      stroke={stroke}
      strokeWidth={strokeWidth}
    />
    <path
      d="M-8,-6 C-3,-13 7,-12 9,-4 C12,3 6,10 -1,10 C-8,10 -11,2 -8,-6Z"
      fill={deep}
      stroke={stroke}
      strokeWidth={strokeWidth}
      opacity={0.72}
    />
    {/* Spiral inner heart */}
    <path
      d="M-5,-2 C-2,-8 6,-7 6,-1 C6,5 -2,6 -4,2 C-5,-1 -2,-4 1,-3 C3,-2 3,2 0,2"
      fill="none"
      stroke={highlight}
      strokeWidth={strokeWidth * 1.45}
      strokeLinecap="round"
    />
    <path
      d="M-4,-1 C-2,-5 4,-5 4,-1 C4,3 -1,4 -2,1"
      fill="none"
      stroke={stroke}
      strokeWidth={strokeWidth * 1.1}
      strokeLinecap="round"
      opacity={0.85}
    />
  </g>
);

const LeafSprig: React.FC<{
  x: number;
  y: number;
  rotate?: number;
  scale?: number;
  fill: string;
  stroke: string;
  vein?: string;
}> = ({ x, y, rotate = 0, scale = 1, fill, stroke, vein }) => (
  <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${scale})`}>
    <path
      d="M0,0 C8,-6 18,-6 26,0 C18,6 8,6 0,0Z"
      fill={fill}
      stroke={stroke}
      strokeWidth={0.65}
    />
    <path
      d="M2,0 L22,0"
      stroke={vein || stroke}
      strokeWidth={0.55}
      opacity={0.65}
    />
  </g>
);

const TinyFlower: React.FC<{
  x: number;
  y: number;
  scale?: number;
  petal: string;
  stroke: string;
  center: string;
}> = ({ x, y, scale = 1, petal, stroke, center }) => (
  <g transform={`translate(${x} ${y}) scale(${scale})`}>
    {[0, 72, 144, 216, 288].map((deg) => (
      <ellipse
        key={deg}
        cx={0}
        cy={-7}
        rx={4.2}
        ry={6}
        transform={`rotate(${deg})`}
        fill={petal}
        stroke={stroke}
        strokeWidth={0.5}
      />
    ))}
    <circle cx={0} cy={0} r={2.8} fill={center} stroke={stroke} strokeWidth={0.45} />
  </g>
);

/**
 * 1. Blind-Embossed Rose Relief (Prototype #3, elevated)
 * Sculpted tone-on-tone 3D raised paper roses, cascading leaves & rococo scrolls.
 */
const EmbossedRoseLayer: React.FC<{ palette: DesignPalette }> = ({ palette }) => {
  const uid = useId().replace(/:/g, '');
  const lightBg = isLightHex(palette.background);
  const paper = palette.background;
  const hi = lightBg ? shiftHexBrightness(paper, 16) : shiftHexBrightness(paper, 28);
  const mid = lightBg ? shiftHexBrightness(paper, -4) : shiftHexBrightness(paper, 14);
  const deep = lightBg ? shiftHexBrightness(paper, -20) : shiftHexBrightness(paper, -14);
  const line = lightBg ? shiftHexBrightness(paper, -38) : palette.accent;
  const frameAccent = lightBg ? shiftHexBrightness(paper, -24) : palette.accent;

  return (
    <svg
      viewBox="0 0 300 420"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <filter id={`emb_${uid}`} x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="1.8" dy="2.2" stdDeviation="1.9" floodColor={deep} floodOpacity="0.65" />
          <feDropShadow dx="-1.1" dy="-1.1" stdDeviation="1.2" floodColor={hi} floodOpacity="0.85" />
        </filter>
        <radialGradient id={`embGlow_${uid}`} cx="50%" cy="46%" r="60%">
          <stop offset="0%" stopColor={hi} stopOpacity="0.28" />
          <stop offset="100%" stopColor={deep} stopOpacity="0.16" />
        </radialGradient>
      </defs>

      {/* Cotton letterpress sheen */}
      <rect x="0" y="0" width="300" height="420" fill={`url(#embGlow_${uid})`} />

      {/* Outer & inner raised relief frame */}
      <g filter={`url(#emb_${uid})`}>
        <rect
          x="14"
          y="14"
          width="272"
          height="392"
          rx="2"
          fill="none"
          stroke={frameAccent}
          strokeWidth="2.4"
          opacity="0.85"
        />
        <rect
          x="20"
          y="20"
          width="260"
          height="380"
          rx="1"
          fill="none"
          stroke={hi}
          strokeWidth="1.2"
          opacity="0.9"
        />
        <rect
          x="22"
          y="22"
          width="256"
          height="376"
          fill="none"
          stroke={line}
          strokeWidth="0.7"
          opacity="0.55"
        />

        {/* Rococo corner scroll — top-right */}
        <g transform="translate(284 16)">
          <path
            d="M0,0 C-18,0 -34,4 -42,16 C-34,12 -22,12 -14,20 C-8,26 -10,36 -18,34 C-22,32 -22,26 -17,25"
            fill={mid}
            stroke={line}
            strokeWidth="0.9"
          />
          <path
            d="M0,0 C0,18 -4,34 -16,42 C-12,34 -12,22 -20,14"
            fill={mid}
            stroke={line}
            strokeWidth="0.9"
          />
          <circle cx="-10" cy="10" r="3" fill={hi} stroke={line} strokeWidth="0.7" />
        </g>

        {/* Rococo corner scroll — bottom-left */}
        <g transform="translate(16 404) rotate(180)">
          <path
            d="M0,0 C-18,0 -34,4 -42,16 C-34,12 -22,12 -14,20 C-8,26 -10,36 -18,34 C-22,32 -22,26 -17,25"
            fill={mid}
            stroke={line}
            strokeWidth="0.9"
          />
          <path
            d="M0,0 C0,18 -4,34 -16,42 C-12,34 -12,22 -20,14"
            fill={mid}
            stroke={line}
            strokeWidth="0.9"
          />
          <circle cx="-10" cy="10" r="3" fill={hi} stroke={line} strokeWidth="0.7" />
        </g>

        {/* Top-left embossed rose garland */}
        <g>
          <path
            d="M36,158 C18,128 24,84 44,54 C68,24 114,20 158,28"
            fill="none"
            stroke={line}
            strokeWidth="1.2"
          />
          <LeafSprig x={22} y={84} rotate={-48} scale={1.08} fill={mid} stroke={line} vein={hi} />
          <LeafSprig x={20} y={118} rotate={-65} scale={0.95} fill={mid} stroke={line} vein={hi} />
          <LeafSprig x={32} y={142} rotate={120} scale={0.85} fill={mid} stroke={line} vein={hi} />
          <LeafSprig x={48} y={66} rotate={20} scale={1.02} fill={mid} stroke={line} vein={hi} />
          <LeafSprig x={84} y={24} rotate={-16} scale={1.08} fill={mid} stroke={line} vein={hi} />
          <LeafSprig x={118} y={22} rotate={14} scale={0.98} fill={mid} stroke={line} vein={hi} />
          <LeafSprig x={136} y={32} rotate={52} scale={0.82} fill={mid} stroke={line} vein={hi} />
          <TinyFlower x={56} y={96} scale={0.95} petal={hi} stroke={line} center={mid} />
          <TinyFlower x={112} y={40} scale={0.82} petal={hi} stroke={line} center={mid} />
          <RoseBlossom x={52} y={46} scale={1.08} rotate={-15} primary={mid} highlight={hi} deep={deep} stroke={line} />
          <RoseBlossom x={29} y={76} scale={0.56} rotate={25} primary={mid} highlight={hi} deep={deep} stroke={line} />
        </g>

        {/* Bottom-right embossed rose garland (mirrored beauty) */}
        <g transform="translate(300 420) rotate(180)">
          <path
            d="M36,158 C18,128 24,84 44,54 C68,24 114,20 158,28"
            fill="none"
            stroke={line}
            strokeWidth="1.2"
          />
          <LeafSprig x={22} y={84} rotate={-48} scale={1.08} fill={mid} stroke={line} vein={hi} />
          <LeafSprig x={20} y={118} rotate={-65} scale={0.95} fill={mid} stroke={line} vein={hi} />
          <LeafSprig x={32} y={142} rotate={120} scale={0.85} fill={mid} stroke={line} vein={hi} />
          <LeafSprig x={48} y={66} rotate={20} scale={1.02} fill={mid} stroke={line} vein={hi} />
          <LeafSprig x={84} y={24} rotate={-16} scale={1.08} fill={mid} stroke={line} vein={hi} />
          <LeafSprig x={118} y={22} rotate={14} scale={0.98} fill={mid} stroke={line} vein={hi} />
          <TinyFlower x={56} y={96} scale={0.95} petal={hi} stroke={line} center={mid} />
          <TinyFlower x={112} y={40} scale={0.82} petal={hi} stroke={line} center={mid} />
          <RoseBlossom x={52} y={46} scale={1.08} rotate={18} primary={mid} highlight={hi} deep={deep} stroke={line} />
          <RoseBlossom x={86} y={32} scale={0.58} rotate={-22} primary={mid} highlight={hi} deep={deep} stroke={line} />
        </g>
      </g>
    </svg>
  );
};

/**
 * 2. Satin Bow & Pearl Brooch Suite (Prototype #4, elevated)
 * Concave notched corners, double gold frame, 3D champagne satin bow with oval pearl brooch,
 * flanking botanical sprigs & corner blush roses.
 */
const SatinBowPearlLayer: React.FC<{ palette: DesignPalette }> = ({ palette }) => {
  const uid = useId().replace(/:/g, '');
  const lightBg = isLightHex(palette.background);
  const gold = palette.borderColor || '#C9A461';
  const goldHi = shiftHexBrightness(gold, 42);
  const goldDk = shiftHexBrightness(gold, -32);
  const ribbonBase = palette.ornamentColor
    ? palette.ornamentColor
    : lightBg
      ? '#E8CFA6'
      : shiftHexBrightness(palette.accent, 8);
  const ribbonHi = isLightHex(ribbonBase) ? '#FFF5DF' : shiftHexBrightness(ribbonBase, 42);
  const ribbonDk = shiftHexBrightness(ribbonBase, -38);
  const leafFill = lightBg ? '#8FA068' : shiftHexBrightness(palette.accent, -24);
  const leafStroke = lightBg ? '#5C6B3D' : '#3E4B28';
  const roseBase = lightBg ? '#F6E1CE' : shiftHexBrightness(palette.accent, 22);
  const roseHi = '#FFF9F2';
  const roseDeep = lightBg ? '#DFB997' : shiftHexBrightness(palette.accent, -16);

  return (
    <svg
      viewBox="0 0 300 420"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`rib_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={ribbonHi} />
          <stop offset="32%" stopColor={ribbonBase} />
          <stop offset="68%" stopColor={ribbonDk} />
          <stop offset="100%" stopColor={ribbonHi} />
        </linearGradient>
        <linearGradient id={`ribTail_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={ribbonDk} />
          <stop offset="35%" stopColor={ribbonBase} />
          <stop offset="78%" stopColor={ribbonHi} />
          <stop offset="100%" stopColor={ribbonBase} />
        </linearGradient>
        <radialGradient id={`pearl_${uid}`} cx="36%" cy="32%" r="65%">
          <stop offset="0%" stopColor="#FFFFFF" />
          <stop offset="48%" stopColor="#F5ECE1" />
          <stop offset="85%" stopColor="#D6C7B5" />
          <stop offset="100%" stopColor="#B8A38C" />
        </radialGradient>
        <filter id={`shd_${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="3.5" stdDeviation="3.2" floodColor="#5C4426" floodOpacity="0.28" />
        </filter>
      </defs>

      {/* Outer & inner gold frame with concave notched corners */}
      <path
        d="M28,14 L272,14 Q272,28 286,28 L286,392 Q272,392 272,406 L28,406 Q28,392 14,392 L14,28 Q28,28 28,14 Z"
        fill="none"
        stroke={gold}
        strokeWidth="1.5"
        opacity="0.92"
      />
      <path
        d="M32,19 L268,19 Q268,32 281,32 L281,388 Q268,388 268,401 L32,401 Q32,388 19,388 L19,32 Q32,32 32,19 Z"
        fill="none"
        stroke={gold}
        strokeWidth="0.65"
        opacity="0.65"
      />

      {/* Top botanical eucalyptus sprigs flanking the bow */}
      <g opacity="0.92">
        <path d="M148,34 Q112,26 84,42" fill="none" stroke={leafStroke} strokeWidth="1" />
        <path d="M152,34 Q188,26 216,42" fill="none" stroke={leafStroke} strokeWidth="1" />
        <LeafSprig x={122} y={32} rotate={-160} scale={0.78} fill={leafFill} stroke={leafStroke} />
        <LeafSprig x={106} y={35} rotate={155} scale={0.72} fill={leafFill} stroke={leafStroke} />
        <LeafSprig x={112} y={32} rotate={-125} scale={0.6} fill={goldHi} stroke={goldDk} />
        <LeafSprig x={178} y={32} rotate={-20} scale={0.78} fill={leafFill} stroke={leafStroke} />
        <LeafSprig x={194} y={35} rotate={25} scale={0.72} fill={leafFill} stroke={leafStroke} />
        <LeafSprig x={188} y={32} rotate={-55} scale={0.6} fill={goldHi} stroke={goldDk} />
        <circle cx={96} cy={40} r={2.3} fill={roseHi} stroke={gold} strokeWidth={0.5} />
        <circle cx={204} cy={40} r={2.3} fill={roseHi} stroke={gold} strokeWidth={0.5} />
      </g>

      {/* Sculpted 3D Champagne Satin Bow + Pearl & Gold Brooch */}
      <g transform="translate(150 38)" filter={`url(#shd_${uid})`}>
        {/* Flowing ribbon tails */}
        <path
          d="M-6,4 C-22,22 -42,40 -62,48 L-48,35 L-56,28 C-38,22 -18,12 -6,0 Z"
          fill={`url(#ribTail_${uid})`}
          stroke={ribbonDk}
          strokeWidth="0.6"
        />
        <path
          d="M6,4 C22,22 42,40 62,48 L48,35 L56,28 C38,22 18,12 6,0 Z"
          fill={`url(#ribTail_${uid})`}
          stroke={ribbonDk}
          strokeWidth="0.6"
        />
        {/* Left & right pleated loops */}
        <path
          d="M-4,-2 C-24,-22 -52,-20 -54,-3 C-55,14 -28,15 -4,5 Z"
          fill={`url(#rib_${uid})`}
          stroke={ribbonDk}
          strokeWidth="0.7"
        />
        <path
          d="M-6,1 C-22,-10 -41,-10 -43,-2 C-34,-2 -18,1 -6,3 Z"
          fill={ribbonDk}
          opacity="0.28"
        />
        <path
          d="M4,-2 C24,-22 52,-20 54,-3 C55,14 28,15 4,5 Z"
          fill={`url(#rib_${uid})`}
          stroke={ribbonDk}
          strokeWidth="0.7"
        />
        <path
          d="M6,1 C22,-10 41,-10 43,-2 C34,-2 18,1 6,3 Z"
          fill={ribbonDk}
          opacity="0.28"
        />
        {/* Center knot fold */}
        <rect
          x="-11"
          y="-10"
          width="22"
          height="20"
          rx="6"
          fill={`url(#rib_${uid})`}
          stroke={ribbonDk}
          strokeWidth="0.6"
        />
        {/* Beaded gold halo setting */}
        <ellipse cx="0" cy="0" rx="10.5" ry="12.5" fill={goldHi} stroke={goldDk} strokeWidth="0.9" />
        {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((deg) => (
          <circle
            key={deg}
            cx={Math.cos((deg * Math.PI) / 180) * 8.6}
            cy={Math.sin((deg * Math.PI) / 180) * 10.6}
            r="1.15"
            fill="#FFFFFF"
            opacity="0.95"
          />
        ))}
        {/* Lustrous oval pearl cabochon */}
        <ellipse cx="0" cy="0" rx="6.6" ry="8.4" fill={`url(#pearl_${uid})`} />
        <ellipse cx="-2" cy="-3" rx="2" ry="2.8" fill="#FFFFFF" opacity="0.72" />
      </g>

      {/* Bottom-right blush rose cluster */}
      <g opacity="0.94">
        <LeafSprig x={222} y={386} rotate={-150} scale={0.95} fill={leafFill} stroke={leafStroke} />
        <LeafSprig x={244} y={362} rotate={-110} scale={0.9} fill={leafFill} stroke={leafStroke} />
        <LeafSprig x={264} y={336} rotate={-85} scale={0.85} fill={leafFill} stroke={leafStroke} />
        <LeafSprig x={200} y={396} rotate={-172} scale={0.78} fill={goldHi} stroke={goldDk} />
        <TinyFlower x={236} y={346} scale={0.65} petal={roseHi} stroke={gold} center={gold} />
        <RoseBlossom
          x={256}
          y={374}
          scale={0.86}
          rotate={-12}
          primary={roseBase}
          highlight={roseHi}
          deep={roseDeep}
          stroke={shiftHexBrightness(roseDeep, -22)}
        />
        <RoseBlossom
          x={226}
          y={390}
          scale={0.5}
          rotate={18}
          primary={roseBase}
          highlight={roseHi}
          deep={roseDeep}
          stroke={shiftHexBrightness(roseDeep, -22)}
        />
      </g>

      {/* Delicate bottom-left balancing leaf */}
      <g opacity="0.7">
        <LeafSprig x={32} y={394} rotate={-18} scale={0.72} fill={leafFill} stroke={leafStroke} />
        <LeafSprig x={42} y={384} rotate={-46} scale={0.58} fill={goldHi} stroke={goldDk} />
      </g>
    </svg>
  );
};

/**
 * 3. Haute Couture Wax Seal & Horizontal Silk Ribbon (Prototype #5, elevated)
 * Clean editorial card wrapped with a pleated silk ribbon band & 3D monogram wax seal.
 */
const WaxSealRibbonLayer: React.FC<{
  palette: DesignPalette;
  monogram: string;
}> = ({ palette, monogram }) => {
  const uid = useId().replace(/:/g, '');
  const ribbonColor = palette.ornamentColor || palette.accent || '#6F1426';
  const isIvorySeal = isLightHex(ribbonColor);
  const ribHi = isIvorySeal ? shiftHexBrightness(ribbonColor, 18) : shiftHexBrightness(ribbonColor, 42);
  const ribMid = ribbonColor;
  const ribDk = shiftHexBrightness(ribbonColor, -34);
  const sealHi = isIvorySeal ? '#FFFDF8' : shiftHexBrightness(ribbonColor, 54);
  const sealMid = ribbonColor;
  const sealDk = shiftHexBrightness(ribbonColor, -42);
  const monogramColor = isIvorySeal ? shiftHexBrightness(ribbonColor, -56) : '#FCEFE3';

  return (
    <svg
      viewBox="0 0 300 420"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`wrib_${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor={ribDk} />
          <stop offset="22%" stopColor={ribHi} />
          <stop offset="48%" stopColor={ribMid} />
          <stop offset="72%" stopColor={ribHi} />
          <stop offset="100%" stopColor={ribDk} />
        </linearGradient>
        <radialGradient id={`wax_${uid}`} cx="35%" cy="30%" r="68%">
          <stop offset="0%" stopColor={sealHi} />
          <stop offset="45%" stopColor={sealMid} />
          <stop offset="88%" stopColor={sealDk} />
          <stop offset="100%" stopColor={shiftHexBrightness(sealDk, -18)} />
        </radialGradient>
        <filter id={`wshd_${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="0" dy="3" stdDeviation="3.2" floodColor="#1A0C0F" floodOpacity="0.32" />
        </filter>
      </defs>

      {/* Subtle inner couture blind frame */}
      <rect
        x="14"
        y="14"
        width="272"
        height="392"
        fill="none"
        stroke={palette.borderColor || ribbonColor}
        strokeWidth="0.7"
        opacity="0.32"
      />

      {/* Horizontal silk belly-band ribbon near the bottom */}
      <g filter={`url(#wshd_${uid})`}>
        <rect x="0" y="346" width="300" height="20" fill={`url(#wrib_${uid})`} />
        <line x1="0" y1="350" x2="300" y2="350" stroke={ribHi} strokeWidth="0.7" opacity="0.55" />
        <line x1="0" y1="362" x2="300" y2="362" stroke={ribDk} strokeWidth="0.7" opacity="0.55" />

        {/* Crossed ribbon tails hanging under wax seal */}
        <path
          d="M144,364 L126,404 L136,401 L142,408 L153,364 Z"
          fill={`url(#wrib_${uid})`}
          stroke={ribDk}
          strokeWidth="0.5"
        />
        <path
          d="M156,364 L174,404 L164,401 L158,408 L147,364 Z"
          fill={`url(#wrib_${uid})`}
          stroke={ribDk}
          strokeWidth="0.5"
        />

        {/* Organic hand-poured 3D Wax Seal */}
        <g transform="translate(150 356)">
          <path
            d="M0,-28 C9,-30 16,-25 22,-18 C28,-11 31,-2 28,8 C25,18 17,27 6,29 C-4,31 -15,27 -22,19 C-29,11 -31,0 -27,-10 C-24,-19 -17,-25 -8,-27 C-5,-28 -2,-28 0,-28 Z"
            fill={`url(#wax_${uid})`}
            stroke={sealDk}
            strokeWidth="0.9"
          />
          {/* Inner pressed rim */}
          <circle
            cx="0"
            cy="0"
            r="20.5"
            fill={sealMid}
            stroke={sealDk}
            strokeWidth="1.4"
          />
          <circle
            cx="-0.8"
            cy="-0.8"
            r="18.2"
            fill="none"
            stroke={sealHi}
            strokeWidth="0.9"
            opacity="0.5"
          />
          {/* Monogram stamped in relief */}
          <text
            x="0"
            y="5.5"
            textAnchor="middle"
            fontFamily="Cormorant Garamond, Playfair Display, serif"
            fontSize="14.5"
            fontWeight="600"
            letterSpacing="0.5"
            fill={monogramColor}
          >
            {monogram}
          </text>
        </g>
      </g>
    </svg>
  );
};

/**
 * 4. Bronze Satin Split & Interlocking Gold Wedding Rings (Prototype #1, elevated)
 * Left 66% rich metallic bronze/palette damask panel, right 34% warm pearl-ivory guest lines panel,
 * divided by vertical satin ribbon with sculpted 3D bow & sparkling interlocking gold rings!
 */
const BronzeSplitRingsLayer: React.FC<{ palette: DesignPalette }> = ({ palette }) => {
  const uid = useId().replace(/:/g, '');
  const splitX = 200; // 66.7%
  const ribbonBase = palette.ornamentColor || '#DFBA66';
  const gold = palette.borderColor || '#E6C265';
  const goldHi = shiftHexBrightness(ribbonBase, 42);
  const goldDk = shiftHexBrightness(ribbonBase, -44);
  const rightPaper = '#FAF6EE';

  return (
    <svg
      viewBox="0 0 300 188"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`brRib_${uid}`} x1="0%" y1="0%" x2="100%" y2="0%">
          <stop offset="0%" stopColor={goldDk} />
          <stop offset="22%" stopColor={goldHi} />
          <stop offset="50%" stopColor={ribbonBase} />
          <stop offset="78%" stopColor={goldHi} />
          <stop offset="100%" stopColor={goldDk} />
        </linearGradient>
        <linearGradient id={`ring_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={goldHi} />
          <stop offset="40%" stopColor={gold} />
          <stop offset="78%" stopColor={goldDk} />
          <stop offset="100%" stopColor={goldHi} />
        </linearGradient>
        <filter id={`bshd_${uid}`} x="-25%" y="-25%" width="150%" height="150%">
          <feDropShadow dx="1" dy="2" stdDeviation="2.2" floodColor="#2A1B08" floodOpacity="0.34" />
        </filter>
      </defs>

      {/* Subtle damask arabesque swirl on left panel */}
      <g opacity="0.14" stroke="#FFF4D0" fill="none" strokeWidth="1.2">
        <path d="M-6,36 C30,12 52,58 24,78 C4,92 10,122 36,118 C64,114 78,76 58,48" />
        <path d="M136,10 C110,28 118,64 146,66 C172,68 182,102 156,124 C132,144 142,174 176,178" />
        <path d="M26,158 C56,136 86,150 96,176" />
        <circle cx="152" cy="40" r="14" strokeDasharray="3 4" />
        <circle cx="38" cy="126" r="11" strokeDasharray="2 3" />
      </g>

      {/* Right ivory guest panel */}
      <rect x={splitX} y="0" width={300 - splitX} height="188" fill={rightPaper} />

      {/* Delicate guest name lines & Table N° label */}
      <g stroke="#B89B72" strokeWidth="0.6" opacity="0.72">
        <line x1={splitX + 16} y1="30" x2="288" y2="30" />
        <line x1={splitX + 16} y1="48" x2="288" y2="48" />
        <line x1={splitX + 16} y1="68" x2="288" y2="68" />
      </g>
      <text
        x={splitX + 16}
        y="86"
        fontFamily="Great Vibes, Playfair Display, serif"
        fontSize="13.5"
        fill="#7E5B26"
      >
        Table N° ____
      </text>

      {/* Interlocking Gold Wedding Rings + sparkling diamond solitaire */}
      <g transform="translate(252 142)" filter={`url(#bshd_${uid})`}>
        {/* Back ring */}
        <ellipse
          cx="-8"
          cy="0"
          rx="18"
          ry="19"
          transform="rotate(-18 -8 0)"
          fill="none"
          stroke={`url(#ring_${uid})`}
          strokeWidth="5.2"
        />
        <ellipse
          cx="-8"
          cy="0"
          rx="18"
          ry="19"
          transform="rotate(-18 -8 0)"
          fill="none"
          stroke={goldHi}
          strokeWidth="1"
          opacity="0.75"
        />
        {/* Front ring */}
        <ellipse
          cx="8"
          cy="6"
          rx="18"
          ry="16"
          transform="rotate(22 8 6)"
          fill="none"
          stroke={`url(#ring_${uid})`}
          strokeWidth="5.4"
        />
        <ellipse
          cx="8"
          cy="6"
          rx="18"
          ry="16"
          transform="rotate(22 8 6)"
          fill="none"
          stroke={goldHi}
          strokeWidth="1"
          opacity="0.75"
        />
        {/* Diamond solitaire */}
        <g transform="translate(-4 -20)">
          <polygon points="0,-6 5,-1 0,5 -5,-1" fill="#FFFFFF" stroke={gold} strokeWidth="0.9" />
          <line x1="-5" y1="-1" x2="5" y2="-1" stroke="#DCE8FF" strokeWidth="0.6" />
          <line x1="0" y1="-6" x2="0" y2="5" stroke="#EEF4FF" strokeWidth="0.5" />
          {/* Starburst sparkle */}
          <path d="M0,-12 L0,12 M-10,0 L10,0 M-5,-5 L5,5 M5,-5 L-5,5" stroke="#FFF9D6" strokeWidth="0.9" opacity="0.85" />
        </g>
      </g>

      {/* Vertical satin champagne-gold ribbon dividing both halves */}
      <g filter={`url(#bshd_${uid})`}>
        <rect x={splitX - 9} y="0" width="18" height="188" fill={`url(#brRib_${uid})`} />
        <line x1={splitX - 5} y1="0" x2={splitX - 5} y2="188" stroke={goldHi} strokeWidth="0.6" opacity="0.6" />
        <line x1={splitX + 5} y1="0" x2={splitX + 5} y2="188" stroke={goldDk} strokeWidth="0.6" opacity="0.45" />

        {/* 3D vertical ribbon bow */}
        <g transform={`translate(${splitX} 92)`}>
          <path
            d="M-3,3 C-16,18 -26,38 -20,52 L-10,36 L-4,44 Z"
            fill={`url(#brRib_${uid})`}
            stroke={goldDk}
            strokeWidth="0.5"
          />
          <path
            d="M3,3 C16,18 26,38 20,52 L10,36 L4,44 Z"
            fill={`url(#brRib_${uid})`}
            stroke={goldDk}
            strokeWidth="0.5"
          />
          <path
            d="M-2,-2 C-18,-20 -36,-12 -32,4 C-28,18 -12,12 -2,4 Z"
            fill={`url(#brRib_${uid})`}
            stroke={goldDk}
            strokeWidth="0.6"
          />
          <path
            d="M2,-2 C18,-20 36,-12 32,4 C28,18 12,12 2,4 Z"
            fill={`url(#brRib_${uid})`}
            stroke={goldDk}
            strokeWidth="0.6"
          />
          <rect
            x="-7"
            y="-8"
            width="14"
            height="16"
            rx="4.5"
            fill={`url(#brRib_${uid})`}
            stroke={goldDk}
            strokeWidth="0.6"
          />
        </g>
      </g>

      {/* Outer crisp gold hairline */}
      <rect x="3" y="3" width="294" height="182" fill="none" stroke={gold} strokeWidth="0.7" opacity="0.55" />
    </svg>
  );
};

/**
 * 5. Vintage Scalloped & Notched Floral Ticket (Prototype #2, elevated)
 * Concave scalloped corners, double golden inner frame, crimson/blush rose corner bouquets,
 * olive-gold foliage & subtle date divider rule.
 */
const FloralVintageTicketLayer: React.FC<{ palette: DesignPalette }> = ({ palette }) => {
  const gold = palette.borderColor || '#C99D4A';
  const roseDeep = palette.ornamentColor || '#8B152B';
  const roseHi = isLightHex(palette.background) ? '#F9DCE0' : shiftHexBrightness(roseDeep, 48);
  const roseMid = roseDeep;
  const roseDark = shiftHexBrightness(roseDeep, -34);
  const blushBase = '#F4CFD2';
  const blushHi = '#FFF5F6';
  const blushDeep = '#D99DA4';
  const leaf = '#7C863B';
  const leafDark = '#4D5522';

  return (
    <svg
      viewBox="0 0 420 156"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      {/* Double scalloped gold ticket frame */}
      <path
        d="M22,8 L294,8 A8,8 0 0,0 310,8 L398,8 Q398,22 412,22 L412,134 Q398,134 398,148 L310,148 A8,8 0 0,0 294,148 L22,148 Q22,134 8,134 L8,22 Q22,22 22,8 Z"
        fill="none"
        stroke={gold}
        strokeWidth="1.9"
      />
      <path
        d="M25,13 L291,13 A11,11 0 0,0 313,13 L395,13 Q395,25 407,25 L407,131 Q395,131 395,143 L313,143 A11,11 0 0,0 291,143 L25,143 Q25,131 13,131 L13,25 Q25,25 25,13 Z"
        fill="none"
        stroke={gold}
        strokeWidth="0.7"
        opacity="0.7"
      />

      {/* Top-left rich rose bouquet */}
      <g>
        <LeafSprig x={22} y={56} rotate={135} scale={0.78} fill={leaf} stroke={leafDark} />
        <LeafSprig x={48} y={32} rotate={-25} scale={0.82} fill={leaf} stroke={leafDark} />
        <LeafSprig x={74} y={22} rotate={-10} scale={0.74} fill={leaf} stroke={leafDark} />
        <LeafSprig x={18} y={36} rotate={95} scale={0.62} fill={leaf} stroke={leafDark} />
        <LeafSprig x={84} y={32} rotate={32} scale={0.65} fill={gold} stroke={leafDark} />
        <RoseBlossom
          x={62}
          y={26}
          scale={0.66}
          rotate={15}
          primary={roseMid}
          highlight={shiftHexBrightness(roseMid, 30)}
          deep={roseDark}
          stroke={roseDark}
        />
        <RoseBlossom
          x={38}
          y={36}
          scale={0.56}
          rotate={-20}
          primary={blushBase}
          highlight={blushHi}
          deep={blushDeep}
          stroke={shiftHexBrightness(blushDeep, -26)}
        />
        <RoseBlossom
          x={28}
          y={54}
          scale={0.44}
          rotate={12}
          primary={roseMid}
          highlight={roseHi}
          deep={roseDark}
          stroke={roseDark}
        />
      </g>

      {/* Bottom-right complementary rose bouquet */}
      <g transform="translate(298 148) rotate(180)">
        <LeafSprig x={18} y={40} rotate={140} scale={0.7} fill={leaf} stroke={leafDark} />
        <LeafSprig x={46} y={26} rotate={-20} scale={0.74} fill={leaf} stroke={leafDark} />
        <LeafSprig x={66} y={20} rotate={12} scale={0.62} fill={gold} stroke={leafDark} />
        <RoseBlossom
          x={34}
          y={24}
          scale={0.58}
          rotate={10}
          primary={roseMid}
          highlight={shiftHexBrightness(roseMid, 30)}
          deep={roseDark}
          stroke={roseDark}
        />
        <RoseBlossom
          x={56}
          y={34}
          scale={0.44}
          rotate={-28}
          primary={blushBase}
          highlight={blushHi}
          deep={blushDeep}
          stroke={shiftHexBrightness(blushDeep, -26)}
        />
      </g>
    </svg>
  );
};

/**
 * 6. Royal Cathedral Crest (Our original couture signature surpassing all 5!)
 * Ornate filigree pointed arch, diamond-cut crown emblem, glowing velvet backdrop
 * & bottom monogram medallion.
 */
const RoyalCathedralLayer: React.FC<{
  palette: DesignPalette;
  monogram: string;
}> = ({ palette, monogram }) => {
  const uid = useId().replace(/:/g, '');
  const gold = palette.ornamentColor || palette.borderColor || palette.accent || '#E9C46A';
  const goldHi = shiftHexBrightness(gold, 42);
  const goldDk = shiftHexBrightness(gold, -38);

  return (
    <svg
      viewBox="0 0 300 420"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`catGold_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={goldHi} />
          <stop offset="48%" stopColor={gold} />
          <stop offset="100%" stopColor={goldDk} />
        </linearGradient>
        <radialGradient id={`catGlow_${uid}`} cx="50%" cy="38%" r="55%">
          <stop offset="0%" stopColor={goldHi} stopOpacity="0.16" />
          <stop offset="65%" stopColor={gold} stopOpacity="0.04" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.22" />
        </radialGradient>
      </defs>

      {/* Atmospheric velvet illumination */}
      <rect x="0" y="0" width="300" height="420" fill={`url(#catGlow_${uid})`} />

      {/* Outer crisp double rectangle frame */}
      <rect x="12" y="12" width="276" height="396" rx="4" fill="none" stroke={`url(#catGold_${uid})`} strokeWidth="1.8" />
      <rect x="17" y="17" width="266" height="386" rx="2" fill="none" stroke={gold} strokeWidth="0.65" opacity="0.55" />

      {/* Cathedral pointed arch */}
      <path
        d="M32,390 L32,126 C32,68 92,36 150,28 C208,36 268,68 268,126 L268,390 Z"
        fill="none"
        stroke={`url(#catGold_${uid})`}
        strokeWidth="1.5"
        opacity="0.92"
      />
      <path
        d="M38,384 L38,128 C38,76 96,44 150,36 C204,44 262,76 262,128 L262,384 Z"
        fill="none"
        stroke={gold}
        strokeWidth="0.65"
        opacity="0.45"
      />

      {/* Corner filigree fan flourishes */}
      {[
        'translate(18 18)',
        'translate(282 18) scale(-1 1)',
        'translate(18 402) scale(1 -1)',
        'translate(282 402) scale(-1 -1)',
      ].map((tf) => (
        <g key={tf} transform={tf} stroke={gold} fill="none" strokeWidth="1.05" opacity="0.88">
          <path d="M0,26 C8,18 18,8 26,0" />
          <path d="M0,40 C16,32 32,16 40,0" strokeWidth="0.7" opacity="0.7" />
          <circle cx="9" cy="9" r="2.2" fill={goldHi} />
        </g>
      ))}

      {/* Top Crown Jewel Finial */}
      <g transform="translate(150 30)">
        <polygon points="0,-10 7,0 0,8 -7,0" fill={`url(#catGold_${uid})`} />
        <circle cx="-18" cy="2" r="2.1" fill={goldHi} />
        <circle cx="18" cy="2" r="2.1" fill={goldHi} />
        <path d="M-36,4 Q-20,0 -10,2 M10,2 Q20,0 36,4" stroke={gold} strokeWidth="0.9" fill="none" />
      </g>

      {/* Bottom Monogram Medallion Seal */}
      <g transform="translate(150 385)">
        <circle cx="0" cy="0" r="16" fill={palette.background} stroke={`url(#catGold_${uid})`} strokeWidth="1.6" />
        <circle cx="0" cy="0" r="12.5" fill="none" stroke={gold} strokeWidth="0.6" opacity="0.75" />
        <text
          x="0"
          y="4"
          textAnchor="middle"
          fontFamily="Cormorant Garamond, Playfair Display, serif"
          fontSize="9.5"
          fontWeight="700"
          fill={goldHi}
        >
          {monogram}
        </text>
      </g>
    </svg>
  );
};

/**
 * 7. Art Deco Gatsby Sunburst
 * Stepped geometric double gold corners, radial fan sunburst rays, diamond crest & bottom chevron.
 */
const ArtDecoGatsbyLayer: React.FC<{
  palette: DesignPalette;
  monogram: string;
}> = ({ palette, monogram }) => {
  const uid = useId().replace(/:/g, '');
  const gold = palette.ornamentColor || palette.borderColor || palette.accent || '#E8C574';
  const goldHi = shiftHexBrightness(gold, 42);
  const goldDk = shiftHexBrightness(gold, -38);
  const lightBg = isLightHex(palette.background);

  const fanRaysTop = Array.from({ length: 11 }, (_, i) => {
    const angle = (-70 + i * 14) * (Math.PI / 180);
    return {
      x2: 150 + Math.sin(angle) * 112,
      y2: 26 + Math.cos(angle) * 44,
    };
  });

  return (
    <svg
      viewBox="0 0 300 420"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`decoGold_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={goldHi} />
          <stop offset="50%" stopColor={gold} />
          <stop offset="100%" stopColor={goldDk} />
        </linearGradient>
        <radialGradient id={`decoGlow_${uid}`} cx="50%" cy="22%" r="60%">
          <stop offset="0%" stopColor={goldHi} stopOpacity={lightBg ? '0.16' : '0.2'} />
          <stop offset="100%" stopColor="#000000" stopOpacity="0" />
        </radialGradient>
      </defs>

      <rect x="0" y="0" width="300" height="420" fill={`url(#decoGlow_${uid})`} />

      {/* Outer stepped geometric Art Deco frame */}
      <path
        d="M28,12 L272,12 L272,22 L288,22 L288,398 L272,398 L272,408 L28,408 L28,398 L12,398 L12,22 L28,22 Z"
        fill="none"
        stroke={`url(#decoGold_${uid})`}
        strokeWidth="1.9"
      />
      <path
        d="M34,18 L266,18 L266,28 L282,28 L282,392 L266,392 L266,402 L34,402 L34,392 L18,392 L18,28 L34,28 Z"
        fill="none"
        stroke={gold}
        strokeWidth="0.7"
        opacity="0.7"
      />

      {/* Stepped corner fans */}
      {[
        'translate(12 12)',
        'translate(288 12) scale(-1 1)',
        'translate(12 408) scale(1 -1)',
        'translate(288 408) scale(-1 -1)',
      ].map((tf) => (
        <g key={tf} transform={tf} stroke={gold} fill="none" strokeWidth="0.9">
          <path d="M0,40 L40,40 L40,0" opacity="0.65" />
          <path d="M0,52 L52,52 L52,0" strokeWidth="0.55" opacity="0.4" />
          <line x1="12" y1="12" x2="40" y2="40" opacity="0.65" />
          <line x1="12" y1="12" x2="46" y2="18" opacity="0.45" />
          <line x1="12" y1="12" x2="18" y2="46" opacity="0.45" />
          <polygon points="10,4 16,10 10,16 4,10" fill={goldHi} stroke="none" opacity="0.85" />
        </g>
      ))}

      {/* Top Art Deco sunburst fan */}
      <g opacity="0.72">
        {fanRaysTop.map((r, i) => (
          <line
            key={i}
            x1="150"
            y1="20"
            x2={r.x2}
            y2={r.y2}
            stroke={`url(#decoGold_${uid})`}
            strokeWidth={i % 2 === 0 ? '1.1' : '0.6'}
            opacity={i % 2 === 0 ? '0.78' : '0.42'}
          />
        ))}
        <path
          d="M84,22 A66,34 0 0,0 216,22"
          fill="none"
          stroke={gold}
          strokeWidth="0.9"
          opacity="0.75"
        />
        <polygon points="150,11 161,22 150,33 139,22" fill={palette.background} stroke={`url(#decoGold_${uid})`} strokeWidth="1.2" />
        <polygon points="150,16 156,22 150,28 144,22" fill={goldHi} />
      </g>

      {/* Bottom chevron crest with monogram */}
      <g transform="translate(150 384)">
        <path d="M-86,0 L-22,0 M22,0 L86,0" stroke={gold} strokeWidth="0.9" opacity="0.7" />
        <path d="M-54,7 L-18,7 M18,7 L54,7" stroke={gold} strokeWidth="0.55" opacity="0.45" />
        <polygon points="0,-16 19,0 0,16 -19,0" fill={palette.background} stroke={`url(#decoGold_${uid})`} strokeWidth="1.4" />
        <polygon points="0,-12 14,0 0,12 -14,0" fill="none" stroke={gold} strokeWidth="0.55" opacity="0.7" />
        <text
          x="0"
          y="3.5"
          textAnchor="middle"
          fontFamily="Cormorant Garamond, Playfair Display, serif"
          fontSize="9"
          fontWeight="700"
          letterSpacing="0.6"
          fill={goldHi}
        >
          {monogram}
        </text>
      </g>
    </svg>
  );
};

/**
 * 8. Botanical Olive Wreath Arch
 * Soft rounded arch, olive & laurel leaves curving symmetrically, pearl berries & gold ribbon tie.
 */
const BotanicalOliveArchLayer: React.FC<{ palette: DesignPalette }> = ({ palette }) => {
  const uid = useId().replace(/:/g, '');
  const lightBg = isLightHex(palette.background);
  const gold = palette.borderColor || '#C2A66B';
  const leaf = palette.ornamentColor || (lightBg ? '#5B7658' : '#8EB08A');
  const leafDk = shiftHexBrightness(leaf, -30);
  const leafLt = shiftHexBrightness(leaf, 28);
  const berry = lightBg ? '#F7EFE0' : shiftHexBrightness(gold, 40);

  return (
    <svg
      viewBox="0 0 300 420"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`oliveGold_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={shiftHexBrightness(gold, 34)} />
          <stop offset="55%" stopColor={gold} />
          <stop offset="100%" stopColor={shiftHexBrightness(gold, -28)} />
        </linearGradient>
      </defs>

      {/* Delicate outer border */}
      <rect x="14" y="14" width="272" height="392" rx="3" fill="none" stroke={gold} strokeWidth="0.7" opacity="0.45" />

      {/* Organic curved arch framing */}
      <path
        d="M28,386 L28,148 A122,122 0 0,1 272,148 L272,386 Z"
        fill="none"
        stroke={`url(#oliveGold_${uid})`}
        strokeWidth="1.5"
        opacity="0.88"
      />
      <path
        d="M34,380 L34,150 A116,116 0 0,1 266,150 L266,380 Z"
        fill="none"
        stroke={gold}
        strokeWidth="0.6"
        opacity="0.48"
      />

      {/* Left olive branch sweeping along arch & down side */}
      <g opacity="0.94">
        <path d="M126,34 C72,42 36,92 32,162 C29,212 34,264 46,306" fill="none" stroke={leafDk} strokeWidth="1.15" />
        <LeafSprig x={108} y={38} rotate={-162} scale={0.78} fill={leaf} stroke={leafDk} vein={leafLt} />
        <LeafSprig x={84} y={48} rotate={-140} scale={0.85} fill={leafLt} stroke={leafDk} />
        <LeafSprig x={66} y={66} rotate={152} scale={0.88} fill={leaf} stroke={leafDk} vein={leafLt} />
        <LeafSprig x={50} y={88} rotate={125} scale={0.8} fill={leafLt} stroke={leafDk} />
        <LeafSprig x={38} y={118} rotate={104} scale={0.9} fill={leaf} stroke={leafDk} vein={leafLt} />
        <LeafSprig x={32} y={154} rotate={84} scale={0.84} fill={leafLt} stroke={leafDk} />
        <LeafSprig x={34} y={194} rotate={76} scale={0.86} fill={leaf} stroke={leafDk} />
        <LeafSprig x={38} y={236} rotate={68} scale={0.78} fill={leafLt} stroke={leafDk} />
        <LeafSprig x={44} y={272} rotate={52} scale={0.7} fill={leaf} stroke={leafDk} />
        {/* Pearl berries */}
        <circle cx={96} cy={46} r="3" fill={berry} stroke={gold} strokeWidth="0.6" />
        <circle cx={58} cy={78} r="2.7" fill={berry} stroke={gold} strokeWidth="0.6" />
        <circle cx={40} cy={136} r="2.8" fill={berry} stroke={gold} strokeWidth="0.6" />
        <circle cx={40} cy={214} r="2.4" fill={berry} stroke={gold} strokeWidth="0.6" />
      </g>

      {/* Right olive branch mirrored */}
      <g transform="translate(300 0) scale(-1 1)" opacity="0.94">
        <path d="M126,34 C72,42 36,92 32,162 C29,212 34,264 46,306" fill="none" stroke={leafDk} strokeWidth="1.15" />
        <LeafSprig x={108} y={38} rotate={-162} scale={0.78} fill={leaf} stroke={leafDk} vein={leafLt} />
        <LeafSprig x={84} y={48} rotate={-140} scale={0.85} fill={leafLt} stroke={leafDk} />
        <LeafSprig x={66} y={66} rotate={152} scale={0.88} fill={leaf} stroke={leafDk} vein={leafLt} />
        <LeafSprig x={50} y={88} rotate={125} scale={0.8} fill={leafLt} stroke={leafDk} />
        <LeafSprig x={38} y={118} rotate={104} scale={0.9} fill={leaf} stroke={leafDk} vein={leafLt} />
        <LeafSprig x={32} y={154} rotate={84} scale={0.84} fill={leafLt} stroke={leafDk} />
        <LeafSprig x={34} y={194} rotate={76} scale={0.86} fill={leaf} stroke={leafDk} />
        <LeafSprig x={38} y={236} rotate={68} scale={0.78} fill={leafLt} stroke={leafDk} />
        <LeafSprig x={44} y={272} rotate={52} scale={0.7} fill={leaf} stroke={leafDk} />
        <circle cx={96} cy={46} r="3" fill={berry} stroke={gold} strokeWidth="0.6" />
        <circle cx={58} cy={78} r="2.7" fill={berry} stroke={gold} strokeWidth="0.6" />
        <circle cx={40} cy={136} r="2.8" fill={berry} stroke={gold} strokeWidth="0.6" />
        <circle cx={40} cy={214} r="2.4" fill={berry} stroke={gold} strokeWidth="0.6" />
      </g>

      {/* Top gold bow tying both branches */}
      <g transform="translate(150 32)">
        <path d="M-2,0 C-14,-11 -26,-6 -24,3 C-22,10 -10,6 -2,2 Z" fill={`url(#oliveGold_${uid})`} />
        <path d="M2,0 C14,-11 26,-6 24,3 C22,10 10,6 2,2 Z" fill={`url(#oliveGold_${uid})`} />
        <path d="M-2,3 L-11,16 M2,3 L11,16" stroke={gold} strokeWidth="1.4" strokeLinecap="round" />
        <circle cx="0" cy="1" r="3.4" fill={berry} stroke={gold} strokeWidth="0.9" />
      </g>

      {/* Bottom delicate botanical divider */}
      <g transform="translate(150 385)">
        <path d="M-64,0 L-18,0 M18,0 L64,0" stroke={gold} strokeWidth="0.85" />
        <LeafSprig x={-2} y={0} rotate={-172} scale={0.58} fill={leaf} stroke={leafDk} />
        <LeafSprig x={2} y={0} rotate={-8} scale={0.58} fill={leaf} stroke={leafDk} />
        <circle cx="0" cy="0" r="2.6" fill={gold} />
      </g>
    </svg>
  );
};

/**
 * 9. Collector Velvet Pass Ticket (Concerts, Galas, Soirées, Shows)
 * Atmospheric spotlight velvet wash, brass corner rivets, scalloped double gold frame,
 * diamond perforation trim & VIP emblem flourish.
 */
const VelvetRibbonPassLayer: React.FC<{ palette: DesignPalette }> = ({ palette }) => {
  const uid = useId().replace(/:/g, '');
  const gold = palette.ornamentColor || palette.borderColor || palette.accent || '#E9C46A';
  const goldHi = shiftHexBrightness(gold, 42);
  const goldDk = shiftHexBrightness(gold, -38);

  return (
    <svg
      viewBox="0 0 420 156"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`vpGold_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={goldHi} />
          <stop offset="48%" stopColor={gold} />
          <stop offset="100%" stopColor={goldDk} />
        </linearGradient>
        <radialGradient id={`vpSpot_${uid}`} cx="34%" cy="18%" r="58%">
          <stop offset="0%" stopColor={goldHi} stopOpacity="0.2" />
          <stop offset="60%" stopColor={gold} stopOpacity="0.05" />
          <stop offset="100%" stopColor="#000000" stopOpacity="0.24" />
        </radialGradient>
      </defs>

      {/* Velvet stage illumination */}
      <rect x="0" y="0" width="420" height="156" fill={`url(#vpSpot_${uid})`} />

      {/* Ornate double notched frame */}
      <path
        d="M20,8 L294,8 A9,9 0 0,0 310,8 L400,8 L412,20 L412,136 L400,148 L310,148 A9,9 0 0,0 294,148 L20,148 L8,136 L8,20 Z"
        fill="none"
        stroke={`url(#vpGold_${uid})`}
        strokeWidth="2"
      />
      <path
        d="M23,13 L291,13 A12,12 0 0,0 313,13 L397,13 L407,23 L407,133 L397,143 L313,143 A12,12 0 0,0 291,143 L23,143 L13,133 L13,23 Z"
        fill="none"
        stroke={gold}
        strokeWidth="0.7"
        opacity="0.65"
      />

      {/* Brass corner rivets */}
      {[
        [20, 20],
        [400, 20],
        [20, 136],
        [400, 136],
      ].map(([cx, cy]) => (
        <g key={`${cx}_${cy}`}>
          <circle cx={cx} cy={cy} r="3.4" fill={`url(#vpGold_${uid})`} stroke={goldDk} strokeWidth="0.6" />
          <circle cx={cx - 0.8} cy={cy - 0.8} r="1" fill="#FFFFFF" opacity="0.65" />
        </g>
      ))}

      {/* Decorative diamond accents flanking the main stage text */}
      <g stroke={gold} strokeWidth="0.65" opacity="0.52">
        <line x1="26" y1="36" x2="282" y2="36" />
        <line x1="26" y1="126" x2="282" y2="126" />
      </g>
      <polygon points="282,36 286,32 290,36 286,40" fill={goldHi} opacity="0.85" />
      <polygon points="282,126 286,122 290,126 286,130" fill={goldHi} opacity="0.85" />

      {/* Subtle acoustic/stage rays in lower-left background */}
      <g stroke={goldHi} strokeWidth="0.55" opacity="0.14" fill="none">
        <circle cx="24" cy="140" r="32" />
        <circle cx="24" cy="140" r="54" />
        <circle cx="24" cy="140" r="76" />
      </g>
    </svg>
  );
};

/**
 * 10. Imperial Medallion Crest
 * Beaded pearl frame, baroque scroll corner brackets, radiant top medallion crest & bottom ribbon banner.
 */
const ImperialMedallionLayer: React.FC<{
  palette: DesignPalette;
  monogram: string;
}> = ({ palette, monogram }) => {
  const uid = useId().replace(/:/g, '');
  const gold = palette.ornamentColor || palette.borderColor || palette.accent || '#ECC872';
  const goldHi = shiftHexBrightness(gold, 42);
  const goldDk = shiftHexBrightness(gold, -38);
  const lightBg = isLightHex(palette.background);

  const beadDots: Array<[number, number]> = [];
  for (let x = 32; x <= 268; x += 14) {
    beadDots.push([x, 18]);
    beadDots.push([x, 402]);
  }
  for (let y = 32; y <= 388; y += 14) {
    beadDots.push([18, y]);
    beadDots.push([282, y]);
  }

  return (
    <svg
      viewBox="0 0 300 420"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={`impGold_${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={goldHi} />
          <stop offset="50%" stopColor={gold} />
          <stop offset="100%" stopColor={goldDk} />
        </linearGradient>
        <radialGradient id={`impGlow_${uid}`} cx="50%" cy="42%" r="55%">
          <stop offset="0%" stopColor={goldHi} stopOpacity={lightBg ? '0.14' : '0.15'} />
          <stop offset="100%" stopColor="#000000" stopOpacity={lightBg ? '0.04' : '0.24'} />
        </radialGradient>
      </defs>

      <rect x="0" y="0" width="300" height="420" fill={`url(#impGlow_${uid})`} />

      {/* Outer crisp frame + beaded pearl inner line */}
      <rect x="12" y="12" width="276" height="396" rx="3" fill="none" stroke={`url(#impGold_${uid})`} strokeWidth="1.7" />
      <rect x="24" y="24" width="252" height="372" rx="1" fill="none" stroke={gold} strokeWidth="0.6" opacity="0.55" />
      {beadDots.map(([bx, by], i) => (
        <circle key={i} cx={bx} cy={by} r="1.2" fill={goldHi} opacity="0.72" />
      ))}

      {/* Baroque corner brackets */}
      {[
        'translate(12 12)',
        'translate(288 12) scale(-1 1)',
        'translate(12 408) scale(1 -1)',
        'translate(288 408) scale(-1 -1)',
      ].map((tf) => (
        <g key={tf} transform={tf} stroke={gold} fill="none" strokeWidth="1.15" opacity="0.9">
          <path d="M0,44 C10,44 14,32 22,22 C32,14 44,10 44,0" />
          <path d="M10,24 C16,24 24,16 24,10" strokeWidth="0.75" />
          <circle cx="14" cy="14" r="2.6" fill={goldHi} stroke="none" />
        </g>
      ))}

      {/* Top radiant imperial medallion */}
      <g transform="translate(150 48)">
        {Array.from({ length: 16 }, (_, i) => {
          const a = (i / 16) * Math.PI * 2;
          return (
            <line
              key={i}
              x1={Math.cos(a) * 14}
              y1={Math.sin(a) * 14}
              x2={Math.cos(a) * (i % 2 === 0 ? 25 : 20)}
              y2={Math.sin(a) * (i % 2 === 0 ? 25 : 20)}
              stroke={gold}
              strokeWidth={i % 2 === 0 ? '1' : '0.6'}
              opacity="0.72"
            />
          );
        })}
        <circle cx="0" cy="0" r="15" fill={palette.background} stroke={`url(#impGold_${uid})`} strokeWidth="1.4" />
        <circle cx="0" cy="0" r="11.5" fill="none" stroke={gold} strokeWidth="0.55" opacity="0.65" />
        <text
          x="0"
          y="3.5"
          textAnchor="middle"
          fontFamily="Cormorant Garamond, Playfair Display, serif"
          fontSize="8.5"
          fontWeight="700"
          fill={goldHi}
        >
          {monogram}
        </text>
      </g>

      {/* Bottom imperial ribbon banner */}
      <g transform="translate(150 380)">
        <path
          d="M-64,-7 L64,-7 L56,0 L64,7 L-64,7 L-56,0 Z"
          fill="none"
          stroke={`url(#impGold_${uid})`}
          strokeWidth="1.05"
          opacity="0.88"
        />
        <line x1="-44" y1="0" x2="-12" y2="0" stroke={gold} strokeWidth="0.65" opacity="0.65" />
        <line x1="12" y1="0" x2="44" y2="0" stroke={gold} strokeWidth="0.65" opacity="0.65" />
        <polygon points="0,-4 4,0 0,4 -4,0" fill={goldHi} />
      </g>
    </svg>
  );
};

export const LuxuryOrnaments: React.FC<LuxuryOrnamentsProps> = ({
  styleId,
  palette,
  monogramSource,
  isTicket,
  isIdCard,
}) => {
  if (!styleId || styleId === 'none') return null;

  const monogram = extractEventMonogram(monogramSource || '');

  // Vintage floral ticket automatically applies on tickets when chosen OR floral ticket finish selected
  if (styleId === 'floral_vintage_ticket' || (isTicket && styleId === 'satin_bow_pearl')) {
    return <FloralVintageTicketLayer palette={palette} />;
  }

  if (styleId === 'velvet_ribbon_pass') {
    return <VelvetRibbonPassLayer palette={palette} />;
  }

  // Bronze split card naturally fits both ID-card and invitation landscape proportions
  if (styleId === 'bronze_split_rings') {
    return <BronzeSplitRingsLayer palette={palette} />;
  }

  if (styleId === 'embossed_rose') {
    return <EmbossedRoseLayer palette={palette} />;
  }

  if (styleId === 'satin_bow_pearl') {
    return <SatinBowPearlLayer palette={palette} />;
  }

  if (styleId === 'wax_seal_ribbon') {
    // Keep ID cards crisp with the ribbon lower so text stays fully unobstructed
    if (isIdCard) return null;
    return <WaxSealRibbonLayer palette={palette} monogram={monogram} />;
  }

  if (styleId === 'royal_cathedral') {
    return <RoyalCathedralLayer palette={palette} monogram={monogram} />;
  }

  if (styleId === 'art_deco_gatsby') {
    return <ArtDecoGatsbyLayer palette={palette} monogram={monogram} />;
  }

  if (styleId === 'botanical_olive_arch') {
    return <BotanicalOliveArchLayer palette={palette} />;
  }

  if (styleId === 'imperial_medallion') {
    return <ImperialMedallionLayer palette={palette} monogram={monogram} />;
  }

  return null;
};
