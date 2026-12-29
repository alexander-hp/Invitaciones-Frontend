import { Component, Input } from '@angular/core';
import { InvitationLocation } from '../core/models';

@Component({
  selector: 'app-location-hours',
  template: `
    <ng-container *ngIf="location.schedule?.length; else legacyTime">
      <div *ngFor="let entry of location.schedule">{{ entry }}</div>
    </ng-container>
    <ng-template #legacyTime><div *ngIf="location.time">{{ location.time }}</div></ng-template>
  `,
  styles: [`
    :host { display: block; overflow-wrap: anywhere; font-variant-numeric: tabular-nums; }
    :host:empty { display: none; }
    div { font-weight: 600; line-height: 1.5; margin-block: .25em; }
  `]
})
export class LocationHoursComponent {
  @Input() location!: InvitationLocation;
}
