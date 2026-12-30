import type {
  DesignElement,
  DesignPalette,
  DesignProject,
  FormatKey,
  MetallicFoilId,
  OccasionType,
  PhotoRetouchSettings,
  QualityCertificate,
  StudioAmbianceId,
  StudioBrief,
} from '../types/karta.ts';
import { FORMAT_SPECS, OCCASION_META } from '../data/formats.ts';
import {
  STUDIO_AMBIANCES,
  STUDIO_COMPOSITIONS,
  buildReadyCopyVersions,
  type StudioComposition,
} from '../data/compositions.ts';
import { EVENT_STYLING_PROFILES } from '../data/eventStyling.ts';
import { LUXURY_STYLE_MAP } from '../data/luxuryStyles.ts';
import { getPaletteById } from '../data/palettes.ts';
import {
  contrastRatio,
  generateHarmonies,
  normalizeHex,
  suggestHighContrastText,
} from './colorUtils.ts';
import { createAiThumbnailDataUrl, generateQualityCertificate } from './canvasRenderer.ts';
import { applySmartMediaLayout, type MediaLayoutPreset } from './smartMediaLayout.ts';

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

  if (brief.aiPalettes && brief.aiPalettes.length > 0) {
    return [...brief.aiPalettes, ambiance.primaryPalette];
  }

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

  const rawPool = [ambiance.primaryPalette, ...ambiance.variantPalettes];
  if (brief.luxuryStyle && brief.luxuryStyle !== 'none') {
    const lux = LUXURY_STYLE_MAP[brief.luxuryStyle];
    if (lux) {
      return [
        lux.signaturePalette,
        ...rawPool.map((p) => ({
          ...p,
          luxuryStyle: brief.luxuryStyle,
          ornamentColor: p.ornamentColor || p.accent,
        })),
      ];
    }
  }
  return rawPool;
}

