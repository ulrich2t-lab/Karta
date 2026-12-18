import type {
  ContentLanguage,
  DesignPalette,
  FontFamilyName,
  OccasionType,
  StudioAmbianceId,
} from '../types/fetecarte.ts';

export interface StudioAmbianceSpec {
  id: StudioAmbianceId;
  name: string;
  subtitle: string;
  description: string;
  previewSwatches: [string, string, string];
  palettes: DesignPalette[];
  titleFont: FontFamilyName;
  bodyFont: FontFamilyName;
}

export const STUDIO_AMBIANCES: StudioAmbianceSpec[] = [
  {
    id: 'elegance_doree',
    name: 'Élégance dorée',
    subtitle: 'Or chaud, ivoire & grand prestige',
    description: 'Calligraphie éditoriale, doubles filets dorés et contrastes dignes d’un gala royal.',
    previewSwatches: ['#FAF6EE', '#B45309', '#1C1917'],
    titleFont: 'Playfair Display',
    bodyFont: 'Plus Jakarta Sans',
    palettes: [
      {
        id: 'ed_ivoire_or',
        name: 'Ivoire & Or Impérial',
        background: '#FAF6EE',
        accent: '#B45309',
        textPrimary: '#1C1917',
        textSecondary: '#78572B',
        borderStyle: 'double-gold',
        motif: 'sahel-filigree',
      },
      {
        id: 'ed_noir_or',
        name: 'Velours Noir & Or',
        background: '#111015',
        accent: '#EAB308',
        textPrimary: '#FBF8F1',
        textSecondary: '#D6D3D1',
        borderStyle: 'double-gold',
        motif: 'velvet-marquee',
      },
      {
        id: 'ed_indigo_or',
        name: 'Indigo Royal & Dorure',
        background: '#171449',
        accent: '#F59E0B',
        textPrimary: '#FFFFFF',
        textSecondary: '#DDD6FE',
        borderStyle: 'double-gold',
        motif: 'gold-crest',
      },
      {
        id: 'ed_bordeaux_or',
        name: 'Grenat & Or Chaud',
        background: '#4C1022',
        accent: '#FBBF24',
        textPrimary: '#FFFDF8',
        textSecondary: '#FBCFE8',
        borderStyle: 'double-gold',
        motif: 'sahel-filigree',
      },
    ],
  },
  {
    id: 'tradition',
    name: 'Tradition',
    subtitle: 'Motifs du Sahel & noblesse d’Afrique de l’Ouest',
    description: 'Géométries inspirées de l’artisanat nigérien, indigo profond, ocre et émeraude.',
    previewSwatches: ['#1F1863', '#D97706', '#FDF8F0'],
    titleFont: 'Playfair Display',
    bodyFont: 'Plus Jakarta Sans',
    palettes: [
      {
        id: 'tr_indigo_sahel',
        name: 'Indigo Touareg & Or',
        background: '#1B1654',
        accent: '#F59E0B',
        textPrimary: '#FAF7F0',
        textSecondary: '#E0E7FF',
        borderStyle: 'geometric-sahel',
        motif: 'sahel-filigree',
      },
      {
        id: 'tr_sable_henne',
        name: 'Sable d’Agadez & Henné',
        background: '#FBF3E6',
        accent: '#9A3412',
        textPrimary: '#291711',
        textSecondary: '#7C2D12',
        borderStyle: 'geometric-sahel',
        motif: 'sahel-filigree',
      },
      {
        id: 'tr_emeraude_aid',
        name: 'Émeraude & Croissant d’Or',
        background: '#064E3B',
        accent: '#FBBF24',
        textPrimary: '#FDFBF7',
        textSecondary: '#A7F3D0',
        borderStyle: 'festive-arch',
        motif: 'gold-crest',
      },
      {
        id: 'tr_terre_bronze',
        name: 'Terre Ocre & Bronze',
        background: '#3B1E12',
        accent: '#F59E0B',
        textPrimary: '#FFF8F0',
        textSecondary: '#FDE68A',
        borderStyle: 'geometric-sahel',
        motif: 'sahel-filigree',
      },
    ],
  },
  {
    id: 'fete_coloree',
    name: 'Fête colorée',
    subtitle: 'Énergie vibrante pour concerts, soirées & anniversaires',
    description: 'Composition audacieuse, typographie rythmée et contrastes solaires ultra-lisibles.',
    previewSwatches: ['#1E113A', '#F97316', '#FFF4EA'],
    titleFont: 'Bricolage Grotesque',
    bodyFont: 'Plus Jakarta Sans',
    palettes: [
      {
        id: 'fc_scene_nuit',
        name: 'Scène Nocturne & Néon Or',
        background: '#1E113A',
        accent: '#F97316',
        textPrimary: '#FFFFFF',
        textSecondary: '#E9D5FF',
        borderStyle: 'festive-arch',
        motif: 'stage-spotlight',
      },
      {
        id: 'fc_mangue_soleil',
        name: 'Mangue & Corail Festif',
        background: '#FFF5EB',
        accent: '#EA580C',
        textPrimary: '#27130A',
        textSecondary: '#9A3412',
        borderStyle: 'festive-arch',
        motif: 'festival-burst',
      },
      {
        id: 'fc_turquoise_or',
        name: 'Lagune & Soleil',
        background: '#0B3B49',
        accent: '#FBBF24',
        textPrimary: '#FFFFFF',
        textSecondary: '#BAE6FD',
        borderStyle: 'festive-arch',
        motif: 'festival-burst',
      },
      {
        id: 'fc_prune_or',
        name: 'Prune Scène & Cuivre',
        background: '#3B0764',
        accent: '#FB923C',
        textPrimary: '#FFFDFB',
        textSecondary: '#F3E8FF',
        borderStyle: 'festive-arch',
        motif: 'stage-spotlight',
      },
    ],
  },
  {
    id: 'moderne_epure',
    name: 'Moderne épuré',
    subtitle: 'Architecture éditoriale & minimalisme raffiné',
    description: 'Lignes pures, grands blancs respirants et typographie contemporaine sans surcharge.',
    previewSwatches: ['#FFFFFF', '#1F1863', '#111827'],
    titleFont: 'Bricolage Grotesque',
    bodyFont: 'Plus Jakarta Sans',
    palettes: [
      {
        id: 'me_craie_indigo',
        name: 'Craie Pure & Indigo',
        background: '#FFFFFF',
        accent: '#1F1863',
        textPrimary: '#111827',
        textSecondary: '#4B5563',
        borderStyle: 'minimal-hairline',
        motif: 'minimal-frame',
      },
      {
        id: 'me_lin_charbon',
        name: 'Lin Naturel & Charbon',
        background: '#F5F3EE',
        accent: '#0F172A',
        textPrimary: '#0F172A',
        textSecondary: '#475569',
        borderStyle: 'minimal-hairline',
        motif: 'minimal-frame',
      },
      {
        id: 'me_ardoise_or',
        name: 'Ardoise Mat & Or Doux',
        background: '#1E293B',
        accent: '#F59E0B',
        textPrimary: '#F8FAFC',
        textSecondary: '#CBD5E1',
        borderStyle: 'minimal-hairline',
        motif: 'minimal-frame',
      },
      {
        id: 'me_sauge_graphite',
        name: 'Sauge Douce & Graphite',
        background: '#F1F6F3',
        accent: '#065F46',
        textPrimary: '#11221B',
        textSecondary: '#3F5E51',
        borderStyle: 'minimal-hairline',
        motif: 'minimal-frame',
      },
    ],
  },
  {
    id: 'jardin_fleuri',
    name: 'Jardin fleuri',
    subtitle: 'Poésie botanique, arches & tons tendres',
    description: 'Parfait pour mariages champêtres, baptêmes lumineux et cartes de remerciement délicates.',
    previewSwatches: ['#FDF7F7', '#9D174D', '#065F46'],
    titleFont: 'Playfair Display',
    bodyFont: 'Plus Jakarta Sans',
    palettes: [
      {
        id: 'jf_petale_sauge',
        name: 'Pétale Rose & Sauge',
        background: '#FDF7F7',
        accent: '#9D174D',
        textPrimary: '#2B1922',
        textSecondary: '#6B4254',
        borderStyle: 'double-gold',
        motif: 'botanical-arch',
      },
      {
        id: 'jf_jardin_olive',
        name: 'Blanc Jardin & Olive',
        background: '#F7FAF5',
        accent: '#15803D',
        textPrimary: '#142619',
        textSecondary: '#4A6B53',
        borderStyle: 'festive-arch',
        motif: 'botanical-arch',
      },
      {
        id: 'jf_ivoire_lavande',
        name: 'Ivoire & Mauve Doux',
        background: '#FAF7FC',
        accent: '#6D28D9',
        textPrimary: '#241736',
        textSecondary: '#5B4973',
        borderStyle: 'double-gold',
        motif: 'botanical-arch',
      },
      {
        id: 'jf_peche_or',
        name: 'Pêche Dorée & Terracotta',
        background: '#FFF7F2',
        accent: '#C2410C',
        textPrimary: '#2D160F',
        textSecondary: '#7C4231',
        borderStyle: 'festive-arch',
        motif: 'botanical-arch',
      },
    ],
  },
];

