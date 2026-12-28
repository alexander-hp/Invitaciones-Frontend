// Adaptador exclusivo para la compilación de desarrollo. Nunca se incorpora a src/.
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../dist/recorrido-local');
const port = Number(process.env.DEMO_PORT || 4296);
const eventId = '111111111111111111111111', id = '222222222222222222222222';
let revision = Date.now();
const nextRevision = () => new Date(++revision).toISOString();
const events = new Map();
const invitations = new Map();
const newId = () => require("node:crypto").randomBytes(12).toString("hex");
const parts = new Map();
const event = {updatedAt:nextRevision(),_id:eventId,id:eventId,title:'Sofía y Mateo',type:'boda',date:'2027-10-16T23:00:00.000Z',time:'17:00',venue:{name:'Hacienda San Gabriel'},location:'Querétaro, México',plan:'free',status:'active',externalContent:{}};
const invitation = {updatedAt:nextRevision(),_id:id,id,event,slug:'sofia-mateo-local',status:'draft',accessMode:'open',content:{
 template:'boda-jardin-imperial',headline:event.title,subheadline:'Hay días que queremos recordar siempre. Nos encantaría compartir este contigo.',
 coverImageUrl:'/assets/templates/chateau-dor/hero-editorial-couple.jpg',locations:[{name:event.venue.name,title:'Ceremonia y recepción',address:event.location}],
 itinerary:[{time:'17:00',title:'Ceremonia'},{time:'18:30',title:'Brindis en el jardín'},{time:'20:00',title:'Cena'}],
 sectionSettings:{itinerary:true,locations:true,giftRegistry:true,backgroundMusic:true,rsvp:true},
 giftSettings:{enabled:true,showRegistry:true},giftRegistry:[],musicSettings:{startSeconds:65,endSeconds:135,volume:.7}
}};
const user={id:'333333333333333333333333',_id:'333333333333333333333333',role:'user',name:'Diseño local',email:'demo@example.test',plan:'experience',verified:true};
const planDefinition={key:'free',name:'Gratis',limits:{guests:25}};
// Opt-in fixtures for the local seating tour. Keep the normal free-plan demo unchanged.
const seatingDemo = process.env.DEMO_TABLES === '1';
const seatingPlan = { ...planDefinition, key:'essential', name:'Essential', limits:{guests:100,tables:true} };
const eventDemo = process.env.DEMO_EVENT === '1';
const adminDemo=eventDemo && process.env.DEMO_ADMIN==='1';
const demoDate = (hours) => new Date(Date.now()-hours*3600000).toISOString();
const changes = [
  ['rsvp','guest','Ana Torres','Confirmó su asistencia con un acompañante.',{respuesta:'Confirmada',acompañantes:1}],
  ['guest','user','Sofía','Agregó a Mariana López al grupo Familia.',{grupo:'Familia',pases:2}],
  ['table','user','Mateo','Cambió la asignación de la mesa de recepción.',{antes:'Terraza',ahora:'Jardín'}],
  ['access','staff','Luis García','Registró la entrada de un invitado por QR.',{puerta:'Jardín'}],
  ['communication','system','','Programó recordatorios de confirmación.',{canal:'Correo',pendientes:5}],
  ['event','user','Mateo','Ajustó la hora de la ceremonia.',{antes:'16:30',ahora:'17:00'}],
  ['music','guest','Ana Torres','Envió una petición al DJ.'],
  ['album','guest','Mariana López','Compartió una foto en el álbum.',{estado:'En revisión'}],
  ['dedication','guest','Luis García','Dejó una dedicatoria para los anfitriones.']
];
function demoHistory(filters) {
  const source=Array.from({length:46},(_,index)=>{
    const [category,actorType,name,description,metadata]=changes[index%changes.length];
    return {_id:String(index+1).padStart(24,'0'),event:eventId,category,actorType,actor:{name},action:category,
      description,metadata,createdAt:demoDate(index*3+0.03)};
  });
  const query=(filters.search || '').toLowerCase();
  const found=source.filter(log=>!query||[log.actor.name,log.description,log.action].some(s=>s.toLowerCase().includes(query)));
  const matches=found.filter(log=>!filters.category || filters.category==='all' || filters.category===log.category);
  const page=Number(filters.page)||1,limit=Number(filters.limit)||20;
  const byCategory={};
  for(const log of found)byCategory[log.category]=(byCategory[log.category]||0)+1;
  return {logs:matches.slice((page-1)*limit,page*limit),pagination:{page,limit,total:matches.length,pages:Math.ceil(matches.length/limit)},
    summary:{total:found.length,today:found.filter(s=>new Date(s.createdAt).toDateString()===new Date().toDateString()).length,byCategory}};
}
const eventPlan = { ...seatingPlan, key:'experience', name:'Experience', limits:{
  ...seatingPlan.limits, dedications:true, external_portal:true, collective_album:true,
  album_photos:500, album_storage:'5 GB', albumStorageBytes:5368709120,
  swipe_moderation:true, themed_albums:true, guest_photo_search:true,
  collaborators:15,external_access:30,maxIntegrationTokens:3,dj:true,qr_checkin:true,integration_tokens:true
}};
const samples = ['hero-editorial-couple','gallery-floral-tablescape','gallery-toast-champagne','story-romance-moment'];
const gallery = samples.map((file,index)=>({
  _id:'64646464646464646464646'+index, uploaderName:['Ana Torres','Luis García','Mariana López','Ana Torres'][index],
  url:'/assets/templates/chateau-dor/'+file+'.jpg',status:['pending','approved','pending','rejected'][index],
  tags:index===1?['Recepción']:[], createdAt:'2027-10-16T18:00:00Z'
}));
const notes=[
  ['Ana Torres','¡Qué alegría verlos empezar esta etapa juntos! Que nunca falten los domingos de desayuno largo y las ganas de bailar.','wish','pending'],
  ['Luis García','Por todas las aventuras que les esperan. ¡Salud por los dos!','toast','approved'],
  ['Mariana López','Todavía recuerdo el primer viaje a la playa. ¿Quién iba a imaginar que terminaríamos aquí?','memory','pending'],
  ['Mateo López','Gracias por invitarnos.','dedication','hidden'],
  ['Ana Torres','Mensaje de prueba','dedication','rejected']
].map(([publicName,message,type,status],n)=>({_id:'67676767676767676767676'+n,publicName,message,type,status,createdAt:'2026-12-13T13:05:00Z'}));
const demoLinks=['guest_portal','album_view','photographer','guest_portal'].map((role,n)=>({
  _id:'60606060606060606060606'+n,label:['Recepción','Galería del evento','Equipo de fotografía','Ensayo'][n],
  role,expiresAt:n===3?'2024-05-23T00:00:00Z':'2030-01-01T00:00:00Z',url:'/new/external-access/demo-'+n
}));
const demoPermissions=['view_event','edit_event','view_metrics','manage_guests','manage_tables','check_in','review_album','review_dedications','manage_songs','view_payments'];
const demoRoles={staff:['view_event','check_in'],organizer:demoPermissions.slice(0,8),dj:['manage_songs'],photographer:['review_album'],owner:demoPermissions,client:['view_event','view_metrics'],venue_owner:['view_event'],vendor:['view_event']};
const demoMembers=['Ana Torres','Luis García','Mariana López','Daniel Hidalgo','Sara Reyes'].map((name,n)=>{
  const role=['organizer','staff','photographer','dj','vendor'][n];
  return {_id:newId(),name,email:'equipo'+n+'@example.test',role,permissions:[...demoRoles[role]],status:['active','invited','active','invited','disabled'][n]};
});
const demoSongs=['Luz de patio','Brindis al amanecer','Un día en la sierra','Colores de abril','El jardín de los naranjos','Vista del lago','Después del café','Camino a casa','El faro','Viento del norte','Una tarde más','Hojas de papel','La terraza','Nuestro verano'].map((title,n)=>({
  _id:newId(),title,artist:['Trío de prueba','Orquesta local','Artista de muestra'][n%3],requesterName:demoMembers[n%4].name,
  dedication:n===0?'Para quienes cruzaron el país para estar aquí.':'',
  priority:n===0?'high':'normal',status:n<11?'pending':['approved','played','rejected'][n-11],
  sourceUrl:n===11?'/assets/demo-sin-reproduccion.mp3':undefined,queuePosition:n+1
}));
if(eventDemo)demoLinks.push({_id:newId(),role:'dj',label:'Cabina de prueba',url:'/new/external-access/solo-prueba',expiresAt:'2030-01-01',revokedAt:nextRevision()});
function demoRecord(items,resource,body,prop) {
  const item=items.find(item=>item._id===resource);
  if(!item)return null;
  for(const key of ['status','tags','sections','permissions','priority','prioritySource','promotedAt','promotedTarget'])if(Object.hasOwn(body,key))item[key]=body[key];
  return {[prop]:item};
}
event.status='draft';
event.access={owner:true};
event.mode='invitation';
event.owner=invitation.owner=user.id;
events.set(eventId,event);
invitations.set(id,invitation);
const demoInvitationId=id;
// Exercise the same history rules in the loopback demo, without a database.
const textApi = require('./text-demo.cjs');
function reply(url,method,body){
 if(eventDemo && url==='/analytics/ingest')return {ok:true};
 if(eventDemo && url.startsWith('/events/'+eventId+'/')){
   const [,section,id,action]=url.slice(('/events/'+eventId).length).split('/');
   if(section==='logs' && method==='GET')return demoHistory(body);
   const example=invitations.get(demoInvitationId);
   if(section==='members'){
     if(method==='GET')return {members:demoMembers,permissions:demoPermissions,rolePermissions:demoRoles};
     if(method==='POST'){
       const member={_id:newId(),...body,status:'invited'};
       demoMembers.unshift(member);
       return {member,inviteEmailSent:false,inviteEmailError:'Simulación local, sin envío de correos'};
     }
     if(method==='DELETE')return demoRecord(demoMembers,id,{status:'disabled'},'member');
     if(method==='PATCH')return demoRecord(demoMembers,id,body,'member');
   }
   if(section==='song-requests'){
     if(method==='GET')return example && id==='promotion-options'
       ? {invitations:[{_id:example._id,slug:example.slug,status:example.status,content:{headline:example.content?.headline}}]}
       : {songRequests:demoSongs};
     if(method==='PATCH')return demoRecord(demoSongs,id,body.priority?{...body,prioritySource:'manual'}:body,'songRequest');
     if(method==='POST' && id && action==='promote'){
       return {...demoRecord(demoSongs,id,{promotedAt:nextRevision(),promotedTarget:body.target},'songRequest'),invitation:{slug:example.slug}};
     }
     if(method==='POST' && !id){
       const songRequest={_id:newId(),...body};demoSongs.unshift(songRequest);
       return {songRequest};
     }
   }
   if(method==='GET' && !id){
     if(section==='album')return {assets:gallery,usage:{bytes:gallery.length*327680,count:gallery.length}};
     if(section==='dedications')return {dedications:notes};
     if(section==='access-links')return {links:demoLinks};
     if(section==='tables')return {tables:[]};
   }
   if(method==='PATCH'&&id){
     if(section==='album')return demoRecord(gallery,id,body,'asset');
     if(section==='dedications')return demoRecord(notes,id,body,'dedication');
     if(section==='access-links')return demoRecord(demoLinks,id,body,'link');
   }
   if(section==='access-links' && method==='POST'){
     const _id=newId();
     const link={_id,role:body.role,label:body.label,sections:body.sections,url:'/new/external-access/demo-'+_id,expiresAt:new Date(Date.now()+86400000*(body.days||7)).toISOString()};
     if(link.role==='integration_api')link.accessToken='prueba-local-sin-validez';
     demoLinks.unshift(link);
     return {link};
   }
   if(section==='access-links' && method==='DELETE' && id){
     const link=demoLinks.find(l=>l._id===id);
     if(!link)return null;
     link.revokedAt=nextRevision();
     return {message:'Enlace revocado en la demo'};
   }
   if(section==='album' && method==='DELETE' && id){
     const ix=gallery.findIndex(item=>item._id===id);
     if(ix<0)return null;
     gallery.splice(ix,1);
     return {usage:{bytes:gallery.length*327680,count:gallery.length}};
   }
 }
 if(url==='/events' && method==='POST'){
   const title=String(body.title||'').trim();
   if(!title || !Number.isFinite(Date.parse(body.date)))return null;
   const key=newId();
   const created={...body,title,access:{owner:true},id:key,_id:key,owner:user.id,status:'draft',updatedAt:nextRevision(),
     venue:body.venue || {},externalContent:{},agenda:[],plan:planDefinition.key};
   events.set(key,created);
   return {event:created};
 }
 if(url==='/invitations' && method==='POST'){
   const parent=events.get(body.event);
   if(!parent)return null;
   const key=newId();
   const created={_id:key,id:key,owner:user.id,event:parent,slug:'local-'+key,status:'draft',accessMode:'open',
     updatedAt:nextRevision(),content:{headline:parent.title,...body.content},rsvpSettings:body.rsvpSettings||{}};
   invitations.set(key,created);
   return {invitation:created,publicUrl:'/new/i/'+created.slug};
 }
 const [,resource,key]=url.split('/');
 const event=resource==='events' ? events.get(key) : undefined;
 const invitation=resource==='invitations' ? invitations.get(key) : undefined;
 const draftPath='/invitations/'+key+'/draft';
 if(invitation && url.split('/')[3]==='text-drafts')return textApi.handle(invitation,method,url.split('/')[4],body,nextRevision);
 if(invitation && url==='/invitations/'+key+'/publish' && method==='POST'){
   textApi.publish(invitation);
   invitation.updatedAt=nextRevision();
   return {invitation,publicUrl:'/new/i/'+invitation.slug};
 }
 if(url==='/auth/me')return {user};
 if(url==='/invitations')return {invitations:[...invitations.values()]};
 if(url==='/events')return {events:[...events.values()]};
 if(url==='/dashboard' || url.startsWith('/dashboard/event/'))return {metrics:{events:events.size,guests:url.endsWith(eventId)?3:0,confirmed:url.endsWith(eventId)?1:0,declined:url.endsWith(eventId)?1:0,pending:url.endsWith(eventId)?1:0}};
 if(url==='/invitations/'+key && method==='PATCH' && invitation){
   if(body.content)invitation.content={...invitation.content,...body.content};
   for(const field of ['slug','template','rsvpSettings']){
     if(Object.hasOwn(body,field))invitation[field]=body[field];
   }
   invitation.updatedAt=nextRevision();
   return {invitation};
 }
 if(url.startsWith('/invitations/public/') && url.endsWith('/dedications'))return {dedications:[]};
 if(url.startsWith('/invitations/preview/') || url.startsWith('/invitations/public/')){
   const found=[...invitations.values()].find(item=>item.slug===url.split('/')[3]);
   return found ? {invitation:textApi.view(found,url.startsWith('/invitations/preview/'))} : null;
 }
 if(resource==='invitations' && !invitation)return null;
 if(url==='/invitations/'+key && method==='GET')return {invitation};
 if(url==='/events/'+key){
   if(!event)return null;
   if(method==='PATCH'||method==='PUT'){
     for(const field of ['externalContent','guestPortalSettings','venue','title','date','time','hosts','agenda']){
       if(Object.hasOwn(body,field))event[field]=body[field];
     }
     event.updatedAt=nextRevision();
   }else if(method!=='GET')return null;
   return {event};
 }
 // Keep the examples local to the seeded event; newly created events start empty.
 if(url==='/guests/event/'+eventId || url==='/rsvps/event/'+eventId) {
   const guests = ['Ana Torres','Luis García','Mariana López'].map((name,index)=>({
     _id:'33333333333333333333333'+index, name, event:eventId,
     email:'invitado'+index+'@example.test', group:index===0?'Familia':'Amigos',
     tableName:index===0?'Jardín':'', allowedCompanions:index===0?1:0,
     phone:'', status:['confirmed','pending','declined'][index], extraFields:{}
   }));
   if(url.startsWith('/guests/'))return {guests};
   return {rsvps:[0,2].map(index=>({
     _id:'44444444444444444444444'+index,name:guests[index].name,email:guests[index].email,
     response:index===0?'confirmed':'declined',companions:index===0?1:0,createdAt:events.get(eventId).updatedAt,
     message:index===0?'¡Nos vemos en la hacienda!':'Gracias por invitarnos.'
   }))};
 }
 if (seatingDemo && url==='/events/'+eventId+'/tables' && method==='GET') {
   return {tables:[
     {id:'555555555555555555555550', name:'Jardín', capacity:8, occupied:2, available:6, floor:1, shape:'round',
       guests:[{id:'333333333333333333333330',name:'Ana Torres',group:'Familia',seats:2}]},
     {id:'555555555555555555555551', name:'Terraza', capacity:6, occupied:0, available:6, floor:2, floorName:'Terraza', shape:'rect'},
     {id:'555555555555555555555552', name:'Pista central', capacity:0, floor:1, shape:'dance_floor'}
   ]};
 }
 if(url==='/payments/status'){
   const pending=body.demoEventId===eventId;
   const sample=events.get(eventId);
   if (eventDemo && pending) {
     if(adminDemo){
       const level={...seatingPlan,amount:9900,billingType:'one_time',durationMonths:6,
         limits:{...seatingPlan.limits,guests:100,validity:'6 meses',gallery_photos:50,album_photos:100,audit_log:true}};
       const payments=['pending','failed','refunded','paid','paid','paid','paid','paid'].map((status,n)=>({
         _id:newId(),event:eventId,status,package:n<3?'signature':'essential',amount:n<3?24900:9900,
         currency:'MXN',createdAt:demoDate(n*26+1)
       }));
       return {planDefinition:level,eventPlanDefinition:level,plan:'essential',eventPlan:'essential',
         eventPlanActive:true,eventPlanExpiresAt:'2029-10-16T12:00:00Z',payments};
     }
     return {planDefinition:eventPlan,eventPlanDefinition:eventPlan,plan:'experience',eventPlan:'experience',eventPlanActive:true,payments:[]};
   }
   if (seatingDemo && pending) {
     return {planDefinition:seatingPlan,eventPlanDefinition:seatingPlan,plan:'essential',eventPlan:'essential',eventPlanActive:true,payments:[]};
   }
   return {planDefinition,eventPlanDefinition:planDefinition,plan:'free',eventPlan:'free',eventPlanActive:false,
     payments:pending?[{event:eventId,package:'essential',amount:9900,currency:'MXN',status:'pending',createdAt:sample.updatedAt}]:[]};
 }
 if(url==='/payments/plans')return {plans:[],checkoutItems:[]};
 if(url==='/templates/ai/preview-prompt')return {success:true,isPreview:true,promptPreview:{systemInstruction:'Prueba sin conexión a Gemini. Parámetros que enviaría el editor:',userPrompt:JSON.stringify(body,null,2)}};
 if(url===draftPath+'/parts' && method==='PUT'){
   const {upload,revision,count,index,data}=body;
   if(revision!==invitation.updatedAt || !upload || !Number.isInteger(count) || count<1 || count>400 ||
      !Number.isInteger(index) || index<0 || index>=count || typeof data!=='string')return null;
   if(index===0)parts.set(upload,Object.assign(new Array(count).fill(null),{invitationId:key}));
   const chunks=parts.get(upload);
   if(!chunks || chunks.invitationId!==key || chunks.length!==count)return null;
   chunks[index]=data;
   return {success:true};
 }
 if(url===draftPath+'/complete' && method==='POST'){
   const chunks=parts.get(body.upload);
   if(chunks?.invitationId===key)parts.delete(body.upload);
   if(body.revision!==invitation.updatedAt || !chunks || chunks.invitationId!==key || chunks.length!==body.count || chunks.includes(null))return null;
   const raw=chunks.join('');
   if(Buffer.byteLength(raw)!==body.bytes)return null;
   return reply(draftPath,'PATCH',JSON.parse(raw));
 }
 if(url===draftPath && method==='PATCH'){
   if(body.revision!==invitation.updatedAt)return null;
   for(const key of ['accessMode','slug','template']){
     if(Object.hasOwn(body.fields||{},key))invitation[key]=body.fields[key];
   }
   for(const section of ['content','rsvpSettings']){
     invitation[section]={...invitation[section],...body[section]};
     for(const key of body.clear||[]){
       if(key.startsWith(section+'.'))delete invitation[section][key.slice(section.length+1)];
     }
   }
   for(const [upload,chunks] of parts)if(chunks.invitationId===key)parts.delete(upload);
   invitation.updatedAt=nextRevision();
   return {invitation};
 }
 if(event && url==='/events/'+key+'/invitation-schedule'&&method==='PATCH'){
   if(body.revision!==event.updatedAt)return null;
   for(const k of ['date','time','songRequestSettings'])if(Object.hasOwn(body,k))event[k]=body[k];
   event.updatedAt=nextRevision();
   return {event};
 }
 if(method!=='GET')return null;
 return {guests:[],templates:[],submissions:[],payments:[],plans:[],notifications:[],items:[],data:[],assets:[],albums:[],revisions:[],sections:[],folders:[],users:[],limits:{},events:[]}
}
const mime={'.js':'text/javascript','.css':'text/css','.html':'text/html','.jpg':'image/jpeg','.webp':'image/webp','.png':'image/png','.svg':'image/svg+xml','.ico':'image/x-icon','.woff2':'font/woff2','.woff':'font/woff','.json':'application/json','.mp4':'video/mp4','.webm':'video/webm','.webp':'image/webp'};
http.createServer(async(req,res)=>{
 try {
  if(!['127.0.0.1:'+port,'localhost:'+port].includes(req.headers.host)){res.writeHead(403);res.end();return}
  const url=new URL(req.url,'http://localhost');
  const route=decodeURIComponent(url.pathname);
  res.setHeader('Cache-Control','no-store');
  if(route.startsWith('/api/')){
    if(req.headers.origin&&req.headers.origin!=='http://'+req.headers.host){res.writeHead(403);res.end();return}
    let body='';for await(const chunk of req){body+=chunk;if(body.length>2500000)throw Error()}
    const payload=body?JSON.parse(body):{};
    if(route==='/api/payments/status')payload.demoEventId=url.searchParams.get('eventId');
    if(eventDemo && route==='/api/events/'+eventId+'/logs')Object.assign(payload,Object.fromEntries(url.searchParams));
    const data=reply(route.slice(4),req.method,payload);
    res.writeHead(data?.demoStatus || (data?200:409),{'Content-Type':'application/json'});
    res.end(JSON.stringify(data||{message:'Prueba local sin pagos, generación ni publicación.'}));return
  }
  if(route==='/editor'){res.writeHead(302,{Location:'/new/invitations/'+id+'/editor?tab=plans'});res.end();return}
  if(route==='/'){res.writeHead(302,{Location:'/new/events'});res.end();return}
  if(route==='/index.html'||route.startsWith('/new/')&&!fs.existsSync(path.join(root,route))){
    const html=fs.readFileSync(path.join(root,'index.html'),'utf8')
     .replace(/<script[^>]*src="https:[^>]*><\/script>/g,'')
     .replace('<head>','<head><script>localStorage.setItem("invitaciones_token","solo-prueba-local");localStorage.setItem("velisse_api_url",location.origin+"/api");</script>')
     .replace('<body>', '<body data-local-demo>')
     .replace('</body>',route.startsWith('/new/i/') ? '</body>' : '<div style="position:fixed;bottom:0;left:0;background:#30231f;color:white;font:11px Arial;padding:4px 9px;z-index:110">DEMO LOCAL · Sin publicación</div></body>');
    res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Security-Policy':"connect-src 'self' data: blob:; frame-src 'self' blob: data:; form-action 'self'; object-src 'none'"});res.end(html);return
  }
  const file=path.resolve(root,'.'+route);
  if(!file.startsWith(root+path.sep)||!fs.existsSync(file)||!fs.statSync(file).isFile()){res.writeHead(404);res.end();return}
  res.writeHead(200,{'Content-Type':mime[path.extname(file)]||'application/octet-stream'});
  fs.createReadStream(file).pipe(res)
 }catch{res.writeHead(400);res.end()}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/editor'));
