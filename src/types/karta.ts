export type UiLanguage = 'fr' | 'en' | 'ar';
export type ContentLanguage = 'fr' | 'en' | 'ar' | 'bilingue';
export type CurrencyCode = 'EUR' | 'USD' | 'XOF' | 'GBP' | 'MAD' | 'CAD';
export type MeasureUnit = 'cm' | 'in';
export type OfferPlan = 'standard' | 'pro';
export type PrintSheetSize = 'a4' | 'us_letter';

export type OccasionType =
  | 'mariage'
  | 'fiancailles'
  | 'bapteme'
  | 'anniversaire'
  | 'baby_shower'
  | 'diplome'
  | 'fetes_religieuses'
  | 'fin_annee'
  | 'concert'
  | 'soiree'
  | 'gala'
  | 'spectacle';

export type StandardStyleType =
  | 'classique_dore'
  | 'moderne_minimal'
  | 'floral'
  | 'festif_colore'
  | 'noir_et_or';

export type StudioAmbianceId =
  | 'elegance_doree'
  | 'tradition'
  | 'fete_coloree'
  | 'moderne_epure'
  | 'jardin_fleuri';

export type FormatKey =
  | 'a6'
  | 'a5'
  | 'five_by_seven'
  | 'four_by_six'
  | 'carre'
  | 'carte_identite'
  | 'ticket_souche'
  | 'ticket_compact'
  | 'statut_vertical';

export interface FormatSpec {
  key: FormatKey;
  label: Record<UiLanguage, string>;
  product: 'Invitation' | 'Ticket' | 'Digital';
  widthCm: number;
  heightCm: number;
  description: Record<UiLanguage, string>;
}

export type PaletteFamily =
  | 'rouges_bordeaux'
  | 'roses_fuchsias'
  | 'oranges_terracotta'
  | 'jaunes_or'
  | 'verts'
  | 'turquoises_bleus'
  | 'violets_lavande'
  | 'bruns_chocolat'
  | 'noirs_blancs_cremes'
  | 'neutres'
  | 'pastels'
  | 'couleurs_vives'
  | 'tons_terre'
  | 'tons_bijoux';

export type PaletteMood =
  | 'romantique'
  | 'royal'
  | 'tropical'
  | 'minimaliste'
  | 'festif'
  | 'nature'
  | 'luxe'
  | 'enfantin';

export type MetallicFoilId =
  | 'none'
  | 'gold'
  | 'silver'
  | 'rose_gold'
  | 'bronze'
  | 'copper'
  | 'champagne';

export interface GradientSpec {
  enabled: boolean;
  colors: string[]; // 2 or 3 stops
  angleDeg: number;
}

export type BorderStyleType =
  | 'double-gold'
  | 'geometric-motif'
  | 'minimal-hairline'
  | 'ticket-perforated'
  | 'festive-arch';

export type MotifType =
  | 'filigree'
  | 'crest'
  | 'botanical-arch'
  | 'festival-burst'
  | 'minimal-frame'
  | 'stage-spotlight'
  | 'velvet-marquee';

export type LuxuryStyleId =
  | 'none'
  | 'embossed_rose'
  | 'satin_bow_pearl'
  | 'wax_seal_ribbon'
  | 'bronze_split_rings'
  | 'floral_vintage_ticket'
  | 'royal_cathedral'
  | 'art_deco_gatsby'
  | 'botanical_olive_arch'
  | 'velvet_ribbon_pass'
  | 'imperial_medallion';

export interface DesignPalette {
  id: string;
  name: string;
  family: PaletteFamily;
  moods: PaletteMood[];
  occasions?: OccasionType[];
  background: string;
  accent: string;
  textPrimary: string;
  textSecondary: string;
  borderColor?: string;
  ornamentColor?: string;
  stubColor?: string;
  borderStyle: BorderStyleType;
  motif?: MotifType;
  luxuryStyle?: LuxuryStyleId;
  metallicFoil?: MetallicFoilId;
  gradient?: GradientSpec;
  tier: 'standard' | 'pro';
}

export type PhotoRetouchPreset =
  | 'auto'
  | 'elegance_royal'
  | 'radiant_skin'
  | 'evening_glam'
  | 'heritage_warm'
  | 'portrait'
  | 'golden'
  | 'vivid'
  | 'bw_cinema'
  | 'soft_pastel'
  | 'original';

export type PhotoFrameShape = 'rect' | 'rounded' | 'circle' | 'arch' | 'polaroid';

export interface PhotoRetouchSettings {
  preset: PhotoRetouchPreset;
  brightness: number;
  contrast: number;
  saturation: number;
  warmth: number;
  vignette: number;
  softGlow?: number;
  objectPositionY?: number;
  zoom?: number;
  frame: PhotoFrameShape;
  frameBorder?: boolean;
}

export type FontFamilyName =
  | 'Playfair Display'
  | 'Great Vibes'
  | 'Cormorant Garamond'
  | 'Bricolage Grotesque'
  | 'Plus Jakarta Sans'
  | 'Amiri'
  | 'Noto Sans Arabic'
  | 'JetBrains Mono';