function buildElementsForComposition(params: {
  brief: StudioBrief;
  composition: StudioComposition;
  palette: DesignPalette;
  titleFont: DesignElement['fontFamily'];
  bodyFont: DesignElement['fontFamily'];
  formatKey: FormatKey;
  docType: 'invitation' | 'ticket' | 'remerciement';
  pieceRole?:
    | 'invitation'
    | 'carre'
    | 'carte_identite'
    | 'statut'
    | 'ticket'
    | 'remerciement'
    | 'programme';
}): DesignElement[] {
  const { brief, composition, palette, titleFont, bodyFont, formatKey, docType, pieceRole } = params;
  const occasionMeta = OCCASION_META.find((o) => o.id === brief.occasion);
  const eventStyle = EVENT_STYLING_PROFILES[brief.occasion] ?? EVENT_STYLING_PROFILES.mariage;
  const isTicket =
    docType === 'ticket' || formatKey === 'ticket_souche' || formatKey === 'ticket_compact';
  const isSquare = formatKey === 'carre';
  const isIdCard = formatKey === 'carte_identite' || pieceRole === 'carte_identite';
  const isVertical = formatKey === 'statut_vertical';
  const isProgramme = pieceRole === 'programme';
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
  const activeLux = palette.luxuryStyle || brief.luxuryStyle || 'none';
  const effectiveTitleFont: DesignElement['fontFamily'] =
    activeLux !== 'none' && !isRtl
      ? LUXURY_STYLE_MAP[activeLux]?.recommendedTitleFont || titleFont
      : titleFont;
  const effectiveBodyFont: DesignElement['fontFamily'] =
    activeLux !== 'none' && !isRtl
      ? LUXURY_STYLE_MAP[activeLux]?.recommendedBodyFont || bodyFont
      : bodyFont;

  if (isTicket) {
    const isFloralTk = activeLux === 'floral_vintage_ticket';
    const isVelvetTk = activeLux === 'velvet_ribbon_pass';
    return [
      {
        id: `el_tk_k_${composition.id}`,
        kind: 'text',
        label: 'Catégorie',
        role: 'accent',
        text: kickerText,
        xPct: isFloralTk ? 20 : isVelvetTk ? 7 : 6,
        yPct: isFloralTk ? 16 : 16,
        widthPct: isFloralTk ? 46 : isVelvetTk ? 58 : 60,
        fontSizePt: isFloralTk ? 7.5 : 8.5,
        fontFamily: isRtl ? 'Noto Sans Arabic' : effectiveBodyFont,
        color: accentColor,
        align: isFloralTk ? 'center' : 'left',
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
        xPct: isFloralTk ? 18 : 6,
        yPct: isFloralTk ? 30 : 33,
        widthPct: isFloralTk ? 48 : 60,
        fontSizePt: isFloralTk ? 22 : formatKey === 'ticket_compact' ? 16 : 20,
        fontFamily: isRtl ? 'Amiri' : effectiveTitleFont,
        color: primaryColor,
        align: isFloralTk ? 'center' : 'left',
        fontWeight: effectiveTitleFont === 'Great Vibes' ? '400' : '700',
      },
      {
        id: `el_tk_d_${composition.id}`,
        kind: 'text',
        label: 'Date & Heure',
        role: 'date',
        text: dateLine,
        xPct: isFloralTk ? 18 : 6,
        yPct: isFloralTk ? 60 : 60,
        widthPct: isFloralTk ? 48 : 60,
        fontSizePt: isFloralTk ? 9.5 : 10,
        fontFamily: isRtl ? 'Noto Sans Arabic' : effectiveBodyFont,
        color: accentColor,
        align: isFloralTk ? 'center' : 'left',
        fontWeight: '600',
      },
      {
        id: `el_tk_v_${composition.id}`,
        kind: 'text',
        label: 'Lieu',
        role: 'venue',
        text: venueLine || 'Sur invitation',
        xPct: isFloralTk ? 18 : 6,
        yPct: isFloralTk ? 74 : 75,
        widthPct: isFloralTk ? 48 : 60,
        fontSizePt: isFloralTk ? 8.5 : 9,
        fontFamily: isRtl ? 'Noto Sans Arabic' : effectiveBodyFont,
        color: secondaryColor,
        align: isFloralTk ? 'center' : 'left',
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

  if (isIdCard) {
    if (activeLux === 'bronze_split_rings') {
      return [
        {
          id: `el_br_k_${composition.id}`,
          kind: 'text',
          label: 'En-tête',
          role: 'accent',
          text: brief.language === 'en' ? 'Invitation' : brief.language === 'ar' ? 'دعوة' : 'Invitation',
          xPct: 4,
          yPct: 10,
          widthPct: 58,
          fontSizePt: 15,
          fontFamily: isRtl ? 'Amiri' : 'Great Vibes',
          color: accentColor,
          align: 'center',
          fontWeight: '400',
        },
        {
          id: `el_br_t_${composition.id}`,
          kind: 'text',
          label: 'Noms / Titulaire',
          role: 'title',
          text: mainTitle,
          xPct: 4,
          yPct: 31,
          widthPct: 58,
          fontSizePt: 15.5,
          fontFamily: isRtl ? 'Amiri' : 'Great Vibes',
          color: accentColor,
          align: 'center',
          fontWeight: '400',
        },
        {
          id: `el_br_d_${composition.id}`,
          kind: 'text',
          label: 'Date & Heure',
          role: 'date',
          text: dateLine,
          xPct: 4,
          yPct: 57,
          widthPct: 58,
          fontSizePt: 8.2,
          fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
          color: primaryColor,
          align: 'center',
          fontWeight: '700',
        },
        {
          id: `el_br_v_${composition.id}`,
          kind: 'text',
          label: 'Lieu de réception',
          role: 'venue',
          text: venueLine || 'Sur présentation de cette carte',
          xPct: 5,
          yPct: 72,
          widthPct: 56,
          fontSizePt: 7,
          fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
          color: secondaryColor,
          align: 'center',
          fontWeight: '400',
        },
      ];
    }
    const idElements: DesignElement[] = [
      {
        id: `el_id_k_${composition.id}`,
        kind: 'text',
        label: 'Catégorie',
        role: 'accent',
        text: kickerText,
        xPct: 6,
        yPct: 8,
        widthPct: 58,
        fontSizePt: 7,
        fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
        color: accentColor,
        align: 'left',
        fontWeight: '700',
        uppercase: !isRtl,
        letterSpacingEm: isRtl ? 0 : 0.14,
      },
      {
        id: `el_id_badge_${composition.id}`,
        kind: 'text',
        label: 'Code / Pass',
        role: 'accent',
        text: brief.language === 'en' ? 'INVITE PASS' : brief.language === 'ar' ? 'بطاقة دعوة' : 'PASS INVITÉ',
        xPct: 66,
        yPct: 8,
        widthPct: 28,
        fontSizePt: 6.5,
        fontFamily: 'JetBrains Mono',
        color: accentColor,
        align: 'right',
        fontWeight: '700',
        uppercase: !isRtl,
        letterSpacingEm: isRtl ? 0 : 0.1,
      },
    ];

    if (brief.photoDataUrl) {
      const resolvedPhotoSettings: PhotoRetouchSettings = brief.photoSettings
        ? { ...brief.photoSettings, frame: brief.photoSettings.frame === 'arch' ? 'rounded' : brief.photoSettings.frame }
        : {
            ...eventStyle.settings,
            frame: 'rounded',
            frameBorder: true,
          };
      idElements.push({
        id: `el_id_photo_${composition.id}`,
        kind: 'image',
        label: 'Photo portrait',
        role: 'photo',
        imageUrl: brief.photoDataUrl,
        imageWidthPx: brief.photoWidthPx,
        imageHeightPx: brief.photoHeightPx,
        photoSettings: resolvedPhotoSettings,
        xPct: 6,
        yPct: 27,
        widthPct: 22,
        fontSizePt: 10,
        fontFamily: bodyFont,
        color: primaryColor,
        align: 'center',
        fontWeight: '400',
      });
    }

    const textX = brief.photoDataUrl ? 33 : 6;
    const textW = brief.photoDataUrl ? 61 : 88;

    idElements.push(
      {
        id: `el_id_t_${composition.id}`,
        kind: 'text',
        label: 'Noms / Titulaire',
        role: 'title',
        text: mainTitle,
        xPct: textX,
        yPct: 28,
        widthPct: textW,
        fontSizePt: 14.5,
        fontFamily: isRtl ? 'Amiri' : titleFont,
        color: primaryColor,
        align: isRtl ? 'right' : 'left',
        fontWeight: '700',
      },
      {
        id: `el_id_d_${composition.id}`,
        kind: 'text',
        label: 'Date & Heure',
        role: 'date',
        text: dateLine,
        xPct: textX,
        yPct: 51,
        widthPct: textW,
        fontSizePt: 8.5,
        fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
        color: accentColor,
        align: isRtl ? 'right' : 'left',
        fontWeight: '700',
      },
      {
        id: `el_id_v_${composition.id}`,
        kind: 'text',
        label: 'Lieu & Contact',
        role: 'venue',
        text: venueLine || 'Sur présentation de cette carte',
        xPct: textX,
        yPct: 65,
        widthPct: textW,
        fontSizePt: 7.5,
        fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
        color: secondaryColor,
        align: isRtl ? 'right' : 'left',
        fontWeight: '400',
      },
      {
        id: `el_id_foot_${composition.id}`,
        kind: 'text',
        label: 'Tenue / Référence',
        role: 'accent',
        text: brief.dressCode?.trim() || eventStyle.dressCodeLine,
        xPct: 6,
        yPct: 84,
        widthPct: 64,
        fontSizePt: 6.5,
        fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
        color: secondaryColor,
        align: 'left',
        fontWeight: '600',
        italic: !isRtl,
      },
      {
        id: `el_id_num_${composition.id}`,
        kind: 'text',
        label: 'N° Carte',
        role: 'accent',
        text: 'ID · 0001',
        xPct: 72,
        yPct: 84,
        widthPct: 22,
        fontSizePt: 6.5,
        fontFamily: 'JetBrains Mono',
        color: accentColor,
        align: 'right',
        fontWeight: '700',
      }
    );

    return idElements;
  }

  if (isProgramme) {
    const progKicker =
      brief.language === 'en'
        ? 'Program · Menu · Dress Code'
        : brief.language === 'ar'
          ? 'البرنامج والضيافة'
          : 'Programme · Menu · Tenue';
    const progTitle =
      brief.names.trim() || brief.title.trim() || 'Déroulé de l’événement';
    const scheduleBody =
      brief.language === 'en'
        ? `Welcome & arrival · ${brief.time || '19:00'}\nMain ceremony & toast\nDinner & celebration\nMusic & memories`
        : brief.language === 'ar'
          ? `الاستقبال · ${brief.time || '19:00'}\nالمراسم الرئيسية\nالضيافة والعشاء\nأمسية واحتفال`
          : `Accueil des invités · ${brief.time || '19h00'}\nTemps fort & célébration\nCocktail, dîner & convivialité\nSoirée & souvenirs`;
    const dressLine = brief.dressCode?.trim() || eventStyle.dressCodeLine;
    return [
      {
        id: `el_prog_k_${composition.id}`,
        kind: 'text',
        label: 'En-tête programme',
        role: 'accent',
        text: progKicker,
        xPct: 9,
        yPct: 12,
        widthPct: 82,
        fontSizePt: 8.5,
        fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
        color: accentColor,
        align: 'center',
        fontWeight: '700',
        uppercase: !isRtl,
        letterSpacingEm: isRtl ? 0 : 0.16,
      },
      {
        id: `el_prog_t_${composition.id}`,
        kind: 'text',
        label: 'Titre programme',
        role: 'title',
        text: progTitle,
        xPct: 9,
        yPct: 21,
        widthPct: 82,
        fontSizePt: 21,
        fontFamily: isRtl ? 'Amiri' : titleFont,
        color: primaryColor,
        align: 'center',
        fontWeight: '700',
      },
      {
        id: `el_prog_b_${composition.id}`,
        kind: 'text',
        label: 'Déroulé & Menu',
        role: 'body',
        text: scheduleBody,
        xPct: 12,
        yPct: 40,
        widthPct: 76,
        fontSizePt: 10.5,
        fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
        color: secondaryColor,
        align: 'center',
        fontWeight: '400',
      },
      {
        id: `el_prog_dress_${composition.id}`,
        kind: 'text',
        label: 'Tenue & Dress code',
        role: 'accent',
        text: dressLine,
        xPct: 10,
        yPct: 68,
        widthPct: 80,
        fontSizePt: 9.5,
        fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
        color: accentColor,
        align: 'center',
        fontWeight: '600',
        italic: !isRtl,
      },
      {
        id: `el_prog_d_${composition.id}`,
        kind: 'text',
        label: 'Date & Lieu',
        role: 'date',
        text: [dateLine, brief.venue.trim()].filter(Boolean).join(' · '),
        xPct: 10,
        yPct: 81,
        widthPct: 80,
        fontSizePt: 9.5,
        fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
        color: primaryColor,
        align: 'center',
        fontWeight: '700',
      },
    ];
  }

  const align: DesignElement['align'] =
    isSquare || isVertical
      ? 'center'
      : composition.layoutVariant === 'editorial_split'
        ? isRtl
          ? 'right'
          : 'left'
        : 'center';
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
      yPct: isSquare ? 6 : 7,
      widthPct: isSquare ? 13 : 14,
      fontSizePt: 10,
      fontFamily: bodyFont,
      color: primaryColor,
      align: 'center',
      fontWeight: '400',
    });
  }

  const hasPhoto = Boolean(brief.photoDataUrl && docType !== 'remerciement');
  const isBow = activeLux === 'satin_bow_pearl';
  const isWax = activeLux === 'wax_seal_ribbon';
  const isEmbossed = activeLux === 'embossed_rose';
  const isCathedral = activeLux === 'royal_cathedral';
  const isDeco = activeLux === 'art_deco_gatsby';
  const isOlive = activeLux === 'botanical_olive_arch';
  const isMedallion = activeLux === 'imperial_medallion';

  let y = brief.logoDataUrl
    ? isSquare
      ? 17
      : 19
    : isBow || isMedallion
      ? 23
      : isOlive
        ? 21
        : isCathedral || isDeco
          ? 19
          : isEmbossed
            ? 20
            : isWax
              ? 17
              : isSquare
                ? 10
                : isVertical
                  ? 14
                  : 13;

  if (hasPhoto) {
    const resolvedPhotoSettings: PhotoRetouchSettings = brief.photoSettings
      ? { ...brief.photoSettings }
      : {
          ...eventStyle.settings,
          frame: isSquare
            ? eventStyle.recommendedFrame === 'arch'
              ? 'arch'
              : 'circle'
            : composition.layoutVariant === 'arch_hero'
              ? 'arch'
              : eventStyle.recommendedFrame,
        };
    const photoWidth = isSquare ? 26 : isVertical ? 36 : 30;
    elements.push({
      id: `el_photo_${composition.id}`,
      kind: 'image',
      label: 'Photo',
      role: 'photo',
      imageUrl: brief.photoDataUrl,
      imageWidthPx: brief.photoWidthPx,
      imageHeightPx: brief.photoHeightPx,
      photoSettings: resolvedPhotoSettings,
      xPct: align === 'center' ? (100 - photoWidth) / 2 : 60,
      yPct: y,
      widthPct: photoWidth,
      fontSizePt: 10,
      fontFamily: effectiveBodyFont,
      color: primaryColor,
      align: 'center',
      fontWeight: '400',
    });
    if (align === 'center') y += isSquare ? 29 : isVertical ? 23 : 26;
  }

  const titleSize = isSquare
    ? hasPhoto
      ? 19
      : activeLux === 'royal_cathedral'
        ? 27
        : 24
    : isVertical
      ? 24
      : effectiveTitleFont === 'Great Vibes'
        ? 30
        : formatKey === 'a6'
          ? 21
          : 26;
  const msgSize = isSquare ? 9.5 : isVertical ? 11 : 10.5;
  const dressCodeNote = brief.dressCode?.trim();

  const kickerY = y;
  const titleY = Math.min(isSquare ? 49 : 46, y + (isSquare ? 6 : 7));
  const msgY = Math.min(isSquare ? 63 : 59, y + (isSquare ? 18 : 21));
  const dateY = isWax
    ? 66
    : isCathedral || isDeco || isMedallion
      ? 72
      : isSquare
        ? 77
        : isVertical
          ? 76
          : 73;
  const venueY = isWax
    ? 73
    : isCathedral || isDeco || isMedallion
      ? 79
      : isSquare
        ? 85
        : isVertical
          ? 82
          : 81;

  elements.push(
    {
      id: `el_kicker_${composition.id}`,
      kind: 'text',
      label: 'En-tête',
      role: 'accent',
      text: kickerText,
      xPct: 9,
      yPct: kickerY,
      widthPct: 82,
      fontSizePt: isSquare ? 8 : 9,
      fontFamily: isRtl ? 'Noto Sans Arabic' : effectiveBodyFont,
      color: accentColor,
      align,
      fontWeight: '600',
      uppercase: !isRtl && !isEmbossed && !isWax,
      letterSpacingEm: isRtl ? 0 : 0.14,
    },
    {
      id: `el_title_${composition.id}`,
      kind: 'text',
      label: 'Noms / Titre',
      role: 'title',
      text: mainTitle,
      xPct: 8,
      yPct: titleY,
      widthPct: 84,
      fontSizePt: titleSize,
      fontFamily: isRtl ? 'Amiri' : effectiveTitleFont,
      color: primaryColor,
      align,
      fontWeight: effectiveTitleFont === 'Great Vibes' ? '400' : '700',
    },
    {
      id: `el_msg_${composition.id}`,
      kind: 'text',
      label: 'Message',
      role: 'body',
      text: messageText,
      xPct: align === 'center' ? 14 : 9,
      yPct: msgY,
      widthPct: align === 'center' ? 72 : 82,
      fontSizePt: msgSize,
      fontFamily: isRtl ? 'Noto Sans Arabic' : effectiveBodyFont,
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
      yPct: dateY,
      widthPct: 82,
      fontSizePt: isSquare ? 10 : 11.5,
      fontFamily: isRtl ? 'Noto Sans Arabic' : effectiveBodyFont,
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
      yPct: venueY,
      widthPct: 82,
      fontSizePt: isSquare ? 8.5 : 9.5,
      fontFamily: isRtl ? 'Noto Sans Arabic' : effectiveBodyFont,
      color: accentColor,
      align,
      fontWeight: '600',
    }
  );

  if (dressCodeNote && docType === 'invitation' && !isTicket) {
    elements.push({
      id: `el_dress_${composition.id}`,
      kind: 'text',
      label: 'Tenue / Dress code',
      role: 'accent',
      text: dressCodeNote,
      xPct: 12,
      yPct: isSquare ? 91.5 : 90.5,
      widthPct: 76,
      fontSizePt: isSquare ? 7.5 : 8,
      fontFamily: isRtl ? 'Noto Sans Arabic' : bodyFont,
      color: secondaryColor,
      align: 'center',
      fontWeight: '600',
      italic: !isRtl,
    });
  }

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
      luxuryStyle: brief.luxuryStyle ?? basePal.luxuryStyle ?? 'none',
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

    const laidOutProject =
      brief.photoDataUrl || brief.logoDataUrl
        ? applySmartMediaLayout(project, brief.mediaLayout ?? 'auto')
        : project;

    propositions.push({
      id: `prop_${comp.id}_${variationOffset}_${i}`,
      compositionName: comp.name,
      project: laidOutProject,
      certificate: generateQualityCertificate(laidOutProject),
      palettes: palettePool,
    });
  }

  return propositions;
}

