// Both entry points use the same invitation section keys.
export const invitationGroups = [
  {title:'El evento', keys:['story','locations','itinerary','dressCode','lodging']},
  {title:'Tus invitados', keys:['rsvp','giftRegistry','digitalEnvelope','dedications']},
  {title:'Fotos y música', keys:['gallery','guestAlbum','backgroundMusic','songRequests']}
];

export const invitationChoices: Record<string, {label:string; icon:string}> = {
  content:{label:'Datos',icon:'type'}, style:{label:'Estilo',icon:'palette'}, access:{label:'Acceso y NIP',icon:'key-round'},
  story:{label:'Historia',icon:'heart'}, locations:{label:'Ubicaciones',icon:'map-pin'},
  itinerary:{label:'Itinerario',icon:'clock'}, dressCode:{label:'Vestimenta',icon:'gem'},
  lodging:{label:'Hospedaje',icon:'hotel'}, rsvp:{label:'Confirmación',icon:'clipboard'},
  giftRegistry:{label:'Mesa de regalos',icon:'gift'}, digitalEnvelope:{label:'Sobre digital',icon:'mail'},
  dedications:{label:'Dedicatorias',icon:'message-circle'}, gallery:{label:'Galería',icon:'images'},
  guestAlbum:{label:'Álbum compartido',icon:'camera'}, backgroundMusic:{label:'Música de fondo',icon:'music'},
  songRequests:{label:'Peticiones al DJ',icon:'mic-vocal'}
};
