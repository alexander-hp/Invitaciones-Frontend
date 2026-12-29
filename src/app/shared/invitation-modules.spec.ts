import { sectionProgress } from './section-progress';
import { InvitationContent } from '../core/models';
import { changeModule, moduleActive } from './invitation-modules';
import { InvitationSectionPanelComponent } from './invitation-section-panel.component';

describe('Secciones de invitación',()=>{
  it('no completa un itinerario parcial ni confunde visibilidad con progreso',()=>{
    const inv:any={content:{itinerary:[]},editedSections:['itinerary']};
    expect(sectionProgress('itinerary',inv)).toBe('Sin configurar');
    inv.content.itinerary=[{title:'Cena',time:'19:00'},{title:'Fiesta'}];
    expect(sectionProgress('itinerary',inv)).toBe('En progreso');
    inv.content.itinerary[1].time='20:00';
    expect(sectionProgress('itinerary',inv)).toBe('Completa');
    expect(sectionProgress('rsvp',inv)).toBe('Predeterminada');
    inv.content.digitalEnvelope={clabe:'123'};
    expect(sectionProgress('digitalEnvelope',inv)).toBe('Revisar');
  });
  it('mantiene independientes el sobre y la mesa incluso si estaban deshabilitados',()=>{
    const c={giftSettings:{enabled:false,introText:'Para la pareja'}} as InvitationContent;
    changeModule(c,'giftRegistry',true);
    expect(moduleActive('gifts',c)).toBeTrue();
    expect(moduleActive('digitalEnvelope',c)).toBeFalse();
    changeModule(c,'digitalEnvelope',true);
    changeModule(c,'giftRegistry',false);
    expect(moduleActive('digitalEnvelope',c)).toBeTrue();
    expect(c.giftSettings?.introText).toBe('Para la pareja');
  });

  it('conserva las opciones al ocultar secciones',()=>{
    const c={dedicationSettings:{requireApproval:false},songRequestSettings:{maxRequestsPerGuest:6}} as InvitationContent;
    changeModule(c,'dedications',false);
    changeModule(c,'guestAlbum',false);
    changeModule(c,'songRequests',false);
    expect(moduleActive('guest_album',c)).toBeFalse();
    expect(c.privateAlbumEnabled).toBeFalse();
    expect(c.dedicationSettings?.requireApproval).toBeFalse();
    expect(c.songRequestSettings?.maxRequestsPerGuest).toBe(6);
    expect(moduleActive('songRequests',c)).toBeFalse();
  });

  it('combina categoría, estado y búsqueda sin acentos',()=>{
    const panel=new InvitationSectionPanelComponent();
    panel.rows=['Confirmación','Galería'].map((label,i)=>({label,key:i?'gallery':'rsvp',active:!!i,
      groupIndex:i?3:2,hint:'',icon:'',locked:false,mandatory:false,plan:''}));
    panel.query='confirmacion';
    panel.group=2;
    panel.filter='Ocultas';
    expect(panel.visible.map(r=>r.key)).toEqual(['rsvp']);
    panel.filter='Activas';
    expect(panel.visible).toEqual([]);
    panel.reset();
    expect(panel.visible.length).toBe(2);
  });
});
