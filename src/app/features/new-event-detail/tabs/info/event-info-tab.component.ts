import { Component, Input, Output, EventEmitter, OnInit, OnChanges, SimpleChanges } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { ApiService } from '../../../../core/api.service';
import { ConfirmDialogService } from '../../../../core/confirm-dialog.service';
import { PlanPermissionsService } from '../../../../core/plan-permissions.service';
import { VELISSE_COMMERCIAL_PROPOSAL, VelisseAddon } from '../../../../core/velisse-plans.config';
import { normalizeMediaUrl } from '../../../../core/utils/media-url';
import {
  PaymentModel, EventModel, DashboardMetrics, InvitationModel, PlanDefinition, PaymentPackage,
  EventMemberModel, EventPermission, EventMemberRole, EventAccessLinkModel, EventAccessRole,
  ExternalAccessSections, EventType, EventMode
} from '../../../../core/models';

@Component({
  selector: 'app-event-info-tab',
  templateUrl: './event-info-tab.component.html',
  styleUrls: ['./overview.css', '../people.css', '../keepsakes.css', '../controls.css', './access.css', './billing.css']
})
export class EventInfoTabComponent implements OnInit, OnChanges {
  @Input() event!: EventModel;
  @Input() metrics: Partial<DashboardMetrics> = {};
  @Input() focusSection = '';
  @Input() navigation: { key:string; label:string }[] = [];
  @Output() openAction = new EventEmitter<string>();
  @Output() showSection = new EventEmitter<string>();
  @Output() editDesign = new EventEmitter<string>();
  performNext(): void {
    if (this.canDesign) {
      if (this.invitationsFailed) { this.loadTabData(); return; }
      if (!this.invitationsReady) return;
      const inv = this.mainDesign;
      if (!inv) { this.createInvitation(); return; }
      if (!this.isPublic) {
        const id=inv._id || inv.id;
        if (id) this.editDesign.emit(id);
        else this.showSection.emit('invitations');
        return;
      }
      if (!this.canManageList || this.guestCount) { this.showSection.emit('invitations'); return; }
    }
    if (this.canManageList) this.openAction.emit(this.guestCount?'guests':'new-guest');
    else this.showSection.emit('details');
  }
  @Input() guestCount=0;
  get canViewMetrics(): boolean {
    return this.isOwner() || !!this.event?.access?.permissions?.includes('view_metrics');
  }
  get displayCover(): string {
    if (this.coverFailed || !this.coverImageUrl) return 'assets/templates/chateau-dor/hero-editorial-couple.jpg';
    return this.coverImageUrl;
  }
  get nextAction(): string {
    if (this.canDesign && !this.invitationsReady) return this.invitationsFailed ? 'Reintentar' : 'Consultando…';
    if (this.canDesign && !this.mainDesign) return 'Crear invitación';
    if (this.canDesign && !this.isPublic) return 'Continuar diseño';
    if (this.canManageList && !this.guestCount) return 'Agregar invitados';
    if (this.canDesign && this.isPublic) return 'Ver invitación';
    return this.canManageList ? 'Ver invitados' : 'Ver datos del evento';
  }
  get designStatus():string {
    if (this.invitationsFailed) return 'No disponible';
    if (!this.invitationsReady) return 'Consultando…';
    return this.isPublic ? 'Publicada' : this.mainDesign ? 'Borrador' : 'Sin crear';
  }
  get designCover(): string { return this.coverFor(this.mainDesign); }
  coverFor(inv?: InvitationModel): string {
    const key = inv?.content?.template;
    return typeof key==='string' && /^[a-z0-9-]+$/i.test(key) ? 'assets/template-previews/'+key+'.jpg' : '';
  }
  invitationThumbFailed=false;
  get focusedTitle():string {
    return ({plans:'Plan y pagos',details:'Datos del evento',cover:'Portada',team:'Equipo',external:'Accesos externos',invitations:'Invitaciones'} as Record<string,string>)[this.focusSection] || '';
  }
  @Output() backToSummary = new EventEmitter<void>();
  readonly icons: Record<string,string> = {
    guests:'users', rsvps:'clipboard', tables:'utensils', communication:'send',
    album:'images', 'guest-portal':'qr-code', dj:'music', dedications:'heart',
    team:'user-round', external:'key-round'
  };
  readonly summaries: Record<string, string> = {
    rsvps: 'Revisar respuestas', tables: 'Distribuir lugares', communication: 'Enviar avisos',
    album: 'Fotos y videos', 'guest-portal': 'Enlace y QR', dj: 'Ver canciones', dedications: 'Leer mensajes'
  };

  actionHint(key: string): string {
    switch (key) {
      case 'guests': return this.guestCount === 1 ? '1 en lista' : this.guestCount + ' en lista';
      case 'team': return this.activeMembersCount === 1 ? '1 miembro' : this.activeMembersCount + ' miembros';
      case 'external': return this.activeLinksCount === 1 ? '1 activo' : this.activeLinksCount + ' activos';
      default: return this.summaries[key];
    }
  }

  readonly groups = [
    {id:'organize', name:'Organización', keys:['guests','rsvps','tables','communication']},
    {id:'experience', name:'Experiencia', keys:['album','guest-portal','dj','dedications']},
    {id:'access', name:'Accesos', keys:['team','external']}
  ];
  get visibleGroups() {
    return this.groups.map(g=>({id:g.id,name:g.name,items:this.navigation.filter(n=>g.keys.includes(n.key))}))
      .filter(g=>g.items.length);
  }
  get canViewPlan(): boolean {
    return this.isOwner() || !!this.event?.access?.permissions?.includes('view_payments');
  }
  get overview(): boolean {
    return !this.focusSection || (this.focusSection==='plans' && !this.canViewPlan);
  }
  get canDesign(): boolean { return this.isOwner() && this.event?.mode!=='external_dashboard'; }
  get mainDesign(): InvitationModel | undefined {
    return this.invitations.find(inv=>inv.status==='published') || this.invitations[0];
  }
  get isPublic(): boolean { return this.mainDesign?.status==='published'; }
  get venueSummary(): string {
    const venue = this.event?.venue;
    return typeof venue==='string' ? venue : venue?.name || venue?.address || '';
  }
  get canManageList(): boolean { return this.navigation.some(n=>n.key==='guests'); }

