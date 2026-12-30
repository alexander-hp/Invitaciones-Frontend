import { Component, ElementRef, EventEmitter, forwardRef, Input, Output, ViewChild } from '@angular/core';
import { ControlValueAccessor, NG_VALUE_ACCESSOR } from '@angular/forms';
import { Minus, Plus } from 'lucide-angular';

// The project's TypeScript DOM definitions predate the native dialog methods.
type ClockDialog = HTMLDialogElement & { showModal(): void; close(): void };

@Component({
  selector: 'app-venue-clock',
  providers: [{ provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => VenueClockComponent), multi: true }],
  templateUrl: './venue-clock.component.html',
  styleUrls: ['./venue-clock.component.css']
})
export class VenueClockComponent implements ControlValueAccessor {
  readonly minus = Minus;
  readonly plus = Plus;
  @Input() value = '';
  @Input() disabled = false;
  @Input() min = '00:00';
  @Input() max = '23:59';
  @Input() clearable = true;
  @Output() opened = new EventEmitter<void>();
  @Output() chosen = new EventEmitter<string>();
  @ViewChild('picker') picker!: ElementRef<ClockDialog>;

  readonly marks = Array.from({length: 12}, (_, index) => ({
    index, x: 50 + 39 * Math.sin(index * Math.PI / 6), y: 50 - 39 * Math.cos(index * Math.PI / 6)
  }));
  hours = '';
  minutes = '';
  pm = false;
  pickingMinutes = false;

  private onChange = (_value: string) => {};
  private onTouched = () => {};
  writeValue(value: string | null): void { this.value = value || ''; }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(disabled: boolean): void { this.disabled = disabled; }
  markTouched(): void { this.onTouched(); }

  private get clockValue(): string {
    const match = /^(\d{1,2}):([0-5]\d)(?::[0-5]\d)?(?:\s*([ap])\.?\s*m\.?)?$/i.exec(this.value?.trim() || '');
    if (!match) return '';
    let hour = Number(match[1]);
    if (match[3]) {
      if (hour < 1 || hour > 12) return '';
      hour = hour % 12 + (match[3].toLowerCase() === 'p' ? 12 : 0);
    }
    return hour < 24 ? this.pad(hour) + ':' + match[2] : '';
  }

  pad(n: number): string { return String(n).padStart(2, '0'); }

  get display(): string {
    if (!this.clockValue) return this.value || 'Elegir hora';
    const [h, m] = this.clockValue.split(':');
    return this.pad(Number(h) % 12 || 12) + ':' + m + (Number(h) >= 12 ? ' p. m.' : ' a. m.');
  }

  open(): void {
    if (this.disabled) return;
    this.opened.emit();
    const initial = this.min > '12:00' ? this.min : this.max < '12:00' ? this.max : '12:00';
    const [h, m] = (this.clockValue || initial).split(':');
    this.hours = this.pad(Number(h) % 12 || 12);
    this.minutes = m;
    this.pm = Number(h) >= 12;
    this.pickingMinutes = false;
    this.picker.nativeElement.showModal();
  }

  get validHour(): boolean { return /^(0?[1-9]|1[0-2])$/.test(this.hours); }
  get validMinute(): boolean { return /^[0-5]?[0-9]$/.test(this.minutes); }

  get position(): number {
    if (this.pickingMinutes) return this.validMinute ? Number(this.minutes) / 5 : -1;
    return this.validHour ? Number(this.hours) % 12 : -1;
  }

  selectMark(index: number): void {
    if (this.pickingMinutes) {
      this.minutes = this.pad(index * 5);
    } else {
      this.hours = this.pad(index || 12);
      this.pickingMinutes = true;
    }
  }

  adjustMinute(delta: number): void {
    this.minutes = this.pad(((this.validMinute ? Number(this.minutes) : 0) + delta + 60) % 60);
    this.pickingMinutes = true;
  }

  get selectedTime(): string {
    if (!this.validHour || !this.validMinute) return '';
    const h = Number(this.hours) % 12 + (this.pm ? 12 : 0);
    return this.pad(h) + ':' + this.pad(Number(this.minutes));
  }

  get allowed(): boolean {
    const time = this.selectedTime;
    return !!time && time >= this.min && time <= this.max;
  }

  confirm(): void {
    if (this.allowed) this.close(this.selectedTime);
  }

  close(time?: string): void {
    this.picker.nativeElement.close();
    if (time === undefined || time === this.value || (time && time === this.clockValue)) return;
    this.value = time;
    this.onChange(time);
    this.chosen.emit(time);
  }
}
