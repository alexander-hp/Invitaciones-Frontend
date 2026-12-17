import {
  EventModel,
  InvitationContent,
  InvitationLocation,
  VisualInvitationDesign,
  VisualInvitationLayer,
  VisualInvitationLayerStyle,
  VisualInvitationSection,
  VisualLayerType,
  VisualPluginPartDesign
} from '../../core/models';
import { resolveGiftStoreLogo } from './palazzo-orangerie-design';

const ASSET_DIR = 'assets/templates/chateau-dor';
const HERO_COUPLE_PHOTO = `${ASSET_DIR}/hero-editorial-couple.jpg`;
const STORY_COUPLE_PHOTO = `${ASSET_DIR}/story-romance-moment.jpg`;
const GALLERY_TOAST_PHOTO = `${ASSET_DIR}/gallery-toast-champagne.jpg`;
const GALLERY_TABLE_PHOTO = `${ASSET_DIR}/gallery-floral-tablescape.jpg`;
const CEREMONY_ETCHING = `${ASSET_DIR}/ceremony-chapel-etching.jpg`;
const RECEPTION_ETCHING = `${ASSET_DIR}/reception-chateau-etching.jpg`;
const DRESSCODE_COUTURE_ART = `${ASSET_DIR}/couture-dresscode-illustration.jpg`;
const BOUTIQUE_HOTEL_PHOTO = `${ASSET_DIR}/boutique-hotel-estate.jpg`;

export const CHATEAU_DOR_THEME: NonNullable<VisualInvitationDesign['theme']> = {
  backgroundColor: '#fbf8f2',
  textColor: '#1f1915',
  accentColor: '#b99246',
  headingFont: "'Cormorant Garamond', 'Playfair Display', Georgia, serif",
  bodyFont: 'Montserrat, sans-serif',
  buttonBackgroundColor: '#1f1915',
  buttonTextColor: '#f3dfb2',
  buttonStyle: 'solid',
  buttonRadius: 30
};

export function isChateauDorDesign(
  design?: VisualInvitationDesign | null,
  invitationTemplate?: string
): boolean {
  if (!design) return false;
  if (invitationTemplate === 'chateau-dor') return true;
  if (design.accessScreen?.templateKey === 'chateau-dor') return true;
  if (design.sections?.some((s) => s.background?.imageUrl?.includes('chateau-dor'))) {
    return true;
  }
  if (design.sections?.some((s) => s.layers?.some((l) => l.url?.includes('chateau-dor')))) {
    return true;
  }
  return false;
}

