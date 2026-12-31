import { Component, ElementRef, HostListener, OnInit, Optional, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { EventMode, EventModel, EventType, PlanDefinition } from '../../core/models';
import { PlanPermissionsService } from '../../core/plan-permissions.service';
import { normalizeMediaUrl } from '../../core/utils/media-url';

@Component({ selector: 'app-new-events', templateUrl: './new-events.component.html', styleUrls: ['./new-events.component.css'] })
export class NewEventsComponent implements OnInit {
  sidebarOpen = false;
  loading = true;
  error = '';
  message = '';
  events: EventModel[] = [];
  coverImageMap: Record<string, string> = {};
  coverImageErrors: Record<string, boolean> = {};

  filterType = '';
  filterStatus = '';
  filterMoment = '';
  filterSearch = '';
  showEventSearch = false;
  showGettingStarted = false;
  gettingStartedStep = 0;
  readonly gettingStartedSteps = [
    { title: 'Crea tu evento', text: 'Elige entre invitación digital y dashboard externo. Indica el nombre y la fecha para empezar.' },
    { title: 'Abre el panel del evento', text: 'Al crear el evento llegarás a su panel. Si ya tienes uno, abre su tarjeta desde esta lista.' },
    { title: 'Sigue la guía del evento', text: 'Dentro del evento, el botón Guía te lleva paso a paso a invitación, invitados, mesas y comunicación.' }
  ];
  @ViewChild('eventSearchInput') eventSearchInput?: ElementRef<HTMLInputElement>;
  showCreateModal = false;

  // Paginación
  currentPage = 1;
  pageSize = 12;
  pageSizeOptions = [6, 12, 24, 48, 96];

  newEvent = {
    mode: 'invitation' as EventMode,
    usePlannerSlot: true,
    standaloneAlbumTier: 'product_album_basic' as 'product_album_basic' | 'product_album_large',
    type: 'boda' as EventType,
    title: '',
    date: '',
    time: '',
    hosts: '',
    venueName: '',
    venueAddress: '',
    mapUrl: '',
    externalSiteUrl: '',
    externalSiteLabel: ''
  };
  creating = false;
  creationModeExpanded = false;
  createError = '';
  accountPlan?: PlanDefinition;


  locationSearchResults: Array<{ name: string; address: string; mapUrl: string; wazeUrl: string }> = [];
  locationSearchLoading = false;
  locationExtractLoading = false;
  private searchTimeout: any;

  constructor(
    private api: ApiService,
    private router: Router,
    @Optional() private route?: ActivatedRoute,
    @Optional() public planPermissions?: PlanPermissionsService
  ) {}

  onVenueNameInput(query?: string): void {
    if (this.searchTimeout) clearTimeout(this.searchTimeout);
    const trimmed = (query || '').trim();
    if (!trimmed || trimmed.length < 3) {
      this.locationSearchResults = [];
      this.locationSearchLoading = false;
      return;
    }
    this.locationSearchLoading = true;
    this.searchTimeout = setTimeout(() => {
      this.api.searchPlaces(trimmed).subscribe({
        next: (results) => {
          this.locationSearchResults = results;
          this.locationSearchLoading = false;
        },
        error: () => {
          this.locationSearchResults = [];
          this.locationSearchLoading = false;
        }
      });
    }, 450);
  }

  selectVenueSearchResult(result: { name: string; address: string; mapUrl: string; wazeUrl: string }): void {
    if (result.name) this.newEvent.venueName = result.name;
    if (result.address) this.newEvent.venueAddress = result.address;
    if (result.mapUrl) this.newEvent.mapUrl = result.mapUrl;
    this.locationSearchResults = [];
  }

  async extractInfoFromMapUrl(): Promise<void> {
    if (!this.newEvent.mapUrl) return;
    this.locationExtractLoading = true;
    try {
      const parsed = await this.api.parseGoogleMapsUrl(this.newEvent.mapUrl);
      if (parsed.name) this.newEvent.venueName = parsed.name;
      if (parsed.address) this.newEvent.venueAddress = parsed.address;
    } catch (e) {
    } finally {
      this.locationExtractLoading = false;
    }
  }

  ngOnInit(): void {
    this.load();
    this.loadAccountPlan();
    this.route?.queryParamMap.subscribe(params => {
      const createMode = params.get('createMode');
      if (createMode === 'standalone_album') {
        this.newEvent.mode = 'standalone_album';
        const tier = params.get('albumTier');
        if (tier === 'product_album_large') {
          this.newEvent.standaloneAlbumTier = 'product_album_large';
        }
        this.openCreateModal();
      }
    });
  }

  loadAccountPlan(): void {
    if (!this.api.getPaymentStatus || !this.planPermissions) return;
    this.api.getPaymentStatus().subscribe({
      next: ({ planDefinition, devPlanSwitchEnabled, stripeCheckoutEnabled }) => {
        if (!this.planPermissions) return;
        if (typeof devPlanSwitchEnabled === 'boolean') {
          this.planPermissions.devPlanSwitchEnabled = devPlanSwitchEnabled;
        }
        this.planPermissions.stripeCheckoutEnabled = stripeCheckoutEnabled;
        this.accountPlan = this.planPermissions.resolvePlanDefinition(planDefinition);
      },
      error: () => {}
    });
  }

  get plannerLimits(): PlanDefinition['plannerLimits'] | undefined {
    return this.accountPlan?.plannerLimits;
  }

  get activePlannerEventsCount(): number {
    return this.events.filter(ev => ev.plannerCovered && ev.status !== 'archived').length;
  }

  get newEventsThisMonthCount(): number {
    const now = new Date();
    const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    return this.events.filter(ev => ev.plannerCovered && String(ev.plannerAssignedAt || '').slice(0, 7) === ym).length;
  }

  get isPlannerQuotaReached(): boolean {
    const lim = this.plannerLimits;
    if (!lim) return false;
    return (
      this.activePlannerEventsCount >= lim.activeEvents ||
      this.newEventsThisMonthCount >= lim.newEventsPerMonth
    );
  }

  get remainingPlannerMonthSlots(): number {
    const lim = this.plannerLimits;
    if (!lim) return 0;
    return Math.max(0, lim.newEventsPerMonth - this.newEventsThisMonthCount);
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.showEventSearch = false;
    this.showGettingStarted = false;
    this.closeCreateModal();
  }

  openGettingStarted(): void {
    this.gettingStartedStep = 0;
    this.showGettingStarted = true;
  }

  beginFromGuide(): void {
    this.showGettingStarted = false;
    if (this.gettingStartedStep === 0 || !this.events.length) {
      this.openCreateModal();
    } else {
      document.getElementById('events-list')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  openEventSearch(): void {
    this.showEventSearch = true;
    setTimeout(() => this.eventSearchInput?.nativeElement.focus());
  }

  openCreateModal(): void {
    this.creationModeExpanded = false;
    this.newEvent.usePlannerSlot = Boolean(this.plannerLimits && !this.isPlannerQuotaReached);
    this.createError = '';
    this.showCreateModal = true;
  }

  closeCreateModal(): void {
    if (!this.creating) this.showCreateModal = false;
  }

  retryEventsOnReconnect = false;

  @HostListener('window:online')
  onReconnect(): void {
    if (!this.retryEventsOnReconnect) return;
    this.load();
    this.loadAccountPlan();
  }

  load(): void {
    this.retryEventsOnReconnect = false;
    this.error = '';
    this.loading = true;
    this.api.listEvents().subscribe({
      next: ({ events }) => {
        this.events = events;
        this.loading = false;
        this.loadInvitationsCoverMap();
      },
      error: (err) => {
        this.retryEventsOnReconnect = err.status === 0 || err.status === 504 || !navigator.onLine;
        this.error = this.retryEventsOnReconnect && !navigator.onLine
          ? 'Sin conexión. Volveremos a cargar tus eventos cuando tengas internet.'
          : err.error?.message || 'Error cargando eventos';
        this.loading = false;
      }
    });
  }

  loadInvitationsCoverMap(): void {
    this.api.listInvitations().subscribe({
      next: ({ invitations }) => {
        (invitations || []).forEach(inv => {
          const evId = typeof inv.event === 'string' ? inv.event : (inv.event?._id || inv.event?.id);
          if (evId && inv.content?.coverImageUrl) {
            this.coverImageMap[String(evId).trim()] = inv.content.coverImageUrl;
          }
        });
      },
      error: () => {}
    });
  }

  onCoverImageError(ev: EventModel): void {
    const id = String(ev._id || ev.id || '').trim();
    if (id) this.coverImageErrors[id] = true;
  }

  getCoverImage(ev: EventModel): string {
    const id = String(ev._id || ev.id || '').trim();
    if (this.coverImageErrors[id]) return '';
    if (this.coverImageMap[id]) return normalizeMediaUrl(this.coverImageMap[id]);
    if (ev.externalContent?.coverImageUrl) return normalizeMediaUrl(ev.externalContent.coverImageUrl);
    return '';
  }

  get filteredEvents(): EventModel[] {
    return this.events.filter(ev => {
      if (this.filterType && ev.type !== this.filterType) return false;
      if (this.filterStatus && ev.status !== this.filterStatus) return false;
      if (this.filterMoment === 'upcoming' && (this.isPast(ev) || ev.status === 'archived')) return false;
      if (this.filterMoment === 'past' && !this.isPast(ev)) return false;
      if (this.filterSearch) {
        const query = this.filterSearch.toLowerCase().trim();
        const titleMatch = ev.title?.toLowerCase().includes(query);
        const venueNameMatch = ev.venue?.name?.toLowerCase().includes(query);
        const venueAddressMatch = ev.venue?.address?.toLowerCase().includes(query);
        const hostsMatch = ev.hosts?.some((h: string) => h.toLowerCase().includes(query));
        if (!titleMatch && !venueNameMatch && !venueAddressMatch && !hostsMatch) return false;
      }
      return true;
    }).sort((a, b) => {
      const aPast = this.isPast(a);
      const bPast = this.isPast(b);
      if (aPast !== bPast) return aPast ? 1 : -1;
      const aDate = this.eventDay(a);
      const bDate = this.eventDay(b);
      return aPast ? bDate.localeCompare(aDate) : aDate.localeCompare(bDate);
    });
  }

  get upcomingCount(): number {
    return this.events.filter(ev => !this.isPast(ev) && ev.status !== 'archived').length;
  }

  get draftCount(): number {
    return this.events.filter(ev => ev.status === 'draft').length;
  }

  get pastCount(): number {
    return this.events.filter(ev => this.isPast(ev)).length;
  }

  clearFilters(): void {
    this.filterSearch = '';
    this.filterType = '';
    this.filterStatus = '';
    this.filterMoment = '';
    this.currentPage = 1;
  }

  get paginatedEvents(): EventModel[] {
    const filtered = this.filteredEvents;
    const startIndex = (this.currentPage - 1) * this.pageSize;
    return filtered.slice(startIndex, startIndex + this.pageSize);
  }

  get totalPages(): number {
    return Math.ceil(this.filteredEvents.length / this.pageSize) || 1;
  }

  get paginationStartIndex(): number {
    if (this.filteredEvents.length === 0) return 0;
    return (this.currentPage - 1) * this.pageSize + 1;
  }

  get paginationEndIndex(): number {
    return Math.min(this.currentPage * this.pageSize, this.filteredEvents.length);
  }

  get visiblePageNumbers(): number[] {
    const total = this.totalPages;
    const current = this.currentPage;
    const delta = 2;
    const range: number[] = [];
    for (let i = Math.max(1, current - delta); i <= Math.min(total, current + delta); i++) {
      range.push(i);
    }
    return range;
  }

  goToPage(page: number): void {
    if (page < 1 || page > this.totalPages) return;
    this.currentPage = page;
  }

  onFilterChange(): void {
    this.currentPage = 1;
  }

  openGoogleMapsSearch(): void {
    const venue = this.newEvent.venueName || '';
    const address = this.newEvent.venueAddress || '';
    const query = encodeURIComponent(`${venue} ${address}`.trim() || 'Salón de eventos');
    window.open(`https://www.google.com/maps/search/?api=1&query=${query}`, '_blank');
  }

  createEvent(): void {
    if (this.creating) return;
    if (!this.newEvent.title.trim() || !this.newEvent.date) { this.createError = 'Escribe un nombre y selecciona la fecha del evento.'; return; }
    this.creating = true;
    this.createError = '';
    
    const payload: any = {
      mode: this.newEvent.mode,
      usePlannerSlot: this.newEvent.mode === 'invitation' ? Boolean(this.newEvent.usePlannerSlot) : false,
      type: this.newEvent.type,
      title: this.newEvent.title.trim(),
      date: this.newEvent.date,
      time: this.newEvent.time ? this.newEvent.time.trim() : undefined,
      hosts: this.newEvent.hosts ? this.newEvent.hosts.split(',').map(s => s.trim()).filter(Boolean) : [],
      venue: { 
        name: this.newEvent.venueName, 
        address: this.newEvent.venueAddress,
        mapUrl: this.newEvent.mapUrl
      }
    };

    if (this.newEvent.mode === 'external_dashboard') {
      payload.externalSiteUrl = this.newEvent.externalSiteUrl || undefined;
      payload.externalSiteLabel = this.newEvent.externalSiteLabel || undefined;
    }

    const finishEventCreation = (event?: EventModel) => {
      const createdId = event?._id || event?.id || '';
      if (!createdId) {
        this.creating = false;
        this.createError = 'No recibimos el identificador del evento. Revisa la lista antes de volver a intentar.';
        return;
      }
      if (this.newEvent.mode === 'standalone_album' && createdId && this.planPermissions) {
        if (typeof window !== 'undefined' && window.localStorage) {
          localStorage.setItem(`velisse_event_mode_${createdId}`, 'standalone_album');
        }
        const isLarge = this.newEvent.standaloneAlbumTier === 'product_album_large';
        this.planPermissions.startStandaloneCheckout(this.newEvent.standaloneAlbumTier, {
          eventId: createdId,
          itemName: isLarge ? 'Álbum de 2,000 fotos' : 'Álbum independiente básico',
          price: isLarge ? 199 : 99,
          unit: 'Precio por producto'
        }).subscribe({
          next: res => {
            this.showCreateModal = false;
            this.creating = false;
            if (res.checkoutUrl) {
              window.location.href = res.checkoutUrl;
              return;
            }
            this.router.navigate(['/new/events', createdId], { queryParams: { tab: 'album' } });
          },
          error: err => {
            this.showCreateModal = false;
            this.creating = false;
            window.alert(err.error?.message || 'El album se guardo como borrador, pero el pago no se pudo iniciar. Puedes contratarlo desde Plan y Facturacion.');
            this.router.navigate(['/new/events', createdId], { queryParams: { tab: 'album' } });
          }
        });
        return;
      }
      this.showCreateModal = false;
      this.creating = false;
      this.router.navigate(['/new/events', createdId]);
    };

    this.api.createEvent(payload).subscribe({
      next: response => finishEventCreation(response?.event),
      error: (err) => {
        if (this.newEvent.mode === 'standalone_album') {
          this.api.createEvent({ ...payload, mode: 'invitation' }).subscribe({
            next: response => finishEventCreation(response?.event),
            error: (err2) => {
              this.createError = err2.error?.message || 'No se pudo crear el álbum independiente';
              this.creating = false;
            }
          });
          return;
        }
        this.createError = err.error?.message || 'No se pudo crear el evento';
        this.creating = false;
      }
    });
  }

  getNormalizedEventType(eventObj?: EventModel | string, eventTitle?: string): string {
    let type = typeof eventObj === 'string' ? eventObj : eventObj?.type;
    let title = typeof eventObj === 'object' ? eventObj?.title : eventTitle;

    if (title) {
      const t = title.toLowerCase().trim();
      if (t.includes('boda') || t.includes('matrimonio') || t.includes('wedding')) return 'boda';
      if (t.includes('xv') || t.includes('quince') || t.includes('15')) return 'xv';
      if (t.includes('gradua')) return 'graduacion';
      if (t.includes('cumple')) return 'cumpleanos';
      if (t.includes('bautiz')) return 'bautizo';
      if (t.includes('otro') || t.includes('fiesta') || t.includes('evento')) return 'otro';
    }

    if (!type) return 'otro';
    const t = type.toLowerCase().trim();
    if (t.includes('boda') || t.includes('matrimonio') || t.includes('wedding')) return 'boda';
    if (t.includes('xv') || t.includes('quince') || t.includes('15')) return 'xv';
    if (t.includes('gradua')) return 'graduacion';
    if (t.includes('cumple')) return 'cumpleanos';
    if (t.includes('bautiz')) return 'bautizo';
    return 'otro';
  }

  eventTypeIcon(eventObj?: EventModel | string, title?: string): string {
    const norm = this.getNormalizedEventType(eventObj, title);
    const icons: Record<string, string> = { boda: '💍', xv: '👑', graduacion: '🎓', cumpleanos: '🎂', bautizo: '⛪', otro: '🎉' };
    return icons[norm] || '🎉';
  }

  eventTypeLabel(eventObj?: EventModel | string, title?: string): string {
    const norm = this.getNormalizedEventType(eventObj, title);
    const labels: Record<string, string> = { boda: 'Boda', xv: 'XV Años', graduacion: 'Graduación', cumpleanos: 'Cumpleaños', bautizo: 'Bautizo', otro: 'Otro' };
    return labels[norm] || (typeof eventObj === 'string' ? eventObj : eventObj?.type) || 'Otro';
  }

  formatDate(date: string): string {
    return new Date(date).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  }

  getEventId(ev: EventModel): string { return ev._id || ev.id || ''; }

  goToEvent(ev: EventModel): void {
    this.router.navigate(['/new/events', this.getEventId(ev)]);
  }

  private eventDay(ev: EventModel): string {
    return String(ev.date || '').slice(0, 10);
  }

  isPast(ev: EventModel): boolean {
    const today = new Date();
    const localDay = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    return this.eventDay(ev) < localDay;
  }
}
