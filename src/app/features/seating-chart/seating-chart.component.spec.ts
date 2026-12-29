import { of, Subject, throwError } from 'rxjs';
import { bounds, freePosition, translation } from './layout';
import { SeatingChartComponent } from './seating-chart.component';

describe('Croquis de mesas',()=>{
  function setup() {
    const api={
      updateTable:jasmine.createSpy().and.returnValue(of({})),
      resizeSeating:jasmine.createSpy().and.callFake((_:string,size:any)=>of({seatingSize:size})),
      listTables:jasmine.createSpy()
    };
    const page=new SeatingChartComponent({} as any,{} as any,api as any,{} as any,{} as any,{} as any);
    page.event={id:'evento'} as any;
    page.tables=[
      {name:'Uno',id:'1',capacity:8,shape:'round',x:0,y:0,occupied:1,guests:[{id:'g',name:'QA',seats:1}]},
      {name:'Dos',id:'2',capacity:8,shape:'rect',x:900,y:250},
      {name:'Pilar',id:'3',capacity:0,shape:'pillar',x:0,y:0,floor:2}
    ];
    return {api,page};
  }

  it('conserva ceros y separa sugerencias de cambios confirmados por el usuario',async()=>{
    const {api,page}=setup();
    page.tables[1].x=page.tables[1].y=0;
    api.listTables.and.returnValue(of({tables:page.tables,seatingSize:{width:15,height:9}}));
    page['loadTables']('evento');
    expect(page.viewBox.w).toBe(1560);
    expect(page.tables[0].x).toEqual(0);
    expect(page.tables[1].x).toBeGreaterThan(0);
    expect(page.tables[2].x).toEqual(0);
    expect(api.updateTable).not.toHaveBeenCalled();
    expect(await page.saveLayout(true)).toBeTrue();
    expect(api.updateTable).toHaveBeenCalledTimes(1);
  });

  it('un grupo mantiene las distancias y se limita por sus cuatro bordes',()=>{
    const boxes=setup().page.visibleTables.map(bounds);
    expect(translation(boxes,-500,-600,1200,800,true,[])).toEqual({x:0,y:0});
    expect(translation(boxes,800,800,1200,800,true,[])).toEqual({x:180,y:430});
  });

  it('ajusta los bordes sin deformar y respeta el movimiento libre',()=>{
    const boxes=[bounds({x:0,y:0})], next=[bounds({x:223,y:0})];
    expect(translation(boxes,101,28,1200,800,true,next)).toEqual({x:103,y:30});
    expect(translation(boxes,101,28,1200,800,false,next)).toEqual({x:101,y:28});
  });

  it('no apila mesas nuevas ni confunde los objetos con asientos',()=>{
    const {page}=setup();
    expect(freePosition([bounds({})],120,120,130,130)).toBeUndefined();
    expect(freePosition([bounds({})],120,120,240,120)).toEqual({x:120,y:0});
    for (const shape of ['wall','pillar','flowers'] as const) {
      page.onShapeSelect(shape);
      expect(page.newTable.capacity).toBe(0);
      expect(page.isElementShape(shape)).toBeTrue();
    }
    expect(page.guestTables.length).toBe(2);
  });

  it('une y separa solo el nivel actual sin sobrescribir asignaciones',async()=>{
    const {page,api}=setup();
    page.selectItem(page.tables[0]);
    page.selectItem(page.tables[1],true);
    page.group(true);
    await page.saveLayout();
    const key=page.tables[0].layoutGroup;
    expect(key).toBeTruthy();
    expect(page.tables[1].layoutGroup).toBe(key);
    expect(page.tables[2].layoutGroup).toBeUndefined();
    expect(api.updateTable).toHaveBeenCalledWith('evento','1',{layoutGroup:key});
    page.clearSelection();
    page.selectItem(page.tables[1]);
    expect(page.selected.size).toBe(2);
    page.group(false);
    await page.saveLayout();
    expect(page.tables[0].guests?.length).toBe(1);
    expect(page.tables[0].layoutGroup).toBe('');
  });

  it('no pierde la edición más reciente cuando la respuesta anterior tarda',async()=>{
    const {page,api}=setup();
    const first=new Subject<any>();
    api.resizeSeating.and.returnValues(first,of({seatingSize:{width:18,height:8}}));
    page.size.width=15;
    page.changeSize();
    const result=page.saveLayout();
    page.size.width=18;
    page.changeSize();
    first.next({seatingSize:{width:15,height:8}});
    expect(await result).toBeTrue();
    expect(page.venueWidth).toEqual(18);
    expect(api.resizeSeating).toHaveBeenCalledTimes(2);
    page.ngOnDestroy();
  });

  it('evita dejar objetos fuera al reducir y permite corregir las medidas',async()=>{
    const {page,api}=setup();
    page.size.width=5;
    page.changeSize();
    expect(await page.saveLayout()).toBeFalse();
    expect(api.resizeSeating).not.toHaveBeenCalled();
    page.resetDimensions();
    expect(page.pending).toBeFalse();
    expect(page.size.width).toBe(12);
  });

  it('conserva el pendiente tras un fallo parcial y reintenta solo lo no guardado',async()=>{
    const {page,api}=setup();
    page.selectItem(page.tables[0]);
    page.selectItem(page.tables[1],true);
    page.group(true);
    api.updateTable.and.returnValues(of({}),throwError(()=>({status:503})),of({}));
    spyOn(window,'confirm').and.returnValue(false);
    expect(await page.canLeave()).toBeFalse();
    expect(page.pending).toBeTrue();
    expect(page.saveLabel).toBe('Sin guardar');
    expect(await page.saveLayout()).toBeTrue();
    expect(api.updateTable.calls.allArgs().map(args=>args[1])).toEqual(['1','2','2']);
    expect(page.pending).toBeFalse();
  });
});
