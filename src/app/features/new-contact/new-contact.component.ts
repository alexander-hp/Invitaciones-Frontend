import { Component, OnInit } from '@angular/core';
import { ApiService } from '../../core/api.service';
import { AuthService } from '../../core/auth.service';
import { PlanDefinition } from '../../core/models';
import { PlanPermissionsService } from '../../core/plan-permissions.service';

@Component({
  selector: 'app-new-contact',
  templateUrl: './new-contact.component.html'
})
export class NewContactComponent implements OnInit {
  sidebarOpen = false;
  form = { name: '', email: '', message: '' };
  loading = false;
  success = '';
  error = '';
  activePlan?: PlanDefinition;
  hasPrioritySupport = false;

  constructor(
    private api: ApiService,
    public auth: AuthService,
    public planPermissions: PlanPermissionsService
  ) {}

  ngOnInit(): void {
    const currentUser = this.auth.currentUser;
    if (currentUser) {
      this.form.name = currentUser.name || '';
      this.form.email = currentUser.email || '';
    } else {
      this.auth.user$.subscribe(user => {
        if (user) {
          this.form.name = user.name || '';
          this.form.email = user.email || '';
        }
      });
    }
    this.detectPrioritySupport();
  }

  private detectPrioritySupport(): void {
    this.api.getPaymentStatus().subscribe({
      next: ({ planDefinition }) => {
        const accountPlan = this.planPermissions.resolvePlanDefinition(planDefinition);
        this.activePlan = accountPlan;
        this.hasPrioritySupport = this.planPermissions.hasFeature(accountPlan, 'priority_support');

        if (!this.hasPrioritySupport) {
          this.api.listEvents().subscribe({
            next: ({ events }) => {
              for (const ev of events || []) {
                const evPlan = this.planPermissions.resolvePlanDefinition(ev.plan, ev._id || ev.id);
                if (this.planPermissions.hasFeature(evPlan, 'priority_support')) {
                  this.hasPrioritySupport = true;
                  this.activePlan = evPlan;
                  break;
                }
              }
            },
            error: () => {}
          });
        }
      },
      error: () => {}
    });
  }

  openPriorityUpgrade(): void {
    this.planPermissions.openUpgradeModal({
      featureKey: 'priority_support',
      featureLabel: 'Soporte prioritario',
      currentPlan: this.activePlan
    });
  }

  submit(): void {
    this.loading = true;
    this.success = '';
    this.error = '';

    const payload = {
      ...this.form,
      message: this.hasPrioritySupport
        ? `[⚡ SOPORTE PRIORITARIO · ${this.activePlan?.name || 'Signature+'}]\n${this.form.message}`
        : this.form.message
    };

    this.api.sendContact(payload).subscribe({
      next: (response) => {
        this.success = response.message || 'Mensaje enviado correctamente.';
        this.form.message = '';
        this.loading = false;
        setTimeout(() => this.success = '', 4000);
      },
      error: (err) => {
        this.error = err.error?.message || 'No se pudo enviar el mensaje.';
        this.loading = false;
        setTimeout(() => this.error = '', 4000);
      }
    });
  }
}
