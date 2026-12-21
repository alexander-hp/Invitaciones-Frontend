import { Component, OnInit, OnDestroy } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { LandingDraftService } from '../../core/landing-draft.service';
import { AccountType, UserRole, SocialLoginPayload } from '../../core/models';

@Component({
  selector: 'app-new-register',
  templateUrl: './new-register.component.html',
  styleUrls: ['./new-register.component.css']
})
export class NewRegisterComponent implements OnInit, OnDestroy {

  form = {
    name: '',
    email: '',
    password: '',
    accountType: 'organizer' as AccountType,
    role: 'organizer' as UserRole
  };
  loading = false;
  error = '';
  showPassword = false;
  hasPendingDraft = false;
  draftSummary = '';
  draftEventTitle = '';
  creatingEventFromDraft = false;

  accountTypes: Array<{ value: AccountType; label: string; role: UserRole }> = [
    { value: 'client', label: 'Cliente / anfitrión', role: 'client' },
    { value: 'organizer', label: 'Organizador de eventos', role: 'organizer' },
    { value: 'planner', label: 'Planner profesional', role: 'organizer' },
    { value: 'venue_owner', label: 'Dueño de salón / venue', role: 'venue_owner' },
    { value: 'vendor', label: 'Proveedor', role: 'vendor' },
    { value: 'staff', label: 'Staff operativo', role: 'vendor' }
  ];

  testimonials = [
    {
      quote: "Gestiona confirmaciones (RSVP), mesas y música en un solo panel interactivo.",
      author: "Ortega Eventos",
      event: "Boda de Sofía & Alejandro"
    },
    {
      quote: "La mejor plataforma para controlar accesos y pases digitales con código QR.",
      author: "Mariana Silva, Planner",
      event: "XV Años de Isabella"
    },
    {
      quote: "Invitaciones interactivas premium que enamoran a los invitados desde el primer clic.",
      author: "Luxury Planners",
      event: "Graduación Tec de Monterrey"
    }
  ];
  currentTestimonialIndex = 0;
  private carouselInterval: any;

  constructor(
    private auth: AuthService,
    private router: Router,
    private route: ActivatedRoute,
    private landingDraft: LandingDraftService
  ) {}

  ngOnInit(): void {
    const intentSave = this.route.snapshot.queryParamMap.get('intent') === 'save-draft';
    if (this.landingDraft.hasPendingSave() || (intentSave && this.landingDraft.hasDraft())) {
      this.hasPendingDraft = true;
      this.draftSummary = this.landingDraft.getDraftSummaryLabel();
      this.draftEventTitle = this.landingDraft.getDraft()?.event?.title || '';
      this.form = {
        name: '',
        email: '',
        password: '',
        accountType: 'client',
        role: 'client'
      };
    }

    // Rotar testimonios automáticamente cada 5 segundos
    this.carouselInterval = setInterval(() => {
      this.nextTestimonial();
    }, 5000);

  }

  ngOnDestroy(): void {
    if (this.carouselInterval) {
      clearInterval(this.carouselInterval);
    }
  }

  private finalizeAuthNavigation(): void {
    if (this.hasPendingDraft || this.landingDraft.hasPendingSave()) {
      this.creatingEventFromDraft = true;
      this.loading = true;
      this.landingDraft.materializeDraftToAccount().subscribe({
        next: ({ redirectCommands }) => {
          this.creatingEventFromDraft = false;
          this.router.navigate(redirectCommands);
        },
        error: (err) => {
          this.creatingEventFromDraft = false;
          this.loading = false;
          this.error = err?.error?.message || 'Tu cuenta fue creada, pero hubo un detalle al guardar el borrador. Intenta de nuevo.';
        }
      });
      return;
    }
    this.router.navigate(['/new/dashboard']);
  }

  handleSocialSignIn(credential: SocialLoginPayload): void {
    this.loading = true;
    this.error = '';
    const selected = this.accountTypes.find((item) => item.value === this.form.accountType);
    const role = selected?.role || 'client';
    const accountType = this.form.accountType || 'client';

    this.auth.socialLogin({
      ...credential,
      accountType,
      role: role as Exclude<UserRole, 'admin'>
    }).subscribe({
      next: () => this.finalizeAuthNavigation(),
      error: (err) => {
        this.loading = false;
        this.error = err?.error?.message || 'No se pudo iniciar sesion con el proveedor.';
      }
    });
  }

  submit(): void {
    this.loading = true;
    this.error = '';
    const selected = this.accountTypes.find((item) => item.value === this.form.accountType);
    this.form.role = selected?.role || 'client';
    this.auth.register(this.form).subscribe({
      next: () => this.finalizeAuthNavigation(),
      error: (error) => {
        this.error = error.error?.message || 'No se pudo crear la cuenta. Verifica tus datos.';
        this.loading = false;
      }
    });
  }

  togglePasswordVisibility(): void {
    this.showPassword = !this.showPassword;
  }

  nextTestimonial(): void {
    this.currentTestimonialIndex = (this.currentTestimonialIndex + 1) % this.testimonials.length;
  }

  prevTestimonial(): void {
    this.currentTestimonialIndex = 
      (this.currentTestimonialIndex - 1 + this.testimonials.length) % this.testimonials.length;
  }

  setTestimonial(index: number): void {
    this.currentTestimonialIndex = index;
  }

  setRole(role: any): void {
    this.form.role = role;
  }

}
