import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-admin-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="dashboard-container">
      <h1>Super Admin Dashboard</h1>
      
      <div class="dashboard-grid">
        <mat-card class="dashboard-card" routerLink="/admin/users">
          <mat-card-header>
            <mat-icon mat-card-avatar>people</mat-icon>
            <mat-card-title>User Management</mat-card-title>
            <mat-card-subtitle>Manage HRs and Interviewers</mat-card-subtitle>
          </mat-card-header>
        </mat-card>

        <mat-card class="dashboard-card" routerLink="/admin/ai-config">
          <mat-card-header>
            <mat-icon mat-card-avatar>smart_toy</mat-icon>
            <mat-card-title>AI Configuration</mat-card-title>
            <mat-card-subtitle>Configure AI providers and settings</mat-card-subtitle>
          </mat-card-header>
        </mat-card>

        <mat-card class="dashboard-card" routerLink="/admin/questions">
          <mat-card-header>
            <mat-icon mat-card-avatar>quiz</mat-icon>
            <mat-card-title>Question Bank</mat-card-title>
            <mat-card-subtitle>Manage master question repository</mat-card-subtitle>
          </mat-card-header>
        </mat-card>

        <mat-card class="dashboard-card" routerLink="/admin/analytics">
          <mat-card-header>
            <mat-icon mat-card-avatar>analytics</mat-icon>
            <mat-card-title>Analytics</mat-card-title>
            <mat-card-subtitle>View usage statistics and reports</mat-card-subtitle>
          </mat-card-header>
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .dashboard-container {
      padding: 24px;
    }

    .dashboard-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(300px, 1fr));
      gap: 24px;
      margin-top: 24px;
    }

    .dashboard-card {
      cursor: pointer;
      transition: transform 0.2s ease-in-out;
    }

    .dashboard-card:hover {
      transform: translateY(-2px);
    }
  `]
})
export class AdminDashboardComponent { }