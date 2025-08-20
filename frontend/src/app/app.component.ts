import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterOutlet } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBarModule } from '@angular/material/snack-bar';

import { LoadingService } from './core/services/loading.service';
import { NotificationService } from './core/services/notification.service';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [
    CommonModule,
    RouterOutlet,
    MatProgressSpinnerModule,
    MatSnackBarModule
  ],
  template: `
    <div class="app-container">
      <!-- Global loading spinner -->
      <div class="loading-overlay" *ngIf="loadingService.isLoading$ | async">
        <mat-spinner diameter="50"></mat-spinner>
      </div>
      
      <!-- Main application content -->
      <router-outlet></router-outlet>
    </div>
  `,
  styles: [`
    .app-container {
      height: 100vh;
      width: 100vw;
      position: relative;
    }

    .loading-overlay {
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background-color: rgba(0, 0, 0, 0.3);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 9999;
    }
  `]
})
export class AppComponent implements OnInit {
  title = 'Interview App';

  constructor(
    public loadingService: LoadingService,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    // Initialize global services
    this.notificationService.initialize();
  }
}