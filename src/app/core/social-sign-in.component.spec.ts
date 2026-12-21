import { ComponentFixture, TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { of } from 'rxjs';
import { ApiService } from './api.service';
import { SocialSignInComponent } from './social-sign-in.component';

describe('SocialSignInComponent', () => {
  let fixture: ComponentFixture<SocialSignInComponent>;
  let getSocialProviders: jasmine.Spy;
  let originalGoogle: any;

  beforeEach(async () => {
    originalGoogle = (window as any).google;
    getSocialProviders = jasmine.createSpy().and.returnValue(of({
      googleClientId: '', facebookAppId: '', facebookGraphVersion: 'v24.0'
    }));
    await TestBed.configureTestingModule({
      imports: [CommonModule], declarations: [SocialSignInComponent],
      providers: [{ provide: ApiService, useValue: { getSocialProviders } }]
    }).compileComponents();
    fixture = TestBed.createComponent(SocialSignInComponent);
  });

  afterEach(() => {
    fixture.destroy();
    (window as any).google = originalGoogle;
  });

  it('does not show disabled providers or Apple', () => {
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent.trim()).toBe('');
    expect(fixture.nativeElement.querySelector('button')).toBeNull();
  });

  it('renders the official Google button and emits only a real credential', () => {
    const initialize = jasmine.createSpy('initialize');
    const renderButton = jasmine.createSpy('renderButton');
    (window as any).google = { accounts: { id: { initialize, renderButton } } };
    getSocialProviders.and.returnValue(of({
      googleClientId: 'fixture.apps.googleusercontent.com', facebookAppId: '', facebookGraphVersion: 'v24.0'
    }));
    const credential = jasmine.createSpy('credential');
    fixture.componentInstance.credential.subscribe(credential);
    fixture.detectChanges();
    expect(renderButton).toHaveBeenCalled();
    const callback = initialize.calls.mostRecent().args[0].callback;
    callback({ credential: 'google-id-token' });
    expect(credential).toHaveBeenCalledWith({ provider: 'google', idToken: 'google-id-token' });
    fixture.componentInstance.disabled = true;
    callback({ credential: 'ignored' });
    expect(credential).toHaveBeenCalledTimes(1);
  });
});
