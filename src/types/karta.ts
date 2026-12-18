export type UserRole =
  | 'visiteur'
  | 'gratuit'
  | 'pro'
  | 'mega_pro'
  | 'controleur'
  | 'imprimerie'
  | 'admin';

export type PlanTier = 'gratuit' | 'pro' | 'mega_pro';

export type CreationType = 'invitation' | 'ticket' | 'remerciement';

export type OccasionType =
  | 'concert_gala'
  | 'festival'
  | 'soiree_club'
  | 'gaming_esport'
  | 'cinema_humour'
  | 'mariage'
  | 'bapteme'
  | 'anniversaire'
  | 'tabaski'
  | 'noel'
  | 'nouvel_an';

export type StyleType = 'classique' | 'moderne' | 'traditionnel' | 'festif' | 'minimaliste';

export type ContentLanguage = 'fr' | 'en' | 'ha' | 'dz' | 'ar';

export type FormatKey =
  | 'a6'
  | 'a5'
  | 'carre'
  | 'ticket_souche'
  | 'ticket_simple'
  | 'custom';

export interface FormatSpec {
  key: FormatKey;
  label: string;
  product: 'Invitation' | 'Ticket';
  widthCm: number;
  heightCm: number;
}

export const FORMAT_SPECS: Record<FormatKey, FormatSpec> = {
  a6: { key: 'a6', label: 'A6 (10,5 × 14,8 cm)', product: 'Invitation', widthCm: 10.5, heightCm: 14.8 },
  a5: { key: 'a5', label: 'A5 (14,8 × 21 cm)', product: 'Invitation', widthCm: 14.8, heightCm: 21.0 },
  carre: { key: 'carre', label: 'Carré (14 × 14 cm)', product: 'Invitation', widthCm: 14.0, heightCm: 14.0 },
  ticket_souche: { key: 'ticket_souche', label: 'Ticket avec souche (21 × 7 cm)', product: 'Ticket', widthCm: 21.0, heightCm: 7.0 },
  ticket_simple: { key: 'ticket_simple', label: 'Ticket simple (15 × 5 cm)', product: 'Ticket', widthCm: 15.0, heightCm: 5.0 },
  custom: { key: 'custom', label: 'Format personnalisé', product: 'Invitation', widthCm: 12.0, heightCm: 18.0 },
};

export interface DesignElement {
  id: string;
  kind: 'text' | 'image';
  label: string;
  text?: string;
  imageUrl?: string;
  imageWidthPx?: number;
  imageHeightPx?: number;
  xPct: number; // 0..100 center X
  yPct: number; // 0..100 center Y
  widthPct: number;
  fontSizePt: number;
  fontFamily: 'Playfair Display' | 'Bricolage Grotesque' | 'Plus Jakarta Sans' | 'Amiri' | 'JetBrains Mono';
  color: string;
  align: 'left' | 'center' | 'right';
  fontWeight: '400' | '600' | '700';
}

export interface DesignPalette {
  id: string;
  name: string;
  background: string;
  accent: string;
  textPrimary: string;
  textSecondary: string;
  borderStyle: 'double-gold' | 'geometric-sahel' | 'minimal-hairline' | 'ticket-perforated' | 'festive-arch';
  motif?: 'stage-spotlight' | 'festival-arch' | 'esport-grid' | 'velvet-marquee' | 'gold-foil';
}

export interface TemplateItem {
  id: string;
  title: string;
  type: CreationType;
  occasion: OccasionType;
  style: StyleType;
  language: ContentLanguage;
  tier: 'gratuit' | 'premium';
  seasonalTag?: string;
  formatKey: FormatKey;
  palette: DesignPalette;
  elements: DesignElement[];
  published: boolean;
}

