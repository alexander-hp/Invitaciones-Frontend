import { Component, HostListener, OnDestroy, OnInit } from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';
import { AuthService } from '../../../core/auth.service';
import { PaymentPackage, PlanDefinition } from '../../../core/models';
import {
  FeaturePermissionMeta,
  DevPurchasedExtra,
  PlanPermissionsService,
  UpgradeModalOptions
} from '../../../core/plan-permissions.service';
import {
  VELISSE_COMMERCIAL_PROPOSAL,
  VELISSE_TABLE_FOOTNOTES,
  VelisseAddon,
  VelisseCommercialPlanSummary,
  VelisseConciergeOffer,
  VelisseFeatureGroup,
  VelisseOtherProduct,
  VelissePlannerTier
} from '../../../core/velisse-plans.config';

@Component({
  selector: 'app-plan-upgrade-modal',
  templateUrl: './plan-upgrade-modal.component.html',
  styleUrls: ['./plan-upgrade-modal.component.css']
})
export class PlanUpgradeModalComponent implements OnInit, OnDestroy {
  isOpen = false;
  options: UpgradeModalOptions = {};
  activeTab: 'event' | 'planner' | 'extras' = 'event';
  billingCycle: 'monthly' | 'yearly' = 'monthly';
  showFullComparison = false;
  checkoutLoading: string = '';
  feedbackMessage = '';
  feedbackError = '';
  pendingManualRequest: { name: string; price: number; unit?: string } | null = null;

  readonly eventPlans: VelisseCommercialPlanSummary[] = VELISSE_COMMERCIAL_PROPOSAL.plans;
  readonly plannerTiers: VelissePlannerTier[] = VELISSE_COMMERCIAL_PROPOSAL.planner;
  readonly featureGroups: VelisseFeatureGroup[] = VELISSE_COMMERCIAL_PROPOSAL.groups;
  readonly addons: VelisseAddon[] = VELISSE_COMMERCIAL_PROPOSAL.addons;
  readonly otherProducts: VelisseOtherProduct[] = VELISSE_COMMERCIAL_PROPOSAL.otherProducts;
  readonly concierge: VelisseConciergeOffer = VELISSE_COMMERCIAL_PROPOSAL.concierge;
  readonly tableFootnotes: string[] = VELISSE_TABLE_FOOTNOTES;

  private sub?: Subscription;

  readonly planHighlights: Record<string, string[]> = {
    free: [
      'Hasta 25 invitados y 20 fotos oficiales',
      'Todas las plantillas estándar, premium y editor visual',
      'Música de fondo, importar/exportar CSV y WhatsApp manual',
      'Vigencia de 30 días'
    ],
    essential: [
      'Hasta 100 invitados, 50 fotos oficiales y 100 fotos en álbum',
      'Gestión de mesas, croquis interactivo, Check-in QR y pases VIP',
      'Acceso privado con NIP, autorregistro, álbum colectivo y dedicatorias',
      'Orquestador de mensajería (500 envíos) + 500 correos · Vigencia 6 meses'
    ],
    signature: [
      'Hasta 300 invitados, 200 fotos oficiales y 750 fotos (2 GB) en álbum',
      'Marca blanca (ocultar marca Velisse) + 2 generaciones con IA',
      'Cabina DJ, peticiones musicales con YouTube y croquis multinivel',
      '5 colaboradores, bitácora de auditoría y 2,000 envíos · Vigencia 12 meses'
    ],
    experience: [
      'Hasta 1,000 invitados, 500 fotos oficiales y 2,500 fotos (5 GB) en álbum',
      '5 generaciones de diseño con IA y 100 versiones en historial',
      '15 colaboradores internos, 30 accesos externos y tokens API completos',
      '5,000 envíos automatizados + soporte prioritario · Vigencia 12 meses'
    ]
  };

  constructor(
    public planPermissions: PlanPermissionsService,
    private auth: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.sub = this.planPermissions.modalState$.subscribe(state => {
      this.isOpen = state.isOpen;
      this.options = state.options || {};
      this.activeTab = state.options?.initialTab || 'event';
      this.checkoutLoading = '';
      this.feedbackMessage = '';
      this.feedbackError = '';
      this.pendingManualRequest = null;
      if (!state.isOpen) {
        this.showFullComparison = false;
      }
    });
  }

