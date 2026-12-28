import type {
  FormatKey,
  FormatSpec,
  MeasureUnit,
  OccasionType,
  StandardStyleType,
  UiLanguage,
} from '../types/karta.ts';

export const FORMAT_SPECS: Record<FormatKey, FormatSpec> = {
  a6: {
    key: 'a6',
    product: 'Invitation',
    widthCm: 10.5,
    heightCm: 14.8,
    label: { fr: 'A6', en: 'A6', ar: 'A6' },
    description: {
      fr: 'Format carte postale chic, 4 cartes par feuille A4',
      en: 'Classic postcard size, fits 4 per A4 sheet',
      ar: 'مقاس بطاقة بريدية أنيق، 4 بطاقات في ورقة A4',
    },
  },
  a5: {
    key: 'a5',
    product: 'Invitation',
    widthCm: 14.8,
    heightCm: 21.0,
    label: { fr: 'A5', en: 'A5', ar: 'A5' },
    description: {
      fr: 'Format prestige pour mariages, galas et grandes cérémonies',
      en: 'Prestige size for weddings, galas, and formal events',
      ar: 'مقاس فاخر لحفلات الزفاف والمناسبات الكبرى',
    },
  },
  five_by_seven: {
    key: 'five_by_seven',
    product: 'Invitation',
    widthCm: 12.7,
    heightCm: 17.8,
    label: { fr: '5 × 7 po', en: '5 × 7 in', ar: '5 × 7 بوصة' },
    description: {
      fr: 'Standard international élégant, idéal en US Letter ou A4',
      en: 'Timeless international invitation standard',
      ar: 'المقاس العالمي الكلاسيكي للدعوات',
    },
  },
  four_by_six: {
    key: 'four_by_six',
    product: 'Invitation',
    widthCm: 10.2,
    heightCm: 15.2,
    label: { fr: '4 × 6 po', en: '4 × 6 in', ar: '4 × 6 بوصة' },
    description: {
      fr: 'Format compact économique pour tirage maison',
      en: 'Compact size, economical for home printing',
      ar: 'مقاس مدمج ومناسب للطباعة المنزلية',
    },
  },
  carre: {
    key: 'carre',
    product: 'Invitation',
    widthCm: 14.0,
    heightCm: 14.0,
    label: { fr: 'Carré', en: 'Square', ar: 'مربع' },
    description: {
      fr: 'Format éditorial carré, parfait aussi sur les réseaux',
      en: 'Editorial square format for print and social media',
      ar: 'مقاس مربع مثالي للطباعة ومنصات التواصل',
    },
  },
  carte_identite: {
    key: 'carte_identite',
    product: 'Invitation',
    widthCm: 8.6,
    heightCm: 5.4,
    label: { fr: 'Format ID / Poche', en: 'ID / Pocket Card', ar: 'بطاقة جيب (هوية)' },
    description: {
      fr: 'Petite carte format carte d’identité (8,6 × 5,4 cm), 10 par feuille A4',
      en: 'Pocket ID-1 card format (8.6 × 5.4 cm), fits 10 per A4 sheet',
      ar: 'بطاقة صغيرة بمقاس الهوية (8.6 × 5.4 سم)، 10 بطاقات في ورقة A4',
    },
  },
  ticket_souche: {
    key: 'ticket_souche',
    product: 'Ticket',
    widthCm: 21.0,
    heightCm: 7.0,
    label: { fr: 'Ticket avec souche', en: 'Ticket with stub', ar: 'تذكرة مع قسيمة' },
    description: {
      fr: 'Billet détachable avec QR code scannable et numérotation de série',
      en: 'Decorative ticket with tear-off stub and serial number',
      ar: 'تذكرة زخرفية بقسيمة ورقم تسلسلي جمالي',
    },
  },
  ticket_compact: {
    key: 'ticket_compact',
    product: 'Ticket',
    widthCm: 15.0,
    heightCm: 5.0,
    label: { fr: 'Ticket compact', en: 'Compact ticket', ar: 'تذكرة صغيرة' },
    description: {
      fr: 'Format léger pour soirées, concerts et spectacles',
      en: 'Sleek size for concerts, parties, and shows',
      ar: 'مقاس أنيق للحفلات والعروض والسهرات',
    },
  },
  statut_vertical: {
    key: 'statut_vertical',
    product: 'Digital',
    widthCm: 10.8,
    heightCm: 19.2,
    label: { fr: 'Vertical 9:16', en: 'Vertical 9:16', ar: 'عمودي 9:16' },
    description: {
      fr: 'Plein écran pour statuts WhatsApp et stories',
      en: 'Full-screen format for WhatsApp Status and stories',
      ar: 'مقاس شاشة كاملة لحالات واتساب والقصص',
    },
  },
};

export function formatDimensionLabel(
  widthCm: number,
  heightCm: number,
  unit: MeasureUnit
): string {
  if (unit === 'in') {
    const w = (widthCm / 2.54).toFixed(1).replace(/\.0$/, '');
    const h = (heightCm / 2.54).toFixed(1).replace(/\.0$/, '');
    return `${w} × ${h} in`;
  }
  const w = widthCm.toFixed(1).replace(/\.0$/, '').replace('.', ',');
  const h = heightCm.toFixed(1).replace(/\.0$/, '').replace('.', ',');
  return `${w} × ${h} cm`;
}

export const PRINTABLE_FORMATS: FormatSpec[] = [
  FORMAT_SPECS.a5,
  FORMAT_SPECS.a6,
  FORMAT_SPECS.five_by_seven,
  FORMAT_SPECS.four_by_six,
  FORMAT_SPECS.carre,
  FORMAT_SPECS.carte_identite,
  FORMAT_SPECS.ticket_souche,
  FORMAT_SPECS.ticket_compact,
];

