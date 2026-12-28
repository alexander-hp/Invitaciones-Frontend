import { fakeAsync, tick } from '@angular/core/testing';
import { of, Subject, throwError } from 'rxjs';
import { EventLogsTabComponent } from './event-logs-tab.component';
import { EventLogModel, EventLogResponse } from '../../../../core/models';

describe('Historial del evento', () => {
  const log = { event:'abc',actorType:'guest',category:'rsvp',action:'respond',
    description:'Confirmó asistencia', actor:{name:'Ana'}, metadata:{pases:2},createdAt:'2026-10-21T15:30:00Z' } as EventLogModel;
  const result: EventLogResponse = {
    logs:[log], summary:{total:1,today:1,byCategory:{rsvp:1}},pagination:{page:1,limit:20,total:1,pages:1}
  };
  const create = (listEventLogs: jasmine.Spy) => {
    const tab = new EventLogsTabComponent({listEventLogs} as any);
    tab.eventId='abc';
    return tab;
  };

  it('cancela búsquedas anteriores y solo consulta una vez al cambiar de categoría', fakeAsync(()=>{
    const slow = new Subject<EventLogResponse>();
    const api = jasmine.createSpy().and.returnValues(slow,of(result));
    const tab = create(api);
    tab.loadLogs(2);
    tab.searchQuery=' Ana ';
    tab.onSearchChange();
    tab.selectCategory('rsvp');
    tick(400);
    slow.next({...result,logs:[]});
    expect(tab.logs).toEqual([log]);
    expect(api).toHaveBeenCalledTimes(2);
    expect(api.calls.mostRecent().args[1]).toEqual({page:1,limit:20,category:'rsvp',search:'Ana'});
    expect(tab.loading).toBeFalse();
  }));

  it('permite abrir un movimiento sin identificador y limpia la selección al recargar',()=>{
    const tab = create(jasmine.createSpy().and.returnValue(of(result)));
    tab.loadLogs();
    tab.toggleExpand(log);
    expect(tab.isExpanded(log)).toBeTrue();
    expect(tab.actorLabel(log)).toContain('Ana');
    tab.resetFilters();
    expect(tab.isExpanded(log)).toBeFalse();
  });

  it('distingue una falla de una consulta sin coincidencias y permite reintentar',()=>{
    const api = jasmine.createSpy().and.returnValues(throwError(()=>new Error('Sin red')),of(result));
    const tab=create(api);
    tab.loadLogs();
    expect(tab.error).toBeTruthy();
    tab.loadLogs(tab.currentPage);
    expect(tab.error).toBe('');
    expect(tab.totalLogs).toBe(1);
  });

  it('descarta la búsqueda pendiente al salir de la sección',fakeAsync(()=>{
    const api=jasmine.createSpy();
    const tab=create(api);
    tab.onSearchChange();
    tab.ngOnDestroy();
    tick(400);
    expect(api).not.toHaveBeenCalled();
  }));
});