  ngOnDestroy(): void {
    this.sub?.unsubscribe();
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    if (this.isOpen && !this.checkoutLoading) {
      this.close();
    }
  }

  get resolvedCurrentPlan(): PlanDefinition {
    return this.planPermissions.resolvePlanDefinition(this.options.currentPlan, this.options.eventId);
  }

  get featureMeta(): FeaturePermissionMeta | null {
    if (!this.options.featureKey) return null;
    return this.planPermissions.getFeatureMeta(this.options.featureKey);
  }

  get displayFeatureLabel(): string {
    return this.options.featureLabel || this.featureMeta?.label || 'Función avanzada';
  }

  get matchingAddon(): VelisseAddon | null {
    const found = this.planPermissions.getMatchingAddon(this.options.featureKey);
    if (!found || !this.canBuyAddon(found)) return null;
    return found;
  }

  get activeDevExtras(): DevPurchasedExtra[] {
    return this.planPermissions.getDevPurchasedExtras(this.options.eventId);
  }

  isAddonIncluded(addon: VelisseAddon): boolean {
    return this.planPermissions.isAddonAlreadyIncluded(this.options.currentPlan, addon, this.options.eventId);
  }

  canBuyAddon(addon: VelisseAddon): boolean {
    return this.planPermissions.canPurchaseAddon(this.options.currentPlan, addon, this.options.eventId).allowed;
  }

  addonDisabledReason(addon: VelisseAddon): string {
    return this.planPermissions.canPurchaseAddon(this.options.currentPlan, addon, this.options.eventId).reason || '';
  }

  resetDevExtras(): void {
    this.planPermissions.clearDevPurchasedExtras(this.options.eventId);
    this.feedbackMessage = 'Extras de prueba reiniciados para este contexto.';
  }

  isAddonHighlighted(addon: VelisseAddon): boolean {
    return this.options.highlightAddonId === addon.id || this.matchingAddon?.id === addon.id;
  }

  get recommendedPlanId(): string {
    const minKey = this.featureMeta?.minPlanKey;
    const currentRank = this.planPermissions.getTierRank(this.resolvedCurrentPlan);
    if (minKey && this.planPermissions.getTierRank(minKey) > currentRank) {
      return minKey;
    }
    if (currentRank < 1) return 'signature';
    if (currentRank < 2) return 'signature';
    if (currentRank < 3) return 'experience';
    return 'experience';
  }

  get isDevPlanSwitch(): boolean {
    return this.planPermissions.devPlanSwitchEnabled;
  }

  isCurrentPlan(planId: string): boolean {
    return this.planPermissions.normalizePlanKey(this.resolvedCurrentPlan.key) === this.planPermissions.normalizePlanKey(planId);
  }

  canSelectEventPlan(planId: 'free' | 'essential' | 'signature' | 'experience'): boolean {
    if (this.isDevPlanSwitch) {
      return !this.isCurrentPlan(planId);
    }
    if (planId === 'free') return false;
    return this.planPermissions.canUpgradeTo(this.resolvedCurrentPlan, planId);
  }

  canSelectPlannerTier(tier: VelissePlannerTier): boolean {
    const pkg = this.billingCycle === 'yearly' ? tier.yearlyPackage : tier.monthlyPackage;
    if (this.isCurrentPlan(pkg)) return false;
    if (this.isDevPlanSwitch) return true;
    return this.planPermissions.getTierRank(pkg) >= this.planPermissions.getTierRank(this.resolvedCurrentPlan);
  }

  featureValueForPlan(planId: 'free' | 'essential' | 'signature' | 'experience'): string | null {
    const meta = this.featureMeta;
    if (!meta) return null;
    return this.planPermissions.formatFeatureValue(meta.valuesByPlan[planId]);
  }

  isFeatureIncludedInPlan(planId: 'free' | 'essential' | 'signature' | 'experience'): boolean {
    const meta = this.featureMeta;
    if (!meta) return planId !== 'free';
    return this.planPermissions.isValueTruthyForFeature(meta.valuesByPlan[planId]);
  }

