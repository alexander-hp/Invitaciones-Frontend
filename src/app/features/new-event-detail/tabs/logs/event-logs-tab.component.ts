import { Component, Input, OnInit, OnChanges, OnDestroy, SimpleChanges } from '@angular/core';
import { Subscription } from 'rxjs';
import { ApiService } from '../../../../core/api.service';
import { EventLogModel, EventLogCategory, EventLogSummary } from '../../../../core/models';

export interface CategoryFilterOption {
  key: EventLogCategory;
  label: string;
}

@Component({
  selector: 'app-event-logs-tab',
  templateUrl: './event-logs-tab.component.html',
  styleUrls: ['../people.css', '../keepsakes.css', '../controls.css', './event-logs-tab.component.css']
})
export class EventLogsTabComponent implements OnInit, OnChanges, OnDestroy {
  @Input() eventId!: string;

  logs: EventLogModel[] = [];
  summary: EventLogSummary = { total: 0, today: 0, byCategory: {} };

  loading = false;
  error = '';

  selectedCategory: EventLogCategory = 'all';
  searchQuery = '';
  private searchDebounceTimer?: ReturnType<typeof setTimeout>;
  private request?: Subscription;
  readonly shortcuts: {key: EventLogCategory; label: string; color: string}[] = [
    {key:'all',label:'Todos',color:'all'}, {key:'rsvp',label:'Respuestas',color:'confirmed'},
    {key:'guest',label:'Invitados',color:'pending'}
  ];

  currentPage = 1;
  totalPages = 1;
  limit = 20;
  totalLogs = 0;

  expandedLogIds: Set<string> = new Set();

  categoryOptions: CategoryFilterOption[] = [
    { key: 'all', label: 'Todos' },
    { key: 'guest', label: 'Invitados' },
    { key: 'rsvp', label: 'Confirmaciones (RSVP)' },
    { key: 'table', label: 'Mesas' },
    { key: 'access', label: 'Check-in / Acceso' },
    { key: 'communication', label: 'Mensajes' },
    { key: 'album', label: 'Fotos / Álbum' },
    { key: 'music', label: 'Canciones DJ' },
    { key: 'dedication', label: 'Dedicatorias' },
    { key: 'event', label: 'Ajustes de Evento' }
  ];

  constructor(
    private apiService: ApiService
  ) {}

  ngOnInit(): void {
    if (this.eventId) {
      this.loadLogs();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['eventId'] && !changes['eventId'].firstChange) {
      this.logs = [];
      this.totalLogs = 0;
      this.summary = {total:0, today:0, byCategory:{}};
      this.resetFilters();
    }
  }

  ngOnDestroy(): void {
    clearTimeout(this.searchDebounceTimer);
    this.request?.unsubscribe();
  }

  get hasFilters(): boolean {
    return this.selectedCategory !== 'all' || !!this.searchQuery.trim();
  }

  resetFilters(): void {
    this.searchQuery = '';
    this.selectedCategory = 'all';
    this.loadLogs();
  }

  loadLogs(page = 1): void {
    clearTimeout(this.searchDebounceTimer);
    this.request?.unsubscribe();
    this.expandedLogIds.clear();
    this.loading = !!this.eventId;
    if (!this.eventId) return;
    this.error = '';
    this.currentPage = page;

    this.request = this.apiService.listEventLogs(this.eventId, {
      category: this.selectedCategory,
      search: this.searchQuery.trim() || undefined,
      page: this.currentPage,
      limit: this.limit
    }).subscribe({
      next: res => {
        this.logs = res.logs || [];
        this.summary = res.summary || { total: 0, today: 0, byCategory: {} };
        this.currentPage = res.pagination.page;
        this.totalPages = Math.max(1, res.pagination.pages);
        this.totalLogs = res.pagination.total;
        if (!this.logs.length && this.totalLogs > 0 && page > this.totalPages) {
          this.loadLogs(this.totalPages);
          return;
        }
        this.loading = false;
      },
      error: err => {
        this.error = err?.error?.message || 'Error al cargar el historial de cambios';
        this.loading = false;
      }
    });
  }

