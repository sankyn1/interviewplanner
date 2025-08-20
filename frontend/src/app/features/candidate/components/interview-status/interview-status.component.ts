import { Component, OnInit, OnDestroy, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatTooltipModule } from '@angular/material/tooltip';
import { Subject, takeUntil, interval } from 'rxjs';

import { InterviewService } from '../../../../core/services/interview.service';
import { Interview, InterviewSession, InterviewParticipant } from '../../../../core/models/interview.models';

interface InterviewPhase {
  name: string;
  description: string;
  icon: string;
  completed: boolean;
  active: boolean;
}

@Component({
  selector: 'app-interview-status',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatIconModule,
    MatProgressBarModule,
    MatChipsModule,
    MatTooltipModule
  ],
  template: `
    <div class="interview-status-container">
      <!-- Interview Header -->
      <mat-card class="status-header">
        <div class="header-content">
          <div class="interview-info">
            <h2>{{ interview?.candidateName }}'s Interview</h2>
            <p class="interview-details">
              <mat-icon>schedule</mat-icon>
              {{ getFormattedDuration() }}
              <span class="separator">•</span>
              <mat-icon>person</mat-icon>
              {{ interview?.interviewer?.firstName }} {{ interview?.interviewer?.lastName }}
            </p>
          </div>
          <div class="status-indicator" [class]="getStatusClass()">
            <mat-icon>{{ getStatusIcon() }}</mat-icon>
            <span>{{ getStatusText() }}</span>
          </div>
        </div>
      </mat-card>

      <!-- Interview Progress -->
      <mat-card class="progress-card">
        <mat-card-header>
          <mat-card-title>Interview Progress</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <div class="progress-phases">
            <div 
              *ngFor="let phase of interviewPhases; let i = index" 
              class="phase-item"
              [class.completed]="phase.completed"
              [class.active]="phase.active">
              
              <div class="phase-icon">
                <mat-icon>{{ phase.icon }}</mat-icon>
              </div>
              
              <div class="phase-content">
                <h4>{{ phase.name }}</h4>
                <p>{{ phase.description }}</p>
              </div>
              
              <div class="phase-status">
                <mat-icon *ngIf="phase.completed" color="primary">check_circle</mat-icon>
                <mat-icon *ngIf="phase.active && !phase.completed" color="accent">radio_button_checked</mat-icon>
              </div>
            </div>
          </div>

          <div class="overall-progress">
            <div class="progress-info">
              <span>Overall Progress</span>
              <span>{{ getCompletedPhases() }}/{{ interviewPhases.length }}</span>
            </div>
            <mat-progress-bar 
              mode="determinate" 
              [value]="getProgressPercentage()">
            </mat-progress-bar>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Participants -->
      <mat-card class="participants-card">
        <mat-card-header>
          <mat-card-title>Participants</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <div class="participants-list">
            <div 
              *ngFor="let participant of participants" 
              class="participant-item"
              [class.connected]="participant.isConnected">
              
              <div class="participant-avatar">
                <mat-icon>{{ participant.role === 'Interviewer' ? 'person' : 'person_outline' }}</mat-icon>
              </div>
              
              <div class="participant-info">
                <span class="participant-name">{{ participant.name }}</span>
                <span class="participant-role">{{ participant.role }}</span>
              </div>
              
              <div class="participant-status">
                <mat-chip 
                  [color]="participant.isConnected ? 'primary' : 'warn'"
                  [class]="participant.isConnected ? 'connected' : 'disconnected'">
                  <mat-icon>{{ participant.isConnected ? 'wifi' : 'wifi_off' }}</mat-icon>
                  {{ participant.isConnected ? 'Connected' : 'Disconnected' }}
                </mat-chip>
              </div>
              
              <div class="media-status">
                <mat-icon 
                  [color]="participant.hasVideo ? 'primary' : 'warn'"
                  matTooltip="{{ participant.hasVideo ? 'Camera on' : 'Camera off' }}">
                  {{ participant.hasVideo ? 'videocam' : 'videocam_off' }}
                </mat-icon>
                <mat-icon 
                  [color]="participant.hasAudio ? 'primary' : 'warn'"
                  matTooltip="{{ participant.hasAudio ? 'Microphone on' : 'Microphone off' }}">
                  {{ participant.hasAudio ? 'mic' : 'mic_off' }}
                </mat-icon>
              </div>
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Recording Status -->
      <mat-card class="recording-card" *ngIf="recordingStatus !== 'stopped'">
        <mat-card-content>
          <div class="recording-status">
            <div class="recording-indicator" [class]="recordingStatus">
              <mat-icon>{{ getRecordingIcon() }}</mat-icon>
              <span>{{ getRecordingText() }}</span>
            </div>
            <div class="recording-duration" *ngIf="recordingStatus === 'recording'">
              {{ getRecordingDuration() }}
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Technologies -->
      <mat-card class="technologies-card" *ngIf="interview?.requiredTechnologies?.length">
        <mat-card-header>
          <mat-card-title>Technologies</mat-card-title>
        </mat-card-header>
        <mat-card-content>
          <div class="technologies-list">
            <mat-chip *ngFor="let tech of interview.requiredTechnologies || []">
              {{ tech }}
            </mat-chip>
          </div>
        </mat-card-content>
      </mat-card>
    </div>
  `,
  styles: [`
    .interview-status-container {
      display: flex;
      flex-direction: column;
      gap: 16px;
      padding: 16px;
      max-width: 400px;
      height: 100%;
      overflow-y: auto;
    }

    .status-header {
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      color: white;
    }

    .status-header .mat-card-content {
      padding: 0;
    }

    .header-content {
      padding: 24px;
    }

    .interview-info h2 {
      margin: 0 0 8px 0;
      font-size: 20px;
      font-weight: 500;
    }

    .interview-details {
      display: flex;
      align-items: center;
      gap: 8px;
      margin: 0;
      opacity: 0.9;
      font-size: 14px;
    }

    .interview-details mat-icon {
      font-size: 16px;
      height: 16px;
      width: 16px;
    }

    .separator {
      opacity: 0.7;
    }

    .status-indicator {
      display: flex;
      align-items: center;
      gap: 8px;
      margin-top: 16px;
      padding: 8px 16px;
      border-radius: 20px;
      font-size: 14px;
      font-weight: 500;
    }

    .status-indicator.active {
      background: rgba(76, 175, 80, 0.2);
      color: #4caf50;
    }

    .status-indicator.waiting {
      background: rgba(255, 152, 0, 0.2);
      color: #ff9800;
    }

    .status-indicator.completed {
      background: rgba(33, 150, 243, 0.2);
      color: #2196f3;
    }

    .progress-phases {
      margin-bottom: 24px;
    }

    .phase-item {
      display: flex;
      align-items: center;
      gap: 16px;
      padding: 16px 0;
      border-bottom: 1px solid #f0f0f0;
      opacity: 0.6;
      transition: opacity 0.3s ease;
    }

    .phase-item:last-child {
      border-bottom: none;
    }

    .phase-item.active {
      opacity: 1;
    }

    .phase-item.completed {
      opacity: 0.8;
    }

    .phase-icon {
      width: 40px;
      height: 40px;
      border-radius: 50%;
      background: #f5f5f5;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .phase-item.active .phase-icon {
      background: #e3f2fd;
      color: #2196f3;
    }

    .phase-item.completed .phase-icon {
      background: #e8f5e8;
      color: #4caf50;
    }

    .phase-content {
      flex: 1;
    }

    .phase-content h4 {
      margin: 0 0 4px 0;
      font-size: 14px;
      font-weight: 500;
    }

    .phase-content p {
      margin: 0;
      font-size: 12px;
      color: #666;
    }

    .phase-status mat-icon {
      font-size: 20px;
      height: 20px;
      width: 20px;
    }

    .overall-progress {
      padding-top: 16px;
      border-top: 1px solid #f0f0f0;
    }

    .progress-info {
      display: flex;
      justify-content: space-between;
      margin-bottom: 8px;
      font-size: 14px;
      color: #666;
    }

    .participants-list {
      display: flex;
      flex-direction: column;
      gap: 12px;
    }

    .participant-item {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px;
      border-radius: 8px;
      background: #f9f9f9;
      transition: background-color 0.3s ease;
    }

    .participant-item.connected {
      background: #e8f5e8;
    }

    .participant-avatar {
      width: 32px;
      height: 32px;
      border-radius: 50%;
      background: #ddd;
      display: flex;
      align-items: center;
      justify-content: center;
      flex-shrink: 0;
    }

    .participant-info {
      flex: 1;
      display: flex;
      flex-direction: column;
    }

    .participant-name {
      font-size: 14px;
      font-weight: 500;
      color: #333;
    }

    .participant-role {
      font-size: 12px;
      color: #666;
    }

    .participant-status mat-chip {
      font-size: 11px;
      height: 24px;
    }

    .participant-status mat-chip mat-icon {
      font-size: 14px;
      height: 14px;
      width: 14px;
    }

    .media-status {
      display: flex;
      gap: 4px;
    }

    .media-status mat-icon {
      font-size: 16px;
      height: 16px;
      width: 16px;
    }

    .recording-status {
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .recording-indicator {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 14px;
      font-weight: 500;
    }

    .recording-indicator.recording {
      color: #f44336;
    }

    .recording-indicator.recording mat-icon {
      animation: pulse 1.5s infinite;
    }

    .recording-indicator.paused {
      color: #ff9800;
    }

    .recording-duration {
      font-family: 'Courier New', monospace;
      font-size: 14px;
      color: #666;
    }

    .technologies-list {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    .technologies-list mat-chip {
      font-size: 12px;
    }

    @keyframes pulse {
      0% { opacity: 1; }
      50% { opacity: 0.5; }
      100% { opacity: 1; }
    }

    /* Responsive design */
    @media (max-width: 768px) {
      .interview-status-container {
        max-width: none;
        padding: 8px;
      }

      .header-content {
        padding: 16px;
      }

      .interview-info h2 {
        font-size: 18px;
      }
    }
  `]
})
export class InterviewStatusComponent implements OnInit, OnDestroy {
  @Input() interview: Interview | null = null;
  @Input() session: InterviewSession | null = null;

