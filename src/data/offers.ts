import type { PaymentProvider, PricingGridConfig } from '../types/fetecarte.ts';

export const DEFAULT_PRICING_GRID: PricingGridConfig = {
  proEventXof: 3500,
  proMonthlyXof: 9500,
  customServiceXof: 15000,
  printBasePerUnitXof: {
    a6: 175,
    a5: 250,
    carre: 230,
    ticket_souche: 160,
    ticket_compact: 120,
    statut_vertical: 200,
  },
  paperMultiplier: {
    mat: 1,
    brillant: 1.1,
    texture: 1.35,
    carton_epais: 1.45,
  },
  finishExtraPerUnitXof: {
    standard: 0,
    pelliculage: 45,
    dorure: 120,
    coins_arrondis: 35,
  },
  deliveryFeeXof: 1500,
};

export const PAYMENT_PROVIDERS: Array<{
  id: PaymentProvider;
  label: string;
  placeholder: string;
  hint: string;
}> = [
  {
    id: 'orange_money',
    label: 'Orange Money',
    placeholder: 'Ex : 90 12 34 56',
    hint: 'Confirmation instantanée par numéro mobile',
  },
  {
    id: 'airtel_money',
    label: 'Airtel Money',
    placeholder: 'Ex : 96 45 67 89',
    hint: 'Paiement rapide Airtel Niger / Afrique de l’Ouest',
  },
  {
    id: 'moov_money',
    label: 'Moov Money',
    placeholder: 'Ex : 98 11 22 33',
    hint: 'Validation directe Moov Flooz',
  },
  {
    id: 'nita',
    label: 'Nita Transfert',
    placeholder: 'Réf. ou numéro Nita',
    hint: 'Réseau Nita Niger',
  },
  {
    id: 'carte',
    label: 'Carte bancaire',
    placeholder: '4 derniers chiffres (ex : 4242)',
    hint: 'Visa / Mastercard',
  },
];

export const OFFER_COMPARISON = {
  standard: {
    name: 'Offre Standard',
    priceLabel: '0 FCFA · Gratuit',
    tagline: 'Idéal pour découvrir et personnaliser vous-même',
    features: [
      'Accès aux modèles standards (invitations, tickets, remerciements)',
      'Éditeur libre : textes, polices, couleurs, photos et logo',
      'Annuler et refaire illimité sur téléphone ou ordinateur',
      'Export PNG et JPG avec petit filigrane « FêteCarte »',
      'Partage direct vers WhatsApp',
    ],
    limits: [
      'Mise en page manuelle à ajuster soi-même',
      'Pas de Studio Pro automatisé ni de Pack événement ZIP',
      'Pas de production en série (200+ invités) ni d’invitation animée 9:16',
    ],
  },
  pro: {
    name: 'FêteCarte Studio (Pro)',
    priceLabel: '3 500 FCFA / événement · ou 9 500 FCFA / mois',
    tagline: 'Zéro retouche manuelle : le Studio compose tout comme une agence',
    features: [
      '4 à 6 propositions graphiques exclusives générées automatiquement (20+ compositions)',
      'Rédaction assistée (Formel, Chaleureux, Familial) en Français, Anglais, Arabe RTL ou Bilingue',
      'Pack événement complet en 1 clic (A5/A6, Carré, Statut 9:16, Remerciement, Ticket numéroté ZIP)',
      'Invitation animée (enveloppe qui s’ouvre + dorure) & export vidéo verticale 9:16',
      'Production en série jusqu’à 200+ invités (Excel/CSV -> PDF multi-pages avec repères + ZIP)',
      'Aperçu réaliste recto/verso avec papier mat, brillant ou texturé et dorure',
      'Export HD 300 DPI sans filigrane + fond perdu 3 mm + Certificat « prêt à imprimer »',
      'Bouton « Refaire pour une nouvelle date » en un clic',
    ],
    limits: [],
  },
};

export function calculatePrintPriceXof(
  grid: PricingGridConfig,
  params: {
    formatKey: keyof PricingGridConfig['printBasePerUnitXof'];
    quantity: number;
    paper: keyof PricingGridConfig['paperMultiplier'];
    finish: keyof PricingGridConfig['finishExtraPerUnitXof'];
    deliveryMode: 'retrait' | 'livraison';
  }
): number {
  const base = grid.printBasePerUnitXof[params.formatKey] ?? 200;
  const mult = grid.paperMultiplier[params.paper] ?? 1;
  const extra = grid.finishExtraPerUnitXof[params.finish] ?? 0;
  const volumeDiscount =
    params.quantity >= 200 ? 0.85 : params.quantity >= 100 ? 0.92 : 1;
  const unitPrice = Math.round((base * mult + extra) * volumeDiscount);
  const delivery = params.deliveryMode === 'livraison' ? grid.deliveryFeeXof : 0;
  return unitPrice * Math.max(10, params.quantity) + delivery;
}
