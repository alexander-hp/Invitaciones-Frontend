import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';
import { ApiService } from '../../../../core/api.service';
import { ConfirmDialogService } from '../../../../core/confirm-dialog.service';
import { EventAccessLinkModel, EventModel } from '../../../../core/models';

@Component({
  selector: 'app-event-guest-portal-tab',
  templateUrl: './event-guest-portal-tab.component.html'
})
export class EventGuestPortalTabComponent implements OnInit, OnChanges {
  @Input() eventId!: string;
  @Input() event?: EventModel;
  @Input() pendingAlbumAssets = 0;
  @Input() songRequestsCount = 0;
  @Input() dedicationsCount = 0;
  @Output() navigateToTab = new EventEmitter<'album' | 'dj' | 'dedications' | 'communication' | 'guests'>();

  portalLinks: EventAccessLinkModel[] = [];
  revokedLinks: EventAccessLinkModel[] = [];
  loading = false;
  creating = false;
  showRevoked = false;
  selectedQrLink?: EventAccessLinkModel;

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
    this.loadLinks();
  }

  ngOnChanges(changes: SimpleChanges): void {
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
    const days = Math.min(90, Math.max(1, Number(this.createForm.days || 30)));
    const label = this.createForm.label.trim() || 'Portal de Invitados del Evento';

    this.api.createEventAccessLink(id, {
      role: 'guest_portal',
      label,
      days
    }).subscribe({
      next: () => {
        this.creating = false;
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
