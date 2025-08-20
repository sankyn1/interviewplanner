import { Routes } from '@angular/router';

export const adminRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./admin-dashboard/admin-dashboard.component').then(m => m.AdminDashboardComponent)
  },
  {
    path: 'users',
    loadComponent: () => import('./user-management/user-management.component').then(m => m.UserManagementComponent)
  },
  {
    path: 'ai-config',
    loadComponent: () => import('./ai-configuration/ai-configuration.component').then(m => m.AIConfigurationComponent)
  },
  {
    path: 'questions',
    loadComponent: () => import('./question-bank/question-bank.component').then(m => m.QuestionBankComponent)
  },
  {
    path: 'analytics',
    loadComponent: () => import('./analytics/analytics.component').then(m => m.AnalyticsComponent)
  }
];