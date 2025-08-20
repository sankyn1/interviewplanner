import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map, take } from 'rxjs';

import { AuthService } from '../services/auth.service';
import { UserRole } from '../models/auth.models';

export const RoleGuard: CanActivateFn = (route, state) => {
  const authService = inject(AuthService);
  const router = inject(Router);

  const requiredRoles = route.data?.['roles'] as UserRole[];

  return authService.currentUser$.pipe(
    take(1),
    map(user => {
      if (!user) {
        router.navigate(['/login']);
        return false;
      }

      if (!requiredRoles || requiredRoles.length === 0) {
        return true;
      }

      const hasRequiredRole = requiredRoles.includes(user.role);
      
      if (!hasRequiredRole) {
        // Redirect to appropriate dashboard based on user role
        switch (user.role) {
          case 'SuperAdmin':
            router.navigate(['/admin']);
            break;
          case 'HR':
            router.navigate(['/hr']);
            break;
          case 'Interviewer':
            router.navigate(['/interview']);
            break;
          default:
            router.navigate(['/login']);
        }
        return false;
      }

      return true;
    })
  );
};