import { CommonModule } from '@angular/common';
import { NgModule } from '@angular/core';
import { DragDropModule } from '@angular/cdk/drag-drop';
import { FormsModule } from '@angular/forms';
import { RouterModule } from '@angular/router';
import { AudioClockModule } from '../../audio-clock.component';
import { EventClockModule } from '../../shared/event-clock/event-clock.module';
import { VisualInvitationEditorComponent } from './visual-invitation-editor.component';
import { PlanUpgradeSharedModule } from '../../shared/components/plan-upgrade/plan-upgrade-shared.module';
import { VisualInvitationRendererModule } from '../../shared/components/visual-invitation-renderer/visual-invitation-renderer.module';
import { VisualFontPickerComponent } from './visual-font-picker.component';
import { AccessStylesModalComponent } from './access-styles-modal.component';
import { PassStylesModalComponent } from './pass-styles-modal.component';
import { PublishTemplateModalComponent } from './publish-template-modal.component';

@NgModule({
  declarations: [

    VisualInvitationEditorComponent,
    VisualFontPickerComponent,
    AccessStylesModalComponent,
    PassStylesModalComponent,
    PublishTemplateModalComponent
  ],
  imports: [
    AudioClockModule,
    EventClockModule,
    CommonModule,
    FormsModule,
    DragDropModule,
    PlanUpgradeSharedModule,
    VisualInvitationRendererModule,
    RouterModule.forChild([{ path: '', component: VisualInvitationEditorComponent }])
  ]
})
export class VisualInvitationEditorModule { }
