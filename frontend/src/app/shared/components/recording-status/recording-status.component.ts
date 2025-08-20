import { Component, OnInit, OnDestroy, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatChipsModule } from '@angular/material/chips';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subject, takeUntil, interval } from 'rxjs';

import { RecordingService, RecordingState } from '../../../core/services/recording.service';
import { SocketService, RecordingNotification } from '../../../core/services/socket.service';

export interface RecordingStatusInfo {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  fileSize: number;
  quality: string;
  participants: ParticipantRecordingStatus[];
  error?: string;
}

export interface ParticipantRecordingStatus {
  id: string;
  name: string;
  role: 'interviewer' | 'candidate';
  isRecording: boolean;
  hasConsented: boolean;
  connectionQuality: 'excellent' | 'good' | 'fair' | 'poor';
}

@Component({
  selector: 'app-recording-status',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatIconModule,
    MatChipsModule,
    MatProgressBarModule,
    MatTooltipModule
  ],
  template: `
    <div class="recording-status-container">
      <!-- Main Recording Status -->
      <mat-card class="status-card" [class.recording]="recordingStatus.isRecording">
        <div class="status-header">
          <div class="status-indicator">
            <mat-icon 
              class="status-icon"
              [class]="getStatusIconClass()"
              [matTooltip]="getStatusTooltip()">
              {{ getStatusIcon() }}
            </mat-icon>
            <span class="status-text">{{ getStatusText() }}</span>
          </div>
          
          <div class="recording-info" *ngIf="recordingStatus.isRecording || recordingStatus.isPaused">
            <mat-chip class="duration-chip">
              <mat-icon>schedule</mat-icon>
              {{ formatDuration(recordingStatus.duration) }}
            </mat-chip>
            
            <mat-chip class="size-chip" *ngIf="recordingStatus.fileSize > 0">
              <mat-icon>storage</mat-icon>
              {{ formatFileSize(recordingStatus.fileSize) }}
            </mat-chip>
            
            <mat-chip class="quality-chip">
              <mat-icon>hd</mat-icon>
              {{ recordingStatus.quality }}
            </mat-chip>
          </div>
        </div>

        <!-- Recording Progress Bar -->
        <div class="progress-section" *ngIf="recordingStatus.isRecording">
          <mat-progress-bar 
            mode="indeterminate" 
            class="recording-progress">
          </mat-progress-bar>
          <div class="progress-text">
            <span>Recording in progress...</span>
            <span class="pulse-indicator">●</span>
          </div>
        </div>

        <!-- Error Display -->
        <div class="error-section" *ngIf="recordingStatus.error">
          <mat-icon color="warn">error</mat-icon>
          <span>{{ recordingStatus.error }}</span>
        </div>
      </mat-card>

      <!-- Participants Recording Status -->
      <mat-card class="participants-card" *ngIf="showParticipants && recordingStatus.participants.length > 0">
        <div class="participants-header">
          <mat-icon>people</mat-icon>
          <h4>Participant Recording Status</h4>
        </div>
        
        <div class="participants-list">
          <div 
            *ngFor="let participant of recordingStatus.participants"
            class="participant-item"
            [class.recording]="participant.isRecording"
            [class.no-consent]="!participant.hasConsented">
            
            <div class="participant-info">
              <mat-icon class="participant-icon" [class]="getRoleClass(participant.role)">
                {{ getRoleIcon(participant.role) }}
              </mat-icon>
              <span class="participant-name">{{ participant.name }}</span>
            </div>
            
            <div class="participant-status">
              <!-- Recording Status -->
              <mat-chip 
                class="recording-chip"
                [class]="getRecordingChipClass(participant)">
                <mat-icon>{{ getRecordingIcon(participant) }}</mat-icon>
                {{ getRecordingText(participant) }}
              </mat-chip>
              
              <!-- Connection Quality -->
              <mat-chip 
                class="quality-chip"
                [class]="getQualityChipClass(participant.connectionQuality)"
                [matTooltip]="'Connection: ' + participant.connectionQuality">
                <mat-icon>{{ getQualityIcon(participant.connectionQuality) }}</mat-icon>
              </mat-chip>
              
              <!-- Consent Status -->
              <mat-chip 
                class="consent-chip"
                [class]="getConsentChipClass(participant.hasConsented)"
                [matTooltip]="participant.hasConsented ? 'Consent given' : 'Consent required'">
                <mat-icon>{{ getConsentIcon(participant.hasConsented) }}</mat-icon>
              </mat-chip>
            </div>
          </div>
        </div>
      </mat-card>

      <!-- Recording Statistics -->
      <mat-card class="stats-card" *ngIf="showStats && (recordingStatus.isRecording || recordingStatus.duration > 0)">
        <div class="stats-header">
          <mat-icon>analytics</mat-icon>
          <h4>Recording Statistics</h4>
        </div>
        
        <div class="stats-grid">
          <div class="stat-item">
            <mat-icon>schedule</mat-icon>
            <div class="stat-content">
              <span class="stat-label">Duration</span>
              <span class="stat-value">{{ formatDuration(recordingStatus.duration) }}</span>
            </div>
          </div>
          
          <div class="stat-item" *ngIf="recordingStatus.fileSize > 0">
            <mat-icon>storage</mat-icon>
            <div class="stat-content">
              <span class="stat-label">File Size</span>
              <span class="stat-value">{{ formatFileSize(recordingStatus.fileSize) }}</span>
            </div>
          </div>
          
          <div class="stat-item">
            <mat-icon>people</mat-icon>
            <div class="stat-content">
              <span class="stat-label">Participants</span>
              <span class="stat-value">{{ getActiveParticipantsCount() }}</span>
            </div>
          </div>
          
          <div class="stat-item">
            <mat-icon>check_circle</mat-icon>
            <div class="stat-content">
              <span class="stat-label">Consented</span>
              <span class="stat-value">{{ getConsentedParticipantsCount() }}/{{ recordingStatus.participants.length }}</span>
            </div>
          </div>
        </div>
      </mat-card>

      <!-- Recording Quality Indicator -->
      <div class="quality-indicator" *ngIf="recordingStatus.isRecording">
        <div class="quality-bars">
          <div class="quality-bar" [class.active]="true"></div>
          <div class="quality-bar" [class.active]="getQualityLevel() >= 2"></div>
          <div class="quality-bar" [class.active]="getQualityLevel() >= 3"></div>
          <div class="quality-bar" [class.active]="getQualityLevel() >= 4"></div>
          <div class="quality-bar" [class.active]="getQualityLevel() >= 5"></div>
        </div>
        <span class="quality-text">{{ recordingStatus.quality }}</span>
      </div>
    </div>
  `,
  styles: [`
    .recording-status-container {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }

    .status-card {
      transition: all 0.3s ease;
    }

    .status-card.recording {
      border-left: 4px solid #f44336;
      background-color: #fff5f5;
    }

    .status-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 16px;
    }

    .status-indicator {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .status-icon {
      font-size: 24px;
      width: 24px;
      height: 24px;
    }

    .status-icon.recording {
      color: #f44336;
      animation: pulse 2s infinite;
    }

    .status-icon.paused {
      color: #ff9800;
    }

    .status-icon.stopped {
      color: #666;
    }

    .status-icon.error {
      color: #f44336;
    }

    .status-text {
      font-size: 16px;
      font-weight: 500;
      color: #333;
    }

    .recording-info {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    .duration-chip, .size-chip, .quality-chip {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      height: 28px;
    }

    .duration-chip {
      background-color: #e3f2fd;
      color: #1976d2;
    }

    .size-chip {
      background-color: #f3e5f5;
      color: #7b1fa2;
    }

    .quality-chip {
      background-color: #e8f5e8;
      color: #388e3c;
    }

    .progress-section {
      margin-bottom: 16px;
    }

    .recording-progress {
      margin-bottom: 8px;
    }

    .progress-text {
      display: flex;
      justify-content: space-between;
      align-items: center;
      font-size: 14px;
      color: #666;
    }

    .pulse-indicator {
      color: #f44336;
      animation: pulse 1s infinite;
    }

    .error-section {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px;
      background-color: #ffebee;
      border-radius: 4px;
      color: #d32f2f;
    }

    .participants-card, .stats-card {
      background-color: #fafafa;
    }

    .participants-header, .stats-header {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-bottom: 16px;
      padding-bottom: 8px;
      border-bottom: 1px solid #e0e0e0;
    }

    .participants-header h4, .stats-header h4 {
      margin: 0;
      font-size: 14px;
      font-weight: 500;
      color: #333;
    }

    .participants-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .participant-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px;
      background-color: white;
      border-radius: 4px;
      border-left: 3px solid #e0e0e0;
      transition: all 0.2s ease;
    }

    .participant-item.recording {
      border-left-color: #4caf50;
      background-color: #f1f8e9;
    }

    .participant-item.no-consent {
      border-left-color: #ff9800;
      background-color: #fff8e1;
    }

    .participant-info {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .participant-icon {
      font-size: 20px;
      width: 20px;
      height: 20px;
    }

    .participant-icon.interviewer {
      color: #1976d2;
    }

    .participant-icon.candidate {
      color: #388e3c;
    }

    .participant-name {
      font-weight: 500;
      color: #333;
    }

    .participant-status {
      display: flex;
      gap: 6px;
      align-items: center;
    }

    .recording-chip, .quality-chip, .consent-chip {
      font-size: 11px;
      height: 24px;
      min-height: 24px;
    }

    .recording-chip.active {
      background-color: #e8f5e8;
      color: #2e7d32;
    }

    .recording-chip.inactive {
      background-color: #f5f5f5;
      color: #666;
    }

    .quality-chip.excellent {
      background-color: #e8f5e8;
      color: #2e7d32;
    }

    .quality-chip.good {
      background-color: #e3f2fd;
      color: #1976d2;
    }

    .quality-chip.fair {
      background-color: #fff3e0;
      color: #f57c00;
    }

    .quality-chip.poor {
      background-color: #ffebee;
      color: #d32f2f;
    }

    .consent-chip.given {
      background-color: #e8f5e8;
      color: #2e7d32;
    }

    .consent-chip.required {
      background-color: #fff3e0;
      color: #f57c00;
    }

    .stats-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(120px, 1fr));
      gap: 16px;
    }

    .stat-item {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 12px;
      background-color: white;
      border-radius: 4px;
    }

    .stat-item mat-icon {
      color: #666;
      font-size: 20px;
      width: 20px;
      height: 20px;
    }

    .stat-content {
      display: flex;
      flex-direction: column;
    }

    .stat-label {
      font-size: 12px;
      color: #666;
      margin-bottom: 2px;
    }

    .stat-value {
      font-size: 14px;
      font-weight: 500;
      color: #333;
    }

    .quality-indicator {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 8px 16px;
      background-color: rgba(0, 0, 0, 0.05);
      border-radius: 20px;
      align-self: flex-start;
    }

    .quality-bars {
      display: flex;
      gap: 2px;
      align-items: end;
    }

    .quality-bar {
      width: 3px;
      background-color: #e0e0e0;
      border-radius: 2px;
      transition: all 0.2s ease;
    }

    .quality-bar:nth-child(1) { height: 8px; }
    .quality-bar:nth-child(2) { height: 12px; }
    .quality-bar:nth-child(3) { height: 16px; }
    .quality-bar:nth-child(4) { height: 20px; }
    .quality-bar:nth-child(5) { height: 24px; }

    .quality-bar.active {
      background-color: #4caf50;
    }

    .quality-text {
      font-size: 12px;
      color: #666;
      font-weight: 500;
    }

    @keyframes pulse {
      0% { opacity: 1; }
      50% { opacity: 0.5; }
      100% { opacity: 1; }
    }

    @media (max-width: 768px) {
      .status-header {
        flex-direction: column;
        align-items: flex-start;
        gap: 12px;
      }

      .recording-info {
        flex-wrap: wrap;
      }

      .participant-item {
        flex-direction: column;
        align-items: flex-start;
        gap: 8px;
      }

      .participant-status {
        align-self: stretch;
        justify-content: space-between;
      }

      .stats-grid {
        grid-template-columns: 1fr;
      }
    }
  `]
})
export class RecordingStatusComponent implements OnInit, OnDestroy {
  @Input() interviewId?: string;
  @Input() showParticipants = true;
  @Input() showStats = true;

