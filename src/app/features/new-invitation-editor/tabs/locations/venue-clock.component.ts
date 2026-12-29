import { Component, ElementRef, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { Minus, Plus } from 'lucide-angular';

// The project's TypeScript DOM definitions predate the native dialog methods.
type ClockDialog = HTMLDialogElement & { showModal(): void; close(): void };

@Component({
  selector: 'app-venue-clock',
  templateUrl: './venue-clock.component.html',
  styleUrls: ['./venue-clock.component.css']
})
export class VenueClockComponent {
  readonly minus = Minus;
  readonly plus = Plus;
  @Input() value = '';
  @Input() disabled = false;
  @Output() chosen = new EventEmitter<string>();
  @ViewChild('picker') picker!: ElementRef<ClockDialog>;

  readonly marks = Array.from({length: 12}, (_, index) => ({
    index, x: 50 + 39 * Math.sin(index * Math.PI / 6), y: 50 - 39 * Math.cos(index * Math.PI / 6)
  }));
  hours = '';
  minutes = '';
  pm = false;
  pickingMinutes = false;

  pad(n: number): string { return String(n).padStart(2, '0'); }

  get display(): string {
    if (!this.value) return 'Elegir hora';
    const [h, m] = this.value.split(':');
    return this.pad(Number(h) % 12 || 12) + ':' + m + (Number(h) >= 12 ? ' p. m.' : ' a. m.');
  }

  open(): void {
    const [h, m] = (this.value || '12:00').split(':');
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

  confirm(): void {
    if (!this.validHour || !this.validMinute) return;
    const h = Number(this.hours) % 12 + (this.pm ? 12 : 0);
    this.close(this.pad(h) + ':' + this.pad(Number(this.minutes)));
  }

  close(time?: string): void {
    this.picker.nativeElement.close();
    if (time !== undefined && time !== this.value) this.chosen.emit(time);
  }
}
