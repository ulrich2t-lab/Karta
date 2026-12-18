import React from 'react';
import type {
  DesignElement,
  DesignPalette,
  FormatKey,
  PaperFinish,
} from '../types/fetecarte.ts';
import { buildPhotoFilterCss } from '../utils/canvasRenderer.ts';

interface DesignPreviewCardProps {
  title: string;
  type: 'invitation' | 'ticket' | 'remerciement';
  formatKey: FormatKey;
  widthCm: number;
  heightCm: number;
  palette: DesignPalette;
  elements: DesignElement[];
  language?: 'fr' | 'en' | 'ar' | 'bilingue';
  side?: 'recto' | 'verso';
  backSubtitle?: string;
  backMessage?: string;
  eventNames?: string;
  paperFinish?: PaperFinish;
  goldFoil?: boolean;
  watermark?: boolean;
  interactive?: boolean;
  selectedElementId?: string | null;
  onSelectElement?: (id: string) => void;
  onMoveElement?: (id: string, xPct: number, yPct: number) => void;
  className?: string;
  maxWidthPx?: number;
}

export const DesignPreviewCard: React.FC<DesignPreviewCardProps> = ({
  title,
  type,
  formatKey,
  widthCm,
  heightCm,
  palette,
  elements,
  language = 'fr',
  side = 'recto',
  backSubtitle,
  backMessage,
  eventNames,
  paperFinish = 'mat',
  goldFoil = false,
  watermark = false,
  interactive = false,
  selectedElementId,
  onSelectElement,
  onMoveElement,
  className = '',
  maxWidthPx = 420,
}) => {
  const containerRef = React.useRef<HTMLDivElement | null>(null);
  const [draggingId, setDraggingId] = React.useState<string | null>(null);
  const dragStartRef = React.useRef<{
    clientX: number;
    clientY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const isTicket =
    type === 'ticket' ||
    formatKey === 'ticket_souche' ||
    formatKey === 'ticket_compact';

  const aspect = widthCm / (heightCm || 1);
  const scaleFactor = widthCm > 16 ? 0.88 : 1;

  const handlePointerDown = (
    e: React.PointerEvent<HTMLDivElement>,
    el: DesignElement
  ) => {
    if (!interactive) return;
    e.stopPropagation();
    onSelectElement?.(el.id);
    setDraggingId(el.id);
    dragStartRef.current = {
      clientX: e.clientX,
      clientY: e.clientY,
      origX: el.xPct,
      origY: el.yPct,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!interactive || !draggingId || !dragStartRef.current || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const dxPct = ((e.clientX - dragStartRef.current.clientX) / rect.width) * 100;
    const dyPct = ((e.clientY - dragStartRef.current.clientY) / rect.height) * 100;
    const nextX = Math.max(4, Math.min(88, dragStartRef.current.origX + dxPct));
    const nextY = Math.max(4, Math.min(88, dragStartRef.current.origY + dyPct));
    onMoveElement?.(draggingId, Math.round(nextX * 10) / 10, Math.round(nextY * 10) / 10);
  };

  const handlePointerUp = () => {
    setDraggingId(null);
    dragStartRef.current = null;
  };

  const getFrameClipClass = (frame?: string) => {
    if (frame === 'circle') return 'rounded-full aspect-square object-cover';
    if (frame === 'arch') return 'rounded-t-full rounded-b-lg object-cover';
    if (frame === 'rounded') return 'rounded-xl object-cover';
    return 'rounded-sm object-cover';
  };

  return (
    <div
      ref={containerRef}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
      style={{
        aspectRatio: `${aspect}`,
        maxWidth: `${maxWidthPx}px`,
        backgroundColor: palette.background,
      }}
      className={`relative w-full mx-auto overflow-hidden select-none rounded-lg shadow-[0_18px_45px_-14px_rgba(28,25,23,0.28)] ${
        paperFinish === 'brillant'
          ? 'ring-1 ring-white/50'
          : paperFinish === 'carton_epais'
            ? 'ring-2 ring-stone-900/10'
            : ''
      } ${className}`}
    >
      {/* Texture papier subtil (mat / texturé) */}
      {(paperFinish === 'texture' || paperFinish === 'carton_epais') && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage:
              'radial-gradient(rgba(0,0,0,0.45) 0.7px, transparent 0.7px)',
            backgroundSize: '6px 6px',
          }}
        />
      )}

      {/* Reflet papier brillant ou dorure simulée */}
      {paperFinish === 'brillant' && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/15 to-transparent"
        />
      )}
      {goldFoil && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-20 bg-gradient-to-br from-amber-300/30 via-transparent to-amber-400/20"
        />
      )}

      {/* Ornements et bordures vectorielles */}
      <svg
        aria-hidden="true"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
        className="pointer-events-none absolute inset-0 w-full h-full"
      >
        {palette.borderStyle === 'double-gold' && (
          <>
            <rect
              x="4"
              y="4"
              width="92"
              height="92"
              fill="none"
              stroke={palette.accent}
              strokeWidth="0.65"
              strokeOpacity="0.82"
            />
            <rect
              x="5.8"
              y="5.8"
              width="88.4"
              height="88.4"
              fill="none"
              stroke={palette.accent}
              strokeWidth="0.3"
              strokeOpacity="0.48"
            />
          </>
        )}
        {palette.borderStyle === 'geometric-sahel' && (
          <>
            <rect
              x="4.5"
              y="4.5"
              width="91"
              height="91"
              fill="none"
              stroke={palette.accent}
              strokeWidth="0.6"
              strokeOpacity="0.75"
            />
            <polygon points="4.5,2.2 6.8,4.5 4.5,6.8 2.2,4.5" fill={palette.accent} fillOpacity="0.85" />
            <polygon points="95.5,2.2 97.8,4.5 95.5,6.8 93.2,4.5" fill={palette.accent} fillOpacity="0.85" />
            <polygon points="4.5,93.2 6.8,95.5 4.5,97.8 2.2,95.5" fill={palette.accent} fillOpacity="0.85" />
            <polygon points="95.5,93.2 97.8,95.5 95.5,97.8 93.2,95.5" fill={palette.accent} fillOpacity="0.85" />
          </>
        )}
        {palette.borderStyle === 'festive-arch' && (
          <path
            d="M 5 95 L 5 26 Q 50 4 95 26 L 95 95 Z"
            fill="none"
            stroke={palette.accent}
            strokeWidth="0.65"
            strokeOpacity="0.75"
          />
        )}
        {palette.borderStyle === 'minimal-hairline' && (
          <rect
            x="4.5"
            y="4.5"
            width="91"
            height="91"
            fill="none"
            stroke={palette.accent}
            strokeWidth="0.35"
            strokeOpacity="0.35"
          />
        )}
        {palette.motif === 'sahel-filigree' && (
          <polygon
            points="38,10 50,7.5 62,10 50,12.5"
            fill={palette.accent}
            fillOpacity="0.16"
          />
        )}
        {palette.motif === 'botanical-arch' && (
          <>
            <circle cx="15" cy="14" r="6" fill={palette.accent} fillOpacity="0.12" />
            <circle cx="85" cy="86" r="7" fill={palette.accent} fillOpacity="0.12" />
          </>
        )}
      </svg>

      {/* Souche perforée décorative pour tickets (aucun QR code) */}
      {isTicket && side === 'recto' && (
        <>
          <div
            aria-hidden="true"
            style={{ borderColor: palette.accent }}
            className="pointer-events-none absolute top-[6%] bottom-[6%] left-[72%] border-l-2 border-dashed opacity-55"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -top-2 left-[72%] -translate-x-1/2 w-4 h-4 rounded-full bg-[#F3EFE6]"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-2 left-[72%] -translate-x-1/2 w-4 h-4 rounded-full bg-[#F3EFE6]"
          />
        </>
      )}

      {side === 'verso' ? (
        <div className="relative z-10 h-full w-full flex flex-col items-center justify-center px-8 text-center">
          <p
            style={{ color: palette.accent }}
            className="text-[10px] font-bold uppercase tracking-[0.22em]"
          >
            {backSubtitle || 'INVITATION OFFICIELLE · FÊTECARTE'}
          </p>
          <h4
            style={{
              color: palette.textPrimary,
              fontFamily: '"Playfair Display", Georgia, serif',
            }}
            className="mt-3 text-xl md:text-2xl font-bold"
          >
            {eventNames || title}
          </h4>
          <p
            style={{ color: palette.textSecondary }}
            className="mt-3 max-w-xs text-xs leading-relaxed"
          >
            {backMessage ||
              'Nous serons honorés de partager ce moment précieux avec vous.'}
          </p>
          <div
            style={{ backgroundColor: palette.accent }}
            className="mt-5 h-0.5 w-12 opacity-60"
          />
        </div>
      ) : (
        elements.map((el) => {
          const isSelected = interactive && selectedElementId === el.id;
          if (el.kind === 'image' && el.imageUrl) {
            return (
              <div
                key={el.id}
                onPointerDown={(e) => handlePointerDown(e, el)}
                style={{
                  left: `${el.xPct}%`,
                  top: `${el.yPct}%`,
                  width: `${el.widthPct}%`,
                }}
                className={`absolute z-10 ${
                  interactive ? 'cursor-move touch-none' : 'pointer-events-none'
                } ${isSelected ? 'ring-2 ring-indigo-600 ring-offset-2' : ''}`}
              >
                <img
                  src={el.imageUrl}
                  alt={el.label}
                  draggable={false}
                  style={{
                    filter: buildPhotoFilterCss(el.photoSettings),
                    borderColor:
                      el.photoSettings?.frameBorder !== false
                        ? palette.accent
                        : 'transparent',
                  }}
                  className={`w-full border-2 ${getFrameClipClass(
                    el.photoSettings?.frame
                  )}`}
                />
              </div>
            );
          }

          if (el.kind !== 'text' || !el.text) return null;
          const hasArabic = /[\u0600-\u06FF]/.test(el.text);
          const fontPx = Math.max(
            8,
            Math.round(el.fontSizePt * 1.12 * scaleFactor)
          );

          return (
            <div
              key={el.id}
              onPointerDown={(e) => handlePointerDown(e, el)}
              dir={hasArabic || language === 'ar' ? 'rtl' : 'ltr'}
              style={{
                left: `${el.xPct}%`,
                top: `${el.yPct}%`,
                width: `${el.widthPct}%`,
                color: el.color || palette.textPrimary,
                fontFamily: `"${el.fontFamily}", sans-serif`,
                fontSize: `${fontPx}px`,
                lineHeight: 1.24,
                textAlign: el.align,
                fontWeight: el.fontWeight,
                fontStyle: el.italic ? 'italic' : 'normal',
                letterSpacing: el.letterSpacingEm
                  ? `${el.letterSpacingEm}em`
                  : undefined,
                textTransform: el.uppercase ? 'uppercase' : 'none',
              }}
              className={`absolute z-10 whitespace-pre-line break-words ${
                interactive ? 'cursor-move touch-none' : 'pointer-events-none'
              } ${
                isSelected
                  ? 'ring-2 ring-indigo-600 ring-offset-2 rounded px-1'
                  : ''
              }`}
            >
              {el.text}
            </div>
          );
        })
      )}

      {watermark && (
        <div
          aria-hidden="true"
          style={{ color: palette.textPrimary }}
          className="pointer-events-none absolute bottom-[4%] left-0 right-0 z-20 text-center text-[11px] font-bold opacity-25 tracking-wide"
        >
          FêteCarte
        </div>
      )}
    </div>
  );
};
