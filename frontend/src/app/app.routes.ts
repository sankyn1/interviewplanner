import { Routes } from '@angular/router';
import { AuthGuard } from './core/guards/auth.guard';
import { RoleGuard } from './core/guards/role.guard';
import { GuestGuard } from './core/guards/guest.guard';

export const routes: Routes = [
  {
    path: '',
    redirectTo: '/login',
    pathMatch: 'full'
  },
  {
    path: 'login',
    loadComponent: () => import('./features/auth/login/login.component').then(m => m.LoginComponent)
  },
  {
    path: 'logout',
    loadComponent: () => import('./features/auth/logout/logout.component').then(m => m.LogoutComponent)
  },
  {
    path: 'admin',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ['SuperAdmin'] },
    loadChildren: () => import('./features/admin/admin.routes').then(m => m.adminRoutes)
  },
  {
    path: 'hr',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ['HR'] },
    loadChildren: () => import('./features/hr/hr.routes').then(m => m.hrRoutes)
  },
  {
    path: 'interview',
    canActivate: [AuthGuard, RoleGuard],
    data: { roles: ['Interviewer'] },
    loadChildren: () => import('./features/interview/interview.routes').then(m => m.interviewRoutes)
  },
  {
    path: 'candidate',
    canActivate: [GuestGuard],
    loadChildren: () => import('./features/candidate/candidate.routes').then(m => m.candidateRoutes)
  },
  {
    path: '**',
    loadComponent: () => import('./shared/components/not-found/not-found.component').then(m => m.NotFoundComponent)
  }
];