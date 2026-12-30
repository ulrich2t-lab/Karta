import React, { useEffect, useMemo, useState } from 'react';
import type {
  DesignElement,
  DesignPalette,
  LuxuryStyleId,
  MetallicFoilId,
  PaperFinish,
} from '../types/karta.ts';
import { isLightHex } from '../data/luxuryStyles.ts';
import { buildPhotoFilterCss } from '../utils/canvasRenderer.ts';
import { buildBackgroundCss, buildMetallicGradientCss } from '../utils/colorUtils.ts';
import { buildTicketQrPayload, generateQrDataUrl } from '../utils/qrUtils.ts';
import { LuxuryOrnaments } from './LuxuryOrnaments.tsx';

interface DesignPreviewCardProps {
  title: string;
  palette: DesignPalette;
  elements: DesignElement[];
  widthCm: number;
  heightCm: number;
  type: 'invitation' | 'ticket' | 'remerciement';
  language?: string;
  side?: 'recto' | 'verso';
  backSubtitle?: string;
  backMessage?: string;
  eventNames?: string;
  eventDate?: string;
  eventTime?: string;
  eventVenue?: string;
  paperFinish?: PaperFinish;
  goldFoil?: boolean;
  metallicFoil?: MetallicFoilId;
  watermark?: boolean;
  cmykPreview?: boolean;
  ecoBwPreview?: boolean;
  selectedElementId?: string | null;
  onSelectElement?: (id: string) => void;
  onPointerDownElement?: (e: React.PointerEvent, id: string) => void;
  qrPayload?: string;
  qrLabel?: string;
  showQr?: boolean;
  qrLocked?: boolean;
  compact?: boolean;
  className?: string;
}

