import { EventModel, InvitationContent, PlanDefinition, SectionSettings } from '../core/models';
import { PlanPermissionsService } from '../core/plan-permissions.service';
import { invitationChoices, invitationGroups } from './invitation-choices';

export const moduleGroups = [{title:'Diseño y acceso',keys:['content','style','access']}, ...invitationGroups];
export type OptionalKey = keyof SectionSettings;
const hints: Record<string,string> = {
    content:'Título, mensaje, enlace y logos', style:'Colores y tipografía', access:'NIP y registro de invitados',
    story:'Tu historia y fotografías', locations:'Direcciones, rutas y mapas', itinerary:'Actividades, horas y lugares',
    dressCode:'Vestimenta y colores', lodging:'Hoteles y reservaciones', rsvp:'Asistencia, pases y preguntas',
    giftRegistry:'Tiendas y enlaces de regalos', digitalEnvelope:'Transferencias y código QR',
    dedications:'Mensajes de tus invitados', gallery:'Fotos del evento', guestAlbum:'Fotos de los invitados',
    backgroundMusic:'Audio general o por sección', songRequests:'Sugerencias para el DJ'
};
const aliases: Record<string,string> = {guest_album:'guestAlbum', gifts:'giftRegistry', rsvp_rules:'rsvp'};
export const optionalKey = (key:string) => (aliases[key] || key) as OptionalKey;
export const features: Record<string,string> = {
  guestAlbum:'collective_album',dedications:'dedications',songRequests:'song_requests',access:'private_access'
};

export function moduleActive(name:string, content?:InvitationContent, event?:EventModel): boolean {
  const key = optionalKey(name);
  const setting = content?.sectionSettings?.[key];
  const gift = content?.giftSettings;
  switch (key) {
    case 'songRequests': return setting ?? event?.externalContent?.songRequestSettings?.enabled ?? content?.songRequestSettings?.enabled ?? true;
    case 'guestAlbum': return setting !== false && content?.privateAlbumEnabled !== false;
    case 'dedications': return setting !== false && content?.dedicationSettings?.enabled !== false;
    case 'giftRegistry': return setting !== false && gift?.enabled !== false && gift?.showRegistry !== false;
    case 'digitalEnvelope': return setting !== false && gift?.enabled !== false && gift?.showEnvelope !== false;
    default: return setting !== false;
  }
}

export function changeModule(content:InvitationContent, key:OptionalKey, active:boolean): void {
  const settings = content.sectionSettings ||= {};
  if (key==='giftRegistry' || key==='digitalEnvelope') {
    const registry = key==='giftRegistry' ? active : moduleActive('giftRegistry',content);
    const envelope = key==='digitalEnvelope' ? active : moduleActive('digitalEnvelope',content);
    content.giftSettings = {...content.giftSettings,enabled:registry || envelope,showRegistry:registry,showEnvelope:envelope};
  }
  settings[key] = active;
  if (key==='guestAlbum') content.privateAlbumEnabled = active;
  if (key==='dedications') content.dedicationSettings = {...content.dedicationSettings,enabled:active};
  if (key==='songRequests') content.songRequestSettings = {...content.songRequestSettings,enabled:active};
}

export function moduleLocked(key:string, plan:PlanDefinition, permissions:PlanPermissionsService):boolean {
  if (key==='guestAlbum' && permissions.getNumericLimit(plan,'album_photos',20)>0) return false;
  return !!features[key] && !permissions.hasFeature(plan,features[key]);
}

export function moduleRows(content:InvitationContent,event:EventModel|undefined,plan:PlanDefinition,permissions:PlanPermissionsService) {
  return moduleGroups.flatMap((group,groupIndex)=>group.keys.map(key=>{
    const locked = groupIndex!==0 && moduleLocked(key,plan,permissions);
    return {key,...invitationChoices[key],groupIndex,hint:hints[key],mandatory:groupIndex===0,
      locked,active:!locked && moduleActive(key,content,event),plan:key==='songRequests'?'Signature+':'Essential+'};
  }));
}
export type ModuleRow = ReturnType<typeof moduleRows>[number];