  get locationTitle():string { return this.venueSummary || 'Lugar por definir'; }
  get eventTransactions(): PaymentModel[] {
    return this.payments.filter(p => {
      const parent=this.paymentEventId(p.event);
      return !!parent && parent===this.eventIdValue;
    }).sort((a,b)=>String(b.createdAt||'').localeCompare(String(a.createdAt||'')));
  }
  get latestTransaction(): PaymentModel | undefined { return this.eventTransactions[0]; }
  readonly paymentLabels: Record<string,string> = {
    pending:'Pago pendiente', failed:'Pago no completado', paid:'Pago confirmado', refunded:'Reembolso'
  };
  paymentState: 'loading'|'ready'|'unavailable' = 'loading';
  get planName(): string {
    if (this.paymentState==='loading') return 'Consultando…';
    if (this.paymentState==='unavailable') return 'Estado no disponible';
    return this.currentPlan?.name || 'Sin plan asignado';
  }
  private paymentEventId(value: PaymentModel['event'] | {_id?:string;id?:string}):string | undefined {
    return typeof value==='string'?value:value?._id || value?.id;
  }
  get paymentSummary(): string {
    if (this.paymentState!=='ready') return '';
    const status=this.latestTransaction?.status;
    if (status && this.paymentLabels[status]) return this.paymentLabels[status];
    if (this.event?.plannerCovered) return 'Incluido por tu organizador';
    if (this.eventPlanActive) return 'Plan activo';
    if (this.eventPlanExpiresAt && Date.parse(this.eventPlanExpiresAt)<Date.now()) return 'Plan vencido';
    if (this.currentPlan?.key==='free') return 'Sin costo';
    return this.subscriptionActive ? 'Suscripción activa' : 'Sin pagos registrados';
  }
  get needsPaymentReview(): boolean {
    return this.paymentState==='ready' && ['pending','failed'].includes(this.latestTransaction?.status || '');
  }
  paymentLabel(code: string): string {
    const addon = this.addons.find(a => a.packageKey === code);
    const standard = this.plans.find(p => p.key === code) || this.offers.find(p => p.key === code);
    return standard?.name || addon?.name || (code?.startsWith('planner_') ?
      this.planPermissions.resolvePlanDefinition(code)?.name : '') || code || 'Plan del evento';
  }
  private paymentRequest = 0;
  get demoPayments(): boolean {
    return window.location.hostname==='127.0.0.1' &&
      (document.body?.hasAttribute('data-local-demo') || ['4294','4295','4296'].includes(window.location.port));
  }
  reloadPayments(): void {
    if (!this.canViewPlan) return;
    const id=this.eventIdValue;
    const request=++this.paymentRequest;
    this.paymentState='loading';
    this.apiService.getPaymentStatus(id).subscribe({
      next: res => {
        if (request!==this.paymentRequest || this.eventIdValue!==id) return;
        this.currentPlan=this.planPermissions.resolvePlanDefinition(res.eventPlanDefinition || res.planDefinition ||
          res.eventPlan || res.plan || this.event?.plan || 'free',id);
        this.eventPlanActive=!!res.eventPlanActive;
        this.eventPlanExpiresAt=res.eventPlanExpiresAt || '';
        this.subscriptionActive=!!res.subscriptionActive;
        this.payments=Array.isArray(res.payments) ? res.payments : [];
        this.paymentState='ready';
      },
      error: () => {
        if (request!==this.paymentRequest || this.eventIdValue!==id) return;
        this.paymentState='unavailable';
        this.currentPlan=this.planPermissions.resolvePlanDefinition(this.event?.plan || 'free',id);
      }
    });
  }
  invitationsReady = false;
  invitationsFailed = false;
  coverFailed=false;
  @Output() eventUpdated = new EventEmitter<void>();
  @Output() openInvitationWizard = new EventEmitter<void>();

  invitations: InvitationModel[] = [];
  eventMembers: EventMemberModel[] = [];
  eventAccessLinks: EventAccessLinkModel[] = [];
  eventPermissions: EventPermission[] = [];

  plans: PlanDefinition[] = [];
  payments: PaymentModel[] = [];
  currentPlan?: PlanDefinition;
  eventPlanActive = false;
  eventPlanExpiresAt = '';
  subscriptionActive = false;
  checkoutLoading = '';
  readonly addons: VelisseAddon[] = VELISSE_COMMERCIAL_PROPOSAL.addons;
  readonly concierge = VELISSE_COMMERCIAL_PROPOSAL.concierge;

  saving = false;
  loadingData = false;
  error = '';
  message = '';

  editingDetails = false;
  savingDetails = false;
  editDetailsForm = {
    title: '',
    type: 'otro' as EventType,
    date: '',
    time: '',
    hosts: '',
    venueName: '',
    venueAddress: '',
    mode: 'invitation' as EventMode
  };

  memberForm = {
    email: '',
    emailConsent: false,
    name: '',
    role: 'staff' as EventMemberRole,
    permissions: [] as EventPermission[]
  };

  memberRoles: Array<{ value: EventMemberRole; label: string }> = [
    { value: 'owner', label: 'Propietario / Dueño' },
    { value: 'organizer', label: 'Organizador / Wedding Planner' },
    { value: 'client', label: 'Cliente / Anfitrión' },
    { value: 'venue_owner', label: 'Salón / Lugar del Evento' },
    { value: 'vendor', label: 'Proveedor' },
    { value: 'staff', label: 'Staff / Recepción' },
    { value: 'dj', label: 'DJ / Sonido' },
    { value: 'photographer', label: 'Fotógrafo' }
  ];

  rolePermissions: Record<string, EventPermission[]> = {};

  collapsedCards: Record<string, boolean> = {
    details: true,
    plans: true,
    invitations: false,
    cover: true,
    team: true,
    external: true
  };

  collapsedTeamInvite = true;
  newLinkOpen = false;
  savingMember = false;
  savingLink = false;
  permissionsBusy = false;
  private loadedAccessEvent = '';
  teamQuery = '';
  linkQuery = '';
  teamFilter: 'all' | 'active' | 'invited' | 'disabled' = 'all';
  linkFilter: 'active' | 'expired' | 'revoked' | 'all' = 'active';
  membersState: 'loading' | 'ready' | 'error' = 'loading';
  linksState: 'loading' | 'ready' | 'error' = 'loading';

  readonly accessRoles: { key: EventAccessRole; label: string; detail: string }[] = [
    {key:'check_in', label:'Check-in', detail:'Registro de entrada con QR.'},
    {key:'guest_portal', label:'Portal del invitado', detail:'Fotos, álbum, canciones y pase según las secciones habilitadas.'},
    {key:'photographer', label:'Fotografía', detail:'Subir y consultar sus propias fotos.'},
    {key:'album_review', label:'Moderación del álbum', detail:'Revisión de fotos antes de publicarlas.'},
    {key:'album_view', label:'Galería', detail:'Solo fotos aprobadas.'},
    {key:'client_view', label:'Cliente o anfitrión', detail:'Vista del evento para el anfitrión.'},
    {key:'guest_ops', label:'Operación de invitados', detail:'Acceso a los módulos que selecciones.'},
    {key:'dj', label:'DJ', detail:'Gestión de peticiones de canciones.'},
    {key:'integration_api', label:'Integración API', detail:'Token privado para conectar una aplicación externa.'}
  ];

  accessRoleLabel(role: EventAccessRole): string {
    return this.accessRoles.find(item => item.key === role)?.label || role;
  }

  linkState(link: EventAccessLinkModel): 'active' | 'expired' | 'revoked' {
    if (link.revokedAt) return 'revoked';
    return link.expiresAt && Date.parse(link.expiresAt) <= Date.now() ? 'expired' : 'active';
  }

