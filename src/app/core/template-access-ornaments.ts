export type AccessCornerStyle =
  | 'baroque'
  | 'botanical'
  | 'artdeco'
  | 'laurel'
  | 'celestial'
  | 'rustic'
  | 'festive'
  | 'minimal';

export type AccessFrameVariant =
  | 'envelope-flap'
  | 'velvet-curtain'
  | 'arch-royal'
  | 'botanical-frame'
  | 'watercolor-wash'
  | 'editorial-border'
  | 'glass-aura'
  | 'double-hairline';

export type AccessDividerStyle =
  | 'diamond'
  | 'floral'
  | 'artdeco'
  | 'laurel'
  | 'stars'
  | 'heart'
  | 'sunflower'
  | 'crown';

export type AccessBackdropPattern =
  | 'damask'
  | 'linen'
  | 'botanical'
  | 'constellation'
  | 'artdeco-rays'
  | 'marble'
  | 'clouds'
  | 'confetti-dots'
  | 'envelope-grid'
  | 'velvet-folds'
  | 'watercolor-blue'
  | 'sunflower-field';

export type AccessLayoutVariant =
  | 'orangery-arch'
  | 'rustic-wreath'
  | 'editorial-monograph'
  | 'story-card'
  | 'magazine-masthead'
  | 'stacked-deck'
  | 'cinematic-aurora'
  | 'parisian-couture'
  | 'nuptial-envelope'
  | 'quince-rose-arch'
  | 'academic-diploma'
  | 'festive-pass'
  | 'celestial-arch'
  | 'modern-minimal-pass'
  | 'pearl-villa'
  | 'opera-marquee'
  | 'tuscan-villa'
  | 'floral-garden'
  | 'sapphire-watercolor'
  | 'imperial-velvet';

export interface TemplateAccessVisualEnhancement {
  layoutVariant: AccessLayoutVariant;
  cornerStyle: AccessCornerStyle;
  frameVariant: AccessFrameVariant;
  dividerStyle: AccessDividerStyle;
  backdropPattern: AccessBackdropPattern;
  ambientGlowColor: string;
  secondaryGlowColor: string;
  footerLabel: string;
  isDark: boolean;
  /** Optional real template background image or repeating SVG pattern */
  bgImageUrl?: string;
  bgImageMode?: 'cover' | 'tile';
  bgTileSize?: string;
  /** Atmospheric overlay over the background image so card contrast is always crisp */
  bgOverlayGradient?: string;
  /** Optional real decorative assets framing the viewport or card */
  sideLeftAssetUrl?: string;
  sideRightAssetUrl?: string;
  topAssetUrl?: string;
  topAssetStyle?: 'medallion' | 'crown' | 'banner' | 'key';
  cornerAssetUrl?: string;
  dividerAssetUrl?: string;
  /** Optional calligraphic / editorial flourish above the main title */
  scriptAccentText?: string;
  scriptFont?: string;
  /** Optional top editorial masthead metadata (for magazine / monograph / deck / pass) */
  mastheadLeft?: string;
  mastheadRight?: string;
}

