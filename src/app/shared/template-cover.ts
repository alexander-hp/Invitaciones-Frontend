import type { InvitationModel } from '../core/models';

// Solo fondos limpios: las miniaturas del catálogo incluyen textos y botones de ejemplo.
const wedding = 'assets/templates/chateau-dor/';
const defaults: Record<string, string> = {
  'classic-vertical': wedding + 'gallery-floral-tablescape.jpg',
  'envelope-cards': wedding + 'hero-editorial-couple.jpg',
  'modern-minimal': wedding + 'gallery-floral-tablescape.jpg',
  'boda-mobile-first': wedding + 'story-romance-moment.jpg',
  'boda-desktop-first': wedding + 'hero-editorial-couple.jpg',
  'boda-cards-lateral': wedding + 'gallery-toast-champagne.jpg',
  'boda-creativa-premium': wedding + 'gallery-floral-tablescape.jpg',
  'template-boda': wedding + 'story-romance-moment.jpg',
  'template-xv': 'assets/templates/xv-burgundy/tiara-banner.jpg',
  'template-graduacion': 'assets/boda-navy-blue/watercolor-navy-bg.jpg',
  'template-cumpleanos': wedding + 'gallery-toast-champagne.jpg',
  'template-bautizo': wedding + 'ceremony-chapel-etching.jpg',
  'template-otro': 'assets/boda-navy-blue/watercolor-navy-bg.jpg',
  'boda-jardin-imperial': 'assets/templates/palazzo-orangerie/garden-portrait.webp',
  'xv-burgundy': 'assets/templates/xv-burgundy/portrait.jpg'
};

const aliases: Record<string, string> = {
  classic:'classic-vertical', editorial:'classic-vertical', 'mobile-cards':'envelope-cards', envelope:'envelope-cards',
  'template-3':'modern-minimal','plantilla-3':'modern-minimal',minimal:'modern-minimal',
  'boda-mobile':'boda-mobile-first','wedding-mobile-first':'boda-mobile-first',
  'boda-desktop':'boda-desktop-first','wedding-desktop-first':'boda-desktop-first',
  'cards-lateral':'boda-cards-lateral','boda-cards':'boda-cards-lateral','wedding-cards-lateral':'boda-cards-lateral',
  'creativa-premium':'boda-creativa-premium','boda-premium':'boda-creativa-premium','wedding-creativa-premium':'boda-creativa-premium',
  boda:'template-boda',xv:'template-xv','xv-anos':'template-xv',graduacion:'template-graduacion',
  cumpleanos:'template-cumpleanos','cumpleaños':'template-cumpleanos',bautizo:'template-bautizo',otro:'template-otro',
  'jardin-imperial':'boda-jardin-imperial','template-boda-jardin-imperial':'boda-jardin-imperial',
  'template-xv-burgundy':'xv-burgundy','mis-xv-burgundy':'xv-burgundy',burgundy:'xv-burgundy'
};

// Imágenes fijas para representar las plantillas que ya tienen ilustración o vídeo.
const nativePosters: Record<string,string> = {
  'maison-dore':'assets/templates/maison-dore/intro-poster-new-B2unBQtC.jpg',
  'boda-villa-perle':'assets/boda-villa-perle/hero-end-frame.webp',
  'boda-teatro':'assets/boda-teatro/curtain-open.jpg',
  'boda-eleganza':'assets/boda-eleganza/eleganza-poster.jpg',
  'boda-rosas':'assets/boda-rosas/intro-poster.jpg',
  'boda-girasoles':'assets/boda-girasoles/portada-bg-clean.jpg',
  'boda-navy-blue':'assets/boda-navy-blue/watercolor-navy-bg.jpg'
};

export function coverSample(content: InvitationModel['content']): string {
  const key = content?.template;
  if (!key) return '';
  const poster = nativePosters[key];
  if (typeof poster === 'string') return poster;
  return fallbackPhoto(content, key);
}

export function templateCover(key?: string): string {
  if (!key) return '';
  const image = defaults[aliases[key] || key];
  return typeof image === 'string' ? image : '';
}

// No modificar el contenido que se guarda, ni convertir una foto de muestra en un archivo del usuario.
function fallbackPhoto(content: InvitationModel['content'], key: string): string {
  if (['boda-jardin-imperial','jardin-imperial','template-boda-jardin-imperial'].includes(key) && content.gallery?.[0]) {
    return content.gallery[0];
  }
  return templateCover(key);
}

export function invitationWithCover(invitation: InvitationModel, key: string): InvitationModel {
  const content = invitation.content;
  if (!content || content.coverImageUrl?.trim()) return invitation;
  const coverImageUrl = fallbackPhoto(content, key);
  return coverImageUrl ? {...invitation, content:{...content, coverImageUrl}} : invitation;
}
