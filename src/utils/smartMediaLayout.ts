import type {
  DesignElement,
  DesignProject,
  PhotoFrameShape,
} from '../types/karta.ts';

export type MediaLayoutPreset =
  | 'auto'
  | 'arch_hero'
  | 'circle_medallion'
  | 'editorial_split'
  | 'logo_top_center'
  | 'corner_crest';

export interface MediaLayoutOption {
  id: MediaLayoutPreset;
  label: string;
  description: string;
}

export const MEDIA_LAYOUT_OPTIONS: MediaLayoutOption[] = [
  { id: 'auto', label: 'Auto', description: 'Placement optimal selon le format' },
  { id: 'arch_hero', label: 'Arche royale', description: 'Portrait en arche centré' },
  { id: 'circle_medallion', label: 'Médaillon', description: 'Portrait rond de prestige' },
  { id: 'editorial_split', label: 'Côte à côte', description: 'Photo & texte en regard' },
  { id: 'logo_top_center', label: 'Logo haut', description: 'Logo centré en tête' },
  { id: 'corner_crest', label: 'Blason', description: 'Logo discret en angle' },
];

function getImageAspect(el?: DesignElement): 'portrait' | 'landscape' | 'square' {
  if (!el || !el.imageWidthPx || !el.imageHeightPx) return 'portrait';
  const ratio = el.imageWidthPx / el.imageHeightPx;
  if (ratio > 1.18) return 'landscape';
  if (ratio < 0.85) return 'portrait';
  return 'square';
}

function getLogoWidthPct(
  el: DesignElement,
  isSquare: boolean,
  isIdCard: boolean,
  isTicket: boolean
): number {
  const ratio =
    el.imageWidthPx && el.imageHeightPx ? el.imageWidthPx / el.imageHeightPx : 1;
  if (isIdCard) return ratio > 1.5 ? 20 : 12;
  if (isTicket) return ratio > 1.5 ? 16 : 11;
  if (isSquare) {
    if (ratio > 1.8) return 28;
    if (ratio > 1.2) return 22;
    return 14;
  }
  if (ratio > 1.8) return 30;
  if (ratio > 1.2) return 23;
  return 15;
}

function getTopOrnamentSafeY(project: DesignProject): number {
  const lux = project.palette?.luxuryStyle || 'none';
  if (lux === 'satin_bow_pearl' || lux === 'imperial_medallion') return 22;
  if (lux === 'botanical_olive_arch') return 20;
  if (lux === 'embossed_rose') return 19;
  if (lux === 'royal_cathedral' || lux === 'art_deco_gatsby') return 18;
  if (lux === 'wax_seal_ribbon') return 14;
  if (project.formatKey === 'carre') return 7;
  if (project.formatKey === 'statut_vertical') return 11;
  return 8;
}

function getBottomSafeY(project: DesignProject): number {
  const lux = project.palette?.luxuryStyle || 'none';
  if (lux === 'wax_seal_ribbon') return 69;
  if (lux === 'royal_cathedral' || lux === 'art_deco_gatsby' || lux === 'imperial_medallion') {
    return 83;
  }
  if (project.formatKey === 'carre') return 88;
  return 87;
}

function findByRole(elements: DesignElement[], roles: Array<NonNullable<DesignElement['role']>>) {
  return elements.find((e) => e.kind === 'text' && e.role && roles.includes(e.role));
}

function pickOptimalPreset(
  project: DesignProject,
  photo?: DesignElement,
  logo?: DesignElement
): Exclude<MediaLayoutPreset, 'auto'> {
  const isTicket =
    project.type === 'ticket' ||
    project.formatKey === 'ticket_souche' ||
    project.formatKey === 'ticket_compact';
  const isIdCard = project.formatKey === 'carte_identite';
  if (isIdCard || isTicket) return 'editorial_split';
  if (!photo && logo) {
    const lux = project.palette?.luxuryStyle || 'none';
    if (lux === 'satin_bow_pearl' || lux === 'imperial_medallion') return 'corner_crest';
    return 'logo_top_center';
  }
  const aspect = getImageAspect(photo);
  if (aspect === 'landscape') return 'editorial_split';
  if (aspect === 'square' || project.formatKey === 'carre') return 'circle_medallion';
  return 'arch_hero';
}