export const TEMPLATE_VISUAL_ENHANCEMENTS: Record<string, TemplateAccessVisualEnhancement> = {
  'envelope-cards': {
    layoutVariant: 'nuptial-envelope',
    cornerStyle: 'laurel',
    frameVariant: 'envelope-flap',
    dividerStyle: 'diamond',
    backdropPattern: 'envelope-grid',
    ambientGlowColor: 'rgba(197, 155, 108, 0.28)',
    secondaryGlowColor: 'rgba(180, 130, 80, 0.16)',
    footerLabel: 'SOBRE DIGITAL PRIVADO · EDICIÓN DE AUTOR',
    isDark: false,
    scriptAccentText: 'Invitación Especial',
    scriptFont: "'Great Vibes', cursive"
  },
  // #3 Clásica Editorial Vertical
  'classic-vertical': {
    layoutVariant: 'editorial-monograph',
    cornerStyle: 'minimal',
    frameVariant: 'editorial-border',
    dividerStyle: 'laurel',
    backdropPattern: 'marble',
    ambientGlowColor: 'rgba(197, 155, 108, 0.22)',
    secondaryGlowColor: 'rgba(220, 198, 162, 0.18)',
    footerLabel: 'ÉDITION CLASSIQUE · MONOGRAFÍA NUPCIAL',
    isDark: false,
    mastheadLeft: 'N° 01 · ÉDITION PRIVÉE',
    mastheadRight: 'ACCÈS RÉSERVÉ'
  },
  'modern-minimal': {
    layoutVariant: 'modern-minimal-pass',
    cornerStyle: 'artdeco',
    frameVariant: 'glass-aura',
    dividerStyle: 'diamond',
    backdropPattern: 'constellation',
    ambientGlowColor: 'rgba(56, 189, 248, 0.24)',
    secondaryGlowColor: 'rgba(99, 102, 241, 0.16)',
    footerLabel: 'GALLERY EDITION · ACCESO PRIVADO',
    isDark: true,
    mastheadLeft: 'VIP PASS',
    mastheadRight: 'PRIVATE ACCESS'
  },
  // #4 Boda Mobile-First (Story Vertical — crema cálido #faf7f2 + champagne #c59b6c)
  'boda-mobile-first': {
    layoutVariant: 'story-card',
    cornerStyle: 'minimal',
    frameVariant: 'double-hairline',
    dividerStyle: 'heart',
    backdropPattern: 'linen',
    ambientGlowColor: 'rgba(197, 155, 108, 0.26)',
    secondaryGlowColor: 'rgba(212, 175, 55, 0.16)',
    footerLabel: 'STORY VERTICAL · PASE PERSONAL',
    isDark: false,
    scriptAccentText: 'Nuestra Historia',
    scriptFont: "'Great Vibes', cursive"
  },
  // #5 Boda Desktop-First (Revista Editorial — alabastro claro #fcfaf6 + tinta negra #1c1b1a + oro #a77c38)
  'boda-desktop-first': {
    layoutVariant: 'magazine-masthead',
    cornerStyle: 'minimal',
    frameVariant: 'editorial-border',
    dividerStyle: 'diamond',
    backdropPattern: 'linen',
    ambientGlowColor: 'rgba(167, 124, 56, 0.18)',
    secondaryGlowColor: 'rgba(197, 155, 108, 0.14)',
    footerLabel: 'REVISTA EDITORIAL · ACCESO DE INVITADOS',
    isDark: false,
    mastheadLeft: 'REVISTA NUPCIAL',
    mastheadRight: 'LISTA OFICIAL'
  },
  // #6 Boda Cards Lateral (App Deck — crema #faf7f2 + oro #a77c38 + mazo de tarjetas)
  'boda-cards-lateral': {
    layoutVariant: 'stacked-deck',
    cornerStyle: 'minimal',
    frameVariant: 'double-hairline',
    dividerStyle: 'diamond',
    backdropPattern: 'envelope-grid',
    ambientGlowColor: 'rgba(197, 155, 108, 0.24)',
    secondaryGlowColor: 'rgba(167, 124, 56, 0.15)',
    footerLabel: 'DECK INTERACTIVO · DESLIZA TU PASE',
    isDark: false,
    mastheadLeft: 'CARD 01 / ACCESO',
    mastheadRight: 'INVITADO VIP'
  },
  // #7 Boda Creativa Premium (Obsidiana nocturna #0b090f + aurora ámbar/violeta + champagne #dfba87)
  'boda-creativa-premium': {
    layoutVariant: 'cinematic-aurora',
    cornerStyle: 'artdeco',
    frameVariant: 'arch-royal',
    dividerStyle: 'artdeco',
    backdropPattern: 'artdeco-rays',
    ambientGlowColor: 'rgba(122, 80, 38, 0.42)',
    secondaryGlowColor: 'rgba(84, 45, 104, 0.42)',
    footerLabel: 'ROYAL CINEMATIC · CHAMPAGNE GLOW',
    isDark: true,
    mastheadLeft: 'GALA NOCTURNA',
    mastheadRight: 'VIP PASS'
  },
  // #8 La Maison Dorée (Haute Couture Parisina — crema #fbf9f5 + oro #b58952 + rosas reales + monograma)
  'maison-dore': {
    layoutVariant: 'parisian-couture',
    cornerStyle: 'baroque',
    frameVariant: 'arch-royal',
    dividerStyle: 'floral',
    backdropPattern: 'linen',
    ambientGlowColor: 'rgba(181, 137, 82, 0.24)',
    secondaryGlowColor: 'rgba(242, 236, 226, 0.35)',
    footerLabel: 'LA MAISON DORÉE · HAUTE COUTURE PARIS',
    isDark: false,
    bgImageUrl: 'assets/templates/maison-dore/hero-desktop-16x9.jpg',
    bgImageMode: 'cover',
    bgOverlayGradient: 'linear-gradient(180deg, rgba(251, 249, 245, 0.88) 0%, rgba(247, 243, 236, 0.84) 55%, rgba(242, 236, 226, 0.92) 100%)',
    sideLeftAssetUrl: 'assets/templates/maison-dore/roses-top-left-D0RRxzlV.png',
    sideRightAssetUrl: 'assets/templates/maison-dore/roses-bottom-right-C-Wj2fia.png',
    topAssetUrl: 'assets/templates/maison-dore/monogram-Dd4GSvtc.png',
    topAssetStyle: 'medallion',
    dividerAssetUrl: 'assets/templates/maison-dore/floral-divider-DJovYoL0.png'
  },
  // #9 Temática Boda (Alabastro #faf8f5 + espresso #2c2421 + oro champagne #c59b6c)
  'template-boda': {
    layoutVariant: 'nuptial-envelope',
    cornerStyle: 'botanical',
    frameVariant: 'envelope-flap',
    dividerStyle: 'floral',
    backdropPattern: 'botanical',
    ambientGlowColor: 'rgba(197, 155, 108, 0.26)',
    secondaryGlowColor: 'rgba(236, 218, 194, 0.24)',
    footerLabel: 'CELEBRACIÓN NUPCIAL · PASE RESERVADO',
    isDark: false,
    scriptAccentText: 'Nuestra Boda',
    scriptFont: "'Great Vibes', cursive"
  },
  // #10 Temática XV Años (Rubor #fff0f5 + ciruela #1f1424 + oro rosa #b76e79)
  'template-xv': {
    layoutVariant: 'quince-rose-arch',
    cornerStyle: 'baroque',
    frameVariant: 'arch-royal',
    dividerStyle: 'crown',
    backdropPattern: 'damask',
    ambientGlowColor: 'rgba(183, 110, 121, 0.30)',
    secondaryGlowColor: 'rgba(255, 224, 235, 0.45)',
    footerLabel: 'MIS XV AÑOS · NOCHE DE ENSUEÑO',
    isDark: false,
    scriptAccentText: 'Mis XV Años',
    scriptFont: "'Great Vibes', cursive"
  },
  // #11 Temática Graduación (Azul Oxford #0a192f + oro académico #d97706)
  'template-graduacion': {
    layoutVariant: 'academic-diploma',
    cornerStyle: 'laurel',
    frameVariant: 'editorial-border',
    dividerStyle: 'laurel',
    backdropPattern: 'artdeco-rays',
    ambientGlowColor: 'rgba(217, 119, 6, 0.28)',
    secondaryGlowColor: 'rgba(30, 58, 138, 0.32)',
    footerLabel: 'CLASE DE HONOR · CEREMONIA DE GRADUACIÓN',
    isDark: true,
    mastheadLeft: 'HONOR ROLL',
    mastheadRight: 'PROMOCIÓN OFICIAL'
  },
  // #12 Temática Cumpleaños (Fiesta nocturna vibrante #0b0f19 + rosa #ec4899 + ámbar #f59e0b)
  'template-cumpleanos': {
    layoutVariant: 'festive-pass',
    cornerStyle: 'festive',
    frameVariant: 'glass-aura',
    dividerStyle: 'stars',
    backdropPattern: 'confetti-dots',
    ambientGlowColor: 'rgba(236, 72, 153, 0.32)',
    secondaryGlowColor: 'rgba(245, 158, 11, 0.26)',
    footerLabel: 'VIP PARTY PASS · ACCESO DE INVITADO',
    isDark: true,
    scriptAccentText: '¡A Celebrar!',
    scriptFont: "'Pacifico', cursive",
    mastheadLeft: 'ADMIT ONE',
    mastheadRight: 'VIP PARTY'
  },
  // #13 Temática Bautizo (Cielo acuarela #f0f9ff + azul cielo #0284c7 + oro #d4af37)
  'template-bautizo': {
    layoutVariant: 'celestial-arch',
    cornerStyle: 'celestial',
    frameVariant: 'watercolor-wash',
    dividerStyle: 'stars',
    backdropPattern: 'clouds',
    ambientGlowColor: 'rgba(56, 189, 248, 0.28)',
    secondaryGlowColor: 'rgba(212, 175, 55, 0.18)',
    footerLabel: 'BENDICIÓN Y GRACIA · INVITACIÓN FAMILIAR',
    isDark: false,
    scriptAccentText: 'Con Bendición',
    scriptFont: "'Alex Brush', cursive"
  },
  // #14 Temática General / Otro (Slate minimalista #f8fafc + esmeralda #047857 + Syne)
  'template-otro': {
    layoutVariant: 'modern-minimal-pass',
    cornerStyle: 'minimal',
    frameVariant: 'double-hairline',
    dividerStyle: 'diamond',
    backdropPattern: 'linen',
    ambientGlowColor: 'rgba(4, 120, 87, 0.18)',
    secondaryGlowColor: 'rgba(15, 23, 42, 0.10)',
    footerLabel: 'EVENTO PRIVADO · ACCESO PERSONALIZADO',
    isDark: false,
    mastheadLeft: 'PASS · 01',
    mastheadRight: 'LISTA PRIVADA'
  },
  // #15 Villa Perlè (Marfil perlado #fbf9f5 + carbón #3b3633 + champagne #c8aa6e + assets reales)
  'boda-villa-perle': {
    layoutVariant: 'pearl-villa',
    cornerStyle: 'botanical',
    frameVariant: 'watercolor-wash',
    dividerStyle: 'laurel',
    backdropPattern: 'linen',
    ambientGlowColor: 'rgba(216, 195, 165, 0.34)',
    secondaryGlowColor: 'rgba(200, 170, 110, 0.22)',
    footerLabel: 'VILLA PERLÈ · ATELIER DE LUZ',
    isDark: false,
    bgImageUrl: 'assets/boda-villa-perle/hero-end-frame.webp',
    bgImageMode: 'cover',
    bgOverlayGradient: 'linear-gradient(180deg, rgba(251, 249, 245, 0.86) 0%, rgba(247, 242, 234, 0.80) 50%, rgba(242, 234, 222, 0.90) 100%)',
    dividerAssetUrl: 'assets/boda-villa-perle/pearl-divider.png',
    scriptAccentText: 'Villa Perlè',
    scriptFont: "'Cormorant Garamond', serif"
  },
  // #16 Gran Teatro (Terciopelo carmesí #1a0307 + oro teatro #d4af37 + telones y candelabro reales)
  'boda-teatro': {
    layoutVariant: 'opera-marquee',
    cornerStyle: 'baroque',
    frameVariant: 'velvet-curtain',
    dividerStyle: 'crown',
    backdropPattern: 'velvet-folds',
    ambientGlowColor: 'rgba(212, 175, 55, 0.34)',
    secondaryGlowColor: 'rgba(138, 18, 32, 0.42)',
    footerLabel: 'GRAN TEATRO · PALCO RESERVADO',
    isDark: true,
    bgImageUrl: 'assets/boda-teatro/curtain-closed.jpg',
    bgImageMode: 'cover',
    bgOverlayGradient: 'radial-gradient(ellipse at 50% 35%, rgba(36, 4, 10, 0.56) 0%, rgba(16, 1, 4, 0.86) 100%)',
    sideLeftAssetUrl: 'assets/boda-teatro/curtain-side-left.png',
    sideRightAssetUrl: 'assets/boda-teatro/curtain-side-right.png',
    topAssetUrl: 'assets/boda-teatro/ornament-chandelier.png',
    topAssetStyle: 'crown',
    mastheadLeft: 'FUNCIÓN DE GALA',
    mastheadRight: 'PALCO VIP'
  },
  // #17 Eleganza Italiana (Lino italiano #fcfaf7 + oro toscano #d29a43 + terracota #b96041 + olivo y llave reales)
  'boda-eleganza': {
    layoutVariant: 'tuscan-villa',
    cornerStyle: 'botanical',
    frameVariant: 'editorial-border',
    dividerStyle: 'laurel',
    backdropPattern: 'linen',
    ambientGlowColor: 'rgba(210, 154, 67, 0.24)',
    secondaryGlowColor: 'rgba(185, 96, 65, 0.16)',
    footerLabel: 'ELEGANZA ITALIANA · LAGO DI COMO',
    isDark: false,
    bgImageUrl: 'assets/boda-eleganza/hero-desktop-16x9.jpg',
    bgImageMode: 'cover',
    bgOverlayGradient: 'linear-gradient(180deg, rgba(252, 250, 247, 0.88) 0%, rgba(250, 245, 238, 0.82) 50%, rgba(246, 239, 228, 0.92) 100%)',
    topAssetUrl: 'assets/boda-eleganza/key-tassel.png',
    topAssetStyle: 'key',
    cornerAssetUrl: 'assets/boda-eleganza/ornament-olive-corner.png'
  },
  // #18 Romance Floral (Rubor pétalo #faf5f5 + rosa antiguo #d47a83 + flores reales)
  'boda-rosas': {
    layoutVariant: 'floral-garden',
    cornerStyle: 'botanical',
    frameVariant: 'botanical-frame',
    dividerStyle: 'floral',
    backdropPattern: 'botanical',
    ambientGlowColor: 'rgba(212, 122, 131, 0.28)',
    secondaryGlowColor: 'rgba(251, 207, 232, 0.30)',
    footerLabel: 'ROMANCE FLORAL · JARDÍN DE ROSAS',
    isDark: false,
    bgImageUrl: 'assets/boda-rosas/hero-desktop-16x9.jpg',
    bgImageMode: 'cover',
    bgOverlayGradient: 'linear-gradient(180deg, rgba(250, 245, 245, 0.88) 0%, rgba(252, 243, 244, 0.83) 50%, rgba(248, 235, 237, 0.92) 100%)',
    sideLeftAssetUrl: 'assets/boda-rosas/floral-border-left.png',
    sideRightAssetUrl: 'assets/boda-rosas/floral-border-right.png',
    cornerAssetUrl: 'assets/boda-rosas/floral-corner.png',
    dividerAssetUrl: 'assets/boda-rosas/floral-divider.png',
    scriptAccentText: 'Romance Floral',
    scriptFont: "'Pinyon Script', cursive"
  },
  // #2 Elegancia Rústica / Girasoles (Crema cálido #fdfaf4 + dorado girasol #e6a117 + olivo #5d7148 + corona real)
  'boda-girasoles': {
    layoutVariant: 'rustic-wreath',
    cornerStyle: 'rustic',
    frameVariant: 'botanical-frame',
    dividerStyle: 'sunflower',
    backdropPattern: 'sunflower-field',
    ambientGlowColor: 'rgba(230, 161, 23, 0.26)',
    secondaryGlowColor: 'rgba(93, 113, 72, 0.20)',
    footerLabel: 'ELEGANCIA RÚSTICA · CAMPO DE GIRASOLES',
    isDark: false,
    bgImageUrl: 'assets/boda-girasoles/portada-girasoles-bg.jpg',
    bgImageMode: 'cover',
    bgOverlayGradient: 'linear-gradient(180deg, rgba(253, 250, 244, 0.84) 0%, rgba(252, 247, 236, 0.78) 50%, rgba(247, 238, 220, 0.90) 100%)',
    sideLeftAssetUrl: 'assets/boda-girasoles/girasol-rama-lateral.png',
    sideRightAssetUrl: 'assets/boda-girasoles/girasol-rama-lateral.png',
    topAssetUrl: 'assets/boda-girasoles/flores-girasoles-corona.png',
    topAssetStyle: 'crown'
  },
  // #19 Navy Blue & Gold (Zafiro #071426 + oro #dfb76c + acuarela y flores navy reales)
  'boda-navy-blue': {
    layoutVariant: 'sapphire-watercolor',
    cornerStyle: 'celestial',
    frameVariant: 'watercolor-wash',
    dividerStyle: 'floral',
    backdropPattern: 'watercolor-blue',
    ambientGlowColor: 'rgba(223, 183, 108, 0.28)',
    secondaryGlowColor: 'rgba(30, 58, 138, 0.36)',
    footerLabel: 'NAVY BLUE & GOLD · NOCHE DE ZAFIRO',
    isDark: true,
    bgImageUrl: 'assets/boda-navy-blue/watercolor-navy-bg.jpg',
    bgImageMode: 'cover',
    bgOverlayGradient: 'radial-gradient(ellipse at 50% 35%, rgba(7, 20, 38, 0.56) 0%, rgba(5, 14, 28, 0.86) 100%)',
    sideLeftAssetUrl: 'assets/boda-navy-blue/flor-navy-1.webp',
    sideRightAssetUrl: 'assets/boda-navy-blue/flor-navy-2.webp',
    dividerAssetUrl: 'assets/boda-navy-blue/flores-divisor-gold.png'
  },
  // #20 Mis XV Borgoña Real (Terciopelo borgoña #2e050b + oro imperial #dfba47 + terciopelo y rosas reales)
  'xv-burgundy': {
    layoutVariant: 'imperial-velvet',
    cornerStyle: 'baroque',
    frameVariant: 'arch-royal',
    dividerStyle: 'crown',
    backdropPattern: 'damask',
    ambientGlowColor: 'rgba(223, 186, 71, 0.34)',
    secondaryGlowColor: 'rgba(128, 18, 38, 0.45)',
    footerLabel: 'MIS XV BORGOÑA REAL · CORONA IMPERIAL',
    isDark: true,
    bgImageUrl: 'assets/templates/xv-burgundy/velvet-bg.jpg',
    bgImageMode: 'cover',
    bgOverlayGradient: 'radial-gradient(ellipse at 50% 35%, rgba(59, 6, 13, 0.62) 0%, rgba(30, 3, 8, 0.88) 100%)',
    sideLeftAssetUrl: 'assets/templates/xv-burgundy/burgundy-side-1.png',
    sideRightAssetUrl: 'assets/templates/xv-burgundy/burgundy-side-2.png',
    scriptAccentText: 'Mis XV Años',
    scriptFont: "'Great Vibes', cursive"
  },
  // #1 Jardín Imperial (Alabastro #f7f3eb + patrón real orangery + ciprés #1d3528 + oro #b68b3a)
  'boda-jardin-imperial': {
    layoutVariant: 'orangery-arch',
    cornerStyle: 'botanical',
    frameVariant: 'botanical-frame',
    dividerStyle: 'laurel',
    backdropPattern: 'botanical',
    ambientGlowColor: 'rgba(182, 139, 58, 0.26)',
    secondaryGlowColor: 'rgba(29, 53, 40, 0.22)',
    footerLabel: 'JARDÍN IMPERIAL · L’ORANGERIE BOTÁNICA',
    isDark: false,
    bgImageUrl: 'assets/boda-jardin-imperial/orangery-bg-pattern.svg',
    bgImageMode: 'tile',
    bgTileSize: '180px 180px',
    bgOverlayGradient: 'radial-gradient(ellipse at 50% 25%, rgba(252, 250, 245, 0.42) 0%, rgba(247, 243, 235, 0.68) 100%)',
    topAssetUrl: 'assets/boda-jardin-imperial/crest-orangery.svg',
    topAssetStyle: 'medallion',
    dividerAssetUrl: 'assets/boda-jardin-imperial/divider-olive-gold.svg'
  }
};

