import type {
  DesignElement,
  DesignPalette,
  DesignProject,
  FormatKey,
  QualityCertificate,
  StudioBrief,
} from '../types/fetecarte.ts';
import { FORMAT_SPECS, OCCASION_META } from '../data/formats.ts';
import {
  STUDIO_AMBIANCES,
  STUDIO_COMPOSITIONS,
  buildReadyCopyVersions,
  type CopyTone,
  type StudioComposition,
} from '../data/compositions.ts';
import { contrastRatio, generateQualityCertificate } from './canvasRenderer.ts';

export interface StudioProposition {
  id: string;
  compositionName: string;
  project: DesignProject;
  certificate: QualityCertificate;
  palettes: DesignPalette[];
}

function pickContrastSafeColor(preferred: string, bg: string, fallbackLight = '#FFFFFF', fallbackDark = '#1C1917'): string {
  if (contrastRatio(preferred, bg) >= 3.2) return preferred;
  return contrastRatio(fallbackLight, bg) > contrastRatio(fallbackDark, bg)
    ? fallbackLight
    : fallbackDark;
}

function clampElementsToSafeZone(elements: DesignElement[]): DesignElement[] {
  return elements.map((el) => {
    const safeX = Math.max(5, Math.min(90, el.xPct));
    const safeW = Math.max(18, Math.min(95 - safeX, el.widthPct));
    const safeY = Math.max(5, Math.min(90, el.yPct));
    return {
      ...el,
      xPct: safeX,
      widthPct: safeW,
      yPct: safeY,
    };
  });
}

