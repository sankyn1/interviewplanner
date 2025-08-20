import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { Subject, takeUntil } from 'rxjs';

import { AuthService } from '@core/services/auth.service';
import { User } from '@core/models/auth.models';

@Component({
  selector: 'app-user-menu',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatDividerModule
  ],
  template: `
    <div class="user-menu" *ngIf="currentUser">
      <button mat-button [matMenuTriggerFor]="userMenu" class="user-button">
        <div class="user-info">
          <div class="user-avatar">
            {{ getUserInitials() }}
          </div>
          <div class="user-details">
            <span class="user-name">{{ currentUser.firstName }} {{ currentUser.lastName }}</span>
            <span class="user-role">{{ currentUser.role }}</span>
          </div>
        </div>
        <mat-icon>keyboard_arrow_down</mat-icon>
      </button>

      <mat-menu #userMenu="matMenu" class="user-dropdown">
        <div class="menu-header">
          <div class="user-avatar large">
            {{ getUserInitials() }}
          </div>
          <div class="user-info-detailed">
            <div class="user-name">{{ currentUser.firstName }} {{ currentUser.lastName }}</div>
            <div class="user-email">{{ currentUser.email }}</div>
            <div class="user-role-badge">{{ currentUser.role }}</div>
          </div>
        </div>
        
        <mat-divider></mat-divider>
        
        <button mat-menu-item (click)="navigateToProfile()">
          <mat-icon>person</mat-icon>
          <span>Profile</span>
        </button>
        
        <button mat-menu-item (click)="navigateToSettings()">
          <mat-icon>settings</mat-icon>
          <span>Settings</span>
        </button>
        
        <mat-divider></mat-divider>
        
        <button mat-menu-item (click)="logout()" class="logout-item">
          <mat-icon>logout</mat-icon>
          <span>Logout</span>
        </button>
      </mat-menu>
    </div>
  `,
  styles: [`
    .user-menu {
      display: flex;
      align-items: center;
    }

    .user-button {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 8px;
      transition: background-color 0.2s;
    }

    .user-button:hover {
      background-color: rgba(0, 0, 0, 0.04);
    }

    .user-info {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .user-avatar {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 14px;
      font-weight: 500;
    }

    .user-avatar.large {
      width: 48px;
      height: 48px;
      font-size: 18px;
    }

    .user-details {
      display: flex;
      flex-direction: column;
      align-items: flex-start;
      text-align: left;
    }

    .user-name {
      font-size: 14px;
      font-weight: 500;
      color: #333;
      line-height: 1.2;
    }

    .user-role {
      font-size: 12px;
      color: #666;
      line-height: 1.2;
    }

    .user-dropdown {
      min-width: 280px;
    }

    .menu-header {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px;
      background-color: #f8f9fa;
    }

    .user-info-detailed {
      flex: 1;
    }

    .user-info-detailed .user-name {
      font-size: 16px;
      font-weight: 600;
      margin-bottom: 4px;
    }

    .user-email {
      font-size: 14px;
      color: #666;
      margin-bottom: 8px;
    }

    .user-role-badge {
      display: inline-block;
      padding: 4px 8px;
      background-color: #e3f2fd;
      color: #1976d2;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 500;
    }

    .logout-item {
      color: #d32f2f;
    }

    .logout-item mat-icon {
      color: #d32f2f;
    }

    @media (max-width: 768px) {
      .user-details {
        display: none;
      }
      
      .user-button {
        padding: 8px;
      }
    }
  `]
})
export class UserMenuComponent implements OnInit, OnDestroy {
  currentUser: User | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private authService: AuthService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.authService.currentUser$
      .pipe(takeUntil(this.destroy$))
      .subscribe(user => {
        this.currentUser = user;
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  getUserInitials(): string {
    if (!this.currentUser) return '';
    
    const firstInitial = this.currentUser.firstName?.charAt(0)?.toUpperCase() || '';
    const lastInitial = this.currentUser.lastName?.charAt(0)?.toUpperCase() || '';
    
    return firstInitial + lastInitial;
  }

  navigateToProfile(): void {
    // Navigate to profile page based on user role
    switch (this.currentUser?.role) {
      case 'SuperAdmin':
        this.router.navigate(['/admin/profile']);
        break;
      case 'HR':
        this.router.navigate(['/hr/profile']);
        break;
      case 'Interviewer':
        this.router.navigate(['/interview/profile']);
        break;
      default:
        this.router.navigate(['/profile']);
    }
  }

  navigateToSettings(): void {
    // Navigate to settings page based on user role
    switch (this.currentUser?.role) {
      case 'SuperAdmin':
        this.router.navigate(['/admin/settings']);
        break;
      case 'HR':
        this.router.navigate(['/hr/settings']);
        break;
      case 'Interviewer':
        this.router.navigate(['/interview/settings']);
        break;
      default:
        this.router.navigate(['/settings']);
    }
  }

  logout(): void {
    this.router.navigate(['/logout']);
  }
}