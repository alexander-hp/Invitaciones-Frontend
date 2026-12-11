import { Component, HostListener, OnInit } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { ApiService } from '../../core/api.service';

export interface AdminStorageSummary {
  totalEvents: number;
  expiredEvents: number;
  expiringSoonEvents: number;
  activeEvents: number;
  totalAlbumPhotos: number;
  totalGalleryPhotos: number;
  totalWhatsappMedia: number;
  totalStorageBytes: number;
  expiredStorageBytes: number;
  s3BucketBytes: number;
  s3TotalObjects: number;
  s3Connected: boolean;
  s3BucketName: string;
}

export interface AdminStorageEventRow {
  _id: string;
  title: string;
  type: string;
  date: string;
  createdAt: string;
  status: string;
  mode: string;
  owner: { _id: string; name: string; email: string };
  eventPlanKey: string;
  effectivePlanKey: string;
  effectivePlanName: string;
  expiresAt: string;
  daysRemaining: number;
  validityStatus: 'expired' | 'expiring_soon' | 'active';
  billingSource: 'planner_subscription' | 'event_plan' | 'free_trial';
  albumCount: number;
  galleryCount: number;
  whatsappMediaCount: number;
  invitationsCount: number;
  guestsCount: number;
  albumBytes: number;
  galleryBytes: number;
  whatsappBytes: number;
  totalBytes: number;
  albumStorageLimitLabel: string;
  albumStorageLimitBytes: number;
  isEstimated: boolean;
}

export interface ConfirmActionState {
  mode: 'purge_media' | 'delete_event' | 'bulk_purge' | 'bulk_delete';
  targets: AdminStorageEventRow[];
  title: string;
  description: string;
  confirmLabel: string;
  requireTypedConfirm: boolean;
}

@Component({
  selector: 'app-new-admin-storage',
  templateUrl: './new-admin-storage.component.html',
  styleUrls: ['./new-admin-storage.component.css']
})
export class NewAdminStorageComponent implements OnInit {
  sidebarOpen = false;
  isMobileViewport = typeof window !== 'undefined' ? window.innerWidth <= 1024 : false;
  loading = true;
  busyEventId = '';
  bulkProcessing = false;
  toastMessage = '';
  toastError = '';

  summary: AdminStorageSummary | null = null;
  allEvents: AdminStorageEventRow[] = [];

  statusFilter: 'all' | 'expired' | 'expiring_soon' | 'active' = 'all';
  searchQuery = '';
  sortBy: 'validity' | 'size_desc' | 'photos_desc' | 'expires_asc' = 'validity';

  selectedIds = new Set<string>();
  confirmAction: ConfirmActionState | null = null;
  typedConfirmation = '';

  constructor(private api: ApiService) {}

  ngOnInit(): void {
    this.updateViewportFlag();
    this.loadOverview();
  }

  @HostListener('window:resize')
  updateViewportFlag(): void {
    this.isMobileViewport = typeof window !== 'undefined' ? window.innerWidth <= 1024 : false;
  }

  loadOverview(): void {
    this.loading = true;
    this.toastError = '';
    this.api.getAdminStorageOverview().subscribe({
      next: (res) => {
        this.summary = res.summary;
        this.allEvents = res.events || [];
        // Limpiar seleccionados que ya no existan
        const validIds = new Set(this.allEvents.map((e) => e._id));
        Array.from(this.selectedIds).forEach((id) => {
          if (!validIds.has(id)) this.selectedIds.delete(id);
        });
        this.loading = false;
      },
      error: (err) => {
        this.toastError = err?.error?.message || 'No se pudo cargar el panel de almacenamiento y vigencia.';
        this.loading = false;
      }
    });
  }