export function getTemplateVisualEnhancement(templateId: string): TemplateAccessVisualEnhancement {
  return TEMPLATE_VISUAL_ENHANCEMENTS[templateId] || TEMPLATE_VISUAL_ENHANCEMENTS['envelope-cards'];
}

export function getCornerOrnamentSvg(style: AccessCornerStyle, color: string): string {
  const c = color || '#c59b6c';
  switch (style) {
    case 'baroque':
      return `<svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 66V16C4 9.373 9.373 4 16 4H66" stroke="${c}" stroke-width="1.4" stroke-linecap="round"/>
        <path d="M10 56V18C10 13.582 13.582 10 18 10H56" stroke="${c}" stroke-width="0.9" stroke-opacity="0.65"/>
        <path d="M16 16C24 16 28 12 32 8C28 14 26 20 26 26C20 26 14 28 8 32C12 28 16 24 16 16Z" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="1.1"/>
        <path d="M14 38C18 35 22 36 22 40C22 43 19 45 16 44" stroke="${c}" stroke-width="1" stroke-linecap="round"/>
        <path d="M38 14C35 18 36 22 40 22C43 22 45 19 44 16" stroke="${c}" stroke-width="1" stroke-linecap="round"/>
        <circle cx="16" cy="16" r="2.2" fill="${c}"/>
        <circle cx="48" cy="10" r="1.4" fill="${c}" fill-opacity="0.75"/>
        <circle cx="10" cy="48" r="1.4" fill="${c}" fill-opacity="0.75"/>
      </svg>`;

    case 'botanical':
      return `<svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6 64C6 34 18 14 64 6" stroke="${c}" stroke-width="1.2" stroke-linecap="round" stroke-opacity="0.8"/>
        <path d="M16 32C22 28 28 29 30 34C24 36 18 36 16 32Z" fill="${c}" fill-opacity="0.24" stroke="${c}" stroke-width="1"/>
        <path d="M32 16C28 22 29 28 34 30C36 24 36 18 32 16Z" fill="${c}" fill-opacity="0.24" stroke="${c}" stroke-width="1"/>
        <path d="M10 46C15 44 19 46 20 50C15 51 12 50 10 46Z" fill="${c}" fill-opacity="0.2" stroke="${c}" stroke-width="0.9"/>
        <path d="M46 10C44 15 46 19 50 20C51 15 50 12 46 10Z" fill="${c}" fill-opacity="0.2" stroke="${c}" stroke-width="0.9"/>
        <circle cx="19" cy="19" r="4" fill="${c}" fill-opacity="0.18" stroke="${c}" stroke-width="1"/>
        <circle cx="19" cy="19" r="1.6" fill="${c}"/>
        <circle cx="40" cy="12" r="1.3" fill="${c}" fill-opacity="0.7"/>
        <circle cx="12" cy="40" r="1.3" fill="${c}" fill-opacity="0.7"/>
      </svg>`;

    case 'artdeco':
      return `<svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M4 66V4H66" stroke="${c}" stroke-width="1.5"/>
        <path d="M11 54V11H54" stroke="${c}" stroke-width="1" stroke-opacity="0.75"/>
        <path d="M18 38V18H38" stroke="${c}" stroke-width="0.9" stroke-opacity="0.55"/>
        <path d="M4 4L26 26" stroke="${c}" stroke-width="1" stroke-opacity="0.6"/>
        <path d="M4 18L18 4" stroke="${c}" stroke-width="1" stroke-opacity="0.6"/>
        <polygon points="18,12 24,18 18,24 12,18" fill="${c}" fill-opacity="0.28" stroke="${c}" stroke-width="1"/>
        <circle cx="18" cy="18" r="1.8" fill="${c}"/>
      </svg>`;

    case 'laurel':
      return `<svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6 64V14C6 9.582 9.582 6 14 6H64" stroke="${c}" stroke-width="1.3"/>
        <path d="M12 56V16C12 13.79 13.79 12 16 12H56" stroke="${c}" stroke-width="0.8" stroke-dasharray="3 3" stroke-opacity="0.7"/>
        <ellipse cx="22" cy="16" rx="5" ry="2.4" transform="rotate(-20 22 16)" fill="${c}" fill-opacity="0.28" stroke="${c}" stroke-width="0.9"/>
        <ellipse cx="16" cy="22" rx="5" ry="2.4" transform="rotate(-70 16 22)" fill="${c}" fill-opacity="0.28" stroke="${c}" stroke-width="0.9"/>
        <ellipse cx="33" cy="14" rx="4.5" ry="2" transform="rotate(-10 33 14)" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="0.8"/>
        <ellipse cx="14" cy="33" rx="4.5" ry="2" transform="rotate(-80 14 33)" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="0.8"/>
        <circle cx="13" cy="13" r="2" fill="${c}"/>
      </svg>`;

    case 'celestial':
      return `<svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6 62V16C6 10.477 10.477 6 16 6H62" stroke="${c}" stroke-width="1.1" stroke-opacity="0.75"/>
        <path d="M12 46C12 24 24 12 46 12" stroke="${c}" stroke-width="0.85" stroke-dasharray="2 3" stroke-opacity="0.65"/>
        <path d="M22 12L23.6 17.4L29 19L23.6 20.6L22 26L20.4 20.6L15 19L20.4 17.4L22 12Z" fill="${c}" fill-opacity="0.85"/>
        <path d="M38 11L38.9 13.8L41.8 14.7L38.9 15.6L38 18.4L37.1 15.6L34.2 14.7L37.1 13.8L38 11Z" fill="${c}" fill-opacity="0.6"/>
        <path d="M14 35L14.9 37.8L17.8 38.7L14.9 39.6L14 42.4L13.1 39.6L10.2 38.7L13.1 37.8L14 35Z" fill="${c}" fill-opacity="0.6"/>
        <circle cx="52" cy="11" r="1.4" fill="${c}" fill-opacity="0.5"/>
        <circle cx="11" cy="52" r="1.4" fill="${c}" fill-opacity="0.5"/>
      </svg>`;

    case 'rustic':
      return `<svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6 64C7 38 16 18 64 6" stroke="${c}" stroke-width="1.3" stroke-linecap="round"/>
        <circle cx="20" cy="20" r="6" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="1.1"/>
        <circle cx="20" cy="20" r="2.6" fill="${c}"/>
        <path d="M20 10V13M20 27V30M10 20H13M27 20H30M13 13L15.5 15.5M24.5 24.5L27 27M27 13L24.5 15.5M15.5 24.5L13 27" stroke="${c}" stroke-width="1.1" stroke-linecap="round"/>
        <path d="M34 15C38 12 43 13 45 16C40 18 36 18 34 15Z" fill="${c}" fill-opacity="0.25" stroke="${c}" stroke-width="0.9"/>
        <path d="M15 34C12 38 13 43 16 45C18 40 18 36 15 34Z" fill="${c}" fill-opacity="0.25" stroke="${c}" stroke-width="0.9"/>
      </svg>`;

    case 'festive':
      return `<svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6 56V14C6 9.582 9.582 6 14 6H56" stroke="${c}" stroke-width="1.2" stroke-opacity="0.8"/>
        <path d="M20 12L21.5 16.5L26 18L21.5 19.5L20 24L18.5 19.5L14 18L18.5 16.5L20 12Z" fill="${c}"/>
        <circle cx="34" cy="14" r="2.5" fill="${c}" fill-opacity="0.35"/>
        <circle cx="14" cy="34" r="2.5" fill="${c}" fill-opacity="0.35"/>
        <circle cx="44" cy="12" r="1.5" fill="${c}" fill-opacity="0.7"/>
        <circle cx="12" cy="44" r="1.5" fill="${c}" fill-opacity="0.7"/>
        <path d="M28 24C32 22 36 24 38 20" stroke="${c}" stroke-width="1" stroke-linecap="round" stroke-opacity="0.65"/>
      </svg>`;

    case 'minimal':
    default:
      return `<svg viewBox="0 0 72 72" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M6 48V6H48" stroke="${c}" stroke-width="1.3" stroke-opacity="0.85"/>
        <path d="M14 28V14H28" stroke="${c}" stroke-width="0.85" stroke-opacity="0.5"/>
        <polygon points="14,10 18,14 14,18 10,14" fill="${c}" fill-opacity="0.65"/>
      </svg>`;
  }
}

