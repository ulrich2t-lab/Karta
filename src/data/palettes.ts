import type {
  DesignPalette,
  MetallicFoilId,
  OccasionType,
  PaletteFamily,
  PaletteMood,
  UiLanguage,
} from '../types/karta.ts';

export const PALETTE_FAMILY_LABELS: Record<PaletteFamily, Record<UiLanguage, string>> = {
  rouges_bordeaux: { fr: 'Rouges & Bordeaux', en: 'Reds & Burgundy', ar: 'الأحمر والعنابي' },
  roses_fuchsias: { fr: 'Roses & Fuchsias', en: 'Pinks & Fuchsias', ar: 'الوردي والفوشيا' },
  oranges_terracotta: { fr: 'Oranges & Terracotta', en: 'Oranges & Terracotta', ar: 'البرتقالي والطيني' },
  jaunes_or: { fr: 'Jaunes & Or', en: 'Yellows & Gold', ar: 'الأصفر والذهبي' },
  verts: { fr: 'Verts', en: 'Greens', ar: 'الأخضر' },
  turquoises_bleus: { fr: 'Turquoises & Bleus', en: 'Teals & Blues', ar: 'الأزرق والتركواز' },
  violets_lavande: { fr: 'Violets & Lavande', en: 'Purples & Lavender', ar: 'البنفسجي واللافندر' },
  bruns_chocolat: { fr: 'Bruns & Chocolat', en: 'Browns & Chocolate', ar: 'البني والشوكولاتة' },
  noirs_blancs_cremes: { fr: 'Noirs, Blancs & Crèmes', en: 'Blacks, Whites & Creams', ar: 'الأسود والأبيض والكريمي' },
  neutres: { fr: 'Neutres', en: 'Neutrals', ar: 'المحايدة' },
  pastels: { fr: 'Pastels', en: 'Pastels', ar: 'الباستيل' },
  couleurs_vives: { fr: 'Couleurs vives', en: 'Vivid Colors', ar: 'الألوان الزاهية' },
  tons_terre: { fr: 'Tons terre', en: 'Earth Tones', ar: 'ألوان الأرض' },
  tons_bijoux: { fr: 'Tons bijoux', en: 'Jewel Tones', ar: 'ألوان الجواهر' },
};

export const PALETTE_MOOD_LABELS: Record<PaletteMood, Record<UiLanguage, string>> = {
  romantique: { fr: 'Romantique', en: 'Romantic', ar: 'رومانسي' },
  royal: { fr: 'Royal', en: 'Royal', ar: 'ملكي' },
  tropical: { fr: 'Tropical', en: 'Tropical', ar: 'استوائي' },
  minimaliste: { fr: 'Minimaliste', en: 'Minimalist', ar: 'بسيط' },
  festif: { fr: 'Festif', en: 'Festive', ar: 'احتفالي' },
  nature: { fr: 'Nature', en: 'Nature', ar: 'طبيعي' },
  luxe: { fr: 'Luxe', en: 'Luxury', ar: 'فاخر' },
  enfantin: { fr: 'Enfantin', en: 'Playful', ar: 'طفولي' },
};

export interface MetallicFoilSpec {
  id: MetallicFoilId;
  label: Record<UiLanguage, string>;
  stops: [string, string, string];
  solidFallback: string;
}