export interface StudioComposition {
  id: string;
  name: string;
  architecture:
    | 'royal_center'
    | 'editorial_split'
    | 'arch_medallion'
    | 'photo_hero_top'
    | 'photo_split_band'
    | 'minimal_asymmetric'
    | 'ticket_vip_souche'
    | 'ticket_stage_banner';
  preferredAmbiances: StudioAmbianceId[];
  align: 'center' | 'left';
  uppercaseTitle?: boolean;
  photoFrame: 'arch' | 'circle' | 'rounded' | 'rect';
  photoPreset: 'golden' | 'portrait' | 'vivid' | 'auto';
}

// 24 distinct smart layout compositions
export const STUDIO_COMPOSITIONS: StudioComposition[] = [
  { id: 'cmp_royal_center', name: 'Blason Royal Centré', architecture: 'royal_center', preferredAmbiances: ['elegance_doree', 'tradition'], align: 'center', photoFrame: 'circle', photoPreset: 'golden' },
  { id: 'cmp_arch_imperial', name: 'Arche Impériale du Fleuve', architecture: 'arch_medallion', preferredAmbiances: ['elegance_doree', 'tradition', 'jardin_fleuri'], align: 'center', photoFrame: 'arch', photoPreset: 'golden' },
  { id: 'cmp_editorial_gauche', name: 'Éditorial Typo Gauche', architecture: 'editorial_split', preferredAmbiances: ['moderne_epure', 'elegance_doree'], align: 'left', photoFrame: 'rounded', photoPreset: 'portrait' },
  { id: 'cmp_bandeau_photo', name: 'Portrait Haut & Cartouche', architecture: 'photo_hero_top', preferredAmbiances: ['jardin_fleuri', 'fete_coloree', 'elegance_doree'], align: 'center', photoFrame: 'rounded', photoPreset: 'portrait' },
  { id: 'cmp_sahel_geometrique', name: 'Géométrie du Sahel', architecture: 'royal_center', preferredAmbiances: ['tradition', 'elegance_doree'], align: 'center', uppercaseTitle: true, photoFrame: 'arch', photoPreset: 'golden' },
  { id: 'cmp_asym_galerie', name: 'Galerie Asymétrique', architecture: 'minimal_asymmetric', preferredAmbiances: ['moderne_epure', 'fete_coloree'], align: 'left', photoFrame: 'rect', photoPreset: 'auto' },
  { id: 'cmp_medaillon_or', name: 'Médaillon Doré', architecture: 'arch_medallion', preferredAmbiances: ['elegance_doree', 'jardin_fleuri'], align: 'center', photoFrame: 'circle', photoPreset: 'golden' },
  { id: 'cmp_affiche_soleil', name: 'Affiche Solaire Festif', architecture: 'photo_split_band', preferredAmbiances: ['fete_coloree', 'tradition'], align: 'center', uppercaseTitle: true, photoFrame: 'rounded', photoPreset: 'vivid' },
  { id: 'cmp_jardin_arche', name: 'Arche Botanique', architecture: 'arch_medallion', preferredAmbiances: ['jardin_fleuri'], align: 'center', photoFrame: 'arch', photoPreset: 'portrait' },
  { id: 'cmp_minimal_ligne', name: 'Ligne Pure Contemporaine', architecture: 'minimal_asymmetric', preferredAmbiances: ['moderne_epure'], align: 'left', photoFrame: 'rounded', photoPreset: 'auto' },
  { id: 'cmp_velours_gala', name: 'Velours & Cadre de Gala', architecture: 'royal_center', preferredAmbiances: ['elegance_doree', 'fete_coloree'], align: 'center', uppercaseTitle: true, photoFrame: 'circle', photoPreset: 'golden' },
  { id: 'cmp_photo_duotone', name: 'Diptyque Photo & Date', architecture: 'photo_split_band', preferredAmbiances: ['moderne_epure', 'jardin_fleuri', 'fete_coloree'], align: 'left', photoFrame: 'rounded', photoPreset: 'vivid' },
  { id: 'cmp_filigrane_tradition', name: 'Tapisserie d’Honneur', architecture: 'royal_center', preferredAmbiances: ['tradition'], align: 'center', photoFrame: 'arch', photoPreset: 'golden' },
  { id: 'cmp_cocktail_chic', name: 'Carton Cocktail Éditorial', architecture: 'editorial_split', preferredAmbiances: ['moderne_epure', 'fete_coloree'], align: 'left', photoFrame: 'circle', photoPreset: 'vivid' },
  { id: 'cmp_couronne_fleurs', name: 'Couronne & Calligraphie', architecture: 'photo_hero_top', preferredAmbiances: ['jardin_fleuri', 'elegance_doree'], align: 'center', photoFrame: 'circle', photoPreset: 'portrait' },
  { id: 'cmp_soiree_projecteur', name: 'Projecteur Scénique', architecture: 'photo_split_band', preferredAmbiances: ['fete_coloree'], align: 'center', uppercaseTitle: true, photoFrame: 'rounded', photoPreset: 'vivid' },
  { id: 'cmp_prestige_bilingue', name: 'Double Symétrie Prestige', architecture: 'royal_center', preferredAmbiances: ['tradition', 'elegance_doree'], align: 'center', photoFrame: 'arch', photoPreset: 'golden' },
  { id: 'cmp_horizontale_pure', name: 'Ruban Moderne', architecture: 'minimal_asymmetric', preferredAmbiances: ['moderne_epure', 'elegance_doree'], align: 'left', photoFrame: 'rounded', photoPreset: 'auto' },
  { id: 'cmp_oasis_floral', name: 'Oasis Poétique', architecture: 'arch_medallion', preferredAmbiances: ['jardin_fleuri', 'tradition'], align: 'center', photoFrame: 'arch', photoPreset: 'portrait' },
  { id: 'cmp_fete_eclat', name: 'Éclat Festif', architecture: 'photo_hero_top', preferredAmbiances: ['fete_coloree', 'jardin_fleuri'], align: 'center', photoFrame: 'circle', photoPreset: 'vivid' },
  { id: 'cmp_ticket_souche_or', name: 'Ticket Souche Prestige', architecture: 'ticket_vip_souche', preferredAmbiances: ['elegance_doree', 'tradition'], align: 'left', uppercaseTitle: true, photoFrame: 'rounded', photoPreset: 'golden' },
  { id: 'cmp_ticket_scene_live', name: 'Ticket Scène & Affiche', architecture: 'ticket_stage_banner', preferredAmbiances: ['fete_coloree', 'moderne_epure'], align: 'left', uppercaseTitle: true, photoFrame: 'rounded', photoPreset: 'vivid' },
  { id: 'cmp_ticket_minimal_pass', name: 'Pass Épuré Numéroté', architecture: 'ticket_vip_souche', preferredAmbiances: ['moderne_epure', 'jardin_fleuri'], align: 'left', photoFrame: 'rect', photoPreset: 'auto' },
  { id: 'cmp_remerciement_scelle', name: 'Sceau de Gratitude', architecture: 'royal_center', preferredAmbiances: ['elegance_doree', 'jardin_fleuri', 'tradition'], align: 'center', photoFrame: 'circle', photoPreset: 'portrait' },
];