export function applySmartMediaLayout(
  project: DesignProject,
  requestedPreset: MediaLayoutPreset = 'auto'
): DesignProject {
  const elements = project.elements.map((el) => ({
    ...el,
    photoSettings: el.photoSettings ? { ...el.photoSettings } : undefined,
  }));

  const photo = elements.find((e) => e.kind === 'image' && e.role === 'photo' && e.imageUrl);
  const logo = elements.find((e) => e.kind === 'image' && e.role === 'logo' && e.imageUrl);

  if (!photo && !logo) return project;

  const isTicket =
    project.type === 'ticket' ||
    project.formatKey === 'ticket_souche' ||
    project.formatKey === 'ticket_compact';
  const isIdCard = project.formatKey === 'carte_identite';
  const isSquare = project.formatKey === 'carre';
  const isVertical = project.formatKey === 'statut_vertical';
  const isRtl = project.language === 'ar';
  const lux = project.palette?.luxuryStyle || 'none';
  const hasTopBow = lux === 'satin_bow_pearl' || lux === 'imperial_medallion';

  const preset =
    requestedPreset === 'auto' ? pickOptimalPreset(project, photo, logo) : requestedPreset;

  const updateEl = (id: string | undefined, patch: Partial<DesignElement>) => {
    if (!id) return;
    const idx = elements.findIndex((e) => e.id === id);
    if (idx < 0) return;
    elements[idx] = {
      ...elements[idx],
      ...patch,
      photoSettings: patch.photoSettings
        ? { ...(elements[idx].photoSettings ?? {
            preset: 'elegance_royal',
            brightness: 105,
            contrast: 104,
            saturation: 104,
            warmth: 8,
            vignette: 10,
            frame: 'arch',
          }), ...patch.photoSettings }
        : elements[idx].photoSettings,
    };
  };

  // --- CASE 1: TICKET FORMAT (keep QR stub clear at xPct >= 70) ---
  if (isTicket) {
    const isFloralTk = lux === 'floral_vintage_ticket';
    const isBronze = lux === 'bronze_split_rings';
    const rightBound = isFloralTk ? 67 : isBronze ? 62 : 68;
    const leftPad = isFloralTk ? 18 : 6;
    if (logo) {
      const w = getLogoWidthPct(logo, false, false, true);
      updateEl(logo.id, {
        xPct: Math.max(leftPad, rightBound - w - 2),
        yPct: 12,
        widthPct: w,
        photoSettings: {
          preset: 'original',
          brightness: 100,
          contrast: 100,
          saturation: 100,
          warmth: 0,
          vignette: 0,
          softGlow: 0,
          frame: 'rect',
          frameBorder: false,
        },
      });
    }
    if (photo) {
      const pw = isFloralTk ? 14 : 17;
      updateEl(photo.id, {
        xPct: leftPad,
        yPct: 26,
        widthPct: pw,
        photoSettings: {
          frame: 'rounded',
          frameBorder: true,
        } as DesignElement['photoSettings'],
      });
      const tx = leftPad + pw + 3;
      const tw = Math.max(24, rightBound - tx);
      for (const el of elements) {
        if (el.kind === 'text' && el.role !== 'serial') {
          el.xPct = tx;
          el.widthPct = tw;
          el.align = isRtl ? 'right' : 'left';
        }
      }
    }
    return { ...project, elements };
  }

  // --- CASE 2: ID CARD FORMAT (landscape 8.5x5.5) ---
  if (isIdCard) {
    const isBronze = lux === 'bronze_split_rings';
    if (isBronze) {
      if (logo) {
        const w = getLogoWidthPct(logo, false, true, false);
        updateEl(logo.id, {
          xPct: 68 + (28 - w) / 2,
          yPct: 10,
          widthPct: w,
          photoSettings: {
            preset: 'original',
            brightness: 100,
            contrast: 100,
            saturation: 100,
            warmth: 0,
            vignette: 0,
            softGlow: 0,
            frame: 'rect',
            frameBorder: false,
          },
        });
      }
      if (photo) {
        updateEl(photo.id, {
          xPct: 70,
          yPct: 26,
          widthPct: 22,
          photoSettings: {
            frame: preset === 'circle_medallion' ? 'circle' : 'rounded',
            frameBorder: true,
          } as DesignElement['photoSettings'],
        });
      }
      return { ...project, elements };
    }

    const kicker = elements.find((e) => e.kind === 'text' && e.label.toLowerCase().includes('cat'));
    const title = findByRole(elements, ['title']);
    const date = findByRole(elements, ['date']);
    const venue = findByRole(elements, ['venue']);
    const body = findByRole(elements, ['body']);

    if (photo) {
      const photoFrame: PhotoFrameShape =
        preset === 'circle_medallion' ? 'circle' : preset === 'arch_hero' ? 'arch' : 'rounded';
      updateEl(photo.id, {
        xPct: 6,
        yPct: 25,
        widthPct: 22,
        photoSettings: {
          frame: photoFrame,
          frameBorder: true,
        } as DesignElement['photoSettings'],
      });
    }
    if (logo) {
      const lw = getLogoWidthPct(logo, false, true, false);
      updateEl(logo.id, {
        xPct: photo ? 94 - lw : 6,
        yPct: 10,
        widthPct: lw,
        photoSettings: {
          preset: 'original',
          brightness: 100,
          contrast: 100,
          saturation: 100,
          warmth: 0,
          vignette: 0,
          softGlow: 0,
          frame: 'rect',
          frameBorder: false,
        },
      });
    }
    const textX = photo ? 33 : logo ? 24 : 6;
    const textW = photo ? 61 : logo ? 70 : 88;
    updateEl(kicker?.id, { xPct: 6, widthPct: 58 });
    updateEl(title?.id, { xPct: textX, yPct: 26, widthPct: textW, align: isRtl ? 'right' : 'left' });
    updateEl(body?.id, { xPct: textX, yPct: 44, widthPct: textW, align: isRtl ? 'right' : 'left' });
    updateEl(date?.id, { xPct: textX, yPct: 50, widthPct: textW, align: isRtl ? 'right' : 'left' });
    updateEl(venue?.id, { xPct: textX, yPct: 64, widthPct: textW, align: isRtl ? 'right' : 'left' });
    return { ...project, elements };
  }

  // --- CASE 3: INVITATIONS, THANK-YOU, SQUARE & VERTICAL ---
  const kicker = elements.find(
    (e) =>
      e.kind === 'text' &&
      e.role === 'accent' &&
      !e.label.toLowerCase().includes('tenue') &&
      !e.label.toLowerCase().includes('dress') &&
      !e.label.toLowerCase().includes('code')
  );
  const title = findByRole(elements, ['title']);
  const body = findByRole(elements, ['body']);
  const date = findByRole(elements, ['date']);
  const venue = findByRole(elements, ['venue']);
  const dress = elements.find(
    (e) =>
      e.kind === 'text' &&
      (e.label.toLowerCase().includes('tenue') || e.label.toLowerCase().includes('dress'))
  );

  const safeTop = getTopOrnamentSafeY(project);
  const safeBottom = getBottomSafeY(project);

  // Place logo cleanly without cropping
  const logoNeutralSettings = {
    preset: 'original' as const,
    brightness: 100,
    contrast: 100,
    saturation: 100,
    warmth: 0,
    vignette: 0,
    softGlow: 0,
    frame: 'rect' as const,
    frameBorder: false,
  };

  if (preset === 'editorial_split' && photo) {
    // Side-by-side editorial layout (ideal for landscape photos or modern cards)
    const photoW = isSquare ? 37 : isVertical ? 40 : 38;
    const photoX = isRtl ? 7 : 100 - photoW - 7;
    const photoAspect = getImageAspect(photo);
    const desiredFrame: PhotoFrameShape =
      photoAspect === 'square' ? 'circle' : photoAspect === 'landscape' ? 'rounded' : 'arch';
    const photoY = Math.max(safeTop + (logo ? 8 : 3), isSquare ? 22 : 24);

    if (logo) {
      const lw = getLogoWidthPct(logo, isSquare, false, false);
      updateEl(logo.id, {
        xPct: isRtl ? 93 - lw : 8,
        yPct: Math.max(6, safeTop - 1),
        widthPct: Math.min(lw, 22),
        photoSettings: logoNeutralSettings,
      });
    }

    updateEl(photo.id, {
      xPct: photoX,
      yPct: photoY,
      widthPct: photoW,
      photoSettings: {
        frame: desiredFrame,
        frameBorder: true,
      } as DesignElement['photoSettings'],
    });

    const textX = isRtl ? photoX + photoW + 5 : 8;
    const textW = Math.max(40, 100 - photoW - 18);
    const textAlign: DesignElement['align'] = isRtl ? 'right' : 'left';
    let ty = Math.max(safeTop + (logo ? 10 : 4), isSquare ? 18 : 21);

    updateEl(kicker?.id, {
      xPct: textX,
      yPct: ty,
      widthPct: textW,
      align: textAlign,
    });
    ty += isSquare ? 7 : 8;
    updateEl(title?.id, {
      xPct: textX,
      yPct: ty,
      widthPct: textW,
      align: textAlign,
      fontSizePt: title ? Math.min(title.fontSizePt, isSquare ? 18 : 22) : 20,
    });
    ty += isSquare ? 16 : 18;
    updateEl(body?.id, {
      xPct: textX,
      yPct: ty,
      widthPct: textW,
      align: textAlign,
      fontSizePt: body ? Math.min(body.fontSizePt, 9.5) : 9,
    });
    const dateY = Math.min(safeBottom - 8, Math.max(ty + 17, isSquare ? 69 : 68));
    updateEl(date?.id, {
      xPct: textX,
      yPct: dateY,
      widthPct: textW,
      align: textAlign,
    });
    updateEl(venue?.id, {
      xPct: textX,
      yPct: Math.min(safeBottom, dateY + 7),
      widthPct: textW,
      align: textAlign,
    });
    if (dress) {
      updateEl(dress.id, { xPct: 10, yPct: Math.min(92, safeBottom + 5.5), widthPct: 80, align: 'center' });
    }
    return { ...project, elements };
  }

  // Centered layouts: arch_hero, circle_medallion, logo_top_center, corner_crest
  let cursorY = safeTop;
  if (logo) {
    const lw = getLogoWidthPct(logo, isSquare, false, false);
    const useCorner = preset === 'corner_crest' || hasTopBow;
    if (useCorner) {
      updateEl(logo.id, {
        xPct: isRtl ? 92 - lw : 8,
        yPct: Math.max(6, hasTopBow ? 8 : safeTop),
        widthPct: Math.min(lw, 15),
        photoSettings: logoNeutralSettings,
      });
      if (!hasTopBow) cursorY = Math.max(cursorY, safeTop + 2);
    } else {
      updateEl(logo.id, {
        xPct: (100 - lw) / 2,
        yPct: Math.max(6, safeTop),
        widthPct: lw,
        photoSettings: logoNeutralSettings,
      });
      const logoHeightEst =
        logo.imageWidthPx && logo.imageHeightPx
          ? Math.min(13, lw * (logo.imageHeightPx / logo.imageWidthPx) * (isSquare ? 1 : 0.72))
          : isSquare
            ? 10
            : 9;
      cursorY += logoHeightEst + 3.5;
    }
  }

  if (photo) {
    const frame: PhotoFrameShape =
      preset === 'circle_medallion'
        ? 'circle'
        : preset === 'arch_hero'
          ? 'arch'
          : photo.photoSettings?.frame || (isSquare ? 'circle' : 'arch');
    const pw = isSquare
      ? frame === 'circle'
        ? 25
        : 23
      : isVertical
        ? 34
        : frame === 'circle'
          ? 27
          : 25;
    updateEl(photo.id, {
      xPct: (100 - pw) / 2,
      yPct: cursorY,
      widthPct: pw,
      photoSettings: {
        frame,
        frameBorder: true,
      } as DesignElement['photoSettings'],
    });
    const heightRatio = frame === 'circle' ? 1 : frame === 'arch' ? 1.15 : 0.85;
    const cardRatio = isSquare ? 1 : isVertical ? 0.5625 : 0.71;
    const estHeightPct = pw * heightRatio * cardRatio;
    cursorY += estHeightPct + (isSquare ? 3.5 : 3.2);
  }

  // Distribute remaining vertical space gracefully between cursorY and safeBottom
  const remaining = Math.max(28, safeBottom - cursorY);
  const stepScale = Math.min(1, remaining / 46);

  if (kicker) {
    updateEl(kicker.id, {
      xPct: 9,
      yPct: cursorY,
      widthPct: 82,
      align: 'center',
    });
    cursorY += (isSquare ? 5.8 : 6.2) * stepScale;
  }

  if (title) {
    const nextTitleSize = photo
      ? Math.min(title.fontSizePt, isSquare ? 18 : 22)
      : title.fontSizePt;
    updateEl(title.id, {
      xPct: 8,
      yPct: cursorY,
      widthPct: 84,
      align: 'center',
      fontSizePt: nextTitleSize,
    });
    cursorY += (isSquare ? 11.5 : 12.2) * stepScale;
  }

  if (body) {
    const nextMsgSize = photo
      ? Math.min(body.fontSizePt, isSquare ? 8.5 : 9.5)
      : body.fontSizePt;
    updateEl(body.id, {
      xPct: 12,
      yPct: cursorY,
      widthPct: 76,
      align: 'center',
      fontSizePt: nextMsgSize,
    });
    cursorY += (isSquare ? 13 : 13.5) * stepScale;
  }

  const finalDateY = Math.min(safeBottom - 6.5, Math.max(cursorY + 1, isSquare ? 74 : 71));
  if (date) {
    updateEl(date.id, {
      xPct: 9,
      yPct: finalDateY,
      widthPct: 82,
      align: 'center',
    });
  }
  if (venue) {
    updateEl(venue.id, {
      xPct: 9,
      yPct: Math.min(safeBottom + 1, finalDateY + (isSquare ? 6.8 : 6.5)),
      widthPct: 82,
      align: 'center',
    });
  }
  if (dress) {
    updateEl(dress.id, {
      xPct: 10,
      yPct: Math.min(92.5, safeBottom + 5.5),
      widthPct: 80,
      align: 'center',
    });
  }

  return { ...project, elements };
}

