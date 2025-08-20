import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatIconModule } from '@angular/material/icon';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { Subject, takeUntil } from 'rxjs';
import { SharedModule } from '../../../../shared/shared.module';

import { InterviewService } from '../../../../core/services/interview.service';
import { Interview } from '../../../../core/models/interview.models';
import { LoadingSpinnerComponent } from '../../../../shared/components/loading-spinner/loading-spinner.component';

@Component({
  selector: 'app-guest-access',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatProgressSpinnerModule,
    MatIconModule,
    MatSnackBarModule,
    SharedModule
  ],
  template: `
    <div class="guest-access-container">
      <mat-card class="access-card">
        <mat-card-header>
          <mat-card-title>
            <mat-icon>video_call</mat-icon>
            Interview Access
          </mat-card-title>
        </mat-card-header>

        <mat-card-content>
          <div *ngIf="isLoading" class="loading-section">
            <app-loading-spinner></app-loading-spinner>
            <p>Validating your interview access...</p>
          </div>

          <div *ngIf="!isLoading && interview" class="interview-details">
            <h3>Welcome to your interview!</h3>
            <div class="interview-info">
              <div class="info-row">
                <mat-icon>person</mat-icon>
                <span>Candidate: {{ interview.candidateName }}</span>
              </div>
              <div class="info-row">
                <mat-icon>business</mat-icon>
                <span>Interviewer: {{ interview.interviewer?.firstName }} {{ interview.interviewer?.lastName }}</span>
              </div>
              <div class="info-row">
                <mat-icon>schedule</mat-icon>
                <span>Scheduled: {{ interview.scheduledAt | date:'medium' }}</span>
              </div>
              <div class="info-row">
                <mat-icon>code</mat-icon>
                <span>Technologies: {{ interview.requiredTechnologies.join(', ') }}</span>
              </div>
            </div>

            <div class="access-instructions">
              <h4>Before you begin:</h4>
              <ul>
                <li>Ensure you have a stable internet connection</li>
                <li>Allow camera and microphone permissions when prompted</li>
                <li>Find a quiet, well-lit space for the interview</li>
                <li>Have your resume and any relevant documents ready</li>
              </ul>
            </div>

            <div class="consent-section">
              <p class="consent-text">
                <mat-icon>info</mat-icon>
                This interview session will be recorded for evaluation purposes. 
                By proceeding, you consent to the recording of this interview.
              </p>
            </div>
          </div>

          <div *ngIf="!isLoading && error" class="error-section">
            <mat-icon color="warn">error</mat-icon>
            <h3>Access Denied</h3>
            <p>{{ error }}</p>
            <p>Please contact your interviewer or HR representative for assistance.</p>
          </div>
        </mat-card-content>

        <mat-card-actions *ngIf="!isLoading && interview">
          <button 
            mat-raised-button 
            color="primary" 
            (click)="joinInterview()"
            [disabled]="isJoining">
            <mat-icon *ngIf="!isJoining">video_call</mat-icon>
            <mat-spinner *ngIf="isJoining" diameter="20"></mat-spinner>
            {{ isJoining ? 'Joining...' : 'Join Interview' }}
          </button>
        </mat-card-actions>
      </mat-card>
    </div>
  `,
  styles: [`
    .guest-access-container {
      display: flex;
      justify-content: center;
      align-items: center;
      min-height: 100vh;
      padding: 24px;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    }

    .access-card {
      max-width: 600px;
      width: 100%;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.1);
    }

    mat-card-header {
      margin-bottom: 24px;
    }

    mat-card-title {
      display: flex;
      align-items: center;
      gap: 12px;
      font-size: 24px;
    }

    .loading-section {
      text-align: center;
      padding: 40px 0;
    }

    .loading-section p {
      margin-top: 16px;
      color: #666;
    }

    .interview-details h3 {
      color: #333;
      margin-bottom: 24px;
    }

    .interview-info {
      margin-bottom: 24px;
    }

    .info-row {
      display: flex;
      align-items: center;
      gap: 12px;
      margin-bottom: 12px;
      padding: 8px 0;
    }

    .info-row mat-icon {
      color: #666;
      font-size: 20px;
    }

    .access-instructions {
      background: #f5f5f5;
      padding: 16px;
      border-radius: 8px;
      margin-bottom: 24px;
    }

    .access-instructions h4 {
      margin: 0 0 12px 0;
      color: #333;
    }

    .access-instructions ul {
      margin: 0;
      padding-left: 20px;
    }

    .access-instructions li {
      margin-bottom: 8px;
      color: #666;
    }

    .consent-section {
      background: #e3f2fd;
      padding: 16px;
      border-radius: 8px;
      border-left: 4px solid #2196f3;
    }

    .consent-text {
      display: flex;
      align-items: flex-start;
      gap: 12px;
      margin: 0;
      color: #1976d2;
    }

    .consent-text mat-icon {
      margin-top: 2px;
      font-size: 20px;
    }

    .error-section {
      text-align: center;
      padding: 40px 0;
    }

    .error-section mat-icon {
      font-size: 48px;
      height: 48px;
      width: 48px;
      margin-bottom: 16px;
    }

    .error-section h3 {
      color: #f44336;
      margin-bottom: 16px;
    }

    .error-section p {
      color: #666;
      margin-bottom: 8px;
    }

    mat-card-actions {
      padding: 16px 24px;
      justify-content: center;
    }

    mat-card-actions button {
      min-width: 200px;
      height: 48px;
      font-size: 16px;
    }

    mat-spinner {
      margin-right: 8px;
    }
  `]
})
export class GuestAccessComponent implements OnInit, OnDestroy {
  interview: Interview | null = null;
  isLoading = true;
  isJoining = false;
  error: string | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private interviewService: InterviewService,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.validateAccess();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private validateAccess(): void {
    debugger;
    // Get interview ID from session storage (set by guest guard)
    const interviewId = sessionStorage.getItem('interview_id');
    
    if (!interviewId) {
      this.error = 'Invalid interview access token.';
      this.isLoading = false;
      return;
    }

    // Load interview details
    this.interviewService.getInterview(interviewId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response) {
            this.interview = response;
            this.validateInterviewStatus();
          } else {
            this.error = 'Interview not found or access denied.';
          }
          this.isLoading = false;
        },
        error: (error) => {
          console.error('Error loading interview:', error);
          this.error = 'Unable to load interview details. Please try again.';
          this.isLoading = false;
        }
      });
  }

  private validateInterviewStatus(): void {
    if (!this.interview) return;

    const now = new Date();
    const scheduledTime = new Date(this.interview.scheduledAt);
    const timeDiff = scheduledTime.getTime() - now.getTime();
    const hoursDiff = timeDiff / (1000 * 60 * 60);

    // Allow joining 15 minutes before scheduled time
    if (hoursDiff > 0.25) {
      this.error = `Interview is scheduled for ${scheduledTime.toLocaleString()}. Please return at the scheduled time.`;
      return;
    }

    // Don't allow joining more than 2 hours after scheduled time
    if (hoursDiff < -2) {
      this.error = 'This interview session has expired. Please contact your interviewer.';
      return;
    }

    // Check interview status
    if (this.interview.status === 'Cancelled') {
      this.error = 'This interview has been cancelled. Please contact your interviewer.';
      return;
    }

    if (this.interview.status === 'Completed') {
      this.error = 'This interview has already been completed.';
      return;
    }
  }

  joinInterview(): void {
    if (!this.interview) return;

    this.isJoining = true;

    // Navigate to candidate interface
    this.router.navigate(['/candidate', 'interview'], {
      queryParams: { 
        interviewId: this.interview.id,
        token: sessionStorage.getItem('guest_token')
      }
    }).then(() => {
      this.isJoining = false;
    }).catch((error) => {
      console.error('Navigation error:', error);
      this.snackBar.open('Failed to join interview. Please try again.', 'Close', {
        duration: 5000
      });
      this.isJoining = false;
    });
  }
}