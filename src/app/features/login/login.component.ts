import { Component } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../core/auth.service';
import { SocialLoginPayload } from '../../core/models';

@Component({ selector: 'app-login', templateUrl: './login.component.html' })
export class LoginComponent {
  form = { email: '', password: '' };
  loading = false;
  error = '';

  constructor(private auth: AuthService, private router: Router) { }

  submit(): void {
    this.loading = true;
    this.error = '';
    this.auth.login(this.form).subscribe({
      next: () => this.router.navigate(['/dashboard']),
      error: (error) => {
        if (error.status === 0) {
          this.error = `No se pudo conectar al servidor backend (${this.auth.apiUrl}).`;
        } else {
          this.error = error.error?.message || 'No se pudo iniciar sesion.';
        }
        this.loading = false;
      }
    });
  }

  socialLogin(credential: SocialLoginPayload): void {
    this.loading = true;
    this.error = '';
    this.auth.socialLogin({
      ...credential,
      accountType: 'client',
      role: 'client'
    }).subscribe({
      next: () => this.router.navigate(['/new/dashboard']),
      error: (error) => {
        this.error = error.error?.message || 'No se pudo iniciar sesion.';
        this.loading = false;
      }
    });
  }
}
