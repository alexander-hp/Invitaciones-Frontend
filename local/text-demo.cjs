// In-memory drafts for the local walkthrough. Does not publish or contact any service.
const histories = new Map();
const published = new Map();
const key = inv => inv.id + ':' + inv.content.template;
function handle(inv,method,template,body,tick) {
  const old = histories.get(key(inv)) || { entries:[],versions:[] };
  if ((template || body.template) !== inv.content.template) return null;
  if (method==='PUT') {
    if (body.revision !== inv.updatedAt) return null;
    const versions = [...old.versions], time = new Date().toISOString();
    if (JSON.stringify(old.entries)!==JSON.stringify(body.entries) && (body.checkpoint || !old.last || Date.now()-old.last>=300000)) versions.unshift({time, label:'Antes de editar', entries:old.entries});
    if (body.checkpoint) versions.unshift({time, label:body.label || 'Versión guardada',entries:body.entries});
    histories.set(key(inv), { entries:body.entries, versions:versions.slice(0,12),
      last:body.checkpoint || versions.length!==old.versions.length ? Date.now() : old.last });
    inv.updatedAt=tick();
  }
  const draft = histories.get(key(inv)) || old;
  return { template:inv.content.template, revision:inv.updatedAt, entries:draft.entries, versions:draft.versions };
}
function content(inv) {
  const draft = histories.get(key(inv));
  return {...inv.content, ...(draft ? {textLayer:{template:inv.content.template,entries:draft.entries}} : {})};
}
function publish(inv) { published.set(inv.id,content(inv)); inv.status='published'; }
function view(inv,draft) { return {...inv,content:draft ? content(inv) : published.get(inv.id) || inv.content}; }
module.exports={handle,view,publish};
