import { EventTableModel } from '../../core/models';

export const decor = [
  {value:'flowers',label:'Flores',defaultWidth:0.8,defaultHeight:0.8},
  {value:'pillar',label:'Pilar',defaultWidth:0.6,defaultHeight:0.6},
  {value:'wall',label:'Pared',defaultWidth:3,defaultHeight:0.2}
] as const;

export function isFixture(shape?: string): boolean {
  return decor.some(d => d.value===shape) ||
    ['dance_floor','stage_dj','bar','gift_table','cake_table','photobooth','entrance'].includes(shape || '');
}

export interface Box {x:number; y:number; width:number; height:number}
export function bounds(t: Partial<EventTableModel>): Box {
  return {x:t.x ?? 0, y:t.y ?? 0, width:t.width || 120, height:(t.shape==='square' ? t.width : t.height) || 120};
}

// Resolve one delta for the entire selection, so snapping never distorts a group.
export function translation(items:Box[], dx:number, dy:number, width:number, height:number, snap:boolean, others:Box[]) {
  function axis(pos:'x'|'y', size:'width'|'height', delta:number, limit:number) {
    const start = Math.min(...items.map(b=>b[pos]));
    const end = Math.max(...items.map(b=>b[pos]+b[size]));
    let correction = 0;
    if (snap) {
      let best = 7;
      const edges = [0,limit,...others.flatMap(b=>[b[pos],b[pos]+b[size]])];
      for (const edge of edges) {
        for (const offset of [start,end]) {
          const diff = edge - offset - delta;
          if (Math.abs(diff)<best) {best=Math.abs(diff);correction=diff;}
        }
      }
      if (best===7) correction = Math.round((start+delta)/10)*10-start-delta;
    }
    const offset = Math.round(Math.max(-start, Math.min(limit-end, delta+correction)));
    return offset === 0 ? 0 : offset;
  }
  return {x:axis('x','width',dx,width),y:axis('y','height',dy,height)};
}

export function freePosition(occupied: Box[], w:number, h:number, roomW:number, roomH:number) {
  // Try with chair clearance first, then allow adjacent fixtures.
  for (const gap of [30,0]) {
    const xs = [gap,...occupied.map(b=>b.x+b.width+gap*2)].sort((a,b)=>a-b);
    const ys = [gap,...occupied.map(b=>b.y+b.height+gap*2)].sort((a,b)=>a-b);
    for (const y of new Set(ys)) {
      if (y+h+gap>roomH) continue;
      for (const x of new Set(xs)) {
        if (x+w+gap>roomW) continue;
        if (occupied.every(b=>x+w+gap<=b.x || x>=b.x+b.width+gap || y+h+gap<=b.y || y>=b.y+b.height+gap)) return {x,y};
      }
    }
  }
  return undefined;
}
