import type {
  CurrencyCode,
  PaymentProvider,
  PricingConfig,
  UiLanguage,
} from '../types/karta.ts';

export const DEFAULT_PRICING_CONFIG: PricingConfig = {
  standardMaxSavedProjects: 5,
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
      'Bibliothèque de 16 modèles (invitations, tickets décoratifs, remerciements)',
      'Éditeur libre : textes, polices, tailles, couleurs, photos & logo',
      '24+ palettes prêtes et sélecteur de couleur libre (HEX / HSL / pipette)',
      'Export PNG & JPG avec petit filigrane « Karta Services » + partage WhatsApp',
    ],
    standardLimits: [
      'Nombre limité de créations enregistrées sur le compte',
      'Pas de Karta Studio automatisé ni de Pack événement ZIP',
      'Pas d’impression maison multi-cartes A4 / US Letter ni de série 200+ invités',
    ],
    proFeatures: [
      'Karta Studio ivoire, or champagne & gris : zéro retouche, 4 à 6 propositions finies automatiques (24+ compositions)',
      'Toutes les 65+ palettes, dorures métalliques (or, argent, or rose, bronze, cuivre, champagne) & dégradés',
      'Harmonies automatiques, extraction depuis logo/photo, palettes favorites & récentes',
      'Rédaction assistée (Formel, Chaleureux, Familial) en Français, Anglais, Arabe RTL ou Bilingue',
      'Pack événement ZIP cohérent (imprimable, carré, 9:16 WhatsApp, remerciement, ticket numéroté)',
      'Invitation animée (enveloppe aux couleurs choisies + dorure + musique) & vidéo verticale 9:16',
      'Série 200+ invités (Excel/CSV → couleurs par groupe, PDF multi-pages + ZIP + WhatsApp individuel)',
      'PDF 300 DPI fond perdu 3 mm + version imprimante maison (A4 / US Letter) + Certificat & Guide',
      'Créations illimitées synchronisées sur tous vos appareils + « Refaire pour une nouvelle date »',
    ],
  },
  en: {
    standardFeatures: [
      '16 free templates (invitations, decorative tickets, thank-you cards)',
      'Free editor: text, fonts, sizes, colors, photos & logo',
      '24+ ready palettes and free color picker (HEX / HSL / eyedropper)',
      'PNG & JPG export with subtle "Karta Services" watermark + WhatsApp share',
    ],
    standardLimits: [
      'Limited saved creations on the account',
      'No automated Karta Studio or full Event Pack ZIP',
      'No home-print A4 / US Letter imposition or 200+ guest batch generation',
    ],
    proFeatures: [
      'Ivory, champagne gold & grey Karta Studio: zero manual edits, 4–6 finished propositions (24+ smart layouts)',
      'Full 65+ color palette library, metallic foils (gold, silver, rose gold, bronze, copper, champagne) & gradients',
      'Automatic harmonies, dominant extraction from photo/logo, favorites & recent palettes',
      'Copywriting assistant (Formal, Warm, Family) in French, English, Arabic RTL, or Bilingual',
      'Cohesive Event Pack ZIP (print card, square, 9:16 WhatsApp, thank-you, numbered ticket)',
      'Animated envelope invitation (matching colors + shimmer + audio) & 9:16 video export',
      'Batch generation for 200+ guests (Excel/CSV, colors per group, multi-page PDF + ZIP)',
      '300 DPI Pro Print PDF (3 mm bleed) + Home Printer PDF (A4 / US Letter) + Certificate & Guide',
      'Unlimited creations synced across devices + 1-click "Re-do for a new date"',
    ],
  },
  ar: {
    standardFeatures: [
      '16 قالباً مجانياً (دعوات، تذاكر زخرفية، بطاقات شكر)',
      'محرر حر: النصوص، الخطوط، الألوان، الصور والشعار',
      'أكثر من 24 لوحة ألوان جاهزة ومنتقي ألوان حر',
      'تصدير PNG و JPG بعلامة مائية خفيفة ومشاركة واتساب',
    ],
    standardLimits: [
      'عدد محدود من الإبداعات المحفوظة في الحساب',
      'بدون استوديو كارتا التلقائي أو حزمة المناسبة الكاملة',
      'بدون طباعة منزلية متعددة البطاقات أو توليد 200+ ضيف',
    ],
    proFeatures: [
      'استوديو كارتا بالعاجي والذهبي الشامبانيا والرمادي: بدون تعديل يدوي، 4 إلى 6 تصاميم جاهزة تلقائياً',
      'جميع اللوحات (65+)، التأثيرات المعدنية (ذهب، فضة، روز جولد، برونز، نحاس، شامبين) والتدرجات',
      'تناغم لوني تلقائي واستخراج ألوان الشعار والصور والمفضلة',
      'مساعد الكتابة (رسمي، دافئ، عائلي) بالعربية والفرنسية والإنجليزية وثنائي اللغة',
      'حزمة مناسبة كاملة ZIP (للطباعة، مربع، 9:16، شكر، تذكرة مرقمة)',
      'دعوة متحركة (ظرف بألوانك مع موسيقى اختيارية) وفيديو 9:16',
      'توليد تلقائي لـ 200+ ضيف من Excel/CSV بألوان لكل مجموعة وPDF للطباعة',
      'ملف طباعة احترافي 300 DPI + طباعة منزلية A4 / US Letter + شهادة ودليل الطباعة',
      'حفظ غير محدود ومزامنة عبر الأجهزة وإعادة التصميم لتاريخ جديد بنقرة واحدة',
    ],
  },
};