  selectCategory(category: EventLogCategory): void {
    this.selectedCategory = category;
    this.currentPage = 1;
    this.loadLogs(1);
  }

  onCategorySelectChange(categoryValue: string): void {
    this.selectCategory(categoryValue as EventLogCategory);
  }

  onSearchChange(): void {
    this.request?.unsubscribe();
    clearTimeout(this.searchDebounceTimer);
    this.error = '';
    this.loading = true;
    this.searchDebounceTimer = setTimeout(() => this.loadLogs(), 350);
  }

  clearSearch(): void {
    this.searchQuery = '';
    this.currentPage = 1;
    this.loadLogs(1);
  }

  toggleExpand(log: EventLogModel): void {
    const key = this.rowKey(log);
    if (!this.hasMetadata(log)) return;
    if (this.expandedLogIds.has(key)) this.expandedLogIds.delete(key);
    else this.expandedLogIds.add(key);
  }

  private rowKey(log: EventLogModel): string {
    return log._id || log.id || 'row-' + this.logs.indexOf(log);
  }

  isExpanded(log: EventLogModel): boolean {
    return this.expandedLogIds.has(this.rowKey(log));
  }

  readonly icons: Record<EventLogCategory, string> = {
    all:'layers', guest:'users', rsvp:'check', table:'utensils', access:'key-round',
    communication:'send', album:'images', music:'music', dedication:'heart', event:'sliders-horizontal'
  };

  startsDay(index: number): boolean {
    return index === 0 || new Date(this.logs[index - 1].createdAt).toDateString() !==
      new Date(this.logs[index].createdAt).toDateString();
  }

  dayTitle(value: string): string {
    const date = new Date(value);
    const now = new Date();
    if (date.toDateString() === now.toDateString()) return 'Hoy';
    now.setDate(now.getDate() - 1);
    if (date.toDateString() === now.toDateString()) return 'Ayer';
    return date.toLocaleDateString('es-MX', {day:'numeric',month:'long',year:'numeric'});
  }

  getCategoryLabel(category: string): string {
    const opt = this.categoryOptions.find(o => o.key === category);
    return opt ? opt.label : category;
  }

  actorLabel(log: EventLogModel): string {
    const type = {guest:'Invitado',staff:'Personal de acceso',system:'Automático',user:'Administrador'}[log.actorType];
    const name = log.actor?.name;
    return name && log.actorType !== 'system' ? (log.actorType === 'user' ? name : type + ' · ' + name) : type;
  }

  formatRelativeTime(dateStr?: string): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);
    if (diffSec >= 45 && diffSec < 60) return 'Hace menos de un minuto';

    if (diffSec < 45) return 'Hace un momento';
    if (diffMin < 60) return `Hace ${diffMin} min`;
    if (diffHour < 24) return `Hace ${diffHour}h`;
    if (diffDay === 1 && this.dayTitle(dateStr) === 'Ayer') return 'Ayer';
    if (diffDay < 7) return `Hace ${diffDay} días`;

    return date.toLocaleDateString('es-MX', { day: '2-digit', month: 'short' });
  }

  formatExactTime(dateStr?: string): string {
    if (!dateStr) return '';
    const date = new Date(dateStr);
    return date.toLocaleString('es-MX', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  hasMetadata(log: EventLogModel): boolean {
    return Boolean(log.metadata && Object.keys(log.metadata).length > 0);
  }

  getFormattedMetadata(meta?: Record<string, unknown>): { key: string; value: string }[] {
    if (!meta) return [];
    return Object.entries(meta).map(([key, val]) => {
      const formattedValue = typeof val === 'object' ? JSON.stringify(val, null, 2) : String(val);
      return { key, value: formattedValue };
    });
  }
}
