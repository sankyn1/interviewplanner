import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { Sort } from '@angular/material/sort';
import { Subject, takeUntil } from 'rxjs';
import { Router } from '@angular/router';

import { SharedModule } from '../../../shared/shared.module';
import { HRService } from '../../../core/services/hr.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { 
  Interview,
  InterviewFilters
} from '../../../core/models/hr.models';
import { User } from '../../../core/models/auth.models';
import { ExperienceLevel, InterviewStatus, PaginationParams } from '../../../core/models/common.models';
import { TableColumn, TableAction } from '../../../shared/components/data-table/data-table.component';
import { PageAction } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-interview-list',
  standalone: true,
  imports: [CommonModule, SharedModule, ReactiveFormsModule],
  template: `
    <app-page-header
      title="Interview List"
      subtitle="View and manage all scheduled interviews"
      [actions]="pageActions">
    </app-page-header>

    <div class="content-container">
      <!-- Filters -->
      <mat-card class="filters-card">
        <mat-card-content>
          <div class="filters-row">
            <mat-form-field appearance="outline">
              <mat-label>Search</mat-label>
              <input matInput [(ngModel)]="searchTerm" (input)="onSearch()" 
                     placeholder="Search by candidate name or email">
              <mat-icon matSuffix>search</mat-icon>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Status</mat-label>
              <mat-select [(ngModel)]="selectedStatus" (selectionChange)="onFilterChange()">
                <mat-option value="">All Status</mat-option>
                <mat-option value="Scheduled">Scheduled</mat-option>
                <mat-option value="InProgress">In Progress</mat-option>
                <mat-option value="Completed">Completed</mat-option>
                <mat-option value="Cancelled">Cancelled</mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Interviewer</mat-label>
              <mat-select [(ngModel)]="selectedInterviewer" (selectionChange)="onFilterChange()">
                <mat-option value="">All Interviewers</mat-option>
                <mat-option *ngFor="let interviewer of interviewers" [value]="interviewer.id">
                  {{ interviewer.firstName }} {{ interviewer.lastName }}
                </mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Experience Level</mat-label>
              <mat-select [(ngModel)]="selectedExperienceLevel" (selectionChange)="onFilterChange()">
                <mat-option value="">All Levels</mat-option>
                <mat-option value="Junior">Junior</mat-option>
                <mat-option value="Mid">Mid-Level</mat-option>
                <mat-option value="Senior">Senior</mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Technology</mat-label>
              <mat-select [(ngModel)]="selectedTechnology" (selectionChange)="onFilterChange()">
                <mat-option value="">All Technologies</mat-option>
                <mat-option *ngFor="let tech of technologies" [value]="tech">{{ tech }}</mat-option>
              </mat-select>
            </mat-form-field>
          </div>

          <div class="filters-row">
            <mat-form-field appearance="outline">
              <mat-label>Date From</mat-label>
              <input matInput [matDatepicker]="fromPicker" [(ngModel)]="dateFrom" 
                     (dateChange)="onFilterChange()" placeholder="Select start date">
              <mat-datepicker-toggle matSuffix [for]="fromPicker"></mat-datepicker-toggle>
              <mat-datepicker #fromPicker></mat-datepicker>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Date To</mat-label>
              <input matInput [matDatepicker]="toPicker" [(ngModel)]="dateTo" 
                     (dateChange)="onFilterChange()" placeholder="Select end date">
              <mat-datepicker-toggle matSuffix [for]="toPicker"></mat-datepicker-toggle>
              <mat-datepicker #toPicker></mat-datepicker>
            </mat-form-field>

            <button mat-raised-button color="primary" (click)="clearFilters()">
              <mat-icon>clear</mat-icon>
              Clear Filters
            </button>

            <button mat-raised-button color="accent" (click)="exportInterviews()">
              <mat-icon>download</mat-icon>
              Export
            </button>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Statistics Cards -->
      <div class="stats-row">
        <mat-card class="stat-card">
          <mat-card-content>
            <div class="stat-content">
              <div class="stat-number">{{ totalCount }}</div>
              <div class="stat-label">Total Interviews</div>
            </div>
            <mat-icon class="stat-icon">event</mat-icon>
          </mat-card-content>
        </mat-card>

        <mat-card class="stat-card">
          <mat-card-content>
            <div class="stat-content">
              <div class="stat-number">{{ getStatusCount('Scheduled') }}</div>
              <div class="stat-label">Scheduled</div>
            </div>
            <mat-icon class="stat-icon scheduled">schedule</mat-icon>
          </mat-card-content>
        </mat-card>

        <mat-card class="stat-card">
          <mat-card-content>
            <div class="stat-content">
              <div class="stat-number">{{ getStatusCount('InProgress') }}</div>
              <div class="stat-label">In Progress</div>
            </div>
            <mat-icon class="stat-icon in-progress">play_circle</mat-icon>
          </mat-card-content>
        </mat-card>

        <mat-card class="stat-card">
          <mat-card-content>
            <div class="stat-content">
              <div class="stat-number">{{ getStatusCount('Completed') }}</div>
              <div class="stat-label">Completed</div>
            </div>
            <mat-icon class="stat-icon completed">check_circle</mat-icon>
          </mat-card-content>
        </mat-card>
      </div>

      <!-- Interviews Table -->
      <mat-card class="interviews-card">
        <mat-card-header>
          <mat-card-title>Interviews ({{ totalCount }})</mat-card-title>
        </mat-card-header>
        
        <mat-card-content>
          <app-data-table
            [data]="interviews"
            [columns]="tableColumns"
            [actions]="tableActions"
            [totalCount]="totalCount"
            [pageSize]="pageSize"
            [pageIndex]="pageIndex"
            (sortChange)="onSort($event)"
            (pageChange)="onPageChange($event)">
          </app-data-table>
        </mat-card-content>
      </mat-card>

      <!-- Interview Details Dialog -->
      <div class="form-overlay" *ngIf="showDetails" (click)="closeDetails()">
        <div class="form-dialog" (click)="$event.stopPropagation()">
          <h2>Interview Details</h2>
          
          <div class="details-content" *ngIf="selectedInterview">
            <div class="interview-header">
              <div class="interview-info">
                <h3>{{ selectedInterview.candidateName }}</h3>
                <p class="interview-email">{{ selectedInterview.candidateEmail }}</p>
                <p class="interview-date">{{ selectedInterview.scheduledAt | date:'MMM d, y - HH:mm' }}</p>
              </div>
              
              <div class="interview-meta">
                <span class="status-chip" [ngClass]="'status-' + selectedInterview.status.toLowerCase()">
                  {{ selectedInterview.status }}
                </span>
                <span class="experience-chip">{{ selectedInterview.experienceLevel }}</span>
              </div>
            </div>

            <div class="detail-section">
              <h4>Interviewer</h4>
              <div class="interviewer-info">
                <span class="interviewer-name">
                  {{ selectedInterview.interviewer?.firstName }} {{ selectedInterview.interviewer?.lastName }}
                </span>
                <span class="interviewer-email">{{ selectedInterview.interviewer?.email }}</span>
              </div>
            </div>

            <div class="detail-section">
              <h4>Required Technologies</h4>
              <div class="tech-chips">
                <mat-chip *ngFor="let tech of selectedInterview.requiredTechnologies">
                  {{ tech }}
                </mat-chip>
              </div>
            </div>

            <div class="detail-section" *ngIf="selectedInterview.candidateResumeUrl">
              <h4>Candidate Resume</h4>
              <div class="resume-actions">
                <button mat-raised-button color="primary" (click)="viewResume(selectedInterview!)">
                  <mat-icon>description</mat-icon>
                  View Resume
                </button>
              </div>
            </div>

            <div class="detail-section" *ngIf="selectedInterview.meetingLink">
              <h4>Meeting Link</h4>
              <div class="meeting-link">
                <a [href]="selectedInterview.meetingLink" target="_blank" mat-raised-button color="accent">
                  <mat-icon>video_call</mat-icon>
                  Join Meeting
                </a>
              </div>
            </div>

            <div class="detail-section" *ngIf="selectedInterview.session">
              <h4>Session Information</h4>
              <div class="session-info">
                <div class="session-detail">
                  <strong>Started:</strong>
                  <span>{{ selectedInterview.session.startedAt | date:'MMM d, y - HH:mm' }}</span>
                </div>
                <div class="session-detail" *ngIf="selectedInterview.session.endedAt">
                  <strong>Ended:</strong>
                  <span>{{ selectedInterview.session.endedAt | date:'MMM d, y - HH:mm' }}</span>
                </div>
                <div class="session-detail">
                  <strong>Status:</strong>
                  <span>{{ selectedInterview.session.status }}</span>
                </div>
                <div class="session-detail" *ngIf="selectedInterview.session.recordingUrl">
                  <strong>Recording:</strong>
                  <a [href]="selectedInterview.session.recordingUrl" target="_blank" mat-button color="primary">
                    <mat-icon>play_circle</mat-icon>
                    View Recording
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div class="form-actions">
            <button mat-button (click)="closeDetails()">Close</button>
            <button mat-button color="primary" (click)="editInterview(selectedInterview!)" 
                    *ngIf="selectedInterview?.status === 'Scheduled'">
              <mat-icon>edit</mat-icon>
              Edit
            </button>
            <button mat-button color="accent" (click)="rescheduleInterview(selectedInterview!)"
                    *ngIf="selectedInterview?.status === 'Scheduled'">
              <mat-icon>schedule</mat-icon>
              Reschedule
            </button>
            <button mat-button color="warn" (click)="cancelInterview(selectedInterview!)"
                    *ngIf="selectedInterview?.status === 'Scheduled'">
              <mat-icon>cancel</mat-icon>
              Cancel
            </button>
            <button mat-button color="primary" (click)="viewFeedback(selectedInterview!)"
                    *ngIf="selectedInterview?.status === 'Completed'">
              <mat-icon>feedback</mat-icon>
              View Feedback
            </button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .content-container {
      padding: 0 24px 24px;
    }

    .filters-card {
      margin-bottom: 24px;
    }

    .filters-row {
      display: flex;
      gap: 16px;
      align-items: center;
      flex-wrap: wrap;
      margin-bottom: 16px;
    }

    .filters-row:last-child {
      margin-bottom: 0;
    }

    .filters-row mat-form-field {
      min-width: 180px;
    }

    .stats-row {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 16px;
      margin-bottom: 24px;
    }

    .stat-card {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
    }

    .stat-card mat-card-content {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px !important;
    }

    .stat-content {
      display: flex;
      flex-direction: column;
    }

    .stat-number {
      font-size: 32px;
      font-weight: bold;
      line-height: 1;
    }

    .stat-label {
      font-size: 14px;
      opacity: 0.9;
      margin-top: 4px;
    }

    .stat-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
      opacity: 0.7;
    }

    .stat-icon.scheduled {
      color: #2196f3;
    }

    .stat-icon.in-progress {
      color: #ff9800;
    }

    .stat-icon.completed {
      color: #4caf50;
    }

    .interviews-card {
      margin-bottom: 24px;
    }

    .form-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }

    .form-dialog {
      background: white;
      border-radius: 8px;
      padding: 24px;
      width: 90%;
      max-width: 800px;
      max-height: 90vh;
      overflow-y: auto;
    }

    .form-dialog h2 {
      margin: 0 0 24px 0;
      color: #333;
    }

    .details-content {
      margin-bottom: 24px;
    }

    .interview-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      margin-bottom: 24px;
      padding-bottom: 16px;
      border-bottom: 1px solid #e0e0e0;
    }

    .interview-info h3 {
      margin: 0 0 8px 0;
      color: #333;
      font-size: 24px;
    }

    .interview-email {
      margin: 0 0 4px 0;
      color: #666;
      font-size: 16px;
    }

    .interview-date {
      margin: 0;
      color: #666;
      font-size: 14px;
      font-weight: 500;
    }

    .interview-meta {
      display: flex;
      flex-direction: column;
      align-items: flex-end;
      gap: 8px;
    }

    .status-chip {
      padding: 4px 12px;
      border-radius: 16px;
      font-size: 12px;
      font-weight: 500;
    }

    .status-scheduled {
      background: #e3f2fd;
      color: #1565c0;
    }

    .status-inprogress {
      background: #fff3e0;
      color: #e65100;
    }

    .status-completed {
      background: #e8f5e8;
      color: #2e7d32;
    }

    .status-cancelled {
      background: #ffebee;
      color: #c62828;
    }

    .experience-chip {
      padding: 4px 12px;
      border-radius: 16px;
      font-size: 12px;
      font-weight: 500;
      background: #f3e5f5;
      color: #7b1fa2;
    }

    .detail-section {
      margin-bottom: 24px;
    }

    .detail-section h4 {
      margin: 0 0 12px 0;
      color: #333;
      font-size: 16px;
      font-weight: 500;
    }

    .interviewer-info {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .interviewer-name {
      font-weight: 500;
      color: #333;
    }

    .interviewer-email {
      color: #666;
      font-size: 14px;
    }

    .tech-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .resume-actions,
    .meeting-link {
      display: flex;
      gap: 12px;
    }

    .session-info {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .session-detail {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .session-detail strong {
      min-width: 80px;
      color: #333;
    }

    .form-actions {
      display: flex;
      gap: 12px;
      justify-content: flex-end;
      margin-top: 24px;
      padding-top: 16px;
      border-top: 1px solid #e0e0e0;
    }
  `]
})
export class InterviewListComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  interviews: Interview[] = [];
  interviewers: User[] = [];
  technologies: string[] = [];
  totalCount = 0;
  pageSize = 10;
  pageIndex = 0;
  
  // Filters
  searchTerm = '';
  selectedStatus = '';
  selectedInterviewer = '';
  selectedExperienceLevel = '';
  selectedTechnology = '';
  dateFrom: Date | null = null;
  dateTo: Date | null = null;
  
  showDetails = false;
  selectedInterview: Interview | null = null;

  tableColumns: TableColumn[] = [
    { key: 'candidateName', label: 'Candidate', sortable: true },
    { key: 'candidateEmail', label: 'Email', sortable: true },
    { key: 'interviewer', label: 'Interviewer', sortable: false },
    { key: 'scheduledAt', label: 'Date & Time', type: 'datetime', sortable: true },
    { key: 'experienceLevel', label: 'Level', sortable: true },
    { key: 'status', label: 'Status', type: 'status', sortable: true },
    { key: 'requiredTechnologies', label: 'Technologies', type: 'array', sortable: false },
    { key: 'actions', label: 'Actions', type: 'actions' }
  ];

  tableActions: TableAction[] = [
    {
      label: 'View',
      icon: 'visibility',
      color: 'primary',
      action: (interview: Interview) => this.viewInterview(interview)
    },
    {
      label: 'Edit',
      icon: 'edit',
      color: 'primary',
      condition: (interview: Interview) => interview.status === 'Scheduled',
      action: (interview: Interview) => this.editInterview(interview)
    },
    {
      label: 'Join Meeting',
      icon: 'video_call',
      color: 'accent',
      condition: (interview: Interview) => interview.status === 'Scheduled' || interview.status === 'InProgress',
      action: (interview: Interview) => this.joinMeeting(interview)
    },
    {
      label: 'Cancel',
      icon: 'cancel',
      color: 'warn',
      condition: (interview: Interview) => interview.status === 'Scheduled',
      action: (interview: Interview) => this.cancelInterview(interview)
    },
    {
      label: 'View Feedback',
      icon: 'feedback',
      color: 'primary',
      condition: (interview: Interview) => interview.status === 'Completed',
      action: (interview: Interview) => this.viewFeedback(interview)
    }
  ];

  pageActions: PageAction[] = [
    {
      label: 'Schedule Interview',
      icon: 'add',
      color: 'primary',
      action: () => this.scheduleInterview()
    }
  ];

  constructor(
    private hrService: HRService,
    private notificationService: NotificationService,
    private loadingService: LoadingService,
    private dialog: MatDialog,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadInterviews();
    this.loadInterviewers();
    this.loadTechnologies();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private loadInterviews(): void {
    this.loadingService.setLoading(true);
    
    const params: PaginationParams & InterviewFilters = {
      pageNumber: this.pageIndex + 1,
      pageSize: this.pageSize,
      searchTerm: this.searchTerm || undefined,
      status: this.selectedStatus as InterviewStatus || undefined,
      interviewerId: this.selectedInterviewer || undefined,
      experienceLevel: this.selectedExperienceLevel as ExperienceLevel || undefined,
      technology: this.selectedTechnology || undefined,
      dateFrom: this.dateFrom?.toISOString().split('T')[0] || undefined,
      dateTo: this.dateTo?.toISOString().split('T')[0] || undefined
    };

    this.hrService.getInterviews(params)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response) {
            this.interviews = response.items;
            this.totalCount = response.totalCount;
          }
          this.loadingService.setLoading(false);
        },
        error: (error) => {
          this.notificationService.showError('Failed to load interviews');
          this.loadingService.setLoading(false);
        }
      });
  }

  private loadInterviewers(): void {
    this.hrService.getInterviewers()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response) {
            this.interviewers = response;
          }
        },
        error: (error) => {
          this.notificationService.showError('Failed to load interviewers');
        }
      });
  }

  private loadTechnologies(): void {
    this.hrService.getTechnologies()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.technologies = response.data;
          }
        },
        error: (error) => {
          this.notificationService.showError('Failed to load technologies');
        }
      });
  }

  getStatusCount(status: InterviewStatus): number {
    return this.interviews.filter(interview => interview.status === status).length;
  }

  onSearch(): void {
    this.pageIndex = 0;
    this.loadInterviews();
  }

  onFilterChange(): void {
    this.pageIndex = 0;
    this.loadInterviews();
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.selectedStatus = '';
    this.selectedInterviewer = '';
    this.selectedExperienceLevel = '';
    this.selectedTechnology = '';
    this.dateFrom = null;
    this.dateTo = null;
    this.pageIndex = 0;
    this.loadInterviews();
  }

  exportInterviews(): void {
    const filters: InterviewFilters = {
      status: this.selectedStatus as InterviewStatus || undefined,
      interviewerId: this.selectedInterviewer || undefined,
      experienceLevel: this.selectedExperienceLevel as ExperienceLevel || undefined,
      technology: this.selectedTechnology || undefined,
      dateFrom: this.dateFrom?.toISOString().split('T')[0] || undefined,
      dateTo: this.dateTo?.toISOString().split('T')[0] || undefined,
      searchTerm: this.searchTerm || undefined
    };

    this.loadingService.setLoading(true);
    // Implementation would call export service
    this.notificationService.showInfo('Export functionality will be implemented');
    this.loadingService.setLoading(false);
  }

  onSort(sort: Sort): void {
    // Implement sorting logic
    this.loadInterviews();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadInterviews();
  }

  viewInterview(interview: Interview): void {
    this.selectedInterview = interview;
    this.showDetails = true;
  }

  editInterview(interview: Interview): void {
    this.router.navigate(['/hr/schedule'], { 
      queryParams: { edit: interview.id } 
    });
  }

  rescheduleInterview(interview: Interview): void {
    this.router.navigate(['/hr/schedule'], { 
      queryParams: { reschedule: interview.id } 
    });
  }

  cancelInterview(interview: Interview): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Cancel Interview',
        message: `Are you sure you want to cancel the interview with "${interview.candidateName}"?`,
        confirmText: 'Cancel Interview',
        cancelText: 'Keep Interview',
        type: 'warning'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadingService.setLoading(true);
        this.hrService.cancelInterview(interview.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: (response) => {
              if (response.success) {
                this.notificationService.showSuccess('Interview cancelled successfully');
                this.loadInterviews();
                this.closeDetails();
              }
              this.loadingService.setLoading(false);
            },
            error: (error) => {
              this.notificationService.showError('Failed to cancel interview');
              this.loadingService.setLoading(false);
            }
          });
      }
    });
  }

  joinMeeting(interview: Interview): void {
    if (interview.meetingLink) {
      window.open(interview.meetingLink, '_blank');
    } else {
      this.notificationService.showError('Meeting link not available');
    }
  }

  viewFeedback(interview: Interview): void {
    this.router.navigate(['/hr/reports'], { 
      queryParams: { interview: interview.id } 
    });
  }

  scheduleInterview(): void {
    this.router.navigate(['/hr/schedule']);
  }

  viewResume(interview: Interview): void {
    if (interview.candidateResumeUrl) {
      window.open(interview.candidateResumeUrl, '_blank');
    }
  }

  closeDetails(): void {
    this.showDetails = false;
    this.selectedInterview = null;
  }
}