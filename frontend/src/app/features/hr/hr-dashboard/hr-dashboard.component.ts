import { Component } from '@angular/core';
import { CommonModule } from '@angular/common';
import { RouterModule } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';

@Component({
  selector: 'app-hr-dashboard',
  standalone: true,
  imports: [CommonModule, RouterModule, MatCardModule, MatButtonModule, MatIconModule],
  template: `
    <div class="dashboard-container">
      <h1>HR Dashboard</h1>
      
      <div class="dashboard-grid">
        <mat-card class="dashboard-card" routerLink="/hr/schedule">
          <mat-card-header>
            <mat-icon mat-card-avatar>schedule</mat-icon>
            <mat-card-title>Schedule Interview</mat-card-title>
            <mat-card-subtitle>Schedule new interviews</mat-card-subtitle>
          </mat-card-header>
        </mat-card>

        <mat-card class="dashboard-card" routerLink="/interviews">
          <mat-card-header>
            <mat-icon mat-card-avatar>list</mat-icon>
            <mat-card-title>Interview List</mat-card-title>
            <mat-card-subtitle>View and manage interviews</mat-card-subtitle>
          </mat-card-header>
        </mat-card>

        <mat-card class="dashboard-card" routerLink="/hr/candidates">
          <mat-card-header>
            <mat-icon mat-card-avatar>person</mat-icon>
            <mat-card-title>Candidate Management</mat-card-title>
            <mat-card-subtitle>Manage candidate data</mat-card-subtitle>
          </mat-card-header>
        </mat-card>

        <mat-card class="dashboard-card" routerLink="/hr/reports">
          <mat-card-header>
            <mat-icon mat-card-avatar>assessment</mat-icon>
            <mat-card-title>Feedback Reports</mat-card-title>
            <mat-card-subtitle>View interview assessments</mat-card-subtitle>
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
export class HRDashboardComponent { }