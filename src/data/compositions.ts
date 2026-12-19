import type {
  DesignPalette,
  FontFamilyName,
  OccasionType,
  StudioAmbianceId,
  ContentLanguage,
  MotifType,
} from '../types/karta.ts';
import { getPaletteById } from './palettes.ts';

export interface StudioAmbiance {
  id: StudioAmbianceId;
  label: string;
  labelEn: string;
  labelAr: string;
  subtitle: string;
  badge: string;
  primaryPalette: DesignPalette;
  variantPalettes: DesignPalette[];
  titleFont: FontFamilyName;
  bodyFont: FontFamilyName;
  defaultMotif: MotifType;
  paperHint: string;
}

export const STUDIO_AMBIANCES: StudioAmbiance[] = [
  {
    id: 'elegance_doree',
    label: 'Élégance dorée',
    labelEn: 'Golden Elegance',
    labelAr: 'أناقة ذهبية',
    subtitle: 'Ivoire satiné, noir velours, dorures fines & monogrammes.',
    badge: 'Prestige',
    primaryPalette: getPaletteById('noir_or_studio'),
    variantPalettes: [
      getPaletteById('or_imperial'),
      getPaletteById('saphir_imperial'),
      getPaletteById('bordeaux_or'),
      getPaletteById('champagne_prestige'),
    ],
    titleFont: 'Playfair Display',
    bodyFont: 'Plus Jakarta Sans',
    defaultMotif: 'crest',
    paperHint: 'Papier texturé 350 g + effet dorure',
  },
  {
    id: 'tradition',
    label: 'Tradition',
    labelEn: 'Heritage',
    labelAr: 'تراث وأصالة',
    subtitle: 'Émeraude, bordeaux, safran & géométrie raffinée multi-culturelle.',
    badge: 'Célébration',
    primaryPalette: getPaletteById('emeraude_or'),
    variantPalettes: [
      getPaletteById('bordeaux_or'),
      getPaletteById('ocre_dore'),
      getPaletteById('chocolat_or'),
      getPaletteById('indigo_royal'),
    ],
    titleFont: 'Playfair Display',
    bodyFont: 'Bricolage Grotesque',
    defaultMotif: 'filigree',
    paperHint: 'Papier couché mat 350 g',
  },
  {
    id: 'fete_coloree',
    label: 'Fête colorée',
    labelEn: 'Festive Color',
    labelAr: 'احتفال مبهج',
    subtitle: 'Énergie moderne, contrastes joyeux pour concerts, soirées et fêtes.',
    badge: 'Vibrant',
    primaryPalette: getPaletteById('cobalt_scene'),
    variantPalettes: [
      getPaletteById('festival_tropical'),
      getPaletteById('fuchsia_soiree'),
      getPaletteById('safran_epice'),
      getPaletteById('lagon_turquoise'),
    ],
    titleFont: 'Bricolage Grotesque',
    bodyFont: 'Plus Jakarta Sans',
    defaultMotif: 'festival-burst',
    paperHint: 'Papier couché brillant 300 g',
  },
  {
    id: 'moderne_epure',
    label: 'Moderne épuré',
    labelEn: 'Modern Minimal',
    labelAr: 'عصري بسيط',
    subtitle: 'Typographie éditoriale, grands espaces calmes & lignes nettes.',
    badge: 'Éditorial',
    primaryPalette: getPaletteById('ivoire_encre'),
    variantPalettes: [
      getPaletteById('grege_epure'),
      getPaletteById('obsidienne_argent'),
      getPaletteById('azur_porcelaine'),
      getPaletteById('taupe_chic'),
    ],
    titleFont: 'Bricolage Grotesque',
    bodyFont: 'Plus Jakarta Sans',
    defaultMotif: 'minimal-frame',
    paperHint: 'Papier coton mat 350 g',
  },
  {
    id: 'jardin_fleuri',
    label: 'Jardin fleuri',
    labelEn: 'Botanical Garden',
    labelAr: 'حديقة زهور',
    subtitle: 'Sauge, rose poudré, lilas & arches botaniques délicates.',
    badge: 'Douceur',
    primaryPalette: getPaletteById('sauge_ivoire'),
    variantPalettes: [
      getPaletteById('rose_poudre'),
      getPaletteById('blush_champagne'),
      getPaletteById('lavande_claire'),
      getPaletteById('peony_douce'),
    ],
    titleFont: 'Playfair Display',
    bodyFont: 'Plus Jakarta Sans',
    defaultMotif: 'botanical-arch',
    paperHint: 'Papier vergé texturé 320 g',
  },
];

