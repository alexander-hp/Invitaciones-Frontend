import { Component, EventEmitter, Input, Output } from '@angular/core';
import { PlanDefinition } from '../../../core/models';
import { FeaturePermissionMeta, PlanPermissionsService } from '../../../core/plan-permissions.service';

@Component({
  selector: 'app-plan-upgrade-banner',
  templateUrl: './plan-upgrade-banner.component.html',
  styleUrls: ['./plan-upgrade-banner.component.css']
})
export class PlanUpgradeBannerComponent {
  @Input() featureKey = '';
  @Input() currentPlan?: PlanDefinition | string;
  @Input() eventId?: string;
  @Input() eventTitle?: string;
  @Input() invitationId?: string;
  @Input() badgeText = 'FUNCIONES PREMIUM';
  @Input() headline = '';
  @Input() subtitle = '';
  @Input() ctaLabel = '';
  @Input() compact = false;
  @Input() attached = false;

  @Output() upgradeClicked = new EventEmitter<void>();

  constructor(public planPermissions: PlanPermissionsService) {}

  get resolvedPlan(): PlanDefinition {
    return this.planPermissions.resolvePlanDefinition(this.currentPlan);
  }

  get meta(): FeaturePermissionMeta | null {
    return this.featureKey ? this.planPermissions.getFeatureMeta(this.featureKey) : null;
  }

  get recommendedPlan(): {
    id: 'essential' | 'signature' | 'experience';
    name: string;
    price: number;
    badge?: string;
    validity: string;
  } {
    return this.planPermissions.getRecommendedUpgradePlan(this.resolvedPlan, this.featureKey || undefined);
  }

  get displayHeadline(): string {
    if (this.headline) return this.headline;
    return `MEJORA A PLAN ${this.recommendedPlan.name.toUpperCase()}`;
  }

  get displaySubtitle(): string {
    if (this.subtitle) return this.subtitle;
    const rec = this.recommendedPlan;
    if (this.compact) {
      return `Desbloquea esta función por $${rec.price} MXN/mes y mantén tu evento ${rec.validity} en nuestros servidores.`;
    }
    return `Esta herramienta forma parte de nuestros planes de pago. Activa ${rec.name} por $${rec.price} MXN/mes (evento alojado ${rec.validity} en servidores) y disfrútala al instante sin perder tus datos.`;
  }

  get displayCtaLabel(): string {
    if (this.ctaLabel) return this.ctaLabel;
    return `Adquirir · $${this.recommendedPlan.price} MXN/mes`;
  }

  openUpgrade(): void {
    this.upgradeClicked.emit();
    this.planPermissions.openUpgradeModal({
      featureKey: this.featureKey || undefined,
      featureLabel: this.meta?.label,
      currentPlan: this.resolvedPlan,
      eventId: this.eventId,
      eventTitle: this.eventTitle,
      invitationId: this.invitationId
    });
  }
}
