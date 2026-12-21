import { Component, ElementRef, EventEmitter, Input, NgZone, OnDestroy, OnInit, Output, ViewChild } from '@angular/core';
import { Subscription } from 'rxjs';
import { ApiService } from './api.service';
import { SocialLoginPayload } from './models';

@Component({
  selector: 'app-social-sign-in',
  template: `
    <div *ngIf="googleClientId || facebookAppId" class="social-divider">O continuar con</div>
    <div class="social-actions" [class.busy]="disabled">
      <div #googleButton [hidden]="!googleClientId"></div>
      <button *ngIf="facebookAppId" type="button" [disabled]="disabled || !facebookReady" (click)="facebookLogin()">
        <svg width="19" height="19" viewBox="0 0 24 24" fill="#1877f2" aria-hidden="true">
          <path d="M24 12a12 12 0 1 0-13.875 11.855v-8.39H7.078V12h3.047V9.36c0-3.007 1.792-4.67 4.533-4.67 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.49 0-1.955.925-1.955 1.874V12h3.328l-.532 3.465h-2.796v8.39A12 12 0 0 0 24 12Z"/>
        </svg>
        Continuar con Facebook
      </button>
    </div>
  `,
  styles: [`
    .social-divider { display:flex; align-items:center; gap:12px; margin:20px 0 12px; font-size:13px; color:var(--nw-text-2,#625d59); }
    .social-divider::before,.social-divider::after { content:''; flex:1; height:1px; background:var(--nw-border,#ddd); }
    .social-actions { display:flex; flex-wrap:wrap; justify-content:center; align-items:center; gap:10px; }
    .social-actions > div { max-width:100%; }
    button { display:flex; align-items:center; justify-content:center; gap:9px; height:40px; padding:0 14px; border:1px solid #dadce0; border-radius:4px; background:#fff; color:#242424; font-size:14px; cursor:pointer; font-weight:500; }
    button:disabled { opacity:.55; cursor:default; }
    button:hover:not(:disabled) { background:#f6f8fa; }
    .busy { pointer-events:none; opacity:.65; }
  `]
})
export class SocialSignInComponent implements OnInit, OnDestroy {
  @Input() disabled = false;
  @Output() credential = new EventEmitter<SocialLoginPayload>();
  @Output() failure = new EventEmitter<string>();
  @ViewChild('googleButton', { static: true }) googleButton!: ElementRef<HTMLDivElement>;
  googleClientId = '';
  facebookAppId = '';
  facebookReady = false;
  private subscription?: Subscription;
  private timers: number[] = [];
  private destroyed = false;

  constructor(private api: ApiService, private zone: NgZone) {}

  ngOnInit(): void {
    this.subscription = this.api.getSocialProviders().subscribe({
      next: config => {
        this.googleClientId = config.googleClientId;
        this.facebookAppId = config.facebookAppId;
        if (this.googleClientId) this.initGoogle();
        if (this.facebookAppId) this.initFacebook(config.facebookGraphVersion);
      },
      error: () => {}
    });
  }

  private get sdk(): any { return window as any; }

  private initGoogle(attempt = 0): void {
    if (this.destroyed) return;
    const identity = this.sdk.google?.accounts?.id;
    if (!identity) {
      if (attempt < 50) this.timers.push(window.setTimeout(() => this.initGoogle(attempt + 1), 200));
      else { this.googleClientId = ''; this.failure.emit('Google no esta disponible en este momento.'); }
      return;
    }
    identity.initialize({
      client_id: this.googleClientId, auto_select: false,
      callback: (response: { credential?: string }) => this.zone.run(() => {
        if (!this.destroyed && !this.disabled && response.credential) {
          this.credential.emit({ provider: 'google', idToken: response.credential });
        }
      })
    });
    identity.renderButton(this.googleButton.nativeElement, {
      theme: 'outline', size: 'large', type: 'standard', text: 'continue_with', locale: 'es'
    });
  }

  private initFacebook(version: string): void {
    if (location.protocol !== 'https:') {
      this.facebookAppId = '';
      return;
    }
    const initialize = () => this.zone.run(() => {
      if (this.destroyed) return;
      if (!this.sdk.FB) { this.facebookAppId = ''; return; }
      this.sdk.FB.init({ appId: this.facebookAppId, version, cookie: false, xfbml: false });
      this.facebookReady = true;
    });
    if (this.sdk.FB) { initialize(); return; }
    const script = document.getElementById('velisse-facebook-sdk') as HTMLScriptElement | null;
    if (script) { script.addEventListener('load', initialize, { once: true }); return; }
    const element = document.createElement('script');
    element.id = 'velisse-facebook-sdk';
    element.async = true;
    element.src = 'https://connect.facebook.net/es_LA/sdk.js';
    element.onload = initialize;
    element.onerror = () => this.zone.run(() => { if (!this.destroyed) this.facebookAppId = ''; });
    document.head.appendChild(element);
  }

  facebookLogin(): void {
    if (!this.facebookReady || this.disabled) return;
    this.sdk.FB.login((response: any) => this.zone.run(() => {
      if (this.destroyed || this.disabled) return;
      const token = response?.authResponse?.accessToken;
      if (token) this.credential.emit({ provider: 'facebook', accessToken: token });
      else this.failure.emit('No se completo el inicio de sesion con Facebook.');
    }), { scope: 'email,public_profile', return_scopes: true });
  }

  ngOnDestroy(): void {
    this.destroyed = true;
    this.subscription?.unsubscribe();
    this.timers.forEach(timer => window.clearTimeout(timer));
  }
}
