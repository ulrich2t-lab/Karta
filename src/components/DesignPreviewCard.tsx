import React from 'react';
import type { ContentLanguage, DesignElement, DesignPalette, DesignProject, TemplateItem } from '../types/karta.ts';

interface DesignPreviewCardProps {
  widthCm: number;
  heightCm: number;
  language: ContentLanguage;
  palette: DesignPalette;
  elements: DesignElement[];
  selectedElementId?: string | null;
  onSelectElement?: (id: string) => void;
  showGuides?: boolean;
  showWatermark?: boolean;
  cmykPreview?: boolean;
  realisticMockup?: 'none' | 'table' | 'hand';
  personalizedGuestName?: string;
  qrPreviewUrl?: string;
  compact?: boolean;
}

export const DesignPreviewCard: React.FC<DesignPreviewCardProps> = ({
  widthCm,
  heightCm,
  language,
  palette,
  elements,
  selectedElementId,
  onSelectElement,
  showGuides = false,
  showWatermark = false,
  cmykPreview = false,
  realisticMockup = 'none',
  personalizedGuestName,
  qrPreviewUrl,
  compact = false,
}) => {
  const isRtl = language === 'ar';
  const aspectRatio = `${widthCm} / ${heightCm}`;
  const isTicket = widthCm > heightCm * 1.4;

  const borderContent = (
    <div
      dir={isRtl ? 'rtl' : 'ltr'}
      style={{
        aspectRatio,
        backgroundColor: palette.background,
        filter: cmykPreview ? 'saturate(0.82) contrast(0.95)' : undefined,
      }}
      className={`relative w-full overflow-hidden select-none transition-all duration-200 ${
        realisticMockup === 'table'
          ? 'shadow-[0_22px_45px_-12px_rgba(15,23,42,0.35)] rotate-[-1.5deg] rounded-sm'
          : realisticMockup === 'hand'
            ? 'shadow-[0_24px_50px_-10px_rgba(15,23,42,0.45)] rotate-[1deg] rounded-sm'
            : 'shadow-sm rounded-sm'
      }`}
    >
      {/* Ornamental SVG Border */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 100 100"
        preserveAspectRatio="none"
      >
        {palette.borderStyle === 'double-gold' && (
          <>
            <rect
              x="4.5"
              y="4.5"
              width="91"
              height="91"
              fill="none"
              stroke={palette.accent}
              strokeWidth="0.6"
            />
            <rect
              x="6"
              y="6"
              width="88"
              height="88"
              fill="none"
              stroke={palette.accent}
              strokeWidth="0.3"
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
              strokeWidth="0.65"
            />
            <rect x="3.5" y="3.5" width="2.5" height="2.5" fill={palette.accent} />
            <rect x="94" y="3.5" width="2.5" height="2.5" fill={palette.accent} />
            <rect x="3.5" y="94" width="2.5" height="2.5" fill={palette.accent} />
            <rect x="94" y="94" width="2.5" height="2.5" fill={palette.accent} />
          </>
        )}
        {palette.borderStyle === 'festive-arch' && (
          <>
            <rect
              x="4.5"
              y="4.5"
              width="91"
              height="91"
              rx="6"
              fill="none"
              stroke={palette.accent}
              strokeWidth="0.6"
            />
          </>
        )}
        {palette.borderStyle === 'minimal-hairline' && (
          <rect
            x="4.5"
            y="4.5"
            width="91"
            height="91"
            fill="none"
            stroke={palette.accent}
            strokeWidth="0.45"
          />
        )}
        {palette.borderStyle === 'ticket-perforated' && (
          <>
            <rect
              x="3"
              y="5"
              width="94"
              height="90"
              fill="none"
              stroke={palette.accent}
              strokeWidth="0.5"
            />
            <line
              x1="74"
              y1="6"
              x2="74"
              y2="94"
              stroke={palette.accent}
              strokeWidth="0.5"
              strokeDasharray="2 2"
            />
          </>
        )}
      </svg>

      {/* Optional 3mm Bleed & Safe Zone Guides */}
      {showGuides && (
        <div className="pointer-events-none absolute inset-0 z-20">
          <div
            className="absolute inset-[2.5%] border border-dashed border-rose-500/80"
            title="Ligne de coupe (fond perdu 3 mm)"
          />
          <div
            className="absolute inset-[7.5%] border border-dotted border-emerald-600/85"
            title="Zone de sécurité (3–5 mm)"
          />
        </div>
      )}

      {/* Design Elements */}
      {elements.map((el) => {
        const isSelected = selectedElementId === el.id;
        const scaleFactor = compact ? 0.52 : 1;
        const fontPx = Math.max(7, Math.round(el.fontSizePt * scaleFactor));
        const isOutSafe = el.xPct < 8 || el.xPct > 92 || el.yPct < 7 || el.yPct > 93;

        return (
          <div
            key={el.id}
            onClick={(e) => {
              if (onSelectElement) {
                e.stopPropagation();
                onSelectElement(el.id);
              }
            }}
            style={{
              left: `${el.xPct}%`,
              top: `${el.yPct}%`,
              width: `${el.widthPct}%`,
              transform: 'translate(-50%, -50%)',
              color: el.color,
              fontFamily: `"${el.fontFamily}", sans-serif`,
              fontSize: `${fontPx}px`,
              fontWeight: el.fontWeight,
              textAlign: el.align,
              lineHeight: 1.3,
            }}
            className={`absolute z-10 whitespace-pre-line break-words ${
              onSelectElement ? 'cursor-pointer' : ''
            } ${
              isSelected
                ? 'ring-2 ring-indigo-500 ring-offset-2 rounded px-1'
                : isOutSafe && showGuides
                  ? 'ring-1 ring-amber-500 rounded px-0.5'
                  : ''
            }`}
          >
            {el.kind === 'image' && el.imageUrl ? (
              <img
                src={el.imageUrl}
                alt={el.label}
                className="mx-auto max-h-full max-w-full object-contain"
                referrerPolicy="no-referrer"
              />
            ) : (
              el.text
            )}
          </div>
        );
      })}

      {/* Personalized guest name */}
      {personalizedGuestName && (
        <div
          style={{ color: palette.accent }}
          className="absolute bottom-[7%] left-1/2 -translate-x-1/2 z-10 text-center text-xs font-semibold whitespace-nowrap"
        >
          À l’honneur : {personalizedGuestName}
        </div>
      )}

      {/* QR Code seal for tickets */}
      {(qrPreviewUrl || isTicket) && (
        <div
          className={`absolute z-10 flex items-center justify-center bg-white p-1 rounded ${
            isTicket
              ? 'right-[29%] top-1/2 -translate-y-1/2 w-[13%] aspect-square'
              : 'right-[8%] bottom-[8%] w-[16%] aspect-square'
          }`}
        >
          {qrPreviewUrl ? (
            <img src={qrPreviewUrl} alt="QR Ticket" className="w-full h-full object-contain" />
          ) : (
            <svg viewBox="0 0 24 24" className="w-full h-full text-slate-900" fill="currentColor">
              <path d="M3 3h8v8H3V3zm2 2v4h4V5H5zm8-2h8v8h-8V3zm2 2v4h4V5h-4zM3 13h8v8H3v-8zm2 2v4h4v-4H5zm10-2h2v2h-2v-2zm4 0h2v2h-2v-2zm-4 4h2v2h-2v-2zm2 2h2v2h-2v-2zm2-2h2v4h-2v-4zm-6 2h2v2h-2v-2z" />
            </svg>
          )}
        </div>
      )}

      {/* Free tier watermark */}
      {showWatermark && (
        <div className="pointer-events-none absolute inset-0 z-30 flex items-center justify-center">
          <span
            className="rotate-[-20deg] text-[10px] sm:text-xs font-bold tracking-widest uppercase px-2 py-1"
            style={{ color: 'rgba(100,116,139,0.42)' }}
          >
            KARTA SERVICE · APERÇU GRATUIT
          </span>
        </div>
      )}
    </div>
  );

  if (realisticMockup === 'table') {
    return (
      <div className="relative rounded-2xl bg-gradient-to-br from-slate-200 via-slate-100 to-stone-200 p-6 sm:p-10 flex items-center justify-center overflow-hidden">
        <div className="w-full max-w-[340px]">{borderContent}</div>
      </div>
    );
  }

  if (realisticMockup === 'hand') {
    return (
      <div className="relative rounded-2xl bg-gradient-to-br from-slate-900 via-slate-800 to-indigo-950 p-6 sm:p-10 flex items-center justify-center overflow-hidden">
        <div className="w-full max-w-[380px]">{borderContent}</div>
      </div>
    );
  }

  return borderContent;
};

export function templateToProject(tpl: TemplateItem): DesignProject {
  const now = new Date().toISOString();
  const dims =
    tpl.formatKey === 'a6'
      ? { w: 10.5, h: 14.8 }
      : tpl.formatKey === 'carre'
        ? { w: 14, h: 14 }
        : tpl.formatKey === 'ticket_souche'
          ? { w: 21, h: 7 }
          : tpl.formatKey === 'ticket_simple'
            ? { w: 15, h: 5 }
            : { w: 14.8, h: 21 };

  return {
    id: `draft_${Date.now()}`,
    ownerId: 'visiteur',
    templateId: tpl.id,
    title: tpl.title,
    type: tpl.type,
    occasion: tpl.occasion,
    language: tpl.language,
    formatKey: tpl.formatKey,
    widthCm: dims.w,
    heightCm: dims.h,
    palette: { ...tpl.palette },
    elements: tpl.elements.map((el) => ({ ...el })),
    rsvpEnabled: tpl.type !== 'ticket',
    createdAt: now,
    updatedAt: now,
  };
}
