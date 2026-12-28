import type {
  DesignElement,
  DesignPalette,
  FormatKey,
  LuxuryStyleId,
  OccasionType,
  UiLanguage,
} from '../types/karta.ts';

export interface LuxuryStyleSpec {
  id: LuxuryStyleId;
  label: Record<UiLanguage, string>;
  subtitle: Record<UiLanguage, string>;
  badge: string;
  recommendedTitleFont: DesignElement['fontFamily'];
  recommendedBodyFont: DesignElement['fontFamily'];
  signaturePalette: DesignPalette;
}

export const LUXURY_STYLES: LuxuryStyleSpec[] = [
  {
    id: 'none',
    label: { fr: 'Classique épuré', en: 'Classic Clean', ar: 'كلاسيكي بسيط' },
    subtitle: {
      fr: 'Filets géométriques ou doubles dorures minimalistes.',
      en: 'Minimalist hairlines or double gold frame.',
      ar: 'إطارات ذهبية رفيعة وبسيطة.',
    },
    badge: 'Standard',
    recommendedTitleFont: 'Playfair Display',
    recommendedBodyFont: 'Plus Jakarta Sans',
    signaturePalette: {
      id: 'lux_classic_ivory',
      name: 'Ivoire & Or',
      family: 'jaunes_or',
      moods: ['luxe'],
      background: '#FAF6EC',
      accent: '#A8761A',
      textPrimary: '#261D0D',
      textSecondary: '#695736',
      borderColor: '#A8761A',
      ornamentColor: '#A8761A',
      stubColor: '#A8761A',
      borderStyle: 'double-gold',
      luxuryStyle: 'none',
      metallicFoil: 'gold',
      tier: 'standard',
    },
  },
  {
    id: 'embossed_rose',
    label: { fr: 'Relief Roses Ivoire', en: 'Embossed Rose Relief', ar: 'ورد بارز عاجي' },
    subtitle: {
      fr: 'Roses et feuillages sculptés ton sur ton façon gaufrage 3D.',
      en: 'Sculpted blind-embossed corner roses & rococo relief frame.',
      ar: 'ورود وزخارف بارزة بتأثير الطباعة الغائرة.',
    },
    badge: 'Gaufrage 3D',
    recommendedTitleFont: 'Great Vibes',
    recommendedBodyFont: 'Cormorant Garamond',
    signaturePalette: {
      id: 'haute_embossed_rose_ivory',
      name: 'Ivoire Relief & Champagne',
      family: 'noirs_blancs_cremes',
      moods: ['romantique', 'luxe'],
      occasions: ['mariage', 'fiancailles', 'bapteme'],
      background: '#F4EDE1',
      accent: '#A98A57',
      textPrimary: '#5D4B34',
      textSecondary: '#86735A',
      borderColor: '#D6C8B2',
      ornamentColor: '#EDE4D6',
      stubColor: '#A98A57',
      borderStyle: 'double-gold',
      luxuryStyle: 'embossed_rose',
      metallicFoil: 'champagne',
      tier: 'standard',
    },
  },
  {
    id: 'satin_bow_pearl',
    label: { fr: 'Ruban Satin & Perle', en: 'Satin Bow & Pearl', ar: 'شريط ساتان ولؤلؤ' },
    subtitle: {
      fr: 'Noeud champagne satiné, broche nacrée, feuillages et roses.',
      en: 'Champagne satin bow, oval pearl brooch, eucalyptus & blush roses.',
      ar: 'فيونكة ساتان شامبين وبروش لؤلؤي وزهور ناعمة.',
    },
    badge: 'Couture',
    recommendedTitleFont: 'Cormorant Garamond',
    recommendedBodyFont: 'Cormorant Garamond',
    signaturePalette: {
      id: 'haute_satin_bow_pearl',
      name: 'Perle & Satin Champagne',
      family: 'pastels',
      moods: ['romantique', 'luxe'],
      occasions: ['mariage', 'fiancailles', 'baby_shower', 'bapteme'],
      background: '#FDF4EC',
      accent: '#A78447',
      textPrimary: '#47251D',
      textSecondary: '#735046',
      borderColor: '#C9A461',
      ornamentColor: '#E5CFA8',
      stubColor: '#B89457',
      borderStyle: 'double-gold',
      luxuryStyle: 'satin_bow_pearl',
      metallicFoil: 'champagne',
      tier: 'standard',
    },
  },
  {
    id: 'wax_seal_ribbon',
    label: { fr: 'Sceau de Cire & Ruban', en: 'Wax Seal & Ribbon', ar: 'ختم شمع وشريط حرير' },
    subtitle: {
      fr: 'Bandeau de soie plissé et sceau en cire 3D aux initiales.',
      en: 'Pleated silk belly-band ribbon with monogrammed 3D wax seal.',
      ar: 'شريط حريري وختم شمع بارز بالأحرف الأولى.',
    },
    badge: 'Sceau 3D',
    recommendedTitleFont: 'Cormorant Garamond',
    recommendedBodyFont: 'Cormorant Garamond',
    signaturePalette: {
      id: 'haute_wax_burgundy',
      name: 'Ivoire & Sceau Bordeaux',
      family: 'rouges_bordeaux',
      moods: ['luxe', 'royal', 'minimaliste'],
      occasions: ['mariage', 'gala', 'fiancailles', 'diplome'],
      background: '#FBF9F4',
      accent: '#6F1426',
      textPrimary: '#4E111E',
      textSecondary: '#7A4750',
      borderColor: '#CBB8A0',
      ornamentColor: '#6F1426',
      stubColor: '#6F1426',
      borderStyle: 'minimal-hairline',
      luxuryStyle: 'wax_seal_ribbon',
      metallicFoil: 'none',
      tier: 'standard',
    },
  },
  {
    id: 'bronze_split_rings',
    label: { fr: 'Bronze Satin & Alliances', en: 'Bronze Ribbon & Rings', ar: 'برونز ذهبي وخواتم' },
    subtitle: {
      fr: 'Carte bicolore bronze arabesque, ruban vertical et alliances or.',
      en: 'Two-tone metallic bronze damask & ivory card with vertical bow & rings.',
      ar: 'بطاقة برونزية ذهبية منقسمة مع شريط رأسي وخواتم ذهبية.',
    },
    badge: 'Prestige',
    recommendedTitleFont: 'Great Vibes',
    recommendedBodyFont: 'Plus Jakarta Sans',
    signaturePalette: {
      id: 'haute_bronze_rings',
      name: 'Bronze Doré & Ivoire',
      family: 'jaunes_or',
      moods: ['royal', 'luxe'],
      occasions: ['mariage', 'fiancailles', 'fetes_religieuses', 'anniversaire'],
      background: '#9E7334',
      accent: '#F5D675',
      textPrimary: '#FFFDF7',
      textSecondary: '#F3E5C2',
      borderColor: '#E8C56E',
      ornamentColor: '#D4B06A',
      stubColor: '#F6F1E7',
      borderStyle: 'double-gold',
      luxuryStyle: 'bronze_split_rings',
      metallicFoil: 'gold',
      gradient: { enabled: true, colors: ['#8C6126', '#B3843E', '#986B2C'], angleDeg: 135 },
      tier: 'standard',
    },
  },
  {
    id: 'floral_vintage_ticket',
    label: { fr: 'Billet Floral Vintage', en: 'Vintage Floral Ticket', ar: 'تذكرة زهور كلاسيكية' },
    subtitle: {
      fr: 'Coins échancrés, roses bordeaux, cadre or et QR code assorti.',
      en: 'Scalloped corner ticket, crimson roses, double gold frame & tinted QR.',
      ar: 'تذكرة بحواف مزخرفة وورود عنابية ورمز QR متناسق.',
    },
    badge: 'Ticket Luxe',
    recommendedTitleFont: 'Great Vibes',
    recommendedBodyFont: 'Cormorant Garamond',
    signaturePalette: {
      id: 'haute_floral_ticket',
      name: 'Roses Bordeaux & Crème',
      family: 'rouges_bordeaux',
      moods: ['romantique', 'luxe', 'festif'],
      occasions: ['mariage', 'concert', 'soiree', 'gala', 'spectacle'],
      background: '#FCF4E6',
      accent: '#631020',
      textPrimary: '#4C0D19',
      textSecondary: '#7A434B',
      borderColor: '#C99D4A',
      ornamentColor: '#8B152B',
      stubColor: '#EEDDBB',
      borderStyle: 'double-gold',
      luxuryStyle: 'floral_vintage_ticket',
      metallicFoil: 'gold',
      tier: 'standard',
    },
  },
  {
    id: 'royal_cathedral',
    label: { fr: 'Cathédrale Royale Or', en: 'Royal Cathedral Crest', ar: 'قصر ملكي ذهبي' },
    subtitle: {
      fr: 'Arche filigrane, couronne dorée, éclat velours et sceau royal.',
      en: 'Ornate filigree cathedral arch, jewel crown, velvet glow & monogram seal.',
      ar: 'قوس ملكي مزخرف بالذهب وتاج فاخر وختم بالأحرف الأولى.',
    },
    badge: 'Signature',
    recommendedTitleFont: 'Great Vibes',
    recommendedBodyFont: 'Cormorant Garamond',
    signaturePalette: {
      id: 'haute_royal_emerald',
      name: 'Émeraude Cathédrale & Or',
      family: 'verts',
      moods: ['royal', 'luxe'],
      occasions: ['mariage', 'gala', 'fetes_religieuses', 'fin_annee'],
      background: '#0A3125',
      accent: '#E9C46A',
      textPrimary: '#FCF7EC',
      textSecondary: '#CFE0D7',
      borderColor: '#E4BD63',
      ornamentColor: '#E9C46A',
      stubColor: '#E4BD63',
      borderStyle: 'double-gold',
      luxuryStyle: 'royal_cathedral',
      metallicFoil: 'gold',
      gradient: { enabled: true, colors: ['#062119', '#0E3F30', '#07281E'], angleDeg: 145 },
      tier: 'standard',
    },
  },
  {
    id: 'art_deco_gatsby',
    label: { fr: 'Art Déco Gatsby', en: 'Art Deco Gatsby', ar: 'آرت ديكو غاتسبي' },
    subtitle: {
      fr: 'Rayons soleil dorés, angles géométriques étagés & éventail.',
      en: 'Sunburst geometric fan rays, stepped gold corners & chevron crest.',
      ar: 'أشعة هندسية ذهبية وزوايا متدرجة فاخرة.',
    },
    badge: 'Années Folles',
    recommendedTitleFont: 'Cormorant Garamond',
    recommendedBodyFont: 'Plus Jakarta Sans',
    signaturePalette: {
      id: 'haute_art_deco_midnight',
      name: 'Nuit Gatsby & Champagne',
      family: 'turquoises_bleus',
      moods: ['luxe', 'royal', 'festif'],
      occasions: ['fin_annee', 'gala', 'anniversaire', 'soiree'],
      background: '#0F1A2E',
      accent: '#E8C574',
      textPrimary: '#FCF7EA',
      textSecondary: '#C4CEE0',
      borderColor: '#DFB85C',
      ornamentColor: '#E8C574',
      stubColor: '#DFB85C',
      borderStyle: 'geometric-motif',
      luxuryStyle: 'art_deco_gatsby',
      metallicFoil: 'champagne',
      gradient: { enabled: true, colors: ['#0A1221', '#162642', '#0B1526'], angleDeg: 150 },
      tier: 'standard',
    },
  },
  {
    id: 'botanical_olive_arch',
    label: { fr: 'Couronne Olivier & Or', en: 'Olive Wreath Arch', ar: 'إكليل الزيتون والذهب' },
    subtitle: {
      fr: 'Arche fine, rameaux d’olivier, baies nacrées & nœud doré.',
      en: 'Delicate arch, olive & laurel branches, pearl buds & gold ribbon.',
      ar: 'قوس ناعم مع أغصان الزيتون وحبات اللؤلؤ الذهبية.',
    },
    badge: 'Botanique',
    recommendedTitleFont: 'Great Vibes',
    recommendedBodyFont: 'Cormorant Garamond',
    signaturePalette: {
      id: 'haute_olive_linen',
      name: 'Lin Sauge & Olivier',
      family: 'verts',
      moods: ['nature', 'romantique', 'minimaliste'],
      occasions: ['bapteme', 'baby_shower', 'fiancailles', 'mariage'],
      background: '#F8F5EE',
      accent: '#4F6950',
      textPrimary: '#243025',
      textSecondary: '#5D6E5E',
      borderColor: '#C2A66B',
      ornamentColor: '#5B7658',
      stubColor: '#C2A66B',
      borderStyle: 'festive-arch',
      luxuryStyle: 'botanical_olive_arch',
      metallicFoil: 'champagne',
      tier: 'standard',
    },
  },
  {
    id: 'velvet_ribbon_pass',
    label: { fr: 'Billet Velours & Sceau', en: 'Velvet Pass Ticket', ar: 'تذكرة مخمل وختم' },
    subtitle: {
      fr: 'Pass concert/gala velours, rivets laiton, faisceau & souche QR.',
      en: 'Collector velvet pass with brass rivets, spotlight glow & QR stub.',
      ar: 'تذكرة مخملية فاخرة بمسامير نحاسية ورمز QR.',
    },
    badge: 'Pass VIP',
    recommendedTitleFont: 'Bricolage Grotesque',
    recommendedBodyFont: 'Plus Jakarta Sans',
    signaturePalette: {
      id: 'haute_velvet_plum',
      name: 'Prune Velours & Or',
      family: 'violets_lavande',
      moods: ['festif', 'luxe', 'royal'],
      occasions: ['concert', 'soiree', 'spectacle', 'gala'],
      background: '#2B1329',
      accent: '#E9C46A',
      textPrimary: '#FDF6FB',
      textSecondary: '#DEC7DB',
      borderColor: '#DFB65D',
      ornamentColor: '#E9C46A',
      stubColor: '#DFB65D',
      borderStyle: 'ticket-perforated',
      luxuryStyle: 'velvet_ribbon_pass',
      metallicFoil: 'gold',
      gradient: { enabled: true, colors: ['#1D0C1C', '#3A1937', '#210F20'], angleDeg: 135 },
      tier: 'standard',
    },
  },
  {
    id: 'imperial_medallion',
    label: { fr: 'Médaillon Impérial', en: 'Imperial Medallion', ar: 'ميدالية إمبراطورية' },
    subtitle: {
      fr: 'Cadre perlé, arabesques d’angle, médaillon soleil & ruban bas.',
      en: 'Beaded pearl frame, baroque corners, sunburst seal & ribbon banner.',
      ar: 'إطار لؤلؤي وزخارف ملكية وميدالية شمسية بالأحرف الأولى.',
    },
    badge: 'Impérial',
    recommendedTitleFont: 'Cormorant Garamond',
    recommendedBodyFont: 'Cormorant Garamond',
    signaturePalette: {
      id: 'haute_imperial_sapphire',
      name: 'Saphir Impérial & Or',
      family: 'turquoises_bleus',
      moods: ['royal', 'luxe'],
      occasions: ['mariage', 'fetes_religieuses', 'diplome', 'gala'],
      background: '#112548',
      accent: '#ECC872',
      textPrimary: '#FAF7F0',
      textSecondary: '#C8D4E8',
      borderColor: '#DFB85C',
      ornamentColor: '#ECC872',
      stubColor: '#DFB85C',
      borderStyle: 'double-gold',
      luxuryStyle: 'imperial_medallion',
      metallicFoil: 'gold',
      gradient: { enabled: true, colors: ['#0B1A33', '#193566', '#0D1E3A'], angleDeg: 145 },
      tier: 'standard',
    },
  },
];

