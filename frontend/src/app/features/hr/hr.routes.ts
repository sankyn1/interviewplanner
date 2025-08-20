import { Routes } from '@angular/router';

export const hrRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./hr-dashboard/hr-dashboard.component').then(m => m.HRDashboardComponent)
  },
  {
    path: 'interviews',
    loadComponent: () => import('./interview-list/interview-list.component').then(m => m.InterviewListComponent)
  },
  {
    path: 'schedule',
    loadComponent: () => import('./interview-scheduler/interview-scheduler.component').then(m => m.InterviewSchedulerComponent)
  },
  {
    path: 'candidates',
    loadComponent: () => import('./candidate-manager/candidate-manager.component').then(m => m.CandidateManagerComponent)
  },
  {
    path: 'reports',
    loadComponent: () => import('./feedback-reports/feedback-reports.component').then(m => m.FeedbackReportsComponent)
  }
];