  isDowngradeEventPlan(planId: 'free' | 'essential' | 'signature' | 'experience'): boolean {
    if (!this.isDevPlanSwitch || this.isCurrentPlan(planId)) return false;
    return this.planPermissions.getTierRank(planId) < this.planPermissions.getTierRank(this.resolvedCurrentPlan);
  }

  selectEventPlan(planId: 'free' | 'essential' | 'signature' | 'experience'): void {
    if (this.checkoutLoading) return;
    if (planId === 'free' || this.isDowngradeEventPlan(planId)) {
      if (this.isDevPlanSwitch) this.executeDevSwitch(planId);
      return;
    }
    if (!this.planPermissions.shouldUseStripeCheckout(planId)) {
      this.executeDevSwitch(planId);
      return;
    }
    if (!this.options.eventId && !this.options.invitationId) {
      this.close();
      this.router.navigate(['/new/events']);
      return;
    }
    this.executeCheckout(planId);
  }

  selectPlannerTier(tier: VelissePlannerTier): void {
    if (this.checkoutLoading) return;
    const pkg = (this.billingCycle === 'yearly' ? tier.yearlyPackage : tier.monthlyPackage) as Exclude<PaymentPackage, 'free'>;
    if (!this.planPermissions.shouldUseStripeCheckout(pkg)) {
      this.executeDevSwitch(pkg, this.billingCycle);
      return;
    }
    this.executeCheckout(pkg, this.billingCycle);
  }

  openMatchingAddon(): void {
    this.activeTab = 'extras';
  }

  purchaseAddon(addon: VelisseAddon): void {
    if (this.checkoutLoading || !this.canBuyAddon(addon)) return;
    if (!this.options.eventId && !this.options.invitationId) {
      this.close();
      this.router.navigate(['/new/plan'], { fragment: 'extras' });
      return;
    }
    this.executeStandaloneCheckout(addon.packageKey, addon.name, addon.price, addon.unit);
  }

  purchaseOtherProduct(product: VelisseOtherProduct): void {
    if (this.checkoutLoading) return;
    if (product.purchaseType === 'service') {
      if (this.planPermissions.hasConfiguredStripePrice(product.packageKey)) {
        this.executeStandaloneCheckout(product.packageKey, product.name, product.price, product.unit);
      } else {
        this.submitServiceRequest(product.packageKey, product.name, product.price, product.unit);
      }
      return;
    }
    if (product.requiresEvent && !this.options.eventId && !this.options.invitationId) {
      this.close();
      this.router.navigate(['/new/plan'], { fragment: 'extras' });
      return;
    }
    if (product.packageKey === 'external_dashboard_12m' && !this.planPermissions.shouldUseStripeCheckout('external_dashboard_12m')) {
      this.executeDevSwitch('external_dashboard_12m');
      return;
    }
    this.executeStandaloneCheckout(
      product.packageKey,
      product.name,
      product.price,
      product.unit,
      Boolean(product.requiresEvent)
    );
  }