function buildElementsForComposition(params: {
  brief: StudioBrief;
  composition: StudioComposition;
  palette: DesignPalette;
  titleFont: DesignElement['fontFamily'];
  bodyFont: DesignElement['fontFamily'];
  formatKey: FormatKey;
  docType: 'invitation' | 'ticket' | 'remerciement';
}): DesignElement[] {
  const { brief, composition, palette, titleFont, bodyFont, formatKey, docType } = params;
  const occasionMeta = OCCASION_META.find((o) => o.id === brief.occasion);
  const isTicket =
    docType === 'ticket' ||
    formatKey === 'ticket_souche' ||
    formatKey === 'ticket_compact';
  const isRtl = brief.language === 'ar';

  const kickerText =
    docType === 'remerciement'
      ? brief.language === 'en'
        ? 'THANK YOU'
        : brief.language === 'ar'
          ? 'شكراً لكم'
          : 'CARTE DE REMERCIEMENT'
      : isTicket
        ? `${(occasionMeta?.label || 'ÉVÉNEMENT').toUpperCase()} · PASS INVITÉ`
        : brief.language === 'en'
          ? `OFFICIAL INVITATION · ${(occasionMeta?.label || '').toUpperCase()}`
          : brief.language === 'ar'
            ? 'دعوة كريمة'
            : `INVITATION · ${(occasionMeta?.label || 'CÉLÉBRATION').toUpperCase()}`;

  const primaryColor = pickContrastSafeColor(palette.textPrimary, palette.background);
  const secondaryColor = pickContrastSafeColor(palette.textSecondary, palette.background);
  const accentColor = pickContrastSafeColor(palette.accent, palette.background);

  const mainTitle =
    docType === 'remerciement'
      ? brief.language === 'en'
        ? 'Thank you warmly!'
        : brief.language === 'ar'
          ? 'شكراً من القلب'
          : 'Merci infiniment !'
      : brief.names.trim() || brief.title.trim() || 'Notre Célébration';

  const subtitleOrEvent =
    docType === 'remerciement'
      ? brief.title.trim() || occasionMeta?.label || ''
      : brief.title.trim() && brief.names.trim()
        ? brief.title.trim()
        : '';

  const messageText =
    docType === 'remerciement'
      ? brief.language === 'en'
        ? 'Your presence and kind blessings made this celebration truly unforgettable.'
        : 'Votre présence, vos prières et votre affection ont rendu ce moment inoubliable.'
      : brief.message.trim() ||
        buildReadyCopyVersions({
          occasion: brief.occasion,
          names: brief.names,
          title: brief.title,
          date: brief.date,
          venue: brief.venue,
          language: brief.language,
        }).chaleureux;

  const dateTimeText = [brief.date, brief.time].filter(Boolean).join(' · ') || 'Date à confirmer';
  const venueText = brief.venue.trim() || 'Niamey, Niger';
  const contactText = brief.contact.trim() ? `Infos : ${brief.contact.trim()}` : '';

  const elements: DesignElement[] = [];

  if (isTicket) {
    // Mise en page Ticket avec souche décorative (Zéro QR code)
    if (brief.logoDataUrl) {
      elements.push({
        id: `el_logo_${composition.id}`,
        kind: 'image',
        label: 'Logo',
        imageUrl: brief.logoDataUrl,
        imageWidthPx: brief.logoWidthPx,
        imageHeightPx: brief.logoHeightPx,
        photoSettings: {
          preset: 'auto',
          brightness: 100,
          contrast: 100,
          saturation: 100,
          warmth: 0,
          vignette: 0,
          frame: 'rounded',
          frameBorder: true,
        },
        xPct: 58,
        yPct: 14,
        widthPct: 10,
        fontSizePt: 10,
        fontFamily: bodyFont,
        color: primaryColor,
        align: 'center',
        fontWeight: '400',
      });
    }

    elements.push(
      {
        id: `el_tk_kicker_${composition.id}`,
        kind: 'text',
        label: 'Catégorie',
        text: kickerText,
        xPct: 6,
        yPct: 15,
        widthPct: 56,
        fontSizePt: 9,
        fontFamily: bodyFont,
        color: accentColor,
        align: 'left',
        fontWeight: '700',
        letterSpacingEm: 0.16,
        uppercase: true,
      },
      {
        id: `el_tk_title_${composition.id}`,
        kind: 'text',
        label: 'Titre',
        text: mainTitle,
        xPct: 6,
        yPct: 33,
        widthPct: 62,
        fontSizePt: formatKey === 'ticket_compact' ? 16 : 19,
        fontFamily: titleFont,
        color: primaryColor,
        align: 'left',
        fontWeight: '700',
        uppercase: composition.uppercaseTitle,
      },
      {
        id: `el_tk_info_${composition.id}`,
        kind: 'text',
        label: 'Date & Lieu',
        text: `${dateTimeText} · ${venueText}`,
        xPct: 6,
        yPct: 66,
        widthPct: 62,
        fontSizePt: 9.5,
        fontFamily: bodyFont,
        color: secondaryColor,
        align: 'left',
        fontWeight: '600',
      },
      {
        id: `el_tk_stub_lbl_${composition.id}`,
        kind: 'text',
        label: 'Souche',
        text: 'INVITATION',
        xPct: 75,
        yPct: 28,
        widthPct: 20,
        fontSizePt: 8.5,
        fontFamily: bodyFont,
        color: accentColor,
        align: 'center',
        fontWeight: '700',
      },
      {
        id: `el_tk_serial_${composition.id}`,
        kind: 'text',
        label: 'Numéro de série',
        text: 'N° FC-0001',
        xPct: 75,
        yPct: 55,
        widthPct: 20,
        fontSizePt: 10,
        fontFamily: 'JetBrains Mono',
        color: primaryColor,
        align: 'center',
        fontWeight: '700',
      }
    );

    return clampElementsToSafeZone(elements);
  }

  // Cartes verticales / carrées
  const hasPhoto = Boolean(brief.photoDataUrl) && docType !== 'remerciement';
  const align = isRtl ? 'right' : composition.align;
  const xBase = align === 'center' ? 11 : 9;
  const wBase = align === 'center' ? 78 : 82;

  if (brief.logoDataUrl) {
    elements.push({
      id: `el_logo_${composition.id}`,
      kind: 'image',
      label: 'Logo',
      imageUrl: brief.logoDataUrl,
      imageWidthPx: brief.logoWidthPx,
      imageHeightPx: brief.logoHeightPx,
      photoSettings: {
        preset: 'auto',
        brightness: 100,
        contrast: 100,
        saturation: 100,
        warmth: 0,
        vignette: 0,
        frame: 'circle',
        frameBorder: true,
      },
      xPct: align === 'center' ? 43 : 9,
      yPct: 7,
      widthPct: 14,
      fontSizePt: 10,
      fontFamily: bodyFont,
      color: primaryColor,
      align: 'center',
      fontWeight: '400',
    });
  }

  let cursorY = brief.logoDataUrl ? 19 : 11;

  if (hasPhoto && brief.photoDataUrl) {
    const photoW = composition.architecture === 'photo_split_band' ? 36 : 30;
    const photoX =
      composition.architecture === 'photo_split_band' && align === 'left'
        ? 55
        : (100 - photoW) / 2;
    const photoY = composition.architecture === 'photo_split_band' ? 23 : cursorY + 4;

    elements.push({
      id: `el_photo_${composition.id}`,
      kind: 'image',
      label: 'Photo',
      imageUrl: brief.photoDataUrl,
      imageWidthPx: brief.photoWidthPx,
      imageHeightPx: brief.photoHeightPx,
      photoSettings: {
        preset: composition.photoPreset,
        brightness: 102,
        contrast: 106,
        saturation: 108,
        warmth: 6,
        vignette: 8,
        frame: composition.photoFrame,
        frameBorder: true,
      },
      xPct: photoX,
      yPct: photoY,
      widthPct: photoW,
      fontSizePt: 10,
      fontFamily: bodyFont,
      color: primaryColor,
      align: 'center',
      fontWeight: '400',
    });

    if (composition.architecture !== 'photo_split_band') {
      cursorY = photoY + 25;
    }
  }

  const textWidth =
    hasPhoto && composition.architecture === 'photo_split_band' ? 44 : wBase;

  elements.push({
    id: `el_kicker_${composition.id}`,
    kind: 'text',
    label: 'En-tête',
    text: kickerText,
    xPct: xBase,
    yPct: hasPhoto ? 8 : cursorY,
    widthPct: wBase,
    fontSizePt: 9.5,
    fontFamily: bodyFont,
    color: accentColor,
    align,
    fontWeight: '700',
    letterSpacingEm: isRtl ? 0 : 0.18,
    uppercase: !isRtl,
  });

  const titleY = hasPhoto && composition.architecture !== 'photo_split_band' ? cursorY : cursorY + 9;
  const titleLen = mainTitle.length;
  const titlePt =
    formatKey === 'a6'
      ? titleLen > 22
        ? 19
        : 23
      : titleLen > 24
        ? 22
        : 28;

  elements.push({
    id: `el_title_${composition.id}`,
    kind: 'text',
    label: 'Noms / Titre',
    text: mainTitle,
    xPct: xBase,
    yPct: titleY,
    widthPct: textWidth,
    fontSizePt: titlePt,
    fontFamily: isRtl ? 'Amiri' : titleFont,
    color: primaryColor,
    align,
    fontWeight: '700',
    uppercase: !isRtl && composition.uppercaseTitle,
  });

  let nextY = titleY + (titleLen > 18 ? 17 : 13);
  if (subtitleOrEvent) {
    elements.push({
      id: `el_sub_${composition.id}`,
      kind: 'text',
      label: 'Thème',
      text: subtitleOrEvent,
      xPct: xBase,
      yPct: nextY,
      widthPct: textWidth,
      fontSizePt: 11.5,
      fontFamily: bodyFont,
      color: accentColor,
      align,
      fontWeight: '600',
    });
    nextY += 8;
  }

  elements.push({
    id: `el_msg_${composition.id}`,
    kind: 'text',
    label: 'Message',
    text: messageText,
    xPct: align === 'center' ? 13 : xBase,
    yPct: Math.min(58, nextY + 2),
    widthPct: align === 'center' ? 74 : textWidth,
    fontSizePt: formatKey === 'statut_vertical' ? 11.5 : 10.5,
    fontFamily: isRtl ? 'Amiri' : bodyFont,
    color: secondaryColor,
    align,
    fontWeight: '400',
  });

  elements.push({
    id: `el_date_${composition.id}`,
    kind: 'text',
    label: 'Date & Heure',
    text: dateTimeText,
    xPct: xBase,
    yPct: 72,
    widthPct: wBase,
    fontSizePt: 12,
    fontFamily: 'Bricolage Grotesque',
    color: primaryColor,
    align,
    fontWeight: '700',
  });

  elements.push({
    id: `el_venue_${composition.id}`,
    kind: 'text',
    label: 'Lieu',
    text: venueText,
    xPct: xBase,
    yPct: 80,
    widthPct: wBase,
    fontSizePt: 10.5,
    fontFamily: bodyFont,
    color: accentColor,
    align,
    fontWeight: '600',
  });

  if (contactText) {
    elements.push({
      id: `el_contact_${composition.id}`,
      kind: 'text',
      label: 'Contact',
      text: contactText,
      xPct: xBase,
      yPct: 87,
      widthPct: wBase,
      fontSizePt: 9,
      fontFamily: bodyFont,
      color: secondaryColor,
      align,
      fontWeight: '600',
    });
  }

  return clampElementsToSafeZone(elements);
}

