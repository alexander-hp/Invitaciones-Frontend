import { InvitationModel, EventModel } from '../core/models';

export type Progress='Completa'|'En progreso'|'Sin configurar'|'Revisar'|'Oculta'|'Predeterminada';
const present=(s?:string)=>!!s?.trim();
const partial=(ok:boolean,started:boolean):Progress=>ok?'Completa':started?'En progreso':'Sin configurar';

export function sectionProgress(key:string,inv:InvitationModel,event?:EventModel):Progress {
  const c=inv.content, r=inv.rsvpSettings, bank=c.digitalEnvelope;
  const list=<T>(items:T[]|undefined,complete:(row:T)=>boolean):Progress=>
    items?.length ? partial(items.every(complete),true) : 'Sin configurar';
  switch (key) {
    case 'content': return partial(present(c.headline) && !!event?.date,present(c.headline)||present(c.subheadline));
    case 'story': return partial(present(c.storyBody ?? c.message),present(c.storyTitle));
    case 'locations': return list(c.locations,l=>present(l.name) && [l.address,l.mapUrl,l.wazeUrl].some(present));
    case 'itinerary': return list(c.itinerary,i=>present(i.title) && present(i.time));
    case 'dressCode': return partial(present(c.dressCode),!!(c.dressCodeDescription||c.dressCodeImageUrl||c.dressCodeOptions?.length));
    case 'lodging': return list(c.lodging,l=>present(l.name)&&[l.address,l.phone,l.url,l.mapUrl,l.websiteUrl].some(present));
    case 'gallery': return partial(!!c.gallery?.some(present) || !!c.galleryItems?.length,false);
    case 'giftRegistry': return list(c.giftRegistry,g=>[g.store,g.title,g.label].some(present)&&present(g.url));
    case 'digitalEnvelope':
      if ((bank?.clabe && !/^\d{18}$/.test(bank.clabe)) || (bank?.account && !/^\d{1,20}$/.test(bank.account))) return 'Revisar';
      return partial(!!(bank?.clabe||bank?.account||bank?.qrImageUrl),!!(bank?.bank||bank?.holder||bank?.note));
    case 'backgroundMusic': return partial(present(c.musicUrl)||Object.values(c.sectionMusic||{}).some(present),false);
    case 'rsvp':
      if (r?.deadline && event?.date && r.deadline.slice(0,10)>event.date.slice(0,10)) return 'Revisar';
      if (r?.customQuestions?.some(q=>!present(q.label)||q.type==='select'&&!q.options?.some(present))) return 'Revisar';
      if (r?.deadline || r?.customQuestions?.length) return 'Completa';
      break;
    case 'access': if (inv.accessMode==='guest_list' || inv.accessMode==='specific_users') return 'Completa'; break;
  }
  return inv.editedSections?.includes(key)?'Completa':'Predeterminada';
}
