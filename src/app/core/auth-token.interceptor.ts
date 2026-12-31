import { Injectable, Injector } from '@angular/core';
import { HttpErrorResponse, HttpEvent, HttpHandler, HttpInterceptor, HttpRequest, HttpResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, catchError, map, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { PlanPermissionsService } from './plan-permissions.service';
import { AuthService } from './auth.service';
import { normalizeMediaUrlsDeep } from './utils/media-url';

const TOKEN_KEY = 'invitaciones_token';

function isBackendRequest(url: string): boolean {
  try {
    const target = new URL(url, window.location.origin);
    const api = new URL(environment.apiUrl, window.location.origin);
    const prefix = api.pathname.replace(/\/+$/, '');
    return target.origin === api.origin &&
      (target.pathname === prefix || target.pathname.startsWith(prefix + '/'));
  } catch {
    return false;
  }
}

@Injectable()
export class AuthTokenInterceptor implements HttpInterceptor {
  constructor(private router: Router, private injector: Injector) {}

  intercept(req: HttpRequest<unknown>, next: HttpHandler): Observable<HttpEvent<unknown>> {
    const token = localStorage.getItem(TOKEN_KEY);
    const isApiRequest = isBackendRequest(req.url);
    const isPublicGuestRequest = /\/(public|public-event|external|event-access)\//.test(req.url);
    const isMediaUpload = /\/api\/media\//.test(req.url) || req.url.includes('X-Amz-');
    const authReq = token && isApiRequest && !isPublicGuestRequest && !isMediaUpload && !req.headers.has('Authorization')
      ? req.clone({ setHeaders: { Authorization: `Bearer ${token}` } })
      : req;

    return next.handle(authReq).pipe(
      map((event: HttpEvent<unknown>) => {
        if (event instanceof HttpResponse && event.body) {
          const normalizedBody = normalizeMediaUrlsDeep(event.body);
          return event.clone({ body: normalizedBody });
        }
        return event;
      }),
      catchError((error: HttpErrorResponse) => {
        const isAuthEntryPoint = ['/auth/login', '/auth/register', '/auth/social'].some((path) => req.url.includes(path));
        const isPublicGuestUrl = ['/public/', '/public-event/', '/external/', '/event-access/'].some((path) => req.url.includes(path));
        const isCurrentRoutePublic = ['/i/', '/new/i/', '/e/', '/new/e/', '/external-access/', '/new/external-access/', '/check-in/'].some((p) => this.router.url.includes(p));

        // Only a request sent with the current owner's token can expire that session.
        if (error.status === 401 && authReq !== req && token === localStorage.getItem(TOKEN_KEY)
          && !isAuthEntryPoint && !isCurrentRoutePublic) {
          this.injector.get(AuthService).logout();
        }

        // Background saves already show an inline error. Retries must not reopen the plan dialog.
        const editorSave = /\/(?:invitations\/[^/]+\/(?:draft(?:\/parts|\/complete)?|text-drafts)|events\/[^/]+\/invitation-schedule)\/?(?:[?#]|$)/.test(req.url);
        if (isApiRequest && error.status === 402 && req.method !== 'GET' && !editorSave && !isPublicGuestUrl && !isCurrentRoutePublic) {
          try {
            const planService = this.injector.get(PlanPermissionsService);
            const evMatch = this.router.url.match(/\/events?\/([a-f0-9]{24})/i) || req.url.match(/\/events?\/([a-f0-9]{24})/i);
            const invMatch = this.router.url.match(/\/invitations\/([a-f0-9]{24})/i) || req.url.match(/\/invitations\/([a-f0-9]{24})/i);
            planService.openUpgradeModal({
              featureKey: error.error?.feature || undefined,
              customMessage: error.error?.message || undefined,
              eventId: evMatch?.[1],
              invitationId: invMatch?.[1]
            });
          } catch { }
        }
        return throwError(() => error);
      })
    );
  }
}
