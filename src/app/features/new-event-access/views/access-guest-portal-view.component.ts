import { Component, EventEmitter, Input, OnDestroy, OnInit, Output } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ApiService } from '../../../core/api.service';
import { ConfirmDialogService } from '../../../core/confirm-dialog.service';
import {
  AlbumAssetModel,
  DedicationModel,
  DedicationType,
  EventAccessSession,
  GuestPortalActivityResponse,
  SongRequestModel
} from '../../../core/models';

export type GuestPortalTab = 'my-photos' | 'album' | 'songs' | 'dedications' | 'pass';

@Component({
  selector: 'app-access-guest-portal-view',
  templateUrl: './access-guest-portal-view.component.html',
  styleUrls: ['./access-guest-portal-view.component.css']
})
export class AccessGuestPortalViewComponent implements OnInit, OnDestroy {
  @Input() session!: EventAccessSession;
  @Input() token!: string;
  @Output() playSongEvent = new EventEmitter<Partial<SongRequestModel> | SongRequestModel>();
  @Output() notifySuccess = new EventEmitter<string>();
  @Output() notifyError = new EventEmitter<string>();

  activeTab: GuestPortalTab = 'my-photos';
  entryMode: 'quick' | 'link' = 'quick';
  showLinkModal = false;
  editingQuickProfile = false;

  // Identidad rápida en dispositivo
  deviceToken = '';
  quickName = '';
  quickEmail = '';
  quickFormName = '';
  quickFormEmail = '';

  // Vinculación con lista de invitados y seguridad
  guestSessionToken = '';
  linkIdentifier = '';
  linkPin = '';
  identifying = false;
  autoLoggingIn = false;
  showQrScanner = false;

  // Datos de actividad del usuario
  activityLoading = false;
  linkedGuest: GuestPortalActivityResponse['guest'] = null;
  myRsvp: GuestPortalActivityResponse['rsvp'] = null;
  myPhotos: AlbumAssetModel[] = [];
  mySongs: SongRequestModel[] = [];
  myDedications: DedicationModel[] = [];
  publicDedications: DedicationModel[] = [];
  publicSongs: SongRequestModel[] = [];

  // Mis fotos
  photoFilter: 'all' | 'pending' | 'approved' | 'rejected' = 'all';
  uploadingPhotos = false;
  uploadProgressText = '';
  selectedLightboxPhoto?: AlbumAssetModel;

  // Canciones
  songLookupQuery = '';
  lookingUpSong = false;
  songLookupPreview?: {
    videoId?: string;
    sourceUrl: string;
    thumbnailUrl: string;
    title: string;
    artist: string;
  } | null;
  songForm = {
    title: '',
    artist: '',
    dedication: '',
    sourceUrl: '',
    thumbnailUrl: ''
  };
  submittingSong = false;
  showPublicQueue = false;

  // Dedicatorias
  dedicationForm = {
    message: '',
    type: 'dedication' as DedicationType,
    visibility: 'public' as 'public' | 'hosts_only'
  };
  submittingDedication = false;
  editingDedicationId = '';
  editingDedicationText = '';

  private pollTimer?: ReturnType<typeof setInterval>;

  constructor(
    private route: ActivatedRoute,
    private api: ApiService,
    private confirmDialog: ConfirmDialogService
  ) {}

  ngOnInit(): void {
    this.initIdentityFromStorage();
    this.ensureValidActiveTab();
    if (this.isRestrictedEvent) {
      this.entryMode = 'link';
    } else if (!this.isPassEnabled && this.entryMode === 'link') {
      this.entryMode = 'quick';
    }
    this.publicDedications = this.session?.publicDedications || [];
    this.publicSongs = this.session?.songRequests || [];

    const urlGuestToken = (this.route.snapshot.queryParamMap.get('t') || '').trim();
    if (urlGuestToken) {
      this.autoIdentifyByToken(urlGuestToken);
    } else if (!this.isRestrictedEvent || this.guestSessionToken) {
      this.refreshActivity();
    }

    this.pollTimer = setInterval(() => {
      if (!this.isRestrictedEvent || this.guestSessionToken) {
        this.refreshActivity(true);
      }
    }, 15000);
  }

