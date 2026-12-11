import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PlanLockedSectionComponent } from './plan-locked-section.component';
import { PlanUpgradeBannerComponent } from './plan-upgrade-banner.component';
import { PlanUpgradeModalComponent } from './plan-upgrade-modal.component';

@NgModule({
  declarations: [
    PlanUpgradeModalComponent,
    PlanLockedSectionComponent,
    PlanUpgradeBannerComponent
  ],
  imports: [
    CommonModule,
    FormsModule
  ],
  exports: [
    PlanUpgradeModalComponent,
    PlanLockedSectionComponent,
    PlanUpgradeBannerComponent
  ]
})
export class PlanUpgradeSharedModule {}
