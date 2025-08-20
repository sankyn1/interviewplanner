import { Component, OnInit, OnDestroy, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatCardModule } from '@angular/material/card';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatProgressSpinnerModule } from '@angular/material/progress-spinner';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatChipsModule } from '@angular/material/chips';
import { Subject, takeUntil, interval } from 'rxjs';

import { RecordingService, RecordingState } from '../../../../core/services/recording.service';
import { InterviewService } from '../../../../core/services/interview.service';
import { WebRTCService } from '../../../../core/services/webrtc.service';
import { RecordingConsentDialogComponent, ConsentDialogData, ConsentResult } from '../../../../shared/components/recording-consent-dialog/recording-consent-dialog.component';
import { RecordingStatusComponent } from '../../../../shared/components/recording-status/recording-status.component';
import { TranscriptionDisplayComponent } from '../../../../shared/components/transcription-display/transcription-display.component';
import { FileDownloadComponent } from '../../../../shared/components/file-download/file-download.component';



@Component({
  selector: 'app-recording-controls',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    MatButtonModule,
    MatIconModule,
    MatCardModule,
    MatDialogModule,
    MatProgressSpinnerModule,
    MatSnackBarModule,
    MatTooltipModule,
    MatChipsModule,
    RecordingStatusComponent,
    TranscriptionDisplayComponent,
    FileDownloadComponent
  ],
  template: `
    <div class="recording-controls-container">
      <mat-card class="recording-card" [class.recording]="recordingState.isRecording">
        <mat-card-header>
          <mat-card-title>
            <mat-icon [color]="recordingState.isRecording ? 'warn' : 'primary'">
              {{ recordingState.isRecording ? 'fiber_manual_record' : 'videocam' }}
            </mat-icon>
            Interview Recording
          </mat-card-title>
          <mat-card-subtitle>
            {{ getRecordingStatusText() }}
          </mat-card-subtitle>
        </mat-card-header>

        <mat-card-content>
          <!-- Recording Status -->
          <div class="recording-status">
            <div class="status-indicator" [class]="getStatusClass()">
              <mat-icon>{{ getStatusIcon() }}</mat-icon>
              <span>{{ getDetailedStatus() }}</span>
            </div>
            
            <div class="recording-info" *ngIf="recordingState.isRecording || recordingState.isPaused">
              <div class="recording-duration">
                <mat-icon>schedule</mat-icon>
                <span>{{ formatDuration(recordingState.duration) }}</span>
              </div>
              
              <div class="recording-size" *ngIf="recordingState.size > 0">
                <mat-icon>storage</mat-icon>
                <span>{{ formatFileSize(recordingState.size) }}</span>
              </div>
            </div>
          </div>

          <!-- Consent Status -->
          <div class="consent-status" *ngIf="!consentGiven && !recordingState.isRecording">
            <mat-icon color="warn">warning</mat-icon>
            <span>Recording consent required from all participants</span>
          </div>

          <!-- Participants Consent -->
          <div class="participants-consent" *ngIf="showParticipantStatus">
            <h4>Participant Consent Status:</h4>
            <div class="consent-list">
              <div 
                *ngFor="let participant of participants"
                class="participant-consent">
                <span class="participant-name">{{ participant.name }}</span>
                <mat-chip 
                  [class]="participant.consentGiven ? 'consent-given' : 'consent-pending'">
                  <mat-icon>{{ participant.consentGiven ? 'check_circle' : 'schedule' }}</mat-icon>
                  {{ participant.consentGiven ? 'Consented' : 'Pending' }}
                </mat-chip>
              </div>
            </div>
          </div>

          <!-- Error Display -->
          <div class="error-display" *ngIf="recordingState.error">
            <mat-icon color="warn">error</mat-icon>
            <span>{{ recordingState.error }}</span>
          </div>
        </mat-card-content>

        <mat-card-actions>
          <!-- Start Recording -->
          <button 
            *ngIf="!recordingState.isRecording && !recordingState.isPaused"
            mat-raised-button 
            color="primary"
            (click)="startRecording()"
            [disabled]="!canStartRecording()">
            <mat-icon>play_arrow</mat-icon>
            Start Recording
          </button>

          <!-- Pause Recording -->
          <button 
            *ngIf="recordingState.isRecording"
            mat-raised-button 
            color="accent"
            (click)="pauseRecording()">
            <mat-icon>pause</mat-icon>
            Pause
          </button>

          <!-- Resume Recording -->
          <button 
            *ngIf="recordingState.isPaused"
            mat-raised-button 
            color="primary"
            (click)="resumeRecording()">
            <mat-icon>play_arrow</mat-icon>
            Resume
          </button>

          <!-- Stop Recording -->
          <button 
            *ngIf="recordingState.isRecording || recordingState.isPaused"
            mat-raised-button 
            color="warn"
            (click)="stopRecording()">
            <mat-icon>stop</mat-icon>
            Stop Recording
          </button>

          <!-- Request Consent -->
          <button 
            *ngIf="!consentGiven && !recordingState.isRecording"
            mat-stroked-button 
            color="primary"
            (click)="requestConsent()">
            <mat-icon>how_to_reg</mat-icon>
            Request Consent
          </button>

          <!-- Download Recording -->
          <button 
            *ngIf="lastRecordingBlob"
            mat-stroked-button
            (click)="downloadRecording()">
            <mat-icon>download</mat-icon>
            Download
          </button>
        </mat-card-actions>
      </mat-card>

      <!-- Recording Quality Settings -->
      <mat-card class="quality-settings" *ngIf="showAdvancedSettings">
        <mat-card-header>
          <mat-card-title>Recording Settings</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <div class="quality-options">
            <div class="quality-option">
              <strong>Video Quality:</strong>
              <mat-chip-listbox [(ngModel)]="selectedVideoQuality">
                <mat-chip-option value="720p">720p</mat-chip-option>
                <mat-chip-option value="1080p">1080p</mat-chip-option>
                <mat-chip-option value="4k">4K</mat-chip-option>
              </mat-chip-listbox>
            </div>
            
            <div class="quality-option">
              <strong>Audio Quality:</strong>
              <mat-chip-listbox [(ngModel)]="selectedAudioQuality">
                <mat-chip-option value="standard">Standard</mat-chip-option>
                <mat-chip-option value="high">High</mat-chip-option>
              </mat-chip-listbox>
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Recording Progress -->
      <div class="recording-progress" *ngIf="isProcessing">
        <mat-spinner diameter="24"></mat-spinner>
        <span>{{ processingMessage }}</span>
      </div>

      <!-- Recording Status Component -->
      <app-recording-status 
        [interviewId]="interviewId"
        [showParticipants]="showParticipantStatus"
        [showStats]="true">
      </app-recording-status>

      <!-- Transcription Display Component -->
      <app-transcription-display 
        [interviewId]="interviewId"
        [allowEditing]="false"
        [showStats]="true"
        [autoStart]="false">
      </app-transcription-display>

      <!-- File Download Component -->
      <app-file-download 
        [interviewId]="interviewId"
        [showGenerationOptions]="true">
      </app-file-download>
    </div>
  `,
  styles: [`
    .recording-controls-container {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 16px;
    }

    .recording-card {
      transition: all 0.3s ease;
    }

    .recording-card.recording {
      border-left: 4px solid #f44336;
      background-color: #fff5f5;
    }

    .recording-card .mat-card-title {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .recording-status {
      display: flex;
      flex-direction: column;
      gap: 12px;
      margin-bottom: 16px;
    }

    .status-indicator {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 12px;
      border-radius: 4px;
      font-weight: 500;
    }

    .status-indicator.idle {
      background-color: #f5f5f5;
      color: #666;
    }

    .status-indicator.recording {
      background-color: #ffebee;
      color: #d32f2f;
      animation: pulse 2s infinite;
    }

    .status-indicator.paused {
      background-color: #fff3e0;
      color: #f57c00;
    }

    .status-indicator.processing {
      background-color: #e3f2fd;
      color: #1976d2;
    }

    .status-indicator.error {
      background-color: #ffebee;
      color: #d32f2f;
    }

    @keyframes pulse {
      0% { opacity: 1; }
      50% { opacity: 0.7; }
      100% { opacity: 1; }
    }

    .recording-info {
      display: flex;
      gap: 24px;
      align-items: center;
      font-size: 14px;
      color: #666;
    }

    .recording-duration, .recording-size {
      display: flex;
      align-items: center;
      gap: 4px;
    }

    .recording-duration mat-icon, .recording-size mat-icon {
      font-size: 18px;
      width: 18px;
      height: 18px;
    }

    .consent-status {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px;
      background-color: #fff3e0;
      border-radius: 4px;
      color: #f57c00;
      margin-bottom: 16px;
    }

    .participants-consent {
      margin-bottom: 16px;
    }

    .participants-consent h4 {
      margin: 0 0 12px 0;
      font-size: 14px;
      color: #666;
    }

    .consent-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .participant-consent {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px 12px;
      background-color: #f9f9f9;
      border-radius: 4px;
    }

    .participant-name {
      font-weight: 500;
    }

    .consent-given {
      background-color: #e8f5e8;
      color: #2e7d32;
    }

    .consent-pending {
      background-color: #fff3e0;
      color: #f57c00;
    }

    .consent-given mat-icon, .consent-pending mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      margin-right: 4px;
    }

    .error-display {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px;
      background-color: #ffebee;
      border-radius: 4px;
      color: #d32f2f;
      margin-bottom: 16px;
    }

    .mat-card-actions {
      display: flex;
      gap: 8px;
      flex-wrap: wrap;
    }

    .mat-card-actions button {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .quality-settings {
      background-color: #fafafa;
    }

    .quality-options {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .quality-option {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }

    .quality-option strong {
      font-size: 14px;
      color: #333;
    }

    .recording-progress {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 16px;
      background-color: #e3f2fd;
      border-radius: 4px;
      color: #1976d2;
    }
  `]
})
export class RecordingControlsComponent implements OnInit, OnDestroy {
  @Input() interviewId!: string;
  @Input() showAdvancedSettings = false;
  @Input() showParticipantStatus = true;
  @Output() recordingStarted = new EventEmitter<void>();
  @Output() recordingStopped = new EventEmitter<Blob>();
  @Output() consentStatusChanged = new EventEmitter<boolean>();