  ngOnDestroy(): void {
    if (this.pollTimer) clearInterval(this.pollTimer);
  }

  private get storageScope(): string {
    return this.token || 'default';
  }

  private get deviceStorageKey(): string {
    return 'velisse_guest_portal_device_id';
  }

  private get quickProfileKey(): string {
    return `velisse_guest_portal_profile_${this.storageScope}`;
  }

  private get sessionTokenKey(): string {
    return `velisse_guest_portal_jwt_${this.storageScope}`;
  }

  private get activeTabKey(): string {
    return `velisse_guest_portal_tab_${this.storageScope}`;
  }

  private initIdentityFromStorage(): void {
    let storedDevice = localStorage.getItem(this.deviceStorageKey) || '';
    if (!storedDevice || storedDevice.length < 8) {
      storedDevice = this.generateDeviceId();
      localStorage.setItem(this.deviceStorageKey, storedDevice);
    }
    this.deviceToken = storedDevice;

    const savedJwt = localStorage.getItem(this.sessionTokenKey) || '';
    if (savedJwt) {
      this.guestSessionToken = savedJwt;
    }

    try {
      const rawProfile = localStorage.getItem(this.quickProfileKey);
      if (rawProfile) {
        const parsed = JSON.parse(rawProfile);
        this.quickName = String(parsed?.name || '').trim();
        this.quickEmail = String(parsed?.email || '').trim();
      }
    } catch {
      // ignore corrupted storage
    }

    this.quickFormName = this.quickName;
    this.quickFormEmail = this.quickEmail;

    const savedTab = localStorage.getItem(this.activeTabKey) as GuestPortalTab | null;
    if (savedTab && ['my-photos', 'album', 'songs', 'dedications', 'pass'].includes(savedTab)) {
      this.activeTab = savedTab;
    }
  }

