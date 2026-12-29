import { invitationChoices } from '../shared/invitation-choices';

const aliases:Record<string,string> = {
  hero:'content', portada:'content', collectiveAlbum:'guestAlbum', album:'guestAlbum',
  songs:'songRequests', gifts:'giftRegistry', 'dress-code':'dressCode'
};
export function sectionName(key:string):string {
  const name=aliases[key] || key;
  return Object.hasOwnProperty.call(invitationChoices,name) ? name : '';
}

function blocks(doc:Document) {
  return Array.from(doc.querySelectorAll<HTMLElement>('[data-section-key]'))
    .map(el=>({el,key:sectionName(el.dataset['sectionKey'] || ''),rect:el.getBoundingClientRect()}))
    .filter(b=>b.key && b.rect.height>0 && b.rect.width>0);
}

export function jumpToSection(doc:Document, tab:string):boolean {
  const key=sectionName(tab);
  if (!key) return false;
  const block=blocks(doc).find(b=>b.key===key);
  if (!block && key==='content') {doc.defaultView?.scrollTo(0,0);return true;}
  if (!block) return false;
  const bar=doc.querySelector('.nw-draft-preview-bar')?.getBoundingClientRect().height || 0;
  block.el.style.scrollMarginTop=(bar+55)+'px';
  block.el.scrollIntoView({block:'start',behavior:'auto'});
  return true;
}

// Follow the reading line rather than an intersection ratio: a section can
// exceed several screens. Capture scroll on nested template containers too.
export function watchSections(doc:Document, change:(key:string)=>void):()=>void {
  let pending:ReturnType<typeof setTimeout>;
  const read=()=>{
    const height=doc.defaultView?.innerHeight || 0;
    const line=height*0.36;
    const sections=blocks(doc);
    const atLine=sections.find(({rect})=>rect.top<=line && rect.bottom>line);
    if (atLine) change(atLine.key);
    else if ((doc.defaultView?.scrollY || 0)<10 && sections[0]?.rect.top>line) change('content');
  };
  const schedule=()=>{clearTimeout(pending);pending=setTimeout(read,170);};
  doc.addEventListener('scroll',schedule,true);
  return ()=>{clearTimeout(pending);doc.removeEventListener('scroll',schedule,true);};
}