export const METALLIC_FOILS: MetallicFoilSpec[] = [
  {
    id: 'none',
    label: { fr: 'Mat (sans métal)', en: 'Matte (no foil)', ar: 'مطفي' },
    stops: ['#B89352', '#B89352', '#B89352'],
    solidFallback: '#B89352',
  },
  {
    id: 'gold',
    label: { fr: 'Or classique', en: 'Classic Gold', ar: 'ذهبي كلاسيكي' },
    stops: ['#BF8B2E', '#F7DE8A', '#A8741E'],
    solidFallback: '#D9A441',
  },
  {
    id: 'silver',
    label: { fr: 'Argent poli', en: 'Polished Silver', ar: 'فضي مصقول' },
    stops: ['#8A919C', '#E8ECF2', '#6C737E'],
    solidFallback: '#B8C0CC',
  },
  {
    id: 'rose_gold',
    label: { fr: 'Or rose', en: 'Rose Gold', ar: 'ذهب وردي' },
    stops: ['#B86D62', '#F2CEC4', '#9E544A'],
    solidFallback: '#D89A8E',
  },
  {
    id: 'bronze',
    label: { fr: 'Bronze antique', en: 'Antique Bronze', ar: 'برونز عتيق' },
    stops: ['#7A5230', '#C9986B', '#5E3D22'],
    solidFallback: '#9E6E45',
  },
  {
    id: 'copper',
    label: { fr: 'Cuivre chaud', en: 'Warm Copper', ar: 'نحاسي دافئ' },
    stops: ['#9E4B2F', '#E29E7A', '#80381E'],
    solidFallback: '#BF6C47',
  },
  {
    id: 'champagne',
    label: { fr: 'Champagne doux', en: 'Soft Champagne', ar: 'شامبين ناعم' },
    stops: ['#B8A482', '#F5EBD4', '#9F8A68'],
    solidFallback: '#D7C5A3',
  },
];

export const GRADIENT_PRESETS: Array<{
  id: string;
  label: string;
  colors: string[];
  angleDeg: number;
}> = [
  { id: 'nuit_or', label: 'Nuit & Or', colors: ['#0B0A0F', '#1F1B26', '#2D2418'], angleDeg: 145 },
  { id: 'aurore_rose', label: 'Aurore rosée', colors: ['#FFF5F3', '#FBE2DE', '#F4D5C7'], angleDeg: 135 },
  { id: 'lagon_profond', label: 'Lagon profond', colors: ['#0A2E36', '#0E5B63', '#147A80'], angleDeg: 160 },
  { id: 'coucher_soleil', label: 'Coucher de soleil', colors: ['#7C2D12', '#C2410C', '#D97706'], angleDeg: 135 },
  { id: 'emeraude_velours', label: 'Émeraude velours', colors: ['#06241B', '#0B3E2E', '#135742'], angleDeg: 145 },
  { id: 'ivoire_champagne', label: 'Ivoire champagne', colors: ['#FAF6EE', '#F1E7D5', '#E8DAC1'], angleDeg: 150 },
  { id: 'prunelle_royale', label: 'Prunelle royale', colors: ['#220D33', '#3E1A5B', '#5A2478'], angleDeg: 140 },
  { id: 'bordeaux_noir', label: 'Bordeaux noir', colors: ['#1A060B', '#4A0E1D', '#6E182B'], angleDeg: 145 },
];

type PaletteSeed = [
  id: string,
  name: string,
  family: PaletteFamily,
  moods: PaletteMood[],
  background: string,
  accent: string,
  textPrimary: string,
  textSecondary: string,
  borderStyle: DesignPalette['borderStyle'],
  motif: NonNullable<DesignPalette['motif']>,
  tier: 'standard' | 'pro',
  foil?: MetallicFoilId,
  occasions?: OccasionType[],
  gradientColors?: string[]
];