export function buildEventPack(
  baseProject: DesignProject,
  brief?: Partial<StudioBrief>
): DesignProject[] {
  const existingPhoto = baseProject.elements.find((e) => e.role === 'photo' && e.imageUrl);
  const existingLogo = baseProject.elements.find((e) => e.role === 'logo' && e.imageUrl);
  const existingDress = baseProject.elements.find((e) => e.label.toLowerCase().includes('tenue') || e.label.toLowerCase().includes('dress'))?.text;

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
    luxuryStyle: brief?.luxuryStyle ?? baseProject.palette.luxuryStyle ?? 'none',
    colorPreference: brief?.colorPreference || 'palette',
    preferredPaletteId: baseProject.palette.id,
    dressCode: brief?.dressCode || existingDress,
    language: baseProject.language,
    contentScope: 'pack_evenement',
    formatKey: baseProject.formatKey,
    logoDataUrl: brief?.logoDataUrl || existingLogo?.imageUrl,
    logoWidthPx: brief?.logoWidthPx || existingLogo?.imageWidthPx,
    logoHeightPx: brief?.logoHeightPx || existingLogo?.imageHeightPx,
    photoDataUrl: brief?.photoDataUrl || existingPhoto?.imageUrl,
    photoWidthPx: brief?.photoWidthPx || existingPhoto?.imageWidthPx,
    photoHeightPx: brief?.photoHeightPx || existingPhoto?.imageHeightPx,
    photoSettings: brief?.photoSettings || existingPhoto?.photoSettings,
  };

  const ambiance =
    STUDIO_AMBIANCES.find((a) => a.id === effectiveBrief.ambiance) ?? STUDIO_AMBIANCES[0];
  const comp =
    STUDIO_COMPOSITIONS.find((c) => c.id === baseProject.compositionId) ??
    STUDIO_COMPOSITIONS[0];

  const isBaseSquare = baseProject.formatKey === 'carre';
  const isBaseIdCard = baseProject.formatKey === 'carte_identite';
  const mainFormat: FormatKey =
    baseProject.type === 'ticket' || baseProject.formatKey === 'statut_vertical'
      ? 'a5'
      : baseProject.formatKey;

  const targets: Array<{
    formatKey: FormatKey;
    type: DesignProject['type'];
    suffix: string;
    pieceRole:
      | 'invitation'
      | 'carre'
      | 'carte_identite'
      | 'statut'
      | 'ticket'
      | 'remerciement'
      | 'programme';
  }> = [
    {
      formatKey: mainFormat,
      type: 'invitation',
      suffix: isBaseSquare
        ? 'Invitation Carrée (1:1)'
        : isBaseIdCard
          ? 'Carte Poche (format ID)'
          : 'Invitation Principale',
      pieceRole: isBaseSquare ? 'carre' : isBaseIdCard ? 'carte_identite' : 'invitation',
    },
    {
      formatKey: isBaseSquare ? 'a5' : 'carre',
      type: 'invitation',
      suffix: isBaseSquare ? 'Invitation A5 Imprimable' : 'Invitation Carrée (1:1)',
      pieceRole: isBaseSquare ? 'invitation' : 'carre',
    },
    {
      formatKey: isBaseIdCard ? 'a5' : 'carte_identite',
      type: 'invitation',
      suffix: isBaseIdCard ? 'Invitation A5 Imprimable' : 'Carte Poche (format ID)',
      pieceRole: isBaseIdCard ? 'invitation' : 'carte_identite',
    },
    {
      formatKey: 'ticket_souche',
      type: 'ticket',
      suffix: 'Ticket avec Souche',
      pieceRole: 'ticket',
    },
    {
      formatKey: 'statut_vertical',
      type: 'invitation',
      suffix: 'Statut WhatsApp 9:16',
      pieceRole: 'statut',
    },
    {
      formatKey: 'a6',
      type: 'remerciement',
      suffix: 'Carte de Remerciement',
      pieceRole: 'remerciement',
    },
    {
      formatKey: 'a5',
      type: 'invitation',
      suffix: 'Programme & Menu',
      pieceRole: 'programme',
    },
  ];

  const now = new Date().toISOString();
  return targets.map((t, idx) => {
    const spec = FORMAT_SPECS[t.formatKey];
    const baseCleanTitle = baseProject.title.split(' · ')[0] || baseProject.title;
    const baseLux = baseProject.palette.luxuryStyle || 'none';
    const isLightBase =
      baseLux === 'embossed_rose' ||
      baseLux === 'satin_bow_pearl' ||
      baseLux === 'wax_seal_ribbon' ||
      baseLux === 'botanical_olive_arch';
    const piecePalette: DesignPalette =
      t.pieceRole === 'ticket'
        ? {
            ...baseProject.palette,
            luxuryStyle:
              baseLux === 'floral_vintage_ticket' || baseLux === 'velvet_ribbon_pass'
                ? baseLux
                : isLightBase
                  ? 'floral_vintage_ticket'
                  : 'velvet_ribbon_pass',
          }
        : t.pieceRole === 'carte_identite' && baseLux === 'wax_seal_ribbon'
          ? { ...baseProject.palette, luxuryStyle: 'none' }
          : baseProject.palette;

    return {
      ...baseProject,
      id: `${baseProject.id}_pack_${idx}_${t.pieceRole}`,
      title: `${baseCleanTitle} · ${t.suffix}`,
      type: t.type,
      formatKey: t.formatKey,
      widthCm: spec.widthCm,
      heightCm: spec.heightCm,
      palette: piecePalette,
      elements:
        idx === 0 && baseProject.type === 'invitation' && baseProject.formatKey === t.formatKey
          ? baseProject.elements
          : buildElementsForComposition({
              brief: { ...effectiveBrief, luxuryStyle: piecePalette.luxuryStyle },
              composition: comp,
              palette: piecePalette,
              titleFont: ambiance.titleFont,
              bodyFont: ambiance.bodyFont,
              formatKey: t.formatKey,
              docType: t.type,
              pieceRole: t.pieceRole,
            }),
      updatedAt: now,
    };
  });
}