  private generateDeviceId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return `gp_${crypto.randomUUID().replace(/-/g, '')}`;
    }
    return `gp_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 12)}`;
  }

  get isRestrictedEvent(): boolean {
    return Boolean(this.session?.portalSecurity?.isRestricted);
  }

  get requirePin(): boolean {
    return Boolean(this.session?.portalSecurity?.requirePin);
  }

  get pinInputLabel(): string {
    return this.session?.portalSecurity?.pinInputLabel || 'NIP de acceso';
  }

  get pinInputPlaceholder(): string {
    return this.session?.portalSecurity?.pinInputPlaceholder || 'Ingresa tu NIP';
  }

  get accessModeLabel(): string {
    const mode = this.session?.portalSecurity?.accessMode;
    if (mode === 'specific_users') return 'Acceso reservado por grupo / rol';
    if (mode === 'guest_list') return 'Evento privado · Lista cerrada';
    return 'Evento de acceso abierto';
  }

  get hasIdentityReady(): boolean {
    if (this.isRestrictedEvent) {
      return Boolean(this.linkedGuest);
    }
    return Boolean(this.linkedGuest || this.quickName.trim());
  }

  get displayGuestName(): string {
    return this.linkedGuest?.name || this.quickName || 'Invitado';
  }

  get displayGuestEmail(): string {
    return this.linkedGuest?.email || this.quickEmail || '';
  }

  get displayInitials(): string {
    const parts = this.displayGuestName.trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'IN';
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
  }

  get approvedAlbumCount(): number {
    return (this.session?.albumAssets || []).filter(a => a.status === 'approved').length;
  }

  get coverBannerUrl(): string {
    return this.session?.event?.externalContent?.coverImageUrl
      || this.session?.event?.externalContent?.heroImageUrl
      || '';
  }

  get hostsDisplay(): string {
    const hosts = (this.session?.event?.hosts || []).filter(Boolean);
    return hosts.length ? hosts.join(' & ') : '';
  }

  get filteredMyPhotos(): AlbumAssetModel[] {
    if (this.photoFilter === 'all') return this.myPhotos;
    return this.myPhotos.filter(p => p.status === this.photoFilter);
  }

  get myPendingPhotosCount(): number {
    return this.myPhotos.filter(p => p.status === 'pending').length;
  }

  get myApprovedPhotosCount(): number {
    return this.myPhotos.filter(p => p.status === 'approved').length;
  }

  get passQrUrl(): string {
    const code = this.linkedGuest?.checkInCode || this.linkedGuest?.qrCode || '';
    if (!code) return '';
    return `https://api.qrserver.com/v1/create-qr-code/?size=240x240&margin=10&data=${encodeURIComponent(code)}`;
  }

  get isAlbumEnabled(): boolean {
    return this.session?.portalSections?.album !== false;
  }

  get isSongsEnabled(): boolean {
    return this.session?.portalSections?.songs !== false;
  }

  get isDedicationsEnabled(): boolean {
    return this.session?.portalSections?.dedications !== false;
  }

  get isPassEnabled(): boolean {
    return this.session?.portalSections?.pass !== false;
  }

  get enabledTabs(): GuestPortalTab[] {
    const tabs: GuestPortalTab[] = [];
    if (this.isAlbumEnabled) {
      tabs.push('my-photos', 'album');
    }
    if (this.isSongsEnabled) {
      tabs.push('songs');
    }
    if (this.isDedicationsEnabled) {
      tabs.push('dedications');
    }
    if (this.isPassEnabled) {
      tabs.push('pass');
    }
    return tabs;
  }

  get hasAnyPortalSection(): boolean {
    return this.enabledTabs.length > 0;
  }

  get hasAnyBentoCard(): boolean {
    return this.isAlbumEnabled || this.isSongsEnabled || this.isDedicationsEnabled;
  }

  ensureValidActiveTab(): void {
    const allowed = this.enabledTabs;
    if (allowed.length > 0 && !allowed.includes(this.activeTab)) {
      this.activeTab = allowed[0];
      localStorage.setItem(this.activeTabKey, this.activeTab);
    }
  }

  selectTab(tab: GuestPortalTab): void {
    if (!this.enabledTabs.includes(tab)) {
      this.ensureValidActiveTab();
      return;
    }
    this.activeTab = tab;
    localStorage.setItem(this.activeTabKey, tab);
  }

  saveQuickIdentity(): void {
    const cleanName = this.quickFormName.trim();
    if (cleanName.length < 2) {
      this.notifyError.emit('Escribe tu nombre para identificar tus fotos y canciones.');
      return;
    }
    this.quickName = cleanName;
    this.quickEmail = this.quickFormEmail.trim();
    localStorage.setItem(this.quickProfileKey, JSON.stringify({ name: this.quickName, email: this.quickEmail }));
    this.editingQuickProfile = false;
    this.notifySuccess.emit(`¡Listo, ${this.quickName}! Ya puedes subir fotos y pedir canciones.`);
    this.refreshActivity(true);
  }

  openEditProfile(): void {
    this.quickFormName = this.quickName || this.linkedGuest?.name || '';
    this.quickFormEmail = this.quickEmail || this.linkedGuest?.email || '';
    this.editingQuickProfile = true;
  }

  private autoIdentifyByToken(guestToken: string): void {
    this.autoLoggingIn = true;
    this.api.identifyEventAccessGuest(this.token, {
      guestToken,
      deviceToken: this.deviceToken
    }).subscribe({
      next: (res) => {
        this.autoLoggingIn = false;
        this.linkedGuest = res.guest;
        this.guestSessionToken = res.guestSessionToken;
        localStorage.setItem(this.sessionTokenKey, res.guestSessionToken);
        if (res.guest?.name) {
          this.quickName = res.guest.name;
          this.quickEmail = res.guest.email || this.quickEmail;
          localStorage.setItem(this.quickProfileKey, JSON.stringify({ name: this.quickName, email: this.quickEmail }));
        }
        this.stripTokenFromAddressBar();
        this.notifySuccess.emit(res.message || `¡Bienvenido(a), ${res.guest.name}!`);
        this.refreshActivity(true);
      },
      error: (err) => {
        this.autoLoggingIn = false;
        this.stripTokenFromAddressBar();
        this.notifyError.emit(err?.error?.message || 'No se pudo validar tu enlace personal. Ingresa tus datos para continuar.');
        if (!this.isRestrictedEvent || this.guestSessionToken) {
          this.refreshActivity(true);
        }
      }
    });
  }

  private stripTokenFromAddressBar(): void {
    try {
      const url = new URL(window.location.href);
      if (url.searchParams.has('t')) {
        url.searchParams.delete('t');
        window.history.replaceState({}, '', url.pathname + (url.search ? url.search : '') + url.hash);
      }
    } catch {
      // ignore
    }
  }

  openQrScanner(): void {
    this.showQrScanner = true;
  }

  onPassQrScanned(scannedValue: string): void {
    this.showQrScanner = false;
    const raw = String(scannedValue || '').trim();
    if (!raw) return;

    // Si el QR contiene una URL con ?t=<token>, usarlo como auto-login directo
    try {
      if (/^https?:\/\//i.test(raw)) {
        const parsed = new URL(raw);
        const tokenParam = parsed.searchParams.get('t');
        if (tokenParam) {
          this.autoIdentifyByToken(tokenParam);
          return;
        }
      }
    } catch {
      // fallback a código plano
    }

    this.linkIdentifier = raw;
    this.identifyFromGuestList();
  }

  identifyFromGuestList(): void {
    const identifier = this.linkIdentifier.trim();
    if (!identifier) {
      this.notifyError.emit('Ingresa tu correo, teléfono o código QR del pase.');
      return;
    }
    this.identifying = true;
    this.api.identifyEventAccessGuest(this.token, {
      identifier,
      pin: this.linkPin.trim() || undefined,
      deviceToken: this.deviceToken
    }).subscribe({
      next: (res) => {
        this.identifying = false;
        this.linkedGuest = res.guest;
        this.guestSessionToken = res.guestSessionToken;
        localStorage.setItem(this.sessionTokenKey, res.guestSessionToken);
        if (!this.quickName && res.guest?.name) {
          this.quickName = res.guest.name;
          this.quickEmail = res.guest.email || this.quickEmail;
          localStorage.setItem(this.quickProfileKey, JSON.stringify({ name: this.quickName, email: this.quickEmail }));
        }
        this.linkIdentifier = '';
        this.linkPin = '';
        this.showLinkModal = false;
        this.notifySuccess.emit(res.message || `¡Bienvenido(a), ${res.guest.name}!`);
        this.refreshActivity(true);
      },
      error: (err) => {
        this.identifying = false;
        this.notifyError.emit(err?.error?.message || 'No encontramos tu registro en la lista de invitados.');
      }
    });
  }

  unlinkGuestSession(): void {
    localStorage.removeItem(this.sessionTokenKey);
    this.guestSessionToken = '';
    this.linkedGuest = null;
    this.myRsvp = null;
    if (this.isRestrictedEvent) {
      this.myPhotos = [];
      this.mySongs = [];
      this.myDedications = [];
      this.publicDedications = [];
      this.publicSongs = [];
      if (this.session) {
        this.session.albumAssets = [];
      }
      this.entryMode = 'link';
    }
    this.notifySuccess.emit('Se cerró la sesión del invitado en este dispositivo.');
    if (!this.isRestrictedEvent) {
      this.refreshActivity(true);
    }
  }

  refreshActivity(silent = false): void {
    if (!this.token) return;
    if (!silent) this.activityLoading = true;

    this.api.getEventAccessGuestMe(this.token, {
      guestSessionToken: this.guestSessionToken || undefined,
      deviceToken: this.deviceToken
    }).subscribe({
      next: (res) => {
        this.activityLoading = false;
        if (res.portalSections && this.session) {
          this.session.portalSections = res.portalSections;
          this.ensureValidActiveTab();
        }
        this.linkedGuest = res.guest;
        this.myRsvp = res.rsvp;
        this.myPhotos = res.albumUploads || [];
        this.mySongs = res.songRequests || [];
        this.myDedications = res.dedications || [];

        if (Array.isArray(res.approvedAlbumAssets) && this.session) {
          this.session.albumAssets = res.approvedAlbumAssets;
        }
        if (Array.isArray(res.publicDedications)) {
          this.publicDedications = res.publicDedications;
        }
        if (Array.isArray(res.publicSongs)) {
          this.publicSongs = res.publicSongs;
        }
      },
      error: (err) => {
        this.activityLoading = false;
        if (err?.status === 401 || err?.status === 403) {
          localStorage.removeItem(this.sessionTokenKey);
          this.guestSessionToken = '';
          this.linkedGuest = null;
          if (!silent) this.refreshActivity(true);
        }
      }
    });
  }

  // ── MIS FOTOS ──

  onPhotoFilesSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    if (!files.length) return;
    this.uploadFilesBatch(files);
    input.value = '';
  }

  uploadFilesBatch(files: File[]): void {
    if (!files.length || this.uploadingPhotos) return;
    const validFiles = files.filter(f => f.type.startsWith('image/') && f.size <= 50 * 1024 * 1024 && (f.type !== 'image/gif' || f.size <= 8 * 1024 * 1024));
    if (!validFiles.length) {
      this.notifyError.emit('Selecciona imágenes válidas (JPG, PNG, WEBP).');
      return;
    }

    this.uploadingPhotos = true;
    const total = validFiles.length;
    let uploaded = 0;
    let failed = 0;

    const next = (idx: number) => {
      if (idx >= total) {
        this.uploadingPhotos = false;
        this.uploadProgressText = '';
        if (uploaded > 0) {
          this.notifySuccess.emit(
            uploaded === 1
              ? '¡Fotografía enviada con éxito!'
              : `¡${uploaded} fotografías enviadas con éxito!`
          );
          this.refreshActivity(true);
        }
        if (failed > 0 && uploaded === 0) {
          this.notifyError.emit('No se pudieron subir las fotografías.');
        }
        return;
      }

      this.uploadProgressText = `Subiendo ${idx + 1} de ${total}...`;
      this.api.uploadEventAccessGuestPhoto(this.token, validFiles[idx], {
        uploaderName: this.displayGuestName,
        uploaderEmail: this.displayGuestEmail || undefined,
        guestSessionToken: this.guestSessionToken || undefined,
        deviceToken: this.deviceToken
      }).subscribe({
        next: ({ asset }) => {
          uploaded++;
          this.myPhotos = [asset, ...this.myPhotos];
          next(idx + 1);
        },
        error: () => {
          failed++;
          next(idx + 1);
        }
      });
    };

    next(0);
  }

  async removePendingPhoto(photo: AlbumAssetModel): Promise<void> {
    const id = photo._id || photo.id;
    if (!id) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Retirar fotografía',
      message: '¿Deseas retirar esta fotografía pendiente de revisión?',
      confirmText: 'Sí, retirar',
      cancelText: 'Cancelar',
      type: 'warning'
    });
    if (!ok) return;

    this.api.removeEventAccessGuestPhoto(this.token, id, {
      guestSessionToken: this.guestSessionToken || undefined,
      deviceToken: this.deviceToken
    }).subscribe({
      next: () => {
        this.myPhotos = this.myPhotos.filter(p => (p._id || p.id) !== id);
        if (this.selectedLightboxPhoto && (this.selectedLightboxPhoto._id || this.selectedLightboxPhoto.id) === id) {
          this.selectedLightboxPhoto = undefined;
        }
        this.notifySuccess.emit('Fotografía retirada.');
      },
      error: (err) => this.notifyError.emit(err?.error?.message || 'No se pudo retirar la fotografía.')
    });
  }

  async downloadPhoto(photo: AlbumAssetModel, e?: Event): Promise<void> {
    if (e) e.stopPropagation();
    if (!photo?.url) return;
    try {
      const res = await fetch(photo.url);
      const blob = await res.blob();
      const objUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = `foto-evento-${Date.now()}.jpg`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      window.URL.revokeObjectURL(objUrl);
    } catch {
      window.open(photo.url, '_blank');
    }
  }

  // ── CANCIONES ──

  searchSongOnYouTube(): void {
    const q = this.songLookupQuery.trim();
    if (!q) return;
    this.lookingUpSong = true;
    this.api.lookupEventAccessGuestSong(this.token, q, {
      guestSessionToken: this.guestSessionToken || undefined,
      deviceToken: this.deviceToken
    }).subscribe({
      next: ({ video }) => {
        this.lookingUpSong = false;
        if (video) {
          this.songLookupPreview = video;
          this.songForm.title = video.title || q;
          this.songForm.artist = video.artist || '';
          this.songForm.sourceUrl = video.sourceUrl || '';
          this.songForm.thumbnailUrl = video.thumbnailUrl || '';
        } else {
          this.songLookupPreview = null;
          if (!this.songForm.title) this.songForm.title = q;
          this.notifyError.emit('No encontramos vista previa automática, pero puedes enviarla escribiendo el título y artista.');
        }
      },
      error: () => {
        this.lookingUpSong = false;
      }
    });
  }

  clearSongPreview(): void {
    this.songLookupPreview = null;
    this.songForm.sourceUrl = '';
    this.songForm.thumbnailUrl = '';
  }

  submitSongRequest(): void {
    const title = this.songForm.title.trim() || this.songLookupQuery.trim();
    if (!title) {
      this.notifyError.emit('Escribe el nombre de la canción que deseas pedir.');
      return;
    }

    this.submittingSong = true;
    this.api.createEventAccessGuestSong(this.token, {
      title,
      artist: this.songForm.artist.trim(),
      dedication: this.songForm.dedication.trim(),
      sourceUrl: this.songForm.sourceUrl.trim(),
      thumbnailUrl: this.songForm.thumbnailUrl.trim(),
      requesterName: this.displayGuestName,
      requesterEmail: this.displayGuestEmail || undefined,
      deviceToken: this.deviceToken
    }, {
      guestSessionToken: this.guestSessionToken || undefined,
      deviceToken: this.deviceToken
    }).subscribe({
      next: ({ songRequest }) => {
        this.submittingSong = false;
        this.mySongs = [songRequest, ...this.mySongs];
        this.songLookupQuery = '';
        this.songLookupPreview = null;
        this.songForm = { title: '', artist: '', dedication: '', sourceUrl: '', thumbnailUrl: '' };
        this.notifySuccess.emit(`¡Canción "${songRequest.title}" enviada al DJ!`);
        this.refreshActivity(true);
      },
      error: (err) => {
        this.submittingSong = false;
        this.notifyError.emit(err?.error?.message || 'No se pudo enviar la solicitud de canción.');
      }
    });
  }

  async cancelPendingSong(song: SongRequestModel): Promise<void> {
    const id = song._id || song.id;
    if (!id) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Cancelar petición',
      message: `¿Deseas cancelar la solicitud de "${song.title}"?`,
      confirmText: 'Sí, cancelar',
      cancelText: 'Volver',
      type: 'warning'
    });
    if (!ok) return;

    this.api.removeEventAccessGuestSong(this.token, id, {
      guestSessionToken: this.guestSessionToken || undefined,
      deviceToken: this.deviceToken
    }).subscribe({
      next: () => {
        this.mySongs = this.mySongs.filter(s => (s._id || s.id) !== id);
        this.notifySuccess.emit('Solicitud de canción cancelada.');
      },
      error: (err) => this.notifyError.emit(err?.error?.message || 'No se pudo cancelar la canción.')
    });
  }

  // ── DEDICATORIAS ──

  submitDedication(): void {
    const message = this.dedicationForm.message.trim();
    if (message.length < 2) {
      this.notifyError.emit('Escribe tu mensaje o felicitación antes de enviarlo.');
      return;
    }

    this.submittingDedication = true;
    this.api.createEventAccessGuestDedication(this.token, {
      publicName: this.displayGuestName,
      email: this.displayGuestEmail || undefined,
      message,
      type: this.dedicationForm.type,
      visibility: this.dedicationForm.visibility,
      deviceToken: this.deviceToken
    }, {
      guestSessionToken: this.guestSessionToken || undefined,
      deviceToken: this.deviceToken
    }).subscribe({
      next: ({ dedication }) => {
        this.submittingDedication = false;
        this.myDedications = [dedication, ...this.myDedications];
        this.dedicationForm.message = '';
        this.notifySuccess.emit('¡Tu mensaje fue enviado para los anfitriones!');
        this.refreshActivity(true);
      },
      error: (err) => {
        this.submittingDedication = false;
        this.notifyError.emit(err?.error?.message || 'No se pudo enviar la dedicatoria.');
      }
    });
  }

  startEditDedication(item: DedicationModel): void {
    this.editingDedicationId = item._id || item.id || '';
    this.editingDedicationText = item.message || '';
  }

  cancelEditDedication(): void {
    this.editingDedicationId = '';
    this.editingDedicationText = '';
  }

  saveEditedDedication(item: DedicationModel): void {
    const id = item._id || item.id;
    const message = this.editingDedicationText.trim();
    if (!id || message.length < 2) return;

    this.api.updateEventAccessGuestDedication(this.token, id, {
      publicName: item.publicName || this.displayGuestName,
      message,
      visibility: item.visibility
    }, {
      guestSessionToken: this.guestSessionToken || undefined,
      deviceToken: this.deviceToken
    }).subscribe({
      next: ({ dedication }) => {
        this.myDedications = this.myDedications.map(d => ((d._id || d.id) === id ? dedication : d));
        this.cancelEditDedication();
        this.notifySuccess.emit('Dedicatoria actualizada.');
      },
      error: (err) => this.notifyError.emit(err?.error?.message || 'No se pudo actualizar la dedicatoria.')
    });
  }

  async removePendingDedication(item: DedicationModel): Promise<void> {
    const id = item._id || item.id;
    if (!id) return;
    const ok = await this.confirmDialog.confirm({
      title: 'Retirar mensaje',
      message: '¿Deseas retirar esta dedicatoria pendiente?',
      confirmText: 'Sí, retirar',
      cancelText: 'Cancelar',
      type: 'warning'
    });
    if (!ok) return;

    this.api.removeEventAccessGuestDedication(this.token, id, {
      guestSessionToken: this.guestSessionToken || undefined,
      deviceToken: this.deviceToken
    }).subscribe({
      next: () => {
        this.myDedications = this.myDedications.filter(d => (d._id || d.id) !== id);
        this.notifySuccess.emit('Dedicatoria retirada.');
      },
      error: (err) => this.notifyError.emit(err?.error?.message || 'No se pudo retirar la dedicatoria.')
    });
  }

  // ── ETIQUETAS DE ESTADO ──

  photoStatusLabel(status?: string): string {
    switch (status) {
      case 'approved': return 'Publicada en álbum';
      case 'rejected': return 'No aprobada';
      default: return 'En revisión';
    }
  }

  songStatusLabel(status?: string): string {
    switch (status) {
      case 'approved': return 'En fila del DJ';
      case 'played': return '¡Ya sonó!';
      case 'rejected': return 'No disponible';
      default: return 'En revisión';
    }
  }

  dedicationStatusLabel(status?: string): string {
    switch (status) {
      case 'approved': return 'Aprobada';
      case 'rejected': return 'No publicada';
      case 'hidden': return 'Oculta';
      default: return 'En revisión';
    }
  }

  dedicationTypeLabel(type?: string): string {
    switch (type) {
      case 'wish': return 'Buen deseo';
      case 'memory': return 'Recuerdo';
      case 'toast': return 'Brindis';
      default: return 'Dedicatoria';
    }
  }

  rsvpStatusLabel(): string {
    const status = this.myRsvp?.response || this.linkedGuest?.status;
    if (status === 'confirmed') return 'Asistencia confirmada';
    if (status === 'declined') return 'No asistiré';
    if (status === 'maybe') return 'Tal vez';
    return 'Pendiente de confirmar';
  }
}
