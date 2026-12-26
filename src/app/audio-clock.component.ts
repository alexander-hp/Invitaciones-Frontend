import { Component, NgModule, EventEmitter, Input, Output } from '@angular/core';
import { CommonModule } from '@angular/common';

export function formatCue(value?: number | null): string {
  if (value == null || !Number.isFinite(value)) return '';
  const seconds = Math.max(0, Math.floor(value));
  return Math.floor(seconds / 60).toString().padStart(2,'0') + ':' + String(seconds % 60).padStart(2,'0');
}

export function parseCue(value: string): number | undefined {
  const parts = /^(\d{1,4}):([0-5]\d)$/.exec(value.trim());
  return parts ? Number(parts[1]) * 60 + Number(parts[2]) : undefined;
}

@Component({
  selector: 'app-audio-clock',
  template: `
    <label>{{ label }} <small>min:seg</small>
      <input type="text" class="nw-input" maxlength="7" [value]="draft ?? format(value)"
        [placeholder]="optional ? 'Hasta el final' : '00:00'" [attr.aria-invalid]="!!error"
        (input)="edit($any($event.target).value)" (blur)="commit($any($event.target))"
        (keydown.enter)="$event.preventDefault(); $any($event.target).blur()">
    </label>
    <small role="alert" *ngIf="error">{{ error }}</small>`,
  styles: [':host{display:block;min-width:0}label{display:block;font-size:12px}input{width:100%;font-variant-numeric:tabular-nums}small{font-size:11px}small[role=alert]{color:#aa263a;display:block}']
})
export class AudioClockComponent {
  @Input() label = 'Inicio';
  @Input() value?: number | null;
  @Input() optional = false;
  @Input() start?: number | null;
  @Input() end?: number | null;
  @Output() valueChange = new EventEmitter<number | undefined>();
  format = formatCue;
  draft?: string;
  error = '';

  edit(raw: string): void { this.draft = raw; this.error = ''; }

  commit(input: HTMLInputElement): void {
    if (this.draft === undefined) return;
    const raw = this.draft.trim();
    const next = !raw ? (this.optional ? undefined : 0) : parseCue(raw);
    if (raw && (next == null || next > 86400)) this.error = 'Usa minutos y segundos, por ejemplo 01:25.';
    else if (next != null && ((this.optional && next <= (this.start ?? 0)) || (!this.optional && this.end != null && next >= this.end))) {
      this.error = 'El fin debe ser posterior al inicio.';
    }
    this.draft = undefined;
    input.value = formatCue(this.error ? this.value : next);
    if (!this.error) this.valueChange.emit(next);
  }
}

@NgModule({imports:[CommonModule], declarations:[AudioClockComponent], exports:[AudioClockComponent]})
export class AudioClockModule {}