export interface StudioComposition {
  id: string;
  name: string;
  description: string;
  ambianceIds: StudioAmbianceId[];
  motif: MotifType;
  layoutVariant: 'classic_center' | 'editorial_split' | 'crest_monogram' | 'arch_hero' | 'marquee_poster';
  colorShift: 'primary' | 'light' | 'dark' | 'gold';
}

export const STUDIO_COMPOSITIONS: StudioComposition[] = [
  { id: 'c01', name: 'Médaillon Royal', description: 'Monogramme central entouré d’un double filet doré.', ambianceIds: ['elegance_doree', 'tradition'], motif: 'crest', layoutVariant: 'crest_monogram', colorShift: 'gold' },
  { id: 'c02', name: 'Arche Botanique', description: 'Couronne végétale fine encadrant l’événement.', ambianceIds: ['jardin_fleuri', 'elegance_doree'], motif: 'botanical-arch', layoutVariant: 'arch_hero', colorShift: 'light' },
  { id: 'c03', name: 'Velours Nocturne', description: 'Fond sombre intense et typographie lumineuse.', ambianceIds: ['elegance_doree', 'fete_coloree'], motif: 'velvet-marquee', layoutVariant: 'marquee_poster', colorShift: 'dark' },
  { id: 'c04', name: 'Épure Galerie', description: 'Mise en page magazine avec alignement net et air généreux.', ambianceIds: ['moderne_epure'], motif: 'minimal-frame', layoutVariant: 'editorial_split', colorShift: 'light' },
  { id: 'c05', name: 'Filigrane d’Or', description: 'Ornements d’angle délicats façon papeterie de luxe.', ambianceIds: ['tradition', 'elegance_doree'], motif: 'filigree', layoutVariant: 'classic_center', colorShift: 'gold' },
  { id: 'c06', name: 'Scène Live', description: 'Composition affiche de concert avec projecteurs graphiques.', ambianceIds: ['fete_coloree'], motif: 'stage-spotlight', layoutVariant: 'marquee_poster', colorShift: 'dark' },
  { id: 'c07', name: 'Éclat Festif', description: 'Rayons géométriques dynamiques pour grandes fêtes.', ambianceIds: ['fete_coloree', 'tradition'], motif: 'festival-burst', layoutVariant: 'classic_center', colorShift: 'primary' },
  { id: 'c08', name: 'Signature Moderne', description: 'Titre sculptural en haut et détails calmes alignés.', ambianceIds: ['moderne_epure', 'elegance_doree'], motif: 'minimal-frame', layoutVariant: 'classic_center', colorShift: 'primary' },
  { id: 'c09', name: 'Blason d’Honneur', description: 'Cadre statutaire idéal pour galas et remises de prix.', ambianceIds: ['elegance_doree'], motif: 'crest', layoutVariant: 'crest_monogram', colorShift: 'dark' },
  { id: 'c10', name: 'Herbier Doux', description: 'Arches botaniques et palette pastel lumineuse.', ambianceIds: ['jardin_fleuri'], motif: 'botanical-arch', layoutVariant: 'classic_center', colorShift: 'light' },
  { id: 'c11', name: 'Affiche Cinéma', description: 'Hiérarchie spectaculaire et bandeaux de date nets.', ambianceIds: ['fete_coloree', 'moderne_epure'], motif: 'stage-spotlight', layoutVariant: 'editorial_split', colorShift: 'dark' },
  { id: 'c12', name: 'Cadre Joaillerie', description: 'Double filet fin et touches champagne subtiles.', ambianceIds: ['elegance_doree', 'jardin_fleuri'], motif: 'filigree', layoutVariant: 'arch_hero', colorShift: 'gold' },
  { id: 'c13', name: 'Tapisserie Fine', description: 'Motif géométrique équilibré pour célébrations culturelles.', ambianceIds: ['tradition'], motif: 'filigree', layoutVariant: 'crest_monogram', colorShift: 'primary' },
  { id: 'c14', name: 'Contrastes Chic', description: 'Édition noir/ivoire intemporelle à fort contraste.', ambianceIds: ['moderne_epure', 'elegance_doree'], motif: 'minimal-frame', layoutVariant: 'editorial_split', colorShift: 'dark' },
  { id: 'c15', name: 'Horizon Pastel', description: 'Composition douce et aérée pour baby showers et baptêmes.', ambianceIds: ['jardin_fleuri', 'moderne_epure'], motif: 'botanical-arch', layoutVariant: 'arch_hero', colorShift: 'light' },
  { id: 'c16', name: 'Marquee Prestige', description: 'Encadrement théâtre avec numérotation soignée.', ambianceIds: ['fete_coloree', 'elegance_doree'], motif: 'velvet-marquee', layoutVariant: 'marquee_poster', colorShift: 'gold' },
  { id: 'c17', name: 'Étoile du Soir', description: 'Equilibre centré pensé pour les fêtes de fin d’année.', ambianceIds: ['elegance_doree', 'fete_coloree'], motif: 'festival-burst', layoutVariant: 'classic_center', colorShift: 'dark' },
  { id: 'c18', name: 'Ligne Suisse', description: 'Alignement rigoureux ultra-lisible pour formats compacts.', ambianceIds: ['moderne_epure'], motif: 'minimal-frame', layoutVariant: 'editorial_split', colorShift: 'primary' },
  { id: 'c19', name: 'Rosace Solennelle', description: 'Ornement d’honneur parfait pour mariages et fiançailles.', ambianceIds: ['tradition', 'jardin_fleuri'], motif: 'crest', layoutVariant: 'arch_hero', colorShift: 'light' },
  { id: 'c20', name: 'Nuit d’Opéra', description: 'Sombre velouté et contrastes métalliques raffinés.', ambianceIds: ['elegance_doree'], motif: 'velvet-marquee', layoutVariant: 'classic_center', colorShift: 'dark' },
  { id: 'c21', name: 'Bouquet Pastel', description: 'Douceur romantique avec typographie serif élégante.', ambianceIds: ['jardin_fleuri'], motif: 'filigree', layoutVariant: 'classic_center', colorShift: 'light' },
  { id: 'c22', name: 'Impulsion Couleur', description: 'Composition rythmée avec accent fort sur la date.', ambianceIds: ['fete_coloree'], motif: 'festival-burst', layoutVariant: 'editorial_split', colorShift: 'primary' },
  { id: 'c23', name: 'Sceau Impérial', description: 'Symétrie classique et signature d’exception.', ambianceIds: ['tradition', 'elegance_doree'], motif: 'crest', layoutVariant: 'crest_monogram', colorShift: 'primary' },
  { id: 'c24', name: 'Galerie d’Or', description: 'Minimalisme lumineux souligné d’une touche métallique.', ambianceIds: ['moderne_epure', 'elegance_doree'], motif: 'minimal-frame', layoutVariant: 'arch_hero', colorShift: 'gold' },
];