export function smartInsertMediaElement(
  project: DesignProject,
  params: {
    role: 'photo' | 'logo';
    imageUrl: string;
    widthPx: number;
    heightPx: number;
    defaultPhotoSettings: DesignElement['photoSettings'];
  }
): { project: DesignProject; insertedId: string } {
  const { role, imageUrl, widthPx, heightPx, defaultPhotoSettings } = params;
  const existingIdx = project.elements.findIndex(
    (e) => e.kind === 'image' && e.role === role
  );

  const insertedId =
    existingIdx >= 0 ? project.elements[existingIdx].id : `img_${role}_${Date.now()}`;

  const nextElement: DesignElement = {
    id: insertedId,
    kind: 'image',
    label: role === 'logo' ? 'Logo' : 'Photo',
    role,
    imageUrl,
    imageWidthPx: widthPx,
    imageHeightPx: heightPx,
    photoSettings:
      role === 'logo'
        ? {
            preset: 'original',
            brightness: 100,
            contrast: 100,
            saturation: 100,
            warmth: 0,
            vignette: 0,
            softGlow: 0,
            frame: 'rect',
            frameBorder: false,
          }
        : defaultPhotoSettings,
    xPct: role === 'logo' ? 43 : 35,
    yPct: role === 'logo' ? 7 : 18,
    widthPct: role === 'logo' ? 14 : 26,
    fontSizePt: 10,
    fontFamily: 'Plus Jakarta Sans',
    color: project.palette.textPrimary,
    align: 'center',
    fontWeight: '400',
  };

  const nextElements =
    existingIdx >= 0
      ? project.elements.map((el, i) => (i === existingIdx ? nextElement : el))
      : [...project.elements, nextElement];

  const laidOut = applySmartMediaLayout({ ...project, elements: nextElements }, 'auto');
  return { project: laidOut, insertedId };
}
