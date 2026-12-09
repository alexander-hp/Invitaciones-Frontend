import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { PlanLockedSectionComponent } from './plan-locked-section.component';
import { PlanUpgradeModalComponent } from './plan-upgrade-modal.component';

@NgModule({
  declarations: [
    PlanUpgradeModalComponent,
    PlanLockedSectionComponent
  ],
  imports: [
    CommonModule,
    FormsModule
  ],
  exports: [
    PlanUpgradeModalComponent,
    PlanLockedSectionComponent
  ]
})
export class PlanUpgradeSharedModule {}
