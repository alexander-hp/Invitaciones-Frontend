import { of } from 'rxjs';
import { EventDjTabComponent } from './event-dj-tab.component';
import { SongRequestModel } from '../../../../core/models';

describe('Peticiones al DJ', () => {
  const item = (title: string, status: SongRequestModel['status'] = 'pending'): SongRequestModel =>
    ({ _id:title, title, status, event:'local', artist:'Prueba' });

  it('mantiene la página válida cuando cambia el último pendiente', () => {
    const dj = new EventDjTabComponent({
      updateSongRequest: () => of({songRequest:item('C','approved')})
    } as any, {} as any, {} as any);
    spyOn(dj, 'showSuccessToast');
    dj.pageSize = 2;
    dj.songRequests = [item('A'), item('B'), item('C')];
    dj.setFilter('pending');
    dj.currentPage = 2;
    dj.updateSongRequest(dj.songRequests[2], 'approved');
    expect(dj.currentPage).toBe(1);
    expect(dj.paginatedSongRequests.length).toBe(2);
  });

  it('mueve peticiones filtradas sin alterar las ocultas y sigue el cambio de página', () => {
    const dj = new EventDjTabComponent({} as any, {} as any, {} as any);
    dj.pageSize = 1;
    dj.songRequests = [item('A'),item('B','rejected'),item('C')];
    dj.setFilter('pending');
    dj.moveSongRequest(dj.songRequests[0],1);
    expect(dj.songRequests.map(s => s.title)).toEqual(['C','B','A']);
    expect(dj.currentPage).toBe(2);
    dj.setFilter('all');
    expect(dj.currentPage).toBe(1);
  });
});
