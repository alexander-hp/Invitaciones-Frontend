import { HttpHandler, HttpRequest } from '@angular/common/http';
import { Router } from '@angular/router';
import { isObservable, of, Subject, throwError } from 'rxjs';
import { environment } from '../../environments/environment';
import { NewEventsComponent } from '../features/new-events/new-events.component';
import { AdminGuard } from './admin.guard';
import { ApiService } from './api.service';
import { AuthService } from './auth.service';
import { AuthTokenInterceptor } from './auth-token.interceptor';
import { User } from './models';

describe('Sesión del organizador al perder la conexión', () => {
  const key = 'invitaciones_token';
  const user = { name: 'Local', role: 'organizer' } as User;
  let auth: AuthService;
  let router: jasmine.SpyObj<Router>;
  let api: jasmine.SpyObj<ApiService>;

  beforeEach(() => {
    localStorage.setItem(key, 'session-1');
    api = jasmine.createSpyObj('api', ['me', 'listEvents', 'listInvitations']);
    router = jasmine.createSpyObj('router', ['navigate', 'createUrlTree'], { url: '/new/events' });
    auth = new AuthService(api, router);
  });

  afterEach(() => localStorage.removeItem(key));

  for (const status of [0, 403, 503, 504]) {
    it('conserva la sesión y vuelve a leer el usuario tras un error ' + status, () => {
      api.me.and.returnValues(throwError(() => ({ status })), of({ user }));
      auth.loadCurrentUser();
      expect(auth.token).toBe('session-1');
      expect(auth.currentUser).toBeNull();
      auth.loadCurrentUser();
      expect(auth.currentUser).toBe(user);
      expect(router.navigate).not.toHaveBeenCalled();
    });
  }

  it('no abre administración ni borra la sesión si no puede verificar el rol', () => {
    api.me.and.returnValue(throwError(() => ({ status: 504 })));
    const guard = new AdminGuard(auth, api, router);
    const result = guard.canActivate();
    if (!isObservable(result)) throw new Error('La validación del rol debe consultar la API');
    result.subscribe();
    expect(router.createUrlTree).toHaveBeenCalledWith(['/new/events']);
    expect(auth.token).toBe('session-1');
  });

  it('borra la sesión si el servidor confirma que ya no es válida', () => {
    api.me.and.returnValues(of({user}), throwError(() => ({ status: 401 })));
    auth.loadCurrentUser();
    auth.loadCurrentUser();
    expect(auth.token).toBeNull();
    expect(auth.currentUser).toBeNull();
  });

  it('ignora respuestas de una sesión anterior y un 401 tardío del interceptor', () => {
    const pending = new Subject<{user: User}>();
    api.me.and.returnValue(pending);
    auth.loadCurrentUser();
    const interceptor = new AuthTokenInterceptor(router, { get: () => auth } as any);
    const handler: HttpHandler = { handle: () => throwError(() => ({ status: 401 })) };
    const result = interceptor.intercept(new HttpRequest('GET', environment.apiUrl + '/events'), handler);
    localStorage.setItem(key, 'session-2');
    pending.next({user});
    pending.error({status:401});
    result.subscribe({error: () => {}});
    expect(auth.token).toBe('session-2');
    expect(auth.currentUser).toBeNull();
    expect(router.navigate).not.toHaveBeenCalled();
  });

  it('vuelve a solicitar los eventos al recuperar la red solo si falló la carga', () => {
    api.listEvents.and.returnValues(throwError(() => ({ status: 0 })), of({ events: [] }));
    api.listInvitations.and.returnValue(of({ invitations: [] }));
    const events = new NewEventsComponent(api, router);
    events.load();
    expect(events.retryEventsOnReconnect).toBeTrue();
    events.onReconnect();
    events.onReconnect();
    expect(events.error).toBe('');
    expect(api.listEvents).toHaveBeenCalledTimes(2);
  });
});