export const LUXURY_STYLE_MAP: Record<LuxuryStyleId, LuxuryStyleSpec> = LUXURY_STYLES.reduce(
  (acc, item) => {
    acc[item.id] = item;
    return acc;
  },
  {} as Record<LuxuryStyleId, LuxuryStyleSpec>
);

export const HAUTE_SHOWCASE_ITEMS: Array<{
  id: string;
  title: string;
  subtitle: string;
  styleId: LuxuryStyleId;
  occasion: OccasionType;
  formatKey: FormatKey;
  type: 'invitation' | 'ticket';
  names: string;
  kicker: string;
  date: string;
  venue: string;
  dressCode?: string;
  palette: DesignPalette;
}> = [
  {
    id: 'hs_royal_cathedral',
    title: 'Cathédrale Émeraude Or',
    subtitle: 'Arche filigrane, couronne dorée & sceau monogramme',
    styleId: 'royal_cathedral',
    occasion: 'mariage',
    formatKey: 'carre',
    type: 'invitation',
    kicker: 'Édition Prestige',
    names: 'Nadia & Mehdi',
    date: 'Ven. 18 sept. 2026 · 19h30',
    venue: 'Palais Émeraude · Dîner de Gala',
    dressCode: 'Tenue de Gala / Or',
    palette: LUXURY_STYLE_MAP.royal_cathedral.signaturePalette,
  },
  {
    id: 'hs_art_deco',
    title: 'Art Déco Gatsby',
    subtitle: 'Rayons éventail champagne & angles étagés',
    styleId: 'art_deco_gatsby',
    occasion: 'fin_annee',
    formatKey: 'a5',
    type: 'invitation',
    kicker: 'Soirée d’Exception',
    names: 'Réveillon 2027',
    date: 'Jeu. 31 déc. 2026 · 20h30',
    venue: 'Grand Pavillon · Black Tie',
    palette: LUXURY_STYLE_MAP.art_deco_gatsby.signaturePalette,
  },
  {
    id: 'hs_imperial_medallion',
    title: 'Médaillon Impérial',
    subtitle: 'Cadre perlé, arabesques & ruban royal saphir',
    styleId: 'imperial_medallion',
    occasion: 'gala',
    formatKey: 'a5',
    type: 'invitation',
    kicker: 'Gala & Honneur',
    names: 'Inès & Sofiane',
    date: 'Sam. 21 nov. 2026 · 19h00',
    venue: 'Salon Cristal · Remise de Prix',
    palette: LUXURY_STYLE_MAP.imperial_medallion.signaturePalette,
  },
  {
    id: 'hs_olive_arch',
    title: 'Couronne Olivier & Or',
    subtitle: 'Arche botanique, feuilles d’olivier & baies nacrées',
    styleId: 'botanical_olive_arch',
    occasion: 'bapteme',
    formatKey: 'a5',
    type: 'invitation',
    kicker: 'Célébration Familiale',
    names: 'Baptême de Maya',
    date: 'Dim. 5 avril 2026 · 11h00',
    venue: 'Maison des Cèdres · Jardin',
    palette: LUXURY_STYLE_MAP.botanical_olive_arch.signaturePalette,
  },
  {
    id: 'hs_wax_burgundy',
    title: 'Sceau de Cire Bordeaux',
    subtitle: 'Bandeau soie bordeaux & cachet 3D aux initiales',
    styleId: 'wax_seal_ribbon',
    occasion: 'mariage',
    formatKey: 'a5',
    type: 'invitation',
    kicker: 'Le plaisir de votre présence',
    names: 'Élise & David',
    date: 'Sam. 12 juin 2027 · 16h30',
    venue: 'Le Manoir des Cèdres',
    dressCode: 'Bordeaux & Ivoire',
    palette: LUXURY_STYLE_MAP.wax_seal_ribbon.signaturePalette,
  },
  {
    id: 'hs_embossed_rose',
    title: 'Relief Roses Ivoire',
    subtitle: 'Gaufrage botanique 3D ton sur ton sur coton',
    styleId: 'embossed_rose',
    occasion: 'mariage',
    formatKey: 'a5',
    type: 'invitation',
    kicker: 'Rejoignez-nous pour célébrer',
    names: 'Amina & Thomas',
    date: 'Sam. 20 déc. 2026 · 17h00',
    venue: 'Domaine des Oliviers',
    palette: LUXURY_STYLE_MAP.embossed_rose.signaturePalette,
  },
  {
    id: 'hs_satin_bow',
    title: 'Nœud Satin & Perle',
    subtitle: 'Broche nacrée, roses poudrées & cadre or',
    styleId: 'satin_bow_pearl',
    occasion: 'fiancailles',
    formatKey: 'a5',
    type: 'invitation',
    kicker: 'D’un cœur joyeux',
    names: 'Clara & Karim',
    date: 'Sam. 30 janv. 2027 · 16h00',
    venue: 'Conservatoire du Jardin',
    dressCode: 'Tenue chic & champagne',
    palette: LUXURY_STYLE_MAP.satin_bow_pearl.signaturePalette,
  },
  {
    id: 'hs_wax_terracotta',
    title: 'Sceau Terracotta & Lin',
    subtitle: 'Cachet cire terre cuite & minimalisme chaud',
    styleId: 'wax_seal_ribbon',
    occasion: 'fiancailles',
    formatKey: 'carre',
    type: 'invitation',
    kicker: 'Fiançailles',
    names: 'Salma & Yassine',
    date: 'Dim. 6 sept. 2026 · 16h00',
    venue: 'Villa du Soleil · Réception',
    palette: {
      id: 'haute_wax_terracotta',
      name: 'Lin & Sceau Terracotta',
      family: 'oranges_terracotta',
      moods: ['romantique', 'nature'],
      background: '#FAF5EC',
      accent: '#A9492C',
      textPrimary: '#3D1E13',
      textSecondary: '#734B3C',
      borderColor: '#D6B89D',
      ornamentColor: '#A9492C',
      stubColor: '#A9492C',
      borderStyle: 'minimal-hairline',
      luxuryStyle: 'wax_seal_ribbon',
      metallicFoil: 'copper',
      tier: 'standard',
    },
  },
  {
    id: 'hs_bronze_split',
    title: 'Bronze Satin & Alliances',
    subtitle: 'Carte poche ID bicolore, ruban & anneaux or',
    styleId: 'bronze_split_rings',
    occasion: 'mariage',
    formatKey: 'carte_identite',
    type: 'invitation',
    kicker: 'Invitation',
    names: 'Joanitha & Judicaël',
    date: 'Sam. 22 nov. 2026 · 10h00',
    venue: 'Résidence St Roger · Réception',
    palette: LUXURY_STYLE_MAP.bronze_split_rings.signaturePalette,
  },
  {
    id: 'hs_floral_ticket',
    title: 'Billet Floral Vintage',
    subtitle: 'Coins échancrés, roses bordeaux & QR coordonné',
    styleId: 'floral_vintage_ticket',
    occasion: 'mariage',
    formatKey: 'ticket_souche',
    type: 'ticket',
    kicker: 'Vous êtes invité à',
    names: 'Annabel & Jason',
    date: 'Sam. 16 août · 2026',
    venue: 'The Grand Ballroom',
    palette: LUXURY_STYLE_MAP.floral_vintage_ticket.signaturePalette,
  },
  {
    id: 'hs_velvet_pass',
    title: 'Pass Velours & Laiton',
    subtitle: 'Ticket collector concert/gala, projecteur & QR Pro',
    styleId: 'velvet_ribbon_pass',
    occasion: 'concert',
    formatKey: 'ticket_souche',
    type: 'ticket',
    kicker: 'Pass VIP · Concert Live',
    names: 'Nuit Acoustique',
    date: 'Sam. 22 août 2026 · 19h30',
    venue: 'Théâtre des Arts · Grande Scène',
    palette: LUXURY_STYLE_MAP.velvet_ribbon_pass.signaturePalette,
  },
];

