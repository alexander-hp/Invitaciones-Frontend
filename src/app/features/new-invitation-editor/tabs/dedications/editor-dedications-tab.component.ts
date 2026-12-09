import { Component, Input, Output, EventEmitter } from '@angular/core';
import { InvitationModel, PlanDefinition } from '../../../../core/models';
import { PlanPermissionsService } from '../../../../core/plan-permissions.service';

@Component({
  selector: 'app-editor-dedications-tab',
  templateUrl: './editor-dedications-tab.component.html'
})
export class EditorDedicationsTabComponent {
  @Input() invitation!: InvitationModel;
  @Input() activeTab = 'all';
  @Input() currentPlan?: PlanDefinition;
  @Input() eventId = '';
  @Output() toggleSectionActive = new EventEmitter<{ key: string; active: boolean }>();

  constructor(public planPermissions: PlanPermissionsService) {}

  hasFeature(featureKey: string): boolean {
    return this.planPermissions.hasFeature(this.currentPlan, featureKey);
  }

  isSectionActive(key: string): boolean {
    if (!this.invitation?.content.sectionSettings) return true;
    const settings = this.invitation.content.sectionSettings as any;
    if (key === 'guest_album' || key === 'guestAlbum') return Boolean(this.invitation.content.privateAlbumEnabled);
    if (key === 'dedications') return Boolean(this.invitation.content.dedicationSettings?.enabled && settings.dedications !== false);
    return settings[key] !== false;
  }
}