  get expiredLinksCount(): number {
    return this.eventAccessLinks.filter(link => this.linkState(link) === 'expired').length;
  }

  get invitedCount(): number {
    return this.eventMembers.filter(member => member.status === 'invited').length;
  }

  get visibleMembers(): EventMemberModel[] {
    const query = this.teamQuery.trim().toLowerCase();
    return this.eventMembers.filter(member =>
      (this.teamFilter === 'all' || this.teamFilter === member.status) &&
      [member.email, member.name, this.memberRoleLabel(member.role)].some(value => value?.toLowerCase().includes(query))
    );
  }

  get visibleLinks(): EventAccessLinkModel[] {
    const query = this.linkQuery.trim().toLowerCase();
    return this.eventAccessLinks.filter(link =>
      (this.linkFilter === 'all' || this.linkFilter === this.linkState(link)) &&
      [link.label, this.accessRoleLabel(link.role)].some(value => value?.toLowerCase().includes(query))
    );
  }
  visibleTokens: Record<string, boolean> = {};

  editingMemberId: string | null = null;

  // Foto Principal / Imagen de Portada del Evento
  coverImageUrl = '';
  uploadingCover = false;
  previewCoverModal = false;

  get coverImageFileName(): string {
    return this.getFileName(this.coverImageUrl);
  }

  getFileName(url?: string): string {
    if (!url) return '';
    try {
      const cleanUrl = url.split('?')[0].split('#')[0];
      const segments = cleanUrl.split('/');
      const last = segments.pop() || '';
      return decodeURIComponent(last);
    } catch {
      return url || '';
    }
  }

  showSuccess(text: string): void {
    this.message = text;
    setTimeout(() => { this.message = ''; }, 3500);
  }

  showError(text: string): void {
    this.error = text;
    setTimeout(() => { this.error = ''; }, 4000);
  }

  toggleCard(cardKey: string): void {
    if (this.focusSection === cardKey) {
      this.backToSummary.emit();
      return;
    }
    this.collapsedCards[cardKey] = !this.collapsedCards[cardKey];
  }

  toggleTeamInvite(): void {
    this.collapsedTeamInvite = !this.collapsedTeamInvite;
  }



  accessLinkForm = {
    role: 'check_in' as EventAccessRole,
    label: '',
    days: 7
  };

  accessLinkSections: Record<string, boolean> = {
    album: true,
    songs: true,
    dedications: true,
    pass: true,
    checkIn: true,
    dj: true,
    clientView: true,
    integrationApi: true
  };

  expandedAccessLinkId = '';
  updatingAccessLinkId = '';

  readonly guestPortalSectionDefs: Array<{ key: keyof ExternalAccessSections; label: string }> = [
    { key: 'album', label: 'Mis Fotos y Álbum' },
    { key: 'songs', label: 'Peticiones al DJ' },
    { key: 'dedications', label: 'Dedicatorias' },
    { key: 'pass', label: 'Pase QR y Mesa' }
  ];

  readonly guestOpsSectionDefs: Array<{ key: keyof ExternalAccessSections; label: string }> = [
    { key: 'checkIn', label: 'Check-in e Invitados' },
    { key: 'album', label: 'Fotografías y Álbum' },
    { key: 'dj', label: 'Cabina de DJ / Música' },
    { key: 'clientView', label: 'Resumen Anfitrión' },
    { key: 'integrationApi', label: 'API Integración' }
  ];

  constructor(
    private apiService: ApiService,
    private confirmDialogService: ConfirmDialogService,
    public planPermissions: PlanPermissionsService
  ) {}