  recordingStatus: RecordingStatusInfo = {
    isRecording: false,
    isPaused: false,
    duration: 0,
    fileSize: 0,
    quality: 'HD',
    participants: []
  };

  private destroy$ = new Subject<void>();

  constructor(
    private recordingService: RecordingService,
    private socketService: SocketService
  ) {}

  ngOnInit(): void {
    this.setupSubscriptions();
    this.initializeMockParticipants(); // For demo purposes
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupSubscriptions(): void {
    // Recording service state updates
    this.recordingService.recordingState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        this.recordingStatus = {
          ...this.recordingStatus,
          isRecording: state.isRecording,
          isPaused: state.isPaused,
          duration: state.duration,
          fileSize: state.size,
          error: state.error
        };
      });

    // Remote recording notifications
    if (this.interviewId) {
      this.socketService.recordingNotifications$
        .pipe(takeUntil(this.destroy$))
        .subscribe(notification => {
          if (notification.sessionId === this.interviewId) {
            this.handleRecordingNotification(notification);
          }
        });
    }

    // Update connection quality periodically
    interval(5000)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.updateConnectionQuality();
      });
  }

  private handleRecordingNotification(notification: RecordingNotification): void {
    console.log('Recording notification:', notification);
    
    switch (notification.status) {
      case 'started':
        this.recordingStatus.isRecording = true;
        this.recordingStatus.isPaused = false;
        break;
      case 'stopped':
        this.recordingStatus.isRecording = false;
        this.recordingStatus.isPaused = false;
        break;
      case 'paused':
        this.recordingStatus.isPaused = true;
        break;
      case 'resumed':
        this.recordingStatus.isPaused = false;
        break;
      case 'error':
        this.recordingStatus.error = notification.message || 'Recording error occurred';
        break;
    }
  }

  private updateConnectionQuality(): void {
    // Simulate connection quality updates
    this.recordingStatus.participants.forEach(participant => {
      const qualities: Array<'excellent' | 'good' | 'fair' | 'poor'> = ['excellent', 'good', 'fair', 'poor'];
      const randomIndex = Math.floor(Math.random() * qualities.length);
      participant.connectionQuality = qualities[randomIndex];
    });
  }

  private initializeMockParticipants(): void {
    // Initialize with mock participants for demo
    this.recordingStatus.participants = [
      {
        id: 'interviewer-1',
        name: 'John Interviewer',
        role: 'interviewer',
        isRecording: true,
        hasConsented: true,
        connectionQuality: 'excellent'
      },
      {
        id: 'candidate-1',
        name: 'Jane Candidate',
        role: 'candidate',
        isRecording: false,
        hasConsented: false,
        connectionQuality: 'good'
      }
    ];
  }

  getStatusText(): string {
    if (this.recordingStatus.error) {
      return 'Recording Error';
    } else if (this.recordingStatus.isRecording) {
      return 'Recording Active';
    } else if (this.recordingStatus.isPaused) {
      return 'Recording Paused';
    } else {
      return 'Recording Stopped';
    }
  }

  getStatusIcon(): string {
    if (this.recordingStatus.error) {
      return 'error';
    } else if (this.recordingStatus.isRecording) {
      return 'fiber_manual_record';
    } else if (this.recordingStatus.isPaused) {
      return 'pause';
    } else {
      return 'stop';
    }
  }

  getStatusIconClass(): string {
    if (this.recordingStatus.error) {
      return 'error';
    } else if (this.recordingStatus.isRecording) {
      return 'recording';
    } else if (this.recordingStatus.isPaused) {
      return 'paused';
    } else {
      return 'stopped';
    }
  }

  getStatusTooltip(): string {
    if (this.recordingStatus.error) {
      return `Recording error: ${this.recordingStatus.error}`;
    } else if (this.recordingStatus.isRecording) {
      return 'Recording is currently active';
    } else if (this.recordingStatus.isPaused) {
      return 'Recording is paused';
    } else {
      return 'Recording is stopped';
    }
  }

  getRoleClass(role: string): string {
    return role;
  }

  getRoleIcon(role: string): string {
    return role === 'interviewer' ? 'person' : 'person_outline';
  }

  getRecordingChipClass(participant: ParticipantRecordingStatus): string {
    return participant.isRecording ? 'active' : 'inactive';
  }

  getRecordingIcon(participant: ParticipantRecordingStatus): string {
    return participant.isRecording ? 'fiber_manual_record' : 'stop';
  }

  getRecordingText(participant: ParticipantRecordingStatus): string {
    return participant.isRecording ? 'Recording' : 'Stopped';
  }

  getQualityChipClass(quality: string): string {
    return quality;
  }

  getQualityIcon(quality: string): string {
    switch (quality) {
      case 'excellent': return 'signal_wifi_4_bar';
      case 'good': return 'signal_wifi_3_bar';
      case 'fair': return 'signal_wifi_2_bar';
      case 'poor': return 'signal_wifi_1_bar';
      default: return 'signal_wifi_off';
    }
  }

  getConsentChipClass(hasConsented: boolean): string {
    return hasConsented ? 'given' : 'required';
  }

  getConsentIcon(hasConsented: boolean): string {
    return hasConsented ? 'check_circle' : 'schedule';
  }

  getActiveParticipantsCount(): number {
    return this.recordingStatus.participants.filter(p => p.isRecording).length;
  }

  getConsentedParticipantsCount(): number {
    return this.recordingStatus.participants.filter(p => p.hasConsented).length;
  }

  getQualityLevel(): number {
    switch (this.recordingStatus.quality.toLowerCase()) {
      case '4k': return 5;
      case '1080p': case 'hd': return 4;
      case '720p': return 3;
      case '480p': return 2;
      case '360p': return 1;
      default: return 3;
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
}