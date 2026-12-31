import { Injectable } from '@angular/core';
import { CanActivate, Router, UrlTree } from '@angular/router';
import { Observable, of } from 'rxjs';
import { map, catchError } from 'rxjs/operators';
import { AuthService } from './auth.service';
import { ApiService } from './api.service';

@Injectable({ providedIn: 'root' })
export class AdminGuard implements CanActivate {
  constructor(
    private auth: AuthService,
    private api: ApiService,
    private router: Router
  ) {}

  canActivate(): Observable<boolean | UrlTree> | Promise<boolean | UrlTree> | boolean | UrlTree {
    const token = this.auth.token;
    if (!token) {
      return this.router.createUrlTree(['/new/login']);
    }

    if (this.auth.currentUser) {
      if (this.auth.currentUser.role === 'admin') {
        return true;
      }
      return this.router.createUrlTree(['/new/unauthorized']);
    }

    return this.api.me().pipe(
      map(({ user }) => {
        if (this.auth.token === token && user && user.role === 'admin') {
          return true;
        }
        return this.router.createUrlTree(['/new/unauthorized']);
      }),
      catchError(error => {
        if (error.status === 401 && this.auth.token === token) this.auth.logout(false);
        if (!this.auth.token) return of(this.router.createUrlTree(['/new/login']));
        // Keep the protected view closed until the server can verify the role.
        return of(this.router.createUrlTree([error.status === 403 ? '/new/unauthorized' : '/new/events']));
      })
    );
  }
}
