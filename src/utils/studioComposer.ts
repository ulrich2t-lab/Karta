import type {
  DesignElement,
  DesignPalette,
  DesignProject,
  FormatKey,
  QualityCertificate,
  StudioBrief,
} from '../types/karta.ts';
import { FORMAT_SPECS, OCCASION_META } from '../data/formats.ts';
import {
  STUDIO_AMBIANCES,
  STUDIO_COMPOSITIONS,
  buildReadyCopyVersions,
  type StudioComposition,
} from '../data/compositions.ts';
import { getPaletteById } from '../data/palettes.ts';
import {
  contrastRatio,
  generateHarmonies,
  normalizeHex,
  suggestHighContrastText,
} from './colorUtils.ts';
import { generateQualityCertificate } from './canvasRenderer.ts';

export interface StudioProposition {
  id: string;
  compositionName: string;
  project: DesignProject;
  certificate: QualityCertificate;
  palettes: DesignPalette[];
}

function buildPaletteVariations(brief: StudioBrief): DesignPalette[] {
  const ambiance =
    STUDIO_AMBIANCES.find((a) => a.id === brief.ambiance) ?? STUDIO_AMBIANCES[0];

  if (brief.colorPreference === 'palette' && brief.preferredPaletteId) {
    const base = getPaletteById(brief.preferredPaletteId);
    const harmonies = generateHarmonies(base.accent);
    const lightVer: DesignPalette = {
      ...base,
      id: `${base.id}_light`,
      name: `${base.name} (Clair)`,
      background: harmonies[1]?.background ?? '#FAF7F2',
      ...suggestHighContrastText(harmonies[1]?.background ?? '#FAF7F2'),
      gradient: undefined,
    };
    const darkVer: DesignPalette = {
      ...base,
      id: `${base.id}_dark`,
      name: `${base.name} (Sombre)`,
      background: harmonies[0]?.background ?? '#141219',
      ...suggestHighContrastText(harmonies[0]?.background ?? '#141219'),
      gradient: undefined,
    };
    const goldVer: DesignPalette = {
      ...base,
      id: `${base.id}_gold`,
      name: `${base.name} (Or)`,
      accent: '#E1B556',
      borderColor: '#E1B556',
      ornamentColor: '#E1B556',
      metallicFoil: 'gold',
    };
    return [base, lightVer, darkVer, goldVer, ambiance.primaryPalette];
  }

  if (brief.colorPreference === 'custom' && brief.preferredHex) {
    const hex = normalizeHex(brief.preferredHex, '#B8893A');
    const harmonies = generateHarmonies(hex);
    return harmonies.slice(0, 5).map((h, idx) => ({
      ...ambiance.primaryPalette,
      id: `custom_harmony_${idx}`,
      name: h.label,
      background: h.background,
      accent: h.accent,
      borderColor: h.accent,
      ornamentColor: h.accent,
      stubColor: h.accent,
      textPrimary: h.textPrimary,
      textSecondary: h.textSecondary,
      metallicFoil: idx === 4 ? 'gold' : 'none',
      gradient: undefined,
    }));
  }

  return [ambiance.primaryPalette, ...ambiance.variantPalettes];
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
    docType === 'ticket' || formatKey === 'ticket_souche' || formatKey === 'ticket_compact';
  const isRtl = brief.language === 'ar';

  const safeText = suggestHighContrastText(palette.background);
  const primaryColor =
    contrastRatio(palette.textPrimary, palette.background) >= 3.2
      ? palette.textPrimary
      : safeText.textPrimary;
  const secondaryColor =
    contrastRatio(palette.textSecondary, palette.background) >= 2.6
      ? palette.textSecondary
      : safeText.textSecondary;
  const accentColor =
    contrastRatio(palette.accent, palette.background) >= 2.4
      ? palette.accent
      : primaryColor;

  const kickerText =
    docType === 'remerciement'
      ? brief.language === 'en'
        ? 'Thank You'
        : brief.language === 'ar'
          ? 'شكراً لكم'
          : 'Remerciements'
      : isTicket
        ? brief.language === 'en'
          ? 'Collectible Event Pass'
          : brief.language === 'ar'
            ? 'تذكرة دعوة خاصة'
            : 'Ticket invité · Souvenir'
        : brief.language === 'en'
          ? occasionMeta?.label.en || 'Celebration'
          : brief.language === 'ar'
            ? occasionMeta?.label.ar || 'دعوة كريمة'
            : occasionMeta?.label.fr || 'Célébration';

  const mainTitle =
    docType === 'remerciement'
      ? brief.language === 'en'
        ? 'Thank you warmly'
        : brief.language === 'ar'
          ? 'شكراً من القلب'
          : 'Merci infiniment'
      : brief.names.trim() || brief.title.trim() || 'Notre Célébration';

  const copyFallback = buildReadyCopyVersions(
    brief.occasion,
    brief.names,
    brief.language,
    brief.venue
  )[1].message;

  const messageText =
    docType === 'remerciement'
      ? brief.language === 'en'
        ? 'Your presence and kind words made this celebration unforgettable.'
        : brief.language === 'ar'
          ? 'حضوركم ومشاعركم الصادقة جعلت هذه المناسبة لا تُنسى.'
          : 'Votre présence et vos attentions ont rendu ce moment inoubliable.'
      : brief.message.trim() || copyFallback;

  const dateLine = [brief.date, brief.time].filter(Boolean).join(' · ') || 'Date à confirmer';
  const venueLine = [brief.venue.trim(), brief.contact.trim()].filter(Boolean).join(' · ');

  if (isTicket) {
    return [
      {
        id: `el_tk_k_${composition.id}`,
        kind: 'text',
        label: 'Catégorie',
        role: 'accent',
        text: kickerText,
        xPct: 6,
        yPct: 16,
        widthPct: 60,
        fontSizePt: 8.5,
        fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
        color: accentColor,
        align: 'left',
        fontWeight: '700',
        uppercase: !isRtl,
        letterSpacingEm: isRtl ? 0 : 0.14,
      },
      {
        id: `el_tk_t_${composition.id}`,
        kind: 'text',
        label: 'Titre',
        role: 'title',
        text: mainTitle,
        xPct: 6,
        yPct: 33,
        widthPct: 60,
        fontSizePt: formatKey === 'ticket_compact' ? 16 : 20,
        fontFamily: isRtl ? 'Amiri' : titleFont,
        color: primaryColor,
        align: 'left',
        fontWeight: '700',
      },
      {
        id: `el_tk_d_${composition.id}`,
        kind: 'text',
        label: 'Date & Heure',
        role: 'date',
        text: dateLine,
        xPct: 6,
        yPct: 60,
        widthPct: 60,
        fontSizePt: 10,
        fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
        color: accentColor,
        align: 'left',
        fontWeight: '600',
      },
      {
        id: `el_tk_v_${composition.id}`,
        kind: 'text',
        label: 'Lieu',
        role: 'venue',
        text: venueLine || 'Sur invitation',
        xPct: 6,
        yPct: 75,
        widthPct: 60,
        fontSizePt: 9,
        fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
        color: secondaryColor,
        align: 'left',
        fontWeight: '400',
      },
      {
        id: `el_tk_s_${composition.id}`,
        kind: 'text',
        label: 'Numéro de série',
        role: 'serial',
        text: 'N° KS-0001',
        xPct: 73,
        yPct: 75,
        widthPct: 26,
        fontSizePt: 8.5,
        fontFamily: 'JetBrains Mono',
        color: accentColor,
        align: 'center',
        fontWeight: '700',
      },
    ];
  }

  const align: DesignElement['align'] =
    composition.layoutVariant === 'editorial_split' ? (isRtl ? 'right' : 'left') : 'center';
  const elements: DesignElement[] = [];

  if (brief.logoDataUrl) {
    elements.push({
      id: `el_logo_${composition.id}`,
      kind: 'image',
      label: 'Logo',
      role: 'logo',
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
        frameBorder: false,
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

  let y = brief.logoDataUrl ? 19 : 13;
  if (brief.photoDataUrl && docType !== 'remerciement') {
    elements.push({
      id: `el_photo_${composition.id}`,
      kind: 'image',
      label: 'Photo',
      role: 'photo',
      imageUrl: brief.photoDataUrl,
      imageWidthPx: brief.photoWidthPx,
      imageHeightPx: brief.photoHeightPx,
      photoSettings: {
        preset: 'auto',
        brightness: 102,
        contrast: 105,
        saturation: 105,
        warmth: 5,
        vignette: 0,
        frame: composition.layoutVariant === 'arch_hero' ? 'arch' : 'circle',
        frameBorder: true,
      },
      xPct: align === 'center' ? 35 : 60,
      yPct: y,
      widthPct: 30,
      fontSizePt: 10,
      fontFamily: bodyFont,
      color: primaryColor,
      align: 'center',
      fontWeight: '400',
    });
    if (align === 'center') y += 26;
  }

  elements.push(
    {
      id: `el_kicker_${composition.id}`,
      kind: 'text',
      label: 'En-tête',
      role: 'accent',
      text: kickerText,
      xPct: 9,
      yPct: y,
      widthPct: 82,
      fontSizePt: 9,
      fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
      color: accentColor,
      align,
      fontWeight: '600',
      uppercase: !isRtl,
      letterSpacingEm: isRtl ? 0 : 0.16,
    },
    {
      id: `el_title_${composition.id}`,
      kind: 'text',
      label: 'Noms / Titre',
      role: 'title',
      text: mainTitle,
      xPct: 8,
      yPct: Math.min(48, y + 8),
      widthPct: 84,
      fontSizePt: formatKey === 'a6' ? 21 : 26,
      fontFamily: isRtl ? 'Amiri' : titleFont,
      color: primaryColor,
      align,
      fontWeight: '700',
    },
    {
      id: `el_msg_${composition.id}`,
      kind: 'text',
      label: 'Message',
      role: 'body',
      text: messageText,
      xPct: align === 'center' ? 12 : 9,
      yPct: Math.min(62, y + 23),
      widthPct: align === 'center' ? 76 : 82,
      fontSizePt: 10.5,
      fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
      color: secondaryColor,
      align,
      fontWeight: '400',
    },
    {
      id: `el_date_${composition.id}`,
      kind: 'text',
      label: 'Date & Heure',
      role: 'date',
      text: dateLine,
      xPct: 9,
      yPct: 75,
      widthPct: 82,
      fontSizePt: 11.5,
      fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
      color: primaryColor,
      align,
      fontWeight: '700',
    },
    {
      id: `el_venue_${composition.id}`,
      kind: 'text',
      label: 'Lieu & Contact',
      role: 'venue',
      text: venueLine || 'Détails communiqués aux invités',
      xPct: 9,
      yPct: 83,
      widthPct: 82,
      fontSizePt: 9.5,
      fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
      color: accentColor,
      align,
      fontWeight: '600',
    }
  );

  return elements;
}

export function generateStudioPropositions(
  brief: StudioBrief,
  variationOffset = 0
): StudioProposition[] {
  const ambiance =
    STUDIO_AMBIANCES.find((a) => a.id === brief.ambiance) ?? STUDIO_AMBIANCES[0];
  const palettePool = buildPaletteVariations(brief);
  const matchingComps = STUDIO_COMPOSITIONS.filter((c) =>
    c.ambianceIds.includes(ambiance.id)
  );
  const compPool = matchingComps.length >= 5 ? matchingComps : STUDIO_COMPOSITIONS;

  const isTicketScope = brief.contentScope === 'ticket_seul';
  const effectiveFormatKey: FormatKey = isTicketScope
    ? brief.formatKey === 'ticket_compact'
      ? 'ticket_compact'
      : 'ticket_souche'
    : brief.formatKey;
  const spec = FORMAT_SPECS[effectiveFormatKey];
  const docType: 'invitation' | 'ticket' =
    isTicketScope ||
    effectiveFormatKey === 'ticket_souche' ||
    effectiveFormatKey === 'ticket_compact'
      ? 'ticket'
      : 'invitation';

  const now = new Date().toISOString();
  const propositions: StudioProposition[] = [];

  for (let i = 0; i < 5; i++) {
    const comp = compPool[(i + variationOffset * 2) % compPool.length];
    const basePal = palettePool[(i + variationOffset) % palettePool.length];
    const palette: DesignPalette = {
      ...basePal,
      motif: comp.motif,
    };

    const elements = buildElementsForComposition({
      brief,
      composition: comp,
      palette,
      titleFont: ambiance.titleFont,
      bodyFont: ambiance.bodyFont,
      formatKey: effectiveFormatKey,
      docType,
    });

    const project: DesignProject = {
      id: `prj_studio_${Date.now().toString(36)}_${variationOffset}_${i}`,
      ownerId: 'local_guest',
      source: 'studio_pro',
      compositionId: comp.id,
      ambianceId: ambiance.id,
      eventGroup: brief.title.trim() || brief.names.trim() || 'Événement Studio',
      title: brief.title.trim() || `${brief.names.trim() || 'Célébration'} · ${comp.name}`,
      type: docType,
      occasion: brief.occasion,
      language: brief.language,
      formatKey: effectiveFormatKey,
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
      goldFoil: palette.metallicFoil === 'gold',
      metallicFoil: palette.metallicFoil ?? 'none',
      savedBrief: brief,
      status: 'draft',
      createdAt: now,
      updatedAt: now,
    };

    propositions.push({
      id: `prop_${comp.id}_${variationOffset}_${i}`,
      compositionName: comp.name,
      project,
      certificate: generateQualityCertificate(project),
      palettes: palettePool,
    });
  }

  return propositions;
}

export function buildEventPack(
  baseProject: DesignProject,
  brief?: Partial<StudioBrief>
): DesignProject[] {
  const effectiveBrief: StudioBrief = {
    occasion: baseProject.occasion,
    names: baseProject.eventNames || brief?.names || baseProject.title,
    title: baseProject.title,
    date: baseProject.eventDate || brief?.date || '',
    time: baseProject.eventTime || brief?.time || '',
    venue: baseProject.eventVenue || brief?.venue || '',
    message: baseProject.eventMessage || brief?.message || '',
    contact: baseProject.eventContact || brief?.contact || '',
    ambiance: baseProject.ambianceId || brief?.ambiance || 'elegance_doree',
    colorPreference: brief?.colorPreference || 'palette',
    preferredPaletteId: baseProject.palette.id,
    language: baseProject.language,
    contentScope: 'pack_evenement',
    formatKey: baseProject.formatKey,
    logoDataUrl: brief?.logoDataUrl,
    photoDataUrl: brief?.photoDataUrl,
  };

  const ambiance =
    STUDIO_AMBIANCES.find((a) => a.id === effectiveBrief.ambiance) ?? STUDIO_AMBIANCES[0];
  const comp =
    STUDIO_COMPOSITIONS.find((c) => c.id === baseProject.compositionId) ??
    STUDIO_COMPOSITIONS[0];

  const targets: Array<{
    formatKey: FormatKey;
    type: DesignProject['type'];
    suffix: string;
  }> = [
    { formatKey: baseProject.formatKey === 'a6' ? 'a6' : 'a5', type: 'invitation', suffix: 'Invitation Imprimable' },
    { formatKey: 'carre', type: 'invitation', suffix: 'Carré Réseaux' },
    { formatKey: 'statut_vertical', type: 'invitation', suffix: 'Statut WhatsApp 9:16' },
    { formatKey: 'a6', type: 'remerciement', suffix: 'Carte de Remerciement' },
    { formatKey: 'ticket_souche', type: 'ticket', suffix: 'Ticket avec Souche' },
  ];

  const now = new Date().toISOString();
  return targets.map((t, idx) => {
    const spec = FORMAT_SPECS[t.formatKey];
    return {
      ...baseProject,
      id: `${baseProject.id}_pack_${idx}`,
      title: `${baseProject.title} · ${t.suffix}`,
      type: t.type,
      formatKey: t.formatKey,
      widthCm: spec.widthCm,
      heightCm: spec.heightCm,
      elements:
        idx === 0 && baseProject.formatKey === t.formatKey
          ? baseProject.elements
          : buildElementsForComposition({
              brief: effectiveBrief,
              composition: comp,
              palette: baseProject.palette,
              titleFont: ambiance.titleFont,
              bodyFont: ambiance.bodyFont,
              formatKey: t.formatKey,
              docType: t.type,
            }),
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
  const venue = newVenue?.trim() || project.eventVenue || '';
  const dateLine = [newDate, newTime].filter(Boolean).join(' · ');
  const updatedElements = project.elements.map((el) => {
    if (el.kind !== 'text') return el;
    if (el.role === 'date' || el.label.toLowerCase().includes('date')) {
      return { ...el, text: dateLine };
    }
    if ((el.role === 'venue' || el.label.toLowerCase().includes('lieu')) && venue) {
      return { ...el, text: venue };
    }
    return el;
  });

  return {
    ...project,
    id: `prj_redate_${Date.now().toString(36)}`,
    eventDate: newDate,
    eventTime: newTime,
    eventVenue: venue,
    elements: updatedElements,
    status: 'draft',
    deletedAt: null,
    createdAt: now,
    updatedAt: now,
  };
}

export async function requestStudioCopywriting(brief: StudioBrief): Promise<{
  versions: Record<'formel' | 'chaleureux' | 'familial', string>;
  source: 'gemini' | 'library';
}> {
  const lib = buildReadyCopyVersions(brief.occasion, brief.names, brief.language, brief.venue);
  const fallback = {
    formel: lib[0].message,
    chaleureux: lib[1].message,
    familial: lib[2].message,
  };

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
    if (!res.ok) return { versions: fallback, source: 'library' };
    const data = (await res.json()) as {
      versions?: Partial<Record<'formel' | 'chaleureux' | 'familial', string>>;
    };
    if (data.versions?.formel && data.versions?.chaleureux && data.versions?.familial) {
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
