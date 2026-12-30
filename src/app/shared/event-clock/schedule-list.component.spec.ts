import { ScheduleListComponent } from './schedule-list.component';

describe('Horarios compartidos', () => {
  let tab: ScheduleListComponent;
  beforeEach(() => {
    tab = new ScheduleListComponent();
    tab.lines = ['17:30', 'Fiesta 20:00'];
    tab.linesChange.subscribe(lines => tab.lines = lines);
  });

  it('limita los horarios por tipo de registro', () => {
    for (let i = 0; i < 31; i++) tab.add();
    expect(tab.lines?.length).toBe(14);
    tab.lodging = true;
    for (let i = 0; i < 31; i++) tab.add();
    expect(tab.lines?.length).toBe(30);
  });

  it('separa la hora local y conserva indicaciones antiguas y rangos', () => {
    expect(tab.scheduleFields('Ceremonia 17:30')).toEqual({ label: 'Ceremonia', time: '17:30' });
    expect(tab.scheduleFields('9:05')).toEqual({ label: '', time: '09:05' });
    for (const text of ['Solo con pase', '20:00 a 21:00', '7:00 p. m.', '24:00']) {
      expect(tab.scheduleFields(text)).toEqual({ label: text, time: '' });
    }
    tab.update(0, 'Recepción', '00:05');
    expect(tab.lines?.[0]).toBe('Recepción 00:05');
    tab.update(0, 'Recepción', '');
    expect(tab.lines?.[0]).toBe('Recepción');
  });

  it('avisa al autoguardado al reordenar y quitar horas sin conversión de zona', () => {
    const save = spyOn(tab.linesChange, 'emit').and.callThrough();
    tab.move(1, -1);
    expect(tab.lines).toEqual(['Fiesta 20:00', '17:30']);
    tab.remove(0);
    expect(tab.lines).toEqual(['17:30']);
    expect(save).toHaveBeenCalledTimes(2);
  });
});
