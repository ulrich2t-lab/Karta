import type { FormatKey, FormatSpec, OccasionType, StandardStyleType } from '../types/fetecarte.ts';

export const FORMAT_SPECS: Record<FormatKey, FormatSpec> = {
  a6: {
    key: 'a6',
    label: 'A6 (10,5 × 14,8 cm)',
    product: 'Invitation',
    widthCm: 10.5,
    heightCm: 14.8,
    description: 'Format carte postale chic, économique à imprimer en série',
  },
  a5: {
    key: 'a5',
    label: 'A5 (14,8 × 21 cm)',
    product: 'Invitation',
    widthCm: 14.8,
    heightCm: 21.0,
    description: 'Format prestige idéal pour mariages, galas et cérémonies',
  },
  carre: {
    key: 'carre',
    label: 'Carré (14 × 14 cm)',
    product: 'Invitation',
    widthCm: 14.0,
    heightCm: 14.0,
    description: 'Format éditorial carré, parfait aussi sur WhatsApp et Instagram',
  },
  ticket_souche: {
    key: 'ticket_souche',
    label: 'Ticket avec souche (21 × 7 cm)',
    product: 'Ticket',
    widthCm: 21.0,
    heightCm: 7.0,
    description: 'Billet imprimable détachable avec numérotation décorative de série',
  },
  ticket_compact: {
    key: 'ticket_compact',
    label: 'Ticket compact (15 × 5 cm)',
    product: 'Ticket',
    widthCm: 15.0,
    heightCm: 5.0,
    description: 'Ticket festif léger pour soirées, concerts et spectacles',
  },
  statut_vertical: {
    key: 'statut_vertical',
    label: 'Statut WhatsApp 9:16 (10,8 × 19,2 cm)',
    product: 'Numérique',
    widthCm: 10.8,
    heightCm: 19.2,
    description: 'Format plein écran conçu pour les statuts WhatsApp et stories',
  },
};

export const PRINTABLE_FORMATS: FormatSpec[] = [
  FORMAT_SPECS.a5,
  FORMAT_SPECS.a6,
  FORMAT_SPECS.carre,
  FORMAT_SPECS.ticket_souche,
  FORMAT_SPECS.ticket_compact,
];

export const OCCASION_META: Array<{
  id: OccasionType;
  label: string;
  tagline: string;
  defaultType: 'invitation' | 'ticket';
}> = [
  { id: 'mariage', label: 'Mariage', tagline: 'Faire-part royaux, dîners & henné', defaultType: 'invitation' },
  { id: 'bapteme', label: 'Baptême', tagline: 'Célébrations familiales & bénédictions', defaultType: 'invitation' },
  { id: 'anniversaire', label: 'Anniversaire', tagline: 'Soirées privées, goûters & toasts', defaultType: 'invitation' },
  { id: 'tabaski', label: 'Tabaski', tagline: 'Vœux, réceptions & grands repas', defaultType: 'invitation' },
  { id: 'fin_annee', label: 'Fêtes de fin d’année', tagline: 'Réveillons, Noël & Nouvel An', defaultType: 'invitation' },
  { id: 'concert', label: 'Concert', tagline: 'Affiches live & tickets de spectacle', defaultType: 'ticket' },
  { id: 'soiree', label: 'Soirée', tagline: 'DJ nights, lounges & invitations VIP', defaultType: 'ticket' },
  { id: 'gala', label: 'Gala', tagline: 'Dîners de prestige & remises de prix', defaultType: 'invitation' },
  { id: 'spectacle', label: 'Spectacle', tagline: 'Théâtre, humour & avant-premières', defaultType: 'ticket' },
];

export const STANDARD_STYLE_LABELS: Record<StandardStyleType, string> = {
  classique_dore: 'Classique doré',
  moderne_minimal: 'Moderne minimal',
  floral: 'Floral',
  festif_colore: 'Festif coloré',
  noir_et_or: 'Noir et or',
};
