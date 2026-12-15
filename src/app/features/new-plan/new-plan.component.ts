import { Component, ElementRef, HostListener, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { EventModel, PaymentModel, PaymentPackage, PlanDefinition, SubscriptionStatus } from '../../core/models';
import { DevPurchasedExtra, PlanPermissionsService } from '../../core/plan-permissions.service';
import { normalizeMediaUrl } from '../../core/utils/media-url';
import {
  VELISSE_COMMERCIAL_PROPOSAL,
  VelisseAddon,
  VelisseCommercialPlanSummary,
  VelisseConciergeOffer,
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
  toast: { type: 'success' | 'error'; title: string; text: string } | null = null;
  private toastTimer: ReturnType<typeof setTimeout> | null = null;
  checkoutLoading = '';
  plannerBillingCycle: 'monthly' | 'yearly' = 'monthly';
  pendingManualRequest: { name: string; price: number; unit?: string } | null = null;

  currentPlan?: PlanDefinition;
  subscriptionStatus: SubscriptionStatus = 'inactive';
  subscriptionActive = false;
  subscriptionCurrentPeriodEnd = '';
  payments: PaymentModel[] = [];

  userEvents: EventModel[] = [];
  selectedEventId = '';
  selectedEventPlanDefinition?: PlanDefinition;
  coverImageMap: Record<string, string> = {};
  coverImageErrors: Record<string, boolean> = {};
  eventDropdownOpen = false;

  readonly eventPlans: VelisseCommercialPlanSummary[] = VELISSE_COMMERCIAL_PROPOSAL.plans;
  readonly plannerPlans: VelissePlannerTier[] = VELISSE_COMMERCIAL_PROPOSAL.planner;
  readonly addons: VelisseAddon[] = VELISSE_COMMERCIAL_PROPOSAL.addons;
  readonly otherProducts: VelisseOtherProduct[] = VELISSE_COMMERCIAL_PROPOSAL.otherProducts;
  readonly concierge: VelisseConciergeOffer = VELISSE_COMMERCIAL_PROPOSAL.concierge;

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
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
  }

  showToast(type: 'success' | 'error', text: string, title?: string): void {
    if (this.toastTimer) {
      clearTimeout(this.toastTimer);
      this.toastTimer = null;
    }
    this.toast = {
      type,
      title: title || (type === 'success' ? 'Actualización completada' : 'Atención'),
      text
    };
    if (type === 'success') {
      this.message = text;
      this.error = '';
    } else {
      this.error = text;
      this.message = '';
    }
    if (!this.pendingManualRequest) {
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
              this.showToast('success', res.message || 'Pago confirmado y activado correctamente.', 'Pago confirmado');
              this.loadPaymentStatus();
              this.loadUserEvents();
            }
            this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
          },
          error: () => {
            this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
          }
        });
      } else if (paymentState === 'cancelled') {
        this.showToast('error', 'El pago en Stripe fue cancelado.', 'Pago cancelado');
        this.router.navigate([], { relativeTo: this.route, queryParams: {}, replaceUrl: true });
      }
    });
    this.route.fragment.subscribe(fragment => {
      if (fragment === 'extras') {
        setTimeout(() => {
          document.getElementById('extras')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }, 250);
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
    if (!this.selectedEventId) {
      this.selectedEventPlanDefinition = undefined;
      return;
    }
    this.api.getPaymentStatus(this.selectedEventId).subscribe({
      next: ({ eventPlanDefinition }) => {
        this.selectedEventPlanDefinition = eventPlanDefinition
          ? this.planPermissions.resolvePlanDefinition(eventPlanDefinition, this.selectedEventId)
          : undefined;
      },
      error: () => {
        this.selectedEventPlanDefinition = undefined;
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
      next: ({ planDefinition, payments, subscriptionStatus, subscriptionActive, subscriptionCurrentPeriodEnd, devPlanSwitchEnabled }) => {
        if (typeof devPlanSwitchEnabled === 'boolean') {
          this.planPermissions.devPlanSwitchEnabled = devPlanSwitchEnabled;
        }
        this.currentPlan = this.planPermissions.resolvePlanDefinition(planDefinition);
        this.subscriptionStatus = subscriptionStatus || 'inactive';
        this.subscriptionActive = Boolean(subscriptionActive);
        this.subscriptionCurrentPeriodEnd = subscriptionCurrentPeriodEnd || '';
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
      this.selectedEvent?.plan || this.currentPlan,
      addon,
      this.selectedEventId || undefined
    );
  }

  canBuyAddon(addon: VelisseAddon): boolean {
    return this.planPermissions.canPurchaseAddon(
      this.selectedEvent?.plan || this.currentPlan,
      addon,
      this.selectedEventId || undefined
    ).allowed;
  }

  addonDisabledReason(addon: VelisseAddon): string {
    return (
      this.planPermissions.canPurchaseAddon(
        this.selectedEvent?.plan || this.currentPlan,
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

  purchaseOtherProduct(product: VelisseOtherProduct): void {
    if (this.checkoutLoading) return;
    if (product.purchaseType === 'service') {
      if (this.planPermissions.hasConfiguredStripePrice(product.packageKey)) {
        this.startExtraCheckout(product.packageKey, product.name, product.price, product.unit, this.selectedEventId || undefined);
      } else {
        this.submitServiceRequest(product.packageKey, product.name, product.price, product.unit);
      }
      return;
    }
    if (product.requiresEvent && !this.selectedEventId) {
      this.showToast('error', `Selecciona un evento destino para adquirir «${product.name}».`);
      return;
    }
    if (
      product.packageKey === 'external_dashboard_12m' &&
      !this.planPermissions.shouldUseStripeCheckout('external_dashboard_12m') &&
      this.selectedEventId
    ) {
      this.checkoutLoading = product.packageKey;
      this.dismissToast();
      this.planPermissions.devSwitchPlan('external_dashboard_12m', { eventId: this.selectedEventId }).subscribe({
        next: res => {
          this.checkoutLoading = '';
          this.showToast('success', res.message || 'Dashboard externo activado para el evento seleccionado.');
          this.loadUserEvents();
          this.loadPaymentStatus();
        },
        error: err => {
          this.checkoutLoading = '';
          this.showToast('error', err?.error?.message || 'No se pudo activar el Dashboard externo.');
        }
      });
      return;
    }
    this.startExtraCheckout(
      product.packageKey,
      product.name,
      product.price,
      product.unit,
      this.selectedEventId || undefined
    );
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

  hasFeature(featureKey: string): boolean {
    return this.planPermissions.hasFeature(this.displayedPlan, featureKey);
  }

  formatAmount(payment: PaymentModel): string {
    return payment.amount ? `$${Math.round(payment.amount / 100).toLocaleString('es-MX')} ${payment.currency || 'MXN'}` : 'Sin monto';
  }

  paymentDate(payment: PaymentModel): string | undefined {
    return payment.paidAt || payment.createdAt;
  }

  get subscriptionEndDateLabel(): string {
    return this.subscriptionCurrentPeriodEnd
      ? new Date(this.subscriptionCurrentPeriodEnd).toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
      : '';
  }
}