const SEEDS: PaletteSeed[] = [
  // 1. Rouges & Bordeaux (5)
  ['bordeaux_or', 'Bordeaux impérial', 'rouges_bordeaux', ['royal', 'luxe'], '#3B0A16', '#DFB664', '#FDF4E5', '#E3C8B2', 'double-gold', 'crest', 'standard', 'gold', ['mariage', 'gala']],
  ['velours_rubis', 'Velours rubis', 'rouges_bordeaux', ['romantique', 'luxe'], '#5C1124', '#F3D1A0', '#FFF7F2', '#E5C4C0', 'festive-arch', 'filigree', 'standard', 'champagne', ['mariage', 'fiancailles']],
  ['carmin_ivoire', 'Carmin sur ivoire', 'rouges_bordeaux', ['romantique', 'festif'], '#FCF7F3', '#9B1B30', '#380C15', '#733D47', 'minimal-hairline', 'botanical-arch', 'pro', 'none', ['mariage', 'anniversaire']],
  ['grenat_nuit', 'Grenat nocturne', 'rouges_bordeaux', ['luxe', 'royal'], '#1E060C', '#E09F87', '#FCEEEA', '#CFAEA7', 'double-gold', 'velvet-marquee', 'pro', 'rose_gold', ['gala', 'spectacle'], ['#1A060B', '#4A0E1D']],
  ['cerise_eclat', 'Cerise fête', 'rouges_bordeaux', ['festif'], '#7A0E24', '#FFD166', '#FFF9F0', '#F2C9BE', 'festive-arch', 'festival-burst', 'pro', 'gold', ['fin_annee', 'concert']],

  // 2. Roses & Fuchsias (5)
  ['rose_poudre', 'Rose poudré', 'roses_fuchsias', ['romantique', 'minimaliste'], '#FDF5F6', '#B76E79', '#3D2329', '#755058', 'minimal-hairline', 'botanical-arch', 'standard', 'rose_gold', ['fiancailles', 'baby_shower']],
  ['blush_champagne', 'Blush & Champagne', 'roses_fuchsias', ['romantique', 'luxe'], '#FAF0EE', '#C28A78', '#33201E', '#6B4F4B', 'double-gold', 'filigree', 'standard', 'champagne', ['mariage', 'fiancailles']],
  ['fuchsia_soiree', 'Fuchsia de soirée', 'roses_fuchsias', ['festif', 'tropical'], '#4A0D32', '#F7A8CE', '#FFF3F9', '#E6B8D0', 'ticket-perforated', 'stage-spotlight', 'pro', 'silver', ['soiree', 'anniversaire']],
  ['peony_douce', 'Pivoine douce', 'roses_fuchsias', ['romantique', 'nature'], '#FFF8FA', '#C44569', '#2E1621', '#70475A', 'festive-arch', 'botanical-arch', 'pro', 'none', ['mariage', 'bapteme']],
  ['magenta_scene', 'Magenta scène', 'roses_fuchsias', ['festif', 'luxe'], '#2A0822', '#FF66B2', '#FFF5FA', '#E5B4CE', 'geometric-motif', 'stage-spotlight', 'pro', 'rose_gold', ['concert', 'spectacle'], ['#26061F', '#5E1349']],

  // 3. Oranges & Terracotta (5)
  ['terracotta_soleil', 'Terracotta solaire', 'oranges_terracotta', ['nature', 'festif'], '#FBF2EB', '#B84A27', '#2E1810', '#6E4234', 'geometric-motif', 'botanical-arch', 'standard', 'copper', ['anniversaire', 'fetes_religieuses']],
  ['ambre_cuivre', 'Ambre & cuivre', 'oranges_terracotta', ['luxe', 'royal'], '#2F150B', '#E59F67', '#FFF5EB', '#DFBE9F', 'double-gold', 'crest', 'standard', 'copper', ['gala', 'fetes_religieuses']],
  ['abricot_doux', 'Abricot pastel', 'oranges_terracotta', ['romantique', 'enfantin'], '#FFF6EE', '#D97B48', '#3B2314', '#7A543E', 'minimal-hairline', 'filigree', 'pro', 'none', ['baby_shower', 'bapteme']],
  ['safran_epice', 'Safran épicé', 'oranges_terracotta', ['festif', 'tropical'], '#591F0B', '#F5B841', '#FFF8EA', '#E8CE9C', 'festive-arch', 'festival-burst', 'pro', 'gold', ['fetes_religieuses', 'fin_annee'], ['#4C1A09', '#9A3412']],
  ['corail_vivant', 'Corail vibrant', 'oranges_terracotta', ['tropical', 'festif'], '#FFF4F0', '#E85D3F', '#2E1510', '#73453B', 'festive-arch', 'festival-burst', 'pro', 'none', ['soiree', 'anniversaire']],

  // 4. Jaunes & Or (5)
  ['or_imperial', 'Or impérial', 'jaunes_or', ['royal', 'luxe'], '#FAF6EC', '#A8761A', '#261D0D', '#695736', 'double-gold', 'crest', 'standard', 'gold', ['mariage', 'fetes_religieuses']],
  ['miel_dore', 'Miel doré', 'jaunes_or', ['festif', 'romantique'], '#FFF9E8', '#C68B17', '#33240B', '#735B30', 'festive-arch', 'filigree', 'standard', 'gold', ['fetes_religieuses', 'anniversaire']],
  ['champagne_prestige', 'Champagne prestige', 'jaunes_or', ['luxe', 'minimaliste'], '#F7F2E7', '#9F8453', '#242018', '#635B4C', 'minimal-hairline', 'minimal-frame', 'pro', 'champagne', ['mariage', 'gala']],
  ['soleil_safran', 'Soleil safran', 'jaunes_or', ['festif', 'tropical'], '#2B2007', '#F6C945', '#FFFBE8', '#E5D59E', 'geometric-motif', 'festival-burst', 'pro', 'gold', ['concert', 'fin_annee'], ['#211805', '#4D370A']],
  ['citron_doux', 'Citron doux', 'jaunes_or', ['nature', 'enfantin'], '#FEFCF0', '#B59B14', '#2C280C', '#696236', 'minimal-hairline', 'botanical-arch', 'pro', 'none', ['baby_shower', 'anniversaire']],

  // 5. Verts (5)
  ['emeraude_or', 'Émeraude & Or', 'verts', ['royal', 'luxe'], '#083326', '#E4BE6A', '#F6F1E5', '#C2D4CB', 'double-gold', 'crest', 'standard', 'gold', ['mariage', 'fetes_religieuses']],
  ['sauge_ivoire', 'Sauge & ivoire', 'verts', ['nature', 'minimaliste'], '#F6F8F4', '#4B6B52', '#1C291F', '#4E6352', 'minimal-hairline', 'botanical-arch', 'standard', 'none', ['mariage', 'bapteme']],
  ['foret_profonde', 'Forêt profonde', 'verts', ['nature', 'luxe'], '#0F2B1D', '#D2B377', '#F4F7F4', '#B7C9BD', 'double-gold', 'botanical-arch', 'pro', 'champagne', ['fin_annee', 'gala'], ['#0A2116', '#17422D']],
  ['olive_soleil', 'Olive & lin', 'verts', ['nature', 'minimaliste'], '#F7F6EE', '#636B36', '#252915', '#5C6140', 'minimal-hairline', 'botanical-arch', 'pro', 'bronze', ['mariage', 'fiancailles']],
  ['menthe_fraiche', 'Menthe fraîche', 'verts', ['tropical', 'enfantin'], '#F2FAF7', '#1E7F6B', '#0E2E27', '#3E6E64', 'festive-arch', 'minimal-frame', 'pro', 'silver', ['baby_shower', 'anniversaire']],

  // 6. Turquoises & Bleus (6)
  ['bleu_nuit_or', 'Bleu nuit & Or', 'turquoises_bleus', ['royal', 'luxe'], '#0E1B3B', '#E5C06E', '#F5F7FC', '#B9C4DC', 'double-gold', 'crest', 'standard', 'gold', ['gala', 'diplome']],
  ['cobalt_scene', 'Cobalt scène', 'turquoises_bleus', ['festif', 'luxe'], '#102460', '#70E1F5', '#F4F8FF', '#B8CCF0', 'ticket-perforated', 'stage-spotlight', 'standard', 'silver', ['concert', 'soiree']],
  ['lagon_turquoise', 'Lagon turquoise', 'turquoises_bleus', ['tropical', 'festif'], '#0A3B42', '#7CE8D6', '#F0FAF9', '#B2D8D2', 'geometric-motif', 'festival-burst', 'pro', 'silver', ['soiree', 'anniversaire'], ['#082E34', '#0F5961']],
  ['azur_porcelaine', 'Azur porcelaine', 'turquoises_bleus', ['romantique', 'minimaliste'], '#F4F8FC', '#1D4E89', '#10233D', '#4A6485', 'minimal-hairline', 'filigree', 'pro', 'silver', ['bapteme', 'mariage']],
  ['celadon_ciel', 'Céladon céleste', 'turquoises_bleus', ['minimaliste', 'enfantin'], '#F1F7FA', '#3B7EA1', '#142B38', '#4F6C7C', 'minimal-hairline', 'minimal-frame', 'pro', 'none', ['baby_shower', 'bapteme']],
  ['indigo_royal', 'Indigo royal', 'turquoises_bleus', ['royal', 'festif'], '#1C1652', '#F0C66B', '#F7F6FF', '#C2BFE0', 'geometric-motif', 'crest', 'pro', 'gold', ['fetes_religieuses', 'fin_annee'], ['#151042', '#2E237A']],

  // 7. Violets & Lavande (5)
  ['prune_or', 'Prune & Or', 'violets_lavande', ['royal', 'luxe'], '#2A1238', '#E2BD6B', '#FAF5FD', '#D2BEDE', 'double-gold', 'crest', 'standard', 'gold', ['gala', 'spectacle']],
  ['lavande_claire', 'Lavande douce', 'violets_lavande', ['romantique', 'enfantin'], '#F8F5FC', '#6E4C9E', '#231733', '#5E4B78', 'minimal-hairline', 'botanical-arch', 'standard', 'silver', ['baby_shower', 'bapteme']],
  ['amethyste_soiree', 'Améthyste soirée', 'violets_lavande', ['luxe', 'festif'], '#3C1657', '#F2A9E2', '#FDF5FC', '#DBBFE0', 'festive-arch', 'stage-spotlight', 'pro', 'rose_gold', ['soiree', 'concert'], ['#280D3B', '#541E75']],
  ['lilas_perle', 'Lilas & perle', 'violets_lavande', ['romantique', 'minimaliste'], '#FBF8FC', '#8A63A8', '#2B1F36', '#69567A', 'minimal-hairline', 'filigree', 'pro', 'champagne', ['fiancailles', 'mariage']],
  ['aubergine_velours', 'Aubergine velours', 'violets_lavande', ['luxe', 'royal'], '#1B0E24', '#D8A28F', '#F7F2F9', '#C8B8CF', 'double-gold', 'velvet-marquee', 'pro', 'rose_gold', ['gala', 'fin_annee']],

  // 8. Bruns & Chocolat (4)
  ['chocolat_or', 'Chocolat & Or', 'bruns_chocolat', ['luxe', 'nature'], '#2E1A11', '#DFB668', '#FAF3EB', '#D4BEA8', 'double-gold', 'crest', 'standard', 'gold', ['mariage', 'fetes_religieuses']],
  ['cafe_creme', 'Café crème', 'bruns_chocolat', ['minimaliste', 'nature'], '#F7F1E8', '#6F4A32', '#26180F', '#6B5140', 'minimal-hairline', 'minimal-frame', 'standard', 'bronze', ['anniversaire', 'diplome']],
  ['cacao_cuivre', 'Cacao & cuivre', 'bruns_chocolat', ['luxe', 'royal'], '#26140D', '#DA8D63', '#FAF2EB', '#D1B3A1', 'geometric-motif', 'filigree', 'pro', 'copper', ['gala', 'soiree']],
  ['moka_lin', 'Moka & lin', 'bruns_chocolat', ['minimaliste', 'romantique'], '#F4EDE4', '#7B5E48', '#2E2219', '#6C594B', 'minimal-hairline', 'botanical-arch', 'pro', 'champagne', ['mariage', 'bapteme']],

  // 9. Noirs, Blancs & Crèmes (5)
  ['noir_or_studio', 'Noir absolu & Or', 'noirs_blancs_cremes', ['luxe', 'royal'], '#0D0C10', '#E1B556', '#FAF5E8', '#CFC6B2', 'double-gold', 'velvet-marquee', 'standard', 'gold', ['gala', 'fin_annee', 'soiree']],
  ['ivoire_encre', 'Ivoire & encre', 'noirs_blancs_cremes', ['minimaliste', 'romantique'], '#FAF8F5', '#1B1A1F', '#141317', '#5E5B63', 'minimal-hairline', 'minimal-frame', 'standard', 'none', ['mariage', 'diplome']],
  ['obsidienne_argent', 'Obsidienne & Argent', 'noirs_blancs_cremes', ['luxe', 'minimaliste'], '#101216', '#CFD6E0', '#F5F7FA', '#AEB6C2', 'minimal-hairline', 'stage-spotlight', 'pro', 'silver', ['concert', 'gala'], ['#0B0D11', '#1D212A']],
  ['craie_champagne', 'Craie & champagne', 'noirs_blancs_cremes', ['minimaliste', 'luxe'], '#F6F3EC', '#A38B62', '#1E1B16', '#615B50', 'double-gold', 'crest', 'pro', 'champagne', ['mariage', 'fiancailles']],
  ['charbon_rose_or', 'Charbon & Or rose', 'noirs_blancs_cremes', ['luxe', 'romantique'], '#19161A', '#DDA194', '#FAF3F1', '#CBB9B6', 'double-gold', 'filigree', 'pro', 'rose_gold', ['soiree', 'fin_annee']],

  // 10. Neutres (4)
  ['grege_epure', 'Grège épuré', 'neutres', ['minimaliste', 'nature'], '#F4F1EC', '#7A7167', '#26231F', '#615B53', 'minimal-hairline', 'minimal-frame', 'standard', 'none', ['mariage', 'bapteme']],
  ['taupe_chic', 'Taupe éditorial', 'neutres', ['minimaliste', 'luxe'], '#EFEAE3', '#6E5F54', '#231E1B', '#5E524A', 'minimal-hairline', 'crest', 'standard', 'bronze', ['mariage', 'diplome']],
  ['ardoise_moderne', 'Ardoise moderne', 'neutres', ['minimaliste', 'luxe'], '#20262E', '#C4CCD4', '#F4F6F8', '#B1BAC4', 'ticket-perforated', 'minimal-frame', 'pro', 'silver', ['concert', 'diplome']],
  ['sable_doux', 'Sable doux', 'neutres', ['nature', 'minimaliste'], '#F7F2E7', '#9C8360', '#2E261B', '#6B5D4A', 'minimal-hairline', 'botanical-arch', 'pro', 'champagne', ['bapteme', 'fetes_religieuses']],

  // 11. Pastels (4)
  ['peche_nuage', 'Pêche & nuage', 'pastels', ['enfantin', 'romantique'], '#FFF7F2', '#E5957D', '#3D2620', '#7D5B52', 'minimal-hairline', 'botanical-arch', 'standard', 'none', ['baby_shower', 'anniversaire']],
  ['ciel_bebe', 'Ciel de bébé', 'pastels', ['enfantin', 'minimaliste'], '#F2F7FD', '#6495C9', '#1D2F45', '#4E6B8A', 'minimal-hairline', 'minimal-frame', 'standard', 'silver', ['baby_shower', 'bapteme']],
  ['macaron_menthe', 'Macaron menthe', 'pastels', ['enfantin', 'romantique'], '#F3FAF7', '#5CA895', '#1B3630', '#4A6E65', 'festive-arch', 'filigree', 'pro', 'none', ['baby_shower', 'bapteme']],
  ['rose_cotton', 'Coton sucré', 'pastels', ['enfantin', 'festif'], '#FFF5F9', '#D97CA6', '#3B1E2B', '#7A4F63', 'festive-arch', 'festival-burst', 'pro', 'rose_gold', ['anniversaire', 'baby_shower']],

  // 12. Couleurs vives (4)
  ['festival_tropical', 'Festival tropical', 'couleurs_vives', ['festif', 'tropical'], '#141B4D', '#FFBE0B', '#FFFDF5', '#F4D89A', 'festive-arch', 'festival-burst', 'standard', 'gold', ['concert', 'anniversaire']],
  ['pop_framboise', 'Pop framboise', 'couleurs_vives', ['festif', 'tropical'], '#FFF0F5', '#E01A62', '#2B0816', '#7A304C', 'ticket-perforated', 'festival-burst', 'pro', 'none', ['soiree', 'anniversaire']],
  ['electrique_nuit', 'Électrique nuit', 'couleurs_vives', ['festif'], '#0D0B21', '#00E5C4', '#F2FFFD', '#9BE0D5', 'geometric-motif', 'stage-spotlight', 'pro', 'silver', ['concert', 'soiree'], ['#0A081A', '#1B1447']],
  ['soleil_mandarine', 'Soleil mandarine', 'couleurs_vives', ['tropical', 'festif'], '#FFF6ED', '#F25C05', '#331503', '#7A4322', 'festive-arch', 'festival-burst', 'pro', 'none', ['anniversaire', 'fin_annee']],

  // 13. Tons terre (4)
  ['argile_chaleureuse', 'Argile chaleureuse', 'tons_terre', ['nature', 'minimaliste'], '#F6ECE4', '#A65638', '#2E1810', '#6D483A', 'geometric-motif', 'botanical-arch', 'standard', 'copper', ['mariage', 'fetes_religieuses']],
  ['ocre_dore', 'Ocre doré', 'tons_terre', ['nature', 'royal'], '#F8F0E0', '#B57B27', '#2D200C', '#6F5632', 'geometric-motif', 'crest', 'pro', 'gold', ['fetes_religieuses', 'anniversaire']],
  ['mousse_ecorce', 'Mousse & écorce', 'tons_terre', ['nature', 'minimaliste'], '#F2F3EC', '#545B35', '#212415', '#555A3E', 'minimal-hairline', 'botanical-arch', 'pro', 'bronze', ['mariage', 'bapteme']],
  ['cannelle_sable', 'Cannelle & sable', 'tons_terre', ['nature', 'romantique'], '#F7EFE6', '#8C4D32', '#2B180F', '#6B493A', 'minimal-hairline', 'filigree', 'pro', 'copper', ['mariage', 'fiancailles']],

  // 14. Tons bijoux (5)
  ['saphir_imperial', 'Saphir impérial', 'tons_bijoux', ['royal', 'luxe'], '#0B1E4A', '#E2BD6B', '#F4F7FE', '#B8C6E5', 'double-gold', 'crest', 'standard', 'gold', ['gala', 'mariage'], ['#081638', '#143170']],
  ['rubis_velours', 'Rubis velours', 'tons_bijoux', ['royal', 'luxe'], '#4A0A1E', '#F0C778', '#FFF6F4', '#E3C0B8', 'double-gold', 'velvet-marquee', 'pro', 'gold', ['gala', 'spectacle'], ['#330614', '#6E102E']],
  ['emeraude_bijou', 'Émeraude bijou', 'tons_bijoux', ['royal', 'luxe'], '#062C22', '#E8C56E', '#F2FAF6', '#B2D4C6', 'double-gold', 'crest', 'pro', 'gold', ['mariage', 'fetes_religieuses'], ['#041F18', '#0C4636']],
  ['topaze_nuit', 'Topaze de nuit', 'tons_bijoux', ['luxe', 'festif'], '#0D2638', '#E5B454', '#F5F9FC', '#B6CEDF', 'geometric-motif', 'stage-spotlight', 'pro', 'gold', ['fin_annee', 'soiree'], ['#091B29', '#143B54']],
  ['jade_argent', 'Jade & argent', 'tons_bijoux', ['royal', 'nature'], '#0E3330', '#D4DDE0', '#F2FAF9', '#B2CFCC', 'minimal-hairline', 'filigree', 'pro', 'silver', ['mariage', 'gala']],
];

export const PALETTES: DesignPalette[] = SEEDS.map(
  ([
    id,
    name,
    family,
    moods,
    background,
    accent,
    textPrimary,
    textSecondary,
    borderStyle,
    motif,
    tier,
    foil = 'none',
    occasions,
    gradientColors,
  ]) => ({
    id,
    name,
    family,
    moods,
    occasions,
    background,
    accent,
    textPrimary,
    textSecondary,
    borderColor: accent,
    ornamentColor: accent,
    stubColor: accent,
    borderStyle,
    motif,
    metallicFoil: foil,
    gradient: gradientColors
      ? { enabled: true, colors: gradientColors, angleDeg: 145 }
      : undefined,
    tier,
  })
);

export const STANDARD_PALETTES = PALETTES.filter((p) => p.tier === 'standard');

export function getPaletteById(id: string | undefined): DesignPalette {
  if (!id) return PALETTES[0];
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}

export function getMetallicFoilSpec(foilId: MetallicFoilId | undefined): MetallicFoilSpec {
  return METALLIC_FOILS.find((f) => f.id === foilId) ?? METALLIC_FOILS[0];
}
