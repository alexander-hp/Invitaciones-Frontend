import { ApiService } from '../../../../core/api.service';
import { InvitationLocation, InvitationModel } from '../../../../core/models';
import { EditorLocationsTabComponent } from './editor-locations-tab.component';

describe('Ubicaciones de la invitación', () => {
  const url = 'https://www.google.com/maps/place/Jardin';
  let location: InvitationLocation;
  let tab: EditorLocationsTabComponent;
  let parse: jasmine.Spy;

  beforeEach(() => {
    parse = jasmine.createSpy('parseGoogleMapsUrl');
    tab = new EditorLocationsTabComponent({ parseGoogleMapsUrl: parse } as unknown as ApiService);
    location = { mapUrl: url, address: 'Dirección manual', schedule: ['17:30', 'Fiesta 20:00'] };
    tab.invitation = { content: { locations: [location] } } as InvitationModel;
  });

  it('completa campos vacíos sin reemplazar la dirección, enlace u horas del evento', async () => {
    const save = spyOn(tab.locationChanged, 'emit');
    parse.and.resolveTo({ name: 'Jardín', address: 'Otra', mapUrl: url + '/otra', schedule: ['9-5'] });
    await tab.inspectMap(location);
    expect(location).toEqual({ mapUrl: url, name: 'Jardín', address: 'Dirección manual', schedule: ['17:30', 'Fiesta 20:00'] });
    expect(save).toHaveBeenCalledTimes(1);
  });

  it('no da por identificado un enlace sin datos y permite la captura manual', async () => {
    parse.and.resolveTo({ mapUrl: url });
    await tab.inspectMap(location);
    expect(tab.mapState(location)?.message).toContain('manualmente');
    parse.and.rejectWith(new Error('Sin conexión'));
    await tab.inspectMap(location);
    expect(tab.mapState(location)?.loading).toBeFalse();
    expect(tab.mapState(location)?.message).toContain('manualmente');
  });

  it('permite probar un enlace externo sin enviarlo al extractor', async () => {
    location.mapUrl = 'https://example.test/mapa';
    await tab.inspectMap(location);
    expect(parse).not.toHaveBeenCalled();
    expect(tab.mapLink(location.mapUrl)?.href).toBe(location.mapUrl);
    expect(tab.mapLink('javascript:alert(1)')).toBeNull();
    expect(tab.mapLink('https://usuario@ejemplo.test')).toBeNull();
  });

  it('descarta respuestas de un enlace que cambió mientras se consultaba', async () => {
    parse.and.resolveTo({ name: 'Jardín' });
    const request = tab.inspectMap(location);
    location.mapUrl = url + '2';
    await request;
    expect(location.name).toBeUndefined();
    expect(tab.mapState(location)).toBeUndefined();
  });

  it('separa la hora local y conserva indicaciones antiguas y rangos', () => {
    expect(tab.scheduleFields('Ceremonia 17:30')).toEqual({ label: 'Ceremonia', time: '17:30' });
    expect(tab.scheduleFields('9:05')).toEqual({ label: '', time: '09:05' });
    for (const text of ['Solo con pase', '20:00 a 21:00', '7:00 p. m.', '24:00']) {
      expect(tab.scheduleFields(text)).toEqual({ label: text, time: '' });
    }
    tab.updateSchedule(location, 0, 'Recepción', '00:05');
    expect(location.schedule?.[0]).toBe('Recepción 00:05');
    tab.updateSchedule(location, 0, 'Recepción', '');
    expect(location.schedule?.[0]).toBe('Recepción');
  });

  it('avisa al autoguardado al reordenar y quitar horas sin conversión de zona', () => {
    const save = spyOn(tab.locationChanged, 'emit');
    tab.moveSchedule(0, 1, -1);
    expect(location.schedule).toEqual(['Fiesta 20:00', '17:30']);
    tab.removeSchedule(0, 0);
    expect(location.schedule).toEqual(['17:30']);
    expect(save).toHaveBeenCalledTimes(2);
  });
});