  get filteredEvents(): AdminStorageEventRow[] {
    const q = this.searchQuery.trim().toLowerCase();
    const list = this.allEvents.filter((ev) => {
      if (this.statusFilter !== 'all' && ev.validityStatus !== this.statusFilter) return false;
      if (q) {
        const hay = `${ev.title} ${ev.owner?.name || ''} ${ev.owner?.email || ''} ${ev.effectivePlanName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    const statusWeight: Record<string, number> = { expired: 0, expiring_soon: 1, active: 2 };
    return [...list].sort((a, b) => {
      if (this.sortBy === 'size_desc') return b.totalBytes - a.totalBytes;
      if (this.sortBy === 'photos_desc') return (b.albumCount + b.galleryCount) - (a.albumCount + a.galleryCount);
      if (this.sortBy === 'expires_asc') return a.daysRemaining - b.daysRemaining;
      const sw = (statusWeight[a.validityStatus] ?? 9) - (statusWeight[b.validityStatus] ?? 9);
      if (sw !== 0) return sw;
      if (a.daysRemaining !== b.daysRemaining) return a.daysRemaining - b.daysRemaining;
      return b.totalBytes - a.totalBytes;
    });
  }

  get selectedEvents(): AdminStorageEventRow[] {
    return this.allEvents.filter((e) => this.selectedIds.has(e._id));
  }

  get selectedTotalBytes(): number {
    return this.selectedEvents.reduce((acc, e) => acc + (e.totalBytes || 0), 0);
  }

  get allFilteredSelected(): boolean {
    const rows = this.filteredEvents;
    return rows.length > 0 && rows.every((r) => this.selectedIds.has(r._id));
  }

  toggleSelectAllFiltered(): void {
    const rows = this.filteredEvents;
    if (this.allFilteredSelected) {
      rows.forEach((r) => this.selectedIds.delete(r._id));
    } else {
      rows.forEach((r) => this.selectedIds.add(r._id));
    }
  }

  toggleSelectRow(id: string): void {
    if (this.selectedIds.has(id)) {
      this.selectedIds.delete(id);
    } else {
      this.selectedIds.add(id);
    }
  }

  selectOnlyExpired(): void {
    this.selectedIds.clear();
    this.allEvents
      .filter((e) => e.validityStatus === 'expired')
      .forEach((e) => this.selectedIds.add(e._id));
    if (this.selectedIds.size > 0) {
      this.statusFilter = 'expired';
    }
  }

  openPurgeMediaModal(ev: AdminStorageEventRow): void {
    this.typedConfirmation = '';
    this.confirmAction = {
      mode: 'purge_media',
      targets: [ev],
      title: 'Limpiar galería y álbum del evento',
      description: `Se eliminarán permanentemente de S3 y de la base de datos todas las fotos del álbum (${ev.albumCount}), galería oficial (${ev.galleryCount}) y adjuntos (${ev.whatsappMediaCount}) de «${ev.title}» (${this.formatBytes(ev.totalBytes)}). El registro del evento y su lista de invitados se conservarán.`,
      confirmLabel: 'Sí, limpiar multimedia',
      requireTypedConfirm: false
    };
  }

  openDeleteEventModal(ev: AdminStorageEventRow): void {
    this.typedConfirmation = '';
    this.confirmAction = {
      mode: 'delete_event',
      targets: [ev],
      title: 'Eliminar evento permanentemente',
      description: `Se eliminará por completo el evento «${ev.title}» junto con sus invitaciones (${ev.invitationsCount}), invitados (${ev.guestsCount}), RSVPs, mesas, álbum, galería y archivos en S3 (${this.formatBytes(ev.totalBytes)}). Esta acción no se puede deshacer.`,
      confirmLabel: 'Eliminar evento definitivamente',
      requireTypedConfirm: true
    };
  }

  openBulkPurgeModal(): void {
    const targets = this.selectedEvents;
    if (!targets.length) return;
    this.typedConfirmation = '';
    this.confirmAction = {
      mode: 'bulk_purge',
      targets,
      title: `Limpiar galería y álbum de ${targets.length} eventos`,
      description: `Se eliminarán las fotos del álbum, galería oficial y adjuntos en S3 de los ${targets.length} eventos seleccionados (aprox. ${this.formatBytes(this.selectedTotalBytes)} liberados). Los registros de eventos se conservarán.`,
      confirmLabel: `Limpiar ${targets.length} eventos`,
      requireTypedConfirm: false
    };
  }

  openBulkDeleteModal(): void {
    const targets = this.selectedEvents;
    if (!targets.length) return;
    this.typedConfirmation = '';
    this.confirmAction = {
      mode: 'bulk_delete',
      targets,
      title: `Eliminar ${targets.length} eventos permanentemente`,
      description: `Se eliminarán por completo los ${targets.length} eventos seleccionados junto con todas sus invitaciones, invitados y archivos en S3 (${this.formatBytes(this.selectedTotalBytes)}). Esta acción es irreversible.`,
      confirmLabel: `Eliminar ${targets.length} eventos`,
      requireTypedConfirm: true
    };
  }

  closeConfirmModal(): void {
    if (this.bulkProcessing) return;
    this.confirmAction = null;
    this.typedConfirmation = '';
  }

  get canExecuteConfirm(): boolean {
    if (!this.confirmAction || this.bulkProcessing) return false;
    if (this.confirmAction.requireTypedConfirm) {
      return this.typedConfirmation.trim().toUpperCase() === 'ELIMINAR';
    }
    return true;
  }

  async executeConfirmedAction(): Promise<void> {
    if (!this.confirmAction || !this.canExecuteConfirm) return;
    const action = this.confirmAction;
    this.bulkProcessing = true;
    this.toastError = '';
    this.toastMessage = '';

    let okCount = 0;
    let totalFreed = 0;
    const errors: string[] = [];

    for (const ev of action.targets) {
      this.busyEventId = ev._id;
      try {
        if (action.mode === 'purge_media' || action.mode === 'bulk_purge') {
          const res = await firstValueFrom(this.api.adminPurgeEventMedia(ev._id));
          totalFreed += res.freedBytes || 0;
        } else {
          const res = await firstValueFrom(this.api.adminDeleteEvent(ev._id));
          totalFreed += res.freedBytes || 0;
          this.selectedIds.delete(ev._id);
        }
        okCount += 1;
      } catch (err: any) {
        errors.push(`${ev.title}: ${err?.error?.message || 'Error al procesar'}`);
      }
    }

    this.busyEventId = '';
    this.bulkProcessing = false;
    this.confirmAction = null;
    this.typedConfirmation = '';

    if (okCount > 0) {
      const verb = action.mode === 'purge_media' || action.mode === 'bulk_purge'
        ? 'Multimedia limpiada'
        : 'Eliminación completada';
      this.toastMessage = `${verb} en ${okCount} ${okCount === 1 ? 'evento' : 'eventos'} (${this.formatBytes(totalFreed)} liberados).`;
    }
    if (errors.length > 0) {
      this.toastError = errors.join(' · ');
    }

    this.loadOverview();
  }

  extendValidity(ev: AdminStorageEventRow, days: number): void {
    if (this.busyEventId) return;
    this.busyEventId = ev._id;
    this.toastError = '';
    this.toastMessage = '';
    this.api.adminExtendEventValidity(ev._id, days).subscribe({
      next: (res) => {
        this.busyEventId = '';
        this.toastMessage = res.message;
        this.loadOverview();
      },
      error: (err) => {
        this.busyEventId = '';
        this.toastError = err?.error?.message || 'No fue posible extender la vigencia.';
      }
    });
  }

  formatBytes(bytes: number | undefined | null): string {
    const b = Number(bytes || 0);
    if (b <= 0) return '0 MB';
    if (b < 1024) return `${b} B`;
    if (b < 1024 * 1024) return `${(b / 1024).toFixed(1)} KB`;
    if (b < 1024 * 1024 * 1024) return `${(b / (1024 * 1024)).toFixed(2)} MB`;
    return `${(b / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }

  usagePercent(ev: AdminStorageEventRow): number {
    if (!ev.albumStorageLimitBytes || ev.albumStorageLimitBytes <= 0) return 0;
    return Math.min(100, Math.round((ev.totalBytes / ev.albumStorageLimitBytes) * 100));
  }

  validityBadgeLabel(ev: AdminStorageEventRow): string {
    if (ev.validityStatus === 'expired') {
      const absDays = Math.abs(ev.daysRemaining);
      return absDays === 0 ? 'Venció hoy' : `Vencido hace ${absDays} ${absDays === 1 ? 'día' : 'días'}`;
    }
    if (ev.validityStatus === 'expiring_soon') {
      return `Vence en ${ev.daysRemaining} ${ev.daysRemaining === 1 ? 'día' : 'días'}`;
    }
    return `Vigente (${ev.daysRemaining} días)`;
  }

  billingSourceLabel(source: string): string {
    if (source === 'planner_subscription') return 'Suscripción Planner';
    if (source === 'event_plan') return 'Plan de evento';
    return 'Vigencia Free (30d)';
  }
}
