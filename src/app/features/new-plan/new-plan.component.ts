import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { PaymentModel, PaymentPackage, PlanDefinition, SubscriptionStatus } from '../../core/models';
import { PlanPermissionsService } from '../../core/plan-permissions.service';
import { VELISSE_COMMERCIAL_PROPOSAL, VelisseCommercialPlanSummary, VelissePlannerTier } from '../../core/velisse-plans.config';

@Component({
  selector: 'app-new-plan',
  templateUrl: './new-plan.component.html'
})
export class NewPlanComponent implements OnInit {
  sidebarOpen = false;
  loading = true;
  error = '';
  message = '';
  checkoutLoading = '';
  plannerBillingCycle: 'monthly' | 'yearly' = 'monthly';

  currentPlan?: PlanDefinition;
  subscriptionStatus: SubscriptionStatus = 'inactive';
  subscriptionActive = false;
  subscriptionCurrentPeriodEnd = '';
  payments: PaymentModel[] = [];

  readonly eventPlans: VelisseCommercialPlanSummary[] = VELISSE_COMMERCIAL_PROPOSAL.plans;
  readonly plannerPlans: VelissePlannerTier[] = VELISSE_COMMERCIAL_PROPOSAL.planner;
  readonly addons = VELISSE_COMMERCIAL_PROPOSAL.addons;
  readonly otherProducts = VELISSE_COMMERCIAL_PROPOSAL.otherProducts;

  constructor(
    private api: ApiService,
    public auth: AuthService,
    public planPermissions: PlanPermissionsService
  ) {}

  ngOnInit(): void {
    this.loadPaymentStatus();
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

  openUpgradeComparison(initialTab: 'event' | 'planner' = 'event'): void {
    this.planPermissions.openUpgradeModal({
      currentPlan: this.currentPlan,
      initialTab
    });
  }

  subscribePlanner(tier: VelissePlannerTier): void {
    const pkg = (this.plannerBillingCycle === 'yearly' ? tier.yearlyPackage : tier.monthlyPackage) as Exclude<PaymentPackage, 'free'>;
    this.checkoutLoading = pkg;
    this.error = '';
    this.message = '';
    const req$ = this.planPermissions.devPlanSwitchEnabled
      ? this.planPermissions.devSwitchPlan(pkg, { billingCycle: this.plannerBillingCycle })
      : this.planPermissions.startCheckout(pkg, { billingCycle: this.plannerBillingCycle });
    req$.subscribe({
      next: res => {
        this.checkoutLoading = '';
        if (res.checkoutUrl) {
          window.location.href = res.checkoutUrl;
          return;
        }
        this.message = res.message || 'Suscripción registrada correctamente.';
        this.loadPaymentStatus();
      },
      error: err => {
        this.checkoutLoading = '';
        this.error = err?.error?.message || 'No se pudo iniciar la suscripción.';
      }
    });
  }

  hasFeature(featureKey: string): boolean {
    return this.planPermissions.hasFeature(this.currentPlan, featureKey);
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
