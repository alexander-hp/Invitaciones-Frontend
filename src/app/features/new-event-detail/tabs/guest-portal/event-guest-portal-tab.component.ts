import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { ApiService } from '../../../../core/api.service';
import { ConfirmDialogService } from '../../../../core/confirm-dialog.service';
import {
  EventAccessLinkModel,
  EventModel,
  ExternalAccessSections,
  GuestPortalSettings,
  InvitationModel
} from '../../../../core/models';

export type PortalSectionKey = 'album' | 'songs' | 'dedications' | 'pass';

@Component({
  selector: 'app-event-guest-portal-tab',
  templateUrl: './event-guest-portal-tab.component.html',
  styleUrls: ['../people.css', '../keepsakes.css', './event-guest-portal-tab.component.css']
})
export class EventGuestPortalTabComponent implements OnInit, OnChanges {
  @Input() eventId!: string;
  @Input() event?: EventModel;
  @Input() invitation?: InvitationModel;
  @Input() pendingAlbumAssets = 0;
  @Input() songRequestsCount = 0;
  @Input() dedicationsCount = 0;
  @Output() eventUpdated = new EventEmitter<void>();
  @Output() navigateToTab = new EventEmitter<'album' | 'dj' | 'dedications' | 'communication' | 'guests'>();

  portalLinks: EventAccessLinkModel[] = [];
  revokedLinks: EventAccessLinkModel[] = [];
  loading = false;
  creating = false;
  showCreate = false;
  readonly modules = [
    { key: 'album', icon: 'images', route: 'album', action: 'Revisar fotos' },
    { key: 'songs', icon: 'music', route: 'dj', action: 'Ver peticiones' },
    { key: 'dedications', icon: 'message-circle', route: 'dedications', action: 'Ver mensajes' },
    { key: 'pass', icon: 'qr-code', route: 'guests', action: 'Ver invitados' }
  ] as const;
  savingSections = false;
  showRevoked = false;
  selectedQrLink?: EventAccessLinkModel;

  portalSections: Record<PortalSectionKey, boolean> = {
    album: true,
    songs: true,
    dedications: true,
    pass: true
  };

  customizeCreateSections = false;
  createSections: Record<PortalSectionKey, boolean> = {
    album: true,
    songs: true,
    dedications: true,
    pass: true
  };

  expandedLinkSectionsId = '';
  updatingLinkId = '';

  readonly sectionLabels: Record<PortalSectionKey, string> = {
    album: 'Mis Fotos y Álbum',
    songs: 'Peticiones al DJ',
    dedications: 'Dedicatorias',
    pass: 'Pase QR y Mesa'
  };

  readonly sectionKeys: PortalSectionKey[] = ['album', 'songs', 'dedications', 'pass'];

  message = '';
  error = '';
  private msgTimer?: ReturnType<typeof setTimeout>;
  private errTimer?: ReturnType<typeof setTimeout>;

  createForm = {
    label: 'Portal de Invitados del Evento',
    days: 30
  };

  constructor(
    private api: ApiService,
    private confirmDialog: ConfirmDialogService
  ) {}