  requestConcierge(): void {
    if (this.checkoutLoading) return;
    if (this.planPermissions.hasConfiguredStripePrice(this.concierge.packageKey)) {
      this.executeStandaloneCheckout(this.concierge.packageKey, this.concierge.name, this.concierge.price, this.concierge.unit, false);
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

  private executeStandaloneCheckout(
    pkg: Exclude<PaymentPackage, 'free'>,
    itemName: string,
    price: number,
    unit?: string,
    attachEvent = true
  ): void {
    this.checkoutLoading = pkg;
    this.feedbackError = '';
    this.feedbackMessage = '';
    this.pendingManualRequest = null;

    const user = this.auth.currentUser;
    this.planPermissions.startStandaloneCheckout(pkg, {
      eventId: attachEvent ? this.options.eventId : undefined,
      eventTitle: attachEvent ? this.options.eventTitle : undefined,
      invitationId: attachEvent ? this.options.invitationId : undefined,
      itemName,
      price,
      unit,
      userName: user?.name,
      userEmail: user?.email
    }).subscribe({
      next: res => {
        this.checkoutLoading = '';
        if (this.options.onCheckoutSuccess) {
          this.options.onCheckoutSuccess(res, pkg);
        }
        this.planPermissions.notifyCheckoutCompleted(pkg, this.options.eventId);
        if (res.checkoutUrl) {
          window.location.href = res.checkoutUrl;
          return;
        }
        this.feedbackMessage = res.message || `«${itemName}» registrado correctamente.`;
      },
      error: err => {
        this.checkoutLoading = '';
        this.pendingManualRequest = { name: itemName, price, unit };
        this.feedbackError =
          err?.error?.message ||
          `El pago directo para «${itemName}» no está disponible en este momento. Puedes solicitar su activación inmediata.`;
      }
    });
  }

  private submitServiceRequest(packageKey: Exclude<PaymentPackage, 'free'>, name: string, price: number, unit?: string): void {
    const loadingKey = `service_${name}`;
    this.checkoutLoading = loadingKey;
    this.feedbackError = '';
    this.feedbackMessage = '';

    const user = this.auth.currentUser;
    this.planPermissions.requestCatalogService({
      packageKey,
      itemName: name,
      price,
      unit,
      userName: user?.name,
      userEmail: user?.email,
      eventId: this.options.eventId,
      eventTitle: this.options.eventTitle
    }).subscribe({
      next: res => {
        this.checkoutLoading = '';
        this.feedbackMessage =
          res?.message || `Solicitud de «${name}» enviada. Nuestro equipo te contactará para activarlo.`;
      },
      error: err => {
        this.checkoutLoading = '';
        this.feedbackError = err?.error?.message || `No se pudo registrar la solicitud de «${name}».`;
      }
    });
  }

  private executeDevSwitch(pkg: PaymentPackage, cycle?: 'monthly' | 'yearly'): void {
    this.checkoutLoading = pkg;
    this.feedbackError = '';
    this.feedbackMessage = '';

    this.planPermissions.devSwitchPlan(pkg, {
      eventId: this.options.eventId,
      invitationId: this.options.invitationId,
      billingCycle: cycle
    }).subscribe({
      next: res => {
        this.checkoutLoading = '';
        if (res.eventPlanDefinition || res.planDefinition) {
          this.options = {
            ...this.options,
            currentPlan: res.eventPlanDefinition || res.planDefinition
          };
        }
        if (this.options.onCheckoutSuccess) {
          this.options.onCheckoutSuccess(res, pkg);
        }
        this.planPermissions.notifyCheckoutCompleted(pkg, this.options.eventId);
        this.feedbackMessage = `${res.message || 'Plan cambiado en modo pruebas.'} Actualizando vista...`;
        setTimeout(() => {
          this.close();
          window.location.reload();
        }, 450);
      },
      error: err => {
        this.checkoutLoading = '';
        this.feedbackError = err?.error?.message || 'No fue posible cambiar de plan en modo pruebas.';
      }
    });
  }

  private executeCheckout(pkg: Exclude<PaymentPackage, 'free'>, cycle?: 'monthly' | 'yearly'): void {
    this.checkoutLoading = pkg;
    this.feedbackError = '';
    this.feedbackMessage = '';

    this.planPermissions.startCheckout(pkg, {
      eventId: this.options.eventId,
      invitationId: this.options.invitationId,
      billingCycle: cycle
    }).subscribe({
      next: res => {
        this.checkoutLoading = '';
        if (this.options.onCheckoutSuccess) {
          this.options.onCheckoutSuccess(res, pkg);
        }
        this.planPermissions.notifyCheckoutCompleted(pkg, this.options.eventId);
        if (res.checkoutUrl) {
          window.location.href = res.checkoutUrl;
          return;
        }
        this.feedbackMessage = res.message || 'Solicitud de cambio de plan registrada correctamente.';
      },
      error: err => {
        this.checkoutLoading = '';
        this.feedbackError = err?.error?.message || 'No fue posible iniciar el cambio de plan en este momento.';
      }
    });
  }

  goToPlansPage(): void {
    const eventId = this.options.eventId;
    this.close();
    if (eventId) {
      this.router.navigate(['/new/events', eventId], { queryParams: { tab: 'info', section: 'plans' } });
    } else {
      this.router.navigate(['/new/plan']);
    }
  }

  formatCell(val: boolean | number | string): string {
    if (val === true) return '✓';
    if (val === false) return '—';
    if (typeof val === 'number') return val.toLocaleString('es-MX');
    return String(val);
  }

  close(): void {
    this.planPermissions.closeUpgradeModal();
  }
}
