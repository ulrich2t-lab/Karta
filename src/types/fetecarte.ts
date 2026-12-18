export type OfferPlan = 'standard' | 'pro';

export type CreationType = 'invitation' | 'ticket' | 'remerciement' | 'statut_whatsapp' | 'carre';

export type OccasionType =
  | 'mariage'
  | 'bapteme'
  | 'anniversaire'
  | 'fin_annee'
  | 'tabaski'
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

export type ContentLanguage = 'fr' | 'en' | 'ar' | 'bilingue';

export type FormatKey =
  | 'a6'
  | 'a5'
  | 'carre'
  | 'ticket_souche'
  | 'ticket_compact'
  | 'statut_vertical';

export interface FormatSpec {
  key: FormatKey;
  label: string;
  product: 'Invitation' | 'Ticket' | 'Numérique';
  widthCm: number;
  heightCm: number;
  description: string;
}

export type PhotoRetouchPreset =
  | 'auto'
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
  frame: PhotoFrameShape;
  frameBorder?: boolean;
}

export type FontFamilyName =
  | 'Playfair Display'
  | 'Bricolage Grotesque'
  | 'Plus Jakarta Sans'
  | 'Amiri'
  | 'JetBrains Mono';

export interface DesignElement {
  id: string;
  kind: 'text' | 'image';
  label: string;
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

export type MotifType =
  | 'sahel-filigree'
  | 'gold-crest'
  | 'botanical-arch'
  | 'festival-burst'
  | 'minimal-frame'
  | 'stage-spotlight'
  | 'velvet-marquee';

export type BorderStyleType =
  | 'double-gold'
  | 'geometric-sahel'
  | 'minimal-hairline'
  | 'ticket-perforated'
  | 'festive-arch';

export interface DesignPalette {
  id: string;
  name: string;
  background: string;
  accent: string;
  textPrimary: string;
  textSecondary: string;
  borderStyle: BorderStyleType;
  motif?: MotifType;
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

export type PaperFinish = 'mat' | 'brillant' | 'texture' | 'carton_epais';

export interface DesignProject {
  id: string;
  ownerId: string;
  source: 'standard' | 'studio_pro';
  compositionId?: string;
  ambianceId?: StudioAmbianceId;
  templateId?: string;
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
  serialPrefix?: string;
  eventNames?: string;
  eventDate?: string;
  eventTime?: string;
  eventVenue?: string;
  eventContact?: string;
  eventMessage?: string;
  paperFinish?: PaperFinish;
  goldFoil?: boolean;
  hasAnimatedInvite?: boolean;
  updatedAt: string;
  createdAt: string;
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
  language: ContentLanguage;
  contentScope: 'invitation_seule' | 'pack_evenement';
  formatKey: FormatKey;
  logoDataUrl?: string;
  logoWidthPx?: number;
  logoHeightPx?: number;
  photoDataUrl?: string;
  photoWidthPx?: number;
  photoHeightPx?: number;
}

export interface GuestBatchEntry {
  id: string;
  name: string;
  phone: string;
  tableName: string;
  serialNumber?: string;
}

export type PaymentProvider =
  | 'orange_money'
  | 'airtel_money'
  | 'moov_money'
  | 'nita'
  | 'carte';

export interface PaymentReceipt {
  id: string;
  receiptNumber: string;
  userId: string;
  userName: string;
  userPhone: string;
  kind: 'pro_mensuel' | 'pro_evenement' | 'sur_mesure' | 'impression';
  label: string;
  amountXof: number;
  provider: PaymentProvider;
  accountRef: string;
  status: 'paye';
  createdAt: string;
}

export type PrintOrderStatus = 'Reçue' | 'En impression' | 'Prête' | 'Livrée';

export interface PrintOrder {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  projectId: string;
  projectTitle: string;
  formatLabel: string;
  quantity: number;
  paper: PaperFinish;
  finish: 'standard' | 'pelliculage' | 'dorure' | 'coins_arrondis';
  deliveryMode: 'retrait' | 'livraison';
  deliveryAddress?: string;
  totalXof: number;
  paymentProvider: PaymentProvider;
  status: PrintOrderStatus;
  createdAt: string;
  updatedAt: string;
}

export type CustomRequestStatus = 'Reçue' | 'En conception' | 'À valider' | 'Terminée';

export interface CustomDesignRequest {
  id: string;
  userId: string;
  userName: string;
  userPhone: string;
  occasion: OccasionType;
  title: string;
  details: string;
  ambiance: string;
  colors: string;
  inspirationImages: string[];
  status: CustomRequestStatus;
  designerNote?: string;
  retouchFeedback?: string;
  priceXof: number;
  createdAt: string;
  updatedAt: string;
}

export interface LocalUserAccount {
  id: string;
  firstName: string;
  phone: string;
  plan: OfferPlan;
  proActivatedAt?: string;
  createdAt: string;
}

export interface PricingGridConfig {
  proEventXof: number;
  proMonthlyXof: number;
  customServiceXof: number;
  printBasePerUnitXof: Record<FormatKey, number>;
  paperMultiplier: Record<PaperFinish, number>;
  finishExtraPerUnitXof: Record<'standard' | 'pelliculage' | 'dorure' | 'coins_arrondis', number>;
  deliveryFeeXof: number;
}