  ngOnInit(): void {
    this.syncLocalPortalSections();
    this.loadLinks();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['event'] || changes['invitation']) {
      this.syncLocalPortalSections();
    }
    if ((changes['eventId'] && !changes['eventId'].firstChange) || (changes['event'] && !changes['event'].firstChange)) {
      this.loadLinks();
    }
  }

  get targetEventId(): string {
    return this.eventId || this.event?._id || this.event?.id || '';
  }

  get primaryPortalLink(): EventAccessLinkModel | undefined {
    return this.portalLinks[0];
  }

  get activeSectionsCount(): number {
    return this.sectionKeys.filter(k => this.portalSections[k]).length;
  }

  private resolveInvitationDefaults(): Record<PortalSectionKey, boolean> {
    const sec = this.invitation?.content?.sectionSettings;
    const invAlbum = typeof sec?.guestAlbum === 'boolean'
      ? sec.guestAlbum
      : (typeof this.invitation?.content?.privateAlbumEnabled === 'boolean'
        ? this.invitation.content.privateAlbumEnabled
        : true);
    const invSongs = typeof sec?.songRequests === 'boolean'
      ? sec.songRequests
      : (typeof this.invitation?.content?.songRequestSettings?.enabled === 'boolean'
        ? this.invitation.content.songRequestSettings.enabled
        : (this.event?.externalContent?.songRequestSettings?.enabled !== false));
    const invDedications = typeof sec?.dedications === 'boolean'
      ? sec.dedications
      : (typeof this.invitation?.content?.dedicationSettings?.enabled === 'boolean'
        ? this.invitation.content.dedicationSettings.enabled
        : (this.event?.externalContent?.dedicationSettings?.enabled !== false));

    return {
      album: invAlbum,
      songs: invSongs,
      dedications: invDedications,
      pass: true
    };
  }

  syncLocalPortalSections(): void {
    const defaults = this.resolveInvitationDefaults();
    const gp = this.event?.guestPortalSettings;
    this.portalSections = {
      album: typeof gp?.albumEnabled === 'boolean' ? gp.albumEnabled : defaults.album,
      songs: typeof gp?.songsEnabled === 'boolean' ? gp.songsEnabled : defaults.songs,
      dedications: typeof gp?.dedicationsEnabled === 'boolean' ? gp.dedicationsEnabled : defaults.dedications,
      pass: typeof gp?.passEnabled === 'boolean' ? gp.passEnabled : defaults.pass
    };
    if (!this.customizeCreateSections) {
      this.createSections = { ...this.portalSections };
    }
  }

  togglePortalSection(key: PortalSectionKey, enabled: boolean): void {
    const id = this.targetEventId;
    if (!id) return;

    const prev = { ...this.portalSections };
    this.portalSections[key] = enabled;
    if (!this.customizeCreateSections) {
      this.createSections[key] = enabled;
    }

    this.persistPortalSections(
      `${this.sectionLabels[key]} ${enabled ? 'activado' : 'desactivado'} en el Portal del Invitado.`,
      prev
    );
  }

  syncFromInvitation(): void {
    if (!this.invitation) return;
    const prev = { ...this.portalSections };
    const defaults = this.resolveInvitationDefaults();
    this.portalSections = { ...defaults };
    if (!this.customizeCreateSections) {
      this.createSections = { ...this.portalSections };
    }
    this.persistPortalSections('Secciones sincronizadas con la configuración de la invitación.', prev);
  }

  private persistPortalSections(successText: string, rollbackState: Record<PortalSectionKey, boolean>): void {
    const id = this.targetEventId;
    if (!id) return;

    const guestPortalSettings: GuestPortalSettings = {
      albumEnabled: this.portalSections.album,
      songsEnabled: this.portalSections.songs,
      dedicationsEnabled: this.portalSections.dedications,
      passEnabled: this.portalSections.pass
    };

    this.savingSections = true;
    this.api.updateEvent(id, { guestPortalSettings }).subscribe({
      next: ({ event }) => {
        this.savingSections = false;
        if (this.event && event?.guestPortalSettings) {
          this.event.guestPortalSettings = event.guestPortalSettings;
        }
        this.showSuccess(successText);
        this.eventUpdated.emit();
      },
      error: (err) => {
        this.savingSections = false;
        this.portalSections = rollbackState;
        if (!this.customizeCreateSections) {
          this.createSections = { ...rollbackState };
        }
        this.showError(err?.error?.message || 'No se pudo guardar la configuración de secciones.');
      }
    });
  }

  toggleCustomizeCreateSections(): void {
    this.customizeCreateSections = !this.customizeCreateSections;
    if (this.customizeCreateSections) {
      this.createSections = { ...this.portalSections };
    }
  }

  hasCustomLinkSections(link: EventAccessLinkModel): boolean {
    if (!link?.sections) return false;
    return this.sectionKeys.some(k => typeof link.sections?.[k] === 'boolean');
  }

  isLinkSectionActive(link: EventAccessLinkModel, key: PortalSectionKey): boolean {
    if (typeof link?.sections?.[key] === 'boolean') {
      return Boolean(link.sections[key]);
    }
    return this.portalSections[key];
  }

  getActiveLinkSectionKeys(link: EventAccessLinkModel): PortalSectionKey[] {
    return this.sectionKeys.filter(k => this.isLinkSectionActive(link, k));
  }

  toggleLinkSectionsPanel(link: EventAccessLinkModel): void {
    const linkId = link._id || link.id || '';
    if (!linkId) return;
    this.expandedLinkSectionsId = this.expandedLinkSectionsId === linkId ? '' : linkId;
  }

  toggleLinkSection(link: EventAccessLinkModel, key: PortalSectionKey, enabled: boolean): void {
    const id = this.targetEventId;
    const linkId = link._id || link.id || '';
    if (!id || !linkId) return;

    const nextSections: ExternalAccessSections = {
      album: this.isLinkSectionActive(link, 'album'),
      songs: this.isLinkSectionActive(link, 'songs'),
      dedications: this.isLinkSectionActive(link, 'dedications'),
      pass: this.isLinkSectionActive(link, 'pass'),
      [key]: enabled
    };

    this.updatingLinkId = linkId;
    this.api.updateEventAccessLink(id, linkId, { sections: nextSections }).subscribe({
      next: ({ link: updated }) => {
        this.updatingLinkId = '';
        link.sections = updated.sections;
        this.showSuccess(`Sección "${this.sectionLabels[key]}" ${enabled ? 'activada' : 'desactivada'} en este enlace.`);
      },
      error: (err) => {
        this.updatingLinkId = '';
        this.showError(err?.error?.message || 'No se pudieron actualizar las secciones del enlace.');
      }
    });
  }

  resetLinkSectionsToPortal(link: EventAccessLinkModel): void {
    const id = this.targetEventId;
    const linkId = link._id || link.id || '';
    if (!id || !linkId) return;

    this.updatingLinkId = linkId;
    this.api.updateEventAccessLink(id, linkId, { sections: null }).subscribe({
      next: () => {
        this.updatingLinkId = '';
        link.sections = undefined;
        this.showSuccess('El enlace ahora usa las secciones generales del portal.');
      },
      error: (err) => {
        this.updatingLinkId = '';
        this.showError(err?.error?.message || 'No se pudo restablecer el enlace.');
      }
    });
  }

  showSuccess(text: string): void {
    this.message = text;
    if (this.msgTimer) clearTimeout(this.msgTimer);
    this.msgTimer = setTimeout(() => { this.message = ''; }, 3500);
  }

  showError(text: string): void {
    this.error = text;
    if (this.errTimer) clearTimeout(this.errTimer);
    this.errTimer = setTimeout(() => { this.error = ''; }, 4000);
  }

  loadLinks(): void {
    const id = this.targetEventId;
    if (!id) return;
    this.loading = true;
    this.api.listEventAccessLinks(id).subscribe({
      next: (res) => {
        const now = Date.now();
        const allPortal = (res.links || []).filter(l => l.role === 'guest_portal');
        this.portalLinks = allPortal.filter(l => !l.revokedAt && (!l.expiresAt || new Date(l.expiresAt).getTime() > now));
        this.revokedLinks = allPortal.filter(l => Boolean(l.revokedAt) || (Boolean(l.expiresAt) && new Date(l.expiresAt).getTime() <= now));
        this.loading = false;
      },
      error: (err) => {
        this.loading = false;
        this.showError(err?.error?.message || 'No se pudieron cargar los enlaces del portal.');
      }
    });
  }

  createPortalLink(): void {
    const id = this.targetEventId;
    if (!id || this.creating) return;
    this.creating = true;
    const days = Math.min(365, Math.max(1, Number(this.createForm.days || 30)));
    const label = this.createForm.label.trim() || 'Portal de Invitados del Evento';

    this.api.createEventAccessLink(id, {
      role: 'guest_portal',
      label,
      days,
      ...(this.customizeCreateSections ? { sections: { ...this.createSections } } : {})
    }).subscribe({
      next: () => {
        this.creating = false;
        this.showCreate = false;
        this.createSections = { ...this.portalSections };
        this.customizeCreateSections = false;
        this.showSuccess('¡Enlace externo del Portal de Invitados creado!');
        this.loadLinks();
      },
      error: (err) => {
        this.creating = false;
        this.showError(err?.error?.message || 'No se pudo generar el enlace externo.');
      }
    });
  }

  async revokeLink(link: EventAccessLinkModel): Promise<void> {
    const id = this.targetEventId;
    const linkId = link._id || link.id;
    if (!id || !linkId) return;

    const ok = await this.confirmDialog.confirm({
      title: 'Revocar acceso externo',
      message: `¿Seguro que deseas desactivar el enlace "${link.label || 'Portal de Invitados'}"? Los invitados ya no podrán entrar con ese URL.`,
      confirmText: 'Sí, revocar',
      cancelText: 'Cancelar',
      type: 'danger'
    });
    if (!ok) return;

    this.api.revokeEventAccessLink(id, linkId).subscribe({
      next: () => {
        this.showSuccess('Enlace revocado correctamente.');
        this.loadLinks();
      },
      error: (err) => this.showError(err?.error?.message || 'No se pudo revocar el enlace.')
    });
  }

  getFullUrl(link: EventAccessLinkModel): string {
    if (!link) return '';
    let url = link.url || `/new/external-access/${link._id || link.id}`;
    if (url.includes('/external-access/') && !url.includes('/new/external-access/')) {
      url = url.replace('/external-access/', '/new/external-access/');
    }
    if (url.startsWith('/')) {
      url = `${window.location.origin}${url}`;
    }
    return url;
  }

  getQrImageUrl(link: EventAccessLinkModel, size = '280x280'): string {
    const fullUrl = this.getFullUrl(link);
    return `https://api.qrserver.com/v1/create-qr-code/?size=${size}&margin=12&data=${encodeURIComponent(fullUrl)}`;
  }

  copyLink(link: EventAccessLinkModel): void {
    const url = this.getFullUrl(link);
    if (!url) return;
    navigator.clipboard.writeText(url).then(() => {
      this.showSuccess('¡Enlace copiado al portapapeles!');
    }).catch(() => {
      this.showError('No se pudo copiar el enlace.');
    });
  }

  shareLink(link: EventAccessLinkModel): void {
    const url = this.getFullUrl(link);
    const title = `${this.event?.title || 'Evento'} - Espacio de Invitados`;
    const text = `Comparte tus fotos, mira el álbum y pide canciones en ${this.event?.title || 'nuestro evento'}:\n${url}`;

    if (navigator.share) {
      navigator.share({ title, text, url }).catch(() => this.copyLink(link));
    } else {
      this.copyLink(link);
    }
  }

  async downloadQr(link: EventAccessLinkModel): Promise<void> {
    const qrUrl = this.getQrImageUrl(link, '600x600');
    try {
      const res = await fetch(qrUrl);
      const blob = await res.blob();
      const objUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `qr-portal-invitados-${Date.now()}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(objUrl);
      this.showSuccess('¡Código QR descargado!');
    } catch {
      window.open(qrUrl, '_blank');
    }
  }
}
