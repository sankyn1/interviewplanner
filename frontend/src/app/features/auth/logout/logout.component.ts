import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatCardModule } from '@angular/material/card';

import { AuthService } from '@core/services/auth.service';
import { NotificationService } from '@core/services/notification.service';

@Component({
  selector: 'app-logout',
  standalone: true,
  imports: [
    CommonModule,
    MatProgressSpinnerModule,
    MatCardModule
  ],
  template: `
    <div class="logout-container">
      <mat-card class="logout-card">
        <mat-card-content>
          <div class="logout-content">
            <mat-spinner diameter="40"></mat-spinner>
            <p>Logging out...</p>
          </div>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .logout-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    }

    .logout-card {
      padding: 40px;
      text-align: center;
    }

    .logout-content {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 20px;
    }

    p {
      margin: 0;
      font-size: 16px;
      color: #666;
    }
  `]
})
export class LogoutComponent implements OnInit {
  constructor(
    private authService: AuthService,
    private router: Router,
    private notificationService: NotificationService
  ) {}

  ngOnInit(): void {
    this.performLogout();
  }

  private performLogout(): void {
    try {
      this.authService.logout();
      this.notificationService.success('Logged out successfully');
    } catch (error) {
      console.error('Logout error:', error);
      this.notificationService.error('Error during logout');
      // Still redirect to login even if there's an error
      this.router.navigate(['/login']);
    }
  }
}