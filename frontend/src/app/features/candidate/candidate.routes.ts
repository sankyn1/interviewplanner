import { Routes } from '@angular/router';
import { GuestGuard } from '../../core/guards/guest.guard';

export const candidateRoutes: Routes = [
  {
    path: ':token',
    loadComponent: () => import('./components/guest-access/guest-access.component').then(m => m.GuestAccessComponent),
    canActivate: [GuestGuard]
  },
  {
    path: 'interview',
    loadComponent: () => import('./candidate-interface/candidate-interface.component').then(m => m.CandidateInterfaceComponent)
  }
];