import { Component, EventEmitter, Input, Output } from '@angular/core';

@Component({
  selector: 'app-schedule-list',
  templateUrl: './schedule-list.component.html',
  styleUrls: ['./schedule-list.component.css']
})
export class ScheduleListComponent {
  @Input() lines?: string[];
  @Input() lodging = false;
  @Output() linesChange = new EventEmitter<string[]>();
  @Output() editing = new EventEmitter<void>();

  get limit(): number { return this.lodging ? 30 : 14; }
  get maxLength(): number { return this.lodging ? 200 : 160; }

  // The API stores one display line per moment. Keep free text and ranges intact.
  scheduleFields(line: string) {
    const match = /^(?:(.*?)\s+)?([01]?\d|2[0-3]):([0-5]\d)$/.exec(line);
    if (!match || /\d:\d|[-–—]$/.test(match[1] || '')) return { label: line, time: '' };
    return { label: match[1] || '', time: match[2].padStart(2, '0') + ':' + match[3] };
  }

  add(): void {
    if ((this.lines?.length || 0) >= this.limit) return;
    this.editing.emit();
    this.linesChange.emit([...(this.lines || []), '']);
  }

  update(index: number, label: string, time: string): void {
    if (!this.lines) return;
    const next = this.lines.slice();
    next[index] = time ? [label, time].filter(Boolean).join(' ') : label;
    this.linesChange.emit(next);
  }

  remove(index: number): void {
    this.editing.emit();
    this.linesChange.emit((this.lines || []).filter((_, i) => i !== index));
  }

  move(index: number, direction: number): void {
    const next = (this.lines || []).slice();
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    this.editing.emit();
    [next[index], next[target]] = [next[target], next[index]];
    this.linesChange.emit(next);
  }

  trackByIndex(index: number): number { return index; }
}