export const DesignPreviewCard: React.FC<DesignPreviewCardProps> = ({
  title,
  palette,
  elements,
  widthCm,
  heightCm,
  type,
  language = 'fr',
  side = 'recto',
  backSubtitle,
  backMessage,
  eventNames,
  eventDate,
  eventTime,
  eventVenue,
  paperFinish = 'mat',
  goldFoil = false,
  metallicFoil,
  watermark = false,
  cmykPreview = false,
  ecoBwPreview = false,
  selectedElementId,
  onSelectElement,
  onPointerDownElement,
  qrPayload,
  qrLabel,
  showQr = true,
  qrLocked = false,
  compact = false,
  className = '',
}) => {
  const aspectRatio = `${widthCm} / ${heightCm}`;
  const isTicket = type === 'ticket' || widthCm / heightCm > 2;
  const isIdCard = !isTicket && widthCm / heightCm >= 1.45 && widthCm <= 10.5;
  const showTicketQr = isTicket && showQr && side === 'recto' && !qrLocked;
  const showLockedQr = isTicket && showQr && side === 'recto' && qrLocked;
  const activeFoil: MetallicFoilId =
    metallicFoil || palette.metallicFoil || (goldFoil ? 'gold' : 'none');
  const foilCss = buildMetallicGradientCss(activeFoil);
  const borderColor = palette.borderColor || palette.accent;
  const ornamentColor = palette.ornamentColor || palette.accent;
  const stubColor = palette.stubColor || palette.accent;
  const bgCss = buildBackgroundCss(palette);

  const activeLuxuryStyle: LuxuryStyleId = palette.luxuryStyle || 'none';
  const hasBespokeFrame =
    activeLuxuryStyle !== 'none' &&
    !(activeLuxuryStyle === 'wax_seal_ribbon' && isIdCard);
  const monogramSource =
    eventNames ||
    elements.find((el) => el.kind === 'text' && el.role === 'title')?.text ||
    title;
  const qrDarkColor =
    isTicket && (activeLuxuryStyle === 'floral_vintage_ticket' || isLightHex(palette.background))
      ? !isLightHex(palette.textPrimary)
        ? palette.textPrimary
        : '#18141A'
      : '#000000';
  const qrLightColor =
    activeLuxuryStyle === 'floral_vintage_ticket' && isLightHex(palette.background)
      ? palette.background
      : '#FFFFFF';

  const resolvedQrPayload = useMemo(() => {
    if (!showTicketQr) return '';
    return buildTicketQrPayload({
      title,
      elements,
      qrPayloadOverride: qrPayload,
    });
  }, [showTicketQr, title, elements, qrPayload]);

  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  useEffect(() => {
    if (!resolvedQrPayload) {
      setQrDataUrl('');
      return;
    }
    let cancelled = false;
    void generateQrDataUrl(resolvedQrPayload, compact ? 180 : 280, {
      dark: qrDarkColor,
      light: qrLightColor,
    }).then((url) => {
      if (!cancelled) setQrDataUrl(url);
    });
    return () => {
      cancelled = true;
    };
  }, [resolvedQrPayload, compact, qrDarkColor, qrLightColor]);

  // Compute exact square QR width relative to the 28% ticket stub
  const stubW = Math.max(1, widthCm * 0.28);
  const qrSideCm = Math.min(stubW * 0.78, heightCm * (qrLabel ? 0.5 : 0.56));
  const qrWidthPctOfStub = Math.min(82, Math.max(48, (qrSideCm / stubW) * 100));

  const previewFilterClass = ecoBwPreview
    ? 'eco-bw-preview'
    : cmykPreview
      ? 'cmyk-preview'
      : '';

  return (
    <div
      className={`relative overflow-hidden select-none ${isIdCard ? 'rounded-xl' : 'rounded-lg'} transition-all duration-300 ${
        paperFinish === 'brillant'
          ? 'shadow-[0_18px_38px_-12px_rgba(15,14,18,0.28)]'
          : 'shadow-[0_14px_30px_-10px_rgba(15,14,18,0.22)]'
      } ${previewFilterClass} ${className}`}
      style={{
        aspectRatio,
        background: bgCss,
      }}
    >
      {/* Subtle metallic sheen overlay */}
      {foilCss && (
        <div
          className="pointer-events-none absolute inset-0 opacity-15 mix-blend-screen"
          style={{ background: foilCss }}
        />
      )}

      {/* Gloss finish highlight */}
      {paperFinish === 'brillant' && (
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            background:
              'linear-gradient(125deg, rgba(255,255,255,0.45) 0%, rgba(255,255,255,0) 42%)',
          }}
        />
      )}

      {/* Textured paper micro-grain */}
      {paperFinish === 'texture' && (
        <div
          className="pointer-events-none absolute inset-0 opacity-[0.06]"
          style={{
            backgroundImage: 'radial-gradient(#000 0.75px, transparent 0.75px)',
            backgroundSize: '4px 4px',
          }}
        />
      )}

      {/* Haute Papeterie bespoke SVG ornaments (embossed roses, satin bow & pearl, wax seal, bronze rings, vintage floral ticket, cathedral crest) */}
      {hasBespokeFrame && (
        <LuxuryOrnaments
          styleId={activeLuxuryStyle}
          palette={palette}
          monogramSource={monogramSource}
          isTicket={isTicket}
          isIdCard={isIdCard}
          compact={compact}
        />
      )}

      {/* Borders & decorative motifs (when no bespoke couture frame replaces them) */}
      {!hasBespokeFrame && palette.borderStyle === 'double-gold' && (
        <>
          <div
            className="pointer-events-none absolute inset-[4.5%] border"
            style={{ borderColor, opacity: 0.85 }}
          />
          <div
            className="pointer-events-none absolute inset-[6.5%] border"
            style={{ borderColor, opacity: 0.42 }}
          />
        </>
      )}

      {!hasBespokeFrame && palette.borderStyle === 'geometric-motif' && (
        <>
          <div
            className="pointer-events-none absolute inset-[4.5%] border"
            style={{ borderColor, opacity: 0.75 }}
          />
          {[
            'top-[3.5%] left-[3.5%]',
            'top-[3.5%] right-[3.5%]',
            'bottom-[3.5%] left-[3.5%]',
            'bottom-[3.5%] right-[3.5%]',
          ].map((pos) => (
            <div
              key={pos}
              className={`pointer-events-none absolute h-2.5 w-2.5 rotate-45 ${pos}`}
              style={{ backgroundColor: ornamentColor }}
            />
          ))}
        </>
      )}

      {!hasBespokeFrame && palette.borderStyle === 'festive-arch' && (
        <div
          className="pointer-events-none absolute inset-[4.5%] rounded-t-[45%] border"
          style={{ borderColor, opacity: 0.7 }}
        />
      )}

      {!hasBespokeFrame && palette.borderStyle === 'minimal-hairline' && (
        <div
          className="pointer-events-none absolute inset-[4.5%] border"
          style={{ borderColor, opacity: 0.35 }}
        />
      )}

      {/* Subtle motif accent */}
      {!hasBespokeFrame && (palette.motif === 'crest' || palette.motif === 'filigree') && !isTicket && (
        <div
          className="pointer-events-none absolute top-[7.5%] left-1/2 h-2.5 w-2.5 -translate-x-1/2 rotate-45 opacity-60"
          style={{ backgroundColor: ornamentColor }}
        />
      )}

      {!hasBespokeFrame && (palette.motif === 'stage-spotlight' || palette.motif === 'festival-burst') && (
        <div
          className="pointer-events-none absolute inset-0 opacity-20"
          style={{
            background: `radial-gradient(circle at 50% 10%, ${ornamentColor}, transparent 62%)`,
          }}
        />
      )}

      {!hasBespokeFrame && palette.motif === 'botanical-arch' && !isTicket && (
        <>
          <div
            className="pointer-events-none absolute -top-4 -left-4 h-16 w-16 rounded-full opacity-20"
            style={{ backgroundColor: ornamentColor }}
          />
          <div
            className="pointer-events-none absolute -right-4 -bottom-4 h-20 w-20 rounded-full opacity-20"
            style={{ backgroundColor: ornamentColor }}
          />
        </>
      )}

      {/* Subtle pocket ID-card header/footer chrome */}
      {isIdCard && activeLuxuryStyle !== 'bronze_split_rings' && (
        <>
          <div
            className="pointer-events-none absolute inset-x-0 top-0 h-[19%] opacity-[0.14]"
            style={{ backgroundColor: borderColor }}
          />
          <div
            className="pointer-events-none absolute inset-x-[5%] top-[19%] h-px opacity-40"
            style={{ backgroundColor: borderColor }}
          />
          <div
            className="pointer-events-none absolute inset-x-[5%] bottom-[20%] h-px opacity-25"
            style={{ backgroundColor: borderColor }}
          />
        </>
      )}

      {/* Ticket perforated stub with real scannable QR code */}
      {isTicket && (
        <>
          <div
            className="pointer-events-none absolute inset-y-0 right-0 w-[28%] opacity-15"
            style={{ backgroundColor: stubColor }}
          />
          <div
            className="pointer-events-none absolute inset-y-[6%] left-[72%] border-l border-dashed opacity-70"
            style={{ borderColor }}
          />
          <div className="pointer-events-none absolute -top-2 left-[72%] h-4 w-4 -translate-x-1/2 rounded-full bg-neutral-100" />
          <div className="pointer-events-none absolute -bottom-2 left-[72%] h-4 w-4 -translate-x-1/2 rounded-full bg-neutral-100" />
          {showTicketQr && (
            <div className="pointer-events-none absolute inset-y-0 right-0 flex w-[28%] flex-col items-center justify-center">
              {(qrLabel ||
                activeLuxuryStyle === 'floral_vintage_ticket' ||
                activeLuxuryStyle === 'velvet_ribbon_pass') && (
                <div
                  className={
                    compact
                      ? 'mb-0.5 max-w-[90%] truncate text-[5.5px] font-bold tracking-[0.14em] uppercase'
                      : 'mb-1 max-w-[90%] truncate text-[8.5px] font-bold tracking-[0.14em] uppercase'
                  }
                  style={{ color: qrDarkColor !== '#000000' ? qrDarkColor : palette.accent }}
                >
                  {qrLabel ||
                    (activeLuxuryStyle === 'velvet_ribbon_pass' ? 'Pass VIP' : 'Admit One')}
                </div>
              )}
              <div
                className={`flex aspect-square items-center justify-center rounded-[4px] shadow-sm ${
                  compact ? 'p-[2px]' : 'p-[4px]'
                }`}
                style={{ width: `${qrWidthPctOfStub}%`, backgroundColor: qrLightColor }}
                aria-label="QR code scannable du billet"
              >
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt="QR billet"
                    className="h-full w-full object-contain [image-rendering:pixelated]"
                  />
                ) : (
                  <div className="h-full w-full bg-stone-100" />
                )}
              </div>
            </div>
          )}
          {showLockedQr && (() => {
            const serialEl = elements.find(
              (el) => el.kind === 'text' && (el.role === 'serial' || /N°\s*KS-/i.test(el.text || ''))
            );
            const displaySerial = (serialEl?.text || 'N° KS-0001').trim();
            return (
              <div
                className="pointer-events-none absolute inset-y-0 right-0 flex w-[28%] flex-col items-center justify-center px-2 text-center"
                aria-label="Numéro du billet"
              >
                <span
                  className={
                    compact
                      ? 'text-[6px] font-bold tracking-[0.2em] uppercase opacity-75'
                      : 'text-[9px] font-bold tracking-[0.22em] uppercase opacity-80'
                  }
                  style={{ color: palette.accent }}
                >
                  Billet
                </span>
                <div
                  className="my-1.5 h-[1px] w-1/2 opacity-50"
                  style={{ backgroundColor: borderColor }}
                />
                <span
                  className={`font-mono font-bold tracking-wider break-all ${
                    compact ? 'text-[8px]' : 'text-[clamp(11px,2.2vw,16px)]'
                  }`}
                  style={{ color: palette.textPrimary }}
                >
                  {displaySerial}
                </span>
              </div>
            );
          })()}
        </>
      )}

      {side === 'verso' ? (
        <div className="absolute inset-0 flex flex-col items-center justify-center px-[12%] text-center">
          <div
            className="text-[clamp(7px,1.8vw,10px)] font-bold tracking-[0.2em] uppercase"
            style={{ color: palette.accent }}
          >
            {backSubtitle || 'INVITATION · KARTA SERVICES'}
          </div>
          <div
            className="mt-2 font-serif text-[clamp(14px,3.6vw,24px)] font-bold leading-tight"
            style={{ color: palette.textPrimary }}
          >
            {eventNames || title}
          </div>
          <div
            className="mt-2 text-[clamp(8px,2vw,11px)] leading-relaxed opacity-85"
            style={{ color: palette.textSecondary }}
          >
            {backMessage ||
              [eventDate, eventTime, eventVenue].filter(Boolean).join(' · ') ||
              'Avec toute notre considération.'}
          </div>
        </div>
      ) : (
        elements.map((el) => {
          const isSelected = selectedElementId === el.id;
          const interactive = Boolean(onSelectElement || onPointerDownElement);
          if (el.kind === 'image') {
            if (!el.imageUrl) return null;
            if (el.role === 'logo') {
              return (
                <div
                  key={el.id}
                  onClick={(e) => {
                    if (onSelectElement) {
                      e.stopPropagation();
                      onSelectElement(el.id);
                    }
                  }}
                  onPointerDown={(e) => onPointerDownElement?.(e, el.id)}
                  className={`absolute flex items-center justify-center ${interactive ? 'cursor-move touch-none' : ''} ${
                    isSelected ? 'ring-2 ring-amber-400 ring-offset-1 rounded' : ''
                  }`}
                  style={{
                    left: `${el.xPct}%`,
                    top: `${el.yPct}%`,
                    width: `${el.widthPct}%`,
                    border:
                      el.photoSettings?.frameBorder === true
                        ? `1px solid ${borderColor}`
                        : undefined,
                    padding: el.photoSettings?.frameBorder === true ? '2px' : undefined,
                  }}
                >
                  <img
                    src={el.imageUrl}
                    alt={el.label}
                    className="block max-h-[84px] w-full object-contain"
                    style={{
                      filter: buildPhotoFilterCss(el.photoSettings),
                    }}
                  />
                </div>
              );
            }
            const frame = el.photoSettings?.frame ?? 'rounded';
            const isPolaroid = frame === 'polaroid';
            const radiusClass =
              frame === 'circle'
                ? 'rounded-full aspect-square object-cover'
                : frame === 'arch'
                  ? 'rounded-t-full aspect-[4/4.6] object-cover'
                  : frame === 'rounded' || frame === 'polaroid'
                    ? 'rounded-md object-cover'
                    : 'object-cover';
            const clipRadiusClass =
              frame === 'circle'
                ? 'rounded-full'
                : frame === 'arch'
                  ? 'rounded-t-full'
                  : frame === 'rounded' || frame === 'polaroid'
                    ? 'rounded-md'
                    : '';
            const zoom = Math.max(1, Math.min(1.6, el.photoSettings?.zoom ?? 1));
            const posY = Math.max(0, Math.min(100, el.photoSettings?.objectPositionY ?? 22));
            const vignettePct = Math.max(0, Math.min(45, el.photoSettings?.vignette ?? 0)) / 100;
            const glowPct = Math.max(0, Math.min(30, el.photoSettings?.softGlow ?? 0)) / 100;
            const showBorder = el.photoSettings?.frameBorder !== false && !isPolaroid;
            const hasDoubleRing = showBorder && (frame === 'circle' || frame === 'arch');
            return (
              <div
                key={el.id}
                onClick={(e) => {
                  if (onSelectElement) {
                    e.stopPropagation();
                    onSelectElement(el.id);
                  }
                }}
                onPointerDown={(e) => onPointerDownElement?.(e, el.id)}
                className={`absolute ${clipRadiusClass} ${interactive ? 'cursor-move touch-none' : ''} ${
                  isSelected ? 'ring-2 ring-amber-400 ring-offset-1' : ''
                }`}
                style={{
                  left: `${el.xPct}%`,
                  top: `${el.yPct}%`,
                  width: `${el.widthPct}%`,
                  padding: isPolaroid ? '4px 4px 12px 4px' : undefined,
                  backgroundColor: isPolaroid ? '#FAF8F5' : undefined,
                  border: showBorder ? `1.5px solid ${borderColor}` : undefined,
                  outline: hasDoubleRing ? `1px solid ${borderColor}` : undefined,
                  outlineOffset: hasDoubleRing ? '2.5px' : undefined,
                  boxShadow: '0 8px 22px rgba(15, 12, 10, 0.22)',
                }}
              >
                <div className={`relative overflow-hidden ${isPolaroid ? 'rounded-sm' : clipRadiusClass}`}>
                  <img
                    src={el.imageUrl}
                    alt={el.label}
                    className={`block w-full ${radiusClass}`}
                    style={{
                      filter: buildPhotoFilterCss(el.photoSettings),
                      objectPosition: `50% ${posY}%`,
                      transform: zoom > 1 ? `scale(${zoom})` : undefined,
                      transformOrigin: `50% ${posY}%`,
                    }}
                  />
                  {vignettePct > 0.01 && (
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background: `radial-gradient(circle at center, rgba(0,0,0,0) 42%, rgba(15,12,10,${(vignettePct * 0.95).toFixed(2)}) 100%)`,
                      }}
                    />
                  )}
                  {glowPct > 0.02 && (
                    <div
                      className="pointer-events-none absolute inset-0"
                      style={{
                        background: `radial-gradient(circle at 50% 35%, rgba(255,244,224,${(glowPct * 0.45).toFixed(2)}) 0%, rgba(255,244,224,0) 72%)`,
                      }}
                    />
                  )}
                </div>
              </div>
            );
          }

          const hasArabic = /[\u0600-\u06FF]/.test(el.text || '');
          const isRtl = hasArabic || language === 'ar';
          const fontScale = isIdCard
            ? compact
              ? 0.56
              : 0.78
            : compact
              ? 0.52
              : 0.72;
          const computedPx = Math.max(
            isIdCard ? (compact ? 6 : 7.5) : compact ? 6.5 : 8,
            Math.round(el.fontSizePt * fontScale * 1.45)
          );
          const useFoilOnTitle = Boolean(foilCss && el.role === 'title');

          const isSerialEl = el.role === 'serial' || /N°\s*KS-/i.test(el.text || '');
          if (showLockedQr && isSerialEl) {
            return null;
          }
          const isSerialOnTicket = showTicketQr && isSerialEl;
          const effectiveLeft = isSerialOnTicket ? 72.5 : el.xPct;
          const effectiveTop = isSerialOnTicket ? (qrLabel ? 78 : 74) : el.yPct;
          const effectiveWidth = isSerialOnTicket ? 27 : el.widthPct;
          const effectiveAlign = isSerialOnTicket ? 'center' : el.align;

          return (
            <div
              key={el.id}
              onClick={(e) => {
                if (onSelectElement) {
                  e.stopPropagation();
                  onSelectElement(el.id);
                }
              }}
              onPointerDown={(e) => onPointerDownElement?.(e, el.id)}
              dir={isRtl ? 'rtl' : 'ltr'}
              className={`absolute leading-[1.22] break-words ${
                interactive ? 'cursor-move touch-none' : ''
              } ${isSelected ? 'outline-1 outline-dashed outline-amber-400' : ''}`}
              style={{
                left: `${effectiveLeft}%`,
                top: `${effectiveTop}%`,
                width: `${effectiveWidth}%`,
                textAlign: effectiveAlign,
                fontFamily:
                  el.fontFamily === 'Great Vibes'
                    ? '"Great Vibes", "Playfair Display", cursive'
                    : el.fontFamily === 'Cormorant Garamond'
                      ? '"Cormorant Garamond", "Playfair Display", Georgia, serif'
                      : `"${el.fontFamily}", "Noto Sans Arabic", sans-serif`,
                fontSize: `${computedPx}px`,
                fontWeight: el.fontFamily === 'Great Vibes' ? '400' : el.fontWeight,
                fontStyle: el.fontFamily === 'Great Vibes' ? 'normal' : el.italic ? 'italic' : 'normal',
                letterSpacing: el.letterSpacingEm ? `${el.letterSpacingEm}em` : undefined,
                textTransform: el.uppercase ? 'uppercase' : 'none',
                ...(useFoilOnTitle && activeLuxuryStyle !== 'wax_seal_ribbon'
                  ? {
                      backgroundImage: foilCss!,
                      WebkitBackgroundClip: 'text',
                      color: 'transparent',
                    }
                  : { color: el.color || palette.textPrimary }),
              }}
            >
              {el.text}
            </div>
          );
        })
      )}

      {watermark && (
        <div
          className="pointer-events-none absolute inset-x-0 bottom-[2.5%] text-center font-bold opacity-30"
          style={{
            fontSize: compact ? '7px' : '10px',
            color: palette.textPrimary,
            fontFamily: '"Bricolage Grotesque", sans-serif',
          }}
        >
          Karta Services
        </div>
      )}
    </div>
  );
};
