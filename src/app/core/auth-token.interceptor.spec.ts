import { HttpHandler, HttpRequest, HttpResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { AuthTokenInterceptor } from './auth-token.interceptor';

describe('AuthTokenInterceptor', () => {
  afterEach(() => localStorage.removeItem('invitaciones_token'));

  it('keeps 402 errors inline on draft retries but still prompts on explicit publication', () => {
    const openUpgradeModal = jasmine.createSpy('openUpgradeModal');
    const interceptor = new AuthTokenInterceptor({ url: '/new/invitations/abc/editor' } as any,
      { get: () => ({ openUpgradeModal }) } as any);
    const error = { status: 402, error: { feature: 'white_label' } };
    const handler: HttpHandler = { handle: () => throwError(() => error) };
    const rejected = jasmine.createSpy('rejected');
    const attempt = (path: string) => interceptor.intercept(
      new HttpRequest('POST', environment.apiUrl + path, {}), handler).subscribe({ error: rejected });
    for (const path of ['draft', 'draft/parts', 'draft/complete', 'text-drafts', 'draft']) {
      attempt('/invitations/abc/' + path);
    }
    attempt('/events/abc/invitation-schedule');
    expect(rejected).toHaveBeenCalledTimes(6);
    expect(openUpgradeModal).not.toHaveBeenCalled();
    attempt('/invitations/abc/publish');
    expect(openUpgradeModal).toHaveBeenCalledOnceWith(jasmine.objectContaining({ featureKey: 'white_label' }));
  });

  it('attaches owner credentials only within the API origin and path', () => {
    localStorage.setItem('invitaciones_token', 'owner-token');
    const interceptor = new AuthTokenInterceptor({ url: '/new/events' } as any, {} as any);
    let forwarded: HttpRequest<unknown> | undefined;
    const handler: HttpHandler = { handle: request => { forwarded = request; return of(new HttpResponse({ status: 200 })); } };
    interceptor.intercept(new HttpRequest('GET', environment.apiUrl + '/events'), handler).subscribe();
    expect(forwarded?.headers.get('Authorization')).toBe('Bearer owner-token');
    interceptor.intercept(new HttpRequest('GET', environment.apiUrl + '-other/events'), handler).subscribe();
    expect(forwarded?.headers.has('Authorization')).toBeFalse();
    interceptor.intercept(new HttpRequest('GET', 'https://other.example.test/api/events'), handler).subscribe();
    expect(forwarded?.headers.has('Authorization')).toBeFalse();
  });

  it('does not send the owner token to public guest routes', () => {
    localStorage.setItem('invitaciones_token', 'owner-token');
    const interceptor = new AuthTokenInterceptor({ url: '/i/prueba' } as any, {} as any);
    let forwarded: HttpRequest<unknown> | undefined;
    const handler: HttpHandler = { handle: (request) => { forwarded = request; return of(new HttpResponse({ status: 200 })); } };

    interceptor.intercept(new HttpRequest('GET', `${environment.apiUrl}/invitations/public/prueba`), handler).subscribe();

    expect(forwarded?.headers.has('Authorization')).toBeFalse();
  });

  it('preserves an explicitly supplied guest session', () => {
    localStorage.setItem('invitaciones_token', 'owner-token');
    const interceptor = new AuthTokenInterceptor({ url: '/i/prueba' } as any, {} as any);
    let forwarded: HttpRequest<unknown> | undefined;
    const handler: HttpHandler = { handle: (request) => { forwarded = request; return of(new HttpResponse({ status: 200 })); } };
    const request = new HttpRequest('GET', `${environment.apiUrl}/invitations/public/prueba`).clone({
      setHeaders: { Authorization: 'Bearer guest-token' }
    });

    interceptor.intercept(request, handler).subscribe();

    expect(forwarded?.headers.get('Authorization')).toBe('Bearer guest-token');
  });
});