export function buildChateauDorDesign(
  content: InvitationContent,
  event: EventModel | undefined,
  nextId: (prefix: string) => string,
  includeModules = true
): VisualInvitationDesign {
  let zCounter = 1;
  const resetZ = () => {
    zCounter = 1;
  };

  const displaySerif = "'Cinzel', 'Cormorant Garamond', Georgia, serif";
  const headingFont = CHATEAU_DOR_THEME.headingFont;
  const scriptFont = "'Great Vibes', cursive";
  const bodyFont = CHATEAU_DOR_THEME.bodyFont;

  const makeSection = (
    type: string,
    title: string,
    bgColor: string,
    height: number,
    bgImage?: string,
    overlay = 0
  ): VisualInvitationSection => {
    resetZ();
    return {
      id: nextId('section'),
      type,
      title,
      enabled: true,
      layout: 'canvas',
      height,
      background: {
        color: bgColor,
        imageUrl: bgImage || '',
        overlay
      },
      moduleStyle: {
        layout: 'grid',
        columns: 2,
        alignment: 'center',
        surface: 'transparent',
        cardStyle: 'bordered',
        gap: 16,
        showTitle: true
      },
      layers: []
    };
  };

  const makeLayer = (
    type: VisualLayerType,
    text: string,
    x: number,
    y: number,
    width: number,
    height: number,
    style: VisualInvitationLayerStyle = {},
    extras: Partial<VisualInvitationLayer> = {}
  ): VisualInvitationLayer => ({
    id: nextId('layer'),
    type,
    name: extras.name || text.trim().slice(0, 34) || type,
    text,
    x,
    y,
    width,
    height,
    rotation: extras.rotation ?? 0,
    zIndex: extras.zIndex ?? zCounter++,
    locked: Boolean(extras.locked),
    hidden: Boolean(extras.hidden),
    animation: extras.animation || { type: 'none', duration: 1, delay: 0, repeat: false },
    style: { opacity: 1, ...style },
    ...extras
  });

  const makeSeparatedFieldWithLabel = (
    sectionLayers: VisualInvitationLayer[],
    binding: string,
    labelText: string,
    placeholder: string,
    x: number,
    y: number,
    width: number,
    height: number,
    darkSurface = false,
    extras: Partial<VisualInvitationLayerStyle> = {}
  ) => {
    const labelHeight = Math.min(4.6, Math.max(3.4, height * 0.3));
    const inputY = Math.min(96, y + labelHeight + 0.7);
    const inputHeight = Math.max(4.8, height - labelHeight - 0.7);

    sectionLayers.push(
      makeLayer(
        'text',
        labelText,
        x,
        y,
        width,
        labelHeight,
        {
          fontFamily: bodyFont,
          fontSize: 9.5,
          fontWeight: 700,
          letterSpacing: 0.8,
          color: darkSurface ? '#e6ca8a' : '#7a5c22',
          textAlign: 'left',
          backgroundColor: 'transparent',
          borderWidth: 0,
          padding: 0
        },
        { name: `Etiqueta: ${labelText}`, binding: `display.label.${binding}` }
      ),
      makeLayer(
        'field',
        labelText,
        x,
        inputY,
        width,
        inputHeight,
        {
          fontFamily: bodyFont,
          fontSize: 13,
          fontWeight: 500,
          color: darkSurface ? '#fbf8f2' : '#1f1915',
          backgroundColor: darkSurface ? 'rgba(255, 250, 240, 0.08)' : '#faf7f0',
          borderColor: darkSurface ? 'rgba(212, 175, 98, 0.55)' : '#c7a258',
          borderWidth: 1.2,
          borderStyle: 'solid',
          borderRadius: 12,
          padding: 10,
          textAlign: 'left',
          showPlaceholder: true,
          boxShadow: darkSurface
            ? 'inset 0 2px 6px rgba(0, 0, 0, 0.35)'
            : 'inset 0 1px 3px rgba(31, 25, 21, 0.04)',
          ...extras
        },
        { name: labelText, binding, placeholder }
      )
    );
  };

  const coverUrl =
    content.coverImageUrl ||
    content.galleryItems?.find((item) => item.url)?.url ||
    content.gallery?.find(Boolean) ||
    HERO_COUPLE_PHOTO;

  const secondPhoto =
    content.galleryItems?.[1]?.url ||
    content.gallery?.[1] ||
    STORY_COUPLE_PHOTO;

  const titleToken = content.headline ? '{{invitation.headline}}' : '{{event.title}}';
  const settings = content.sectionSettings || {};
  const hostsLine =
    event?.hosts?.length
      ? event.hosts.join('  ·  ').toUpperCase()
      : 'FAMILIA HERNÁNDEZ GARCÍA  ·  FAMILIA MORALES RUIZ';

  // =========================================================================
  // 1. HERO — PORTADA CHÂTEAU D’OR · EDITORIAL HAUTE COUTURE (920px)
  // =========================================================================
  const hero = makeSection(
    'hero',
    'Portada · Château d’Or',
    '#fbf8f2',
    920,
    `${ASSET_DIR}/ivory-cotton-bg.svg`
  );

  hero.layers.push(
    makeLayer(
      'text',
      'ÉDITION HAUTE COUTURE',
      8, 2.7, 46, 2.8,
      { fontFamily: bodyFont, fontSize: 9.5, fontWeight: 700, letterSpacing: 2.4, color: '#8f6a22', textAlign: 'left' },
      { name: 'Cabecera editorial izq' }
    ),
    makeLayer(
      'text',
      'CHÂTEAU D’OR',
      58, 2.7, 34, 2.8,
      { fontFamily: displaySerif, fontSize: 10, fontWeight: 700, letterSpacing: 2.6, color: '#1f1915', textAlign: 'right' },
      { name: 'Cabecera editorial der' }
    ),
    makeLayer(
      'shape',
      '',
      8, 5.8, 84, 0.18,
      { backgroundColor: '#c7a258', shapeKind: 'rectangle' },
      { name: 'Filete superior champagne' }
    ),
    // Soft ivory museum mat behind arched portrait
    makeLayer(
      'shape',
      '',
      13.5, 8.2, 73, 44.6,
      {
        backgroundColor: '#ffffff',
        borderRadius: 230,
        borderColor: '#d5b572',
        borderWidth: 1.5,
        borderStyle: 'solid',
        boxShadow: '0 22px 52px rgba(31, 25, 21, 0.14)'
      },
      { name: 'Paspartú marfil en arco' }
    ),
    makeLayer(
      'image',
      'Retrato editorial de los novios',
      16, 9.6, 68, 41.8,
      {
        preserveAspectRatio: false,
        frameEnabled: true,
        objectFit: 'cover',
        objectPositionX: 50,
        objectPositionY: 36,
        imageMask: 'arch',
        borderRadius: 210,
        borderColor: '#c7a258',
        borderWidth: 1.2,
        borderStyle: 'solid',
        backgroundColor: '#f3ece0',
        padding: 3
      },
      { url: coverUrl, name: 'Retrato editorial de portada' }
    ),
    makeLayer(
      'image',
      'Marco arquitectónico dorado en arco',
      11.5, 7.1, 77, 46.8,
      { preserveAspectRatio: true, objectFit: 'contain' },
      { url: `${ASSET_DIR}/couture-arch-frame.svg`, name: 'Arco arquitectónico dorado', locked: true }
    ),
    makeLayer(
      'image',
      'Sello imperial de lacre y laurel',
      41, 49.8, 18, 9.2,
      { objectFit: 'contain', preserveAspectRatio: true },
      { url: `${ASSET_DIR}/crest-monogram-seal.svg`, name: 'Sello imperial de lacre y laurel' }
    ),
    makeLayer(
      'text',
      'CELEBRACIÓN DE NUESTRA BODA',
      10, 59.8, 80, 3.6,
      { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#8f6a22', textAlign: 'center' },
      { name: 'Subtítulo superior' }
    ),
    makeLayer(
      'text',
      titleToken,
      6, 63.8, 88, 11.8,
      {
        fontFamily: headingFont,
        fontSize: 44,
        fontWeight: 700,
        letterSpacing: 0.8,
        lineHeight: 1.06,
        color: '#1f1915',
        textAlign: 'center'
      },
      { name: 'Nombres de los novios' }
    ),
    makeLayer(
      'image',
      'Divisor ornamental en oro',
      22, 76.0, 56, 3.8,
      { objectFit: 'contain', preserveAspectRatio: true },
      { url: `${ASSET_DIR}/filigree-divider-gold.svg`, name: 'Divisor filigrana de oro' }
    ),
    makeLayer(
      'text',
      '{{event.date}}',
      10, 80.5, 80, 4.6,
      { fontFamily: displaySerif, fontSize: 13.5, fontWeight: 700, letterSpacing: 2.6, color: '#6e521e', textAlign: 'center' },
      { name: 'Fecha del evento' }
    ),
    makeLayer(
      'button',
      'AGENDAR FECHA',
      54, 87.6, 37, 6.6,
      {
        backgroundColor: '#ffffff',
        color: '#1f1915',
        fontFamily: bodyFont,
        fontSize: 10.5,
        fontWeight: 700,
        letterSpacing: 1.3,
        textAlign: 'center',
        borderRadius: 30,
        borderColor: '#b99246',
        borderWidth: 1.4,
        borderStyle: 'solid',
        boxShadow: '0 8px 20px rgba(31, 25, 21, 0.07)'
      },
      { name: 'Agendar en calendario', binding: 'calendar' }
    )
  );

  if (settings.rsvp !== false) {
    hero.layers.push(
      makeLayer(
        'button',
        'CONFIRMAR ASISTENCIA',
        9, 87.6, 42, 6.6,
        {
          backgroundColor: '#1f1915',
          color: '#f3dfb2',
          fontFamily: bodyFont,
          fontSize: 10.5,
          fontWeight: 700,
          letterSpacing: 1.3,
          textAlign: 'center',
          borderRadius: 30,
          borderColor: '#c7a258',
          borderWidth: 1.3,
          borderStyle: 'solid',
          boxShadow: '0 12px 26px rgba(31, 25, 21, 0.24)'
        },
        { name: 'Ir a RSVP', binding: 'section:rsvp' }
      )
    );
  }

  const sections: VisualInvitationSection[] = [hero];
  if (!includeModules) {
    return {
      version: 1,
      active: false,
      mode: 'easy',
      presentationMode: 'continuous',
      responsiveMode: 'shared',
      theme: { ...CHATEAU_DOR_THEME },
      sections
    };
  }

  // =========================================================================
  // 2. CUSTOM — CARTA DE BIENVENIDA & ANFITRIONES (620px)
  // =========================================================================
  const welcome = makeSection(
    'custom',
    'Preludio & Bendición',
    '#f4ede1',
    620,
    `${ASSET_DIR}/ivory-cotton-bg.svg`
  );
  welcome.layers.push(
    makeLayer(
      'shape',
      '',
      6, 7, 88, 86,
      {
        backgroundColor: '#ffffff',
        borderColor: '#c7a258',
        borderWidth: 1.5,
        borderStyle: 'solid',
        borderRadius: 24,
        boxShadow: '0 22px 50px rgba(31, 25, 21, 0.08)'
      },
      { name: 'Pliego algodón de bienvenida' }
    ),
    makeLayer(
      'text',
      'CAPÍTULO I · PRELUDIO NUPCIAL',
      14, 12, 72, 4.5,
      { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#8f6a22', textAlign: 'center' },
      { name: 'Capítulo I' }
    ),
    makeLayer(
      'text',
      'Con la bendición de Dios y el amor de nuestras familias',
      11, 17.5, 78, 12,
      { fontFamily: displaySerif, fontSize: 19.5, fontWeight: 700, color: '#1f1915', textAlign: 'center', lineHeight: 1.28 },
      { name: 'Encabezado de bendición' }
    ),
    makeLayer(
      'text',
      content.message || content.subheadline
        ? '{{invitation.message}}'
        : 'Hoy queremos agradecer a la vida por encontrarnos y caminar de la mano. Nada nos hace más felices que compartir con ustedes el inicio de nuestra historia para siempre.',
      12, 31, 76, 30,
      {
        fontFamily: headingFont,
        fontSize: 18.5,
        fontWeight: 500,
        lineHeight: 1.46,
        color: '#3d342d',
        textAlign: 'center'
      },
      { name: 'Mensaje de bienvenida' }
    ),
    makeLayer(
      'image',
      'Divisor de filigrana dorada',
      25, 62.5, 50, 4.5,
      { objectFit: 'contain', preserveAspectRatio: true },
      { url: `${ASSET_DIR}/filigree-divider-gold.svg`, name: 'Divisor filigrana' }
    ),
    makeLayer(
      'text',
      hostsLine,
      11, 68.5, 78, 8,
      { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 1.8, lineHeight: 1.45, color: '#7a5c22', textAlign: 'center' },
      { name: 'Familias anfitrionas' }
    ),
    makeLayer(
      'text',
      'Con todo nuestro cariño',
      12, 77.5, 76, 13,
      { fontFamily: scriptFont, fontSize: 28, fontWeight: 400, color: '#9a7329', textAlign: 'center' },
      { name: 'Firma caligráfica' }
    )
  );
  sections.push(welcome);

  // =========================================================================
  // 3. COUNTDOWN — RELOJ DE GALA COUTURE (530px — compacto y sin huecos)
  // =========================================================================
  const countdownSec = makeSection(
    'countdown',
    'Cuenta Regresiva',
    '#191512',
    530,
    `${ASSET_DIR}/espresso-couture-bg.svg`
  );
  countdownSec.pluginSettings = {
    eyebrow: 'CAPÍTULO II · LA GRAN VELADA',
    introText: 'Cada instante nos acerca al momento de celebrar juntos.',
    expiredText: '¡El gran día ha llegado!'
  };
  countdownSec.layers.push(
    makeLayer(
      'text',
      'CAPÍTULO II · LA GRAN VELADA',
      12, 5.5, 76, 4.8,
      { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#e6ca8a', textAlign: 'center' },
      { binding: 'display.countdown.eyebrow', name: 'Eyebrow cuenta regresiva' }
    ),
    makeLayer(
      'text',
      'La Cuenta Regresiva',
      8, 11.2, 84, 11,
      { fontFamily: displaySerif, fontSize: 26, fontWeight: 700, color: '#fbf8f2', textAlign: 'center', letterSpacing: 1.3 },
      { binding: 'display.countdown.title', name: 'Título cuenta regresiva' }
    ),
    makeLayer(
      'text',
      'Cada instante nos acerca al momento de celebrar juntos.',
      10, 23, 80, 10.5,
      { fontFamily: headingFont, fontSize: 17.5, fontWeight: 500, color: '#d8cfc2', textAlign: 'center' },
      { binding: 'display.countdown.intro', name: 'Intro cuenta regresiva' }
    ),
    makeLayer(
      'shape',
      '',
      5, 36, 90, 47,
      {
        backgroundColor: 'rgba(38, 31, 25, 0.94)',
        borderColor: '#c9a152',
        borderWidth: 1.6,
        borderStyle: 'solid',
        borderRadius: 24,
        boxShadow: '0 22px 48px rgba(0, 0, 0, 0.45)'
      },
      { binding: 'display.countdown.plaque', name: 'Placa reloj de gala' }
    ),
    ...[
      { x: 8, key: 'Days', bind: 'countdown.days', lblBind: 'display.countdown.daysLabel', val: '110', lbl: 'DÍAS' },
      { x: 29.5, key: 'Hours', bind: 'countdown.hours', lblBind: 'display.countdown.hoursLabel', val: '05', lbl: 'HORAS' },
      { x: 51, key: 'Minutes', bind: 'countdown.minutes', lblBind: 'display.countdown.minutesLabel', val: '18', lbl: 'MINUTOS' },
      { x: 72.5, key: 'Seconds', bind: 'countdown.seconds', lblBind: 'display.countdown.secondsLabel', val: '42', lbl: 'SEGUNDOS' }
    ].flatMap((c) => [
      makeLayer(
        'shape',
        '',
        c.x, 40.5, 19.5, 38,
        { backgroundColor: '#fbf8f2', borderColor: '#c9a152', borderWidth: 1.4, borderStyle: 'solid', borderRadius: 20, boxShadow: '0 8px 20px rgba(0,0,0,0.28)' },
        { binding: `display.countdown.card${c.key}`, name: `Medallón ${c.lbl}` }
      ),
      makeLayer(
        'text',
        c.val,
        c.x, 45, 19.5, 18,
        { fontFamily: displaySerif, fontSize: 27, fontWeight: 700, color: '#1f1915', textAlign: 'center' },
        { binding: c.bind, name: c.lbl }
      ),
      makeLayer(
        'text',
        c.lbl,
        c.x, 64.5, 19.5, 9.5,
        { fontFamily: bodyFont, fontSize: 8.8, fontWeight: 700, letterSpacing: 1.6, color: '#8f6a22', textAlign: 'center' },
        { binding: c.lblBind, name: `Etiqueta ${c.lbl}` }
      )
    ]),
    makeLayer(
      'text',
      '¡El gran día ha llegado!',
      12, 86, 76, 9.5,
      { fontFamily: scriptFont, fontSize: 23, fontWeight: 400, color: '#e6ca8a', textAlign: 'center' },
      { binding: 'countdown.expired', name: 'Texto al finalizar' }
    )
  );
  sections.push(countdownSec);

  // =========================================================================
  // 4. STORY — NUESTRA HISTORIA (680px)
  // =========================================================================
  if (settings.story !== false) {
    const storySec = makeSection(
      'story',
      content.storyTitle || 'Nuestra Historia',
      '#fbf8f2',
      680,
      `${ASSET_DIR}/ivory-cotton-bg.svg`
    );
    storySec.layers.push(
      makeLayer(
        'text',
        'CAPÍTULO III · NUESTRO CAMINO',
        10, 4.5, 80, 4,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#8f6a22', textAlign: 'center' },
        { name: 'Capítulo III' }
      ),
      makeLayer(
        'text',
        content.storyTitle ? '{{invitation.storyTitle}}' : 'Unidos por el Destino',
        8, 9.2, 84, 8,
        { fontFamily: displaySerif, fontSize: 27, fontWeight: 700, color: '#1f1915', textAlign: 'center', letterSpacing: 1.2 },
        { name: 'Título historia' }
      ),
      makeLayer(
        'image',
        'Fotografía romántica de nuestra historia',
        20, 18.5, 60, 37.5,
        {
          preserveAspectRatio: false,
          frameEnabled: true,
          objectFit: 'cover',
          objectPositionX: 50,
          objectPositionY: 38,
          imageMask: 'arch',
          borderRadius: 180,
          borderColor: '#c7a258',
          borderWidth: 2,
          borderStyle: 'solid',
          backgroundColor: '#ffffff',
          padding: 6,
          boxShadow: '0 18px 42px rgba(31, 25, 21, 0.14)'
        },
        { url: secondPhoto, name: 'Fotografía de nuestra historia' }
      ),
      makeLayer(
        'shape',
        '',
        7, 59, 86, 33.5,
        {
          backgroundColor: '#ffffff',
          borderColor: '#c7a258',
          borderWidth: 1.5,
          borderStyle: 'solid',
          borderRadius: 22,
          boxShadow: '0 16px 36px rgba(31, 25, 21, 0.07)'
        },
        { name: 'Tarjeta relato' }
      ),
      makeLayer(
        'text',
        content.storyBody
          ? '{{invitation.storyBody}}'
          : 'Desde aquella primera conversación supimos que nuestros caminos estaban hechos para encontrarse. Hoy celebramos la promesa de construir una vida llena de complicidad, luz y amor eterno.',
        12, 62.5, 76, 26.5,
        {
          fontFamily: headingFont,
          fontSize: 18.5,
          fontWeight: 500,
          lineHeight: 1.48,
          color: '#2e2620',
          textAlign: 'center'
        },
        { name: 'Relato de la historia' }
      )
    );
    sections.push(storySec);
  }

  // =========================================================================
  // 5. GALLERY — GALERÍA EDITORIAL VOGUE (860px+)
  // =========================================================================
  if (settings.gallery !== false) {
    const rawGallery = content.galleryItems?.length
      ? content.galleryItems
      : content.gallery?.length
      ? content.gallery.map((url, i) => ({
          id: `cd-g-${i}`,
          url,
          title: `Retrato 0${i + 1}`,
          description: 'Château d’Or'
        }))
      : [
          { id: 'cd-1', url: HERO_COUPLE_PHOTO, title: 'I · Promesa bajo los Arcos', description: 'Sesión Editorial' },
          { id: 'cd-2', url: STORY_COUPLE_PHOTO, title: 'II · Jardines del Château', description: 'Atardecer Dorado' },
          { id: 'cd-3', url: GALLERY_TOAST_PHOTO, title: 'III · Brindis de Cristal', description: 'Champagne & Luz' },
          { id: 'cd-4', url: GALLERY_TABLE_PHOTO, title: 'IV · Mesa Imperial', description: 'L’Orangerie Real' }
        ];

    const rows = Math.max(1, Math.ceil(rawGallery.length / 2));
    const totalHeight = Math.max(880, 224 + rows * 324);
    const pct = (px: number) => Number(((px / totalHeight) * 100).toFixed(2));

    const galSec = makeSection(
      'gallery',
      'Galería Editorial',
      '#f4ede1',
      totalHeight,
      `${ASSET_DIR}/ivory-cotton-bg.svg`
    );
    galSec.pluginSettings = {
      eyebrow: 'CAPÍTULO IV · PORTAFOLIO',
      introText: 'Instantes atesorados rumbo a nuestra celebración.',
      displayMode: 'inherit',
      showCaptions: true,
      imageHeight: 205
    };
    galSec.layers.push(
      makeLayer(
        'text',
        'CAPÍTULO IV · PORTAFOLIO',
        12, pct(26), 76, pct(26),
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#8f6a22', textAlign: 'center' },
        { binding: 'display.gallery.eyebrow', name: 'Eyebrow galería' }
      ),
      makeLayer(
        'text',
        'Galería Editorial',
        8, pct(56), 84, pct(66),
        { fontFamily: displaySerif, fontSize: 26, fontWeight: 700, color: '#1f1915', textAlign: 'center', letterSpacing: 1.2 },
        { binding: 'display.gallery.title', name: 'Título galería' }
      ),
      makeLayer(
        'text',
        'Instantes atesorados rumbo a nuestra celebración.',
        10, pct(124), 80, pct(54),
        { fontFamily: headingFont, fontSize: 17.5, fontWeight: 500, color: '#4a4039', textAlign: 'center' },
        { binding: 'display.gallery.intro', name: 'Intro galería' }
      )
    );

    rawGallery.forEach((item, idx) => {
      const isOdd = rawGallery.length % 2 === 1 && idx === rawGallery.length - 1;
      const left = isOdd ? 28.5 : idx % 2 === 0 ? 5.5 : 51.5;
      const topPx = 194 + Math.floor(idx / 2) * 314;
      const prefix = `gallery.item.${idx}`;

      galSec.layers.push(
        makeLayer(
          'shape',
          '',
          left, pct(topPx), 43, pct(294),
          {
            backgroundColor: '#ffffff',
            borderColor: '#c7a258',
            borderWidth: 1.6,
            borderStyle: 'solid',
            borderRadius: 20,
            boxShadow: '0 16px 36px rgba(31, 25, 21, 0.1)'
          },
          { binding: `${prefix}.card`, name: `Marco galería ${idx + 1}` }
        ),
        makeLayer(
          'image',
          item.title || `Fotografía ${idx + 1}`,
          left + 2.5, pct(topPx + 14), 38, pct(196),
          {
            preserveAspectRatio: false,
            frameEnabled: true,
            objectFit: 'cover',
            objectPositionX: 50,
            objectPositionY: 38,
            borderRadius: 13,
            borderColor: '#dfc387',
            borderWidth: 1.2,
            borderStyle: 'solid'
          },
          { binding: `${prefix}.image`, url: item.url || coverUrl, name: `Fotografía ${idx + 1}` }
        ),
        makeLayer(
          'text',
          item.title || `Retrato 0${idx + 1}`,
          left + 2, pct(topPx + 216), 39, pct(38),
          { fontFamily: displaySerif, fontSize: 12, fontWeight: 700, color: '#1f1915', textAlign: 'center', lineHeight: 1.25 },
          { binding: `${prefix}.title`, name: `Título foto ${idx + 1}` }
        ),
        makeLayer(
          'text',
          item.description || 'Colección Château d’Or',
          left + 2, pct(topPx + 256), 39, pct(26),
          { fontFamily: headingFont, fontSize: 13.5, fontStyle: 'italic', color: '#8f6a22', textAlign: 'center' },
          { binding: `${prefix}.description`, name: `Subtítulo foto ${idx + 1}` }
        )
      );
    });
    sections.push(galSec);
  }

  // =========================================================================
  // 6. LOCATIONS — RECINTOS & ARQUITECTURA (800px+)
  // =========================================================================
  if (settings.locations !== false) {
    const configuredLocations: InvitationLocation[] = content.locations?.length
      ? content.locations
      : [
          {
            type: 'Ceremonia Religiosa',
            name: 'Capilla de Santa María de Gracia',
            address: 'Plaza Principal del Centro Histórico, San Miguel de Allende',
            notes: 'Recepción de invitados 20 minutos antes.',
            mapUrl: 'https://maps.google.com/?q=San+Miguel+de+Allende',
            imageUrl: CEREMONY_ETCHING
          },
          {
            type: 'Recepción & Gala',
            name: event?.venue?.name || 'Château d’Or · Gran Orangerie',
            address: event?.venue?.address || 'Camino Real del Valle Km 14, San Miguel de Allende',
            notes: 'Servicio de Valet Parking en acceso principal.',
            mapUrl: event?.venue?.mapUrl || 'https://maps.google.com/?q=San+Miguel+de+Allende',
            imageUrl: RECEPTION_ETCHING
          }
        ];

    const isSingle = configuredLocations.length === 1;
    const rows = isSingle ? 1 : Math.max(1, Math.ceil(configuredLocations.length / 2));
    const cardHeightPx = 496;
    const totalHeight = Math.max(835, 232 + rows * (cardHeightPx + 34));
    const pct = (px: number) => Number(((px / totalHeight) * 100).toFixed(2));

    const locSec = makeSection(
      'locations',
      'Ubicaciones & Mapas',
      '#191512',
      totalHeight,
      `${ASSET_DIR}/espresso-couture-bg.svg`
    );
    locSec.pluginSettings = {
      eyebrow: 'CAPÍTULO V · COORDENADAS',
      introText: 'Consulta los recintos y abre tu navegador preferido con un toque.',
      primaryButtonText: 'VER EN MAPS',
      locationLimit: 0
    };
    locSec.layers.push(
      makeLayer(
        'text',
        'CAPÍTULO V · COORDENADAS',
        12, pct(26), 76, pct(26),
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#e6ca8a', textAlign: 'center' },
        { binding: 'display.locations.eyebrow', name: 'Eyebrow ubicaciones' }
      ),
      makeLayer(
        'text',
        'Recintos de la Celebración',
        8, pct(56), 84, pct(72),
        { fontFamily: displaySerif, fontSize: 26, fontWeight: 700, color: '#fbf8f2', textAlign: 'center', letterSpacing: 1.2 },
        { binding: 'display.locations.title', name: 'Título ubicaciones' }
      ),
      makeLayer(
        'text',
        'Consulta los recintos y abre tu navegador preferido con un toque.',
        10, pct(132), 80, pct(54),
        { fontFamily: headingFont, fontSize: 17.5, fontWeight: 500, color: '#d8cfc2', textAlign: 'center' },
        { binding: 'display.locations.intro', name: 'Intro ubicaciones' }
      )
    );

    configuredLocations.forEach((loc, idx) => {
      const left = isSingle ? 10 : idx % 2 === 0 ? 5 : 51;
      const cardW = isSingle ? 80 : 44;
      const innerLeft = left + 2.8;
      const innerW = cardW - 5.6;
      const topPx = 204 + (isSingle ? 0 : Math.floor(idx / 2) * (cardHeightPx + 32));
      const prefix = `location.${idx}`;
      const fallbackArt = idx === 0 ? CEREMONY_ETCHING : RECEPTION_ETCHING;

      locSec.layers.push(
        makeLayer(
          'shape',
          '',
          left, pct(topPx), cardW, pct(cardHeightPx),
          {
            backgroundColor: '#fbf8f2',
            borderColor: '#c9a152',
            borderWidth: 1.8,
            borderStyle: 'solid',
            borderRadius: 24,
            boxShadow: '0 22px 48px rgba(0, 0, 0, 0.45)'
          },
          { binding: `${prefix}.card`, name: `Tarjeta sede ${idx + 1}` }
        ),
        makeLayer(
          'text',
          (loc.type || (idx === 0 ? 'CEREMONIA RELIGIOSA' : 'RECEPCIÓN & GALA')).toUpperCase(),
          innerLeft, pct(topPx + 18), innerW, pct(24),
          { fontFamily: bodyFont, fontSize: 9, fontWeight: 700, letterSpacing: 2, color: '#8f6a22', textAlign: 'center' },
          { binding: `display.locations.badge.${idx}`, name: `Insignia sede ${idx + 1}` }
        ),
        makeLayer(
          'image',
          loc.name || `Sede ${idx + 1}`,
          innerLeft + 1.5, pct(topPx + 46), innerW - 3, pct(148),
          {
            preserveAspectRatio: false,
            frameEnabled: true,
            objectFit: loc.imageUrl && !loc.imageUrl.includes('etching') ? 'cover' : 'contain',
            backgroundColor: '#fdfaf4',
            padding: 4,
            borderRadius: 14,
            borderColor: '#d5b572',
            borderWidth: 1.3,
            borderStyle: 'solid'
          },
          { binding: `${prefix}.image`, url: loc.imageUrl || fallbackArt, name: `Ilustración sede ${idx + 1}` }
        ),
        makeLayer(
          'text',
          loc.name || `Recinto ${idx + 1}`,
          innerLeft, pct(topPx + 204), innerW, pct(52),
          { fontFamily: displaySerif, fontSize: isSingle ? 20 : 15.5, fontWeight: 700, color: '#1f1915', textAlign: 'center', lineHeight: 1.24 },
          { binding: `${prefix}.name`, name: `Nombre sede ${idx + 1}` }
        ),
        makeLayer(
          'text',
          loc.address || 'Dirección confirmada del evento',
          innerLeft, pct(topPx + 260), innerW, pct(56),
          { fontFamily: bodyFont, fontSize: 11.2, fontWeight: 500, color: '#4a4039', textAlign: 'center', lineHeight: 1.36 },
          { binding: `${prefix}.address`, name: `Dirección sede ${idx + 1}` }
        ),
        makeLayer(
          'text',
          loc.notes || 'Valet parking y recepción en puerta principal.',
          innerLeft, pct(topPx + 320), innerW, pct(60),
          { fontFamily: headingFont, fontSize: 14.5, fontStyle: 'italic', color: '#8f6a22', textAlign: 'center', lineHeight: 1.28 },
          { binding: `${prefix}.notes`, name: `Notas sede ${idx + 1}` }
        ),
        makeLayer(
          'button',
          'ABRIR GOOGLE MAPS',
          innerLeft + 1, pct(topPx + 388), innerW - 2, pct(42),
          {
            backgroundColor: '#1f1915',
            color: '#f3dfb2',
            fontFamily: bodyFont,
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: 1.3,
            borderRadius: 30,
            borderColor: '#c9a152',
            borderWidth: 1.2,
            borderStyle: 'solid'
          },
          { binding: `${prefix}.map`, name: `Mapa sede ${idx + 1}`, url: loc.mapUrl || 'https://maps.google.com' }
        ),
        makeLayer(
          'button',
          'IR CON WAZE',
          innerLeft + 3, pct(topPx + 438), innerW - 6, pct(36),
          {
            backgroundColor: '#ffffff',
            color: '#1f1915',
            fontFamily: bodyFont,
            fontSize: 9.5,
            fontWeight: 700,
            letterSpacing: 1.2,
            borderRadius: 30,
            borderColor: '#c7a258',
            borderWidth: 1.2,
            borderStyle: 'solid'
          },
          { binding: `${prefix}.waze`, name: `Waze sede ${idx + 1}`, url: loc.wazeUrl || 'https://waze.com' }
        )
      );
    });
    sections.push(locSec);
  }

  // =========================================================================
  // 7. ITINERARY — PROGRAMA DE LA CELEBRACIÓN (820px+)
  // =========================================================================
  if (settings.itinerary !== false) {
    const items = content.itinerary?.length
      ? content.itinerary
      : [
          { time: '17:00 HRS', title: 'Ceremonia Religiosa', description: 'Intercambio de votos y bendición nupcial.', icon: '✦', locationLabel: 'Capilla' },
          { time: '19:00 HRS', title: 'Cóctel en los Jardines', description: 'Copa de champagne y cuarteto de cuerdas.', icon: '🥂', locationLabel: 'Jardín' },
          { time: '20:30 HRS', title: 'Banquete & Primer Baile', description: 'Cena de gala de cuatro tiempos y brindis.', icon: '🍽', locationLabel: 'Salón' },
          { time: '22:30 HRS', title: 'Velada & Pista Abierta', description: 'Música en vivo y celebración toda la noche.', icon: '✨', locationLabel: 'Pista' }
        ];

    const rowH = 148;
    const totalHeight = Math.max(825, 232 + items.length * rowH);
    const pct = (px: number) => Number(((px / totalHeight) * 100).toFixed(2));

    const itinSec = makeSection(
      'itinerary',
      'Programa de la Velada',
      '#fbf8f2',
      totalHeight,
      `${ASSET_DIR}/ivory-cotton-bg.svg`
    );
    itinSec.pluginSettings = {
      eyebrow: 'CAPÍTULO VI · PROGRAMA',
      introText: 'Los momentos principales que compartiremos en nuestra celebración.',
      showDescription: true
    };
    itinSec.layers.push(
      makeLayer(
        'text',
        'CAPÍTULO VI · PROGRAMA',
        12, pct(26), 76, pct(26),
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#8f6a22', textAlign: 'center' },
        { binding: 'display.itinerary.eyebrow', name: 'Eyebrow itinerario' }
      ),
      makeLayer(
        'text',
        'Orden de la Celebración',
        8, pct(56), 84, pct(68),
        { fontFamily: displaySerif, fontSize: 26, fontWeight: 700, color: '#1f1915', textAlign: 'center', letterSpacing: 1.2 },
        { binding: 'display.itinerary.title', name: 'Título itinerario' }
      ),
      makeLayer(
        'text',
        'Los momentos principales que compartiremos en nuestra celebración.',
        10, pct(128), 80, pct(54),
        { fontFamily: headingFont, fontSize: 17.5, fontWeight: 500, color: '#4a4039', textAlign: 'center' },
        { binding: 'display.itinerary.intro', name: 'Intro itinerario' }
      ),
      makeLayer(
        'shape',
        '',
        10.5, pct(202), 0.45, pct(items.length * rowH - 28),
        { backgroundColor: '#c7a258', shapeKind: 'rectangle' },
        { binding: 'display.itinerary.spine', name: 'Eje dorado del itinerario' }
      )
    );

    items.forEach((item, idx) => {
      const topPx = 200 + idx * rowH;
      const prefix = `itinerary.${idx}`;
      const isDarkCard = idx % 2 === 1;

      itinSec.layers.push(
        makeLayer(
          'shape',
          '',
          15, pct(topPx), 78, pct(128),
          {
            backgroundColor: isDarkCard ? '#1f1915' : '#ffffff',
            borderColor: '#c7a258',
            borderWidth: 1.5,
            borderStyle: 'solid',
            borderRadius: 18,
            boxShadow: '0 12px 28px rgba(31, 25, 21, 0.09)'
          },
          { binding: `${prefix}.card`, name: `Tarjeta momento ${idx + 1}` }
        ),
        makeLayer(
          'text',
          item.icon || '✦',
          6.8, pct(topPx + 42), 8, pct(42),
          {
            fontFamily: displaySerif,
            fontSize: 14,
            fontWeight: 700,
            color: '#1f1915',
            backgroundColor: '#ebd29c',
            borderRadius: 999,
            borderColor: '#ffffff',
            borderWidth: 1.5,
            borderStyle: 'solid',
            textAlign: 'center'
          },
          { binding: `${prefix}.icon`, name: `Icono momento ${idx + 1}` }
        ),
        makeLayer(
          'text',
          item.time || `1${7 + idx}:00 HRS`,
          19, pct(topPx + 14), 32, pct(26),
          { fontFamily: bodyFont, fontSize: 10.5, fontWeight: 700, letterSpacing: 1.8, color: isDarkCard ? '#e6ca8a' : '#8f6a22', textAlign: 'left' },
          { binding: `${prefix}.time`, name: `Hora momento ${idx + 1}` }
        ),
        makeLayer(
          'text',
          item.title || `Momento ${idx + 1}`,
          19, pct(topPx + 40), 50, pct(34),
          { fontFamily: displaySerif, fontSize: 16.5, fontWeight: 700, color: isDarkCard ? '#fbf8f2' : '#1f1915', textAlign: 'left' },
          { binding: `${prefix}.title`, name: `Título momento ${idx + 1}` }
        ),
        makeLayer(
          'text',
          item.description || 'Detalle especial de nuestra velada.',
          19, pct(topPx + 76), 50, pct(40),
          { fontFamily: bodyFont, fontSize: 11.5, fontWeight: 400, color: isDarkCard ? '#d8cfc2' : '#4a4039', textAlign: 'left', lineHeight: 1.35 },
          { binding: `${prefix}.description`, name: `Descripción momento ${idx + 1}` }
        ),
        makeLayer(
          'button',
          item.locationLabel || 'Ver sede',
          71, pct(topPx + 45), 19, pct(36),
          {
            backgroundColor: isDarkCard ? '#d4af62' : '#1f1915',
            color: isDarkCard ? '#1f1915' : '#f3dfb2',
            fontFamily: bodyFont,
            fontSize: 9.8,
            fontWeight: 700,
            borderRadius: 24,
            borderColor: '#c7a258',
            borderWidth: 1,
            borderStyle: 'solid'
          },
          { binding: `${prefix}.location`, name: `Enlace momento ${idx + 1}`, url: item.locationUrl || '#locations' }
        )
      );
    });
    sections.push(itinSec);
  }

  // =========================================================================
  // 8. DRESS CODE — ATELIER SARTORIAL CON ILUSTRACIÓN COUTURE (650px)
  // =========================================================================
  if (settings.dressCode !== false) {
    const cleanDressCode = (content.dressCode || 'Etiqueta Rigurosa · Formal de Gala').replace(/Elegantew\b/gi, 'Elegante');
    const dressSec = makeSection(
      'dressCode',
      'Código de Vestimenta',
      '#191512',
      650,
      `${ASSET_DIR}/espresso-couture-bg.svg`
    );
    dressSec.pluginSettings = {
      eyebrow: 'CAPÍTULO VII · PROTOCOLO SARTORIAL',
      introText: 'Inspiración de alta etiqueta para nuestra celebración.',
      showImage: true,
      showDescription: true
    };
    dressSec.layers.push(
      makeLayer(
        'text',
        'CAPÍTULO VII · PROTOCOLO SARTORIAL',
        12, 5.5, 76, 4.5,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#e6ca8a', textAlign: 'center' },
        { binding: 'display.dressCode.eyebrow', name: 'Eyebrow etiqueta' }
      ),
      makeLayer(
        'text',
        'Código de Vestimenta',
        8, 11, 84, 8,
        { fontFamily: displaySerif, fontSize: 27, fontWeight: 700, color: '#fbf8f2', textAlign: 'center', letterSpacing: 1.2 },
        { binding: 'display.dressCode.title', name: 'Título etiqueta' }
      ),
      makeLayer(
        'shape',
        '',
        6, 22, 88, 71,
        {
          backgroundColor: '#fbf8f2',
          borderColor: '#c9a152',
          borderWidth: 1.8,
          borderStyle: 'solid',
          borderRadius: 24,
          boxShadow: '0 22px 50px rgba(0, 0, 0, 0.45)'
        },
        { binding: 'dress.mainCard', name: 'Tarjeta atelier sartorial' }
      ),
      makeLayer(
        'image',
        'Ilustración de etiqueta Haute Couture',
        9.5, 26.5, 34, 62,
        {
          preserveAspectRatio: true,
          frameEnabled: true,
          objectFit: 'contain',
          backgroundColor: '#fdfaf4',
          padding: 6,
          borderRadius: 18,
          borderColor: '#d5b572',
          borderWidth: 1.4,
          borderStyle: 'solid'
        },
        { binding: 'dress.image', url: content.dressCodeImageUrl || DRESSCODE_COUTURE_ART, name: 'Ilustración sartorial' }
      ),
      makeLayer(
        'text',
        cleanDressCode,
        46.5, 28, 43.5, 13,
        { fontFamily: displaySerif, fontSize: 19, fontWeight: 700, color: '#1f1915', textAlign: 'left', lineHeight: 1.24 },
        { binding: 'dress.code', name: 'Código de vestimenta' }
      ),
      makeLayer(
        'text',
        content.dressCodeDescription ||
          'Damas: Vestido largo de gala (agradecemos reservar blanco, marfil y perla para la novia).\nCaballeros: Esmoquin clásico o traje formal oscuro.',
        46.5, 42.5, 43.5, 23,
        { fontFamily: bodyFont, fontSize: 12, color: '#3d342d', textAlign: 'left', lineHeight: 1.5 },
        { binding: 'dress.description', name: 'Recomendaciones de etiqueta' }
      ),
      makeLayer(
        'text',
        'TONOS SUGERIDOS PARA INVITADOS',
        46.5, 68.5, 43.5, 4.5,
        { fontFamily: bodyFont, fontSize: 9, fontWeight: 700, letterSpacing: 1.8, color: '#8f6a22', textAlign: 'left' },
        { binding: 'display.dressCode.paletteLabel', name: 'Etiqueta paleta sugerida' }
      ),
      ...['#191512', '#3d332c', '#6b705c', '#8e735b', '#c2a878'].map((hex, sIdx) =>
        makeLayer(
          'shape',
          '',
          46.5 + sIdx * 8.6, 75, 6.8, 7.2,
          { backgroundColor: hex, borderColor: '#c7a258', borderWidth: 1.4, borderStyle: 'solid', borderRadius: 999 },
          { binding: `display.dressCode.swatch.${sIdx}`, name: `Tono sugerido ${sIdx + 1}` }
        )
      )
    );
    sections.push(dressSec);
  }

  // =========================================================================
  // 9. GIFTS — MESA DE REGALOS & SOBRE DIGITAL (820px+)
  // =========================================================================
  const hasGiftsOrEnvelope =
    (settings.giftRegistry !== false && (content.giftRegistry?.length || !content.sectionSettings)) ||
    (settings.digitalEnvelope !== false && (content.digitalEnvelope?.clabe || content.digitalEnvelope?.account || !content.sectionSettings));

  if (hasGiftsOrEnvelope && (settings.giftRegistry !== false || settings.digitalEnvelope !== false)) {
    const gifts = content.giftRegistry?.length
      ? content.giftRegistry
      : [
          { store: 'Liverpool', title: 'Mesa de Regalos Liverpool', note: 'Evento #51284920 · Envío a domicilio', url: 'https://mesaderegalos.liverpool.com.mx' },
          { store: 'El Palacio de Hierro', title: 'Celebración Palacio #408920', note: 'Lista curada para nuestro nuevo hogar', url: 'https://www.elpalaciodehierro.com' }
        ];
    const rows = Math.max(1, Math.ceil(gifts.length / 2));
    const envTop = 232 + rows * 282 + 16;
    const totalHeight = envTop + 338;
    const pct = (px: number) => Number(((px / totalHeight) * 100).toFixed(2));
    const envelope = content.digitalEnvelope || {};

    const giftSec = makeSection(
      'gifts',
      'Mesa de Regalos & Sobre Digital',
      '#f4ede1',
      totalHeight,
      `${ASSET_DIR}/ivory-cotton-bg.svg`
    );
    giftSec.pluginSettings = {
      eyebrow: 'CAPÍTULO VIII · DETALLES DE CARIÑO',
      introText: 'Tu presencia es nuestro mayor regalo; si deseas tener un detalle con nosotros, te compartimos estas opciones.',
      primaryButtonText: 'ABRIR MESA',
      envelopeButtonText: 'COPIAR CLABE',
      showRegistry: true,
      showEnvelope: true
    };
    giftSec.layers.push(
      makeLayer(
        'text',
        'CAPÍTULO VIII · DETALLES DE CARIÑO',
        12, pct(26), 76, pct(26),
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#8f6a22', textAlign: 'center' },
        { binding: 'display.gifts.eyebrow', name: 'Eyebrow regalos' }
      ),
      makeLayer(
        'text',
        'Mesa de Regalos & Sobre Digital',
        8, pct(56), 84, pct(72),
        { fontFamily: displaySerif, fontSize: 25, fontWeight: 700, color: '#1f1915', textAlign: 'center' },
        { binding: 'display.gifts.title', name: 'Título regalos' }
      ),
      makeLayer(
        'text',
        'Tu presencia es nuestro mayor regalo; si deseas tener un detalle con nosotros, te compartimos estas opciones.',
        10, pct(132), 80, pct(74),
        { fontFamily: headingFont, fontSize: 17, color: '#4a4039', textAlign: 'center' },
        { binding: 'display.gifts.intro', name: 'Intro regalos' }
      )
    );

    const isSingleGift = gifts.length === 1;
    gifts.forEach((gift, idx) => {
      const left = isSingleGift ? 10 : idx % 2 === 0 ? 6 : 51;
      const cardW = isSingleGift ? 80 : 43;
      const innerLeft = left + 3;
      const innerW = cardW - 6;
      const topPx = 220 + Math.floor(idx / 2) * 278;
      const prefix = `gift.${idx}`;

      giftSec.layers.push(
        makeLayer(
          'shape',
          '',
          left, pct(topPx), cardW, pct(258),
          { backgroundColor: '#ffffff', borderColor: '#c7a258', borderWidth: 1.5, borderStyle: 'solid', borderRadius: 20, boxShadow: '0 14px 32px rgba(31, 25, 21, 0.08)' },
          { binding: `${prefix}.card`, name: `Tarjeta mesa ${idx + 1}` }
        ),
        makeLayer(
          'image',
          gift.store || `Mesa ${idx + 1}`,
          left + cardW / 2 - 10, pct(topPx + 14), 20, pct(48),
          { objectFit: 'contain', backgroundColor: '#ffffff', borderRadius: 10, padding: 5, borderColor: '#e6dac4', borderWidth: 1, borderStyle: 'solid' },
          { binding: `${prefix}.image`, url: resolveGiftStoreLogo(gift, `${ASSET_DIR}/crest-monogram-seal.svg`), name: `Logo tienda ${idx + 1}` }
        ),
        makeLayer(
          'text',
          (gift.store || 'MESA DE REGALOS').toUpperCase(),
          innerLeft, pct(topPx + 70), innerW, pct(20),
          { fontFamily: bodyFont, fontSize: 9.5, fontWeight: 700, letterSpacing: 2, color: '#8f6a22', textAlign: 'center' },
          { binding: `${prefix}.store`, name: `Tienda ${idx + 1}` }
        ),
        makeLayer(
          'text',
          gift.title || gift.store || `Mesa ${idx + 1}`,
          innerLeft, pct(topPx + 94), innerW, pct(46),
          { fontFamily: displaySerif, fontSize: 15, fontWeight: 700, color: '#1f1915', textAlign: 'center', lineHeight: 1.24 },
          { binding: `${prefix}.title`, name: `Título mesa ${idx + 1}` }
        ),
        makeLayer(
          'text',
          gift.note || 'Gracias por acompañarnos en esta nueva etapa.',
          innerLeft, pct(topPx + 144), innerW, pct(46),
          { fontFamily: headingFont, fontSize: 14.5, fontStyle: 'italic', color: '#574c43', textAlign: 'center' },
          { binding: `${prefix}.note`, name: `Nota mesa ${idx + 1}` }
        ),
        makeLayer(
          'button',
          'ABRIR MESA',
          innerLeft + 1, pct(topPx + 198), innerW - 2, pct(40),
          { backgroundColor: '#1f1915', color: '#f3dfb2', fontFamily: bodyFont, fontSize: 9.8, fontWeight: 700, letterSpacing: 1.2, borderRadius: 30, borderColor: '#c7a258', borderWidth: 1.2, borderStyle: 'solid' },
          { binding: `${prefix}.open`, name: `Botón mesa ${idx + 1}`, url: gift.url || 'https://mesaderegalos.liverpool.com.mx' }
        )
      );
    });

    giftSec.layers.push(
      makeLayer(
        'shape',
        '',
        6, pct(envTop), 88, pct(298),
        { backgroundColor: '#1f1915', borderColor: '#c9a152', borderWidth: 1.8, borderStyle: 'solid', borderRadius: 24, boxShadow: '0 20px 44px rgba(31, 25, 21, 0.22)' },
        { binding: 'envelope.card', name: 'Cofre sobre digital' }
      ),
      makeLayer(
        'text',
        'Sobre Nupcial Digital',
        12, pct(envTop + 20), 76, pct(36),
        { fontFamily: displaySerif, fontSize: 20, fontWeight: 700, color: '#fbf8f2', textAlign: 'center' },
        { binding: 'display.gifts.envelopeTitle', name: 'Título sobre digital' }
      ),
      makeLayer(
        'text',
        envelope.bank ? `Banco: ${envelope.bank}` : 'Banco: BBVA Patrimonial',
        10, pct(envTop + 62), 38, pct(26),
        { fontFamily: bodyFont, fontSize: 11.5, fontWeight: 700, color: '#e6ca8a', textAlign: 'center' },
        { binding: 'envelope.bank', name: 'Banco' }
      ),
      makeLayer(
        'text',
        envelope.holder ? `Titular: ${envelope.holder}` : 'Titular: Sofía & Mateo',
        50, pct(envTop + 62), 40, pct(26),
        { fontFamily: bodyFont, fontSize: 11.5, fontWeight: 600, color: '#fbf8f2', textAlign: 'center' },
        { binding: 'envelope.holder', name: 'Titular' }
      ),
      makeLayer(
        'text',
        envelope.clabe ? `CLABE: ${envelope.clabe}` : 'CLABE: 012180001234567895',
        12, pct(envTop + 96), 76, pct(28),
        { fontFamily: 'monospace', fontSize: 12.5, fontWeight: 700, color: '#f3dfb2', textAlign: 'center' },
        { binding: 'envelope.clabe', name: 'CLABE interbancaria' }
      ),
      makeLayer(
        'text',
        envelope.note || 'Agradecemos de corazón tu muestra de afecto en el comienzo de nuestro hogar.',
        11, pct(envTop + 130), 78, pct(68),
        { fontFamily: headingFont, fontSize: 15.5, fontStyle: 'italic', color: '#d8cfc2', textAlign: 'center', lineHeight: 1.35 },
        { binding: 'envelope.note', name: 'Nota sobre digital' }
      ),
      makeLayer(
        'button',
        'COPIAR CLABE INTERBANCARIA',
        21, pct(envTop + 210), 58, pct(42),
        { backgroundColor: '#d4af62', color: '#191512', fontFamily: bodyFont, fontSize: 10.5, fontWeight: 700, letterSpacing: 1.3, borderRadius: 30 },
        { binding: 'envelope.copyClabe', name: 'Copiar CLABE' }
      ),
      makeLayer(
        'text',
        'Datos bancarios listos para copiar',
        20, pct(envTop + 260), 60, pct(24),
        { fontFamily: bodyFont, fontSize: 10.5, fontWeight: 600, color: '#e6ca8a', textAlign: 'center' },
        { binding: 'envelope.feedback', name: 'Feedback sobre' }
      )
    );
    sections.push(giftSec);
  }

  // =========================================================================
  // 10. LODGING — HOSPEDAJE SUGERIDO (640px)
  // =========================================================================
  if (settings.lodging !== false) {
    const hotels = content.lodging?.length
      ? content.lodging
      : [
          {
            name: 'Hotel Rosewood & Château Suites',
            description: 'A 5 minutos de la recepción principal con transporte privado y late check-out.',
            address: 'Calle Nemesio Diez 11, Centro Histórico · San Miguel de Allende',
            priceLabel: 'Tarifa preferencial desde $3,400 MXN',
            agreementLabel: 'Convenio Boda Sofía & Mateo',
            discountCode: 'CHATEAU27',
            services: ['Desayuno incluido', 'Valet Parking', 'Shuttle al evento'],
            url: 'https://maps.google.com/?q=Rosewood+San+Miguel+de+Allende',
            mapUrl: 'https://maps.google.com/?q=Rosewood+San+Miguel+de+Allende',
            imageUrl: BOUTIQUE_HOTEL_PHOTO
          }
        ];
    const cardH = 428;
    const totalHeight = Math.max(675, 208 + hotels.length * (cardH + 26));
    const pct = (px: number) => Number(((px / totalHeight) * 100).toFixed(2));

    const lodgSec = makeSection(
      'lodging',
      'Hospedaje Recomendado',
      '#fbf8f2',
      totalHeight,
      `${ASSET_DIR}/ivory-cotton-bg.svg`
    );
    lodgSec.pluginSettings = {
      eyebrow: 'CAPÍTULO IX · ESTANCIA',
      introText: 'Opciones de hospedaje con convenio preferencial para nuestros invitados.',
      primaryButtonText: 'RESERVAR HABITACIÓN',
      showPrice: true,
      showDiscount: true
    };
    lodgSec.layers.push(
      makeLayer(
        'text',
        'CAPÍTULO IX · ESTANCIA',
        12, pct(26), 76, pct(26),
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#8f6a22', textAlign: 'center' },
        { binding: 'display.lodging.eyebrow', name: 'Eyebrow hospedaje' }
      ),
      makeLayer(
        'text',
        'Hospedaje Recomendado',
        8, pct(56), 84, pct(68),
        { fontFamily: displaySerif, fontSize: 26, fontWeight: 700, color: '#1f1915', textAlign: 'center' },
        { binding: 'display.lodging.title', name: 'Título hospedaje' }
      )
    );

    hotels.forEach((hotel, idx) => {
      const topPx = 152 + idx * (cardH + 24);
      const prefix = `lodging.${idx}`;
      lodgSec.layers.push(
        makeLayer(
          'shape',
          '',
          6, pct(topPx), 88, pct(cardH),
          { backgroundColor: '#ffffff', borderColor: '#c7a258', borderWidth: 1.5, borderStyle: 'solid', borderRadius: 22, boxShadow: '0 18px 40px rgba(31, 25, 21, 0.08)' },
          { binding: `${prefix}.card`, name: `Tarjeta hotel ${idx + 1}` }
        ),
        makeLayer(
          'image',
          hotel.name || `Hotel ${idx + 1}`,
          10, pct(topPx + 22), 34, pct(168),
          { preserveAspectRatio: false, frameEnabled: true, objectFit: 'cover', borderRadius: 14, borderColor: '#c7a258', borderWidth: 1.4, borderStyle: 'solid' },
          { binding: `${prefix}.image`, url: hotel.imageUrl || BOUTIQUE_HOTEL_PHOTO, name: `Fotografía hotel ${idx + 1}` }
        ),
        makeLayer(
          'text',
          hotel.name || `Hotel ${idx + 1}`,
          47, pct(topPx + 22), 43, pct(46),
          { fontFamily: displaySerif, fontSize: 17, fontWeight: 700, color: '#1f1915', textAlign: 'left', lineHeight: 1.24 },
          { binding: `${prefix}.name`, name: `Nombre hotel ${idx + 1}` }
        ),
        makeLayer(
          'text',
          hotel.description || 'Estancia de lujo a minutos del recinto principal.',
          47, pct(topPx + 72), 43, pct(72),
          { fontFamily: bodyFont, fontSize: 11.5, color: '#4a4039', textAlign: 'left', lineHeight: 1.38 },
          { binding: `${prefix}.description`, name: `Descripción hotel ${idx + 1}` }
        ),
        makeLayer(
          'text',
          hotel.address || 'Centro Histórico',
          47, pct(topPx + 148), 43, pct(46),
          { fontFamily: bodyFont, fontSize: 10.5, fontWeight: 600, color: '#8f6a22', textAlign: 'left', lineHeight: 1.32 },
          { binding: `${prefix}.address`, name: `Dirección hotel ${idx + 1}` }
        ),
        makeLayer(
          'text',
          [hotel.priceLabel, hotel.discountCode ? `Código: ${hotel.discountCode}` : ''].filter(Boolean).join('  ·  ') || 'Tarifa preferencial disponible',
          11, pct(topPx + 208), 78, pct(48),
          { fontFamily: bodyFont, fontSize: 11, fontWeight: 700, color: '#1f1915', backgroundColor: '#f5ede0', borderRadius: 10, padding: 6, textAlign: 'center', borderColor: '#dfc387', borderWidth: 1, borderStyle: 'solid' },
          { binding: `${prefix}.discount`, name: `Convenio hotel ${idx + 1}` }
        ),
        makeLayer(
          'button',
          'RESERVAR CON CONVENIO',
          14, pct(topPx + 272), 72, pct(46),
          { backgroundColor: '#1f1915', color: '#f3dfb2', fontFamily: bodyFont, fontSize: 11, fontWeight: 700, letterSpacing: 1.4, borderRadius: 30, borderColor: '#c7a258', borderWidth: 1.2, borderStyle: 'solid' },
          { binding: `${prefix}.reserve`, name: `Reservar hotel ${idx + 1}`, url: hotel.url || 'https://maps.google.com' }
        ),
        makeLayer(
          'button',
          'VER UBICACIÓN EN MAPA',
          22, pct(topPx + 332), 56, pct(40),
          { backgroundColor: '#fbf8f2', color: '#1f1915', fontFamily: bodyFont, fontSize: 10, fontWeight: 700, borderRadius: 30, borderColor: '#c7a258', borderWidth: 1.2, borderStyle: 'solid' },
          { binding: `${prefix}.map`, name: `Mapa hotel ${idx + 1}`, url: hotel.mapUrl || 'https://maps.google.com' }
        )
      );
    });
    sections.push(lodgSec);
  }

  // =========================================================================
  // 11. GUEST PASS — BOLETO VIP CON QR & MESA (680px)
  // =========================================================================
  const passSec = makeSection(
    'guestPass',
    'Tu Pase VIP & Mesa',
    '#191512',
    680,
    `${ASSET_DIR}/espresso-couture-bg.svg`
  );
  passSec.pluginSettings = {
    eyebrow: 'CAPÍTULO X · PASE PERSONAL QR',
    introText: 'Consulta tu mesa asignada y descarga tu pase digital para recepción.',
    identifyButtonText: 'CONSULTAR MI PASE VIP',
    showGuestName: true,
    showGroup: true,
    showTable: true,
    showSeat: true,
    showCompanions: true,
    showQr: true,
    nativeFieldPartsSeparated: true
  };
  passSec.layers.push(
    makeLayer(
      'text',
      'CAPÍTULO X · PASE PERSONAL QR',
      12, 7.5, 76, 4.2,
      { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#e6ca8a', textAlign: 'center' },
      { binding: 'display.guestPass.eyebrow', name: 'Eyebrow pase' }
    ),
    makeLayer(
      'text',
      'Tu Pase VIP & Mesa',
      8, 12.5, 84, 8,
      { fontFamily: displaySerif, fontSize: 27, fontWeight: 700, color: '#fbf8f2', textAlign: 'center' },
      { binding: 'display.guestPass.title', name: 'Título pase' }
    ),
    makeLayer(
      'shape',
      '',
      7, 25, 86, 64,
      { backgroundColor: '#fbf8f2', borderColor: '#c9a152', borderWidth: 2, borderStyle: 'solid', borderRadius: 22, boxShadow: '0 22px 50px rgba(0, 0, 0, 0.48)' },
      { binding: 'pass.card', name: 'Boleto VIP Château d’Or' }
    ),
    makeLayer(
      'field',
      'Código QR',
      12, 33, 28, 36,
      { backgroundColor: '#ffffff', borderColor: '#c7a258', borderWidth: 1.5, borderStyle: 'solid', borderRadius: 14, padding: 8, textAlign: 'center' },
      { binding: 'pass.qr', name: 'QR de recepción' }
    ),
    makeLayer(
      'text',
      'Invitado de Honor',
      45, 33, 42, 7,
      { fontFamily: displaySerif, fontSize: 19, fontWeight: 700, color: '#1f1915', textAlign: 'left' },
      { binding: 'pass.name', name: 'Nombre invitado' }
    ),
    makeLayer(
      'text',
      'LISTA DE HONOR VIP',
      45, 41, 42, 4.4,
      { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: '#8f6a22', textAlign: 'left' },
      { binding: 'pass.group', name: 'Grupo invitado' }
    ),
    makeLayer(
      'text',
      'Mesa Imperial 05',
      45, 47, 42, 6.5,
      { fontFamily: displaySerif, fontSize: 17, fontWeight: 700, color: '#1f1915', textAlign: 'left' },
      { binding: 'pass.table', name: 'Mesa asignada' }
    ),
    makeLayer(
      'text',
      'Asientos A-11 y A-12',
      45, 54.5, 42, 5,
      { fontFamily: bodyFont, fontSize: 11.5, fontWeight: 600, color: '#4a4039', textAlign: 'left' },
      { binding: 'pass.seat', name: 'Asiento' }
    ),
    makeLayer(
      'text',
      '2 lugares reservados',
      45, 60.5, 42, 5,
      { fontFamily: bodyFont, fontSize: 11.5, fontWeight: 700, color: '#8f6a22', textAlign: 'left' },
      { binding: 'pass.companions', name: 'Lugares' }
    ),
    makeLayer(
      'text',
      'Ingresa tus datos para visualizar tu pase QR',
      14, 78.5, 72, 4.8,
      { fontFamily: bodyFont, fontSize: 11, fontWeight: 600, color: '#7a5c22', textAlign: 'center' },
      { binding: 'pass.feedback', name: 'Estado de verificación' }
    )
  );
  makeSeparatedFieldWithLabel(passSec.layers, 'pass.email', 'CORREO ELECTRÓNICO REGISTRADO', 'invitado@ejemplo.com', 14, 32, 72, 13.5, false);
  makeSeparatedFieldWithLabel(passSec.layers, 'pass.phone', 'TELÉFONO / WHATSAPP REGISTRADO', '55 0000 0000', 14, 48, 72, 13.5, false);
  passSec.layers.push(
    makeLayer(
      'button',
      'CONSULTAR MI PASE VIP',
      20, 65.5, 60, 8,
      { backgroundColor: '#1f1915', color: '#f3dfb2', fontFamily: bodyFont, fontSize: 11.5, fontWeight: 700, letterSpacing: 1.4, borderRadius: 30, borderColor: '#c9a152', borderWidth: 1.4, borderStyle: 'solid' },
      { binding: 'pass.identify', name: 'Identificar pase' }
    )
  );
  sections.push(passSec);

  // =========================================================================
  // 12. RSVP — CONFIRMACIÓN DE ASISTENCIA (960px)
  // =========================================================================
  if (settings.rsvp !== false) {
    const rsvpSec = makeSection(
      'rsvp',
      'Confirma tu Asistencia',
      '#fbf8f2',
      960,
      `${ASSET_DIR}/ivory-cotton-bg.svg`
    );
    rsvpSec.pluginSettings = {
      eyebrow: 'CAPÍTULO XI · RÉPONDEZ S’IL VOUS PLAÎT',
      introText: 'Agradecemos confirmar tu asistencia para reservar tus lugares en recepción.',
      primaryButtonText: 'CONFIRMAR MI ASISTENCIA',
      identifyButtonText: 'Continuar',
      showDietary: true,
      showMessage: true,
      nativeFieldPartsSeparated: true
    };
    const rsvpPartBase = (
      x: number,
      y: number,
      width: number,
      height: number,
      extras: Partial<VisualPluginPartDesign> = {}
    ): VisualPluginPartDesign => ({
      x,
      y,
      width,
      height,
      fontFamily: bodyFont,
      fontSize: 13,
      fontWeight: 500,
      color: '#1f1915',
      backgroundColor: '#faf7f0',
      borderColor: '#c7a258',
      borderWidth: 1.2,
      borderRadius: 12,
      padding: 10,
      textAlign: 'left',
      shape: 'rectangle',
      ...extras
    });
    rsvpSec.pluginDesign = {
      layout: 'free',
      minHeight: 740,
      parts: {
        eyebrow: rsvpPartBase(12, 5.2, 76, 4, { fontSize: 10, fontWeight: 700, textAlign: 'center', backgroundColor: 'transparent', borderWidth: 0, color: '#8f6a22' }),
        title: rsvpPartBase(8, 10, 84, 7.2, { fontFamily: displaySerif, fontSize: 27, fontWeight: 700, textAlign: 'center', backgroundColor: 'transparent', borderWidth: 0, color: '#1f1915' }),
        intro: rsvpPartBase(10, 17.6, 80, 5, { fontFamily: headingFont, fontSize: 18, textAlign: 'center', backgroundColor: 'transparent', borderWidth: 0, color: '#4a4039' }),
        name: rsvpPartBase(11, 29, 37.5, 12.5),
        contact: rsvpPartBase(51.5, 29, 37.5, 12.5),
        response: rsvpPartBase(11, 43.8, 52, 12.5, { variant: 'cards' }),
        companions: rsvpPartBase(65.5, 43.8, 23.5, 12.5),
        dietary: rsvpPartBase(11, 58.8, 37.5, 14),
        message: rsvpPartBase(51.5, 58.8, 37.5, 14),
        submit: rsvpPartBase(20, 76.2, 60, 7.5, { textAlign: 'center', fontWeight: 700, backgroundColor: '#1f1915', color: '#f3dfb2', borderColor: '#c7a258', borderWidth: 1.5, borderRadius: 30 }),
        feedback: rsvpPartBase(15, 85.5, 70, 4.5, { textAlign: 'center', backgroundColor: 'transparent', borderWidth: 0, fontSize: 12, color: '#1f1915' })
      }
    };

    rsvpSec.layers.push(
      makeLayer(
        'text',
        'CAPÍTULO XI · RÉPONDEZ S’IL VOUS PLAÎT',
        12, 4.5, 76, 3.8,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#8f6a22', textAlign: 'center' },
        { binding: 'display.rsvp.eyebrow', name: 'Eyebrow RSVP' }
      ),
      makeLayer(
        'text',
        'Confirma tu Asistencia',
        8, 8.8, 84, 7.6,
        { fontFamily: displaySerif, fontSize: 26, fontWeight: 700, color: '#1f1915', textAlign: 'center' },
        { binding: 'display.rsvp.title', name: 'Título RSVP' }
      ),
      makeLayer(
        'text',
        'Agradecemos confirmar tu asistencia para reservar tus lugares en recepción.',
        10, 16.8, 80, 7.6,
        { fontFamily: headingFont, fontSize: 17.5, fontWeight: 500, color: '#4a4039', textAlign: 'center' },
        { binding: 'display.rsvp.intro', name: 'Intro RSVP' }
      ),
      makeLayer(
        'shape',
        '',
        6, 26.8, 88, 67,
        { backgroundColor: '#ffffff', borderColor: '#c7a258', borderWidth: 1.8, borderStyle: 'solid', borderRadius: 24, boxShadow: '0 24px 56px rgba(31, 25, 21, 0.1)' },
        { binding: 'display.rsvp.card', name: 'Pliego RSVP' }
      ),
      makeLayer(
        'image',
        'Sello de confirmación RSVP',
        43.5, 23.0, 13, 7.6,
        { objectFit: 'contain', preserveAspectRatio: true },
        { binding: 'display.rsvp.seal', url: `${ASSET_DIR}/crest-monogram-seal.svg`, name: 'Sello RSVP' }
      )
    );

    makeSeparatedFieldWithLabel(rsvpSec.layers, 'rsvp.name', 'NOMBRE COMPLETO', 'Tu nombre y apellido', 11, 31.5, 37.5, 12.2, false);
    makeSeparatedFieldWithLabel(rsvpSec.layers, 'rsvp.email', 'CORREO O TELÉFONO', 'contacto@ejemplo.com', 51.5, 31.5, 37.5, 12.2, false);
    makeSeparatedFieldWithLabel(rsvpSec.layers, 'rsvp.response', '¿NOS ACOMPAÑARÁS?', 'Selecciona tu respuesta', 11, 45.5, 52, 12.2, false, {
      controlVariant: 'cards',
      textAlign: 'center',
      fontWeight: 700,
      fontSize: 11,
      padding: 6
    });
    makeSeparatedFieldWithLabel(rsvpSec.layers, 'rsvp.companions', 'ACOMPAÑANTES', '0', 65.5, 45.5, 23.5, 12.2, false);
    makeSeparatedFieldWithLabel(rsvpSec.layers, 'rsvp.dietaryRestrictions', 'ALERGIAS O MENÚ', 'Vegetariano, sin gluten...', 11, 60, 37.5, 13.8, false);
    makeSeparatedFieldWithLabel(rsvpSec.layers, 'rsvp.message', 'MENSAJE A LOS NOVIOS', 'Tus buenos deseos...', 51.5, 60, 37.5, 13.8, false);

    rsvpSec.layers.push(
      makeLayer(
        'button',
        'CONFIRMAR MI ASISTENCIA',
        20, 77, 60, 7.4,
        { backgroundColor: '#1f1915', color: '#f3dfb2', fontFamily: bodyFont, fontSize: 11.5, fontWeight: 700, letterSpacing: 1.5, borderRadius: 30, borderColor: '#c7a258', borderWidth: 1.4, borderStyle: 'solid', boxShadow: '0 12px 28px rgba(31, 25, 21, 0.22)' },
        { binding: 'rsvp.submit', name: 'Enviar RSVP' }
      ),
      makeLayer(
        'text',
        'Recibirás tu confirmación y pase QR al instante',
        14, 86, 72, 4.8,
        { fontFamily: bodyFont, fontSize: 11.5, fontWeight: 600, color: '#7a5c22', textAlign: 'center' },
        { binding: 'rsvp.feedback', name: 'Feedback RSVP' }
      )
    );
    sections.push(rsvpSec);
  }

  // =========================================================================
  // 13. DEDICATIONS — LIBRO DE HONOR (780px)
  // =========================================================================
  if (settings.dedications !== false) {
    const dedSec = makeSection(
      'dedications',
      'Libro de Dedicatorias',
      '#f4ede1',
      780,
      `${ASSET_DIR}/ivory-cotton-bg.svg`
    );
    dedSec.pluginSettings = {
      eyebrow: 'CAPÍTULO XII · LIBRO DE HONOR',
      introText: 'Déjanos unas palabras que guardaremos por siempre en nuestro corazón.',
      primaryButtonText: 'FIRMAR LIBRO DE HONOR',
      publicNameLabel: 'Tu nombre o familia',
      messageLabel: 'Tu mensaje',
      showWall: true,
      nativeFieldPartsSeparated: true
    };
    dedSec.layers.push(
      makeLayer(
        'text',
        'CAPÍTULO XII · LIBRO DE HONOR',
        12, 4.2, 76, 4,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#8f6a22', textAlign: 'center' },
        { binding: 'display.dedications.eyebrow', name: 'Eyebrow dedicatorias' }
      ),
      makeLayer(
        'text',
        'Dedicatorias & Buenos Deseos',
        8, 9, 84, 9.8,
        { fontFamily: displaySerif, fontSize: 25, fontWeight: 700, color: '#1f1915', textAlign: 'center' },
        { binding: 'display.dedications.title', name: 'Título dedicatorias' }
      ),
      makeLayer(
        'shape',
        '',
        7, 22, 86, 45,
        { backgroundColor: '#ffffff', borderColor: '#c7a258', borderWidth: 1.5, borderStyle: 'solid', borderRadius: 22, boxShadow: '0 18px 40px rgba(31, 25, 21, 0.08)' },
        { binding: 'dedication.card', name: 'Tarjeta libro de firmas' }
      )
    );
    makeSeparatedFieldWithLabel(dedSec.layers, 'dedication.publicName', 'TU NOMBRE O FAMILIA', 'Ej. Familia Morales', 11, 26, 34, 14, false);
    makeSeparatedFieldWithLabel(dedSec.layers, 'dedication.message', 'MENSAJE PARA LOS NOVIOS', 'Escribe tus mejores deseos...', 48, 26, 41, 22, false);
    dedSec.layers.push(
      makeLayer(
        'button',
        'FIRMAR LIBRO DE HONOR',
        22, 52, 56, 7.5,
        { backgroundColor: '#1f1915', color: '#f3dfb2', fontFamily: bodyFont, fontSize: 11, fontWeight: 700, letterSpacing: 1.4, borderRadius: 30, borderColor: '#c7a258', borderWidth: 1.4, borderStyle: 'solid' },
        { binding: 'dedication.submit', name: 'Enviar dedicatoria' }
      ),
      makeLayer(
        'text',
        'Tus palabras aparecerán en nuestro muro tras publicarse',
        14, 61, 72, 4.5,
        { fontFamily: bodyFont, fontSize: 11, fontWeight: 600, color: '#8f6a22', textAlign: 'center' },
        { binding: 'dedication.feedback', name: 'Feedback dedicatoria' }
      ),
      makeLayer(
        'field',
        'Muro de dedicatorias aprobadas',
        7, 70.5, 86, 23.5,
        { backgroundColor: '#ffffff', borderColor: '#c7a258', borderWidth: 1.2, borderStyle: 'solid', borderRadius: 18, padding: 14, color: '#1f1915' },
        { binding: 'dedication.wall', name: 'Muro de dedicatorias' }
      )
    );
    sections.push(dedSec);
  }

  // =========================================================================
  // 14. SONGS — CURADURÍA MUSICAL & CABINA DJ (740px)
  // =========================================================================
  if (settings.songRequests !== false) {
    const songSec = makeSection(
      'songs',
      'Curaduría Musical · DJ',
      '#191512',
      740,
      `${ASSET_DIR}/espresso-couture-bg.svg`
    );
    songSec.pluginSettings = {
      eyebrow: 'CAPÍTULO XIII · PISTA DE BAILE',
      introText: '¿Qué canción no puede faltar esta noche para celebrar en la pista?',
      primaryButtonText: 'ENVIAR CANCIÓN AL DJ',
      songLabel: 'Título de la canción',
      showSourceUrl: true,
      showArtist: true,
      showDedication: true,
      nativeFieldPartsSeparated: true
    };
    songSec.layers.push(
      makeLayer(
        'image',
        'Disco de vinilo dorado',
        42, 3.5, 16, 12,
        { objectFit: 'contain', preserveAspectRatio: true },
        { binding: 'display.songs.vinyl', url: `${ASSET_DIR}/gramophone-vinyl-gold.svg`, name: 'Vinilo dorado', animation: { type: 'pulse', duration: 3.2, delay: 0, repeat: true } }
      ),
      makeLayer(
        'text',
        'CAPÍTULO XIII · PISTA DE BAILE',
        12, 16.8, 76, 4,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 3, color: '#e6ca8a', textAlign: 'center' },
        { binding: 'display.songs.eyebrow', name: 'Eyebrow DJ' }
      ),
      makeLayer(
        'text',
        'Peticiones Musicales al DJ',
        8, 21.8, 84, 10,
        { fontFamily: displaySerif, fontSize: 25.5, fontWeight: 700, color: '#fbf8f2', textAlign: 'center' },
        { binding: 'display.songs.title', name: 'Título DJ' }
      ),
      makeLayer(
        'shape',
        '',
        7, 35, 86, 57.5,
        { backgroundColor: 'rgba(38, 31, 25, 0.95)', borderColor: '#c9a152', borderWidth: 1.6, borderStyle: 'solid', borderRadius: 22, boxShadow: '0 22px 48px rgba(0, 0, 0, 0.5)' },
        { binding: 'song.card', name: 'Consola DJ' }
      )
    );
    makeSeparatedFieldWithLabel(songSec.layers, 'song.title', 'CANCIÓN', 'Ej. Can’t Help Falling in Love', 11, 40, 37.5, 13, true);
    makeSeparatedFieldWithLabel(songSec.layers, 'song.sourceUrl', 'SPOTIFY O YOUTUBE', 'https://open.spotify.com/...', 51.5, 40, 37.5, 13, true);
    makeSeparatedFieldWithLabel(songSec.layers, 'song.artist', 'ARTISTA O GRUPO', 'Intérprete', 11, 55.5, 37.5, 13, true);
    makeSeparatedFieldWithLabel(songSec.layers, 'song.dedication', 'DEDICATORIA EN PISTA', 'Para abrir pista todos juntos...', 51.5, 55.5, 37.5, 13, true);
    songSec.layers.push(
      makeLayer(
        'button',
        'ENVIAR CANCIÓN AL DJ',
        22, 73, 56, 8,
        { backgroundColor: '#d4af62', color: '#191512', fontFamily: bodyFont, fontSize: 11.5, fontWeight: 700, letterSpacing: 1.5, borderRadius: 30 },
        { binding: 'song.submit', name: 'Enviar canción' }
      ),
      makeLayer(
        'text',
        'Tu sugerencia llegará directo a la cabina del DJ',
        14, 83.5, 72, 4.8,
        { fontFamily: bodyFont, fontSize: 11, fontWeight: 600, color: '#e6ca8a', textAlign: 'center' },
        { binding: 'song.feedback', name: 'Feedback DJ' }
      )
    );
    sections.push(songSec);
  }

  sections.forEach((sec) => {
    sec.pluginSettings = {
      ...(sec.pluginSettings || {}),
      chateauLayoutVersion: 1
    };
  });

  return {
    version: 1,
    active: true,
    mode: 'easy',
    presentationMode: 'continuous',
    responsiveMode: 'shared',
    theme: { ...CHATEAU_DOR_THEME },
    accessScreen: {
      templateKey: 'chateau-dor',
      enabled: true,
      backgroundType: 'image',
      backgroundColor: '#fbf8f2',
      backgroundImageUrl: `${ASSET_DIR}/ivory-cotton-bg.svg`,
      backgroundOverlayOpacity: 10,
      cardStyle: 'bordered',
      cardBgColor: '#ffffff',
      cardRadius: 24,
      primaryColor: '#b99246',
      accentColor: '#9a7329',
      textColor: '#1f1915',
      buttonBgColor: '#1f1915',
      buttonTextColor: '#f3dfb2',
      buttonRadius: 30,
      headingFont,
      bodyFont,
      showBadge: true,
      badgeText: '✦ CHÂTEAU D’OR · HAUTE COUTURE ✦',
      showIcon: true,
      iconName: 'sparkles',
      logoUrl: `${ASSET_DIR}/crest-monogram-seal.svg`,
      title: 'Invitación Personal de Gala',
      subtitle: 'Ingresa tu correo o teléfono registrado para abrir tu sobre digital y pase VIP.',
      inputLabel: 'Correo o teléfono registrado',
      inputPlaceholder: 'invitado@ejemplo.com o 55 0000 0000',
      buttonText: 'ABRIR INVITACIÓN'
    },
    sections
  };
}
