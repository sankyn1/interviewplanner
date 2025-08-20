import { Routes } from '@angular/router';

export const interviewRoutes: Routes = [
  {
    path: '',
    loadComponent: () => import('./interview-dashboard/interview-dashboard.component').then(m => m.InterviewDashboardComponent)
  },
  {
    path: 'room/:id',
    loadComponent: () => import('./interview-room/interview-room.component').then(m => m.InterviewRoomComponent)
  },
  {
    path: 'feedback/:sessionId',
    loadComponent: () => import('./feedback-form/feedback-form.component').then(m => m.FeedbackFormComponent)
  }
];