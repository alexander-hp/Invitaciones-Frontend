import { ElementRef } from '@angular/core';
import { VenueClockComponent } from './venue-clock.component';

describe('Reloj de ubicaciones', () => {
  let clock: VenueClockComponent;
  let chosen: jasmine.Spy;

  beforeEach(() => {
    clock = new VenueClockComponent();
    clock.picker = new ElementRef<any>({ showModal() {}, close() {} });
    chosen = spyOn(clock.chosen, 'emit');
  });

  it('convierte medianoche y mediodía sin cambiar la zona horaria', () => {
    clock.value = '00:00';
    clock.open();
    expect(clock.display).toBe('12:00 a. m.');
    expect(clock.pm).toBeFalse();
    clock.pm = true;
    clock.confirm();
    expect(chosen).toHaveBeenCalledWith('12:00');
    clock.value = '12:00';
    clock.open();
    expect(clock.display).toBe('12:00 p. m.');
    clock.pm = false;
    clock.confirm();
    expect(chosen).toHaveBeenCalledWith('00:00');
  });

  it('respeta los límites de cierre, incluidos los minutos exactos', () => {
    clock.min = '15:05';
    clock.max = '18:23';
    clock.open();
    expect(clock.selectedTime).toBe('15:05');
    clock.adjustMinute(-1);
    clock.confirm();
    clock.hours = '06';
    clock.minutes = '24';
    clock.confirm();
    expect(chosen).not.toHaveBeenCalled();
    clock.adjustMinute(-1);
    clock.confirm();
    expect(chosen).toHaveBeenCalledOnceWith('18:23');
  });

  it('actualiza el formulario sólo al elegir otra hora y respeta campos desactivados', () => {
    const changed = jasmine.createSpy('changed');
    clock.registerOnChange(changed);
    clock.writeValue('7:05 p. m.');
    clock.open();
    expect(clock.selectedTime).toBe('19:05');
    clock.confirm();
    clock.open();
    clock.adjustMinute(1);
    clock.close();
    expect(changed).not.toHaveBeenCalled();
    clock.open();
    clock.adjustMinute(2);
    clock.confirm();
    expect(changed).toHaveBeenCalledOnceWith('19:07');
    expect(clock.display).toBe('07:07 p. m.');
    clock.open();
    expect(clock.selectedTime).toBe('19:07');
    clock.close('');
    expect(clock.display).toBe('Elegir hora');
    clock.setDisabledState(true);
    const show = spyOn(clock.picker.nativeElement, 'showModal');
    clock.open();
    expect(show).not.toHaveBeenCalled();
  });

  it('selecciona horas y minutos exactos sin emitir hasta confirmar', () => {
    clock.open();
    clock.selectMark(5);
    expect(clock.pickingMinutes).toBeTrue();
    clock.selectMark(6);
    clock.adjustMinute(1);
    expect(chosen).not.toHaveBeenCalled();
    clock.confirm();
    expect(chosen).toHaveBeenCalledOnceWith('17:31');
  });

  it('descarta cambios al cancelar, y no guarda valores idénticos o inválidos', () => {
    clock.value = '18:07';
    clock.open();
    clock.selectMark(1);
    clock.close();
    clock.open();
    expect(clock.hours).toBe('06');
    expect(clock.minutes).toBe('07');
    clock.confirm();
    clock.hours = '13';
    clock.confirm();
    clock.hours = '8';
    clock.minutes = '60';
    clock.confirm();
    expect(chosen).not.toHaveBeenCalled();
    clock.close('');
    expect(chosen).toHaveBeenCalledOnceWith('');
  });
});