export interface DesignProject {
  id: string;
  ownerId: string;
  templateId: string;
  title: string;
  type: CreationType;
  occasion: OccasionType;
  language: ContentLanguage;
  formatKey: FormatKey;
  widthCm: number;
  heightCm: number;
  palette: DesignPalette;
  elements: DesignElement[];
  eventDate?: string;
  eventTime?: string;
  eventVenue?: string;
  mapsUrl?: string;
  rsvpEnabled?: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface TicketCategory {
  id: string;
  name: 'Simple' | 'VIP' | 'Table' | string;
  priceXof: number;
  quota: number;
  sold: number;
}

export interface EventRecord {
  id: string;
  ownerId: string;
  title: string;
  description: string;
  date: string;
  time: string;
  venue: string;
  mapsUrl: string;
  maxCapacity: number;
  categories: TicketCategory[];
  controllerCode: string;
  publicSalesEnabled: boolean;
  commissionRatePct: number;
  createdAt: string;
}

export interface SecureTicket {
  id: string;
  eventId: string;
  serial: string;
  categoryName: string;
  priceXof: number;
  guestName: string;
  guestPhone?: string;
  qrPayload: string;
  payloadHash: string;
  status: 'valid' | 'used' | 'cancelled';
  scannedAt?: string;
  scannedBy?: string;
  deviceLabel?: string;
  channel: 'batch' | 'online' | 'reissued';
  createdAt: string;
}

export interface ScanLog {
  id: string;
  eventId: string;
  ticketId?: string;
  serial?: string;
  result: 'VALID' | 'ALREADY_USED' | 'INVALID' | 'RATE_LIMITED';
  controllerName: string;
  deviceLabel: string;
  scannedAt: string;
  offlineSynced?: boolean;
}

export interface GuestRecord {
  id: string;
  projectId: string;
  name: string;
  phone: string;
  tableName?: string;
  rsvpStatus: 'pending' | 'confirmed' | 'declined';
  personalToken: string;
  respondedAt?: string;
}

export type PaperType = 'couche_mat' | 'couche_brillant' | 'texture' | 'carton_epais';
export type FinishType = 'standard' | 'pelliculage' | 'dorure' | 'coins_arrondis';
export type PrintOrderStatus = 'recue' | 'en_impression' | 'prete' | 'livree' | 'a_retirer';

export interface PrintShop {
  id: string;
  name: string;
  city: string;
  phone: string;
  turnaroundHours: number;
  commissionPct: number;
  ratingAvg: number;
  ratingCount: number;
  active: boolean;
}

export interface PrintOrder {
  id: string;
  userId: string;
  projectId: string;
  projectTitle: string;
  formatLabel: string;
  paper: PaperType;
  finish: FinishType;
  quantity: number;
  isTestPrint: boolean;
  deliveryMode: 'retrait' | 'livraison';
  deliveryAddress?: string;
  paymentMethod: 'fedapay' | 'orange_money' | 'airtel_money' | 'moov_money' | 'nita' | 'carte' | 'livraison';
  paymentStatus: 'paid' | 'pending_cod';
  totalXof: number;
  platformCommissionXof: number;
  printShopId: string;
  printShopName: string;
  status: PrintOrderStatus;
  rating?: number;
  ratingComment?: string;
  createdAt: string;
  updatedAt: string;
}

export type PaymentProvider =
  | 'fedapay'
  | 'orange_money'
  | 'airtel_money'
  | 'moov_money'
  | 'nita'
  | 'carte';

export interface PaymentRecord {
  id: string;
  invoiceNumber: string;
  userId: string;
  userName: string;
  kind: 'plan_pro_event' | 'plan_pro_sub' | 'plan_mega_pro' | 'print_order' | 'ticket_sale';
  label: string;
  amountXof: number;
  provider: PaymentProvider;
  phoneOrLast4: string;
  status: 'confirmed' | 'refunded';
  promoCode?: string;
  externalTransactionId?: string;
  createdAt: string;
}

export interface PendingFedaPayIntent {
  transactionId: string;
  reference: string;
  kind: 'plan_upgrade' | 'ticket_purchase' | 'print_order';
  amountXof: number;
  userId?: string;
  userName?: string;
  status: 'pending' | 'approved' | 'declined' | 'canceled';
  payload: Record<string, unknown>;
  createdAt: string;
  fulfilledAt?: string;
  fulfilledPaymentId?: string;
  fulfilledTicketId?: string;
  fulfilledOrderId?: string;
}

export interface PromoCode {
  code: string;
  discountPct: number;
  active: boolean;
  uses: number;
}

export interface PricingConfig {
  proEventXof: number;
  proMonthlyXof: number;
  megaProEventXof: number;
  megaProMonthlyXof: number;
  ticketCommissionPct: number;
  printCommissionPct: number;
}

export interface AuditLog {
  id: string;
  actor: string;
  action: string;
  detail: string;
  createdAt: string;
}

export interface SupportMessage {
  id: string;
  name: string;
  contact: string;
  subject: string;
  message: string;
  status: 'nouveau' | 'traite';
  reply?: string;
  createdAt: string;
}

export interface UserAccount {
  id: string;
  name: string;
  contact: string; // phone or email
  role: UserRole;
  plan: PlanTier;
  blocked: boolean;
  createdAt: string;
}