export interface ReadyCopyVersion {
  tone: 'formel' | 'chaleureux' | 'familial';
  label: string;
  title: string;
  message: string;
}

export function buildReadyCopyVersions(
  occasion: OccasionType,
  names: string,
  language: ContentLanguage,
  venue: string
): ReadyCopyVersion[] {
  const who = names.trim() || 'Nos hôtes';
  const where = venue.trim() || 'au lieu de réception';

  if (language === 'ar') {
    const labelMap: Record<OccasionType, string> = {
      mariage: 'دعوة زفاف',
      fiancailles: 'دعوة خطوبة',
      bapteme: 'حفل تسمية ومولود',
      anniversaire: 'حفل عيد ميلاد',
      baby_shower: 'استقبال مولود',
      diplome: 'حفل تخرج',
      fetes_religieuses: 'تهنئة ودعوة عيد مبارك',
      fin_annee: 'حفل نهاية العام',
      concert: 'حفل موسيقي حي',
      soiree: 'دعوة سهرة خاصة',
      gala: 'حفل عشاء رسمي',
      spectacle: 'عرض مسرحي خاص',
    };
    const title = labelMap[occasion];
    return [
      {
        tone: 'formel',
        label: 'رسمي',
        title,
        message: `يتشرف ${who} بدعوتكم لحضور هذه المناسبة السعيدة في ${where}. حضوركم يزيدنا شرفاً وبهجة.`,
      },
      {
        tone: 'chaleureux',
        label: 'دافئ',
        title,
        message: `بكل حب وسرور ندعوكم لمشاركتنا فرحتنا مع ${who} في ${where}. أهلاً وسهلاً بالجميع.`,
      },
      {
        tone: 'familial',
        label: 'عائلي',
        title,
        message: `تجتمع العائلة والأحباء للاحتفاء بـ ${who} في ${where}. ننتظركم بقلوب مفتوحة.`,
      },
    ];
  }

  if (language === 'en') {
    const titleMap: Record<OccasionType, string> = {
      mariage: 'Wedding Celebration',
      fiancailles: 'Engagement Party',
      bapteme: 'Naming Ceremony',
      anniversaire: 'Birthday Celebration',
      baby_shower: 'Baby Shower',
      diplome: 'Graduation Celebration',
      fetes_religieuses: 'Holiday Gathering',
      fin_annee: 'New Year Evening',
      concert: 'Live Concert',
      soiree: 'Private Evening',
      gala: 'Grand Gala',
      spectacle: 'Special Show',
    };
    const title = titleMap[occasion];
    return [
      {
        tone: 'formel',
        label: 'Formal',
        title,
        message: `You are cordially invited to celebrate with ${who} at ${where}. Your presence will be deeply honored.`,
      },
      {
        tone: 'chaleureux',
        label: 'Warm',
        title,
        message: `With joy and gratitude, join ${who} at ${where} for an unforgettable moment together.`,
      },
      {
        tone: 'familial',
        label: 'Family',
        title,
        message: `Family and dear friends are gathering at ${where} to celebrate ${who}. We cannot wait to see you.`,
      },
    ];
  }

  const titleFr: Record<OccasionType, string> = {
    mariage: 'Célébration de mariage',
    fiancailles: 'Soirée de fiançailles',
    bapteme: 'Baptême & bénédiction',
    anniversaire: 'Fête d’anniversaire',
    baby_shower: 'Douce Baby Shower',
    diplome: 'Remise de diplôme',
    fetes_religieuses: 'Grande célébration',
    fin_annee: 'Réveillon & fin d’année',
    concert: 'Concert live',
    soiree: 'Soirée privée',
    gala: 'Gala de prestige',
    spectacle: 'Spectacle exclusif',
  };
  const baseTitle = titleFr[occasion];

  if (language === 'bilingue') {
    return [
      {
        tone: 'formel',
        label: 'Formel · FR/EN',
        title: `${baseTitle} / Invitation`,
        message: `Nous avons l’honneur de vous convier avec ${who} · We are honored to invite you at ${where}.`,
      },
      {
        tone: 'chaleureux',
        label: 'Chaleureux · FR/EN',
        title: `${baseTitle} / Celebration`,
        message: `Venez partager ce moment précieux avec ${who} · Join us for a memorable celebration at ${where}.`,
      },
      {
        tone: 'familial',
        label: 'Familial · FR/EN',
        title: `${baseTitle} / Together`,
        message: `En famille et entre amis autour de ${who} · Family & friends gathering at ${where}.`,
      },
    ];
  }

  return [
    {
      tone: 'formel',
      label: 'Formel',
      title: baseTitle,
      message: `${who} a l’honneur de vous convier à partager cette célébration d’exception ${where}. Votre présence sera notre plus belle joie.`,
    },
    {
      tone: 'chaleureux',
      label: 'Chaleureux',
      title: baseTitle,
      message: `C’est avec un immense bonheur que nous vous invitons à célébrer avec ${who} ${where}. Préparez-vous à un moment inoubliable.`,
    },
    {
      tone: 'familial',
      label: 'Familial',
      title: baseTitle,
      message: `Toute la famille et les proches se réunissent ${where} pour entourer ${who} d’affection et de rires. Nous avons hâte de vous retrouver.`,
    },
  ];
}