export type CopyTone = 'formel' | 'chaleureux' | 'familial';

export function buildReadyCopyVersions(params: {
  occasion: OccasionType;
  names: string;
  title: string;
  date: string;
  venue: string;
  language: ContentLanguage;
}): Record<CopyTone, string> {
  const { occasion, names, title, venue, language } = params;
  const n = names.trim() || 'Nos familles';
  const t = title.trim() || 'Notre grande célébration';
  const v = venue.trim() || 'Niamey';

  if (language === 'en') {
    return {
      formel: `${n} have the honor of inviting you to ${t} at ${v}. Your presence will grace this memorable occasion.`,
      chaleureux: `Come celebrate ${t} with ${n}! Expect joyful moments, warm hospitality, and unforgettable memories at ${v}.`,
      familial: `With full hearts and family blessings, ${n} warmly welcome you to gather together for ${t} at ${v}.`,
    };
  }

  if (language === 'ar') {
    return {
      formel: `يتشرف ${n} بدعوتكم لحضور ${t} في ${v}. حضوركم يزيد هذا الحفل بهجة وتشريفاً.`,
      chaleureux: `بكل محبة وسرور ندعوكم لمشاركتنا فرحة ${t} مع ${n} في ${v}، لنصنع معاً أجمل الذكريات.`,
      familial: `ببركة الأهل والأحباب، ترحب عائلة ${n} بكم لحضور ${t} وتبادل التهاني في ${v}.`,
    };
  }

  if (language === 'bilingue') {
    return {
      formel: `${n} ont l’honneur de vous convier à ${t} (${v}).\nبيشرفنا حضوركم الكريم.`,
      chaleureux: `Rejoignez ${n} pour célébrer ${t} dans la joie à ${v} !\nأهلاً وسهلاً بكم معنا.`,
      familial: `Avec les bénédictions de la famille, ${n} vous attendent pour ${t} à ${v}.\nبارك الله لنا ولكم.`,
    };
  }

  const occasionHooks: Record<OccasionType, Record<CopyTone, string>> = {
    mariage: {
      formel: `${n} et leurs familles ont l’honneur de vous convier à la cérémonie de mariage suivie du dîner de réception à ${v}.`,
      chaleureux: `C’est avec une immense joie que ${n} vous invitent à célébrer leur union et à partager une soirée inoubliable à ${v}.`,
      familial: `Sous la bénédiction des aînés et entourés de ceux qu’ils aiment, ${n} vous attendent pour célébrer leur mariage en famille à ${v}.`,
    },
    bapteme: {
      formel: `Les parents ont l’honneur de vous inviter à la cérémonie de baptême et de bénédiction organisée à ${v}.`,
      chaleureux: `Quelle joie d’accueillir un nouveau rayon de soleil ! Venez célébrer ce beau baptême avec ${n} à ${v}.`,
      familial: `Toute la famille est réunie pour bénir notre enfant et partager un repas fraternel avec vous à ${v}.`,
    },
    anniversaire: {
      formel: `${n} ont le plaisir de vous convier à la réception d’anniversaire organisée en votre honneur à ${v}.`,
      chaleureux: `Musique, sourires et toasts mémorables : venez fêter ${t} avec ${n} à ${v} !`,
      familial: `Rien ne vaut la chaleur des proches pour souffler une bougie de plus : retrouvons-nous autour de ${n} à ${v}.`,
    },
    tabaski: {
      formel: `À l’occasion de l’Aïd El-Kébir, ${n} ont l’honneur de vous convier au grand déjeuner de Tabaski à ${v}.`,
      chaleureux: `Paix, fraternité et festin partagé ! ${n} vous ouvrent leurs portes pour célébrer Tabaski dans la joie à ${v}.`,
      familial: `Eid Moubarak ! Retrouvons-nous en famille pour les vœux, les prières et le repas convivial de Tabaski à ${v}.`,
    },
    fin_annee: {
      formel: `${n} vous invitent à la soirée de prestige de fin d’année qui se tiendra à ${v}.`,
      chaleureux: `Clôturons l’année en beauté ! Dîner festif, musique et bonne humeur vous attendent à ${v}.`,
      familial: `Tous réunis pour remercier l’année écoulée et accueillir la nouvelle dans la tendresse et le partage à ${v}.`,
    },
    concert: {
      formel: `${n} vous convient à une représentation musicale d’exception dans le cadre prestigieux de ${v}.`,
      chaleureux: `Préparez-vous à vibrer ! Rythmes live, lumières et ambiance survoltée au rendez-vous à ${v}.`,
      familial: `Une belle soirée musicale ouverte à tous pour chanter, danser et partager un grand moment à ${v}.`,
    },
    soiree: {
      formel: `${n} ont le plaisir de vous accueillir pour une soirée privée placée sous le signe de l’élégance à ${v}.`,
      chaleureux: `Ambiance lounge, sons choisis et belle énergie : ne manquez pas ${t} à ${v} !`,
      familial: `Une soirée chaleureuse entre amis et proches pour décompresser, rire et profiter ensemble à ${v}.`,
    },
    gala: {
      formel: `${n} vous prient d’honorer de votre présence le dîner de gala annuel organisé à ${v}.`,
      chaleureux: `Tenue de fête et tapis rouge : célébrons l’excellence et l’élégance ensemble lors de ${t} à ${v}.`,
      familial: `Une grande soirée de reconnaissance et de fierté partagée autour de ${n} à ${v}.`,
    },
    spectacle: {
      formel: `${n} vous invitent à assister à la grande représentation artistique présentée à ${v}.`,
      chaleureux: `Rires, émotions et talent pur sur scène : réservez votre soirée pour ${t} à ${v} !`,
      familial: `Un spectacle vivant à savourer ensemble, petits et grands, dans une atmosphère conviviale à ${v}.`,
    },
  };

  return occasionHooks[occasion];
}
