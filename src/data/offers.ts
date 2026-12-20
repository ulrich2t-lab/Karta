import type {
  CurrencyCode,
  PaymentProvider,
  PricingConfig,
  UiLanguage,
} from '../types/karta.ts';

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  standardMaxSavedProjects: 2,
  proEventEur: 4.9,
  proMonthlyEur: 9.9,
  proAnnualEur: 79,
};

export interface CurrencySpec {
  code: CurrencyCode;
  symbol: string;
  label: string;
  rateFromEur: number;
  decimals: number;
}

export const CURRENCY_SPECS: Record<CurrencyCode, CurrencySpec> = {
  EUR: { code: 'EUR', symbol: '€', label: 'EUR (€)', rateFromEur: 1, decimals: 2 },
  USD: { code: 'USD', symbol: '$', label: 'USD ($)', rateFromEur: 1.09, decimals: 2 },
  GBP: { code: 'GBP', symbol: '£', label: 'GBP (£)', rateFromEur: 0.85, decimals: 2 },
  CAD: { code: 'CAD', symbol: 'CA$', label: 'CAD ($)', rateFromEur: 1.5, decimals: 2 },
  XOF: { code: 'XOF', symbol: 'FCFA', label: 'XOF (FCFA)', rateFromEur: 655.96, decimals: 0 },
  MAD: { code: 'MAD', symbol: 'DH', label: 'MAD (DH)', rateFromEur: 10.8, decimals: 0 },
};

export function convertFromEur(eurAmount: number, currency: CurrencyCode): number {
  const spec = CURRENCY_SPECS[currency] ?? CURRENCY_SPECS.EUR;
  const raw = eurAmount * spec.rateFromEur;
  if (spec.decimals === 0) {
    return Math.round(raw / 50) * 50 || Math.round(raw);
  }
  return Math.round(raw * 100) / 100;
}

export function formatMoney(
  amount: number,
  currency: CurrencyCode,
  lang: UiLanguage = 'fr'
): string {
  const spec = CURRENCY_SPECS[currency] ?? CURRENCY_SPECS.EUR;
  const locale = lang === 'ar' ? 'ar' : lang === 'en' ? 'en-US' : 'fr-FR';
  const formatted = amount.toLocaleString(locale, {
    minimumFractionDigits: spec.decimals,
    maximumFractionDigits: spec.decimals,
  });
  return currency === 'USD' || currency === 'GBP' || currency === 'CAD'
    ? `${spec.symbol}${formatted}`
    : `${formatted} ${spec.symbol}`;
}

export const PAYMENT_PROVIDERS: Array<{
  id: PaymentProvider;
  label: Record<UiLanguage, string>;
  placeholder: Record<UiLanguage, string>;
}> = [
  {
    id: 'card',
    label: { fr: 'Carte bancaire', en: 'Credit / Debit Card', ar: 'بطاقة بنكية' },
    placeholder: { fr: '4 derniers chiffres (ex : 4242)', en: 'Last 4 digits (e.g. 4242)', ar: 'آخر 4 أرقام' },
  },
  {
    id: 'paypal',
    label: { fr: 'PayPal', en: 'PayPal', ar: 'باي بال' },
    placeholder: { fr: 'E-mail PayPal', en: 'PayPal email', ar: 'بريد باي بال' },
  },
  {
    id: 'apple_pay',
    label: { fr: 'Apple Pay', en: 'Apple Pay', ar: 'Apple Pay' },
    placeholder: { fr: 'Identifiant Apple (ex : ok)', en: 'Apple Pay ref', ar: 'معرف Apple Pay' },
  },
  {
    id: 'google_pay',
    label: { fr: 'Google Pay', en: 'Google Pay', ar: 'Google Pay' },
    placeholder: { fr: 'Compte Google Pay', en: 'Google Pay ref', ar: 'معرف Google Pay' },
  },
  {
    id: 'mobile_money',
    label: { fr: 'Mobile Money', en: 'Mobile Money', ar: 'الدفع عبر الهاتف' },
    placeholder: { fr: 'Numéro mobile', en: 'Mobile number', ar: 'رقم الهاتف' },
  },
];

export const OFFER_COMPARISON: Record<
  UiLanguage,
  {
    standardFeatures: string[];
    standardLimits: string[];
    proFeatures: string[];
  }