  ngOnInit(): void {
    if (this.event && (this.event._id || this.event.id)) {
      this.loadTabData();
    }
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['focusSection'] && Object.prototype.hasOwnProperty.call(this.collapsedCards, this.focusSection)) {
      this.paymentPanel = 'history';
      this.paymentFilter = 'all';
      this.historyLimit = 6;
      if (this.focusSection==='plans' && this.eventIdValue && !changes['focusSection'].firstChange) this.reloadPayments();
      this.collapsedCards[this.focusSection] = false;
      this.visibleTokens = {};
      this.expandedAccessLinkId = '';
      this.editingMemberId = null;
      this.newLinkOpen = false;
      this.linkQuery = this.teamQuery = '';
      this.collapsedTeamInvite = true;
    }
    if (changes['event'] && !changes['event'].firstChange && (this.event?._id || this.event?.id)) {
      this.loadTabData();
    }
  }

  loadTabData(): void {
    const id = (this.event._id || this.event.id)!;
    this.coverFailed=false;
    this.invitationThumbFailed=false;
    this.invitations=[];
    this.invitationsReady=false;

    this.invitationsFailed=false;
    this.payments=[];
    this.loadingData = true;

    this.coverImageUrl = normalizeMediaUrl(this.event?.externalContent?.coverImageUrl || '');

    if (this.isOwner()) this.apiService.listInvitations().subscribe({
      next: res => {
        this.invitationsReady=true;
        this.invitations = (res.invitations || []).filter(i => {
          const invEvId = typeof i.event === 'string' ? i.event : (i.event?._id || i.event?.id);
          return invEvId === id;
        });
        const invWithCover = this.invitations.find(i => !!i.content?.coverImageUrl);
        if (invWithCover?.content?.coverImageUrl) {
          this.coverImageUrl = normalizeMediaUrl(invWithCover.content.coverImageUrl);
        } else if (!this.event?.externalContent?.coverImageUrl) {
          this.coverImageUrl = '';
        }
      },
      error: () => { this.invitationsFailed=true; }
    });

    this.membersState = this.linksState = 'loading';
    if (this.eventIdValue !== this.loadedAccessEvent) {
      this.loadedAccessEvent = this.eventIdValue;
      this.memberForm = {email:'', name:'', emailConsent:false, role:'staff', permissions:[]};
      this.linkQuery = this.teamQuery = '';
      this.teamFilter = 'all';
      this.linkFilter = 'active';
      this.eventMembers = [];
      this.eventAccessLinks = [];
    }
    this.visibleTokens = {};
    if (this.isOwner()) this.apiService.listEventMembers(id).subscribe({
      next: res => {
        if (id !== this.eventIdValue) return;
        this.membersState = 'ready';
        this.eventMembers = res.members || [];
        this.eventPermissions = res.permissions || [];
        this.rolePermissions = res.rolePermissions || {};
        if (!this.memberForm.permissions.length && this.collapsedTeamInvite) this.onMemberRoleChange();
      },
      error: () => { this.membersState = 'error'; }
    });

    if (this.isOwner()) this.apiService.listEventAccessLinks(id).subscribe({
      next: res => {
        if (id !== this.eventIdValue) return;
        this.eventAccessLinks = res.links || [];
        this.linksState = 'ready';
      },
      error: () => { this.linksState = 'error'; }
    });

    this.reloadPayments();
    this.apiService.listPlans().subscribe({
      next: res => { this.plans = res.plans?.length ? res.plans : this.planPermissions.getEventCommercialPlans(); },
      error: () => { this.plans = this.planPermissions.getEventCommercialPlans(); }
    });
  }

  get confirmedCount(): number { return Number(this.metrics.confirmed || 0); }
  get pendingCount(): number { return Number(this.metrics.pending || 0); }
  get declinedCount(): number { return Number(this.metrics.declined || 0); }
  get checkedInCount(): number { return Number(this.metrics.checkedIn || 0); }
  get totalSeats(): number { return Number(this.metrics.guests || 0); }
  get premiumActive(): boolean { return this.eventPlanActive || this.subscriptionActive; }
  isOwner(): boolean { return this.event?.access?.owner === true; }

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

  formatDate(dateStr?: string): string {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
    } catch {
      return dateStr;
    }
  }

  formatShortDate(dateStr?: string): string {
    if (!dateStr) return '';
    try {
      const d = new Date(dateStr);
      return d.toLocaleDateString('es-ES', { day: '2-digit', month: 'short', year: 'numeric' });
    } catch {
      return dateStr;
    }
  }

  formatEventFullDate(dateStr?: string): string {
    if (!dateStr) return '';
    try {
      const trimmed = dateStr.trim();
      let d: Date;
      if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
        const [y, m, day] = trimmed.split('-').map(Number);
        d = new Date(y, m - 1, day);
      } else {
        d = new Date(trimmed);
      }
      if (isNaN(d.getTime())) return dateStr;
      const dateFormatted = d.toLocaleDateString('es-ES', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric'
      });
      return dateFormatted.charAt(0).toUpperCase() + dateFormatted.slice(1);
    } catch {
      return dateStr;
    }
  }

  get eventTimeDisplay(): string {
    if (!this.event) return '';
    if (this.event.time && this.event.time.trim()) {
      return this.formatTime12h(this.event.time.trim());
    }
    if (this.event.date) {
      try {
        const d = new Date(this.event.date);
        if (!isNaN(d.getTime()) && (d.getHours() !== 0 || d.getMinutes() !== 0)) {
          return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', hour12: true });
        }
      } catch { }
    }
    return '';
  }

  formatTime12h(timeStr: string): string {
    if (/^\d{1,2}:\d{2}$/.test(timeStr)) {
      const [h, m] = timeStr.split(':').map(Number);
      const d = new Date();
      d.setHours(h, m, 0, 0);
      return d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', hour12: true });
    }
    return timeStr;
  }

  toDatetimeLocal(isoStr?: string): string {
    if (!isoStr) return '';
    try {
      const d = new Date(isoStr);
      if (isNaN(d.getTime())) return '';
      const pad = (n: number) => n.toString().padStart(2, '0');
      const yyyy = d.getFullYear();
      const mm = pad(d.getMonth() + 1);
      const dd = pad(d.getDate());
      const hh = pad(d.getHours());
      const min = pad(d.getMinutes());
      return `${yyyy}-${mm}-${dd}T${hh}:${min}`;
    } catch {
      return '';
    }
  }

  canEdit(): boolean {
    if (this.isOwner()) return true;
    return this.event?.access?.permissions?.includes('edit_event') || false;
  }

  openTimePicker(inputEl: HTMLInputElement): void {
    try {
      const el = inputEl as any;
      if (el && typeof el.showPicker === 'function') {
        el.showPicker();
      } else {
        inputEl?.focus();
      }
    } catch {
      inputEl?.focus();
    }
  }

  openEditDetails(): void {
    if (!this.event) return;
    let initialDate = '';
    let initialTime = this.event.time || '';
    if (this.event.date) {
      try {
        const d = new Date(this.event.date);
        if (!isNaN(d.getTime())) {
          const pad = (n: number) => n.toString().padStart(2, '0');
          initialDate = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
          if (!initialTime && (d.getHours() !== 0 || d.getMinutes() !== 0)) {
            initialTime = `${pad(d.getHours())}:${pad(d.getMinutes())}`;
          }
        }
      } catch { }
    }
    this.editDetailsForm = {
      title: this.event.title || '',
      type: (this.event.type as EventType) || 'otro',
      date: initialDate,
      time: initialTime,
      hosts: (this.event.hosts || []).join(', '),
      venueName: this.event.venue?.name || '',
      venueAddress: this.event.venue?.address || '',
      mode: (this.event.mode as EventMode) || 'invitation'
    };
    this.editingDetails = true;
    this.collapsedCards['details'] = false;
  }

  cancelEditDetails(): void {
    this.editingDetails = false;
  }

  saveEventDetails(): void {
    const id = (this.event._id || this.event.id)!;
    if (!id) return;
    if (!this.editDetailsForm.title.trim()) {
      this.showError('El título del evento es obligatorio');
      return;
    }

    this.savingDetails = true;
    const hostsArray = this.editDetailsForm.hosts
      ? this.editDetailsForm.hosts.split(',').map(h => h.trim()).filter(Boolean)
      : [];

    const timeValue = this.editDetailsForm.time ? this.editDetailsForm.time.trim() : undefined;

    const payload: any = {
      title: this.editDetailsForm.title.trim(),
      type: this.editDetailsForm.type,
      hosts: hostsArray,
      time: timeValue,
      venue: {
        ...(this.event.venue || {}),
        name: this.editDetailsForm.venueName.trim(),
        address: this.editDetailsForm.venueAddress.trim()
      },
      mode: this.editDetailsForm.mode
    };

    if (this.editDetailsForm.date) {
      const datePart = this.editDetailsForm.date.slice(0, 10);
      const [y, m, d] = datePart.split('-').map(Number);
      if (timeValue && /^\d{1,2}:\d{2}/.test(timeValue)) {
        const [hh, mm] = timeValue.split(':').map(Number);
        payload.date = new Date(y, m - 1, d, hh, mm, 0, 0).toISOString();
      } else {
        payload.date = new Date(y, m - 1, d, 0, 0, 0, 0).toISOString();
      }
    }

    this.apiService.updateEvent(id, payload).subscribe({
      next: res => {
        this.savingDetails = false;
        this.editingDetails = false;
        if (res.event) {
          this.event.title = res.event.title;
          this.event.type = res.event.type;
          this.event.hosts = res.event.hosts;
          this.event.date = res.event.date;
          this.event.time = res.event.time;
          this.event.venue = res.event.venue;
          this.event.mode = res.event.mode;
        }
        this.showSuccess('Detalles del evento actualizados correctamente');
        this.eventUpdated.emit();
      },
      error: err => {
        this.savingDetails = false;
        this.showError(err?.error?.message || 'Error al guardar los detalles del evento');
      }
    });
  }

  changeStatus(newStatus: string): void {
    const id = (this.event._id || this.event.id)!;
    if (!this.event || this.event.status === newStatus) return;
    this.saving = true;
    this.apiService.updateEvent(id, { status: newStatus as any }).subscribe({
      next: res => {
        this.event.status = res.event.status;
        this.saving = false;
        this.showSuccess('Estado del evento actualizado');
        this.eventUpdated.emit();
      },
      error: err => {
        this.showError(err?.error?.message || 'Error al cambiar estado');
        this.saving = false;
      }
    });
  }

  get hasActiveInvitation(): boolean {
    return !!(this.invitations && this.invitations.length > 0);
  }

  createInvitation(): void {
    if (this.invitations && this.invitations.length >= 3) {
      this.showError('Has alcanzado el límite máximo de 3 invitaciones para este evento.');
      return;
    }
    this.openInvitationWizard.emit();
  }

  deleteInvitation(inv: InvitationModel): void {
    const invId = inv._id || inv.id;
    if (!invId) return;
    this.confirmDialogService.confirm({
      title: 'Eliminar Invitación',
      message: `¿Estás seguro de eliminar "${inv.content?.headline || inv.slug}"?`,
      confirmText: 'Sí, eliminar',
      cancelText: 'Cancelar',
      type: 'danger'
    }).then(confirmed => {
      if (!confirmed) return;
      this.saving = true;
      this.apiService.deleteInvitation(invId).subscribe({
        next: () => {
          this.invitations = this.invitations.filter(i => (i._id || i.id) !== invId);
          this.saving = false;
          this.showSuccess('Invitación eliminada correctamente');
          this.eventUpdated.emit();
        },
        error: err => {
          this.showError(err?.error?.message || 'Error al borrar invitación');
          this.saving = false;
        }
      });
    });
  }

  paymentPanel: 'history' | 'offers' | 'extras' = 'history';
  paymentFilter = 'all';
  historyLimit = 6;

  get matchingTransactions(): PaymentModel[] {
    return this.eventTransactions.filter(p => this.paymentFilter==='all' || p.status===this.paymentFilter);
  }

  get planExpired(): boolean {
    return !!this.eventPlanExpiresAt && Date.parse(this.eventPlanExpiresAt) < Date.now();
  }

  definitionFor(key: PaymentPackage): PlanDefinition {
    return this.planPermissions.resolvePlanDefinition(this.plans.find(plan => plan.key===key) || key);
  }

  readonly offerKey = (_: number, plan: PlanDefinition) => plan.key;
  private readonly paymentNumber = new Intl.NumberFormat('es-MX', {minimumFractionDigits: 2, maximumFractionDigits: 2});

  paymentAmount(payment: PaymentModel): string {
    if (payment.amount == null || !Number.isFinite(payment.amount)) return 'Sin importe';
    return this.paymentNumber.format(payment.amount / 100) + ' ' + (payment.currency || 'MXN').toUpperCase();
  }

  get offers(): PlanDefinition[] {
    const codes: PaymentPackage[] = this.event.mode==='external_dashboard'
      ? ['external_dashboard_12m','experience'] : ['essential','signature','experience'];
    return codes.map(code => this.definitionFor(code));
  }

  getPlanPrice(key: PaymentPackage): string {
    const amount = this.definitionFor(key).amount;
    if (amount === 0) return 'Gratis';
    if (!Number.isFinite(amount) || amount < 0) return 'Precio no disponible';
    return '$' + (amount / 100).toLocaleString('es-MX',{maximumFractionDigits:2}) + ' MXN';
  }

  billingLabel(plan: PlanDefinition): string {
    if (plan.billingType==='free' || plan.amount===0) return 'Sin costo';
    if (plan.billingType==='subscription') {
      return plan.billingCycle==='yearly' ? 'Suscripción anual' : 'Suscripción mensual';
    }
    return plan.billingType==='one_time' ? 'Pago único' : '';
  }

  planValidity(plan: PlanDefinition): string {
    if (plan.durationMonths) return plan.durationMonths + (plan.durationMonths === 1 ? ' mes' : ' meses');
    if (plan.durationDays) return plan.durationDays + (plan.durationDays === 1 ? ' día' : ' días');
    return plan.limits.validity || 'Sin especificar';
  }

  openPlanner(): void {
    this.planPermissions.openUpgradeModal({
      currentPlan:this.currentPlan, eventId:this.eventIdValue, eventTitle:this.event.title, initialTab:'planner'
    });
  }

  get eventIdValue(): string {
    return (this.event?._id || this.event?.id || '') as string;
  }

  get maxCollaboratorsLimit(): number {
    return this.planPermissions.getNumericLimit(this.currentPlan, 'collaborators');
  }

  get maxExternalAccessLimit(): number {
    return this.planPermissions.getNumericLimit(this.currentPlan, 'external_access') || 1;
  }

  get maxIntegrationTokensLimit(): number {
    const resolved = this.planPermissions.resolvePlanDefinition(this.currentPlan || this.event?.plan, this.eventIdValue);
    return Number(resolved.limits?.maxIntegrationTokens ?? 0);
  }

  get activeIntegrationTokensCount(): number {
    const now = Date.now();
    return this.eventAccessLinks.filter(
      l => l.role === 'integration_api' && !l.revokedAt && (!l.expiresAt || new Date(l.expiresAt).getTime() > now)
    ).length;
  }

  hasPlanFeature(featureKey: string): boolean {
    return this.planPermissions.hasFeature(this.currentPlan, featureKey);
  }

  canUpgradeToPlan(targetKey: PaymentPackage): boolean {
    return this.planPermissions.canUpgradeTo(this.currentPlan, targetKey);
  }

  openUpgradePopup(featureKey?: string, featureLabel?: string): void {
    this.planPermissions.openUpgradeModal({
      featureKey,
      featureLabel,
      currentPlan: this.currentPlan,
      eventId: this.eventIdValue,
      eventTitle: this.event?.title
    });
  }

  openExtrasPopup(highlightAddonId?: string): void {
    this.planPermissions.openUpgradeModal({
      currentPlan: this.currentPlan,
      eventId: this.eventIdValue,
      eventTitle: this.event?.title,
      initialTab: 'extras',
      highlightAddonId
    });
  }

  isAddonIncluded(addon: VelisseAddon): boolean {
    return this.planPermissions.isAddonAlreadyIncluded(this.currentPlan, addon);
  }

  hasPendingPayment(planCode: string): boolean {
    const id = (this.event._id || this.event.id)!;
    return this.payments.some(p => {
      if ((p.package || (p as PaymentModel & {planKey?: string}).planKey) !== planCode || p.status !== 'pending') return false;
      const paymentEvent = this.paymentEventId(p.event);
      return paymentEvent === id || (String(planCode).startsWith('planner_') && !paymentEvent);
    });
  }

  checkoutPlan(planCode: PaymentPackage): void {
    const id = this.eventIdValue;
    if (planCode === 'free') return;
    if (!id || !this.isOwner() || this.paymentState!=='ready' || this.checkoutLoading ||
        this.hasPendingPayment(planCode) || !this.offers.some(offer => offer.key === planCode && Number.isFinite(offer.amount) && offer.amount >= 0) ||
        !this.canUpgradeToPlan(planCode)) return;
    if (this.demoPayments) {
      this.showSuccess('Simulación local: no se inició ningún cobro.');
      return;
    }
    this.checkoutLoading = planCode;
    this.apiService.createCheckout({ package: planCode, event: id }).subscribe({
      next: res => {
        this.checkoutLoading = '';
        if (res.checkoutUrl) {
          window.location.href = res.checkoutUrl;
          return;
        }
        if (res.message) {
          this.showSuccess(res.message);
        }
        this.loadTabData();
      },
      error: err => {
        this.checkoutLoading = '';
        this.showError(err?.error?.message || 'Error al iniciar checkout');
      }
    });
  }

  onMemberRoleChange(): void {
    this.memberForm.permissions = [...(this.rolePermissions[this.memberForm.role] || [])];
  }

  permissionLabel(perm: EventPermission): string {
    switch (perm) {
      case 'view_event': return 'Ver evento';
      case 'edit_event': return 'Editar evento';
      case 'view_metrics': return 'Ver métricas';
      case 'manage_guests': return 'Invitados';
      case 'manage_tables': return 'Mesas';
      case 'check_in': return 'Check-In';
      case 'review_album': return 'Álbum';
      case 'review_dedications': return 'Dedicatorias';
      case 'manage_songs': return 'DJ';
      case 'view_payments': return 'Pagos';
      default: return perm;
    }
  }

  memberRoleLabel(role: EventMemberRole): string {
    const found = this.memberRoles.find(r => r.value === role);
    return found ? found.label : role;
  }

  toggleMemberPermission(perm: EventPermission, checked: boolean): void {
    if (checked) {
      if (!this.memberForm.permissions.includes(perm)) {
        this.memberForm.permissions.push(perm);
      }
    } else {
      this.memberForm.permissions = this.memberForm.permissions.filter(p => p !== perm);
    }
  }

  createMember(): void {
    const id = (this.event._id || this.event.id)!;
    if (!this.hasPlanFeature('collaborators')) {
      this.openUpgradePopup('collaborators', 'Colaboradores internos');
      return;
    }
    if (this.activeMembersCount >= this.maxCollaboratorsLimit) {
      this.planPermissions.openUpgradeModal({
        featureKey: 'collaborators',
        featureLabel: 'Colaboradores internos',
        customMessage: `Tu plan ${this.currentPlan?.name || 'actual'} permite hasta ${this.maxCollaboratorsLimit} colaborador(es) interno(s). Cambia de plan para agregar más miembros.`,
        currentPlan: this.currentPlan,
        eventId: id,
        eventTitle: this.event?.title
      });
      return;
    }
    if (!this.memberForm.email.trim()) return;
    if (this.savingMember) return;
    this.savingMember = true;
    this.apiService.createEventMember(id, {
      email: this.memberForm.email.trim(),
      emailConsent: this.memberForm.emailConsent,
      name: this.memberForm.name.trim() || undefined,
      role: this.memberForm.role,
      permissions: this.memberForm.permissions
    }).subscribe({
      next: res => {
        this.savingMember = false;
        this.collapsedTeamInvite = true;
        this.teamQuery = '';
        this.teamFilter = 'all';
        this.eventMembers.unshift(res.member);
        this.memberForm.email = '';
        this.memberForm.emailConsent = false;
        this.memberForm.name = '';
        this.onMemberRoleChange();
        if (res.inviteEmailSent) {
          this.showSuccess('Miembro invitado y correo enviado correctamente');
        } else {
          this.showError(`Miembro creado, pero no se envio el correo: ${res.inviteEmailError || 'SMTP no configurado'}`);
        }
      },
      error: err => {
        this.savingMember = false;
        this.showError(err?.error?.message || 'Error al agregar miembro');
      }
    });
  }

  toggleEditPermissions(member: EventMemberModel): void {
    const mId = (member._id || member.id)!;
    if (this.editingMemberId === mId) {
      this.editingMemberId = null;
    } else {
      this.editingMemberId = mId;
    }
  }

  hasMemberPermission(member: EventMemberModel, perm: EventPermission): boolean {
    return Array.isArray(member.permissions) && member.permissions.includes(perm);
  }

  toggleExistingMemberPermission(member: EventMemberModel, perm: EventPermission, checked: boolean): void {
    if (this.permissionsBusy) return;
    const current = member.permissions || [];
    const permissions = checked ? [...new Set([...current, perm])] : current.filter(p => p !== perm);
    this.permissionsBusy = true;
    const id = (this.event._id || this.event.id)!;
    const mId = (member._id || member.id)!;
    this.apiService.updateEventMember(id, mId, { permissions }).subscribe({
      next: res => {
        this.permissionsBusy = false;
        member.permissions = res.member.permissions;
        this.showSuccess('Permisos actualizados');
      },
      error: err => {
        this.permissionsBusy = false;
        this.showError(err?.error?.message || 'Error al actualizar permisos');
      }
    });
  }

  updateMemberRole(member: EventMemberModel, newRole: EventMemberRole): void {
    const id = (this.event._id || this.event.id)!;
    const mId = (member._id || member.id)!;
    this.apiService.updateEventMember(id, mId, { role: newRole }).subscribe({
      next: res => {
        member.role = res.member.role;
        member.permissions = res.member.permissions;
        this.showSuccess('Rol actualizado correctamente');
      },
      error: err => {
        this.showError(err?.error?.message || 'Error al actualizar rol');
      }
    });
  }

  disableMember(member: EventMemberModel): void {
    const id = (this.event._id || this.event.id)!;
    const mId = (member._id || member.id)!;
    this.confirmDialogService.confirm({
      title: 'Desactivar Miembro',
      message: `¿Desactivar el acceso de ${member.name || member.email}?`,
      confirmText: 'Sí, desactivar',
      cancelText: 'Cancelar',
      type: 'danger'
    }).then(confirmed => {
      if (!confirmed) return;
      this.apiService.removeEventMember(id, mId).subscribe({
        next: () => {
          member.status = 'disabled';
          this.showSuccess('Miembro desactivado correctamente');
        },
        error: err => {
          this.showError(err?.error?.message || 'Error al desactivar miembro');
        }
      });
    });
  }

  hasConfigurableLinkSections(role?: EventAccessRole): boolean {
    return role === 'guest_portal' || role === 'guest_ops';
  }

  getSectionDefsForRole(role?: EventAccessRole): Array<{ key: keyof ExternalAccessSections; label: string }> {
    if (role === 'guest_portal') return this.guestPortalSectionDefs;
    if (role === 'guest_ops') return this.guestOpsSectionDefs;
    return [];
  }

  private getBaseSectionDefault(key: keyof ExternalAccessSections): boolean {
    const primaryInv = this.invitations.find(i => i.status === 'published') || this.invitations[0];
    const invSec = primaryInv?.content?.sectionSettings;
    const gp = this.event?.guestPortalSettings;

    if (key === 'album') {
      if (typeof gp?.albumEnabled === 'boolean') return gp.albumEnabled;
      if (typeof invSec?.guestAlbum === 'boolean') return invSec.guestAlbum;
      if (typeof primaryInv?.content?.privateAlbumEnabled === 'boolean') return primaryInv.content.privateAlbumEnabled;
      return true;
    }
    if (key === 'songs' || key === 'dj') {
      if (typeof gp?.songsEnabled === 'boolean') return gp.songsEnabled;
      if (typeof invSec?.songRequests === 'boolean') return invSec.songRequests;
      if (typeof primaryInv?.content?.songRequestSettings?.enabled === 'boolean') return primaryInv.content.songRequestSettings.enabled;
      return this.event?.externalContent?.songRequestSettings?.enabled !== false;
    }
    if (key === 'dedications') {
      if (typeof gp?.dedicationsEnabled === 'boolean') return gp.dedicationsEnabled;
      if (typeof invSec?.dedications === 'boolean') return invSec.dedications;
      if (typeof primaryInv?.content?.dedicationSettings?.enabled === 'boolean') return primaryInv.content.dedicationSettings.enabled;
      return this.event?.externalContent?.dedicationSettings?.enabled !== false;
    }
    if (key === 'pass') {
      if (typeof gp?.passEnabled === 'boolean') return gp.passEnabled;
      return true;
    }
    return true;
  }

  onAccessRoleChange(): void {
    const defs = this.getSectionDefsForRole(this.accessLinkForm.role);
    for (const def of defs) {
      this.accessLinkSections[def.key] = this.getBaseSectionDefault(def.key);
    }
  }

  isExistingLinkSectionActive(link: EventAccessLinkModel, key: keyof ExternalAccessSections): boolean {
    if (typeof link?.sections?.[key] === 'boolean') {
      return Boolean(link.sections[key]);
    }
    return this.getBaseSectionDefault(key);
  }

  getActiveExistingLinkSectionsCount(link: EventAccessLinkModel): number {
    return this.getSectionDefsForRole(link.role).filter(d => this.isExistingLinkSectionActive(link, d.key)).length;
  }

  toggleExistingLinkSectionsPanel(link: EventAccessLinkModel): void {
    const lId = link._id || link.id || '';
    if (!lId) return;
    this.expandedAccessLinkId = this.expandedAccessLinkId === lId ? '' : lId;
  }

  toggleExistingLinkSection(link: EventAccessLinkModel, key: keyof ExternalAccessSections, enabled: boolean): void {
    const id = (this.event._id || this.event.id)!;
    const lId = (link._id || link.id)!;
    if (!id || !lId) return;

    const defs = this.getSectionDefsForRole(link.role);
    const nextSections: ExternalAccessSections = {};
    for (const def of defs) {
      nextSections[def.key] = def.key === key ? enabled : this.isExistingLinkSectionActive(link, def.key);
    }

    this.updatingAccessLinkId = lId;
    this.apiService.updateEventAccessLink(id, lId, { sections: nextSections }).subscribe({
      next: ({ link: updated }) => {
        this.updatingAccessLinkId = '';
        link.sections = updated.sections;
        this.showSuccess(`Sección ${enabled ? 'activada' : 'desactivada'} en el acceso externo`);
      },
      error: err => {
        this.updatingAccessLinkId = '';
        this.showError(err?.error?.message || 'Error al actualizar secciones del enlace');
      }
    });
  }

  createAccessLink(): void {
    const id = (this.event._id || this.event.id)!;
    if (this.accessLinkForm.role === 'check_in' && !this.hasPlanFeature('qr_checkin')) {
      this.openUpgradePopup('qr_checkin', 'Check-in QR');
      return;
    }
    if (this.accessLinkForm.role === 'dj' && !this.hasPlanFeature('dj')) {
      this.openUpgradePopup('dj', 'Cabina DJ');
      return;
    }
    if (this.accessLinkForm.role === 'guest_portal' && !this.hasPlanFeature('external_portal')) {
      this.openUpgradePopup('external_portal', 'Portal externo');
      return;
    }
    if (this.accessLinkForm.role === 'integration_api' && !this.hasPlanFeature('integration_tokens')) {
      this.openUpgradePopup('integration_tokens', 'Tokens de integración');
      return;
    }
    if (this.accessLinkForm.role === 'integration_api' && this.activeIntegrationTokensCount >= this.maxIntegrationTokensLimit) {
      this.planPermissions.openUpgradeModal({
        featureKey: 'integration_tokens',
        featureLabel: 'Tokens de integración',
        customMessage: `Tu plan actual permite hasta ${this.maxIntegrationTokensLimit} token(s) de integración API activo(s). Sube a Signature o Experience para habilitar más tokens simultáneos.`,
        currentPlan: this.currentPlan,
        eventId: id,
        eventTitle: this.event?.title
      });
      return;
    }
    if (this.unrevokedCount >= this.maxExternalAccessLimit) {
      this.planPermissions.openUpgradeModal({
        featureKey: 'external_access',
        featureLabel: 'Accesos externos activos',
        customMessage: `Tu plan ${this.currentPlan?.name || 'actual'} permite hasta ${this.maxExternalAccessLimit} acceso(s) externo(s) sin revocar. Revoca un enlace que ya no uses o cambia de plan.`,
        currentPlan: this.currentPlan,
        eventId: id,
        eventTitle: this.event?.title
      });
      return;
    }
    let sectionsPayload: ExternalAccessSections | undefined;
    if (this.hasConfigurableLinkSections(this.accessLinkForm.role)) {
      sectionsPayload = {};
      for (const def of this.getSectionDefsForRole(this.accessLinkForm.role)) {
        sectionsPayload[def.key] = Boolean(this.accessLinkSections[def.key]);
      }
    }

    if (!Number.isInteger(this.accessLinkForm.days) || this.accessLinkForm.days < 1 || this.accessLinkForm.days > 90) {
      this.showError('Elige una vigencia de 1 a 90 días completos.');
      return;
    }
    if (this.savingLink) return;
    this.savingLink = true;
    this.apiService.createEventAccessLink(id, {
      role: this.accessLinkForm.role,
      label: this.accessLinkForm.label || undefined,
      days: this.accessLinkForm.days,
      ...(sectionsPayload ? { sections: sectionsPayload } : {})
    }).subscribe({
      next: res => {
        this.savingLink = false;
        this.newLinkOpen = false;
        this.linkQuery = '';
        this.linkFilter = 'active';
        this.eventAccessLinks.unshift(res.link);
        this.accessLinkForm.label = '';
        this.showSuccess('Enlace de acceso externo creado');
      },
      error: err => {
        this.savingLink = false;
        this.showError(err?.error?.message || 'Error al generar enlace');
      }
    });
  }

  async revokeAccessLink(link: EventAccessLinkModel): Promise<void> {
    if (link.revokedAt || !await this.confirmDialogService.confirm({
      title: 'Revocar acceso',
      message: 'El enlace de ' + (link.label || this.accessRoleLabel(link.role)) + ' dejará de funcionar. Para volver a compartirlo tendrás que crear otro.',
      confirmText: 'Revocar acceso', cancelText: 'Cancelar', type: 'danger'
    })) return;
    const id = (this.event._id || this.event.id)!;
    const lId = (link._id || link.id)!;
    this.apiService.revokeEventAccessLink(id, lId).subscribe({
      next: () => {
        link.revokedAt = new Date().toISOString();
        this.expandedAccessLinkId = '';
        delete this.visibleTokens[lId];
        this.showSuccess('Enlace revocado correctamente');
      },
      error: err => {
        this.showError(err?.error?.message || 'Error al revocar enlace');
      }
    });
  }

  getNewAccessUrl(link: EventAccessLinkModel): string {
    if (!link) return '';
    let url = link.url || `/new/external-access/${link._id || link.id}`;
    if (url.includes('/external-access/') && !url.includes('/new/external-access/')) {
      url = url.replace('/external-access/', '/new/external-access/');
    }
    try {
      const parsed = new URL(url, window.location.origin);
      return ['http:', 'https:'].includes(parsed.protocol) ? parsed.href : '';
    } catch {
      return '';
    }
  }

  copyAccessToken(link: EventAccessLinkModel): void {
    if (!link.accessToken || this.linkState(link) !== 'active') return;
    navigator.clipboard.writeText(link.accessToken).then(() => {
      this.showSuccess('Token de integracion copiado.');
    }).catch(() => {
      this.showError('No se pudo copiar el token.');
    });
  }

  copyInvitationLink(slug?: string): void {
    if (!slug) return;
    const fullUrl = `${window.location.origin}/new/i/${slug}`;
    navigator.clipboard.writeText(fullUrl).then(() => {
      this.showSuccess('Enlace de la invitación copiado al portapapeles');
    }).catch(() => {
      this.showError('No se pudo copiar el enlace');
    });
  }

  get activeMembersCount(): number {
    return this.eventMembers.filter(m => m.status !== 'disabled').length;
  }

  get disabledMembersCount(): number {
    return this.eventMembers.filter(m => m.status === 'disabled').length;
  }

  // Los vencidos dejan de dar acceso, pero mantienen su lugar hasta revocarse.
  get unrevokedCount(): number {
    return this.eventAccessLinks.filter(link => !link.revokedAt).length;
  }

  get activeLinksCount(): number {
    return this.eventAccessLinks.filter(link => this.linkState(link) === 'active').length;
  }

  get revokedLinksCount(): number {
    return this.eventAccessLinks.filter(l => l.revokedAt).length;
  }


  copyAccessLinkUrl(link: EventAccessLinkModel): void {
    const url = this.getNewAccessUrl(link);
    if (!url || this.linkState(link) !== 'active') {
      this.showError('Este enlace ya no está disponible.');
      return;
    }
    navigator.clipboard.writeText(url).then(() => {
      this.showSuccess('Enlace de acceso copiado al portapapeles');
    }).catch(() => {
      this.showError('No se pudo copiar el enlace');
    });
  }

  toggleTokenVisibility(linkId?: string): void {
    if (!linkId) return;
    this.visibleTokens[linkId] = !this.visibleTokens[linkId];
  }

  isTokenVisible(linkId?: string): boolean {
    if (!linkId) return false;
    return !!this.visibleTokens[linkId];
  }

  // --- GESTIÓN DE FOTO PRINCIPAL / PORTADA ---

  uploadCoverFiles(files: File[]): void {
    if (!files || !files.length) return;
    const file = files[0];
    const targetEventId = this.event?._id || this.event?.id;
    if (!file || !targetEventId) return;

    const validTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    if (!validTypes.includes(file.type) && !/\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name)) {
      this.showError('Formato no válido. Sube una imagen (JPG, PNG, WEBP, GIF).');
      return;
    }
    if (file.type === 'image/gif' && file.size > 5 * 1024 * 1024) {
      this.showError('El GIF animado no debe sobrepasar 5MB.');
      return;
    }
    if (file.size > 50 * 1024 * 1024) {
      this.showError('La imagen es demasiado grande (máximo 50MB antes de optimizar).');
      return;
    }

    this.uploadingCover = true;
    this.apiService.uploadOptimizedAsset(file, {
      folder: 'covers',
      event: targetEventId
    }).subscribe({
      next: upload => {
        const publicUrl = upload.publicUrl;
        this.coverImageUrl = publicUrl;
        this.saveCoverImage(publicUrl);
      },
      error: err => {
        this.showError(err?.error?.message || 'Error al subir el archivo de imagen.');
        this.uploadingCover = false;
      }
    });
  }

  uploadCoverImage(event: Event): void {
    const input = event.target as HTMLInputElement;
    const files = input.files ? Array.from(input.files) : [];
    if (files.length) {
      this.uploadCoverFiles(files);
      input.value = '';
    }
  }

  saveCoverImage(url: string, input?: HTMLInputElement): void {
    const targetEventId = (this.event?._id || this.event?.id)!;
    if (!targetEventId) return;

    this.uploadingCover = true;
    const extContent: any = { ...(this.event.externalContent || {}) };
    extContent.coverImageUrl = url;

    const invObservables = (this.invitations || []).map(inv => {
      const invId = (inv._id || inv.id)!;
      const updatedContent = JSON.parse(JSON.stringify(inv.content || {}));
      updatedContent.coverImageUrl = url;
      delete updatedContent.template;
      delete updatedContent._id;

      return this.apiService.updateInvitation(invId, { content: updatedContent }).pipe(
        tap(res => {
          if (res?.invitation?.content) {
            inv.content = res.invitation.content;
          } else if (inv.content) {
            inv.content.coverImageUrl = url;
          }
        }),
        catchError(err => {
          console.warn('Error al actualizar portada en invitación', invId, err);
          return of(null);
        })
      );
    });

    const updateEvent$ = this.apiService.updateEvent(targetEventId, { externalContent: extContent }).pipe(
      catchError(err => {
        console.warn('Error al actualizar portada en evento', targetEventId, err);
        return of(null);
      })
    );

    forkJoin([updateEvent$, ...invObservables]).subscribe({
      next: () => {
        this.coverImageUrl = normalizeMediaUrl(url);
        if (this.event) {
          this.event.externalContent = extContent;
        }
        (this.invitations || []).forEach(inv => {
          if (inv.content) {
            inv.content.coverImageUrl = url;
          }
        });
        this.uploadingCover = false;
        if (input) input.value = '';
        this.showSuccess(url ? '✨ ¡Foto principal guardada con éxito!' : '🗑️ Foto principal eliminada.');
        this.eventUpdated.emit();
      },
      error: () => {
        this.uploadingCover = false;
        if (input) input.value = '';
        this.showError('No se pudo guardar la foto principal.');
      }
    });
  }

  removeCoverImage(): void {
    this.confirmDialogService.confirm({
      title: 'Eliminar Foto Principal',
      message: '¿Estás seguro de que deseas eliminar la foto principal del evento?',
      confirmText: 'Sí, eliminar',
      cancelText: 'Cancelar',
      type: 'danger'
    }).then(confirmed => {
      if (confirmed) {
        this.saveCoverImage('');
      }
    });
  }
}
