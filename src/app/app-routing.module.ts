import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';
import { AuthGuard } from './core/auth.guard';
import { AdminGuard } from './core/admin.guard';
import { CheckInStaffComponent } from './features/check-in-staff/check-in-staff.component';
import { ContactComponent } from './features/contact/contact.component';
import { EventDetailComponent } from './features/event-detail/event-detail.component';
import { EventsComponent } from './features/events/events.component';
import { EventAccessComponent } from './features/event-access/event-access.component';
import { ExternalPortalComponent } from './features/external-portal/external-portal.component';
import { ExternalEmbedComponent } from './features/external-embed/external-embed.component';
import { InvitationEditorComponent } from './features/invitation-editor/invitation-editor.component';
import { NewInvitationEditorComponent } from './features/new-invitation-editor/new-invitation-editor.component';
import { LoginComponent } from './features/login/login.component';
import { NewLoginComponent } from './features/new-login/new-login.component';
import { NewRegisterComponent } from './features/new-register/new-register.component';
import { NewDashboardComponent } from './features/new-dashboard/new-dashboard.component';
import { NewEventsComponent } from './features/new-events/new-events.component';
import { NewEventDetailComponent } from './features/new-event-detail/new-event-detail.component';
import { SeatingChartComponent, SeatingExitGuard } from './features/seating-chart/seating-chart.component';
import { TableQrViewComponent } from './features/table-qr-view/table-qr-view.component';
import { PasswordResetConfirmComponent } from './features/password-reset-confirm/password-reset-confirm.component';
import { PasswordResetComponent } from './features/password-reset/password-reset.component';
import { PublicInvitationComponent } from './features/public-invitation/public-invitation.component';
import { RegisterComponent } from './features/register/register.component';
import { NewContactComponent } from './features/new-contact/new-contact.component';
import { NewPlanComponent } from './features/new-plan/new-plan.component';
import { NewEventAccessComponent } from './features/new-event-access/new-event-access.component';
import { NewCheckInStaffComponent } from './features/new-check-in-staff/new-check-in-staff.component';
import { NewExternalEmbedComponent } from './features/new-external-embed/new-external-embed.component';
import { NewExternalPortalComponent } from './features/new-external-portal/new-external-portal.component';
import { NewPublicInvitationComponent } from './features/new-public-invitation/new-public-invitation.component';
import { NewInvitationSectionsComponent, PendingSectionsGuard } from './features/new-invitation-sections/new-invitation-sections.component';
import { NewMemberInviteComponent } from './features/new-member-invite/new-member-invite.component';
import { NewPasswordResetComponent } from './features/new-password-reset/new-password-reset.component';
import { NewPasswordResetConfirmComponent } from './features/new-password-reset-confirm/new-password-reset-confirm.component';
import { NewUserGuideComponent } from './features/new-user-guide/new-user-guide.component';
import { DocumentationComponent } from './features/documentation/documentation.component';
import { UnauthorizedComponent } from './features/unauthorized/unauthorized.component';
import { NewCustomTemplatesComponent } from './features/new-custom-templates/new-custom-templates.component';
import { NewAdminAnalyticsComponent } from './features/new-admin-analytics/new-admin-analytics.component';
import { NewAdminStorageComponent } from './features/new-admin-storage/new-admin-storage.component';
import { NewAdminRequestsComponent } from './features/new-admin-requests/new-admin-requests.component';
import { GuestActivityComponent } from './features/guest-activity/guest-activity.component';
import { LandingComponent } from './features/landing/landing.component';