export function extractEventMonogram(rawText: string): string {
  const cleaned = (rawText || '').trim();
  if (!cleaned) return 'K&S';
  // Match couple names joined by &, et, and, ou /
  const pairMatch = cleaned.split(/\s*(?:&|\/|\bet\b|\band\b|\bو\b)\s*/i).filter(Boolean);
  if (pairMatch.length >= 2) {
    const a = pairMatch[0].trim().charAt(0).toUpperCase();
    const b = pairMatch[1].trim().charAt(0).toUpperCase();
    if (a && b) return `${a}&${b}`;
  }
  const words = cleaned.split(/\s+/).filter((w) => /[A-Za-zÀ-ÿ0-9\u0600-\u06FF]/.test(w));
  if (words.length >= 2) {
    return `${words[0][0].toUpperCase()}${words[1][0].toUpperCase()}`;
  }
  return cleaned.slice(0, 2).toUpperCase();
}

export function isLightHex(hex: string): boolean {
  const m = (hex || '#ffffff').replace('#', '');
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m.padEnd(6, 'f');
  const r = parseInt(full.slice(0, 2), 16) || 255;
  const g = parseInt(full.slice(2, 4), 16) || 255;
  const b = parseInt(full.slice(4, 6), 16) || 255;
  return (r * 299 + g * 587 + b * 114) / 1000 > 158;
}

export function shiftHexBrightness(hex: string, delta: number): string {
  const m = (hex || '#888888').replace('#', '');
  const full = m.length === 3 ? m.split('').map((c) => c + c).join('') : m.padEnd(6, '0').slice(0, 6);
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  const r = clamp((parseInt(full.slice(0, 2), 16) || 0) + delta);
  const g = clamp((parseInt(full.slice(2, 4), 16) || 0) + delta);
  const b = clamp((parseInt(full.slice(4, 6), 16) || 0) + delta);
  return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
}