export const OCCASION_META: Array<{
  id: OccasionType;
  label: Record<UiLanguage, string>;
  tagline: Record<UiLanguage, string>;
  defaultType: 'invitation' | 'ticket';
}> = [
  {
    id: 'mariage',
    label: { fr: 'Mariage', en: 'Wedding', ar: 'زفاف' },
    tagline: {
      fr: 'Faire-part royaux, réceptions & dîners',
      en: 'Timeless suites, ceremonies & receptions',
      ar: 'دعوات راقية وحفلات استقبال',
    },
    defaultType: 'invitation',
  },
  {
    id: 'fiancailles',
    label: { fr: 'Fiançailles', en: 'Engagement', ar: 'خطوبة' },
    tagline: {
      fr: 'Annonces chics & soirées romantiques',
      en: 'Chic announcements & intimate toasts',
      ar: 'إعلان الخطوبة وسهرات رومانسية',
    },
    defaultType: 'invitation',
  },
  {
    id: 'bapteme',
    label: { fr: 'Baptême', en: 'Baptism / Naming', ar: 'مولود / تعميد' },
    tagline: {
      fr: 'Célébrations familiales & bénédictions',
      en: 'Family gatherings & blessings',
      ar: 'احتفالات عائلية ومباركات',
    },
    defaultType: 'invitation',
  },
  {
    id: 'anniversaire',
    label: { fr: 'Anniversaire', en: 'Birthday', ar: 'عيد ميلاد' },
    tagline: {
      fr: 'Soirées privées, goûters & toasts',
      en: 'Private parties, milestones & dinners',
      ar: 'حفلات خاصة ولقاءات مبهجة',
    },
    defaultType: 'invitation',
  },
  {
    id: 'baby_shower',
    label: { fr: 'Baby shower', en: 'Baby Shower', ar: 'استقبال مولود' },
    tagline: {
      fr: 'Douceur pastel & accueil du bébé',
      en: 'Soft pastels & joyful welcomes',
      ar: 'ألوان هادئة وترحيب بالمولود',
    },
    defaultType: 'invitation',
  },
  {
    id: 'diplome',
    label: { fr: 'Remise de diplômes', en: 'Graduation', ar: 'تخرج' },
    tagline: {
      fr: 'Fièrté académique & fêtes de promotion',
      en: 'Milestone ceremonies & celebrations',
      ar: 'حفلات التخرج والتفوق',
    },
    defaultType: 'invitation',
  },
  {
    id: 'fetes_religieuses',
    label: {
      fr: 'Fêtes religieuses & traditionnelles',
      en: 'Cultural & Religious',
      ar: 'أعياد دينية وتقليدية',
    },
    tagline: {
      fr: 'Noël, Aïd, Tabaski, Diwali & traditions',
      en: 'Eid, Christmas, Diwali & heritage feasts',
      ar: 'عيد الفطر، الأضحى، الكريسماس، ديوالي',
    },
    defaultType: 'invitation',
  },
  {
    id: 'fin_annee',
    label: { fr: 'Fêtes de fin d’année', en: 'Year-End & New Year', ar: 'نهاية العام' },
    tagline: {
      fr: 'Réveillons, vœux & dîners festifs',
      en: 'Countdown nights, toasts & greetings',
      ar: 'سهرات رأس السنة والتهاني',
    },
    defaultType: 'invitation',
  },
  {
    id: 'concert',
    label: { fr: 'Concert', en: 'Concert', ar: 'حفلة موسيقية' },
    tagline: {
      fr: 'Affiches live & tickets QR scannables',
      en: 'Live shows & collectible tickets',
      ar: 'عروض حية وتذاكر فنية',
    },
    defaultType: 'ticket',
  },
  {
    id: 'soiree',
    label: { fr: 'Soirée', en: 'Party / Lounge', ar: 'سهرة' },
    tagline: {
      fr: 'DJ nights, lounges & soirées privées',
      en: 'Club nights, lounges & VIP invites',
      ar: 'أمسيات فنية ودعوات خاصة',
    },
    defaultType: 'ticket',
  },
  {
    id: 'gala',
    label: { fr: 'Gala', en: 'Gala', ar: 'حفل عشاء رسمي' },
    tagline: {
      fr: 'Dîners de prestige & remises de prix',
      en: 'Black-tie dinners & award nights',
      ar: 'حفلات رسمية وتوزيع جوائز',
    },
    defaultType: 'invitation',
  },
  {
    id: 'spectacle',
    label: { fr: 'Spectacle', en: 'Show / Theater', ar: 'عرض مسرحي' },
    tagline: {
      fr: 'Théâtre, humour & avant-premières',
      en: 'Theater, comedy & premieres',
      ar: 'مسرح وكوميديا وعروض أولى',
    },
    defaultType: 'ticket',
  },
];

export const STANDARD_STYLE_LABELS: Record<
  StandardStyleType,
  Record<UiLanguage, string>
> = {
  classique_dore: { fr: 'Classique doré', en: 'Classic Gold', ar: 'كلاسيكي ذهبي' },
  moderne_minimal: { fr: 'Moderne minimal', en: 'Modern Minimal', ar: 'عصري بسيط' },
  floral: { fr: 'Floral', en: 'Floral', ar: 'زهري ناعم' },
  festif_colore: { fr: 'Festif coloré', en: 'Festive Color', ar: 'احتفالي ملون' },
  noir_et_or: { fr: 'Noir et or', en: 'Black & Gold', ar: 'أسود وذهبي' },
};