  recordingState: RecordingState = {
    isRecording: false,
    isPaused: false,
    duration: 0,
    size: 0
  };

  consentGiven = false;
  isProcessing = false;
  processingMessage = '';
  lastRecordingBlob?: Blob;
  
  selectedVideoQuality = '1080p';
  selectedAudioQuality = 'high';

  participants = [
    { name: 'Interviewer', consentGiven: true },
    { name: 'Candidate', consentGiven: false }
  ];

  private destroy$ = new Subject<void>();
  private currentStream?: MediaStream;

  constructor(
    private recordingService: RecordingService,
    private interviewService: InterviewService,
    private webrtcService: WebRTCService,
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.setupSubscriptions();
    this.checkRecordingSupport();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.recordingService.cleanup();
  }

  private setupSubscriptions(): void {
    // Recording state updates
    this.recordingService.recordingState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        this.recordingState = state;
      });

    // Recording data (when recording stops)
    this.recordingService.recordingData$
      .pipe(takeUntil(this.destroy$))
      .subscribe(blob => {
        this.lastRecordingBlob = blob;
        this.recordingStopped.emit(blob);
        this.uploadRecording(blob);
      });

    // Recording errors
    this.recordingService.error$
      .pipe(takeUntil(this.destroy$))
      .subscribe(error => {
        this.showError(error);
      });

    // Local stream updates
    this.webrtcService.localStream$
      .pipe(takeUntil(this.destroy$))
      .subscribe(stream => {
        this.currentStream = stream || undefined;
      });

    // Recording status from SignalR
    this.interviewService.recordingStatus$
      .pipe(takeUntil(this.destroy$))
      .subscribe(status => {
        console.log('Recording status update:', status);
      });
  }

  private checkRecordingSupport(): void {
    if (!this.recordingService.isRecordingSupported()) {
      this.showError('Recording is not supported in this browser');
    }
  }

  async requestConsent(): Promise<void> {
    const dialogData: ConsentDialogData = {
      participantName: 'Interview Participant',
      interviewTitle: `Interview Session ${this.interviewId}`,
      recordingTypes: [
        'Video and audio from all participants',
        'Screen sharing and presentation content',
        'Code editor interactions and shared documents',
        'Chat messages and interview questions'
      ],
      retentionPeriod: '90 days',
      contactEmail: 'privacy@company.com'
    };

    const dialogRef = this.dialog.open(RecordingConsentDialogComponent, {
      width: '700px',
      disableClose: true,
      data: dialogData
    });

    const result: ConsentResult = await dialogRef.afterClosed().toPromise();
    
    if (result?.consented) {
      this.consentGiven = true;
      this.participants[1].consentGiven = true; // Assume candidate gave consent
      this.consentStatusChanged.emit(true);
      this.showSuccess('Recording consent granted');
      
      // Notify other participants
      await this.interviewService.sendRecordingUpdate(
        this.interviewId, 
        'consent-granted', 
        true
      );
    } else {
      this.consentGiven = false;
      this.consentStatusChanged.emit(false);
      this.showError('Recording consent denied');
    }
  }

  async startRecording(): Promise<void> {
    if (!this.canStartRecording()) {
      this.showError('Cannot start recording - check consent and media access');
      return;
    }

    try {
      this.isProcessing = true;
      this.processingMessage = 'Starting recording...';

      // Get media stream
      if (!this.currentStream) {
        this.currentStream = await this.webrtcService.getUserMedia();
      }

      // Configure recording based on quality settings
      const config = this.getRecordingConfig();
      
      await this.recordingService.startRecording(this.currentStream, config);
      
      this.recordingStarted.emit();
      this.showSuccess('Recording started');
      
      // Notify other participants
      await this.interviewService.sendRecordingUpdate(
        this.interviewId, 
        'started'
      );

    } catch (error) {
      console.error('Error starting recording:', error);
      this.showError('Failed to start recording');
    } finally {
      this.isProcessing = false;
      this.processingMessage = '';
    }
  }

  pauseRecording(): void {
    try {
      this.recordingService.pauseRecording();
      this.showSuccess('Recording paused');
    } catch (error) {
      this.showError('Failed to pause recording');
    }
  }

  resumeRecording(): void {
    try {
      this.recordingService.resumeRecording();
      this.showSuccess('Recording resumed');
    } catch (error) {
      this.showError('Failed to resume recording');
    }
  }

  async stopRecording(): Promise<void> {
    try {
      this.isProcessing = true;
      this.processingMessage = 'Stopping recording...';

      const blob = await this.recordingService.stopRecording();
      this.showSuccess('Recording stopped');
      
      // Notify other participants
      await this.interviewService.sendRecordingUpdate(
        this.interviewId, 
        'stopped'
      );

    } catch (error) {
      console.error('Error stopping recording:', error);
      this.showError('Failed to stop recording');
    } finally {
      this.isProcessing = false;
      this.processingMessage = '';
    }
  }

  downloadRecording(): void {
    if (this.lastRecordingBlob) {
      const filename = `interview-${this.interviewId}-${new Date().toISOString().split('T')[0]}.webm`;
      this.recordingService.downloadRecording(this.lastRecordingBlob, filename);
      this.showSuccess('Recording download started');
    }
  }

  canStartRecording(): boolean {
    return this.consentGiven && 
           !this.recordingState.isRecording && 
           !this.recordingState.isPaused &&
           this.recordingService.isRecordingSupported();
  }

  getRecordingStatusText(): string {
    if (this.recordingState.isRecording) {
      return 'Recording in progress';
    } else if (this.recordingState.isPaused) {
      return 'Recording paused';
    } else if (this.recordingState.error) {
      return 'Recording error';
    } else {
      return 'Ready to record';
    }
  }

  getDetailedStatus(): string {
    if (this.recordingState.isRecording) {
      return 'Recording active';
    } else if (this.recordingState.isPaused) {
      return 'Recording paused';
    } else if (this.isProcessing) {
      return 'Processing...';
    } else if (this.recordingState.error) {
      return 'Error occurred';
    } else {
      return 'Ready';
    }
  }

  getStatusClass(): string {
    if (this.recordingState.isRecording) {
      return 'recording';
    } else if (this.recordingState.isPaused) {
      return 'paused';
    } else if (this.isProcessing) {
      return 'processing';
    } else if (this.recordingState.error) {
      return 'error';
    } else {
      return 'idle';
    }
  }

  getStatusIcon(): string {
    if (this.recordingState.isRecording) {
      return 'fiber_manual_record';
    } else if (this.recordingState.isPaused) {
      return 'pause';
    } else if (this.isProcessing) {
      return 'hourglass_empty';
    } else if (this.recordingState.error) {
      return 'error';
    } else {
      return 'videocam';
    }
  }

  formatDuration(seconds: number): string {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;

    if (hours > 0) {
      return `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    } else {
      return `${minutes.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
    }
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  private getRecordingConfig(): any {
    const qualityConfigs = {
      '720p': { videoBitsPerSecond: 1500000 },
      '1080p': { videoBitsPerSecond: 2500000 },
      '4k': { videoBitsPerSecond: 8000000 }
    };

    const audioConfigs = {
      'standard': { audioBitsPerSecond: 128000 },
      'high': { audioBitsPerSecond: 256000 }
    };

    return {
      ...qualityConfigs[this.selectedVideoQuality as keyof typeof qualityConfigs],
      ...audioConfigs[this.selectedAudioQuality as keyof typeof audioConfigs]
    };
  }

  private async uploadRecording(blob: Blob): Promise<void> {
    try {
      this.isProcessing = true;
      this.processingMessage = 'Uploading recording...';

      const url = await this.recordingService.uploadRecording(blob, this.interviewId);
      this.showSuccess('Recording uploaded successfully');
      
    } catch (error) {
      console.error('Error uploading recording:', error);
      this.showError('Failed to upload recording');
    } finally {
      this.isProcessing = false;
      this.processingMessage = '';
    }
  }

  private showSuccess(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 3000,
      panelClass: ['success-snackbar']
    });
  }

  private showError(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 5000,
      panelClass: ['error-snackbar']
    });
  }
}