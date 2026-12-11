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
  @Input() badgeText = '¡Cámbiate de plan!';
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
    if (this.compact) {
      return `¡Cámbiate al plan ${this.recommendedPlan.name} y amplía los beneficios de tu evento!`;
    }
    return `¡Cámbiate de plan y desbloquea toda la experiencia para tu evento!`;
  }

  get displaySubtitle(): string {
    if (this.subtitle) return this.subtitle;
    const rec = this.recommendedPlan;
    return `Activa el plan ${rec.name} por $${rec.price} MXN/mes y mantén tu evento alojado en nuestros servidores por ${rec.validity}, desbloqueando funciones exclusivas al instante sin perder tus datos.`;
  }

  get displayCtaLabel(): string {
    if (this.ctaLabel) return this.ctaLabel;
    return `Comprar plan · $${this.recommendedPlan.price} MXN/mes`;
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
