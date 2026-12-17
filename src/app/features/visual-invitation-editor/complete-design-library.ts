import { EventModel, InvitationContent, VisualInvitationDesign, VisualInvitationLayer, VisualInvitationSection } from '../../core/models';
import { buildPalazzoOrangerieDesign } from './palazzo-orangerie-design';
import { buildPalaisCelesteDesign } from './palais-celeste-design';
import { buildChateauDorDesign } from './chateau-dor-design';

export interface CompleteDesignPreset {
  key: string;
  name: string;
  description: string;
  category: 'boda' | 'xv' | 'graduacion' | 'cumpleanos' | 'bautizo' | 'general';
  colors: [string, string, string];
}

export const COMPLETE_DESIGN_PRESETS: CompleteDesignPreset[] = [
  { key: 'chateau-dor', name: 'Ch\u00e2teau d\u2019Or \u00b7 Editorial Haute Couture, Champagne & Marfil', description: 'Insignia 3 en 1: Papel algod\u00f3n marfil, oro champagne antiguo, retrato editorial bajo arcos de piedra caliza, ilustraciones sartoriales y 14 cap\u00edtulos de lujo.', category: 'boda', colors: ['#fbf8f2', '#1f1915', '#b99246'] },
  { key: 'palais-celeste', name: 'Palais C\u00e9leste \u00b7 Noche Astral, C\u00fapula Art-D\u00e9co & N\u00e1car', description: 'Exclusiva 3 en 1: Zafiro medianoche, astrolabio de oro champagne, molduras solares Art-D\u00e9co, pliegos nacarados y 15 cap\u00edtulos interactivos.', category: 'boda', colors: ['#0b1428', '#f8f4ec', '#d4aa5a'] },
  { key: 'boda-jardin-imperial', name: 'Jard\u00edn Imperial \u00b7 L\u2019Orangerie: Invernadero Bot\u00e1nico & Fine-Art', description: 'Est\u00e9tica Quiet-Luxury en papel algod\u00f3n alabastro, verde cipr\u00e9s, arco de invernadero y detalles en oro champagne.', category: 'boda', colors: ['#f7f3eb', '#1d3528', '#b68b3a'] },
  { key: 'boda-girasoles', name: 'Elegancia R\u00fastica: Girasoles Radiantes, Madera & Anillos Dorados', description: 'Calidez campestre iluminada por girasoles dorados, madera r\u00fastica, alianzas entrelazadas y tonos miel.', category: 'boda', colors: ['#2d2112', '#faf3e8', '#d49b27'] },
  { key: 'boda-navy-blue', name: 'Navy Blue & Gold: Azul Noche, Acuarela & Flores Nobles', description: 'Elegancia nocturna en acuarela azul medianoche, divisores florales ba\u00f1ados en oro fino y cristal marino.', category: 'boda', colors: ['#0d1b2a', '#f4efe6', '#d4af37'] },
  { key: 'palazzo-orangerie', name: 'Villa L\u2019Orangerie \u00b7 Atelier', description: 'Exclusiva Argon 4: Fresco italiano, cipreses nocturnos, arcos barrocos en oro viejo, sellos de lacre y 16 cap\u00edtulos editoriales.', category: 'general', colors: ['#152820', '#f6efe2', '#c89b3c'] },
  { key: 'haute-couture', name: 'Alta Costura Imperial', description: 'Est\u00e9tica de lujo editorial, marco arquitect\u00f3nico, oro fino y composici\u00f3n regia.', category: 'boda', colors: ['#fcfaf7', '#181514', '#c59b48'] },
  { key: 'xv-burgundy', name: 'Mis XV Borgo\u00f1a Real', description: 'Terciopelo borgo\u00f1a, encaje victoriano, rosas 3D con perlas y caligraf\u00eda de gala.', category: 'xv', colors: ['#5c0d18', '#faf6f0', '#d4af37'] },
  { key: 'editorial', name: 'Editorial de autor', description: 'Fotograf\u00eda protagonista, tipograf\u00eda amplia y lectura limpia.', category: 'general', colors: ['#f7f5f1', '#202d2a', '#dc705b'] },
  { key: 'romantic', name: 'Jard\u00edn rom\u00e1ntico', description: 'Retrato en arco, detalles delicados y una historia cercana.', category: 'boda', colors: ['#fff8f6', '#684755', '#7c946e'] },
  { key: 'night', name: 'Noche de gala', description: 'Composici\u00f3n asim\u00e9trica y contraste para una celebraci\u00f3n formal.', category: 'xv', colors: ['#191c22', '#f4e9d4', '#c6a677'] },
  { key: 'celebration', name: 'Celebraci\u00f3n moderna', description: 'Color expresivo, bloques din\u00e1micos y botones visibles.', category: 'graduacion', colors: ['#f9f8ef', '#223b43', '#e16c4b'] },
  { key: 'birthday', name: 'Fiesta con color', description: 'Fotograf\u00eda, fecha y una invitaci\u00f3n alegre para celebrar.', category: 'cumpleanos', colors: ['#fffaf1', '#234951', '#e45f52'] },
  { key: 'baptism', name: 'Un d\u00eda especial', description: 'Portada serena y recorrido pensado para ceremonia y familia.', category: 'bautizo', colors: ['#fafbf7', '#3a594b', '#c47e65'] }
];