export function reflowProjectToFormat(
  project: DesignProject,
  targetFormatKey: FormatKey
): DesignProject {
  const spec = FORMAT_SPECS[targetFormatKey];
  const isTicketTarget =
    targetFormatKey === 'ticket_souche' || targetFormatKey === 'ticket_compact';
  const nextType: DesignProject['type'] = isTicketTarget
    ? 'ticket'
    : project.type === 'remerciement'
      ? 'remerciement'
      : 'invitation';

  const existingPhoto = project.elements.find((e) => e.role === 'photo' && e.imageUrl);
  const existingLogo = project.elements.find((e) => e.role === 'logo' && e.imageUrl);
  const existingDress = project.elements.find((e) => e.label.toLowerCase().includes('tenue') || e.label.toLowerCase().includes('dress'))?.text;
  const existingTitle = project.elements.find((e) => e.role === 'title')?.text;
  const existingMsg = project.elements.find((e) => e.role === 'body')?.text;
  const existingDate = project.elements.find((e) => e.role === 'date')?.text;
  const existingVenue = project.elements.find((e) => e.role === 'venue')?.text;

  const brief: StudioBrief = {
    occasion: project.occasion,
    names: existingTitle || project.eventNames || project.title,
    title: project.title,
    date: existingDate || project.eventDate || '',
    time: '',
    venue: existingVenue || project.eventVenue || '',
    message: existingMsg || project.eventMessage || '',
    contact: project.eventContact || '',
    ambiance: project.ambianceId || 'moderne_epure',
    colorPreference: 'palette',
    preferredPaletteId: project.palette.id,
    dressCode: existingDress,
    language: project.language,
    contentScope: isTicketTarget ? 'ticket_seul' : 'invitation_seule',
    formatKey: targetFormatKey,
    logoDataUrl: existingLogo?.imageUrl,
    logoWidthPx: existingLogo?.imageWidthPx,
    logoHeightPx: existingLogo?.imageHeightPx,
    photoDataUrl: existingPhoto?.imageUrl,
    photoWidthPx: existingPhoto?.imageWidthPx,
    photoHeightPx: existingPhoto?.imageHeightPx,
    photoSettings: existingPhoto?.photoSettings,
  };

  const ambiance =
    STUDIO_AMBIANCES.find((a) => a.id === brief.ambiance) ?? STUDIO_AMBIANCES[0];
  const comp =
    STUDIO_COMPOSITIONS.find((c) => c.id === project.compositionId) ??
    STUDIO_COMPOSITIONS[0];

  return {
    ...project,
    type: nextType,
    formatKey: targetFormatKey,
    widthCm: spec.widthCm,
    heightCm: spec.heightCm,
    elements: buildElementsForComposition({
      brief,
      composition: comp,
      palette: project.palette,
      titleFont: ambiance.titleFont,
      bodyFont: ambiance.bodyFont,
      formatKey: targetFormatKey,
      docType: nextType,
    }),
    updatedAt: new Date().toISOString(),
  };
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

export interface DesignAssistantResult {
  ok: true;
  palettes: DesignPalette[];
  ambianceId: StudioAmbianceId;
  titleFont: DesignElement['fontFamily'];
  suggestedMessage: string;
  dressCodeLine: string;
  eleganceAdvice: string;
}

export async function requestStudioDesignAssistant(params: {
  occasion: OccasionType;
  preferredColorsText: string;
  names: string;
  title: string;
  venue: string;
  date: string;
  language: StudioBrief['language'];
}): Promise<DesignAssistantResult | { ok: false; error: string }> {
  try {
    const res = await fetch('/api/gemini/design-assistant', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json()) as {
      error?: string;
      palettes?: Array<{
        id: string;
        name: string;
        background: string;
        accent: string;
        textPrimary: string;
        textSecondary: string;
        metallicFoil?: MetallicFoilId;
      }>;
      ambianceId?: StudioAmbianceId;
      titleFont?: DesignElement['fontFamily'];
      suggestedMessage?: string;
      dressCodeLine?: string;
      eleganceAdvice?: string;
    };
    if (!res.ok || !Array.isArray(data.palettes) || data.palettes.length === 0) {
      return {
        ok: false,
        error: data.error || 'Impossible de générer vos harmonies sur mesure pour le moment.',
      };
    }

    const palettes: DesignPalette[] = data.palettes.map((p) => ({
      id: p.id,
      name: p.name,
      family: 'tons_bijoux',
      moods: ['royal', 'luxe'],
      background: p.background,
      accent: p.accent,
      textPrimary: p.textPrimary,
      textSecondary: p.textSecondary,
      borderColor: p.accent,
      ornamentColor: p.accent,
      stubColor: p.accent,
      borderStyle: 'double-gold',
      metallicFoil: p.metallicFoil ?? 'none',
      tier: 'standard',
    }));

    return {
      ok: true,
      palettes,
      ambianceId: data.ambianceId || 'moderne_epure',
      titleFont: data.titleFont || 'Playfair Display',
      suggestedMessage: data.suggestedMessage || '',
      dressCodeLine: data.dressCodeLine || '',
      eleganceAdvice: data.eleganceAdvice || '',
    };
  } catch {
    return {
      ok: false,
      error: 'Connexion interrompue avec l’assistant de création automatique.',
    };
  }
}

export interface PhotoStylingAssistantResult {
  ok: true;
  settings: PhotoRetouchSettings;
  recommendedLayout?: MediaLayoutPreset;
  retouchSummary: string;
  attireAdvice: string;
  dressCodeLine: string;
  matchedPalette: DesignPalette | null;
}

export async function requestPhotoStylingAssistant(params: {
  occasion: OccasionType;
  language: StudioBrief['language'];
  photoDataUrl?: string;
  preferredColorsText?: string;
}): Promise<PhotoStylingAssistantResult | { ok: false; error: string }> {
  try {
    const compactPhoto = params.photoDataUrl
      ? await createAiThumbnailDataUrl(params.photoDataUrl, 640)
      : undefined;
    const res = await fetch('/api/gemini/photo-styling', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        occasion: params.occasion,
        language: params.language,
        photoDataUrl: compactPhoto,
        preferredColorsText: params.preferredColorsText,
      }),
    });
    const data = (await res.json()) as {
      error?: string;
      settings?: PhotoRetouchSettings;
      recommendedLayout?: MediaLayoutPreset;
      retouchSummary?: string;
      attireAdvice?: string;
      dressCodeLine?: string;
      matchedPalette?: {
        name: string;
        background: string;
        accent: string;
        textPrimary: string;
        textSecondary: string;
      } | null;
    };
    if (!res.ok || !data.settings) {
      return {
        ok: false,
        error: data.error || 'Assistant photo & élégance indisponible actuellement.',
      };
    }
    const mp = data.matchedPalette;
    return {
      ok: true,
      settings: data.settings,
      recommendedLayout: data.recommendedLayout,
      retouchSummary: data.retouchSummary || '',
      attireAdvice: data.attireAdvice || '',
      dressCodeLine: data.dressCodeLine || '',
      matchedPalette: mp
        ? {
            id: `ai_outfit_${Date.now().toString(36)}`,
            name: mp.name,
            family: 'neutres',
            moods: ['luxe', 'romantique'],
            background: mp.background,
            accent: mp.accent,
            textPrimary: mp.textPrimary,
            textSecondary: mp.textSecondary,
            borderColor: mp.accent,
            ornamentColor: mp.accent,
            stubColor: mp.accent,
            borderStyle: 'double-gold',
            metallicFoil: 'none',
            tier: 'standard',
          }
        : null,
    };
  } catch {
    return {
      ok: false,
      error: 'Connexion interrompue avec l’assistant photo & élégance.',
    };
  }
}