const routes: Routes = [
  { path: '', pathMatch: 'full', component: LandingComponent },
  { path: 'landing', redirectTo: '' },
  { path: 'inicio', redirectTo: '' },
  { path: 'new/landing', component: LandingComponent },
  {
    path: 'new/demo/visual-editor',
    loadChildren: () => import('./features/visual-invitation-editor/visual-invitation-editor.module').then((module) => module.VisualInvitationEditorModule)
  },
  { path: 'login', redirectTo: 'new/login' },
  { path: 'register', redirectTo: 'new/register' },
  { path: 'password-reset', redirectTo: 'new/password-reset' },
  { path: 'password-reset/confirm', redirectTo: 'new/password-reset/confirm' },
  { path: 'contact', component: ContactComponent },
  { path: 'dashboard', redirectTo: 'new/dashboard' },
  { path: 'events', component: EventsComponent, canActivate: [AuthGuard] },
  { path: 'events/:id', component: EventDetailComponent, canActivate: [AuthGuard] },
  { path: 'invitations/:id/editor', component: InvitationEditorComponent, canActivate: [AuthGuard] },
  { path: 'check-in/:token', component: CheckInStaffComponent },
  { path: 'external-access/:token', component: EventAccessComponent },
  { path: 'i/:slug', component: NewPublicInvitationComponent },
  { path: 'e/:portalSlug', component: ExternalPortalComponent },
  { path: 'embed/:portalSlug/:widget', component: ExternalEmbedComponent },
  { path: 'documentacion', redirectTo: 'new/documentacion' },
  { path: 'api-docs', redirectTo: 'new/documentacion' },
  // ── New pages ──
  { path: 'new/login', component: NewLoginComponent },
  { path: 'new/register', component: NewRegisterComponent },
  { path: 'new/password-reset', component: NewPasswordResetComponent },
  { path: 'new/password-reset/confirm', component: NewPasswordResetConfirmComponent },
  { path: 'new/member-invite/:token', component: NewMemberInviteComponent },
  { path: 'new/dashboard', component: NewDashboardComponent, canActivate: [AuthGuard] },
  { path: 'new/events', component: NewEventsComponent, canActivate: [AuthGuard] },
  { path: 'new/events/:id', component: NewEventDetailComponent, canActivate: [AuthGuard] },
  { path: 'new/events/:id/seating', component: SeatingChartComponent, canActivate: [AuthGuard], canDeactivate:[SeatingExitGuard] },
  { path: 'new/mesa', component: TableQrViewComponent },
  { path: 'new/contact', component: NewContactComponent, canActivate: [AuthGuard] },
  { path: 'new/plan', component: NewPlanComponent, canActivate: [AuthGuard] },
  { path: 'new/template-management', component: NewCustomTemplatesComponent, canActivate: [AdminGuard] },
  { path: 'new/admin/analytics', component: NewAdminAnalyticsComponent, canActivate: [AdminGuard] },
  { path: 'new/admin/storage', component: NewAdminStorageComponent, canActivate: [AdminGuard] },
  { path: 'new/admin/requests', component: NewAdminRequestsComponent, canActivate: [AdminGuard] },
  { path: 'new/analytics', redirectTo: 'new/admin/analytics' },
  { path: 'new/admin/template-management', redirectTo: 'new/template-management' },
  { path: 'new/custom-templates', redirectTo: 'new/template-management' },
  { path: 'new/admin/templates', redirectTo: 'new/template-management' },
  { path: 'new/invitations/:id/editor', component: NewInvitationEditorComponent, canActivate: [AuthGuard] },
  { path: 'new/invitations/:draftId/preview', component: NewPublicInvitationComponent, canActivate: [AuthGuard] },
  {
    path: 'new/invitations/:id/visual-editor',
    canActivate: [AuthGuard],
    loadChildren: () => import('./features/visual-invitation-editor/visual-invitation-editor.module').then((module) => module.VisualInvitationEditorModule)
  },
  {
    path: 'new/invitations/:id/pass-editor',
    canActivate: [AuthGuard],
    loadChildren: () => import('./features/visual-pass-editor/visual-pass-editor.module').then((module) => module.VisualPassEditorModule)
  },
  { path: 'new/invitations/:id/sections', component: NewInvitationSectionsComponent, canDeactivate:[PendingSectionsGuard], canActivate: [AuthGuard] },
  { path: 'new/external-access/:token', component: NewEventAccessComponent },
  { path: 'new/dj/:token', component: NewEventAccessComponent },
  { path: 'new/dj', component: NewEventAccessComponent },
  { path: 'new/check-in/:token', component: NewCheckInStaffComponent },
  { path: 'new/embed/:portalSlug/:widget', component: NewExternalEmbedComponent },
  { path: 'new/e/:portalSlug', component: NewExternalPortalComponent },
  { path: 'new/i/:slug/my-activity', component: GuestActivityComponent },
  { path: 'new/i/:slug', component: NewPublicInvitationComponent },
  { path: 'new/v/:slug', redirectTo: 'new/i/:slug' },
  { path: 'v/:slug', redirectTo: 'new/i/:slug' },
  { path: 'new/guia', component: NewUserGuideComponent, canActivate: [AuthGuard] },
  { path: 'new/documentacion', component: DocumentationComponent, canActivate: [AdminGuard] },
  { path: 'new/unauthorized', component: UnauthorizedComponent },
  { path: 'unauthorized', redirectTo: 'new/unauthorized' },
  { path: '**', redirectTo: '' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes)],
  exports: [RouterModule]
})
export class AppRoutingModule { }