> = {
  fr: {
    standardFeatures: [
      'Bibliothèque de 16 modèles (invitations & remerciements)',
      'Éditeur libre : textes, polices, tailles, couleurs, photos & logo',
      '24+ palettes prêtes et sélecteur de couleur libre (HEX / HSL / pipette)',
      '2 créations / tests gratuits avec petit filigrane « Karta Services »',
    ],
    standardLimits: [
      '2 tests / créations sauvegardées maximum sur le compte gratuit',
      'Sans ticket QR scannable ni génération de billets QR',
      'Sans scanner QR (ni intégré, ni fichier .html hors connexion)',
      'Pas de PDF 300 DPI, PDF maison (A4 / US Letter), vitrine promo ni série 200+ invités',
    ],
    proFeatures: [
      'Tickets QR scannables inclus : lots illimités (20, 100, 500+), planche PDF A4 & kit ZIP',
      'Scanner QR hors connexion inclus (intégré dans l’app + fichier .html autonome)',
      'Exports HD sans filigrane (PNG, JPG, WhatsApp) & PDF Imprimeur 300 DPI (fond perdu 3 mm)',
      'PDF d’impression maison multi-cartes (A4 / US Letter) & Pack événement ZIP complet',
      'Karta Studio noir & or : 4 à 6 propositions finies automatiques (24+ compositions)',
      'Toutes les 65+ palettes, dorures métalliques (or, argent, or rose, bronze, cuivre, champagne) & dégradés',
      'Invitation animée (enveloppe + musique), vidéo verticale 9:16 & vitrine de vente directe',
      'Série 200+ invités (Excel/CSV → couleurs par groupe, PDF multi-pages + ZIP)',
      'Créations illimitées synchronisées + « Refaire pour une nouvelle date »',
    ],
  },
  en: {
    standardFeatures: [
      '16 templates (invitations & thank-you cards)',
      'Free editor: text, fonts, sizes, colors, photos & logo',
      '24+ ready palettes and free color picker (HEX / HSL / eyedropper)',
      '2 free test creations with subtle "Karta Services" watermark',
    ],
    standardLimits: [
      'Maximum 2 test / saved creations on the free account',
      'No scannable QR tickets or QR batch generation',
      'No QR scanner (neither built-in nor downloadable .html file)',
      'No 300 DPI PDF, home-print PDF (A4 / US Letter), promo page, or 200+ guest batch',
    ],
    proFeatures: [
      'Scannable QR tickets included: unlimited batches, A4 PDF sheet & ZIP kit',
      'Offline QR scanner included (built-in + standalone .html file)',
      'Watermark-free HD exports (PNG, JPG, WhatsApp) & 300 DPI Pro Print PDF (3 mm bleed)',
      'Home Printer PDF (A4 / US Letter) & full Event Pack ZIP',
      'Deep black & gold Karta Studio: 4–6 finished propositions (24+ smart layouts)',
      'Full 65+ color palettes, metallic foils (gold, silver, rose gold, bronze, copper, champagne) & gradients',
      'Animated envelope invitation (audio), 9:16 video export & direct ticket showcase',
      'Batch generation for 200+ guests (Excel/CSV, colors per group, multi-page PDF + ZIP)',
      'Unlimited saved creations synced across devices + 1-click "Re-do for a new date"',
    ],
  },
  ar: {
    standardFeatures: [
      '16 قالباً (دعوات وبطاقات شكر)',
      'محرر حر: النصوص، الخطوط، الألوان، الصور والشعار',
      'أكثر من 24 لوحة ألوان جاهزة ومنتقي ألوان حر',
      'إنشاءان (2) تجريبيان مجاناً بعلامة مائية خفيفة',
    ],
    standardLimits: [
      'حد أقصى 2 تجارب / إبداعات محفوظة في الحساب المجاني',
      'بدون تذاكر QR قابلة للمسح أو توليد دفعات QR',
      'بدون ماسح QR (لا المدمج ولا ملف .html بدون إنترنت)',
      'بدون PDF 300 DPI أو طباعة منزلية A4 / US Letter أو صفحة ترويج أو توليد 200+ ضيف',
    ],
    proFeatures: [
      'تذاكر QR قابلة للمسح مشمولة: دفعات غير محدودة، لوحة PDF وحزمة ZIP',
      'ماسح QR بدون إنترنت مشمول (مدمج + ملف .html مستقل)',
      'تصدير HD بدون علامة مائية وPDF احترافي 300 DPI',
      'PDF للطباعة المنزلية (A4 / US Letter) وحزمة مناسبة كاملة ZIP',
      'استوديو كارتا بالأسود والذهبي: 4 إلى 6 تصاميم جاهزة تلقائياً',
      'جميع اللوحات (65+)، التأثيرات المعدنية والتدرجات',
      'دعوة متحركة بموسيقى وفيديو 9:16 وصفحة عرض وبيع التذاكر',
      'توليد تلقائي لـ 200+ ضيف من Excel/CSV بألوان لكل مجموعة وPDF للطباعة',
      'حفظ غير محدود ومزامنة عبر الأجهزة وإعادة التصميم لتاريخ جديد',
    ],
  },
};