export function generateStudioPropositions(
  brief: StudioBrief,
  variationOffset = 0
): StudioProposition[] {
  const ambiance =
    STUDIO_AMBIANCES.find((a) => a.id === brief.ambiance) ?? STUDIO_AMBIANCES[0];
  const occasionMeta = OCCASION_META.find((o) => o.id === brief.occasion);
  const docType: 'invitation' | 'ticket' =
    brief.formatKey === 'ticket_souche' || brief.formatKey === 'ticket_compact'
      ? 'ticket'
      : occasionMeta?.defaultType === 'ticket' && brief.formatKey !== 'a5' && brief.formatKey !== 'a6'
        ? 'ticket'
        : 'invitation';

  // Sélectionner des compositions adaptées à l'ambiance ou au type de document
  const matching = STUDIO_COMPOSITIONS.filter((c) =>
    docType === 'ticket'
      ? c.architecture.startsWith('ticket_')
      : !c.architecture.startsWith('ticket_') && c.preferredAmbiances.includes(ambiance.id)
  );
  const pool =
    matching.length >= 5
      ? matching
      : STUDIO_COMPOSITIONS.filter((c) =>
          docType === 'ticket' ? c.architecture.startsWith('ticket_') : !c.architecture.startsWith('ticket_')
        );

  const spec = FORMAT_SPECS[brief.formatKey];
  const now = new Date().toISOString();
  const results: StudioProposition[] = [];

  for (let i = 0; i < 5; i++) {
    const comp = pool[(i + variationOffset * 2) % pool.length];
    const palette = ambiance.palettes[(i + variationOffset) % ambiance.palettes.length];
    const elements = buildElementsForComposition({
      brief,
      composition: comp,
      palette,
      titleFont: ambiance.titleFont,
      bodyFont: ambiance.bodyFont,
      formatKey: brief.formatKey,
      docType,
    });

    const project: DesignProject = {
      id: `prj_studio_${Date.now().toString(36)}_${i}`,
      ownerId: 'local_user',
      source: 'studio_pro',
      compositionId: comp.id,
      ambianceId: ambiance.id,
      title: brief.title.trim() || `${occasionMeta?.label || 'Événement'} · ${brief.names || 'Studio'}`,
      type: docType,
      occasion: brief.occasion,
      language: brief.language,
      formatKey: brief.formatKey,
      widthCm: spec.widthCm,
      heightCm: spec.heightCm,
      palette,
      elements,
      eventNames: brief.names,
      eventDate: brief.date,
      eventTime: brief.time,
      eventVenue: brief.venue,
      eventContact: brief.contact,
      eventMessage: brief.message,
      paperFinish: 'mat',
      goldFoil: ambiance.id === 'elegance_doree' || ambiance.id === 'tradition',
      hasAnimatedInvite: true,
      createdAt: now,
      updatedAt: now,
    };

    const cert = generateQualityCertificate(project);
    // Contrôle qualité automatique : si le contraste n'est pas OK, forcer le contraste élevé
    if (!cert.contrastAndLegibilityOk) {
      project.elements = project.elements.map((el) =>
        el.kind === 'text'
          ? {
              ...el,
              color: pickContrastSafeColor(el.color, project.palette.background),
            }
          : el
      );
    }

    results.push({
      id: `prop_${comp.id}_${i}`,
      compositionName: comp.name,
      project,
      certificate: generateQualityCertificate(project),
      palettes: ambiance.palettes,
    });
  }

  return results;
}