export function getDividerFlourishSvg(style: AccessDividerStyle, color: string): string {
  const c = color || '#c59b6c';
  switch (style) {
    case 'floral':
      return `<svg viewBox="0 0 280 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M16 12H114" stroke="${c}" stroke-width="0.9" stroke-opacity="0.55"/>
        <path d="M166 12H264" stroke="${c}" stroke-width="0.9" stroke-opacity="0.55"/>
        <path d="M114 12C120 7 128 7 132 12C128 17 120 17 114 12Z" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="0.9"/>
        <path d="M166 12C160 7 152 7 148 12C152 17 160 17 166 12Z" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="0.9"/>
        <circle cx="140" cy="12" r="4.5" fill="${c}" fill-opacity="0.25" stroke="${c}" stroke-width="1.1"/>
        <circle cx="140" cy="12" r="1.8" fill="${c}"/>
      </svg>`;

    case 'artdeco':
      return `<svg viewBox="0 0 280 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 12H116M164 12H266" stroke="${c}" stroke-width="1" stroke-opacity="0.6"/>
        <path d="M34 9H106M174 9H246" stroke="${c}" stroke-width="0.6" stroke-opacity="0.35"/>
        <path d="M34 15H106M174 15H246" stroke="${c}" stroke-width="0.6" stroke-opacity="0.35"/>
        <polygon points="140,4 154,12 140,20 126,12" fill="${c}" fill-opacity="0.22" stroke="${c}" stroke-width="1.1"/>
        <polygon points="140,8 147,12 140,16 133,12" fill="${c}"/>
        <polygon points="118,9 123,12 118,15 113,12" fill="${c}" fill-opacity="0.7"/>
        <polygon points="162,9 167,12 162,15 157,12" fill="${c}" fill-opacity="0.7"/>
      </svg>`;

    case 'laurel':
      return `<svg viewBox="0 0 280 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M18 12H112M168 12H262" stroke="${c}" stroke-width="0.9" stroke-opacity="0.5"/>
        <ellipse cx="122" cy="10" rx="5.5" ry="2.2" transform="rotate(-18 122 10)" fill="${c}" fill-opacity="0.28" stroke="${c}" stroke-width="0.85"/>
        <ellipse cx="131" cy="13" rx="5" ry="2" transform="rotate(14 131 13)" fill="${c}" fill-opacity="0.28" stroke="${c}" stroke-width="0.85"/>
        <ellipse cx="158" cy="10" rx="5.5" ry="2.2" transform="rotate(18 158 10)" fill="${c}" fill-opacity="0.28" stroke="${c}" stroke-width="0.85"/>
        <ellipse cx="149" cy="13" rx="5" ry="2" transform="rotate(-14 149 13)" fill="${c}" fill-opacity="0.28" stroke="${c}" stroke-width="0.85"/>
        <circle cx="140" cy="12" r="2.2" fill="${c}"/>
      </svg>`;

    case 'stars':
      return `<svg viewBox="0 0 280 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M18 12H114M166 12H262" stroke="${c}" stroke-width="0.85" stroke-dasharray="3 3" stroke-opacity="0.55"/>
        <path d="M140 3L142 9.5L148.5 11.5L142 13.5L140 20L138 13.5L131.5 11.5L138 9.5L140 3Z" fill="${c}"/>
        <path d="M122 7L123 10.5L126.5 11.5L123 12.5L122 16L121 12.5L117.5 11.5L121 10.5L122 7Z" fill="${c}" fill-opacity="0.65"/>
        <path d="M158 7L159 10.5L162.5 11.5L159 12.5L158 16L157 12.5L153.5 11.5L157 10.5L158 7Z" fill="${c}" fill-opacity="0.65"/>
      </svg>`;

    case 'heart':
      return `<svg viewBox="0 0 280 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M18 12H122M158 12H262" stroke="${c}" stroke-width="0.9" stroke-opacity="0.5"/>
        <path d="M140 18.5C140 18.5 131 13.4 131 8.8C131 6.7 132.7 5.2 134.8 5.2C136.4 5.2 137.9 6.1 138.8 7.4L140 9L141.2 7.4C142.1 6.1 143.6 5.2 145.2 5.2C147.3 5.2 149 6.7 149 8.8C149 13.4 140 18.5 140 18.5Z" fill="${c}" fill-opacity="0.28" stroke="${c}" stroke-width="1.1"/>
        <circle cx="122" cy="12" r="1.5" fill="${c}" fill-opacity="0.7"/>
        <circle cx="158" cy="12" r="1.5" fill="${c}" fill-opacity="0.7"/>
      </svg>`;

    case 'sunflower':
      return `<svg viewBox="0 0 280 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M18 12H122M158 12H262" stroke="${c}" stroke-width="1" stroke-opacity="0.55"/>
        <circle cx="140" cy="12" r="6" fill="${c}" fill-opacity="0.24" stroke="${c}" stroke-width="1.1"/>
        <circle cx="140" cy="12" r="2.6" fill="${c}"/>
        <path d="M140 3V5M140 19V21M131 12H133M147 12H149" stroke="${c}" stroke-width="1.1" stroke-linecap="round"/>
      </svg>`;

    case 'crown':
      return `<svg viewBox="0 0 280 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M14 13H114M166 13H266" stroke="${c}" stroke-width="0.95" stroke-opacity="0.55"/>
        <path d="M128 17L125 8L134 12L140 5L146 12L155 8L152 17H128Z" fill="${c}" fill-opacity="0.24" stroke="${c}" stroke-width="1.1" stroke-linejoin="round"/>
        <circle cx="140" cy="4.2" r="1.3" fill="${c}"/>
        <circle cx="118" cy="13" r="1.4" fill="${c}" fill-opacity="0.75"/>
        <circle cx="162" cy="13" r="1.4" fill="${c}" fill-opacity="0.75"/>
      </svg>`;

    case 'diamond':
    default:
      return `<svg viewBox="0 0 280 24" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M18 12H124M156 12H262" stroke="${c}" stroke-width="0.9" stroke-opacity="0.55"/>
        <polygon points="140,5 147,12 140,19 133,12" fill="${c}" fill-opacity="0.24" stroke="${c}" stroke-width="1.1"/>
        <circle cx="140" cy="12" r="1.8" fill="${c}"/>
        <circle cx="124" cy="12" r="1.4" fill="${c}" fill-opacity="0.7"/>
        <circle cx="156" cy="12" r="1.4" fill="${c}" fill-opacity="0.7"/>
      </svg>`;
  }
}

