import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { Subject, takeUntil, forkJoin } from 'rxjs';

import { SharedModule } from '../../../shared/shared.module';
import { AdminService } from '../../../core/services/admin.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { 
  AnalyticsSummary,
  InterviewAnalytics,
  AIUsageAnalytics,
  UserAnalytics
} from '../../../core/models/admin.models';

@Component({
  selector: 'app-analytics',
  standalone: true,
  imports: [CommonModule, SharedModule, ReactiveFormsModule],
  template: `
    <app-page-header
      title="Analytics Dashboard"
      subtitle="Usage statistics and cost tracking">
    </app-page-header>

    <div class="content-container">
      <!-- Date Range Filter -->
      <mat-card class="filter-card">
        <mat-card-content>
          <form [formGroup]="filterForm" class="filter-form">
            <mat-form-field appearance="outline">
              <mat-label>Start Date</mat-label>
              <input matInput [matDatepicker]="startPicker" formControlName="startDate">
              <mat-datepicker-toggle matSuffix [for]="startPicker"></mat-datepicker-toggle>
              <mat-datepicker #startPicker></mat-datepicker>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>End Date</mat-label>
              <input matInput [matDatepicker]="endPicker" formControlName="endDate">
              <mat-datepicker-toggle matSuffix [for]="endPicker"></mat-datepicker-toggle>
              <mat-datepicker #endPicker></mat-datepicker>
            </mat-form-field>

            <button mat-raised-button color="primary" (click)="applyFilter()">
              <mat-icon>filter_list</mat-icon>
              Apply Filter
            </button>

            <button mat-button (click)="resetFilter()">
              <mat-icon>clear</mat-icon>
              Reset
            </button>
          </form>
        </mat-card-content>
      </mat-card>

      <!-- Summary Cards -->
      <div class="summary-grid" *ngIf="summary">
        <mat-card class="summary-card">
          <mat-card-content>
            <div class="summary-content">
              <div class="summary-icon users">
                <mat-icon>people</mat-icon>
              </div>
              <div class="summary-details">
                <h3>{{ summary.totalUsers }}</h3>
                <p>Total Users</p>
                <span class="summary-subtitle">{{ summary.activeUsersCount }} active</span>
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card class="summary-card">
          <mat-card-content>
            <div class="summary-content">
              <div class="summary-icon interviews">
                <mat-icon>video_call</mat-icon>
              </div>
              <div class="summary-details">
                <h3>{{ summary.totalInterviews }}</h3>
                <p>Total Interviews</p>
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card class="summary-card">
          <mat-card-content>
            <div class="summary-content">
              <div class="summary-icon questions">
                <mat-icon>quiz</mat-icon>
              </div>
              <div class="summary-details">
                <h3>{{ summary.totalQuestions }}</h3>
                <p>Questions in Bank</p>
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <mat-card class="summary-card">
          <mat-card-content>
            <div class="summary-content">
              <div class="summary-icon ai-usage">
                <mat-icon>smart_toy</mat-icon>
              </div>
              <div class="summary-details">
                <h3>{{ summary.aiUsageCount | number }}</h3>
                <p>AI Requests</p>
                <span class="summary-subtitle">\${{ summary.aiCostTotal | number:'1.2-2' }} total cost</span>
              </div>
            </div>
          </mat-card-content>
        </mat-card>
      </div>

      <!-- Charts Row 1 -->
      <div class="charts-row">
        <!-- Interview Analytics -->
        <mat-card class="chart-card">
          <mat-card-header>
            <mat-card-title>Interview Analytics</mat-card-title>
          </mat-card-header>
          <mat-card-content *ngIf="interviewAnalytics">
            <div class="chart-stats">
              <div class="stat-item">
                <span class="stat-label">Completed:</span>
                <span class="stat-value">{{ interviewAnalytics.completedInterviews }}</span>
              </div>
              <div class="stat-item">
                <span class="stat-label">Average Rating:</span>
                <span class="stat-value">{{ interviewAnalytics.averageRating | number:'1.1-1' }}/10</span>
              </div>
            </div>

            <!-- Top Technologies -->
            <div class="technology-list" *ngIf="interviewAnalytics.topTechnologies?.length">
              <h4>Top Technologies</h4>
              <div class="tech-item" *ngFor="let tech of interviewAnalytics.topTechnologies.slice(0, 5)">
                <span class="tech-name">{{ tech.technology }}</span>
                <span class="tech-count">{{ tech.count }}</span>
              </div>
            </div>

            <!-- Monthly Interviews Chart Placeholder -->
            <div class="chart-placeholder">
              <mat-icon>bar_chart</mat-icon>
              <p>Monthly Interviews Chart</p>
              <small>Chart implementation would go here</small>
            </div>
          </mat-card-content>
        </mat-card>

        <!-- AI Usage Analytics -->
        <mat-card class="chart-card">
          <mat-card-header>
            <mat-card-title>AI Usage Analytics</mat-card-title>
          </mat-card-header>
          <mat-card-content *ngIf="aiUsageAnalytics">
            <div class="chart-stats">
              <div class="stat-item">
                <span class="stat-label">Total Requests:</span>
                <span class="stat-value">{{ aiUsageAnalytics.totalRequests | number }}</span>
              </div>
              <div class="stat-item">
                <span class="stat-label">Total Cost:</span>
                <span class="stat-value">\${{ aiUsageAnalytics.totalCost | number:'1.2-2' }}</span>
              </div>
            </div>

            <!-- Provider Usage -->
            <div class="provider-list" *ngIf="aiUsageAnalytics.requestsByProvider?.length">
              <h4>Usage by Provider</h4>
              <div class="provider-item" *ngFor="let provider of aiUsageAnalytics.requestsByProvider">
                <div class="provider-info">
                  <span class="provider-name">{{ provider.provider }}</span>
                  <span class="provider-requests">{{ provider.requests }} requests</span>
                </div>
                <div class="provider-success">
                  <span class="success-rate" [class.high]="provider.successRate >= 95" [class.medium]="provider.successRate >= 90 && provider.successRate < 95" [class.low]="provider.successRate < 90">
                    {{ provider.successRate | number:'1.1-1' }}% success
                  </span>
                </div>
              </div>
            </div>

            <!-- Cost Chart Placeholder -->
            <div class="chart-placeholder">
              <mat-icon>pie_chart</mat-icon>
              <p>Cost Distribution Chart</p>
              <small>Chart implementation would go here</small>
            </div>
          </mat-card-content>
        </mat-card>
      </div>

      <!-- Charts Row 2 -->
      <div class="charts-row">
        <!-- User Analytics -->
        <mat-card class="chart-card">
          <mat-card-header>
            <mat-card-title>User Analytics</mat-card-title>
          </mat-card-header>
          <mat-card-content *ngIf="userAnalytics">
            <div class="chart-stats">
              <div class="stat-item">
                <span class="stat-label">Active Users:</span>
                <span class="stat-value">{{ userAnalytics.activeUsers }}</span>
              </div>
            </div>

            <!-- Users by Role -->
            <div class="role-distribution" *ngIf="userAnalytics.usersByRole?.length">
              <h4>Users by Role</h4>
              <div class="role-item" *ngFor="let role of userAnalytics.usersByRole">
                <span class="role-name">{{ role.role }}</span>
                <span class="role-count">{{ role.count }}</span>
              </div>
            </div>

            <!-- User Activity -->
            <div class="activity-list" *ngIf="userAnalytics.userActivity?.length">
              <h4>Most Active Users</h4>
              <div class="activity-item" *ngFor="let user of userAnalytics.userActivity.slice(0, 5)">
                <div class="user-info">
                  <span class="user-name">{{ user.userName }}</span>
                  <span class="user-stats">{{ user.interviewsCount }} interviews, {{ user.questionsCreated }} questions</span>
                </div>
                <span class="last-login">{{ user.lastLoginAt | date:'short' }}</span>
              </div>
            </div>
          </mat-card-content>
        </mat-card>

        <!-- Top AI Users -->
        <mat-card class="chart-card">
          <mat-card-header>
            <mat-card-title>Top AI Users</mat-card-title>
          </mat-card-header>
          <mat-card-content *ngIf="aiUsageAnalytics?.topUsers?.length">
            <div class="top-users-list">
              <div class="user-item" *ngFor="let user of aiUsageAnalytics.topUsers.slice(0, 10)">
                <div class="user-details">
                  <span class="user-name">{{ user.userName }}</span>
                  <span class="user-requests">{{ user.requests }} requests</span>
                </div>
                <span class="user-cost">\${{ user.cost | number:'1.2-2' }}</span>
              </div>
            </div>
          </mat-card-content>
        </mat-card>
      </div>
    </div>
  `,
  styles: [`
    .content-container {
      padding: 0 24px 24px;
    }

    .filter-card {
      margin-bottom: 24px;
    }

    .filter-form {
      display: flex;
      gap: 16px;
      align-items: center;
      flex-wrap: wrap;
    }

    .filter-form mat-form-field {
      min-width: 200px;
    }

    .summary-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }

    .summary-card {
      height: 120px;
    }

    .summary-content {
      display: flex;
      align-items: center;
      gap: 16px;
      height: 100%;
    }

    .summary-icon {
      width: 60px;
      height: 60px;
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      color: white;
    }

    .summary-icon.users {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    }

    .summary-icon.interviews {
      background: linear-gradient(135deg, #f093fb 0%, #f5576c 100%);
    }

    .summary-icon.questions {
      background: linear-gradient(135deg, #4facfe 0%, #00f2fe 100%);
    }

    .summary-icon.ai-usage {
      background: linear-gradient(135deg, #43e97b 0%, #38f9d7 100%);
    }

    .summary-icon mat-icon {
      font-size: 28px;
      width: 28px;
      height: 28px;
    }

    .summary-details h3 {
      margin: 0 0 4px 0;
      font-size: 28px;
      font-weight: 600;
      color: #333;
    }

    .summary-details p {
      margin: 0 0 4px 0;
      font-size: 14px;
      color: #666;
      font-weight: 500;
    }

    .summary-subtitle {
      font-size: 12px;
      color: #999;
    }

    .charts-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(400px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }

    .chart-card {
      min-height: 400px;
    }

    .chart-stats {
      display: flex;
      gap: 24px;
      margin-bottom: 24px;
      padding-bottom: 16px;
      border-bottom: 1px solid #e0e0e0;
    }

    .stat-item {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .stat-label {
      font-size: 12px;
      color: #666;
      font-weight: 500;
    }

    .stat-value {
      font-size: 18px;
      font-weight: 600;
      color: #333;
    }

    .technology-list,
    .provider-list,
    .role-distribution,
    .activity-list {
      margin-bottom: 24px;
    }

    .technology-list h4,
    .provider-list h4,
    .role-distribution h4,
    .activity-list h4 {
      margin: 0 0 12px 0;
      font-size: 14px;
      font-weight: 600;
      color: #333;
    }

    .tech-item,
    .role-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 0;
      border-bottom: 1px solid #f0f0f0;
    }

    .tech-name,
    .role-name {
      font-size: 14px;
      color: #333;
    }

    .tech-count,
    .role-count {
      font-size: 14px;
      font-weight: 600;
      color: #666;
    }

    .provider-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 0;
      border-bottom: 1px solid #f0f0f0;
    }

    .provider-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .provider-name {
      font-size: 14px;
      color: #333;
      font-weight: 500;
    }

    .provider-requests {
      font-size: 12px;
      color: #666;
    }

    .success-rate {
      font-size: 12px;
      padding: 2px 6px;
      border-radius: 10px;
      font-weight: 500;
    }

    .success-rate.high {
      background: #e8f5e8;
      color: #2e7d32;
    }

    .success-rate.medium {
      background: #fff8e1;
      color: #f57c00;
    }

    .success-rate.low {
      background: #ffebee;
      color: #c62828;
    }

    .activity-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 0;
      border-bottom: 1px solid #f0f0f0;
    }

    .user-info {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .user-name {
      font-size: 14px;
      color: #333;
      font-weight: 500;
    }

    .user-stats {
      font-size: 12px;
      color: #666;
    }

    .last-login {
      font-size: 12px;
      color: #999;
    }

    .top-users-list {
      max-height: 300px;
      overflow-y: auto;
    }

    .user-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 0;
      border-bottom: 1px solid #f0f0f0;
    }

    .user-details {
      display: flex;
      flex-direction: column;
      gap: 2px;
    }

    .user-requests {
      font-size: 12px;
      color: #666;
    }

    .user-cost {
      font-size: 14px;
      font-weight: 600;
      color: #333;
    }

    .chart-placeholder {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 200px;
      background: #f5f5f5;
      border-radius: 8px;
      color: #999;
    }

    .chart-placeholder mat-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      margin-bottom: 8px;
    }

    .chart-placeholder p {
      margin: 0 0 4px 0;
      font-size: 16px;
      font-weight: 500;
    }

    .chart-placeholder small {
      font-size: 12px;
    }

    @media (max-width: 768px) {
      .summary-grid {
        grid-template-columns: 1fr;
      }

      .charts-row {
        grid-template-columns: 1fr;
      }

      .filter-form {
        flex-direction: column;
        align-items: stretch;
      }

      .filter-form mat-form-field {
        min-width: auto;
      }
    }
  `]
})
export class AnalyticsComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  summary: AnalyticsSummary | null = null;
  interviewAnalytics: InterviewAnalytics | null = null;
  aiUsageAnalytics: AIUsageAnalytics | null = null;
  userAnalytics: UserAnalytics | null = null;
  
  filterForm: FormGroup;

  constructor(
    private fb: FormBuilder,
    private adminService: AdminService,
    private notificationService: NotificationService,
    private loadingService: LoadingService
  ) {
    this.filterForm = this.createFilterForm();
  }

  ngOnInit(): void {
    //this.loadAnalytics();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createFilterForm(): FormGroup {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 3); // Default to last 3 months

    return this.fb.group({
      startDate: [startDate],
      endDate: [endDate]
    });
  }

  // private loadAnalytics(): void {
  //   this.loadingService.setLoading(true);
    
  //   const startDate = this.filterForm.get('startDate')?.value?.toISOString().split('T')[0];
  //   const endDate = this.filterForm.get('endDate')?.value?.toISOString().split('T')[0];

  //   forkJoin({
  //     summary: this.adminService.getAnalyticsSummary(),
  //     interviews: this.adminService.getInterviewAnalytics(startDate, endDate),
  //     aiUsage: this.adminService.getAIUsageAnalytics(startDate, endDate),
  //     users: this.adminService.getUserAnalytics(startDate, endDate)
  //   }).pipe(takeUntil(this.destroy$))
  //     .subscribe({
  //       next: (responses) => {
  //         if (responses.summary.success) {
  //           this.summary = responses.summary.data;
  //         }
  //         if (responses.interviews.success) {
  //           this.interviewAnalytics = responses.interviews.data;
  //         }
  //         if (responses.aiUsage.success) {
  //           this.aiUsageAnalytics = responses.aiUsage.data;
  //         }
  //         if (responses.users.success) {
  //           this.userAnalytics = responses.users.data;
  //         }
  //         this.loadingService.setLoading(false);
  //       },
  //       error: (error) => {
  //         this.notificationService.showError('Failed to load analytics data');
  //         this.loadingService.setLoading(false);
  //       }
  //     });
  // }

  applyFilter(): void {
    //this.loadAnalytics();
  }

  resetFilter(): void {
    const endDate = new Date();
    const startDate = new Date();
    startDate.setMonth(startDate.getMonth() - 3);
    
    this.filterForm.patchValue({
      startDate,
      endDate
    });
    
    //this.loadAnalytics();
  }
}