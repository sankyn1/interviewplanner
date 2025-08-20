import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { catchError, map, of } from 'rxjs';

import { environment } from '@environments/environment';

export const GuestGuard: CanActivateFn = (route, state) => {
  const router = inject(Router);
  const http = inject(HttpClient);

  // Extract interview token from route params or query params
  const interviewToken = route.params['token'] || route.queryParams['token'];

  if (!interviewToken) {
    router.navigate(['/login']);
    return false;
  }

  // Validate token format (basic validation)
  if (typeof interviewToken !== 'string' || interviewToken.length < 10) {
    router.navigate(['/login']);
    return false;
  }

  // Validate token with backend
  return http.post<{ valid: boolean, interview_Id: string }>(`${environment.apiUrl}/auth/guest-access`, { token: interviewToken })
    .pipe(
      map(response => {
      console.log('response :', response);
        debugger;
        if (response) {
          // Store guest token for API calls
          sessionStorage.setItem('guest_token', interviewToken);
          sessionStorage.setItem('interview_id', response.interview_Id);
          return true;
        } else {
          router.navigate(['/login']);
          return false;
        }
      }),
      catchError(() => {
        router.navigate(['/login']);
        return of(false);
      })
    );
};