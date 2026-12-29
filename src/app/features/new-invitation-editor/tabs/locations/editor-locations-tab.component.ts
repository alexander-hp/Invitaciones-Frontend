import { Component, Input, Output, EventEmitter } from '@angular/core';
import { InvitationLocation, InvitationModel, EventModel, PlaceSearchResult } from '../../../../core/models';
import { ApiService } from '../../../../core/api.service';

const mapHosts = new Set(['google.com', 'www.google.com', 'maps.google.com', 'maps.app.goo.gl', 'goo.gl']);
const manualHint = 'No se pudo identificar el lugar. Completa el nombre y la dirección manualmente y prueba el mapa.';

@Component({
  selector: 'app-editor-locations-tab',
  templateUrl: './editor-locations-tab.component.html',
  styleUrls: ['./editor-locations-tab.component.css']
})
export class EditorLocationsTabComponent {
  @Input() invitation!: InvitationModel;
  @Input() event?: EventModel;
  @Input() locationSearchResults: Record<number, PlaceSearchResult[]> = {};
  @Input() locationSearchLoading: Record<number, boolean> = {};
  private readonly inspections = new WeakMap<InvitationLocation, { url: string; loading: boolean; message: string }>();
  constructor(private api: ApiService) {}

  @Output() addLocation = new EventEmitter<void>();
  @Output() removeLocation = new EventEmitter<number>();
  @Output() searchLocation = new EventEmitter<{ index: number; query: string }>();
  @Output() selectSearchResult = new EventEmitter<{ index: number; result: any }>();
  @Output() locationChanged = new EventEmitter<void>();
  @Output() toggleSectionActive = new EventEmitter<{ key: string; active: boolean }>();

  isSectionActive(key: string): boolean {
    if (!this.invitation?.content.sectionSettings) return true;
    const settings = this.invitation.content.sectionSettings as any;
    return settings[key] !== false;
  }

  mapLink(value?: string): URL | null {
    if (!value || !/^https?:\/\//i.test(value.trim())) return null;
    try {
      const url = new URL(value);
      return url.username || url.password ? null : url;
    } catch {
      return null;
    }
  }

  mapState(location: InvitationLocation) {
    const state = this.inspections.get(location);
    return state?.url === location.mapUrl?.trim() ? state : undefined;
  }

  async inspectMap(location: InvitationLocation): Promise<void> {
    const url = location.mapUrl?.trim();
    const link = this.mapLink(url);
    if (!url || !link || this.mapState(location)?.loading) return;
    const state = { url, loading: false, message: manualHint };
    this.inspections.set(location, state);
    if (!mapHosts.has(link.hostname)) return;
    state.loading = true;
    try {
      const data = await this.api.parseGoogleMapsUrl(url);
      if (this.mapState(location) !== state || !this.invitation.content.locations?.includes(location)) return;
      const coords = Number.isFinite(data.lat) && Number.isFinite(data.lon);
      if (!data.name && !data.address && !coords) return;
      if (!location.name?.trim() && data.name) location.name = data.name;
      if (!location.address?.trim() && data.address) location.address = data.address;
      if (!location.wazeUrl && data.wazeUrl) location.wazeUrl = data.wazeUrl;
      if (coords) {
        location.lat = data.lat;
        location.lon = data.lon;
      }
      state.message = 'Lugar identificado. Revisa los datos y prueba el mapa.';
      this.locationChanged.emit();
    } catch {
      state.message = manualHint;
    } finally {
      state.loading = false;
    }
  }

  openClock(input: HTMLInputElement & { showPicker?: () => void }): void {
    input.focus();
    try {
      input.showPicker?.();
    } catch {
      // Keep the native keyboard editor available in embedded browsers.
    }
  }

  // The API stores one display line per moment. Keep free text and ranges intact.
  scheduleFields(line: string) {
    const match = /^(?:(.*?)\s+)?([01]?\d|2[0-3]):([0-5]\d)$/.exec(line);
    if (!match || /\d:\d|[-–—]$/.test(match[1] || '')) return { label: line, time: '' };
    return { label: match[1] || '', time: match[2].padStart(2, '0') + ':' + match[3] };
  }

  addSchedule(index: number): void {
    const location = this.invitation.content.locations?.[index];
    if (!location || (location.schedule?.length || 0) >= 14) return;
    location.schedule = [...(location.schedule || []), ''];
  }

  updateSchedule(location: InvitationLocation, index: number, label: string, time: string): void {
    if (!location.schedule) return;
    location.schedule[index] = time ? [label, time].filter(Boolean).join(' ') : label;
  }

  removeSchedule(index: number, scheduleIndex: number): void {
    const location = this.invitation.content.locations?.[index];
    if (!location?.schedule) return;
    location.schedule.splice(scheduleIndex, 1);
    this.locationChanged.emit();
  }

  moveSchedule(index: number, scheduleIndex: number, direction: number): void {
    const schedule = this.invitation.content.locations?.[index]?.schedule;
    if (!schedule) return;
    const target = scheduleIndex + direction;
    if (target < 0 || target >= schedule.length) return;
    [schedule[scheduleIndex], schedule[target]] = [schedule[target], schedule[scheduleIndex]];
    this.locationChanged.emit();
  }

  trackByIndex(index: number): number {
    return index;
  }
}