type DesignPalette = {
  background: string; foreground: string; accent: string; secondary: string; muted: string;
  headingFont: string; bodyFont: string; button: string; buttonText: string;
};

const PALETTES: Record<string, DesignPalette> = {
  'boda-jardin-imperial': { background: '#f7f3eb', foreground: '#1d3528', accent: '#b68b3a', secondary: '#e8efe8', muted: '#4a6b58', headingFont: "'Cormorant Garamond', serif", bodyFont: 'Montserrat, sans-serif', button: '#1d3528', buttonText: '#fcfaf5' },
  'boda-girasoles': { background: '#2d2112', foreground: '#faf3e8', accent: '#d49b27', secondary: '#3c2b18', muted: '#e5d4b8', headingFont: "'Cormorant Garamond', serif", bodyFont: 'Montserrat, sans-serif', button: '#d49b27', buttonText: '#2d2112' },
  'boda-navy-blue': { background: '#0d1b2a', foreground: '#f8f5ef', accent: '#d4af37', secondary: '#15283d', muted: '#cbd5e1', headingFont: "'Cinzel', serif", bodyFont: 'Montserrat, sans-serif', button: '#d4af37', buttonText: '#0d1b2a' },
  'palazzo-orangerie': { background: '#f6efe2', foreground: '#152820', accent: '#c89b3c', secondary: '#13221d', muted: '#52635a', headingFont: "'Cinzel Decorative', serif", bodyFont: 'Montserrat, sans-serif', button: '#152820', buttonText: '#f6efe2' },
  'haute-couture': { background: '#fcfaf7', foreground: '#181514', accent: '#c59b48', secondary: '#f4efe6', muted: '#7a7269', headingFont: "'Cinzel Decorative', serif", bodyFont: 'Montserrat, sans-serif', button: '#181514', buttonText: '#ffffff' },
  'xv-burgundy': { background: '#240308', foreground: '#faf6f0', accent: '#d4af37', secondary: '#180104', muted: '#e2d5c3', headingFont: "'Great Vibes', cursive", bodyFont: 'Montserrat, sans-serif', button: '#d4af37', buttonText: '#240308' },
  editorial: { background: '#f7f5f1', foreground: '#202d2a', accent: '#dc705b', secondary: '#e9eee9', muted: '#6a706c', headingFont: "'Playfair Display', serif", bodyFont: 'Montserrat, sans-serif', button: '#202d2a', buttonText: '#ffffff' },
  romantic: { background: '#fff8f6', foreground: '#684755', accent: '#7c946e', secondary: '#f3e7e8', muted: '#725f65', headingFont: "'Cormorant Garamond', serif", bodyFont: 'Montserrat, sans-serif', button: '#684755', buttonText: '#ffffff' },
  night: { background: '#191c22', foreground: '#f4e9d4', accent: '#c6a677', secondary: '#30383d', muted: '#d5c8b7', headingFont: 'Cinzel, serif', bodyFont: 'Montserrat, sans-serif', button: '#c6a677', buttonText: '#191c22' },
  celebration: { background: '#f9f8ef', foreground: '#223b43', accent: '#e16c4b', secondary: '#e6efeb', muted: '#556669', headingFont: "'Playfair Display', serif", bodyFont: 'Montserrat, sans-serif', button: '#167b70', buttonText: '#ffffff' },
  birthday: { background: '#fffaf1', foreground: '#234951', accent: '#e45f52', secondary: '#e7f1e8', muted: '#596b68', headingFont: "'Playfair Display', serif", bodyFont: 'Montserrat, sans-serif', button: '#25685e', buttonText: '#ffffff' },
  baptism: { background: '#fafbf7', foreground: '#3a594b', accent: '#c47e65', secondary: '#e6eee7', muted: '#667168', headingFont: "'Cormorant Garamond', serif", bodyFont: 'Montserrat, sans-serif', button: '#3a594b', buttonText: '#ffffff' }
};

function layer(id: string, type: VisualInvitationLayer['type'], text: string, x: number, y: number, width: number, height: number, style: VisualInvitationLayer['style'], extras: Partial<VisualInvitationLayer> = {}): VisualInvitationLayer {
  return { id, type, text, x, y, width, height, style, ...extras };
}

