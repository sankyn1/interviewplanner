import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Subject, takeUntil, debounceTime, distinctUntilChanged } from 'rxjs';

import { SharedModule } from '../../../shared/shared.module';
import { HRService } from '../../../core/services/hr.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { 
  Interview,
  CreateInterviewRequest,
  UpdateInterviewRequest,
  TimeSlot
} from '../../../core/models/hr.models';
import { User } from '../../../core/models/auth.models';
import { ExperienceLevel, InterviewStatus } from '../../../core/models/common.models';
import { PageAction } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-interview-scheduler',
  standalone: true,
  imports: [CommonModule, SharedModule, ReactiveFormsModule],
  template: `
    <app-page-header
      title="Interview Scheduler"
      subtitle="Schedule and manage interviews with calendar interface"
      [actions]="pageActions">
    </app-page-header>

    <div class="content-container">
      <!-- Calendar View -->
      <mat-card class="calendar-card">
        <mat-card-header>
          <mat-card-title>Interview Calendar</mat-card-title>
          <div class="calendar-controls">
            <button mat-icon-button (click)="previousWeek()">
              <mat-icon>chevron_left</mat-icon>
            </button>
            <span class="week-display">{{ getWeekDisplay() }}</span>
            <button mat-icon-button (click)="nextWeek()">
              <mat-icon>chevron_right</mat-icon>
            </button>
            <button mat-button (click)="goToToday()">Today</button>
          </div>
        </mat-card-header>
        
        <mat-card-content>
          <div class="calendar-grid">
            <div class="time-column">
              <div class="time-header"></div>
              <div *ngFor="let hour of timeSlots" class="time-slot">
                {{ hour }}
              </div>
            </div>
            
            <div *ngFor="let day of weekDays" class="day-column">
              <div class="day-header">
                <div class="day-name">{{ day.name }}</div>
                <div class="day-date">{{ day.date | date:'MMM d' }}</div>
              </div>
              
              <div class="day-slots">
                <div *ngFor="let hour of timeSlots; let i = index" 
                     class="hour-slot"
                     [class.available]="isDaySlotAvailable(day.date, i)"
                     (click)="onTimeSlotClick(day.date, i)">
                  
                  <div *ngFor="let interview of getInterviewsForSlot(day.date, i)" 
                       class="interview-block"
                       [class.scheduled]="interview.status === 'Scheduled'"
                       [class.in-progress]="interview.status === 'InProgress'"
                       [class.completed]="interview.status === 'Completed'"
                       [class.cancelled]="interview.status === 'Cancelled'"
                       (click)="viewInterview(interview, $event)">
                    <div class="interview-title">{{ interview.candidateName }}</div>
                    <div class="interview-time">{{ interview.scheduledAt | date:'HH:mm' }}</div>
                    <div class="interview-interviewer">{{ interview.interviewer?.firstName }} {{ interview.interviewer?.lastName }}</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Interview Form Dialog -->
      <div class="form-overlay" *ngIf="showForm" (click)="closeForm()">
        <div class="form-dialog" (click)="$event.stopPropagation()">
          <form [formGroup]="interviewForm" (ngSubmit)="onSubmit()">
            <h2>{{ editingInterview ? 'Edit' : 'Schedule' }} Interview</h2>
            
            <div class="form-row">
              <mat-form-field appearance="outline">
                <mat-label>Candidate Name</mat-label>
                <input matInput formControlName="candidateName" placeholder="Enter candidate name">
                <mat-error *ngIf="interviewForm.get('candidateName')?.hasError('required')">
                  Candidate name is required
                </mat-error>
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Candidate Email</mat-label>
                <input matInput type="email" formControlName="candidateEmail" placeholder="Enter candidate email">
                <mat-error *ngIf="interviewForm.get('candidateEmail')?.hasError('required')">
                  Candidate email is required
                </mat-error>
                <mat-error *ngIf="interviewForm.get('candidateEmail')?.hasError('email')">
                  Please enter a valid email address
                </mat-error>
              </mat-form-field>
            </div>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Candidate Phone (Optional)</mat-label>
              <input matInput formControlName="candidatePhone" placeholder="Enter candidate phone">
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Interviewer</mat-label>
              <mat-select formControlName="interviewerId" (selectionChange)="onInterviewerChange()">
                <mat-option *ngFor="let interviewer of interviewers" [value]="interviewer.id">
                  {{ interviewer.firstName }} {{ interviewer.lastName }}
                </mat-option>
              </mat-select>
              <mat-error *ngIf="interviewForm.get('interviewerId')?.hasError('required')">
                Interviewer is required
              </mat-error>
            </mat-form-field>

            <div class="form-row">
              <mat-form-field appearance="outline">
                <mat-label>Date</mat-label>
                <input matInput [matDatepicker]="datePicker" formControlName="interviewDate" 
                       (dateChange)="onDateChange()" placeholder="Select date">
                <mat-datepicker-toggle matSuffix [for]="datePicker"></mat-datepicker-toggle>
                <mat-datepicker #datePicker></mat-datepicker>
                <mat-error *ngIf="interviewForm.get('interviewDate')?.hasError('required')">
                  Date is required
                </mat-error>
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Time</mat-label>
                <mat-select formControlName="interviewTime">
                  <mat-option *ngFor="let slot of timeSlots_API" [value]="slot.start">
                    {{ slot.start }} - {{ slot.end }}
                  </mat-option>
                </mat-select>
                <mat-error *ngIf="interviewForm.get('interviewTime')?.hasError('required')">
                  Time is required
                </mat-error>
              </mat-form-field>
            </div>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Experience Level</mat-label>
              <mat-select formControlName="experienceLevel">
                <mat-option value=0>Junior</mat-option>
                <mat-option value=1>Mid-Level</mat-option>
                <mat-option value=2>Senior</mat-option>
              </mat-select>
              <mat-error *ngIf="interviewForm.get('experienceLevel')?.hasError('required')">
                Experience level is required
              </mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Required Technologies</mat-label>
              <mat-chip-grid #chipGrid>
                <mat-chip-row *ngFor="let tech of selectedTechnologies" 
                              (removed)="removeTechnology(tech)">
                  {{ tech }}
                  <button matChipRemove>
                    <mat-icon>cancel</mat-icon>
                  </button>
                </mat-chip-row>
                <input placeholder="Add technology..." 
                       [matChipInputFor]="chipGrid"
                       [matChipInputSeparatorKeyCodes]="separatorKeysCodes"
                       (matChipInputTokenEnd)="addTechnology($event)">
              </mat-chip-grid>
              <mat-hint>Press Enter or comma to add technologies</mat-hint>
            </mat-form-field>

            <app-file-upload
              label="Candidate Resume (Optional)"
              accept=".pdf,.doc,.docx"
              [maxSize]="5242880"
              (fileSelected)="onResumeSelected($event)"
              (fileRemoved)="onResumeRemoved()">
            </app-file-upload>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Notes (Optional)</mat-label>
              <textarea matInput formControlName="notes" rows="3" 
                        placeholder="Additional notes about the interview"></textarea>
            </mat-form-field>

            <div class="form-actions">
              <button type="button" mat-button (click)="closeForm()">Cancel</button>
              <button type="submit" mat-raised-button color="primary" 
                      [disabled]="!interviewForm.valid || isSubmitting">
                {{ editingInterview ? 'Update' : 'Schedule' }}
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Interview Details Dialog -->
      <div class="form-overlay" *ngIf="showDetails" (click)="closeDetails()">
        <div class="form-dialog" (click)="$event.stopPropagation()">
          <h2>Interview Details</h2>
          
          <div class="details-content" *ngIf="selectedInterview">
            <div class="detail-row">
              <strong>Candidate:</strong>
              <span>{{ selectedInterview.candidateName }}</span>
            </div>
            
            <div class="detail-row">
              <strong>Email:</strong>
              <span>{{ selectedInterview.candidateEmail }}</span>
            </div>
            
            <div class="detail-row">
              <strong>Interviewer:</strong>
              <span>{{ selectedInterview.interviewer?.firstName }} {{ selectedInterview.interviewer?.lastName }}</span>
            </div>
            
            <div class="detail-row">
              <strong>Date & Time:</strong>
              <span>{{ selectedInterview.scheduledAt | date:'MMM d, y - HH:mm' }}</span>
            </div>
            
            <div class="detail-row">
              <strong>Experience Level:</strong>
              <span>{{ selectedInterview.experienceLevel }}</span>
            </div>
            
            <div class="detail-row">
              <strong>Technologies:</strong>
              <div class="tech-chips">
                <mat-chip *ngFor="let tech of selectedInterview.requiredTechnologies">
                  {{ tech }}
                </mat-chip>
              </div>
            </div>
            
            <div class="detail-row">
              <strong>Status:</strong>
              <span class="status-chip" [ngClass]="'status-' + selectedInterview.status.toLowerCase()">
                {{ selectedInterview.status }}
              </span>
            </div>
            
            <div class="detail-row" *ngIf="selectedInterview.candidateResumeUrl">
              <strong>Resume:</strong>
              <a [href]="selectedInterview.candidateResumeUrl" target="_blank" mat-button color="primary">
                <mat-icon>description</mat-icon>
                View Resume
              </a>
            </div>
          </div>

          <div class="form-actions">
            <button mat-button (click)="closeDetails()">Close</button>
            <button mat-button color="primary" (click)="editInterview(selectedInterview!)">
              <mat-icon>edit</mat-icon>
              Edit
            </button>
            <button mat-button color="accent" (click)="rescheduleInterview(selectedInterview!)">
              <mat-icon>schedule</mat-icon>
              Reschedule
            </button>
            <button mat-button color="warn" (click)="cancelInterview(selectedInterview!)">
              <mat-icon>cancel</mat-icon>
              Cancel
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

    .calendar-card {
      margin-bottom: 24px;
    }

    .calendar-controls {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .week-display {
      font-weight: 500;
      min-width: 200px;
      text-align: center;
    }

    .calendar-grid {
      display: flex;
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      overflow: hidden;
    }

    .time-column {
      width: 80px;
      border-right: 1px solid #e0e0e0;
    }

    .time-header {
      height: 60px;
      border-bottom: 1px solid #e0e0e0;
      background: #f5f5f5;
    }

    .time-slot {
      height: 60px;
      display: flex;
      align-items: center;
      justify-content: center;
      border-bottom: 1px solid #e0e0e0;
      font-size: 12px;
      color: #666;
      background: #f9f9f9;
    }

    .day-column {
      flex: 1;
      border-right: 1px solid #e0e0e0;
    }

    .day-column:last-child {
      border-right: none;
    }

    .day-header {
      height: 60px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      border-bottom: 1px solid #e0e0e0;
      background: #f5f5f5;
    }

    .day-name {
      font-weight: 500;
      font-size: 14px;
    }

    .day-date {
      font-size: 12px;
      color: #666;
    }

    .day-slots {
      position: relative;
    }

    .hour-slot {
      height: 60px;
      border-bottom: 1px solid #e0e0e0;
      position: relative;
      cursor: pointer;
      transition: background-color 0.2s;
    }

    .hour-slot:hover {
      background-color: #f0f0f0;
    }

    .hour-slot.available {
      background-color: #e8f5e8;
    }

    .interview-block {
      position: absolute;
      left: 2px;
      right: 2px;
      top: 2px;
      bottom: 2px;
      border-radius: 4px;
      padding: 4px 6px;
      font-size: 11px;
      cursor: pointer;
      overflow: hidden;
      z-index: 1;
    }

    .interview-block.scheduled {
      background: #e3f2fd;
      border: 1px solid #2196f3;
      color: #1565c0;
    }

    .interview-block.in-progress {
      background: #fff3e0;
      border: 1px solid #ff9800;
      color: #e65100;
    }

    .interview-block.completed {
      background: #e8f5e8;
      border: 1px solid #4caf50;
      color: #2e7d32;
    }

    .interview-block.cancelled {
      background: #ffebee;
      border: 1px solid #f44336;
      color: #c62828;
    }

    .interview-title {
      font-weight: 500;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
    }

    .interview-time {
      font-size: 10px;
      opacity: 0.8;
    }

    .interview-interviewer {
      font-size: 10px;
      opacity: 0.7;
      white-space: nowrap;
      overflow: hidden;
      text-overflow: ellipsis;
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
      max-width: 700px;
      max-height: 90vh;
      overflow-y: auto;
    }

    .form-dialog h2 {
      margin: 0 0 24px 0;
      color: #333;
    }

    .full-width {
      width: 100%;
      margin-bottom: 16px;
    }

    .form-row {
      display: flex;
      gap: 16px;
      margin-bottom: 16px;
    }

    .form-row mat-form-field {
      flex: 1;
      margin-bottom: 0;
    }

    .form-actions {
      display: flex;
      gap: 12px;
      justify-content: flex-end;
      margin-top: 24px;
      padding-top: 16px;
      border-top: 1px solid #e0e0e0;
    }

    .details-content {
      margin-bottom: 24px;
    }

    .detail-row {
      display: flex;
      align-items: center;
      margin-bottom: 16px;
      gap: 12px;
    }

    .detail-row strong {
      min-width: 120px;
      color: #333;
    }

    .tech-chips {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .status-chip {
      padding: 4px 8px;
      border-radius: 12px;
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
  `]
})
export class InterviewSchedulerComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  interviews: Interview[] = [];
  interviewers: User[] = [];
  technologies: string[] = [];
  
  currentWeekStart = new Date();
  weekDays: { name: string; date: Date }[] = [];
  timeSlots = [
    '09:00', '10:00', '11:00', '12:00', '13:00', 
    '14:00', '15:00', '16:00', '17:00', '18:00'
  ];
  timeSlots_API: TimeSlot[] = [
  {
    start: "09:00",
    end: "09:30",
    available: true,
    interviewerId: "INT-101"
  },
  {
    start: "09:30",
    end: "10:00",
    available: true,
    interviewerId: "INT-101"
  },
  {
    start: "10:00",
    end: "10:30",
    available: true,
    interviewerId: "INT-102"
  },
  {
    start: "10:30",
    end: "11:00",
    available: true,
    interviewerId: "INT-102"
  },
  {
    start: "11:00",
    end: "11:30",
    available: true,
    interviewerId: "INT-103"
  },
  {
    start: "11:30",
    end: "12:00",
    available: true,
    interviewerId: "INT-103"
  }
];
  
  showForm = false;
  showDetails = false;
  editingInterview: Interview | null = null;
  selectedInterview: Interview | null = null;
  isSubmitting = false;
  
  interviewForm: FormGroup;
  selectedTechnologies: string[] = [];
  availableTimeSlots: TimeSlot[] = [];
  selectedResumeFile: File | null = null;
  
  readonly separatorKeysCodes = [13, 188]; // Enter and comma

  pageActions: PageAction[] = [
    {
      label: 'Schedule Interview',
      icon: 'add',
      color: 'primary',
      action: () => this.scheduleInterview()
    }
  ];

  constructor(
    private fb: FormBuilder,
    private hrService: HRService,
    private notificationService: NotificationService,
    private loadingService: LoadingService,
    private dialog: MatDialog
  ) {
    this.interviewForm = this.createForm();
    this.initializeWeek();
  }

  ngOnInit(): void {
    this.loadInterviewers();
    this.loadTechnologies();
    this.loadInterviews();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createForm(): FormGroup {
    return this.fb.group({
      candidateName: ['', Validators.required],
      candidateEmail: ['', [Validators.required, Validators.email]],
      candidatePhone: [''],
      interviewerId: ['', Validators.required],
      interviewDate: ['', Validators.required],
      interviewTime: ['', Validators.required],
      experienceLevel: ['', Validators.required],
      notes: ['']
    });
  }

  private initializeWeek(): void {
    const today = new Date();
    const dayOfWeek = today.getDay();
    const diff = today.getDate() - dayOfWeek + (dayOfWeek === 0 ? -6 : 1); // Adjust for Monday start
    this.currentWeekStart = new Date(today.setDate(diff));
    this.updateWeekDays();
  }

  private updateWeekDays(): void {
    this.weekDays = [];
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    
    for (let i = 0; i < 7; i++) {
      const date = new Date(this.currentWeekStart);
      date.setDate(this.currentWeekStart.getDate() + i);
      this.weekDays.push({
        name: dayNames[i],
        date: new Date(date)
      });
    }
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

  private loadInterviews(): void {
    const startDate = this.weekDays[0].date.toISOString().split('T')[0];
    const endDate = this.weekDays[6].date.toISOString().split('T')[0];
    
    this.hrService.getInterviews({
      pageNumber: 1,
      pageSize: 100,
      dateFrom: startDate,
      dateTo: endDate
    }).pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response) {
            this.interviews = response.items;
          }
        },
        error: (error) => {
          this.notificationService.showError('Failed to load interviews');
        }
      });
  }

  getWeekDisplay(): string {
    const start = this.weekDays[0].date;
    const end = this.weekDays[6].date;
    return `${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`;
  }

  previousWeek(): void {
    this.currentWeekStart.setDate(this.currentWeekStart.getDate() - 7);
    this.updateWeekDays();
    this.loadInterviews();
  }

  nextWeek(): void {
    this.currentWeekStart.setDate(this.currentWeekStart.getDate() + 7);
    this.updateWeekDays();
    this.loadInterviews();
  }

  goToToday(): void {
    this.initializeWeek();
    this.loadInterviews();
  }

  isDaySlotAvailable(date: Date, hourIndex: number): boolean {
    // Check if there are any interviews in this slot
    const interviews = this.getInterviewsForSlot(date, hourIndex);
    return interviews.length === 0;
  }

  getInterviewsForSlot(date: Date, hourIndex: number): Interview[] {
    const targetHour = parseInt(this.timeSlots[hourIndex].split(':')[0]);
    
    return this.interviews.filter(interview => {
      const interviewDate = new Date(interview.scheduledAt);
      return interviewDate.toDateString() === date.toDateString() &&
             interviewDate.getHours() === targetHour;
    });
  }

  onTimeSlotClick(date: Date, hourIndex: number): void {
    if (this.isDaySlotAvailable(date, hourIndex)) {
      this.scheduleInterview(date, hourIndex);
    }
  }

  viewInterview(interview: Interview, event: Event): void {
    event.stopPropagation();
    this.selectedInterview = interview;
    this.showDetails = true;
  }

  scheduleInterview(date?: Date, hourIndex?: number): void {
    this.editingInterview = null;
    this.selectedTechnologies = [];
    this.selectedResumeFile = null;
    this.interviewForm.reset();
    
    if (date && hourIndex !== undefined) {
      this.interviewForm.patchValue({
        interviewDate: date,
        interviewTime: this.timeSlots[hourIndex]
      });
    }
    
    this.showForm = true;
  }

  editInterview(interview: Interview): void {
    this.editingInterview = interview;
    this.selectedTechnologies = [...interview.requiredTechnologies];
    this.selectedResumeFile = null;
    
    const interviewDate = new Date(interview.scheduledAt);
    const interviewTime = interviewDate.toTimeString().substring(0, 5);
    
    this.interviewForm.patchValue({
      candidateName: interview.candidateName,
      candidateEmail: interview.candidateEmail,
      interviewerId: interview.interviewerId,
      interviewDate: interviewDate,
      interviewTime: interviewTime,
      experienceLevel: interview.experienceLevel
    });
    
    this.showDetails = false;
    this.showForm = true;
  }

  rescheduleInterview(interview: Interview): void {
    // Implementation for rescheduling
    this.editInterview(interview);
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

  onInterviewerChange(): void {
    const interviewerId = this.interviewForm.get('interviewerId')?.value;
    const date = this.interviewForm.get('interviewDate')?.value;
    
    if (interviewerId && date) {
      this.loadAvailableTimeSlots(interviewerId, date);
    }
  }

  onDateChange(): void {
    const interviewerId = this.interviewForm.get('interviewerId')?.value;
    const date = this.interviewForm.get('interviewDate')?.value;
    
    if (interviewerId && date) {
      this.loadAvailableTimeSlots(interviewerId, date);
    }
  }

  private loadAvailableTimeSlots(interviewerId: string, date: Date): void {
    debugger;
    const dateString = date.toISOString().split('T')[0];
     this.availableTimeSlots = this.timeSlots_API
    this.hrService.getInterviewerAvailability(interviewerId, dateString)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            //this.availableTimeSlots = response.data;
             this.availableTimeSlots = this.timeSlots_API;
          }
        },
        error: (error) => {
          this.availableTimeSlots = this.timeSlots_API
          this.notificationService.showError('Failed to load available time slots');
        }
      });
  }

  addTechnology(event: any): void {
    const value = (event.value || '').trim();
    if (value && !this.selectedTechnologies.includes(value)) {
      this.selectedTechnologies.push(value);
    }
    event.chipInput!.clear();
  }

  removeTechnology(tech: string): void {
    const index = this.selectedTechnologies.indexOf(tech);
    if (index >= 0) {
      this.selectedTechnologies.splice(index, 1);
    }
  }

  onResumeSelected(file: any): void {
    this.selectedResumeFile = file;
  }

  onResumeRemoved(): void {
    this.selectedResumeFile = null;
  }

  closeForm(): void {
    this.showForm = false;
    this.editingInterview = null;
    this.selectedTechnologies = [];
    this.selectedResumeFile = null;
    this.interviewForm.reset();
  }

  closeDetails(): void {
    this.showDetails = false;
    this.selectedInterview = null;
  }

  onSubmit(): void {
    if (!this.interviewForm.valid || this.selectedTechnologies.length === 0) {
      this.notificationService.showError('Please fill in all required fields and add at least one technology');
      return;
    }

    const formValue = this.interviewForm.value;
    const interviewDate = new Date(formValue.interviewDate);
    const [hours, minutes] = formValue.interviewTime.split(':');
    interviewDate.setHours(parseInt(hours), parseInt(minutes));

    this.isSubmitting = true;
    this.loadingService.setLoading(true);

    if (this.editingInterview) {
      const request: UpdateInterviewRequest = {
        id: this.editingInterview.id,
        candidateName: formValue.candidateName,
        candidateEmail: formValue.candidateEmail,
        candidatePhone: formValue.candidatePhone,
        interviewerId: formValue.interviewerId,
        scheduledAt: interviewDate.toISOString(),
        experienceLevel: formValue.experienceLevel as ExperienceLevel,
        requiredTechnologies: this.selectedTechnologies,
        notes: formValue.notes,
        candidateResumeFile: this.selectedResumeFile || undefined
      };

      this.hrService.updateInterview(request)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response) {
              this.notificationService.showSuccess('Interview updated successfully');
              this.closeForm();
              this.loadInterviews();
            }
            this.isSubmitting = false;
            this.loadingService.setLoading(false);
          },
          error: (error) => {
            this.notificationService.showError('Failed to update interview');
            this.isSubmitting = false;
            this.loadingService.setLoading(false);
          }
        });
    } else {
      const request: CreateInterviewRequest = {
        candidateName: formValue.candidateName,
        candidateEmail: formValue.candidateEmail,
        candidatePhone: formValue.candidatePhone,
        interviewerId: formValue.interviewerId,
        scheduledAt: interviewDate.toISOString(),
        experienceLevel: formValue.experienceLevel as ExperienceLevel,
        requiredTechnologies: this.selectedTechnologies,
        notes: formValue.notes,
        candidateResumeFile: this.selectedResumeFile || undefined
      };

      this.hrService.createInterview(request)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response) {
              this.notificationService.showSuccess('Interview scheduled successfully');
              this.closeForm();
              this.loadInterviews();
            }
            this.isSubmitting = false;
            this.loadingService.setLoading(false);
          },
          error: (error) => {
            this.notificationService.showError('Failed to schedule interview');
            this.isSubmitting = false;
            this.loadingService.setLoading(false);
          }
        });
    }
  }
}