export function getTopHeaderArtworkSvg(variant: AccessFrameVariant, accentColor: string, primaryColor: string): string {
  const c = accentColor || '#c59b6c';
  const p = primaryColor || c;

  switch (variant) {
    case 'envelope-flap':
      return `<svg viewBox="0 0 420 74" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M0 0H420L210 66L0 0Z" fill="${c}" fill-opacity="0.08"/>
        <path d="M0 2L210 68L420 2" stroke="${c}" stroke-width="1.4" stroke-opacity="0.55"/>
        <path d="M18 2L210 60L402 2" stroke="${c}" stroke-width="0.75" stroke-dasharray="4 4" stroke-opacity="0.45"/>
      </svg>`;

    case 'velvet-curtain':
      return `<svg viewBox="0 0 420 62" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M0 0H420V16C370 46 310 50 260 22C230 38 190 38 160 22C110 50 50 46 0 16V0Z" fill="${p}" fill-opacity="0.24"/>
        <path d="M0 16C50 46 110 50 160 22C190 38 230 38 260 22C310 50 370 46 420 16" stroke="${c}" stroke-width="1.6" stroke-opacity="0.75"/>
        <path d="M0 21C50 51 110 55 160 27C190 43 230 43 260 27C310 55 370 51 420 21" stroke="${c}" stroke-width="0.7" stroke-dasharray="3 3" stroke-opacity="0.5"/>
      </svg>`;

    case 'arch-royal':
      return `<svg viewBox="0 0 420 56" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M24 52C65 18 135 6 210 6C285 6 355 18 396 52" stroke="${c}" stroke-width="1.2" stroke-opacity="0.5"/>
        <path d="M48 52C85 24 145 14 210 14C275 14 335 24 372 52" stroke="${c}" stroke-width="0.75" stroke-dasharray="3 3" stroke-opacity="0.4"/>
        <path d="M180 12L210 3L240 12" stroke="${c}" stroke-width="1.2" stroke-opacity="0.7"/>
        <circle cx="210" cy="4" r="2.2" fill="${c}" fill-opacity="0.85"/>
      </svg>`;

    case 'botanical-frame':
      return `<svg viewBox="0 0 420 52" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M36 42C95 16 155 10 210 10C265 10 325 16 384 42" stroke="${c}" stroke-width="1" stroke-opacity="0.45"/>
        <ellipse cx="145" cy="14" rx="10" ry="3.5" transform="rotate(-12 145 14)" fill="${c}" fill-opacity="0.18" stroke="${c}" stroke-width="0.8"/>
        <ellipse cx="112" cy="21" rx="9" ry="3" transform="rotate(-18 112 21)" fill="${c}" fill-opacity="0.16" stroke="${c}" stroke-width="0.8"/>
        <ellipse cx="275" cy="14" rx="10" ry="3.5" transform="rotate(12 275 14)" fill="${c}" fill-opacity="0.18" stroke="${c}" stroke-width="0.8"/>
        <ellipse cx="308" cy="21" rx="9" ry="3" transform="rotate(18 308 21)" fill="${c}" fill-opacity="0.16" stroke="${c}" stroke-width="0.8"/>
      </svg>`;

    case 'watercolor-wash':
      return `<svg viewBox="0 0 420 64" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="210" cy="0" rx="220" ry="44" fill="${p}" fill-opacity="0.12"/>
        <ellipse cx="120" cy="6" rx="110" ry="26" fill="${c}" fill-opacity="0.10"/>
        <ellipse cx="300" cy="6" rx="110" ry="26" fill="${c}" fill-opacity="0.10"/>
        <path d="M56 14H364" stroke="${c}" stroke-width="0.8" stroke-opacity="0.35"/>
      </svg>`;

    case 'editorial-border':
      return `<svg viewBox="0 0 420 38" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M28 16H178M242 16H392" stroke="${c}" stroke-width="1" stroke-opacity="0.5"/>
        <path d="M44 20H186M234 20H376" stroke="${c}" stroke-width="0.6" stroke-opacity="0.35"/>
        <polygon points="210,10 218,18 210,26 202,18" fill="${c}" fill-opacity="0.2" stroke="${c}" stroke-width="1"/>
      </svg>`;

    case 'glass-aura':
      return `<svg viewBox="0 0 420 52" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
        <ellipse cx="210" cy="0" rx="180" ry="36" fill="${c}" fill-opacity="0.14"/>
        <path d="M90 12C130 22 170 26 210 26C250 26 290 22 330 12" stroke="${c}" stroke-width="0.9" stroke-opacity="0.4"/>
      </svg>`;

    case 'double-hairline':
    default:
      return `<svg viewBox="0 0 420 30" preserveAspectRatio="none" fill="none" xmlns="http://www.w3.org/2000/svg">
        <path d="M36 14H384" stroke="${c}" stroke-width="0.85" stroke-opacity="0.4"/>
        <circle cx="210" cy="14" r="2.2" fill="${c}" fill-opacity="0.7"/>
      </svg>`;
  }
}