function section(id: string, type: string, title: string, background: string, height: number, layers: VisualInvitationLayer[] = []): VisualInvitationSection {
  return { id, type, title, enabled: true, layout: 'canvas', height, background: { color: background, overlay: 0 }, layers };
}

export function buildCompleteDesign(
  key: string,
  content: InvitationContent,
  event: EventModel | undefined,
  nextId: (prefix: string) => string,
  includeModules = true
): VisualInvitationDesign {
  if (key === 'chateau-dor') {
    return buildChateauDorDesign(content, event, nextId, includeModules);
  }
  if (key === 'palais-celeste') {
    return buildPalaisCelesteDesign(content, event, nextId, includeModules);
  }
  if (key === 'palazzo-orangerie') {
    return buildPalazzoOrangerieDesign(content, event, nextId, includeModules);
  }
  const variant = PALETTES[key] ? key : 'editorial';
  const palette = PALETTES[variant];
  const coverUrl = content.coverImageUrl || content.galleryItems?.find((item) => item.url)?.url || content.gallery?.find(Boolean) || '';
  const title = content.headline ? '{{invitation.headline}}' : '{{event.title}}';
  const titleStyle: VisualInvitationLayer['style'] = { color: palette.foreground, fontFamily: palette.headingFont, fontSize: 44, fontWeight: 600, lineHeight: 1.08, textAlign: 'center', backgroundColor: 'transparent', padding: 0 };
  const bodyStyle: VisualInvitationLayer['style'] = { color: palette.muted, fontFamily: palette.bodyFont, fontSize: 16, fontWeight: 500, lineHeight: 1.45, textAlign: 'center', backgroundColor: 'transparent', padding: 0 };
  const hero = section(nextId('section'), 'hero', 'Portada', palette.background, variant === 'xv-burgundy' ? 840 : 760);
  const add = (type: VisualInvitationLayer['type'], text: string, x: number, y: number, width: number, height: number, style: VisualInvitationLayer['style'], extras: Partial<VisualInvitationLayer> = {}) => {
    hero.layers.push(layer(nextId('layer'), type, text, x, y, width, height, style, extras));
  };
  const image = (x: number, y: number, width: number, height: number, mask: NonNullable<VisualInvitationLayer['style']>['imageMask'] = 'none') => {
    if (coverUrl) {
      const heroFrameByVariant: Record<string, VisualInvitationLayer['style']> = {
        'haute-couture': { padding: 8, backgroundColor: '#faf5eb', borderWidth: 2, borderStyle: 'solid', borderColor: '#b89448', borderRadius: 120, boxShadow: '0 18px 42px rgba(24,20,17,0.18)', framePreset: 'museum-ivory' },
        editorial: { padding: 9, backgroundColor: '#ffffff', borderWidth: 1.5, borderStyle: 'solid', borderColor: '#d9cfc5', borderRadius: 12, boxShadow: '0 16px 38px rgba(32,29,27,0.14)', framePreset: 'polaroid' },
        romantic: { padding: 7, backgroundColor: '#fffaf8', borderWidth: 2, borderStyle: 'solid', borderColor: '#d6a39a', borderRadius: 120, boxShadow: '0 16px 36px rgba(143,79,69,0.16)', framePreset: 'museum-ivory' },
        night: { padding: 7, backgroundColor: '#252a2e', borderWidth: 2, borderStyle: 'solid', borderColor: '#d3a86b', borderRadius: 14, boxShadow: '0 20px 44px rgba(0,0,0,0.45)', framePreset: 'imperial-emerald' },
        birthday: { padding: 8, backgroundColor: '#ffffff', borderWidth: 2, borderStyle: 'solid', borderColor: '#d89b3c', borderRadius: 18, boxShadow: '0 16px 36px rgba(182,73,45,0.16)', framePreset: 'museum-ivory' },
        baptism: { padding: 8, backgroundColor: '#ffffff', borderWidth: 4, borderStyle: 'double', borderColor: '#7b95a8', borderRadius: 120, boxShadow: '0 16px 36px rgba(47,58,68,0.14)', framePreset: 'double-gold' },
        celebration: { padding: 8, backgroundColor: '#fffdf9', borderWidth: 2, borderStyle: 'solid', borderColor: '#b55239', borderRadius: 14, boxShadow: '0 16px 36px rgba(37,33,31,0.15)', framePreset: 'museum-ivory' }
      };
      add('image', '', x, y, width, height, { objectFit: 'cover', preserveAspectRatio: false, frameEnabled: true, imageMask: mask, borderRadius: 14, ...(heroFrameByVariant[variant] || {}) }, { url: coverUrl, name: 'Imagen de portada' });
    }
  };
  const rule = (x: number, y: number, width: number) => add('shape', '', x, y, width, .4, { backgroundColor: palette.accent, shapeKind: 'rectangle' }, { name: 'Linea decorativa' });

  if (variant === 'boda-jardin-imperial') {
    hero.background = { ...(hero.background || {}), color: palette.background, imageUrl: 'assets/boda-jardin-imperial/orangery-bg-pattern.svg', overlay: 0 };
    add('image', '', 4, 3, 92, 94, { objectFit: 'contain', preserveAspectRatio: false, backgroundColor: 'transparent' }, { url: 'assets/boda-jardin-imperial/arch-botanical-frame.svg', name: 'Arco de Invernadero' });
    add('image', '', 36, 9, 28, 16, { objectFit: 'contain', preserveAspectRatio: true, backgroundColor: 'transparent' }, { url: 'assets/boda-jardin-imperial/crest-orangery.svg', name: 'Escudo L’Orangerie' });
    add('text', 'JARDÍN IMPERIAL · L’ORANGERIE', 12, 27, 76, 4, { ...bodyStyle, color: palette.accent, fontSize: 11, fontWeight: 700, letterSpacing: 3 }, { name: 'Rótulo editorial' });
    add('text', title, 8, 33, 84, 15, { ...titleStyle, fontSize: 46, color: palette.foreground, fontWeight: 600 }, { name: 'Nombres de los novios' });
    if (coverUrl) {
      add('image', '', 26, 49, 48, 22, { objectFit: 'cover', preserveAspectRatio: false, frameEnabled: true, imageMask: 'arch', padding: 6, backgroundColor: '#fcfaf5', borderRadius: 120, borderWidth: 1.5, borderColor: '#b68b3a', borderStyle: 'solid' }, { url: coverUrl, name: 'Retrato en arco' });
    } else {
      add('image', '', 24, 52, 52, 6, { objectFit: 'contain', preserveAspectRatio: true, backgroundColor: 'transparent' }, { url: 'assets/boda-jardin-imperial/divider-olive-gold.svg', name: 'Divisor olivo & oro' });
    }
    if (event?.date) add('text', '{{event.date}}', 10, 74, 80, 5, { ...bodyStyle, color: palette.foreground, fontSize: 13, fontWeight: 600, letterSpacing: 2.5 }, { name: 'Fecha del evento' });
  } else if (variant === 'boda-girasoles') {
    hero.background = { ...(hero.background || {}), color: palette.background, imageUrl: 'assets/boda-girasoles/portada-bg-clean.jpg', overlay: 0.35 };
    add('text', 'Boda de', 10, 6, 80, 5, { ...bodyStyle, color: '#f5efe6', fontFamily: "'Cormorant Garamond', serif", fontSize: 22, fontWeight: 500, letterSpacing: 2 }, { name: 'Subtítulo (Boda de)' });
    add('text', title, 6, 13, 88, 13, { ...titleStyle, fontSize: 46, color: '#faf3e8', fontWeight: 700 }, { name: 'Nombres de los novios' });
    const heroPhoto = coverUrl || 'assets/boda-girasoles/flores-girasoles.webp';
    add('image', '', 26, 28, 48, 28, { objectFit: coverUrl ? 'cover' : 'contain', preserveAspectRatio: !coverUrl, frameEnabled: Boolean(coverUrl), imageMask: coverUrl ? 'arch' : 'none', padding: coverUrl ? 6 : 0, backgroundColor: coverUrl ? '#3c2b18' : 'transparent', borderRadius: coverUrl ? 120 : 0, borderWidth: coverUrl ? 2 : 0, borderColor: '#d49b27', borderStyle: 'solid' }, { url: heroPhoto, name: 'Girasoles / Portada' });
    add('image', '', 42, 58, 16, 7, { objectFit: 'contain', preserveAspectRatio: true, backgroundColor: 'transparent' }, { url: 'assets/boda-girasoles/wedding-rings.png', name: 'Anillos dorados' });
    rule(28, 68, 44);
    if (event?.date) add('text', '{{event.date}}', 10, 72, 80, 5, { ...bodyStyle, color: palette.accent, fontSize: 13, fontWeight: 700, letterSpacing: 2.5 }, { name: 'Fecha del evento' });
  } else if (variant === 'boda-navy-blue') {
    hero.background = { ...(hero.background || {}), color: palette.background, imageUrl: 'assets/boda-navy-blue/watercolor-navy-bg.jpg', overlay: 0.35 };
    add('text', 'GALA NUPCIAL · NAVY BLUE & GOLD', 10, 6, 80, 4, { ...bodyStyle, color: palette.accent, fontSize: 11, fontWeight: 700, letterSpacing: 3 }, { name: 'Etiqueta de gala' });
    const navyPhoto = coverUrl || 'assets/boda-navy-blue/flor-navy-3.webp';
    add('image', '', 20, 12, 60, 40, { objectFit: coverUrl ? 'cover' : 'contain', preserveAspectRatio: !coverUrl, frameEnabled: Boolean(coverUrl), imageMask: coverUrl ? 'arch' : 'none', padding: coverUrl ? 7 : 0, backgroundColor: coverUrl ? '#15283d' : 'transparent', borderRadius: coverUrl ? 120 : 0, borderWidth: coverUrl ? 2 : 0, borderColor: '#d4af37', borderStyle: 'solid' }, { url: navyPhoto, name: 'Flores nobles / Portada' });
    add('image', '', 25, 53, 50, 6, { objectFit: 'contain', preserveAspectRatio: true, backgroundColor: 'transparent' }, { url: 'assets/boda-navy-blue/flores-divisor-gold.png', name: 'Divisor floral de oro' });
    add('text', title, 8, 60, 84, 16, { ...titleStyle, fontSize: 40, color: '#f8f5ef', fontWeight: 700, letterSpacing: 1.2 }, { name: 'Nombres' });
    if (event?.date) add('text', '{{event.date}}', 10, 78, 80, 5, { ...bodyStyle, color: palette.accent, fontSize: 13, fontWeight: 600, letterSpacing: 2.5 }, { name: 'Fecha del evento' });
  } else if (variant === 'haute-couture') {
    rule(20, 7, 60);
    add('text', 'EXCLUSIVE CELEBRATION · HAUTE COUTURE', 10, 10, 80, 5, { ...bodyStyle, color: palette.accent, fontSize: 10, fontWeight: 700, letterSpacing: 3 });
    image(20, 16, 60, 44, 'arch');
    rule(35, 62, 30);
    add('text', title, 8, 65, 84, 18, { ...titleStyle, fontSize: 44, letterSpacing: 1 }, { name: 'Nombre del evento' });
    if (event?.date) add('text', '{{event.date}}', 10, 84, 80, 5, { ...bodyStyle, color: palette.accent, fontSize: 13, fontWeight: 600, letterSpacing: 2 }, { name: 'Fecha del evento' });
  } else if (variant === 'xv-burgundy') {
    hero.background = { ...(hero.background || {}), color: palette.background, imageUrl: 'assets/templates/xv-burgundy/velvet-bg.jpg', overlay: 0.2 };
    add('text', 'MIS XV AÑOS', 10, 5, 80, 4, { ...bodyStyle, color: palette.accent, fontSize: 13, fontWeight: 700, letterSpacing: 4 }, { name: 'Rótulo real' });
    const portraitUrl = coverUrl || 'assets/templates/xv-burgundy/portrait.jpg';
    add('image', '', 18, 11, 64, 44, { objectFit: 'cover', preserveAspectRatio: false, frameEnabled: true, imageMask: 'arch', padding: 8, backgroundColor: '#2a050b', borderRadius: 120, borderWidth: 2.5, borderColor: '#d4af37', borderStyle: 'solid', framePreset: 'velvet-burgundy', boxShadow: '0 18px 44px rgba(0,0,0,0.62), 0 0 24px rgba(212,175,55,0.35)' }, { url: portraitUrl, name: 'Retrato de la quinceañera' });
    add('text', 'Mis Quince', 10, 58, 80, 7, { ...titleStyle, fontSize: 46, color: palette.accent, fontWeight: 400 }, { name: 'Mis Quince' });
    add('text', title, 6, 65, 88, 8, { ...titleStyle, fontFamily: "'Cinzel Decorative', 'Playfair Display', serif", fontSize: 32, color: '#faf6f0', fontWeight: 700, letterSpacing: 1.5 }, { name: 'Nombre de la quinceañera' });
    rule(28, 74, 44);
    if (event?.date) add('text', '{{event.date}}', 10, 76, 80, 4, { ...bodyStyle, color: '#e2d5c3', fontSize: 13, fontWeight: 600, letterSpacing: 3 }, { name: 'Fecha del evento' });
  } else if (variant === 'editorial') {
    image(9, 7, 82, 45);
    add('text', 'UNA CELEBRACIÓN ESPECIAL', 12, 54, 76, 5, { ...bodyStyle, color: palette.accent, fontSize: 11, fontWeight: 700, letterSpacing: 2 });
    add('text', title, 10, 61, 80, 19, titleStyle, { name: 'Nombre del evento' });
    rule(42, 83, 16);
  } else if (variant === 'romantic') {
    rule(19, 9, 62);
    image(24, 13, 52, 42, 'arch');
    add('text', 'UN DIA PARA RECORDAR', 12, 59, 76, 5, { ...bodyStyle, color: palette.accent, fontSize: 11, fontWeight: 700, letterSpacing: 2 });
    add('text', title, 10, 67, 80, 18, { ...titleStyle, fontSize: 47 }, { name: 'Nombre del evento' });
  } else if (variant === 'night') {
    image(7, 8, 86, 43);
    rule(12, 57, 76);
    add('text', 'TE ESPERAMOS', 12, 61, 76, 5, { ...bodyStyle, color: palette.accent, fontSize: 11, fontWeight: 700, letterSpacing: 1.5 });
    add('text', title, 10, 69, 80, 16, { ...titleStyle, fontSize: 37 }, { name: 'Nombre del evento' });
    if (event?.date) add('text', '{{event.date}}', 12, 86, 76, 5, { ...bodyStyle, color: palette.foreground, fontSize: 13 });
  } else if (variant === 'birthday') {
    add('shape', '', 0, 0, 100, 9, { backgroundColor: palette.secondary, shapeKind: 'rectangle' }, { name: 'Franja de color' });
    add('text', 'FIESTA DE CUMPLEAÑOS', 11, 10, 78, 6, { ...bodyStyle, color: palette.accent, fontSize: 11, fontWeight: 700, letterSpacing: 1.6 });
    image(12, 19, 76, 36, 'rounded');
    add('text', title, 9, 59, 82, 20, { ...titleStyle, fontSize: 38 }, { name: 'Nombre del evento' });
    rule(35, 81, 30);
    if (event?.date) add('text', '{{event.date}}', 12, 83, 76, 6, { ...bodyStyle, color: palette.foreground, fontSize: 14 });
  } else if (variant === 'baptism') {
    rule(24, 8, 52);
    add('shape', '', 15, 15, 70, 42, { backgroundColor: palette.secondary, shapeKind: 'rectangle', borderRadius: 3 }, { name: 'Marco de portada' });
    image(22, 12, 56, 42, 'arch');
    add('text', 'CELEBRAMOS EL BAUTIZO', 12, 59, 76, 6, { ...bodyStyle, color: palette.accent, fontSize: 11, fontWeight: 700, letterSpacing: 1.2 });
    add('text', title, 9, 67, 82, 18, { ...titleStyle, fontSize: 43 }, { name: 'Nombre del evento' });
    if (event?.date) add('text', '{{event.date}}', 12, 86, 76, 5, { ...bodyStyle, color: palette.muted, fontSize: 13 });
  } else {
    add('shape', '', 0, 0, 44, 56, { backgroundColor: palette.secondary, shapeKind: 'rectangle' }, { name: 'Bloque de color' });
    add('text', 'CELEBREMOS JUNTOS', 8, 22, 36, 7, { ...bodyStyle, color: palette.accent, fontSize: 11, fontWeight: 700, textAlign: 'left', letterSpacing: 1.5 });
    image(50, 10, 43, 47);
    add('text', title, 8, 61, 84, 21, { ...titleStyle, textAlign: 'left', fontSize: 37 }, { name: 'Nombre del evento' });
    rule(8, 85, 25);
  }

  const sections: VisualInvitationSection[] = [hero];
  if (!includeModules) return { version: 1, active: false, mode: 'easy', presentationMode: 'continuous', responsiveMode: 'shared', theme: theme(palette, variant), sections };

  const introHeight = variant === 'xv-burgundy' ? 580 : 410;
  const intro = section(nextId('section'), 'custom', 'Bienvenida', variant === 'night' ? '#252a2e' : (variant === 'xv-burgundy' ? '#180104' : palette.secondary), introHeight);
  const introEyebrow = variant === 'haute-couture'
    ? 'NUESTRA CELEBRACIÓN'
    : variant === 'xv-burgundy'
      ? 'MIS QUINCE AÑOS'
      : variant === 'birthday' ? 'NOS VEMOS EN LA FIESTA' : variant === 'baptism' ? 'UN DÍA PARA COMPARTIR' : 'NOS VEMOS PRONTO';
  const introFallback = variant === 'haute-couture'
    ? 'Nos complace invitarte a ser parte de este momento inolvidable'
    : variant === 'xv-burgundy'
      ? 'Te invito a compartir conmigo una noche mágica e inolvidable'
      : variant === 'birthday' ? 'Acompáñanos a festejar' : variant === 'baptism' ? 'Celebremos este momento en familia' : 'Acompáñanos a celebrar';
  if (variant === 'xv-burgundy') {
    intro.background = { ...(intro.background || {}), color: '#180104', imageUrl: '' };
    intro.layers = [
      layer(nextId('layer'), 'image', '', 6, 4, 88, 92, { objectFit: 'cover', preserveAspectRatio: false, frameEnabled: true, borderRadius: 18, borderWidth: 1.5, borderStyle: 'solid', borderColor: 'rgba(212,175,55,0.45)', boxShadow: '0 20px 50px rgba(0,0,0,0.6)' }, { url: 'assets/templates/xv-burgundy/welcome-card.jpg', name: 'Tarjeta de bienvenida' }),
      layer(nextId('layer'), 'text', 'MIS QUINCE AÑOS', 16, 19, 68, 5, { ...bodyStyle, color: '#8c1d2e', fontSize: 11, fontWeight: 800, letterSpacing: 3 }, { name: 'Encabezado' }),
      layer(nextId('layer'), 'text', 'Te invito a celebrar conmigo', 12, 25, 76, 8, { ...titleStyle, fontFamily: "'Cinzel Decorative', 'Playfair Display', serif", fontSize: 26, color: '#5c0d18', fontWeight: 700 }, { name: 'Título' }),
      layer(nextId('layer'), 'text', content.message || content.subheadline ? '{{invitation.message}}' : introFallback, 15, 34, 70, 26, { ...titleStyle, fontFamily: "'Great Vibes', cursive", fontSize: 22, color: '#3a0810', lineHeight: 1.45, textAlign: 'center' }, { name: 'Mensaje de bienvenida' })
    ];
    if (event?.date) intro.layers.push(layer(nextId('layer'), 'text', '{{event.date}}', 16, 62, 68, 5, { ...bodyStyle, color: '#d4af37', fontSize: 13, fontWeight: 700, letterSpacing: 2.5 }, { name: 'Fecha' }));
  } else {
    intro.layers = [
      layer(nextId('layer'), 'text', introEyebrow, 15, 19, 70, 8, { ...bodyStyle, color: palette.accent, fontSize: 11, fontWeight: 700, letterSpacing: 2 }),
      layer(nextId('layer'), 'text', content.message || content.subheadline ? '{{invitation.message}}' : introFallback, 12, 35, 76, 28, { ...titleStyle, fontSize: 35 }, { name: 'Mensaje de bienvenida' })
    ];
    if (event?.date) intro.layers.push(layer(nextId('layer'), 'text', '{{event.date}}', 15, 72, 70, 9, { ...bodyStyle, color: palette.accent, fontSize: 16 }));
  }
  sections.push(intro);

  const settings = content.sectionSettings || {};
  const modules: Array<{ type: string; title: string; show: boolean; height: number }> = [
    { type: 'story', title: content.storyTitle || 'Nuestra historia', show: settings.story !== false && Boolean(content.storyBody), height: variant === 'xv-burgundy' ? 520 : 620 },
    { type: 'countdown', title: 'Cuenta regresiva', show: Boolean(event?.date), height: variant === 'xv-burgundy' ? 360 : 760 },
    { type: 'locations', title: 'Ubicación y mapa', show: settings.locations !== false && Boolean(content.locations?.length), height: variant === 'xv-burgundy' ? 580 : variant === 'haute-couture' ? 820 : 760 },
    { type: 'itinerary', title: 'Itinerario', show: settings.itinerary !== false && Boolean(content.itinerary?.length), height: variant === 'xv-burgundy' ? 560 : variant === 'haute-couture' ? 800 : 760 },
    { type: 'dressCode', title: 'Código de vestimenta', show: settings.dressCode !== false && Boolean(content.dressCode || content.dressCodeDescription), height: variant === 'xv-burgundy' ? 500 : 760 },
    { type: 'gallery', title: 'Galería', show: settings.gallery !== false && Boolean(content.galleryItems?.length || content.gallery?.length), height: variant === 'xv-burgundy' ? 520 : variant === 'haute-couture' ? 840 : 760 },
    { type: 'gifts', title: 'Mesa de regalos', show: (settings.giftRegistry !== false && Boolean(content.giftRegistry?.length)) || (settings.digitalEnvelope !== false && Boolean(content.digitalEnvelope?.clabe || content.digitalEnvelope?.account)), height: variant === 'xv-burgundy' ? 580 : variant === 'haute-couture' ? 880 : 760 },
    { type: 'lodging', title: 'Hospedaje', show: settings.lodging !== false && Boolean(content.lodging?.length), height: variant === 'xv-burgundy' ? 560 : 760 },
    { type: 'rsvp', title: 'Confirma tu asistencia', show: settings.rsvp !== false, height: variant === 'xv-burgundy' ? 680 : 920 },
    { type: 'album', title: 'Álbum colectivo', show: settings.guestAlbum !== false, height: variant === 'xv-burgundy' ? 420 : 760 },
    { type: 'dedications', title: 'Dedicatorias', show: settings.dedications !== false, height: variant === 'xv-burgundy' ? 520 : 760 },
    { type: 'songs', title: 'Peticiones al DJ', show: settings.songRequests !== false, height: variant === 'xv-burgundy' ? 520 : 760 }
  ];
  const order = variant === 'haute-couture'
    ? ['countdown', 'story', 'locations', 'itinerary', 'dressCode', 'gallery', 'gifts', 'lodging', 'rsvp', 'album', 'dedications', 'songs']
    : variant === 'xv-burgundy'
      ? ['countdown', 'locations', 'itinerary', 'dressCode', 'gallery', 'gifts', 'lodging', 'rsvp', 'story', 'dedications', 'album', 'songs']
      : variant === 'birthday'
        ? ['countdown', 'locations', 'itinerary', 'gallery', 'rsvp', 'gifts', 'dressCode', 'story', 'album', 'songs', 'dedications', 'lodging']
        : variant === 'baptism'
          ? ['story', 'countdown', 'locations', 'itinerary', 'dressCode', 'gallery', 'rsvp', 'gifts', 'dedications', 'album', 'lodging', 'songs']
          : variant === 'romantic'
            ? ['story', 'countdown', 'gallery', 'locations', 'itinerary', 'dressCode', 'gifts', 'lodging', 'rsvp', 'dedications', 'album', 'songs']
            : variant === 'night'
              ? ['countdown', 'locations', 'itinerary', 'story', 'gallery', 'dressCode', 'gifts', 'lodging', 'rsvp', 'songs', 'album', 'dedications']
              : ['countdown', 'story', 'locations', 'itinerary', 'gallery', 'dressCode', 'gifts', 'lodging', 'rsvp', 'album', 'dedications', 'songs'];
  order.forEach((type) => {
    const module = modules.find((item) => item.type === type);
    if (!module?.show) return;
    const index = sections.length;
    const background = index % 2 ? palette.background : (variant === 'night' ? '#252a2e' : (variant === 'xv-burgundy' ? '#180104' : palette.secondary));
    const item = section(nextId('section'), type, module.title, background, module.height);
    if (variant === 'xv-burgundy') {
      item.background = {
        color: index % 2 === 0 ? '#180104' : '#240308',
        imageUrl: '',
        overlay: 0
      };
    }
    item.moduleStyle = { layout: ['itinerary', 'locations', 'gallery'].includes(type) ? 'grid' : 'list', columns: type === 'gallery' ? 3 : 2, alignment: 'center', surface: variant === 'haute-couture' ? 'soft' : 'transparent', cardStyle: variant === 'haute-couture' || variant === 'xv-burgundy' ? 'bordered' : 'none', gap: variant === 'haute-couture' || variant === 'xv-burgundy' ? 16 : 14, showTitle: true };
    sections.push(item);
  });
  if (sections.some((item) => item.type === 'rsvp')) {
    const buttonY = variant === 'xv-burgundy' ? 83 : ['haute-couture', 'night', 'celebration', 'birthday', 'baptism'].includes(variant) ? 90 : 88;
    hero.layers.push(layer(nextId('layer'), 'button', 'Confirmar asistencia', variant === 'celebration' ? 8 : (variant === 'xv-burgundy' ? 22 : 29), buttonY, variant === 'xv-burgundy' ? 56 : 42, 7,
      { backgroundColor: palette.button, color: palette.buttonText, fontFamily: palette.bodyFont, fontSize: 13, fontWeight: 700, textAlign: 'center', borderRadius: variant === 'romantic' || variant === 'haute-couture' || variant === 'xv-burgundy' ? 30 : 4, padding: 8, borderWidth: variant === 'xv-burgundy' ? 1 : undefined, borderColor: variant === 'xv-burgundy' ? '#e8c85c' : undefined, borderStyle: variant === 'xv-burgundy' ? 'solid' : undefined, boxShadow: variant === 'xv-burgundy' ? '0 8px 24px rgba(212, 175, 55, 0.45)' : undefined },
      { name: 'Ir a RSVP', binding: 'section:rsvp' }));
  }
  return { version: 1, active: true, mode: 'easy', presentationMode: 'continuous', responsiveMode: 'shared', theme: theme(palette, variant), sections };
}

function theme(palette: DesignPalette, variant?: string): NonNullable<VisualInvitationDesign['theme']> {
  return { backgroundColor: palette.background, textColor: palette.foreground, accentColor: palette.accent, headingFont: palette.headingFont, bodyFont: palette.bodyFont, buttonBackgroundColor: palette.button, buttonTextColor: palette.buttonText, buttonStyle: 'solid', buttonRadius: variant === 'romantic' || variant === 'haute-couture' || variant === 'xv-burgundy' ? 30 : 4 };
}
