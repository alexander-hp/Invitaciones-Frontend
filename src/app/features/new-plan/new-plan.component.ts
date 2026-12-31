import { Component, ElementRef, HostListener, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { EventModel, PaymentModel, PaymentPackage, PlanDefinition, SubscriptionStatus } from '../../core/models';
import { DevPurchasedExtra, PlanPermissionsService } from '../../core/plan-permissions.service';
import { normalizeMediaUrl } from '../../core/utils/media-url';
import {
  VELISSE_COMMERCIAL_PROPOSAL,
  VELISSE_TABLE_FOOTNOTES,
  VelisseAddon,
  VelisseCommercialPlanSummary,
  VelisseConciergeOffer,
  VelisseFeatureGroup,
  VelisseOtherProduct,
  VelissePlannerTier
} from '../../core/velisse-plans.config';

@Component({
  selector: 'app-new-plan',
  templateUrl: './new-plan.component.html',
  styleUrls: ['./new-plan.component.css']
})
export class NewPlanComponent implements OnInit, OnDestroy {
  sidebarOpen = false;
  loading = true;
  error = '';
  message = '';
  toast: {
    type: 'success' | 'error';
    title: string;
    text: string;
    action?: { label: string; route: any[]; queryParams?: Record<string, string> };
  } | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  checkoutLoading = '';
  activeStoreTab: 'event' | 'planner' | 'extras' = 'event';
  extrasSubTab: 'addons' | 'standalone' | 'services' = 'addons';
  showPlanDetails = false;
  showComparisonTable = false;
  showHistory = false;
  plannerBillingCycle: 'monthly' | 'yearly' = 'monthly';
  pendingManualRequest: { name: string; price: number; unit?: string } | null = null;

  currentPlan?: PlanDefinition;
  subscriptionPlan = '';
  subscriptionStatus: SubscriptionStatus = 'inactive';
  subscriptionActive = false;
  subscriptionCurrentPeriodEnd = '';
  subscriptionCancelAtPeriodEnd = false;
  billingPortalAvailable = false;
  billingPortalLoading = false;
  eventPublicAvailability?: 'active' | 'expired' | 'unavailable';
  eventValidityEnd = '';
  plannerUsage: { activeUsed: number; activeLimit: number; monthUsed: number; monthLimit: number; planName?: string } | null = null;
  plannerSlotLoadingId = '';
  payments: PaymentModel[] = [];

  userEvents: EventModel[] = [];
  selectedEventId = '';
  selectedEventPlanDefinition?: PlanDefinition;
  private eventStatusRequest?: Subscription;
  eventStatusError = false;
  coverImageMap: Record<string, string> = {};
  coverImageErrors: Record<string, boolean> = {};
  eventDropdownOpen = false;

  readonly eventPlans: VelisseCommercialPlanSummary[] = VELISSE_COMMERCIAL_PROPOSAL.plans;
  readonly plannerPlans: VelissePlannerTier[] = VELISSE_COMMERCIAL_PROPOSAL.planner;
  readonly addons: VelisseAddon[] = VELISSE_COMMERCIAL_PROPOSAL.addons;
  readonly otherProducts: VelisseOtherProduct[] = VELISSE_COMMERCIAL_PROPOSAL.otherProducts;
  readonly concierge: VelisseConciergeOffer = VELISSE_COMMERCIAL_PROPOSAL.concierge;
  readonly featureGroups: VelisseFeatureGroup[] = VELISSE_COMMERCIAL_PROPOSAL.groups;
  readonly tableFootnotes: string[] = VELISSE_TABLE_FOOTNOTES;

  readonly planHighlights: Record<'free' | 'essential' | 'signature' | 'experience', string[]> = {
    free: [
      'Hasta 25 invitados y 20 fotos oficiales',
      'Álbum básico (20 fotos, 100 MB y carrusel)',
      'Plantillas estándar, premium y editor visual',
      'WhatsApp manual, CSV y 25 correos · 30 días en servidores'
    ],
    essential: [
      'Hasta 100 invitados, 50 fotos oficiales y 100 en álbum',
      'Mesas, croquis interactivo, Check-in QR y pases VIP',
      'Álbum completo (moderación ágil, cuadrícula, libro y en vivo)',
      'Orquestador (500 envíos) + 500 correos · 6 meses en servidores'
    ],
    signature: [
      'Hasta 300 invitados, 200 fotos oficiales y 750 (2 GB) en álbum',
      'Marca blanca (ocultar marca Velisse) + 2 generaciones IA',
      'Cabina DJ con YouTube, croquis multipiso y auditoría',
      '5 colaboradores, 2,000 envíos + soporte prioritario · 12 meses'
    ],
    experience: [
      'Hasta 1,000 invitados, 500 fotos oficiales y 2,500 (5 GB) en álbum',
      '5 generaciones con IA e historial de 100 versiones',
      '15 colaboradores internos, 30 accesos externos y API completa',
      '5,000 envíos automatizados + soporte prioritario · 12 meses'
    ]
  };

  constructor(
    private api: ApiService,
    private route: ActivatedRoute,
    private router: Router,
    private elRef: ElementRef,
    public auth: AuthService,
    public planPermissions: PlanPermissionsService
  ) {}

  @HostListener('document:click', ['$event'])
  onDocumentClick(event: MouseEvent): void {
    if (!this.eventDropdownOpen) return;
    const target = event.target as HTMLElement | null;
    if (!target || !target.closest('.np-switcher-wrap')) {
      this.eventDropdownOpen = false;
    }
  }

  ngOnDestroy(): void {
    this.eventStatusRequest?.unsubscribe();
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
  }

  showToast(
    type: 'success' | 'error',
    text: string,
    title?: string,
    action?: { label: string; route: any[]; queryParams?: Record<string, string> }
  ): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.toast = {
      type,
      title: title || (type === 'success' ? 'Actualización completada' : 'Atención'),
      text,
      action
    };
    if (type === 'success') {
      this.message = text;
      this.error = '';
    } else {
      this.error = text;
      this.message = '';
    }
    if (!this.pendingManualRequest && !action) {
      this.toastTimer = setTimeout(() => {
        this.dismissToast();
      }, 6500);
    }
  }

  dismissToast(): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.toast = null;
    this.message = '';
    this.error = '';
  }

  ngOnInit(): void {
    this.loadPaymentStatus();
    this.loadUserEvents();
    this.route.queryParamMap.subscribe(params => {
      const paymentState = params.get('payment');
      const sessionId = params.get('session_id') || undefined;
      if (paymentState === 'success') {
        this.api.confirmCheckoutSession(sessionId).subscribe({
          next: res => {
            if (res.confirmed) {
              let action: { label: string; route: any[]; queryParams?: Record<string, string> } | undefined;
              if (res.createdEventId && res.package === 'external_dashboard_12m') {
                action = {
                  label: 'Configurar Dashboard Externo →',
                  route: ['/new/events', res.createdEventId],
                  queryParams: { tab: 'integration' }
                };
              } else if (
                res.createdEventId &&
                (res.package === 'product_album_basic' || res.package === 'product_album_large')
              ) {
                action = {
                  label: 'Abrir Álbum y QR →',
                  route: ['/new/events', res.createdEventId],
                  queryParams: { tab: 'album' }
                };
              }
              if (res.package && String(res.package).startsWith('planner_')) {
                this.activeStoreTab = 'planner';
              }
              this.showToast(
                'success',
                res.message || 'Pago confirmado y activado correctamente.',
                'Pago confirmado',
                action
              );
              this.loadPaymentStatus();
              this.loadUserEvents(res.createdEventId || undefined);
            } else {
              this.showToast('error', 'Stripe aun no confirma tu pago. Recarga esta pagina para consultar nuevamente; no necesitas volver a pagar.', 'Pago pendiente');
              return;
            }
            this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
          },
          error: () => {
            this.showToast('error', 'No pudimos verificar el pago. Recarga esta pagina para volver a consultar.', 'Verificacion pendiente');
          }
        });
      } else if (paymentState === 'cancelled') {
        this.showToast('error', 'El pago en Stripe fue cancelado.', 'Pago cancelado');
        this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
      }
    });
    this.route.fragment.subscribe(fragment => {
      if (fragment === 'extras') {
        this.activeStoreTab = 'extras';
        setTimeout(() => {
          document.getElementById('velisse-store')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 200);
      } else if (fragment === 'planner') {
        this.activeStoreTab = 'planner';
      }
    });
  }

  loadUserEvents(preferredEventId?: string): void {
    this.api.listEvents().subscribe({
      next: ({ events }) => {
        this.userEvents = events || [];
        if (preferredEventId && this.userEvents.some(ev => (ev._id || ev.id) === preferredEventId)) {
          this.selectedEventId = preferredEventId;
        } else if (!this.selectedEventId && this.userEvents.length > 0) {
          const sortedByRank = [...this.userEvents].sort((a, b) => {
            const rankA = this.planPermissions.getTierRank(a.plan || 'free');
            const rankB = this.planPermissions.getTierRank(b.plan || 'free');
            return rankB - rankA;
          });
          this.selectedEventId = sortedByRank[0]._id || sortedByRank[0].id || '';
        }
        this.loadSelectedEventPlanStatus();
        this.loadInvitationsCoverMap();
      },
      error: () => {
        this.userEvents = [];
      }
    });
  }

  private loadInvitationsCoverMap(): void {
    this.api.listInvitations().subscribe({
      next: ({ invitations }) => {
        (invitations || []).forEach(inv => {
          const evId = typeof inv.event === 'string' ? inv.event : (inv.event?._id || inv.event?.id);
          const url = inv.content?.coverImageUrl;
          if (evId && url) {
            this.coverImageMap[String(evId).trim()] = url;
          }
        });
      },
      error: () => {}
    });
  }

  getCoverImage(ev?: EventModel): string {
    if (!ev) return '';
    const id = String(ev._id || ev.id || '').trim();
    if (this.coverImageErrors[id]) return '';
    if (this.coverImageMap[id]) return normalizeMediaUrl(this.coverImageMap[id]);
    const ext = ev.externalContent?.coverImageUrl || ev.externalContent?.heroImageUrl;
    if (ext) return normalizeMediaUrl(ext);
    return '';
  }

  onCoverImageError(ev?: EventModel): void {
    if (!ev) return;
    const id = String(ev._id || ev.id || '').trim();
    if (id) this.coverImageErrors[id] = true;
  }

  toggleEventDropdown(event: MouseEvent): void {
    event.stopPropagation();
    this.eventDropdownOpen = !this.eventDropdownOpen;
  }

  selectEvent(ev: EventModel): void {
    const id = ev._id || ev.id || '';
    if (!id) return;
    this.selectedEventId = id;
    this.eventDropdownOpen = false;
    this.onSelectedEventChange();
  }

  scrollToEventSelector(): void {
    document.getElementById('plan-event-selector')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    this.eventDropdownOpen = true;
  }

  formatEventDate(dateStr?: string): string {
    if (!dateStr) return '';
    const d = new Date(dateStr);
    if (Number.isNaN(d.getTime())) return '';
    return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' });
  }

  eventTypeLabel(type?: string): string {
    const map: Record<string, string> = {
      boda: 'Boda',
      xv: 'XV Años',
      cumpleanos: 'Cumpleaños',
      bautizo: 'Bautizo',
      graduacion: 'Graduación',
      corporativo: 'Corporativo',
      baby_shower: 'Baby Shower',
      otro: 'Evento'
    };
    return (type && map[type]) || 'Evento';
  }

  onSelectedEventChange(): void {
    this.loadSelectedEventPlanStatus();
  }

  private loadSelectedEventPlanStatus(): void {
    this.eventStatusRequest?.unsubscribe();
    this.selectedEventPlanDefinition = undefined;
    this.eventStatusError = false;
    this.eventPublicAvailability = undefined;
    this.eventValidityEnd = '';
    if (!this.selectedEventId) return;
    this.eventStatusRequest = this.api.getPaymentStatus(this.selectedEventId).subscribe({
      next: ({ eventPlanDefinition, eventPublicAvailability, eventPlanExpiresAt }) => {
        this.eventStatusError = !eventPlanDefinition;
        this.eventPublicAvailability = eventPublicAvailability;
        this.eventValidityEnd = eventPlanExpiresAt || '';
        this.selectedEventPlanDefinition = eventPlanDefinition
          ? this.planPermissions.resolvePlanDefinition(eventPlanDefinition, this.selectedEventId)
          : undefined;
      },
      error: () => {
        this.eventStatusError = true;
      }
    });
  }

  get selectedEvent(): EventModel | undefined {
    return this.userEvents.find(ev => (ev._id || ev.id) === this.selectedEventId);
  }

  get effectiveSelectedEventPlan(): PlanDefinition {
    if (this.selectedEventPlanDefinition) {
      return this.selectedEventPlanDefinition;
    }
    const accountPlan = this.planPermissions.resolvePlanDefinition(this.currentPlan, this.selectedEventId || undefined);
    const ev = this.selectedEvent;
    if (!ev?.plan) return accountPlan;
    const evPlan = this.planPermissions.resolvePlanDefinition(ev.plan, this.selectedEventId || undefined);
    return this.planPermissions.getTierRank(evPlan) >= this.planPermissions.getTierRank(accountPlan)
      ? evPlan
      : accountPlan;
  }

  get displayedPlan(): PlanDefinition {
    return this.effectiveSelectedEventPlan;
  }

  get activePlanEyebrow(): string {
    if (this.subscriptionActive) {
      return 'Plan Activo en tu Cuenta (Suscripción Planner)';
    }
    if (this.selectedEvent) {
      return `Plan Activo en tu Evento · ${this.selectedEvent.title}`;
    }
    return 'Plan Activo en tu Cuenta';
  }

  get activeDevExtras(): DevPurchasedExtra[] {
    return this.planPermissions.getDevPurchasedExtras(this.selectedEventId || undefined);
  }

  resetDevExtras(): void {
    this.planPermissions.clearDevPurchasedExtras(this.selectedEventId || undefined);
    this.showToast('success', 'Complementos de prueba reiniciados.');
  }

  loadPaymentStatus(): void {
    this.loading = true;
    this.error = '';
    this.api.getPaymentStatus().subscribe({
      next: ({ planDefinition, payments, subscriptionPlan, subscriptionStatus, subscriptionActive, subscriptionCurrentPeriodEnd, subscriptionCancelAtPeriodEnd, billingPortalAvailable, plannerUsage, devPlanSwitchEnabled, stripeCheckoutEnabled }) => {
        this.subscriptionCancelAtPeriodEnd = Boolean(subscriptionCancelAtPeriodEnd);
        this.billingPortalAvailable = Boolean(billingPortalAvailable);
        if (typeof devPlanSwitchEnabled === 'boolean') {
          this.planPermissions.devPlanSwitchEnabled = devPlanSwitchEnabled;
        }
        this.planPermissions.stripeCheckoutEnabled = stripeCheckoutEnabled;
        this.currentPlan = this.planPermissions.resolvePlanDefinition(planDefinition);
        this.subscriptionPlan = subscriptionPlan || '';
        this.subscriptionStatus = subscriptionStatus || 'inactive';
        this.subscriptionActive = Boolean(subscriptionActive);
        this.subscriptionCurrentPeriodEnd = subscriptionCurrentPeriodEnd || '';
        this.plannerUsage = plannerUsage || null;
        this.payments = payments;
        this.loading = false;
      },
      error: (err) => {
        this.error = err.error?.message || 'Error cargando estado de pago y límites de la cuenta';
        this.currentPlan = undefined;
        this.subscriptionStatus = 'inactive';
        this.subscriptionActive = false;
        this.subscriptionCurrentPeriodEnd = '';
        this.payments = [];
        this.loading = false;
      }
    });
  }

  openUpgradeComparison(initialTab: 'event' | 'planner' | 'extras' = 'event'): void {
    this.planPermissions.openUpgradeModal({
      currentPlan: this.effectiveSelectedEventPlan,
      eventId: this.selectedEventId || undefined,
      eventTitle: this.selectedEvent?.title,
      initialTab
    });
  }

  get isDevPlanSwitch(): boolean {
    return this.planPermissions.devPlanSwitchEnabled;
  }

  isCurrentEventPlan(planId: 'free' | 'essential' | 'signature' | 'experience'): boolean {
    return (
      this.planPermissions.normalizePlanKey(this.displayedPlan.key) ===
      this.planPermissions.normalizePlanKey(planId)
    );
  }

  canUpgradeSelectedEventTo(planId: 'free' | 'essential' | 'signature' | 'experience'): boolean {
    if (planId === 'free') return false;
    return this.planPermissions.canUpgradeTo(this.displayedPlan, planId);
  }

  canDowngradeSelectedEventTo(planId: 'free' | 'essential' | 'signature' | 'experience'): boolean {
    if (!this.isDevPlanSwitch) return false;
    if (this.isCurrentEventPlan(planId)) return false;
    return this.planPermissions.getTierRank(planId) < this.planPermissions.getTierRank(this.displayedPlan);
  }

  switchEventPlanForTest(planId: 'free' | 'essential' | 'signature' | 'experience'): void {
    if (this.checkoutLoading) return;
    this.checkoutLoading = planId;
    this.error = '';
    this.message = '';

    this.planPermissions.devSwitchPlan(planId, { eventId: this.selectedEventId || undefined }).subscribe({
      next: res => {
        this.checkoutLoading = '';
        this.showToast('success', res.message || `Plan cambiado a ${planId} (modo pruebas).`, 'Plan actualizado');
        this.loadPaymentStatus();
        this.loadUserEvents(this.selectedEventId || undefined);
      },
      error: err => {
        this.checkoutLoading = '';
        this.showToast('error', err?.error?.message || `No se pudo regresar al plan ${planId}.`);
      }
    });
  }

  purchaseEventPlan(planId: 'essential' | 'signature' | 'experience'): void {
    if (this.checkoutLoading) return;
    if (!this.selectedEventId) {
      this.showToast('error', 'Primero crea o selecciona un evento para activar este plan.');
      return;
    }

    this.checkoutLoading = planId;
    this.dismissToast();

    const req$ = this.planPermissions.shouldUseStripeCheckout(planId)
      ? this.planPermissions.startCheckout(planId, { eventId: this.selectedEventId })
      : this.planPermissions.devSwitchPlan(planId, { eventId: this.selectedEventId });

    req$.subscribe({
      next: res => {
        this.checkoutLoading = '';
        if (res.checkoutUrl) {
          window.location.href = res.checkoutUrl;
          return;
        }
        this.showToast('success', res.message || `Plan ${planId} activado correctamente.`, 'Plan activado');
        this.loadPaymentStatus();
        this.loadUserEvents(this.selectedEventId);
      },
      error: err => {
        this.checkoutLoading = '';
        this.showToast('error', err?.error?.message || `No se pudo iniciar el pago del plan ${planId}.`);
      }
    });
  }

  isAddonIncluded(addon: VelisseAddon): boolean {
    return this.planPermissions.isAddonAlreadyIncluded(
      this.effectiveSelectedEventPlan,
      addon,
      this.selectedEventId || undefined
    );
  }

  canBuyAddon(addon: VelisseAddon): boolean {
    if (!this.selectedEventId || !this.selectedEventPlanDefinition) return false;
    return this.planPermissions.canPurchaseAddon(
      this.effectiveSelectedEventPlan,
      addon,
      this.selectedEventId || undefined
    ).allowed;
  }

  addonDisabledReason(addon: VelisseAddon): string {
    return (
      this.planPermissions.canPurchaseAddon(
        this.effectiveSelectedEventPlan,
        addon,
        this.selectedEventId || undefined
      ).reason || ''
    );
  }

  purchaseAddon(addon: VelisseAddon): void {
    if (this.checkoutLoading || !this.canBuyAddon(addon)) return;
    if (!this.selectedEventId) {
      this.showToast('error', 'Primero crea o selecciona un evento para agregarle este complemento individual.');
      return;
    }
    this.startExtraCheckout(addon.packageKey, addon.name, addon.price, addon.unit, this.selectedEventId);
  }

  getOwnedStandaloneEvent(prod: VelisseOtherProduct): EventModel | undefined {
    if (prod.packageKey === 'external_dashboard_12m') {
      return this.userEvents.find(ev => ev.mode === 'external_dashboard' || ev.plan === 'external_dashboard_12m');
    }
    if (prod.id === 'album_basic' || prod.id === 'album_large') {
      return this.userEvents.find(ev => ev.mode === 'standalone_album');
    }
    return undefined;
  }

  getStandaloneActionLink(prod: VelisseOtherProduct): { label: string; route: any[]; queryParams?: Record<string, string> } | null {
    const owned = this.getOwnedStandaloneEvent(prod);
    const id = owned?._id || owned?.id;
    if (!id) return null;
    if (prod.packageKey === 'external_dashboard_12m') {
      return {
        label: 'Abrir Dashboard →',
        route: ['/new/events', id],
        queryParams: { tab: 'integration' }
      };
    }
    if (prod.id === 'album_basic' || prod.id === 'album_large') {
      return {
        label: 'Abrir Álbum →',
        route: ['/new/events', id],
        queryParams: { tab: 'album' }
      };
    }
    return null;
  }

  purchaseOtherProduct(product: VelisseOtherProduct): void {
    if (this.checkoutLoading) return;
    if (product.purchaseType === 'service') {
      if (this.planPermissions.hasConfiguredStripePrice(product.packageKey)) {
        this.startExtraCheckout(product.packageKey, product.name, product.price, product.unit, undefined);
      } else {
        this.submitServiceRequest(product.packageKey, product.name, product.price, product.unit);
      }
      return;
    }
    if (product.requiresEvent && !this.selectedEventId) {
      this.showToast('error', `Selecciona un evento destino para adquirir «${product.name}».`);
      return;
    }
    // Solo pasa eventId si el producto aplica a un evento existente (ej. Renovación anual).
    // Los productos independientes (Dashboard externo, Álbum independiente) crean su propio espacio al confirmarse el pago.
    const targetEventId = product.requiresEvent || this.canActivateSelectedSpace(product) ? (this.selectedEventId || undefined) : undefined;
    this.startExtraCheckout(
      product.packageKey,
      product.name,
      product.price,
      product.unit,
      targetEventId
    );
  }

  canActivateSelectedSpace(product: VelisseOtherProduct): boolean {
    const mode = this.selectedEvent?.mode;
    if (this.eventPublicAvailability !== 'expired') return false;
    return (mode === 'external_dashboard' && product.packageKey === 'external_dashboard_12m') ||
      (mode === 'standalone_album' && ['product_album_basic', 'product_album_large'].includes(product.packageKey));
  }

  requestConcierge(): void {
    if (this.checkoutLoading) return;
    if (this.planPermissions.hasConfiguredStripePrice(this.concierge.packageKey)) {
      this.startExtraCheckout(
        this.concierge.packageKey,
        this.concierge.name,
        this.concierge.price,
        this.concierge.unit,
        this.selectedEventId || undefined
      );
      return;
    }
    this.submitServiceRequest(this.concierge.packageKey, this.concierge.name, this.concierge.price, this.concierge.unit);
  }

  confirmPendingManualRequest(): void {
    if (!this.pendingManualRequest || this.checkoutLoading) return;
    const req = this.pendingManualRequest;
    this.pendingManualRequest = null;
    this.submitServiceRequest('service_concierge', req.name, req.price, req.unit);
  }

  private startExtraCheckout(
    pkg: Exclude<PaymentPackage, 'free'>,
    itemName: string,
    price: number,
    unit?: string,
    eventId?: string
  ): void {
    this.checkoutLoading = pkg;
    this.error = '';
    this.message = '';
    this.pendingManualRequest = null;

    const user = this.auth.currentUser;
    this.planPermissions.startStandaloneCheckout(pkg, {
      eventId,
      eventTitle: this.selectedEvent?.title,
      itemName,
      price,
      unit,
      userName: user?.name,
      userEmail: user?.email
    }).subscribe({
      next: res => {
        this.checkoutLoading = '';
        if (res.checkoutUrl) {
          window.location.href = res.checkoutUrl;
          return;
        }
        this.showToast('success', res.message || `«${itemName}» registrado correctamente.`);
        this.loadPaymentStatus();
      },
      error: err => {
        this.checkoutLoading = '';
        this.pendingManualRequest = { name: itemName, price, unit };
        this.showToast(
          'error',
          err?.error?.message ||
            `El checkout directo para «${itemName}» no está activo en este momento. Puedes solicitar su activación directa.`
        );
      }
    });
  }

  private submitServiceRequest(packageKey: Exclude<PaymentPackage, 'free'>, name: string, price: number, unit?: string): void {
    const key = `service_${name}`;
    this.checkoutLoading = key;
    this.dismissToast();

    const user = this.auth.currentUser;
    this.planPermissions.requestCatalogService({
      packageKey,
      itemName: name,
      price,
      unit,
      userName: user?.name,
      userEmail: user?.email,
      eventId: this.selectedEventId || undefined,
      eventTitle: this.selectedEvent?.title
    }).subscribe({
      next: res => {
        this.checkoutLoading = '';
        this.showToast(
          'success',
          res?.message ||
            `Solicitud de «${name}» enviada correctamente. Nuestro equipo te contactará a la brevedad.`,
          'Solicitud enviada'
        );
      },
      error: err => {
        this.checkoutLoading = '';
        this.showToast('error', err?.error?.message || `No fue posible enviar la solicitud de «${name}».`);
      }
    });
  }

  get activePlannerName(): string {
    if (!this.subscriptionActive) return '';
    const key = (this.subscriptionPlan || this.currentPlan?.key || '').toLowerCase();
    if (key.includes('pro')) return 'Planner Pro';
    if (key.includes('studio')) return 'Planner Studio';
    return 'Wedding Planner';
  }

  get activeEventsCount(): number {
    if (this.plannerUsage) return this.plannerUsage.activeUsed;
    return this.userEvents.filter(ev => ev.plannerCovered && ev.status !== 'archived').length;
  }

  get eventsCreatedThisMonthCount(): number {
    if (this.plannerUsage) return this.plannerUsage.monthUsed;
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth();
    return this.userEvents.filter(ev => {
      if (!ev.plannerCovered || !ev.plannerAssignedAt) return false;
      const d = new Date(ev.plannerAssignedAt);
      return d.getFullYear() === y && d.getMonth() === m;
    }).length;
  }

  get plannerEligibleEvents(): EventModel[] {
    return this.userEvents.filter(ev => (ev.mode || 'invitation') === 'invitation' && ev.status !== 'archived');
  }

  togglePlannerCoverage(ev: EventModel): void {
    const id = ev._id || ev.id;
    if (!id || this.plannerSlotLoadingId) return;
    const nextCovered = !ev.plannerCovered;
    this.plannerSlotLoadingId = id;
    this.api.updatePlannerSlot(id, nextCovered).subscribe({
      next: res => {
        this.plannerSlotLoadingId = '';
        ev.plannerCovered = Boolean(res.event?.plannerCovered);
        ev.plannerAssignedAt = res.event?.plannerAssignedAt;
        if (res.plannerUsage !== undefined) {
          this.plannerUsage = res.plannerUsage;
        }
        if (id === this.selectedEventId && res.eventPlanDefinition) {
          this.selectedEventPlanDefinition = this.planPermissions.resolvePlanDefinition(res.eventPlanDefinition, id);
        }
        this.showToast('success', res.message || 'Cupo Planner actualizado correctamente.', 'Cupos Planner');
      },
      error: err => {
        this.plannerSlotLoadingId = '';
        this.showToast('error', err?.error?.message || 'No se pudo actualizar el cupo Planner para este evento.');
      }
    });
  }

  isActivePlannerTier(tier: VelissePlannerTier): boolean {
    if (!this.subscriptionActive) return false;
    const key = (this.subscriptionPlan || this.currentPlan?.key || '').toLowerCase();
    if (tier.id === 'studio') return key.includes('planner_studio');
    if (tier.id === 'pro') return key.includes('planner_pro');
    return false;
  }

  isExactActivePlannerCycle(tier: VelissePlannerTier): boolean {
    if (!this.subscriptionActive) return false;
    const targetPkg = this.plannerBillingCycle === 'yearly' ? tier.yearlyPackage : tier.monthlyPackage;
    return (this.subscriptionPlan || this.currentPlan?.key || '').toLowerCase() === targetPkg;
  }

  deactivatePlannerForTest(): void {
    if (this.checkoutLoading) return;
    this.checkoutLoading = 'deactivate_planner';
    this.dismissToast();
    this.planPermissions.devSwitchPlan('free', { eventId: this.selectedEventId || undefined }).subscribe({
      next: res => {
        this.checkoutLoading = '';
        this.showToast('success', res.message || 'Suscripción Planner desactivada (modo pruebas).', 'Planner desactivado');
        this.loadPaymentStatus();
        this.loadUserEvents(this.selectedEventId || undefined);
      },
      error: err => {
        this.checkoutLoading = '';
        this.showToast('error', err?.error?.message || 'No se pudo desactivar la suscripción Planner.');
      }
    });
  }

  subscribePlanner(tier: VelissePlannerTier): void {
    const pkg = (this.plannerBillingCycle === 'yearly' ? tier.yearlyPackage : tier.monthlyPackage) as Exclude<PaymentPackage, 'free'>;
    this.checkoutLoading = pkg;
    this.dismissToast();
    const req$ = this.planPermissions.shouldUseStripeCheckout(pkg)
      ? this.planPermissions.startCheckout(pkg, { billingCycle: this.plannerBillingCycle })
      : this.planPermissions.devSwitchPlan(pkg, { billingCycle: this.plannerBillingCycle });
    req$.subscribe({
      next: res => {
        this.checkoutLoading = '';
        if (res.checkoutUrl) {
          window.location.href = res.checkoutUrl;
          return;
        }
        this.showToast('success', res.message || 'Suscripción registrada correctamente.', 'Suscripción activa');
        this.loadPaymentStatus();
      },
      error: err => {
        this.checkoutLoading = '';
        this.showToast('error', err?.error?.message || 'No se pudo iniciar la suscripción.');
      }
    });
  }

  get standaloneProducts(): VelisseOtherProduct[] {
    return this.otherProducts.filter(p => p.purchaseType === 'checkout');
  }

  get professionalServices(): VelisseOtherProduct[] {
    return this.otherProducts.filter(p => p.purchaseType === 'service');
  }

  selectStoreTab(tab: 'event' | 'planner' | 'extras', subTab?: 'addons' | 'standalone' | 'services'): void {
    this.activeStoreTab = tab;
    if (subTab) {
      this.extrasSubTab = subTab;
    }
  }

  openHistorySection(): void {
    this.showHistory = true;
    setTimeout(() => {
      document.getElementById('plan-history')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  }

  formatFeatureCell(val: boolean | number | string): string {
    if (val === true) return 'Incluido';
    if (val === false) return '—';
    return String(val);
  }

  isFeatureTruthy(val: boolean | number | string): boolean {
    if (typeof val === 'boolean') return val;
    if (typeof val === 'number') return val > 0;
    const s = String(val).trim().toLowerCase();
    return Boolean(s && s !== '0' && s !== 'no' && s !== '—' && s !== '-');
  }

  formatPackageName(pkg?: string): string {
    const map: Record<string, string> = {
      essential: 'Velisse Essential',
      signature: 'Velisse Signature',
      experience: 'Velisse Experience',
      planner_studio_monthly: 'Planner Studio (Mensual)',
      planner_studio_yearly: 'Planner Studio (Anual)',
      planner_pro_monthly: 'Planner Pro (Mensual)',
      planner_pro_yearly: 'Planner Pro (Anual)',
      external_dashboard_12m: 'Dashboard Externo',
      product_album_basic: 'Álbum Independiente Básico',
      product_album_large: 'Álbum Independiente (2,000 fotos)',
      product_renewal: 'Renovación Anual',
      addon_white_label: 'Ocultar marca Velisse',
      addon_extra_guests: '+100 invitados adicionales',
      addon_extra_photos: '+1,000 fotografías adicionales',
      addon_dj: 'Cabina DJ',
      addon_premium_template: 'Plantilla premium',
      addon_extra_collaborators: '+5 colaboradores adicionales',
      addon_extension: 'Extensión de vigencia 6 meses',
      service_assistance: 'Configuración asistida (30 min)',
      service_custom_design: 'Diseño profesional desde cero',
      service_concierge: 'Velisse Concierge'
    };
    return (pkg && map[pkg]) || pkg || 'Pago Velisse';
  }

  hasFeature(featureKey: string): boolean {
    return this.planPermissions.hasFeature(this.displayedPlan, featureKey);
  }

  formatAmount(payment: PaymentModel, cents = payment.amount): string {
    if (cents == null) return 'Sin monto';
    const value = (cents / 100).toLocaleString('es-MX', { minimumFractionDigits: cents % 100 ? 2 : 0 });
    return `$${value} ${(payment.currency || 'MXN').toUpperCase()}`;
  }

  paymentLabel(payment: PaymentModel): string {
    switch (payment.reconciliation?.state) {
      case 'partial_review': return 'Devolución parcial';
      case 'full_review': return 'Devolución total';
      case 'dispute_review': return 'Disputa';
      case 'revoking': return 'Procesando devolución';
    }
    return { paid: 'Pagado', pending: 'Pendiente', failed: 'Fallido', refunded: 'Reembolsado' }[payment.status];
  }

  needsReview(payment: PaymentModel): boolean {
    return !!payment.reconciliation?.state?.endsWith('_review');
  }

  paymentDate(payment: PaymentModel): string | undefined {
    return payment.paidAt || payment.createdAt;
  }

  get subscriptionEndDateLabel(): string {
    return this.subscriptionCurrentPeriodEnd
      ? new Date(this.subscriptionCurrentPeriodEnd).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
      : '';
  }

  manageBilling(): void {
    if (this.billingPortalLoading) return;
    this.billingPortalLoading = true;
    this.api.openBillingPortal().subscribe({
      next: ({ url }) => { this.billingPortalLoading = false; window.location.href = url; },
      error: err => {
        this.billingPortalLoading = false;
        this.showToast('error', err.error?.message || 'No se pudo abrir la gestion de suscripcion.');
      }
    });
  }
}