  participants: InterviewParticipant[] = [];
  recordingStatus: string = 'stopped';
  
  interviewPhases: InterviewPhase[] = [
    {
      name: 'Setup',
      description: 'Joining interview and setting up devices',
      icon: 'settings',
      completed: false,
      active: true
    },
    {
      name: 'Introduction',
      description: 'Getting to know each other',
      icon: 'handshake',
      completed: false,
      active: false
    },
    {
      name: 'Technical Questions',
      description: 'Discussing technical concepts',
      icon: 'quiz',
      completed: false,
      active: false
    },
    {
      name: 'Coding Challenge',
      description: 'Solving coding problems',
      icon: 'code',
      completed: false,
      active: false
    },
    {
      name: 'Q&A Session',
      description: 'Your questions about the role',
      icon: 'help',
      completed: false,
      active: false
    },
    {
      name: 'Wrap Up',
      description: 'Final thoughts and next steps',
      icon: 'done',
      completed: false,
      active: false
    }
  ];

  private startTime: Date | null = null;
  private recordingStartTime: Date | null = null;
  private destroy$ = new Subject<void>();

  constructor(private interviewService: InterviewService) {}

  ngOnInit(): void {
    this.startTime = new Date();
    this.subscribeToInterviewUpdates();
    this.startProgressTracking();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private subscribeToInterviewUpdates(): void {
    // Subscribe to participants updates
    this.interviewService.participants$
      .pipe(takeUntil(this.destroy$))
      .subscribe(participants => {
        this.participants = participants;
        this.updatePhaseProgress();
      });

    // Subscribe to recording status
    this.interviewService.recordingStatus$
      .pipe(takeUntil(this.destroy$))
      .subscribe(status => {
        this.recordingStatus = status;
        if (status === 'recording' && !this.recordingStartTime) {
          this.recordingStartTime = new Date();
        } else if (status === 'stopped') {
          this.recordingStartTime = null;
        }
      });
  }

  private startProgressTracking(): void {
    // Simulate interview progress based on time
    interval(30000) // Check every 30 seconds
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.updatePhaseProgress();
      });
  }

  private updatePhaseProgress(): void {
    if (!this.startTime) return;

    const elapsed = Date.now() - this.startTime.getTime();
    const minutes = elapsed / (1000 * 60);

    // Update phases based on elapsed time and participant status
    const hasParticipants = this.participants.length > 1;
    const hasConnectedParticipants = this.participants.some(p => p.isConnected);

    // Setup phase
    if (hasParticipants && hasConnectedParticipants) {
      this.completePhase(0);
      this.activatePhase(1);
    }

    // Introduction phase (after 2 minutes)
    if (minutes > 2) {
      this.completePhase(1);
      this.activatePhase(2);
    }

    // Technical questions (after 10 minutes)
    if (minutes > 10) {
      this.completePhase(2);
      this.activatePhase(3);
    }

    // Coding challenge (after 25 minutes)
    if (minutes > 25) {
      this.completePhase(3);
      this.activatePhase(4);
    }

    // Q&A session (after 40 minutes)
    if (minutes > 40) {
      this.completePhase(4);
      this.activatePhase(5);
    }

    // Wrap up (after 50 minutes)
    if (minutes > 50) {
      this.completePhase(5);
    }
  }

  private completePhase(index: number): void {
    if (index < this.interviewPhases.length) {
      this.interviewPhases[index].completed = true;
      this.interviewPhases[index].active = false;
    }
  }

  private activatePhase(index: number): void {
    // Deactivate all phases first
    this.interviewPhases.forEach(phase => phase.active = false);
    
    // Activate the specified phase
    if (index < this.interviewPhases.length && !this.interviewPhases[index].completed) {
      this.interviewPhases[index].active = true;
    }
  }

  getFormattedDuration(): string {
    if (!this.startTime) return '00:00';

    const elapsed = Date.now() - this.startTime.getTime();
    const minutes = Math.floor(elapsed / (1000 * 60));
    const seconds = Math.floor((elapsed % (1000 * 60)) / 1000);

    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }

  getStatusClass(): string {
    const connectedParticipants = this.participants.filter(p => p.isConnected).length;
    
    if (connectedParticipants > 1) {
      return 'active';
    } else if (connectedParticipants === 1) {
      return 'waiting';
    } else {
      return 'completed';
    }
  }

  getStatusIcon(): string {
    const connectedParticipants = this.participants.filter(p => p.isConnected).length;
    
    if (connectedParticipants > 1) {
      return 'play_circle';
    } else if (connectedParticipants === 1) {
      return 'hourglass_empty';
    } else {
      return 'check_circle';
    }
  }

  getStatusText(): string {
    const connectedParticipants = this.participants.filter(p => p.isConnected).length;
    
    if (connectedParticipants > 1) {
      return 'Interview Active';
    } else if (connectedParticipants === 1) {
      return 'Waiting for Interviewer';
    } else {
      return 'Interview Completed';
    }
  }

  getCompletedPhases(): number {
    return this.interviewPhases.filter(phase => phase.completed).length;
  }

  getProgressPercentage(): number {
    const completed = this.getCompletedPhases();
    return (completed / this.interviewPhases.length) * 100;
  }

  getRecordingIcon(): string {
    switch (this.recordingStatus) {
      case 'recording':
        return 'fiber_manual_record';
      case 'paused':
        return 'pause_circle';
      default:
        return 'stop_circle';
    }
  }

  getRecordingText(): string {
    switch (this.recordingStatus) {
      case 'recording':
        return 'Recording';
      case 'paused':
        return 'Recording Paused';
      default:
        return 'Not Recording';
    }
  }

  getRecordingDuration(): string {
    if (!this.recordingStartTime) return '00:00';

    const elapsed = Date.now() - this.recordingStartTime.getTime();
    const minutes = Math.floor(elapsed / (1000 * 60));
    const seconds = Math.floor((elapsed % (1000 * 60)) / 1000);

    return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
  }
}