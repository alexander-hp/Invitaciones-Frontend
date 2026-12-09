import { Component, EventEmitter, Input, Output } from '@angular/core';
import { PlanDefinition } from '../../../core/models';
import { FeaturePermissionMeta, PlanPermissionsService } from '../../../core/plan-permissions.service';

@Component({
  selector: 'app-plan-locked-section',
  templateUrl: './plan-locked-section.component.html',
  styleUrls: ['./plan-locked-section.component.css']
})
export class PlanLockedSectionComponent {
  @Input() featureKey = '';
  @Input() currentPlan?: PlanDefinition | string;
  @Input() eventId?: string;
  @Input() eventTitle?: string;
  @Input() invitationId?: string;
  @Input() title = '';
  @Input() description = '';
  @Input() ctaLabel = 'Cambiar de plan';
  @Input() compact = false;
  @Input() benefits: string[] = [];

  @Output() upgradeClicked = new EventEmitter<void>();

  constructor(public planPermissions: PlanPermissionsService) {}

  get resolvedPlan(): PlanDefinition {
    return this.planPermissions.resolvePlanDefinition(this.currentPlan);
  }

  get meta(): FeaturePermissionMeta {
    return this.planPermissions.getFeatureMeta(this.featureKey || 'tables');
  }

  get displayTitle(): string {
    return this.title || `${this.meta.label} está disponible desde el plan ${this.meta.minPlanName}`;
  }

  get displayDescription(): string {
    if (this.description) return this.description;
    return `Tu evento tiene activo el plan ${this.resolvedPlan.name}. Cambia al plan ${this.meta.minPlanName} ($${this.meta.minPlanPrice} MXN) o superior para desbloquear «${this.meta.label}» sin perder ningún dato.`;
  }

  openUpgrade(): void {
    this.upgradeClicked.emit();
    this.planPermissions.openUpgradeModal({
      featureKey: this.featureKey || undefined,
      featureLabel: this.meta.label,
      customMessage: this.description || undefined,
      currentPlan: this.resolvedPlan,
      eventId: this.eventId,
      eventTitle: this.eventTitle,
      invitationId: this.invitationId
    });
  }
}