export function buildEventPack(
  chosenProject: DesignProject,
  brief?: Partial<StudioBrief>
): DesignProject[] {
  const effectiveBrief: StudioBrief = {
    occasion: chosenProject.occasion,
    names: chosenProject.eventNames || brief?.names || chosenProject.title,
    title: chosenProject.title,
    date: chosenProject.eventDate || brief?.date || '',
    time: chosenProject.eventTime || brief?.time || '',
    venue: chosenProject.eventVenue || brief?.venue || '',
    message: chosenProject.eventMessage || brief?.message || '',
    contact: chosenProject.eventContact || brief?.contact || '',
    ambiance: chosenProject.ambianceId || brief?.ambiance || 'elegance_doree',
    language: chosenProject.language,
    contentScope: 'pack_evenement',
    formatKey: chosenProject.formatKey,
    logoDataUrl: brief?.logoDataUrl,
    photoDataUrl: brief?.photoDataUrl,
  };

  const ambiance =
    STUDIO_AMBIANCES.find((a) => a.id === effectiveBrief.ambiance) ?? STUDIO_AMBIANCES[0];
  const comp =
    STUDIO_COMPOSITIONS.find((c) => c.id === chosenProject.compositionId) ??
    STUDIO_COMPOSITIONS[0];

  const targets: Array<{
    formatKey: FormatKey;
    docType: 'invitation' | 'ticket' | 'remerciement';
    suffix: string;
  }> = [
    {
      formatKey: chosenProject.formatKey === 'a6' ? 'a6' : 'a5',
      docType: 'invitation',
      suffix: 'Invitation Imprimable',
    },
    { formatKey: 'carre', docType: 'invitation', suffix: 'Carré WhatsApp / Réseaux' },
    { formatKey: 'statut_vertical', docType: 'invitation', suffix: 'Statut WhatsApp 9:16' },
    { formatKey: 'a6', docType: 'remerciement', suffix: 'Carte de Remerciement' },
    { formatKey: 'ticket_souche', docType: 'ticket', suffix: 'Ticket avec Souche Numéroté' },
  ];

  const now = new Date().toISOString();
  return targets.map((target, idx) => {
    const spec = FORMAT_SPECS[target.formatKey];
    const elements =
      idx === 0 && chosenProject.formatKey === target.formatKey
        ? chosenProject.elements
        : buildElementsForComposition({
            brief: effectiveBrief,
            composition: comp,
            palette: chosenProject.palette,
            titleFont: ambiance.titleFont,
            bodyFont: ambiance.bodyFont,
            formatKey: target.formatKey,
            docType: target.docType,
          });

    return {
      ...chosenProject,
      id: `${chosenProject.id}_pack_${idx}`,
      title: `${chosenProject.title} · ${target.suffix}`,
      type: target.docType,
      formatKey: target.formatKey,
      widthCm: spec.widthCm,
      heightCm: spec.heightCm,
      elements,
      updatedAt: now,
    };
  });
}