export interface DesignElement {
  id: string;
  kind: 'text' | 'image';
  label: string;
  role?: 'title' | 'body' | 'accent' | 'date' | 'venue' | 'serial' | 'logo' | 'photo';
  text?: string;
  imageUrl?: string;
  imageWidthPx?: number;
  imageHeightPx?: number;
  photoSettings?: PhotoRetouchSettings;
  xPct: number;
  yPct: number;
  widthPct: number;
  fontSizePt: number;
  fontFamily: FontFamilyName;
  color: string;
  align: 'left' | 'center' | 'right';
  fontWeight: '400' | '600' | '700';
  letterSpacingEm?: number;
  italic?: boolean;
  uppercase?: boolean;
}

export interface TemplateItem {
  id: string;
  title: string;
  type: 'invitation' | 'ticket' | 'remerciement';
  occasion: OccasionType;
  style: StandardStyleType;
  language: ContentLanguage;
  formatKey: FormatKey;
  palette: DesignPalette;
  elements: DesignElement[];
  published: boolean;
}

export type PaperFinish = 'mat' | 'brillant' | 'texture';
export type ProjectStatus = 'draft' | 'saved' | 'exported' | 'trashed';

export interface GuestBatchEntry {
  id: string;
  name: string;
  phone: string;
  tableName: string;
  group?: 'famille' | 'amis' | 'vip' | 'collegues' | '';
  serialNumber?: string;
}

export interface SavedGuestList {
  id: string;
  ownerId: string;
  name: string;
  guests: GuestBatchEntry[];
  createdAt: string;
  updatedAt: string;
}

export interface StudioBrief {
  occasion: OccasionType;
  names: string;
  title: string;
  date: string;
  time: string;
  venue: string;
  message: string;
  contact: string;
  ambiance: StudioAmbianceId;
  luxuryStyle?: LuxuryStyleId;
  colorPreference: 'auto' | 'palette' | 'custom';
  preferredPaletteId?: string;
  preferredHex?: string;
  preferredColorsText?: string;
  dressCode?: string;
  aiPalettes?: DesignPalette[];
  language: ContentLanguage;
  contentScope: 'invitation_seule' | 'ticket_seul' | 'pack_evenement';
  formatKey: FormatKey;
  logoDataUrl?: string;
  logoWidthPx?: number;
  logoHeightPx?: number;
  photoDataUrl?: string;
  photoWidthPx?: number;
  photoHeightPx?: number;
  photoSettings?: PhotoRetouchSettings;
  mediaLayout?:
    | 'auto'
    | 'arch_hero'
    | 'circle_medallion'
    | 'editorial_split'
    | 'logo_top_center'
    | 'corner_crest';
}

export interface DesignProject {
  id: string;
  ownerId: string;
  eventGroup?: string;
  source: 'standard' | 'studio_pro';
  templateId?: string;
  compositionId?: string;
  ambianceId?: StudioAmbianceId;
  title: string;
  type: 'invitation' | 'ticket' | 'remerciement';
  occasion: OccasionType;
  language: ContentLanguage;
  formatKey: FormatKey;
  widthCm: number;
  heightCm: number;
  palette: DesignPalette;
  elements: DesignElement[];
  backSubtitle?: string;
  backMessage?: string;
  eventNames?: string;
  eventDate?: string;
  eventTime?: string;
  eventVenue?: string;
  eventContact?: string;
  eventMessage?: string;
  paperFinish?: PaperFinish;
  goldFoil?: boolean;
  metallicFoil?: MetallicFoilId;
  savedBrief?: Partial<StudioBrief>;
  savedGuests?: GuestBatchEntry[];
  ticketPromo?: TicketPromoConfig;
  status: ProjectStatus;
  deletedAt?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface TicketPromoTier {
  id: string;
  label: string;
  price: number;
  seatsInfo?: string;
}

export interface TicketPromoConfig {
  enabled: boolean;
  headline: string;
  description: string;
  currency: CurrencyCode;
  creatorWhatsapp?: string;
  creatorPhone?: string;
  creatorEmail?: string;
  tiers: TicketPromoTier[];
}

export interface QualityCertificate {
  dpi300Validated: boolean;
  bleed3mmIncluded: boolean;
  safeZoneRespected: boolean;
  fontsEmbedded: boolean;
  contrastAndLegibilityOk: boolean;
  warnings: string[];
  scoreLabel: string;
  issuedAt: string;
}

export type PaymentProvider =
  | 'card'
  | 'paypal'
  | 'apple_pay'
  | 'google_pay'
  | 'mobile_money';

export interface PaymentReceipt {
  id: string;
  ownerId: string;
  receiptNumber: string;
  kind: 'pro_evenement' | 'pro_mensuel' | 'pro_annuel';
  label: string;
  amount: number;
  currency: CurrencyCode;
  provider: PaymentProvider;
  accountRef: string;
  status: 'paid';
  createdAt: string;
}

export interface UserProfile {
  uid: string;
  firstName: string;
  email: string;
  emailVerified?: boolean;
  language: UiLanguage;
  currency: CurrencyCode;
  unit: MeasureUnit;
  plan: OfferPlan;
  planRenewalAt?: string;
  lastReceiptId?: string;
  acceptedTerms: boolean;
  favoritePaletteIds: string[];
  recentPaletteIds: string[];
  createdAt: string;
  updatedAt: string;
}

export interface PricingConfig {
  standardMaxSavedProjects: number;
  proEventEur: number;
  proMonthlyEur: number;
  proAnnualEur: number;
  updatedAt?: string;
}