export function getBackdropPatternDataUri(pattern: AccessBackdropPattern, color: string): string {
  const c = encodeURIComponent(color || '#c59b6c');
  let svg = '';

  switch (pattern) {
    case 'damask':
      svg = `<svg xmlns='http://www.w3.org/2000/svg' width='64' height='64' viewBox='0 0 64 64' fill='none'><path d='M32 6C38 14 44 18 52 32C44 46 38 50 32 58C26 50 20 46 12 32C20 18 26 14 32 6Z' stroke='${c}' stroke-opacity='0.14' stroke-width='0.9'/><circle cx='32' cy='32' r='5' stroke='${c}' stroke-opacity='0.14' stroke-width='0.8'/><circle cx='32' cy='32' r='1.5' fill='${c}' fill-opacity='0.16'/></svg>`;
      break;
    case 'linen':
      svg = `<svg xmlns='http://www.w3.org/2000/svg' width='24' height='24' viewBox='0 0 24 24' fill='none'><path d='M0 12H24M12 0V24' stroke='${c}' stroke-opacity='0.09' stroke-width='0.7'/></svg>`;
      break;
    case 'botanical':
      svg = `<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72' fill='none'><path d='M18 36C24 24 36 22 42 30C34 38 24 40 18 36Z' stroke='${c}' stroke-opacity='0.14' stroke-width='0.9'/><path d='M54 36C48 48 36 50 30 42C38 34 48 32 54 36Z' stroke='${c}' stroke-opacity='0.11' stroke-width='0.8'/><circle cx='36' cy='12' r='1.5' fill='${c}' fill-opacity='0.15'/></svg>`;
      break;
    case 'constellation':
      svg = `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='80' viewBox='0 0 80 80' fill='none'><circle cx='20' cy='24' r='1.2' fill='${c}' fill-opacity='0.22'/><circle cx='60' cy='16' r='1.5' fill='${c}' fill-opacity='0.18'/><circle cx='48' cy='58' r='1.2' fill='${c}' fill-opacity='0.22'/><path d='M20 24L60 16L48 58' stroke='${c}' stroke-opacity='0.09' stroke-width='0.7'/></svg>`;
      break;
    case 'artdeco-rays':
      svg = `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='60' viewBox='0 0 60 60' fill='none'><path d='M0 60C0 26.863 26.863 0 60 0' stroke='${c}' stroke-opacity='0.13' stroke-width='0.9'/><path d='M0 60C0 38 18 20 40 20' stroke='${c}' stroke-opacity='0.10' stroke-width='0.8'/><path d='M0 60L42 18' stroke='${c}' stroke-opacity='0.08' stroke-width='0.7'/></svg>`;
      break;
    case 'marble':
      svg = `<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96' viewBox='0 0 96 96' fill='none'><path d='M0 24C28 20 44 48 96 42' stroke='${c}' stroke-opacity='0.11' stroke-width='0.9'/><path d='M0 72C36 62 60 88 96 78' stroke='${c}' stroke-opacity='0.08' stroke-width='0.8'/></svg>`;
      break;
    case 'clouds':
      svg = `<svg xmlns='http://www.w3.org/2000/svg' width='72' height='72' viewBox='0 0 72 72' fill='none'><path d='M12 44C12 36 20 32 28 36C34 28 48 30 52 38C58 38 62 42 62 46' stroke='${c}' stroke-opacity='0.14' stroke-width='0.9' stroke-linecap='round'/><circle cx='36' cy='18' r='1.4' fill='${c}' fill-opacity='0.18'/></svg>`;
      break;
    case 'confetti-dots':
      svg = `<svg xmlns='http://www.w3.org/2000/svg' width='56' height='56' viewBox='0 0 56 56' fill='none'><circle cx='14' cy='16' r='2' fill='${c}' fill-opacity='0.16'/><polygon points='42,10 45,14 42,18 39,14' fill='${c}' fill-opacity='0.18'/><circle cx='28' cy='42' r='1.6' fill='${c}' fill-opacity='0.16'/></svg>`;
      break;
    case 'velvet-folds':
      svg = `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40' fill='none'><rect x='0' y='0' width='20' height='40' fill='${c}' fill-opacity='0.04'/><path d='M20 0V40' stroke='${c}' stroke-opacity='0.09' stroke-width='0.8'/></svg>`;
      break;
    case 'watercolor-blue':
      svg = `<svg xmlns='http://www.w3.org/2000/svg' width='76' height='76' viewBox='0 0 76 76' fill='none'><circle cx='38' cy='38' r='22' stroke='${c}' stroke-opacity='0.10' stroke-width='0.8' stroke-dasharray='3 4'/><path d='M38 14L40 20L46 22L40 24L38 30L36 24L30 22L36 20L38 14Z' fill='${c}' fill-opacity='0.13'/></svg>`;
      break;
    case 'sunflower-field':
      svg = `<svg xmlns='http://www.w3.org/2000/svg' width='68' height='68' viewBox='0 0 68 68' fill='none'><circle cx='34' cy='34' r='6' stroke='${c}' stroke-opacity='0.15' stroke-width='0.9'/><circle cx='34' cy='34' r='2' fill='${c}' fill-opacity='0.18'/><path d='M34 22V26M34 42V46M22 34H26M42 34H46' stroke='${c}' stroke-opacity='0.14' stroke-width='0.9'/></svg>`;
      break;
    case 'envelope-grid':
    default:
      svg = `<svg xmlns='http://www.w3.org/2000/svg' width='48' height='48' viewBox='0 0 48 48' fill='none'><path d='M0 24L24 0L48 24L24 48L0 24Z' stroke='${c}' stroke-opacity='0.11' stroke-width='0.8'/><circle cx='24' cy='24' r='1.3' fill='${c}' fill-opacity='0.16'/></svg>`;
      break;
  }

  return `url("data:image/svg+xml,${svg}")`;
}
