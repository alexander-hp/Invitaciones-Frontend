import {
  EventModel,
  InvitationContent,
  InvitationLocation,
  VisualInvitationDesign,
  VisualInvitationLayer,
  VisualInvitationLayerLayout,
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

export const CHATEAU_DOR_LAYOUT_VERSION = 2;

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

type DeviceBox = { x: number; y: number; width: number; height: number };
type ResponsiveBoxes = {
  mobile: DeviceBox;
  tablet?: Partial<DeviceBox>;
  desktop?: Partial<DeviceBox>;
};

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

  const buildLayouts = (boxes: ResponsiveBoxes): NonNullable<VisualInvitationLayer['layouts']> => {
    const mob: VisualInvitationLayerLayout = { ...boxes.mobile, rotation: 0 };
    const desk: VisualInvitationLayerLayout = {
      x: boxes.desktop?.x ?? mob.x,
      y: boxes.desktop?.y ?? mob.y,
      width: boxes.desktop?.width ?? mob.width,
      height: boxes.desktop?.height ?? mob.height,
      rotation: 0
    };
    const tab: VisualInvitationLayerLayout = {
      x: boxes.tablet?.x ?? Number(((mob.x + desk.x) / 2).toFixed(2)),
      y: boxes.tablet?.y ?? Number(((mob.y + desk.y) / 2).toFixed(2)),
      width: boxes.tablet?.width ?? Number(((mob.width + desk.width) / 2).toFixed(2)),
      height: boxes.tablet?.height ?? Number(((mob.height + desk.height) / 2).toFixed(2)),
      rotation: 0
    };
    return { mobile: mob, tablet: tab, desktop: desk };
  };

  const makeResponsiveLayer = (
    type: VisualLayerType,
    text: string,
    boxes: ResponsiveBoxes,
    style: VisualInvitationLayerStyle = {},
    extras: Partial<VisualInvitationLayer> = {}
  ): VisualInvitationLayer => {
    const layouts = buildLayouts(boxes);
    const m = layouts.mobile!;
    return {
      id: nextId('layer'),
      type,
      name: extras.name || text.trim().slice(0, 34) || type,
      text,
      x: m.x,
      y: m.y,
      width: m.width,
      height: m.height,
      layouts,
      rotation: extras.rotation ?? 0,
      zIndex: extras.zIndex ?? zCounter++,
      locked: Boolean(extras.locked),
      hidden: Boolean(extras.hidden),
      animation: extras.animation || { type: 'none', duration: 1, delay: 0, repeat: false },
      style: { opacity: 1, ...style },
      ...extras
    };
  };

  const makeCenteredText = (
    text: string,
    y: number,
    height: number,
    mobW: number,
    deskW: number,
    style: VisualInvitationLayerStyle,
    extras: Partial<VisualInvitationLayer> = {}
  ): VisualInvitationLayer =>
    makeResponsiveLayer(
      'text',
      text,
      {
        mobile: { x: Number(((100 - mobW) / 2).toFixed(2)), y, width: mobW, height },
        desktop: { x: Number(((100 - deskW) / 2).toFixed(2)), y, width: deskW, height }
      },
      { textAlign: 'center', ...style },
      extras
    );

  const makeSeparatedFieldWithLabel = (
    sectionLayers: VisualInvitationLayer[],
    binding: string,
    labelText: string,
    placeholder: string,
    boxes: ResponsiveBoxes,
    darkSurface = false,
    extras: Partial<VisualInvitationLayerStyle> = {}
  ) => {
    const layouts = buildLayouts(boxes);
    const splitBox = (b: VisualInvitationLayerLayout) => {
      const labelH = Math.min(4.4, Math.max(3.2, Number((b.height * 0.28).toFixed(2))));
      const inputY = Math.min(96, Number((b.y + labelH + 0.6).toFixed(2)));
      const inputH = Math.max(4.8, Number((b.height - labelH - 0.6).toFixed(2)));
      return {
        lbl: { x: b.x, y: b.y, width: b.width, height: labelH },
        inp: { x: b.x, y: inputY, width: b.width, height: inputH }
      };
    };

    const mSplit = splitBox(layouts.mobile!);
    const tSplit = splitBox(layouts.tablet!);
    const dSplit = splitBox(layouts.desktop!);

    sectionLayers.push(
      makeResponsiveLayer(
        'text',
        labelText,
        { mobile: mSplit.lbl, tablet: tSplit.lbl, desktop: dSplit.lbl },
        {
          fontFamily: bodyFont,
          fontSize: 9.5,
          fontWeight: 700,
          letterSpacing: 0.7,
          color: darkSurface ? '#e6ca8a' : '#7a5c22',
          textAlign: 'left',
          backgroundColor: 'transparent',
          borderWidth: 0,
          padding: 0
        },
        { name: `Etiqueta: ${labelText}`, binding: `display.label.${binding}` }
      ),
      makeResponsiveLayer(
        'field',
        labelText,
        { mobile: mSplit.inp, tablet: tSplit.inp, desktop: dSplit.inp },
        {
          fontFamily: bodyFont,
          fontSize: 12.5,
          fontWeight: 500,
          color: darkSurface ? '#fbf8f2' : '#1f1915',
          backgroundColor: darkSurface ? 'rgba(255, 250, 240, 0.08)' : '#faf7f0',
          borderColor: darkSurface ? 'rgba(212, 175, 98, 0.55)' : '#c7a258',
          borderWidth: 1.2,
          borderStyle: 'solid',
          borderRadius: 12,
          padding: 10,
          textAlign: 'left',
          showLabel: false,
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

  // Ensure Welcome message and Story body are distinct even if legacy draft copied storyBody into message
  const hasDistinctMessage =
    Boolean(content.message?.trim()) &&
    content.message?.trim() !== content.storyBody?.trim();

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
    makeResponsiveLayer(
      'text',
      'ÉDITION HAUTE COUTURE',
      {
        mobile: { x: 7, y: 2.7, width: 50, height: 2.8 },
        desktop: { x: 16, y: 2.7, width: 34, height: 2.8 }
      },
      { fontFamily: bodyFont, fontSize: 9.5, fontWeight: 700, letterSpacing: 2.2, color: '#8f6a22', textAlign: 'left' },
      { name: 'Cabecera editorial izq' }
    ),
    makeResponsiveLayer(
      'text',
      'CHÂTEAU D’OR',
      {
        mobile: { x: 60, y: 2.7, width: 33, height: 2.8 },
        desktop: { x: 54, y: 2.7, width: 30, height: 2.8 }
      },
      { fontFamily: displaySerif, fontSize: 10, fontWeight: 700, letterSpacing: 2.4, color: '#1f1915', textAlign: 'right' },
      { name: 'Cabecera editorial der' }
    ),
    makeResponsiveLayer(
      'shape',
      '',
      {
        mobile: { x: 7, y: 5.8, width: 86, height: 0.18 },
        desktop: { x: 16, y: 5.8, width: 68, height: 0.18 }
      },
      { backgroundColor: '#c7a258', shapeKind: 'rectangle' },
      { name: 'Filete superior champagne' }
    ),
    // Paspartú marfil en arco — vertical portrait ratio on mobile, tablet, AND desktop!
    makeResponsiveLayer(
      'shape',
      '',
      {
        mobile: { x: 13.5, y: 8.2, width: 73, height: 44.6 },
        tablet: { x: 26.5, y: 8.2, width: 47, height: 44.6 },
        desktop: { x: 34.5, y: 8.2, width: 31, height: 44.6 }
      },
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
    makeResponsiveLayer(
      'image',
      'Retrato editorial de los novios',
      {
        mobile: { x: 16, y: 9.6, width: 68, height: 41.8 },
        tablet: { x: 28.5, y: 9.6, width: 43, height: 41.8 },
        desktop: { x: 36, y: 9.6, width: 28, height: 41.8 }
      },
      {
        preserveAspectRatio: false,
        frameEnabled: true,
        objectFit: 'cover',
        objectPositionX: 50,
        objectPositionY: 32,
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
    makeResponsiveLayer(
      'image',
      'Marco arquitectónico dorado en arco',
      {
        mobile: { x: 11, y: 7.1, width: 78, height: 46.8 },
        tablet: { x: 24.5, y: 7.1, width: 51, height: 46.8 },
        desktop: { x: 33.2, y: 7.1, width: 33.6, height: 46.8 }
      },
      { preserveAspectRatio: true, objectFit: 'contain' },
      { url: `${ASSET_DIR}/couture-arch-frame.svg`, name: 'Arco arquitectónico dorado', locked: true }
    ),
    makeResponsiveLayer(
      'image',
      'Sello imperial de lacre y laurel',
      {
        mobile: { x: 41, y: 49.8, width: 18, height: 9.0 },
        tablet: { x: 44, y: 49.8, width: 12, height: 9.0 },
        desktop: { x: 45.5, y: 49.8, width: 9, height: 9.0 }
      },
      { objectFit: 'contain', preserveAspectRatio: true },
      { url: `${ASSET_DIR}/crest-monogram-seal.svg`, name: 'Sello imperial de lacre y laurel' }
    ),
    makeCenteredText(
      'CELEBRACIÓN DE NUESTRA BODA',
      59.8, 3.6, 82, 54,
      { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#8f6a22' },
      { name: 'Subtítulo superior' }
    ),
    makeCenteredText(
      titleToken,
      63.8, 11.8, 88, 60,
      {
        fontFamily: headingFont,
        fontSize: 40,
        fontWeight: 700,
        letterSpacing: 0.6,
        lineHeight: 1.06,
        color: '#1f1915'
      },
      { name: 'Nombres de los novios' }
    ),
    makeResponsiveLayer(
      'image',
      'Divisor ornamental en oro',
      {
        mobile: { x: 22, y: 76.0, width: 56, height: 3.8 },
        tablet: { x: 30, y: 76.0, width: 40, height: 3.8 },
        desktop: { x: 36, y: 76.0, width: 28, height: 3.8 }
      },
      { objectFit: 'contain', preserveAspectRatio: true },
      { url: `${ASSET_DIR}/filigree-divider-gold.svg`, name: 'Divisor filigrana de oro' }
    ),
    makeCenteredText(
      '{{event.date}}',
      80.5, 4.6, 80, 50,
      { fontFamily: displaySerif, fontSize: 13, fontWeight: 700, letterSpacing: 2.4, color: '#6e521e' },
      { name: 'Fecha del evento' }
    ),
    makeResponsiveLayer(
      'button',
      'AGENDAR FECHA',
      {
        mobile: { x: 53.5, y: 87.6, width: 38.5, height: 6.4 },
        tablet: { x: 51.5, y: 87.6, width: 27, height: 6.4 },
        desktop: { x: 51, y: 87.6, width: 21, height: 6.4 }
      },
      {
        backgroundColor: '#ffffff',
        color: '#1f1915',
        fontFamily: bodyFont,
        fontSize: 10.2,
        fontWeight: 700,
        letterSpacing: 1.2,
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
      makeResponsiveLayer(
        'button',
        'CONFIRMAR ASISTENCIA',
        {
          mobile: { x: 8, y: 87.6, width: 43, height: 6.4 },
          tablet: { x: 21.5, y: 87.6, width: 28, height: 6.4 },
          desktop: { x: 28, y: 87.6, width: 21, height: 6.4 }
        },
        {
          backgroundColor: '#1f1915',
          color: '#f3dfb2',
          fontFamily: bodyFont,
          fontSize: 10.2,
          fontWeight: 700,
          letterSpacing: 1.2,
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
      responsiveMode: 'independent',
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
    makeResponsiveLayer(
      'shape',
      '',
      {
        mobile: { x: 6, y: 7, width: 88, height: 86 },
        tablet: { x: 12, y: 7, width: 76, height: 86 },
        desktop: { x: 19, y: 7, width: 62, height: 86 }
      },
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
    makeCenteredText(
      'CAPÍTULO I · PRELUDIO NUPCIAL',
      12, 4.5, 74, 50,
      { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.6, color: '#8f6a22' },
      { name: 'Capítulo I' }
    ),
    makeCenteredText(
      'Con la bendición de Dios y el amor de nuestras familias',
      17.5, 12.5, 78, 50,
      { fontFamily: displaySerif, fontSize: 18.5, fontWeight: 700, color: '#1f1915', lineHeight: 1.28 },
      { name: 'Encabezado de bendición' }
    ),
    makeCenteredText(
      hasDistinctMessage
        ? '{{invitation.message}}'
        : 'Con inmensa alegría y el cariño de nuestros padres, tenemos el honor de invitarles a celebrar nuestra unión matrimonial y ser testigos del inicio de nuestra nueva familia.',
      31.5, 29.5, 76, 48,
      {
        fontFamily: headingFont,
        fontSize: 17.5,
        fontWeight: 500,
        lineHeight: 1.46,
        color: '#3d342d'
      },
      { name: 'Mensaje de bienvenida' }
    ),
    makeResponsiveLayer(
      'image',
      'Divisor de filigrana dorada',
      {
        mobile: { x: 25, y: 62.5, width: 50, height: 4.5 },
        tablet: { x: 33, y: 62.5, width: 34, height: 4.5 },
        desktop: { x: 37, y: 62.5, width: 26, height: 4.5 }
      },
      { objectFit: 'contain', preserveAspectRatio: true },
      { url: `${ASSET_DIR}/filigree-divider-gold.svg`, name: 'Divisor filigrana' }
    ),
    makeCenteredText(
      hostsLine,
      68.5, 8.5, 78, 50,
      { fontFamily: bodyFont, fontSize: 9.8, fontWeight: 700, letterSpacing: 1.7, lineHeight: 1.45, color: '#7a5c22' },
      { name: 'Familias anfitrionas' }
    ),
    makeCenteredText(
      'Con todo nuestro cariño',
      78, 12.5, 76, 48,
      { fontFamily: scriptFont, fontSize: 27, fontWeight: 400, color: '#9a7329' },
      { name: 'Firma caligráfica' }
    )
  );
  sections.push(welcome);

  // =========================================================================
  // 3. COUNTDOWN — RELOJ DE GALA COUTURE (490px — limpio y sin texto contradictorio)
  // =========================================================================
  const countdownSec = makeSection(
    'countdown',
    'Cuenta Regresiva',
    '#191512',
    490,
    `${ASSET_DIR}/espresso-couture-bg.svg`
  );
  countdownSec.pluginSettings = {
    eyebrow: 'CAPÍTULO II · LA GRAN VELADA',
    introText: 'Cada instante nos acerca al momento de celebrar juntos.',
    expiredText: '¡El gran día ha llegado!'
  };
  countdownSec.layers.push(
    makeCenteredText(
      'CAPÍTULO II · LA GRAN VELADA',
      6.5, 5, 78, 52,
      { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#e6ca8a' },
      { binding: 'display.countdown.eyebrow', name: 'Eyebrow cuenta regresiva' }
    ),
    makeCenteredText(
      'La Cuenta Regresiva',
      12.5, 11.5, 84, 54,
      { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, color: '#fbf8f2', letterSpacing: 1.2 },
      { binding: 'display.countdown.title', name: 'Título cuenta regresiva' }
    ),
    makeCenteredText(
      'Cada instante nos acerca al momento de celebrar juntos.',
      25, 10.5, 80, 52,
      { fontFamily: headingFont, fontSize: 17, fontWeight: 500, color: '#d8cfc2' },
      { binding: 'display.countdown.intro', name: 'Intro cuenta regresiva' }
    ),
    makeResponsiveLayer(
      'shape',
      '',
      {
        mobile: { x: 5, y: 38.5, width: 90, height: 50 },
        tablet: { x: 14, y: 38.5, width: 72, height: 50 },
        desktop: { x: 22, y: 38.5, width: 56, height: 50 }
      },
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
      { mX: 8, dX: 24.5, key: 'Days', bind: 'countdown.days', lblBind: 'display.countdown.daysLabel', val: '110', lbl: 'DÍAS' },
      { mX: 29.5, dX: 37.5, key: 'Hours', bind: 'countdown.hours', lblBind: 'display.countdown.hoursLabel', val: '05', lbl: 'HORAS' },
      { mX: 51, dX: 50.5, key: 'Minutes', bind: 'countdown.minutes', lblBind: 'display.countdown.minutesLabel', val: '18', lbl: 'MINUTOS' },
      { mX: 72.5, dX: 63.5, key: 'Seconds', bind: 'countdown.seconds', lblBind: 'display.countdown.secondsLabel', val: '42', lbl: 'SEGUNDOS' }
    ].flatMap((c) => [
      makeResponsiveLayer(
        'shape',
        '',
        {
          mobile: { x: c.mX, y: 43.5, width: 19.5, height: 40 },
          desktop: { x: c.dX, y: 43.5, width: 12, height: 40 }
        },
        { backgroundColor: '#fbf8f2', borderColor: '#c9a152', borderWidth: 1.4, borderStyle: 'solid', borderRadius: 20, boxShadow: '0 8px 20px rgba(0,0,0,0.28)' },
        { binding: `display.countdown.card${c.key}`, name: `Medallón ${c.lbl}` }
      ),
      makeResponsiveLayer(
        'text',
        c.val,
        {
          mobile: { x: c.mX, y: 48, width: 19.5, height: 19 },
          desktop: { x: c.dX, y: 48, width: 12, height: 19 }
        },
        { fontFamily: displaySerif, fontSize: 26, fontWeight: 700, color: '#1f1915', textAlign: 'center' },
        { binding: c.bind, name: c.lbl }
      ),
      makeResponsiveLayer(
        'text',
        c.lbl,
        {
          mobile: { x: c.mX, y: 68.5, width: 19.5, height: 10 },
          desktop: { x: c.dX, y: 68.5, width: 12, height: 10 }
        },
        { fontFamily: bodyFont, fontSize: 8.8, fontWeight: 700, letterSpacing: 1.5, color: '#8f6a22', textAlign: 'center' },
        { binding: c.lblBind, name: `Etiqueta ${c.lbl}` }
      )
    ]),
    makeCenteredText(
      '¡El gran día ha llegado!',
      54, 16, 76, 48,
      { fontFamily: scriptFont, fontSize: 30, fontWeight: 400, color: '#e6ca8a' },
      { binding: 'countdown.expired', name: 'Texto al finalizar', hidden: true }
    )
  );
  sections.push(countdownSec);

  // =========================================================================
  // 4. STORY — NUESTRA HISTORIA (690px)
  // =========================================================================
  if (settings.story !== false) {
    const storySec = makeSection(
      'story',
      content.storyTitle || 'Nuestra Historia',
      '#fbf8f2',
      690,
      `${ASSET_DIR}/ivory-cotton-bg.svg`
    );
    storySec.layers.push(
      makeCenteredText(
        'CAPÍTULO III · NUESTRO CAMINO',
        4.5, 4, 80, 52,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#8f6a22' },
        { name: 'Capítulo III' }
      ),
      makeCenteredText(
        content.storyTitle ? '{{invitation.storyTitle}}' : 'Unidos por el Destino',
        9.2, 8.5, 84, 56,
        { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, color: '#1f1915', letterSpacing: 1.2 },
        { name: 'Título historia' }
      ),
      makeResponsiveLayer(
        'image',
        'Fotografía romántica de nuestra historia',
        {
          mobile: { x: 20, y: 19, width: 60, height: 37.5 },
          tablet: { x: 30, y: 19, width: 40, height: 37.5 },
          desktop: { x: 35.5, y: 19, width: 29, height: 37.5 }
        },
        {
          preserveAspectRatio: false,
          frameEnabled: true,
          objectFit: 'cover',
          objectPositionX: 50,
          objectPositionY: 22,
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
      makeResponsiveLayer(
        'shape',
        '',
        {
          mobile: { x: 7, y: 59.5, width: 86, height: 33.5 },
          tablet: { x: 14, y: 59.5, width: 72, height: 33.5 },
          desktop: { x: 20, y: 59.5, width: 60, height: 33.5 }
        },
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
      makeCenteredText(
        content.storyBody
          ? '{{invitation.storyBody}}'
          : 'Desde aquella primera conversación supimos que nuestros caminos estaban hechos para encontrarse. Hoy celebramos la promesa de construir una vida llena de complicidad, luz y amor eterno.',
        63, 26.5, 76, 50,
        {
          fontFamily: headingFont,
          fontSize: 17.5,
          fontWeight: 500,
          lineHeight: 1.46,
          color: '#2e2620'
        },
        { name: 'Relato de la historia' }
      )
    );
    sections.push(storySec);
  }

  // =========================================================================
  // 5. GALLERY — GALERÍA EDITORIAL VOGUE (890px)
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
    const totalHeight = Math.max(890, 224 + rows * 326);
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
      makeCenteredText(
        'CAPÍTULO IV · PORTAFOLIO',
        pct(26), pct(26), 76, 50,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#8f6a22' },
        { binding: 'display.gallery.eyebrow', name: 'Eyebrow galería' }
      ),
      makeCenteredText(
        'Galería Editorial',
        pct(56), pct(64), 84, 54,
        { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, color: '#1f1915', letterSpacing: 1.2 },
        { binding: 'display.gallery.title', name: 'Título galería' }
      ),
      makeCenteredText(
        'Instantes atesorados rumbo a nuestra celebración.',
        pct(122), pct(52), 80, 52,
        { fontFamily: headingFont, fontSize: 17, fontWeight: 500, color: '#4a4039' },
        { binding: 'display.gallery.intro', name: 'Intro galería' }
      )
    );

    rawGallery.forEach((item, idx) => {
      const isOdd = rawGallery.length % 2 === 1 && idx === rawGallery.length - 1;
      const mLeft = isOdd ? 28.5 : idx % 2 === 0 ? 5.5 : 51.5;
      const mW = 43;
      const dLeft = isOdd ? 35.5 : idx % 2 === 0 ? 19 : 52;
      const dW = 29;
      const topPx = 194 + Math.floor(idx / 2) * 316;
      const prefix = `gallery.item.${idx}`;

      galSec.layers.push(
        makeResponsiveLayer(
          'shape',
          '',
          {
            mobile: { x: mLeft, y: pct(topPx), width: mW, height: pct(296) },
            desktop: { x: dLeft, y: pct(topPx), width: dW, height: pct(296) }
          },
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
        makeResponsiveLayer(
          'image',
          item.title || `Fotografía ${idx + 1}`,
          {
            mobile: { x: mLeft + 2.5, y: pct(topPx + 14), width: mW - 5, height: pct(198) },
            desktop: { x: dLeft + 1.8, y: pct(topPx + 14), width: dW - 3.6, height: pct(198) }
          },
          {
            preserveAspectRatio: false,
            frameEnabled: true,
            objectFit: 'cover',
            objectPositionX: 50,
            objectPositionY: 24,
            borderRadius: 13,
            borderColor: '#dfc387',
            borderWidth: 1.2,
            borderStyle: 'solid'
          },
          { binding: `${prefix}.image`, url: item.url || coverUrl, name: `Fotografía ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          item.title || `Retrato 0${idx + 1}`,
          {
            mobile: { x: mLeft + 2, y: pct(topPx + 218), width: mW - 4, height: pct(38) },
            desktop: { x: dLeft + 1.5, y: pct(topPx + 218), width: dW - 3, height: pct(38) }
          },
          { fontFamily: displaySerif, fontSize: 12, fontWeight: 700, color: '#1f1915', textAlign: 'center', lineHeight: 1.25 },
          { binding: `${prefix}.title`, name: `Título foto ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          item.description || 'Colección Château d’Or',
          {
            mobile: { x: mLeft + 2, y: pct(topPx + 258), width: mW - 4, height: pct(26) },
            desktop: { x: dLeft + 1.5, y: pct(topPx + 258), width: dW - 3, height: pct(26) }
          },
          { fontFamily: headingFont, fontSize: 13.5, fontStyle: 'italic', color: '#8f6a22', textAlign: 'center' },
          { binding: `${prefix}.description`, name: `Subtítulo foto ${idx + 1}` }
        )
      );
    });
    sections.push(galSec);
  }

  // =========================================================================
  // 6. LOCATIONS — RECINTOS & ARQUITECTURA (835px)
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
            wazeUrl: 'https://waze.com/ul?q=San+Miguel+de+Allende',
            imageUrl: CEREMONY_ETCHING
          },
          {
            type: 'Recepción & Gala',
            name: event?.venue?.name || 'Château d’Or · Gran Orangerie',
            address: event?.venue?.address || 'Camino Real del Valle Km 14, San Miguel de Allende',
            notes: 'Servicio de Valet Parking en acceso principal.',
            mapUrl: event?.venue?.mapUrl || 'https://maps.google.com/?q=San+Miguel+de+Allende',
            wazeUrl: 'https://waze.com/ul?q=San+Miguel+de+Allende',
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
      makeCenteredText(
        'CAPÍTULO V · COORDENADAS',
        pct(26), pct(26), 76, 50,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#e6ca8a' },
        { binding: 'display.locations.eyebrow', name: 'Eyebrow ubicaciones' }
      ),
      makeCenteredText(
        'Recintos de la Celebración',
        pct(56), pct(70), 84, 56,
        { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, color: '#fbf8f2', letterSpacing: 1.2 },
        { binding: 'display.locations.title', name: 'Título ubicaciones' }
      ),
      makeCenteredText(
        'Consulta los recintos y abre tu navegador preferido con un toque.',
        pct(130), pct(54), 80, 52,
        { fontFamily: headingFont, fontSize: 17, fontWeight: 500, color: '#d8cfc2' },
        { binding: 'display.locations.intro', name: 'Intro ubicaciones' }
      )
    );

    configuredLocations.forEach((loc, idx) => {
      const mLeft = isSingle ? 10 : idx % 2 === 0 ? 5 : 51;
      const mW = isSingle ? 80 : 44;
      const dLeft = isSingle ? 28 : idx % 2 === 0 ? 15.5 : 51.5;
      const dW = isSingle ? 44 : 33;
      const topPx = 204 + (isSingle ? 0 : Math.floor(idx / 2) * (cardHeightPx + 32));
      const prefix = `location.${idx}`;
      const fallbackArt = idx === 0 ? CEREMONY_ETCHING : RECEPTION_ETCHING;

      locSec.layers.push(
        makeResponsiveLayer(
          'shape',
          '',
          {
            mobile: { x: mLeft, y: pct(topPx), width: mW, height: pct(cardHeightPx) },
            desktop: { x: dLeft, y: pct(topPx), width: dW, height: pct(cardHeightPx) }
          },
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
        makeResponsiveLayer(
          'text',
          (loc.type || (idx === 0 ? 'CEREMONIA RELIGIOSA' : 'RECEPCIÓN & GALA')).toUpperCase(),
          {
            mobile: { x: mLeft + 2.8, y: pct(topPx + 18), width: mW - 5.6, height: pct(24) },
            desktop: { x: dLeft + 2.5, y: pct(topPx + 18), width: dW - 5, height: pct(24) }
          },
          { fontFamily: bodyFont, fontSize: 9, fontWeight: 700, letterSpacing: 2, color: '#8f6a22', textAlign: 'center' },
          { binding: `display.locations.badge.${idx}`, name: `Insignia sede ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'image',
          loc.name || `Sede ${idx + 1}`,
          {
            mobile: { x: mLeft + 4, y: pct(topPx + 46), width: mW - 8, height: pct(148) },
            desktop: { x: dLeft + 4, y: pct(topPx + 46), width: dW - 8, height: pct(154) }
          },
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
        makeResponsiveLayer(
          'text',
          loc.name || `Recinto ${idx + 1}`,
          {
            mobile: { x: mLeft + 2.8, y: pct(topPx + 204), width: mW - 5.6, height: pct(52) },
            desktop: { x: dLeft + 2.5, y: pct(topPx + 208), width: dW - 5, height: pct(50) }
          },
          { fontFamily: displaySerif, fontSize: isSingle ? 19 : 15, fontWeight: 700, color: '#1f1915', textAlign: 'center', lineHeight: 1.24 },
          { binding: `${prefix}.name`, name: `Nombre sede ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          loc.address || 'Dirección confirmada del evento',
          {
            mobile: { x: mLeft + 2.8, y: pct(topPx + 260), width: mW - 5.6, height: pct(56) },
            desktop: { x: dLeft + 2.5, y: pct(topPx + 262), width: dW - 5, height: pct(54) }
          },
          { fontFamily: bodyFont, fontSize: 11.2, fontWeight: 500, color: '#4a4039', textAlign: 'center', lineHeight: 1.36 },
          { binding: `${prefix}.address`, name: `Dirección sede ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          loc.notes || 'Valet parking y recepción en puerta principal.',
          {
            mobile: { x: mLeft + 2.8, y: pct(topPx + 320), width: mW - 5.6, height: pct(60) },
            desktop: { x: dLeft + 2.5, y: pct(topPx + 320), width: dW - 5, height: pct(58) }
          },
          { fontFamily: headingFont, fontSize: 14.5, fontStyle: 'italic', color: '#8f6a22', textAlign: 'center', lineHeight: 1.28 },
          { binding: `${prefix}.notes`, name: `Notas sede ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'button',
          'ABRIR GOOGLE MAPS',
          {
            mobile: { x: mLeft + 3.8, y: pct(topPx + 388), width: mW - 7.6, height: pct(42) },
            desktop: { x: dLeft + 5, y: pct(topPx + 388), width: dW - 10, height: pct(42) }
          },
          {
            backgroundColor: '#1f1915',
            color: '#f3dfb2',
            fontFamily: bodyFont,
            fontSize: 9.8,
            fontWeight: 700,
            letterSpacing: 1.2,
            borderRadius: 30,
            borderColor: '#c9a152',
            borderWidth: 1.2,
            borderStyle: 'solid'
          },
          { binding: `${prefix}.map`, name: `Mapa sede ${idx + 1}`, url: loc.mapUrl || 'https://maps.google.com' }
        ),
        makeResponsiveLayer(
          'button',
          'IR CON WAZE',
          {
            mobile: { x: mLeft + 5.8, y: pct(topPx + 438), width: mW - 11.6, height: pct(36) },
            desktop: { x: dLeft + 7, y: pct(topPx + 438), width: dW - 14, height: pct(36) }
          },
          {
            backgroundColor: '#ffffff',
            color: '#1f1915',
            fontFamily: bodyFont,
            fontSize: 9.5,
            fontWeight: 700,
            letterSpacing: 1.1,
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
  // 7. ITINERARY — PROGRAMA DE LA CELEBRACIÓN (825px)
  // =========================================================================
  if (settings.itinerary !== false) {
    const items = content.itinerary?.length
      ? content.itinerary
      : [
          { time: '17:00 HRS', title: 'Ceremonia Religiosa', description: 'Intercambio de votos y bendición nupcial.', icon: '✦', locationLabel: 'Capilla', locationUrl: 'https://maps.google.com' },
          { time: '19:00 HRS', title: 'Cóctel en los Jardines', description: 'Copa de champagne y cuarteto de cuerdas.', icon: '🥂', locationLabel: 'Jardín', locationUrl: 'https://maps.google.com' },
          { time: '20:30 HRS', title: 'Banquete & Primer Baile', description: 'Cena de gala de cuatro tiempos y brindis.', icon: '🍽', locationLabel: 'Salón', locationUrl: 'https://maps.google.com' },
          { time: '22:30 HRS', title: 'Velada & Pista Abierta', description: 'Música en vivo y celebración toda la noche.', icon: '✨', locationLabel: 'Pista', locationUrl: 'https://maps.google.com' }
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
      makeCenteredText(
        'CAPÍTULO VI · PROGRAMA',
        pct(26), pct(26), 76, 50,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#8f6a22' },
        { binding: 'display.itinerary.eyebrow', name: 'Eyebrow itinerario' }
      ),
      makeCenteredText(
        'Orden de la Celebración',
        pct(56), pct(68), 84, 54,
        { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, color: '#1f1915', letterSpacing: 1.2 },
        { binding: 'display.itinerary.title', name: 'Título itinerario' }
      ),
      makeCenteredText(
        'Los momentos principales que compartiremos en nuestra celebración.',
        pct(128), pct(54), 80, 52,
        { fontFamily: headingFont, fontSize: 17, fontWeight: 500, color: '#4a4039' },
        { binding: 'display.itinerary.intro', name: 'Intro itinerario' }
      ),
      // Golden vertical spine centered directly through the circular timeline medallions on every viewport!
      makeResponsiveLayer(
        'shape',
        '',
        {
          mobile: { x: 10.6, y: pct(215), width: 0.45, height: pct(items.length * rowH - 56) },
          tablet: { x: 16.5, y: pct(215), width: 0.3, height: pct(items.length * rowH - 56) },
          desktop: { x: 22.5, y: pct(215), width: 0.22, height: pct(items.length * rowH - 56) }
        },
        { backgroundColor: '#c7a258', shapeKind: 'rectangle' },
        { binding: 'display.itinerary.spine', name: 'Eje dorado del itinerario' }
      )
    );

    items.forEach((item, idx) => {
      const topPx = 200 + idx * rowH;
      const prefix = `itinerary.${idx}`;
      const isDarkCard = idx % 2 === 1;

      itinSec.layers.push(
        makeResponsiveLayer(
          'shape',
          '',
          {
            mobile: { x: 17, y: pct(topPx), width: 77, height: pct(128) },
            tablet: { x: 22, y: pct(topPx), width: 64, height: pct(128) },
            desktop: { x: 27, y: pct(topPx), width: 53, height: pct(128) }
          },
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
        // Perfectly 1:1 round medallion on mobile (~38x38), tablet (~38x38), and desktop (~38x38)!
        makeResponsiveLayer(
          'text',
          item.icon || '✦',
          {
            mobile: { x: 6, y: pct(topPx + 45), width: 9.6, height: pct(38) },
            tablet: { x: 14.1, y: pct(topPx + 45), width: 5.0, height: pct(38) },
            desktop: { x: 20.8, y: pct(topPx + 45), width: 3.5, height: pct(38) }
          },
          {
            fontFamily: displaySerif,
            fontSize: 13.5,
            fontWeight: 700,
            color: '#1f1915',
            backgroundColor: '#ebd29c',
            borderRadius: 999,
            borderColor: '#ffffff',
            borderWidth: 1.6,
            borderStyle: 'solid',
            textAlign: 'center',
            boxShadow: '0 4px 12px rgba(31, 25, 21, 0.14)'
          },
          { binding: `${prefix}.icon`, name: `Icono momento ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          item.time || `1${7 + idx}:00 HRS`,
          {
            mobile: { x: 20.5, y: pct(topPx + 14), width: 34, height: pct(24) },
            tablet: { x: 25.5, y: pct(topPx + 14), width: 28, height: pct(24) },
            desktop: { x: 30, y: pct(topPx + 14), width: 22, height: pct(24) }
          },
          { fontFamily: bodyFont, fontSize: 10.5, fontWeight: 700, letterSpacing: 1.8, color: isDarkCard ? '#e6ca8a' : '#8f6a22', textAlign: 'left' },
          { binding: `${prefix}.time`, name: `Hora momento ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          item.title || `Momento ${idx + 1}`,
          {
            mobile: { x: 20.5, y: pct(topPx + 40), width: 49, height: pct(34) },
            tablet: { x: 25.5, y: pct(topPx + 40), width: 42, height: pct(34) },
            desktop: { x: 30, y: pct(topPx + 40), width: 34, height: pct(34) }
          },
          { fontFamily: displaySerif, fontSize: 16, fontWeight: 700, color: isDarkCard ? '#fbf8f2' : '#1f1915', textAlign: 'left' },
          { binding: `${prefix}.title`, name: `Título momento ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          item.description || 'Detalle especial de nuestra velada.',
          {
            mobile: { x: 20.5, y: pct(topPx + 76), width: 49, height: pct(40) },
            tablet: { x: 25.5, y: pct(topPx + 76), width: 42, height: pct(40) },
            desktop: { x: 30, y: pct(topPx + 76), width: 34, height: pct(40) }
          },
          { fontFamily: bodyFont, fontSize: 11.5, fontWeight: 400, color: isDarkCard ? '#d8cfc2' : '#4a4039', textAlign: 'left', lineHeight: 1.35 },
          { binding: `${prefix}.description`, name: `Descripción momento ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'button',
          item.locationLabel || 'Ver sede',
          {
            mobile: { x: 71.5, y: pct(topPx + 46), width: 19.5, height: pct(36) },
            tablet: { x: 70, y: pct(topPx + 46), width: 13.5, height: pct(36) },
            desktop: { x: 66.5, y: pct(topPx + 46), width: 10.5, height: pct(36) }
          },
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
          { binding: `${prefix}.location`, name: `Enlace momento ${idx + 1}`, url: item.locationUrl || 'https://maps.google.com' }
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
      makeCenteredText(
        'CAPÍTULO VII · PROTOCOLO SARTORIAL',
        5.5, 4.5, 78, 52,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#e6ca8a' },
        { binding: 'display.dressCode.eyebrow', name: 'Eyebrow etiqueta' }
      ),
      makeCenteredText(
        'Código de Vestimenta',
        11, 8.5, 84, 54,
        { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, color: '#fbf8f2', letterSpacing: 1.2 },
        { binding: 'display.dressCode.title', name: 'Título etiqueta' }
      ),
      makeResponsiveLayer(
        'shape',
        '',
        {
          mobile: { x: 6, y: 22, width: 88, height: 71 },
          tablet: { x: 12, y: 22, width: 76, height: 71 },
          desktop: { x: 18, y: 22, width: 64, height: 71 }
        },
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
      makeResponsiveLayer(
        'image',
        'Ilustración de etiqueta Haute Couture',
        {
          mobile: { x: 9.5, y: 26.5, width: 34, height: 62 },
          tablet: { x: 15.5, y: 26.5, width: 28, height: 62 },
          desktop: { x: 21, y: 26.5, width: 23, height: 62 }
        },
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
      makeResponsiveLayer(
        'text',
        cleanDressCode,
        {
          mobile: { x: 46.5, y: 28, width: 43.5, height: 14 },
          tablet: { x: 47, y: 28, width: 37, height: 14 },
          desktop: { x: 47.5, y: 28, width: 31, height: 14 }
        },
        { fontFamily: displaySerif, fontSize: 17.5, fontWeight: 700, color: '#1f1915', textAlign: 'left', lineHeight: 1.24 },
        { binding: 'dress.code', name: 'Código de vestimenta' }
      ),
      makeResponsiveLayer(
        'text',
        content.dressCodeDescription ||
          'Damas: Vestido largo de gala (agradecemos reservar blanco, marfil y perla para la novia).\nCaballeros: Esmoquin clásico o traje formal oscuro.',
        {
          mobile: { x: 46.5, y: 43.5, width: 43.5, height: 24 },
          tablet: { x: 47, y: 43.5, width: 37, height: 24 },
          desktop: { x: 47.5, y: 43.5, width: 31, height: 24 }
        },
        { fontFamily: bodyFont, fontSize: 11.8, color: '#3d342d', textAlign: 'left', lineHeight: 1.48 },
        { binding: 'dress.description', name: 'Recomendaciones de etiqueta' }
      ),
      makeResponsiveLayer(
        'text',
        'TONOS SUGERIDOS PARA INVITADOS',
        {
          mobile: { x: 46.5, y: 69.5, width: 43.5, height: 4.5 },
          tablet: { x: 47, y: 69.5, width: 37, height: 4.5 },
          desktop: { x: 47.5, y: 69.5, width: 31, height: 4.5 }
        },
        { fontFamily: bodyFont, fontSize: 8.8, fontWeight: 700, letterSpacing: 1.6, color: '#8f6a22', textAlign: 'left' },
        { binding: 'display.dressCode.paletteLabel', name: 'Etiqueta paleta sugerida' }
      ),
      // True 1:1 circular color swatches across mobile (~34x34), tablet (~36x36), and desktop (~36x36)!
      ...['#191512', '#3d332c', '#6b705c', '#8e735b', '#c2a878'].map((hex, sIdx) =>
        makeResponsiveLayer(
          'shape',
          '',
          {
            mobile: { x: Number((46.5 + sIdx * 8.8).toFixed(2)), y: 76, width: 7.8, height: 5.4 },
            tablet: { x: Number((47 + sIdx * 6.0).toFixed(2)), y: 76, width: 4.7, height: 5.5 },
            desktop: { x: Number((47.5 + sIdx * 4.4).toFixed(2)), y: 76, width: 3.3, height: 5.6 }
          },
          { backgroundColor: hex, borderColor: '#c7a258', borderWidth: 1.4, borderStyle: 'solid', borderRadius: 999 },
          { binding: `display.dressCode.swatch.${sIdx}`, name: `Tono sugerido ${sIdx + 1}` }
        )
      )
    );
    sections.push(dressSec);
  }

  // =========================================================================
  // 9. GIFTS — MESA DE REGALOS & SOBRE DIGITAL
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
      makeCenteredText(
        'CAPÍTULO VIII · DETALLES DE CARIÑO',
        pct(26), pct(26), 76, 50,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#8f6a22' },
        { binding: 'display.gifts.eyebrow', name: 'Eyebrow regalos' }
      ),
      makeCenteredText(
        'Mesa de Regalos & Sobre Digital',
        pct(56), pct(72), 84, 58,
        { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, color: '#1f1915' },
        { binding: 'display.gifts.title', name: 'Título regalos' }
      ),
      makeCenteredText(
        'Tu presencia es nuestro mayor regalo; si deseas tener un detalle con nosotros, te compartimos estas opciones.',
        pct(132), pct(74), 80, 54,
        { fontFamily: headingFont, fontSize: 16.5, color: '#4a4039' },
        { binding: 'display.gifts.intro', name: 'Intro regalos' }
      )
    );

    const isSingleGift = gifts.length === 1;
    gifts.forEach((gift, idx) => {
      const mLeft = isSingleGift ? 10 : idx % 2 === 0 ? 6 : 51;
      const mW = isSingleGift ? 80 : 43;
      const dLeft = isSingleGift ? 29 : idx % 2 === 0 ? 18 : 51.5;
      const dW = isSingleGift ? 42 : 30.5;
      const topPx = 220 + Math.floor(idx / 2) * 278;
      const prefix = `gift.${idx}`;

      giftSec.layers.push(
        makeResponsiveLayer(
          'shape',
          '',
          {
            mobile: { x: mLeft, y: pct(topPx), width: mW, height: pct(258) },
            desktop: { x: dLeft, y: pct(topPx), width: dW, height: pct(258) }
          },
          { backgroundColor: '#ffffff', borderColor: '#c7a258', borderWidth: 1.5, borderStyle: 'solid', borderRadius: 20, boxShadow: '0 14px 32px rgba(31, 25, 21, 0.08)' },
          { binding: `${prefix}.card`, name: `Tarjeta mesa ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'image',
          gift.store || `Mesa ${idx + 1}`,
          {
            mobile: { x: mLeft + mW / 2 - 10, y: pct(topPx + 14), width: 20, height: pct(48) },
            desktop: { x: dLeft + dW / 2 - 5.5, y: pct(topPx + 14), width: 11, height: pct(48) }
          },
          { objectFit: 'contain', backgroundColor: '#ffffff', borderRadius: 10, padding: 5, borderColor: '#e6dac4', borderWidth: 1, borderStyle: 'solid' },
          { binding: `${prefix}.image`, url: resolveGiftStoreLogo(gift, `${ASSET_DIR}/crest-monogram-seal.svg`), name: `Logo tienda ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          (gift.store || 'MESA DE REGALOS').toUpperCase(),
          {
            mobile: { x: mLeft + 3, y: pct(topPx + 70), width: mW - 6, height: pct(20) },
            desktop: { x: dLeft + 2.5, y: pct(topPx + 70), width: dW - 5, height: pct(20) }
          },
          { fontFamily: bodyFont, fontSize: 9.5, fontWeight: 700, letterSpacing: 2, color: '#8f6a22', textAlign: 'center' },
          { binding: `${prefix}.store`, name: `Tienda ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          gift.title || gift.store || `Mesa ${idx + 1}`,
          {
            mobile: { x: mLeft + 3, y: pct(topPx + 94), width: mW - 6, height: pct(46) },
            desktop: { x: dLeft + 2.5, y: pct(topPx + 94), width: dW - 5, height: pct(46) }
          },
          { fontFamily: displaySerif, fontSize: 15, fontWeight: 700, color: '#1f1915', textAlign: 'center', lineHeight: 1.24 },
          { binding: `${prefix}.title`, name: `Título mesa ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          gift.note || 'Gracias por acompañarnos en esta nueva etapa.',
          {
            mobile: { x: mLeft + 3, y: pct(topPx + 144), width: mW - 6, height: pct(46) },
            desktop: { x: dLeft + 2.5, y: pct(topPx + 144), width: dW - 5, height: pct(46) }
          },
          { fontFamily: headingFont, fontSize: 14.5, fontStyle: 'italic', color: '#574c43', textAlign: 'center' },
          { binding: `${prefix}.note`, name: `Nota mesa ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'button',
          'ABRIR MESA',
          {
            mobile: { x: mLeft + 4, y: pct(topPx + 198), width: mW - 8, height: pct(40) },
            desktop: { x: dLeft + 5.5, y: pct(topPx + 198), width: dW - 11, height: pct(40) }
          },
          { backgroundColor: '#1f1915', color: '#f3dfb2', fontFamily: bodyFont, fontSize: 9.8, fontWeight: 700, letterSpacing: 1.2, borderRadius: 30, borderColor: '#c7a258', borderWidth: 1.2, borderStyle: 'solid' },
          { binding: `${prefix}.open`, name: `Botón mesa ${idx + 1}`, url: gift.url || 'https://mesaderegalos.liverpool.com.mx' }
        )
      );
    });

    giftSec.layers.push(
      makeResponsiveLayer(
        'shape',
        '',
        {
          mobile: { x: 6, y: pct(envTop), width: 88, height: pct(298) },
          tablet: { x: 13, y: pct(envTop), width: 74, height: pct(298) },
          desktop: { x: 18, y: pct(envTop), width: 64, height: pct(298) }
        },
        { backgroundColor: '#1f1915', borderColor: '#c9a152', borderWidth: 1.8, borderStyle: 'solid', borderRadius: 24, boxShadow: '0 20px 44px rgba(31, 25, 21, 0.22)' },
        { binding: 'envelope.card', name: 'Cofre sobre digital' }
      ),
      makeCenteredText(
        'Sobre Nupcial Digital',
        pct(envTop + 20), pct(36), 76, 48,
        { fontFamily: displaySerif, fontSize: 19.5, fontWeight: 700, color: '#fbf8f2' },
        { binding: 'display.gifts.envelopeTitle', name: 'Título sobre digital' }
      ),
      makeResponsiveLayer(
        'text',
        envelope.bank ? `Banco: ${envelope.bank}` : 'Banco: BBVA Patrimonial',
        {
          mobile: { x: 10, y: pct(envTop + 62), width: 38, height: pct(26) },
          desktop: { x: 24, y: pct(envTop + 62), width: 24, height: pct(26) }
        },
        { fontFamily: bodyFont, fontSize: 11.5, fontWeight: 700, color: '#e6ca8a', textAlign: 'center' },
        { binding: 'envelope.bank', name: 'Banco' }
      ),
      makeResponsiveLayer(
        'text',
        envelope.holder ? `Titular: ${envelope.holder}` : 'Titular: Sofía & Mateo',
        {
          mobile: { x: 50, y: pct(envTop + 62), width: 40, height: pct(26) },
          desktop: { x: 52, y: pct(envTop + 62), width: 24, height: pct(26) }
        },
        { fontFamily: bodyFont, fontSize: 11.5, fontWeight: 600, color: '#fbf8f2', textAlign: 'center' },
        { binding: 'envelope.holder', name: 'Titular' }
      ),
      makeCenteredText(
        envelope.clabe ? `CLABE: ${envelope.clabe}` : 'CLABE: 012180001234567895',
        pct(envTop + 96), pct(28), 76, 48,
        { fontFamily: 'monospace', fontSize: 12.5, fontWeight: 700, color: '#f3dfb2' },
        { binding: 'envelope.clabe', name: 'CLABE interbancaria' }
      ),
      makeCenteredText(
        envelope.note || 'Agradecemos de corazón tu muestra de afecto en el comienzo de nuestro hogar.',
        pct(envTop + 130), pct(68), 78, 52,
        { fontFamily: headingFont, fontSize: 15.5, fontStyle: 'italic', color: '#d8cfc2', lineHeight: 1.35 },
        { binding: 'envelope.note', name: 'Nota sobre digital' }
      ),
      makeResponsiveLayer(
        'button',
        'COPIAR CLABE INTERBANCARIA',
        {
          mobile: { x: 20, y: pct(envTop + 210), width: 60, height: pct(42) },
          tablet: { x: 30, y: pct(envTop + 210), width: 40, height: pct(42) },
          desktop: { x: 35, y: pct(envTop + 210), width: 30, height: pct(42) }
        },
        { backgroundColor: '#d4af62', color: '#191512', fontFamily: bodyFont, fontSize: 10.2, fontWeight: 700, letterSpacing: 1.2, borderRadius: 30 },
        { binding: 'envelope.copyClabe', name: 'Copiar CLABE' }
      ),
      makeCenteredText(
        'Datos bancarios listos para copiar',
        pct(envTop + 260), pct(24), 64, 44,
        { fontFamily: bodyFont, fontSize: 10.5, fontWeight: 600, color: '#e6ca8a' },
        { binding: 'envelope.feedback', name: 'Feedback sobre' }
      )
    );
    sections.push(giftSec);
  }

  // =========================================================================
  // 10. LODGING — HOSPEDAJE SUGERIDO (675px)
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
            discountDescription: 'Tarifa preferencial desde $3,400 MXN',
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
      makeCenteredText(
        'CAPÍTULO IX · ESTANCIA',
        pct(26), pct(26), 76, 50,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#8f6a22' },
        { binding: 'display.lodging.eyebrow', name: 'Eyebrow hospedaje' }
      ),
      makeCenteredText(
        'Hospedaje Recomendado',
        pct(56), pct(68), 84, 54,
        { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, color: '#1f1915' },
        { binding: 'display.lodging.title', name: 'Título hospedaje' }
      )
    );

    hotels.forEach((hotel, idx) => {
      const topPx = 152 + idx * (cardH + 24);
      const prefix = `lodging.${idx}`;
      lodgSec.layers.push(
        makeResponsiveLayer(
          'shape',
          '',
          {
            mobile: { x: 6, y: pct(topPx), width: 88, height: pct(cardH) },
            tablet: { x: 13, y: pct(topPx), width: 74, height: pct(cardH) },
            desktop: { x: 19, y: pct(topPx), width: 62, height: pct(cardH) }
          },
          { backgroundColor: '#ffffff', borderColor: '#c7a258', borderWidth: 1.5, borderStyle: 'solid', borderRadius: 22, boxShadow: '0 18px 40px rgba(31, 25, 21, 0.08)' },
          { binding: `${prefix}.card`, name: `Tarjeta hotel ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'image',
          hotel.name || `Hotel ${idx + 1}`,
          {
            mobile: { x: 10, y: pct(topPx + 22), width: 34, height: pct(168) },
            tablet: { x: 16.5, y: pct(topPx + 22), width: 28, height: pct(168) },
            desktop: { x: 22, y: pct(topPx + 22), width: 23, height: pct(168) }
          },
          { preserveAspectRatio: false, frameEnabled: true, objectFit: 'cover', borderRadius: 14, borderColor: '#c7a258', borderWidth: 1.4, borderStyle: 'solid' },
          { binding: `${prefix}.image`, url: hotel.imageUrl || BOUTIQUE_HOTEL_PHOTO, name: `Fotografía hotel ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          hotel.name || `Hotel ${idx + 1}`,
          {
            mobile: { x: 47, y: pct(topPx + 22), width: 43, height: pct(46) },
            tablet: { x: 47.5, y: pct(topPx + 22), width: 35.5, height: pct(46) },
            desktop: { x: 48, y: pct(topPx + 22), width: 30, height: pct(46) }
          },
          { fontFamily: displaySerif, fontSize: 16.5, fontWeight: 700, color: '#1f1915', textAlign: 'left', lineHeight: 1.24 },
          { binding: `${prefix}.name`, name: `Nombre hotel ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          hotel.description || 'Estancia de lujo a minutos del recinto principal.',
          {
            mobile: { x: 47, y: pct(topPx + 72), width: 43, height: pct(72) },
            tablet: { x: 47.5, y: pct(topPx + 72), width: 35.5, height: pct(72) },
            desktop: { x: 48, y: pct(topPx + 72), width: 30, height: pct(72) }
          },
          { fontFamily: bodyFont, fontSize: 11.5, color: '#4a4039', textAlign: 'left', lineHeight: 1.38 },
          { binding: `${prefix}.description`, name: `Descripción hotel ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          hotel.address || 'Centro Histórico',
          {
            mobile: { x: 47, y: pct(topPx + 148), width: 43, height: pct(46) },
            tablet: { x: 47.5, y: pct(topPx + 148), width: 35.5, height: pct(46) },
            desktop: { x: 48, y: pct(topPx + 148), width: 30, height: pct(46) }
          },
          { fontFamily: bodyFont, fontSize: 10.5, fontWeight: 600, color: '#8f6a22', textAlign: 'left', lineHeight: 1.32 },
          { binding: `${prefix}.address`, name: `Dirección hotel ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'text',
          [hotel.priceLabel, hotel.discountCode ? `Código: ${hotel.discountCode}` : ''].filter(Boolean).join('  ·  ') || 'Tarifa preferencial disponible',
          {
            mobile: { x: 11, y: pct(topPx + 208), width: 78, height: pct(48) },
            tablet: { x: 17, y: pct(topPx + 208), width: 66, height: pct(48) },
            desktop: { x: 22, y: pct(topPx + 208), width: 56, height: pct(48) }
          },
          { fontFamily: bodyFont, fontSize: 11, fontWeight: 700, color: '#1f1915', backgroundColor: '#f5ede0', borderRadius: 10, padding: 6, textAlign: 'center', borderColor: '#dfc387', borderWidth: 1, borderStyle: 'solid' },
          { binding: `${prefix}.discount`, name: `Convenio hotel ${idx + 1}` }
        ),
        makeResponsiveLayer(
          'button',
          'RESERVAR CON CONVENIO',
          {
            mobile: { x: 14, y: pct(topPx + 272), width: 72, height: pct(46) },
            tablet: { x: 26, y: pct(topPx + 272), width: 48, height: pct(46) },
            desktop: { x: 33, y: pct(topPx + 272), width: 34, height: pct(46) }
          },
          { backgroundColor: '#1f1915', color: '#f3dfb2', fontFamily: bodyFont, fontSize: 10.8, fontWeight: 700, letterSpacing: 1.3, borderRadius: 30, borderColor: '#c7a258', borderWidth: 1.2, borderStyle: 'solid' },
          { binding: `${prefix}.reserve`, name: `Reservar hotel ${idx + 1}`, url: hotel.url || 'https://maps.google.com' }
        ),
        makeResponsiveLayer(
          'button',
          'VER UBICACIÓN EN MAPA',
          {
            mobile: { x: 22, y: pct(topPx + 332), width: 56, height: pct(40) },
            tablet: { x: 31, y: pct(topPx + 332), width: 38, height: pct(40) },
            desktop: { x: 37, y: pct(topPx + 332), width: 26, height: pct(40) }
          },
          { backgroundColor: '#fbf8f2', color: '#1f1915', fontFamily: bodyFont, fontSize: 9.8, fontWeight: 700, borderRadius: 30, borderColor: '#c7a258', borderWidth: 1.2, borderStyle: 'solid' },
          { binding: `${prefix}.map`, name: `Mapa hotel ${idx + 1}`, url: hotel.mapUrl || 'https://maps.google.com' }
        )
      );
    });
    sections.push(lodgSec);
  }

  // =========================================================================
  // 11. GUEST PASS — BOLETO VIP CON QR & MESA (660px)
  // =========================================================================
  const passSec = makeSection(
    'guestPass',
    'Tu Pase VIP & Mesa',
    '#191512',
    660,
    `${ASSET_DIR}/espresso-couture-bg.svg`
  );
  passSec.pluginSettings = {
    eyebrow: 'CAPÍTULO X · PASE PERSONAL QR',
    introText: 'Consulta tu mesa asignada y descarga tu pase digital para recepción.',
    identifyButtonText: 'CONSULTAR MI PASE VIP',
    editorViewMode: 'pass',
    showGuestName: true,
    showGroup: true,
    showTable: true,
    showSeat: true,
    showCompanions: true,
    showQr: true,
    nativeFieldPartsSeparated: true
  };
  passSec.layers.push(
    makeCenteredText(
      'CAPÍTULO X · PASE PERSONAL QR',
      7, 4.2, 78, 50,
      { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#e6ca8a' },
      { binding: 'display.guestPass.eyebrow', name: 'Eyebrow pase' }
    ),
    makeCenteredText(
      'Tu Pase VIP & Mesa',
      12, 8.5, 84, 54,
      { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, color: '#fbf8f2' },
      { binding: 'display.guestPass.title', name: 'Título pase' }
    ),
    makeResponsiveLayer(
      'shape',
      '',
      {
        mobile: { x: 7, y: 24.5, width: 86, height: 64 },
        tablet: { x: 15, y: 24.5, width: 70, height: 64 },
        desktop: { x: 22, y: 24.5, width: 56, height: 64 }
      },
      { backgroundColor: '#fbf8f2', borderColor: '#c9a152', borderWidth: 2, borderStyle: 'solid', borderRadius: 22, boxShadow: '0 22px 50px rgba(0, 0, 0, 0.48)' },
      { binding: 'pass.card', name: 'Boleto VIP Château d’Or' }
    ),
    // --- VIEW A: PASE DIGITAL IDENTIFICADO ---
    makeResponsiveLayer(
      'field',
      'Código QR',
      {
        mobile: { x: 11.5, y: 33.5, width: 31, height: 34 },
        tablet: { x: 20, y: 33.5, width: 22, height: 36 },
        desktop: { x: 26, y: 32.5, width: 17, height: 38 }
      },
      { backgroundColor: '#ffffff', borderColor: '#c7a258', borderWidth: 1.5, borderStyle: 'solid', borderRadius: 16, padding: 8, textAlign: 'center', showLabel: false },
      { binding: 'pass.qr', name: 'QR de recepción' }
    ),
    makeResponsiveLayer(
      'text',
      'Invitado de Honor',
      {
        mobile: { x: 46, y: 34, width: 42, height: 7.5 },
        tablet: { x: 46, y: 34, width: 34, height: 7.5 },
        desktop: { x: 46.5, y: 34, width: 28, height: 7.5 }
      },
      { fontFamily: displaySerif, fontSize: 18, fontWeight: 700, color: '#1f1915', textAlign: 'left' },
      { binding: 'pass.name', name: 'Nombre invitado' }
    ),
    makeResponsiveLayer(
      'text',
      'LISTA DE HONOR VIP',
      {
        mobile: { x: 46, y: 42.5, width: 42, height: 4.5 },
        tablet: { x: 46, y: 42.5, width: 34, height: 4.5 },
        desktop: { x: 46.5, y: 42.5, width: 28, height: 4.5 }
      },
      { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 1.5, color: '#8f6a22', textAlign: 'left' },
      { binding: 'pass.group', name: 'Grupo invitado' }
    ),
    makeResponsiveLayer(
      'text',
      'Mesa Imperial 05',
      {
        mobile: { x: 46, y: 48.5, width: 42, height: 6.5 },
        tablet: { x: 46, y: 48.5, width: 34, height: 6.5 },
        desktop: { x: 46.5, y: 48.5, width: 28, height: 6.5 }
      },
      { fontFamily: displaySerif, fontSize: 16.5, fontWeight: 700, color: '#1f1915', textAlign: 'left' },
      { binding: 'pass.table', name: 'Mesa asignada' }
    ),
    makeResponsiveLayer(
      'text',
      'Asientos A-11 y A-12',
      {
        mobile: { x: 46, y: 56, width: 42, height: 5 },
        tablet: { x: 46, y: 56, width: 34, height: 5 },
        desktop: { x: 46.5, y: 56, width: 28, height: 5 }
      },
      { fontFamily: bodyFont, fontSize: 11.5, fontWeight: 600, color: '#4a4039', textAlign: 'left' },
      { binding: 'pass.seat', name: 'Asiento' }
    ),
    makeResponsiveLayer(
      'text',
      '2 lugares reservados',
      {
        mobile: { x: 46, y: 62, width: 42, height: 5 },
        tablet: { x: 46, y: 62, width: 34, height: 5 },
        desktop: { x: 46.5, y: 62, width: 28, height: 5 }
      },
      { fontFamily: bodyFont, fontSize: 11.5, fontWeight: 700, color: '#8f6a22', textAlign: 'left' },
      { binding: 'pass.companions', name: 'Lugares' }
    ),
    makeCenteredText(
      'Presenta este código QR digital en la recepción del evento',
      76.5, 6, 74, 46,
      { fontFamily: headingFont, fontSize: 14.5, fontStyle: 'italic', color: '#7a5c22' },
      { binding: 'display.guestPass.footerNote', name: 'Nota recepción QR' }
    )
  );
  // --- VIEW B: FORMULARIO INICIAL DE CONSULTA ---
  makeSeparatedFieldWithLabel(
    passSec.layers,
    'pass.email',
    'CORREO ELECTRÓNICO REGISTRADO',
    'invitado@ejemplo.com',
    {
      mobile: { x: 14, y: 31, width: 72, height: 13.5 },
      tablet: { x: 22, y: 31, width: 56, height: 13.5 },
      desktop: { x: 28, y: 31, width: 44, height: 13.5 }
    },
    false
  );
  makeSeparatedFieldWithLabel(
    passSec.layers,
    'pass.phone',
    'TELÉFONO / WHATSAPP REGISTRADO',
    '55 0000 0000',
    {
      mobile: { x: 14, y: 47.5, width: 72, height: 13.5 },
      tablet: { x: 22, y: 47.5, width: 56, height: 13.5 },
      desktop: { x: 28, y: 47.5, width: 44, height: 13.5 }
    },
    false
  );
  passSec.layers.push(
    makeResponsiveLayer(
      'button',
      'CONSULTAR MI PASE VIP',
      {
        mobile: { x: 20, y: 65, width: 60, height: 8 },
        tablet: { x: 30, y: 65, width: 40, height: 8 },
        desktop: { x: 35, y: 65, width: 30, height: 8 }
      },
      { backgroundColor: '#1f1915', color: '#f3dfb2', fontFamily: bodyFont, fontSize: 11, fontWeight: 700, letterSpacing: 1.3, borderRadius: 30, borderColor: '#c9a152', borderWidth: 1.4, borderStyle: 'solid' },
      { binding: 'pass.identify', name: 'Identificar pase' }
    ),
    makeCenteredText(
      'Ingresa tus datos para visualizar tu pase QR',
      76.5, 5, 72, 44,
      { fontFamily: bodyFont, fontSize: 11, fontWeight: 600, color: '#7a5c22' },
      { binding: 'pass.feedback', name: 'Estado de verificación' }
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
      fontSize: 12.5,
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
        eyebrow: rsvpPartBase(12, 4.5, 76, 3.8, { fontSize: 10, fontWeight: 700, textAlign: 'center', backgroundColor: 'transparent', borderWidth: 0, color: '#8f6a22' }),
        title: rsvpPartBase(8, 8.8, 84, 7.6, { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, textAlign: 'center', backgroundColor: 'transparent', borderWidth: 0, color: '#1f1915' }),
        intro: rsvpPartBase(10, 16.8, 80, 7.6, { fontFamily: headingFont, fontSize: 17, textAlign: 'center', backgroundColor: 'transparent', borderWidth: 0, color: '#4a4039' }),
        name: rsvpPartBase(11, 31.5, 37.5, 12.2),
        contact: rsvpPartBase(51.5, 31.5, 37.5, 12.2),
        response: rsvpPartBase(11, 45.8, 52, 12.5, { variant: 'cards' }),
        companions: rsvpPartBase(65.5, 45.8, 23.5, 12.5),
        dietary: rsvpPartBase(11, 60.5, 37.5, 13.8),
        message: rsvpPartBase(51.5, 60.5, 37.5, 13.8),
        submit: rsvpPartBase(20, 77.5, 60, 7.2, { textAlign: 'center', fontWeight: 700, backgroundColor: '#1f1915', color: '#f3dfb2', borderColor: '#c7a258', borderWidth: 1.5, borderRadius: 30 }),
        feedback: rsvpPartBase(15, 86.5, 70, 4.5, { textAlign: 'center', backgroundColor: 'transparent', borderWidth: 0, fontSize: 11.5, color: '#1f1915' })
      }
    };

    rsvpSec.layers.push(
      makeCenteredText(
        'CAPÍTULO XI · RÉPONDEZ S’IL VOUS PLAÎT',
        4.5, 3.8, 78, 52,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#8f6a22' },
        { binding: 'display.rsvp.eyebrow', name: 'Eyebrow RSVP' }
      ),
      makeCenteredText(
        'Confirma tu Asistencia',
        8.8, 7.6, 84, 54,
        { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, color: '#1f1915' },
        { binding: 'display.rsvp.title', name: 'Título RSVP' }
      ),
      makeCenteredText(
        'Agradecemos confirmar tu asistencia para reservar tus lugares en recepción.',
        16.8, 7.4, 80, 52,
        { fontFamily: headingFont, fontSize: 17, fontWeight: 500, color: '#4a4039' },
        { binding: 'display.rsvp.intro', name: 'Intro RSVP' }
      ),
      makeResponsiveLayer(
        'shape',
        '',
        {
          mobile: { x: 6, y: 26.8, width: 88, height: 67 },
          tablet: { x: 13, y: 26.8, width: 74, height: 67 },
          desktop: { x: 18, y: 26.8, width: 64, height: 67 }
        },
        { backgroundColor: '#ffffff', borderColor: '#c7a258', borderWidth: 1.8, borderStyle: 'solid', borderRadius: 24, boxShadow: '0 24px 56px rgba(31, 25, 21, 0.1)' },
        { binding: 'display.rsvp.card', name: 'Pliego RSVP' }
      ),
      makeResponsiveLayer(
        'image',
        'Sello de confirmación RSVP',
        {
          mobile: { x: 43, y: 23.0, width: 14, height: 7.4 },
          tablet: { x: 45, y: 23.0, width: 10, height: 7.4 },
          desktop: { x: 46, y: 23.0, width: 8, height: 7.4 }
        },
        { objectFit: 'contain', preserveAspectRatio: true },
        { binding: 'display.rsvp.seal', url: `${ASSET_DIR}/crest-monogram-seal.svg`, name: 'Sello RSVP' }
      )
    );

    makeSeparatedFieldWithLabel(
      rsvpSec.layers,
      'rsvp.name',
      'NOMBRE COMPLETO',
      'Tu nombre y apellido',
      {
        mobile: { x: 11, y: 31.8, width: 37.5, height: 12.2 },
        desktop: { x: 22, y: 31.8, width: 27, height: 12.2 }
      },
      false
    );
    makeSeparatedFieldWithLabel(
      rsvpSec.layers,
      'rsvp.email',
      'CORREO O TELÉFONO',
      'contacto@ejemplo.com',
      {
        mobile: { x: 51.5, y: 31.8, width: 37.5, height: 12.2 },
        desktop: { x: 51, y: 31.8, width: 27, height: 12.2 }
      },
      false
    );
    makeSeparatedFieldWithLabel(
      rsvpSec.layers,
      'rsvp.response',
      '¿NOS ACOMPAÑARÁS?',
      'Selecciona tu respuesta',
      {
        mobile: { x: 11, y: 45.8, width: 52, height: 12.5 },
        desktop: { x: 22, y: 45.8, width: 38, height: 12.5 }
      },
      false,
      {
        controlVariant: 'cards',
        textAlign: 'center',
        fontWeight: 700,
        fontSize: 10.8,
        padding: 6
      }
    );
    makeSeparatedFieldWithLabel(
      rsvpSec.layers,
      'rsvp.companions',
      'ACOMPAÑANTES',
      '0',
      {
        mobile: { x: 65.5, y: 45.8, width: 23.5, height: 12.5 },
        desktop: { x: 62, y: 45.8, width: 16, height: 12.5 }
      },
      false
    );
    makeSeparatedFieldWithLabel(
      rsvpSec.layers,
      'rsvp.dietaryRestrictions',
      'ALERGIAS O MENÚ',
      'Vegetariano, sin gluten...',
      {
        mobile: { x: 11, y: 60.2, width: 37.5, height: 14 },
        desktop: { x: 22, y: 60.2, width: 27, height: 14 }
      },
      false
    );
    makeSeparatedFieldWithLabel(
      rsvpSec.layers,
      'rsvp.message',
      'MENSAJE A LOS NOVIOS',
      'Tus buenos deseos...',
      {
        mobile: { x: 51.5, y: 60.2, width: 37.5, height: 14 },
        desktop: { x: 51, y: 60.2, width: 27, height: 14 }
      },
      false
    );

    rsvpSec.layers.push(
      makeResponsiveLayer(
        'button',
        'CONFIRMAR MI ASISTENCIA',
        {
          mobile: { x: 20, y: 77.5, width: 60, height: 7.2 },
          tablet: { x: 30, y: 77.5, width: 40, height: 7.2 },
          desktop: { x: 34, y: 77.5, width: 32, height: 7.2 }
        },
        { backgroundColor: '#1f1915', color: '#f3dfb2', fontFamily: bodyFont, fontSize: 11, fontWeight: 700, letterSpacing: 1.4, borderRadius: 30, borderColor: '#c7a258', borderWidth: 1.4, borderStyle: 'solid', boxShadow: '0 12px 28px rgba(31, 25, 21, 0.22)' },
        { binding: 'rsvp.submit', name: 'Enviar RSVP' }
      ),
      makeCenteredText(
        'Recibirás tu confirmación y pase QR al instante',
        86.5, 4.8, 72, 46,
        { fontFamily: bodyFont, fontSize: 11, fontWeight: 600, color: '#7a5c22' },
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
      makeCenteredText(
        'CAPÍTULO XII · LIBRO DE HONOR',
        4.2, 4, 76, 50,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#8f6a22' },
        { binding: 'display.dedications.eyebrow', name: 'Eyebrow dedicatorias' }
      ),
      makeCenteredText(
        'Dedicatorias & Buenos Deseos',
        9, 9.8, 84, 56,
        { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, color: '#1f1915' },
        { binding: 'display.dedications.title', name: 'Título dedicatorias' }
      ),
      makeResponsiveLayer(
        'shape',
        '',
        {
          mobile: { x: 7, y: 22, width: 86, height: 45 },
          tablet: { x: 14, y: 22, width: 72, height: 45 },
          desktop: { x: 19, y: 22, width: 62, height: 45 }
        },
        { backgroundColor: '#ffffff', borderColor: '#c7a258', borderWidth: 1.5, borderStyle: 'solid', borderRadius: 22, boxShadow: '0 18px 40px rgba(31, 25, 21, 0.08)' },
        { binding: 'dedication.card', name: 'Tarjeta libro de firmas' }
      )
    );
    makeSeparatedFieldWithLabel(
      dedSec.layers,
      'dedication.publicName',
      'TU NOMBRE O FAMILIA',
      'Ej. Familia Morales',
      {
        mobile: { x: 11, y: 26, width: 35, height: 14 },
        desktop: { x: 23, y: 26, width: 24, height: 14 }
      },
      false
    );
    makeSeparatedFieldWithLabel(
      dedSec.layers,
      'dedication.message',
      'MENSAJE PARA LOS NOVIOS',
      'Escribe tus mejores deseos...',
      {
        mobile: { x: 48.5, y: 26, width: 40.5, height: 22 },
        desktop: { x: 49, y: 26, width: 28, height: 22 }
      },
      false
    );
    dedSec.layers.push(
      makeResponsiveLayer(
        'button',
        'FIRMAR LIBRO DE HONOR',
        {
          mobile: { x: 22, y: 52, width: 56, height: 7.5 },
          tablet: { x: 31, y: 52, width: 38, height: 7.5 },
          desktop: { x: 35, y: 52, width: 30, height: 7.5 }
        },
        { backgroundColor: '#1f1915', color: '#f3dfb2', fontFamily: bodyFont, fontSize: 10.8, fontWeight: 700, letterSpacing: 1.3, borderRadius: 30, borderColor: '#c7a258', borderWidth: 1.4, borderStyle: 'solid' },
        { binding: 'dedication.submit', name: 'Enviar dedicatoria' }
      ),
      makeCenteredText(
        'Tus palabras aparecerán en nuestro muro tras publicarse',
        61, 4.5, 72, 48,
        { fontFamily: bodyFont, fontSize: 10.8, fontWeight: 600, color: '#8f6a22' },
        { binding: 'dedication.feedback', name: 'Feedback dedicatoria' }
      ),
      makeResponsiveLayer(
        'field',
        'Muro de dedicatorias aprobadas',
        {
          mobile: { x: 7, y: 70.5, width: 86, height: 23.5 },
          tablet: { x: 14, y: 70.5, width: 72, height: 23.5 },
          desktop: { x: 19, y: 70.5, width: 62, height: 23.5 }
        },
        { backgroundColor: '#ffffff', borderColor: '#c7a258', borderWidth: 1.2, borderStyle: 'solid', borderRadius: 18, padding: 14, color: '#1f1915', showLabel: false },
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
      makeResponsiveLayer(
        'image',
        'Disco de vinilo dorado',
        {
          mobile: { x: 42, y: 3.5, width: 16, height: 12 },
          tablet: { x: 44.5, y: 3.5, width: 11, height: 12 },
          desktop: { x: 46, y: 3.5, width: 8, height: 12 }
        },
        { objectFit: 'contain', preserveAspectRatio: true },
        { binding: 'display.songs.vinyl', url: `${ASSET_DIR}/gramophone-vinyl-gold.svg`, name: 'Vinilo dorado', animation: { type: 'pulse', duration: 3.2, delay: 0, repeat: true } }
      ),
      makeCenteredText(
        'CAPÍTULO XIII · PISTA DE BAILE',
        16.8, 4, 76, 50,
        { fontFamily: bodyFont, fontSize: 10, fontWeight: 700, letterSpacing: 2.8, color: '#e6ca8a' },
        { binding: 'display.songs.eyebrow', name: 'Eyebrow DJ' }
      ),
      makeCenteredText(
        'Peticiones Musicales al DJ',
        21.8, 10, 84, 56,
        { fontFamily: displaySerif, fontSize: 24, fontWeight: 700, color: '#fbf8f2' },
        { binding: 'display.songs.title', name: 'Título DJ' }
      ),
      makeResponsiveLayer(
        'shape',
        '',
        {
          mobile: { x: 7, y: 35, width: 86, height: 57.5 },
          tablet: { x: 14, y: 35, width: 72, height: 57.5 },
          desktop: { x: 19, y: 35, width: 62, height: 57.5 }
        },
        { backgroundColor: 'rgba(38, 31, 25, 0.95)', borderColor: '#c9a152', borderWidth: 1.6, borderStyle: 'solid', borderRadius: 22, boxShadow: '0 22px 48px rgba(0, 0, 0, 0.5)' },
        { binding: 'song.card', name: 'Consola DJ' }
      )
    );
    makeSeparatedFieldWithLabel(
      songSec.layers,
      'song.title',
      'CANCIÓN',
      'Ej. Can’t Help Falling in Love',
      {
        mobile: { x: 11, y: 40, width: 37.5, height: 13 },
        desktop: { x: 23, y: 40, width: 26, height: 13 }
      },
      true
    );
    makeSeparatedFieldWithLabel(
      songSec.layers,
      'song.sourceUrl',
      'SPOTIFY O YOUTUBE',
      'https://open.spotify.com/...',
      {
        mobile: { x: 51.5, y: 40, width: 37.5, height: 13 },
        desktop: { x: 51, y: 40, width: 26, height: 13 }
      },
      true
    );
    makeSeparatedFieldWithLabel(
      songSec.layers,
      'song.artist',
      'ARTISTA O GRUPO',
      'Intérprete',
      {
        mobile: { x: 11, y: 55.5, width: 37.5, height: 13 },
        desktop: { x: 23, y: 55.5, width: 26, height: 13 }
      },
      true
    );
    makeSeparatedFieldWithLabel(
      songSec.layers,
      'song.dedication',
      'DEDICATORIA EN PISTA',
      'Para abrir pista todos juntos...',
      {
        mobile: { x: 51.5, y: 55.5, width: 37.5, height: 13 },
        desktop: { x: 51, y: 55.5, width: 26, height: 13 }
      },
      true
    );
    songSec.layers.push(
      makeResponsiveLayer(
        'button',
        'ENVIAR CANCIÓN AL DJ',
        {
          mobile: { x: 22, y: 73, width: 56, height: 8 },
          tablet: { x: 31, y: 73, width: 38, height: 8 },
          desktop: { x: 35, y: 73, width: 30, height: 8 }
        },
        { backgroundColor: '#d4af62', color: '#191512', fontFamily: bodyFont, fontSize: 11, fontWeight: 700, letterSpacing: 1.4, borderRadius: 30 },
        { binding: 'song.submit', name: 'Enviar canción' }
      ),
      makeCenteredText(
        'Tu sugerencia llegará directo a la cabina del DJ',
        83.5, 4.8, 72, 46,
        { fontFamily: bodyFont, fontSize: 10.8, fontWeight: 600, color: '#e6ca8a' },
        { binding: 'song.feedback', name: 'Feedback DJ' }
      )
    );
    sections.push(songSec);
  }

  sections.forEach((sec) => {
    sec.pluginSettings = {
      ...(sec.pluginSettings || {}),
      chateauLayoutVersion: CHATEAU_DOR_LAYOUT_VERSION
    };
  });

  return {
    version: 1,
    active: true,
    mode: 'easy',
    presentationMode: 'continuous',
    responsiveMode: 'independent',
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