export function clonePackForNewDate(
  project: DesignProject,
  newDate: string,
  newTime: string,
  newVenue?: string
): DesignProject {
  const now = new Date().toISOString();
  const effectiveVenue = newVenue?.trim() || project.eventVenue || '';
  const dateLine = [newDate, newTime].filter(Boolean).join(' · ');

  const updatedElements = project.elements.map((el) => {
    if (el.kind !== 'text') return el;
    if (el.label.toLowerCase().includes('date')) {
      return { ...el, text: dateLine };
    }
    if (el.label.toLowerCase().includes('lieu') && effectiveVenue) {
      return { ...el, text: effectiveVenue };
    }
    return el;
  });

  return {
    ...project,
    id: `prj_redate_${Date.now().toString(36)}`,
    eventDate: newDate,
    eventTime: newTime,
    eventVenue: effectiveVenue,
    elements: updatedElements,
    createdAt: now,
    updatedAt: now,
  };
}

export async function requestStudioCopywriting(brief: StudioBrief): Promise<{
  versions: Record<CopyTone, string>;
  source: 'gemini' | 'library';
}> {
  const fallback = buildReadyCopyVersions({
    occasion: brief.occasion,
    names: brief.names,
    title: brief.title,
    date: brief.date,
    venue: brief.venue,
    language: brief.language,
  });

  try {
    const res = await fetch('/api/gemini/copywriting', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        occasion: brief.occasion,
        names: brief.names,
        title: brief.title,
        date: brief.date,
        time: brief.time,
        venue: brief.venue,
        language: brief.language,
      }),
    });
    if (!res.ok) {
      return { versions: fallback, source: 'library' };
    }
    const data = (await res.json()) as {
      versions?: Partial<Record<CopyTone, string>>;
    };
    if (
      data.versions?.formel &&
      data.versions?.chaleureux &&
      data.versions?.familial
    ) {
      return {
        versions: {
          formel: data.versions.formel,
          chaleureux: data.versions.chaleureux,
          familial: data.versions.familial,
        },
        source: 'gemini',
      };
    }
    return { versions: fallback, source: 'library' };
  } catch {
    return { versions: fallback, source: 'library' };
  }
}
