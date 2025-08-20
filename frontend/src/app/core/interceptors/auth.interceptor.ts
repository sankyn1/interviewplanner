import { HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

import { AuthService } from '../services/auth.service';

export const authInterceptor: HttpInterceptorFn = (req, next) => {
  const authService = inject(AuthService);
  const token = authService.getToken();
  const guestToken = sessionStorage.getItem('guest_token');
  debugger;

  // Skip auth for login, refresh, and guest token validation endpoints
  if (req.url.includes('/auth/login') || 
      req.url.includes('/auth/refresh') || 
      req.url.includes('/auth/guest-access')) {
    return next(req);
  }

  // Add guest token for candidate routes
  if (guestToken && req.url.includes('/candidate')) {
    const guestReq = req.clone({
      headers: req.headers.set('Authorization', `Guest ${guestToken}`)
    });
    return next(guestReq);
  }

  // Add JWT token to request if available
  if (token) {
    const authReq = req.clone({
      headers: req.headers.set('Authorization', `Bearer ${token}`)
    });

    return next(authReq).pipe(
      catchError(error => {
        // Handle 401 unauthorized - attempt token refresh
        if (error.status === 401 && !authService.isTokenExpired()) {
          return authService.refreshToken().pipe(
            switchMap(() => {
              // Retry original request with new token
              const newToken = authService.getToken();
              const retryReq = req.clone({
                headers: req.headers.set('Authorization', `Bearer ${newToken}`)
              });
              return next(retryReq);
            }),
            catchError(refreshError => {
              // Refresh failed, logout user
              authService.logout();
              return throwError(() => refreshError);
            })
          );
        }

        return throwError(() => error);
      })
    );
  }

  return next(req);
};