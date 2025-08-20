import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatSnackBarModule, MatSnackBar } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { Subject, takeUntil } from 'rxjs';

import { InterviewService } from '../../../core/services/interview.service';
import { SocketService, TranscriptionUpdate, ParticipantStatus, RecordingNotification } from '../../../core/services/socket.service';
import { HubConnectionState } from '@microsoft/signalr';
import { Interview, InterviewSession, InterviewParticipant } from '../../../core/models/interview.models';
import { VideoParticipantComponent } from '../components/video-participant/video-participant.component';
import { SharedModule } from '../../../shared/shared.module';
import { CodeEditorComponent } from '../components/code-editor/code-editor.component';
import { InterviewStatusComponent } from '../components/interview-status/interview-status.component';
import { LoadingSpinnerComponent } from '../../../shared/components/loading-spinner/loading-spinner.component';

@Component({
  selector: 'app-candidate-interface',
  standalone: true,
  imports: [
    CommonModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatSidenavModule,
    MatSnackBarModule,
    MatDialogModule,
    VideoParticipantComponent,
    CodeEditorComponent,
    InterviewStatusComponent,
    SharedModule
  ],
  template: `
    <div class="candidate-interface" *ngIf="!isLoading">
      <!-- Header -->
      <mat-toolbar class="interview-header">
        <div class="header-left">
          <mat-icon>video_call</mat-icon>
          <span class="interview-title">Interview Session</span>
          <span class="candidate-name" *ngIf="interview">{{ interview.candidateName }}</span>
        </div>
        
        <div class="header-right">
          <button 
            mat-icon-button 
            (click)="toggleStatusPanel()"
            matTooltip="Toggle status panel">
            <mat-icon>info</mat-icon>
          </button>
          
          <button 
            mat-icon-button 
            color="warn"
            (click)="leaveInterview()"
            matTooltip="Leave interview">
            <mat-icon>exit_to_app</mat-icon>
          </button>
        </div>
      </mat-toolbar>

      <!-- Main Content -->
      <div class="interview-content">
        <mat-sidenav-container class="sidenav-container">
          <!-- Status Panel -->
          <mat-sidenav 
            #statusSidenav 
            mode="side" 
            position="end" 
            [opened]="showStatusPanel"
            class="status-sidenav">
            <app-interview-status 
              [interview]="interview"
              [session]="session">
            </app-interview-status>
          </mat-sidenav>

          <!-- Main Interview Area -->
          <mat-sidenav-content class="main-content">
            <div class="interview-layout">
              <!-- Video Section -->
              <div class="video-section">
                <app-video-participant
                  [remoteParticipantName]="getInterviewerName()"
                  (mediaStateChange)="onMediaStateChange($event)"
                  (connectionStateChange)="onConnectionStateChange($event)">
                </app-video-participant>
              </div>

              <!-- Code Editor Section -->
              <div class="code-section" *ngIf="showCodeEditor">
                <div class="code-header">
                  <h3>Code Editor</h3>
                  <div class="code-actions">
                    <button 
                      mat-icon-button 
                      (click)="toggleCodeEditor()"
                      matTooltip="Minimize code editor">
                      <mat-icon>minimize</mat-icon>
                    </button>
                  </div>
                </div>
                
                <app-code-editor
                  [initialCode]="initialCode"
                  [height]="codeEditorHeight"
                  (codeChange)="onCodeChange($event)"
                  (cursorPositionChange)="onCursorPositionChange($event)">
                </app-code-editor>
              </div>

              <!-- Code Editor Toggle (when minimized) -->
              <div class="code-toggle" *ngIf="!showCodeEditor">
                <button 
                  mat-fab 
                  color="accent"
                  (click)="toggleCodeEditor()"
                  matTooltip="Open code editor">
                  <mat-icon>code</mat-icon>
                </button>
              </div>
            </div>
          </mat-sidenav-content>
        </mat-sidenav-container>
      </div>

      <!-- Connection Status Bar -->
      <div class="connection-status-bar" [class]="connectionStatus">
        <mat-icon>{{ getConnectionStatusIcon() }}</mat-icon>
        <span>{{ getConnectionStatusText() }}</span>
      </div>
    </div>

    <!-- Loading State -->
    <div class="loading-container" *ngIf="isLoading">
      <app-loading-spinner></app-loading-spinner>
      <p>Loading interview session...</p>
    </div>
  `,
  styles: [`
    .candidate-interface {
      display: flex;
      flex-direction: column;
      height: 100vh;
      background: #f5f5f5;
    }

    .interview-header {
      background: #fff;
      color: #333;
      box-shadow: 0 2px 4px rgba(0, 0, 0, 0.1);
      z-index: 10;
    }

    .header-left {
      display: flex;
      align-items: center;
      gap: 16px;
      flex: 1;
    }

    .interview-title {
      font-size: 18px;
      font-weight: 500;
    }

    .candidate-name {
      font-size: 14px;
      color: #666;
      background: #f0f0f0;
      padding: 4px 12px;
      border-radius: 12px;
    }

    .header-right {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .interview-content {
      flex: 1;
      overflow: hidden;
    }

    .sidenav-container {
      height: 100%;
    }

    .status-sidenav {
      width: 400px;
      background: #fff;
      border-left: 1px solid #e0e0e0;
    }

    .main-content {
      background: #f5f5f5;
    }

    .interview-layout {
      display: flex;
      flex-direction: column;
      height: 100%;
      position: relative;
    }

    .video-section {
      flex: 1;
      min-height: 400px;
      background: #000;
    }

    .code-section {
      height: 300px;
      background: #fff;
      border-top: 1px solid #e0e0e0;
      display: flex;
      flex-direction: column;
    }

    .code-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 12px 16px;
      background: #f8f9fa;
      border-bottom: 1px solid #e0e0e0;
    }

    .code-header h3 {
      margin: 0;
      font-size: 16px;
      color: #333;
    }

    .code-actions {
      display: flex;
      gap: 8px;
    }

    .code-toggle {
      position: absolute;
      bottom: 24px;
      right: 24px;
      z-index: 5;
    }

    .connection-status-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      font-size: 14px;
      transition: all 0.3s ease;
    }

    .connection-status-bar.connected {
      background: #e8f5e8;
      color: #2e7d32;
    }

    .connection-status-bar.connecting {
      background: #fff3e0;
      color: #f57c00;
    }

    .connection-status-bar.disconnected {
      background: #ffebee;
      color: #c62828;
    }

    .connection-status-bar mat-icon {
      font-size: 16px;
      height: 16px;
      width: 16px;
    }

    .loading-container {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100vh;
      background: #f5f5f5;
    }

    .loading-container p {
      margin-top: 16px;
      color: #666;
      font-size: 16px;
    }

    /* Responsive Design */
    @media (max-width: 768px) {
      .status-sidenav {
        width: 100%;
      }

      .interview-layout {
        flex-direction: column;
      }

      .video-section {
        min-height: 300px;
      }

      .code-section {
        height: 250px;
      }

      .candidate-name {
        display: none;
      }

      .header-left {
        gap: 8px;
      }

      .interview-title {
        font-size: 16px;
      }
    }

    @media (max-width: 480px) {
      .code-toggle {
        bottom: 16px;
        right: 16px;
      }

      .code-section {
        height: 200px;
      }
    }
  `]
})
export class CandidateInterfaceComponent implements OnInit, OnDestroy {
  interview: Interview | null = null;
  session: InterviewSession | null = null;
  isLoading = true;
  showStatusPanel = true;
  showCodeEditor = false;
  connectionStatus: 'connected' | 'connecting' | 'disconnected' = 'connecting';
  
  initialCode = `// Welcome to the coding interview!
// You can write your code here. The interviewer can see your changes in real-time.

function example() {
  console.log("Hello, World!");
}

example();`;

  codeEditorHeight = 250;
  
  private interviewId: string | null = null;
  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private interviewService: InterviewService,
    private socketService: SocketService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog
  ) {}

  ngOnInit(): void {
    this.initializeInterview();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.disconnectFromInterview();
  }

  private initializeInterview(): void {
    // Get interview ID from query params
    debugger;
    this.route.queryParams
      .pipe(takeUntil(this.destroy$))
      .subscribe(params => {
        this.interviewId = params['interviewId'];
        if (this.interviewId) {
          this.loadInterview();
        } else {
          this.handleError('Invalid interview session');
        }
      });
  }

  private loadInterview(): void {
    if (!this.interviewId) return;

    this.interviewService.getInterview(this.interviewId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response) {
            this.interview = response;
            this.loadInterviewSession();
          } else {
            this.handleError('Interview not found');
          }
        },
        error: (error) => {
          console.error('Error loading interview:', error);
          this.handleError('Failed to load interview');
        }
      });
  }

  private loadInterviewSession(): void {
    if (!this.interviewId) return;

    this.interviewService.getInterviewSession(this.interviewId)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success && response.data) {
            this.session = response.data;
            this.connectToInterviewRoom();
          } else {
            // Session doesn't exist yet, that's okay for candidates
            this.connectToInterviewRoom();
          }
        },
        error: (error) => {
          console.error('Error loading interview session:', error);
          this.connectToInterviewRoom(); // Still try to connect
        }
      });
  }

  private async connectToInterviewRoom(): Promise<void> {
    if (!this.interviewId) return;

    try {
      // Connect to SignalR hub
      await this.socketService.connect('interview');
      
      // Join interview room as candidate
      await this.socketService.joinInterview(this.interviewId, 'candidate');
      
      // Setup real-time subscriptions
      this.setupSignalRSubscriptions();
      
      // Connect to interview service
      await this.interviewService.connectToInterviewRoom(this.interviewId);
      
      this.connectionStatus = 'connected';
      this.isLoading = false;
      
      // Notify that candidate joined
      await this.socketService.updateParticipantStatus(this.interviewId, 'joined');
      
      this.snackBar.open('Connected to interview room', 'Close', {
        duration: 3000
      });
    } catch (error) {
      console.error('Error connecting to interview room:', error);
      this.connectionStatus = 'disconnected';
      this.isLoading = false;
      
      this.snackBar.open('Failed to connect to interview room', 'Retry', {
        duration: 5000
      }).onAction().subscribe(() => {
        this.connectToInterviewRoom();
      });
    }
  }

  private async disconnectFromInterview(): Promise<void> {
    try {
      if (this.interviewId && this.socketService.isConnected) {
        // Notify that candidate is leaving
        await this.socketService.updateParticipantStatus(this.interviewId, 'left');
        
        // Leave interview room
        await this.socketService.leaveInterview(this.interviewId);
        
        // Disconnect from SignalR
        await this.socketService.disconnect();
      }
      
      await this.interviewService.disconnectFromInterviewRoom();
    } catch (error) {
      console.error('Error disconnecting from interview:', error);
    }
  }

  private setupSignalRSubscriptions(): void {
    if (!this.interviewId) return;

    // Connection state updates
    this.socketService.connectionState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        switch (state) {
          case HubConnectionState.Disconnected:
            this.connectionStatus = 'disconnected';
            break;
          case HubConnectionState.Connected:
            this.connectionStatus = 'connected';
            break;
          case HubConnectionState.Connecting:
          case HubConnectionState.Reconnecting:
            this.connectionStatus = 'connecting';
            break;
        }
      });

    // Participant status updates
    this.socketService.participantStatus$
      .pipe(takeUntil(this.destroy$))
      .subscribe((status: ParticipantStatus) => {
        if (status.sessionId === this.interviewId) {
          this.handleParticipantStatusUpdate(status);
        }
      });

    // Recording notifications
    this.socketService.recordingNotifications$
      .pipe(takeUntil(this.destroy$))
      .subscribe((notification: RecordingNotification) => {
        if (notification.sessionId === this.interviewId) {
          this.handleRecordingNotification(notification);
        }
      });

    // Transcription updates (for display purposes)
    this.socketService.transcriptionUpdates$
      .pipe(takeUntil(this.destroy$))
      .subscribe((update: TranscriptionUpdate) => {
        if (update.sessionId === this.interviewId) {
          this.handleTranscriptionUpdate(update);
        }
      });
  }

  private handleParticipantStatusUpdate(status: ParticipantStatus): void {
    if (status.role === 'interviewer') {
      const statusText = status.status === 'joined' ? 'joined' : 
                        status.status === 'left' ? 'left' : 
                        status.status === 'reconnecting' ? 'reconnecting' : 'disconnected';
      
      this.snackBar.open(`Interviewer ${statusText} the session`, 'Close', {
        duration: 3000
      });
    }
  }

  private handleRecordingNotification(notification: RecordingNotification): void {
    switch (notification.status) {
      case 'started':
        this.snackBar.open('Recording started', 'Close', {
          duration: 3000,
          panelClass: ['info-snackbar']
        });
        break;
      case 'stopped':
        this.snackBar.open('Recording stopped', 'Close', {
          duration: 3000,
          panelClass: ['info-snackbar']
        });
        break;
      case 'error':
        this.snackBar.open(`Recording error: ${notification.message || 'Unknown error'}`, 'Close', {
          duration: 5000,
          panelClass: ['error-snackbar']
        });
        break;
    }
  }

  private handleTranscriptionUpdate(update: TranscriptionUpdate): void {
    // For candidates, we might show transcription in a subtle way
    // This could be used for accessibility or real-time feedback
    console.log('Transcription update:', update.text);
  }

  private handleError(message: string): void {
    this.isLoading = false;
    this.snackBar.open(message, 'Close', {
      duration: 5000
    });
    
    // Redirect to guest access after a delay
    setTimeout(() => {
      this.router.navigate(['/candidate']);
    }, 3000);
  }

  toggleStatusPanel(): void {
    this.showStatusPanel = !this.showStatusPanel;
  }

  toggleCodeEditor(): void {
    this.showCodeEditor = !this.showCodeEditor;
    
    if (this.showCodeEditor) {
      // Adjust editor height based on available space
      this.codeEditorHeight = window.innerHeight < 768 ? 200 : 300;
    }
  }

  onMediaStateChange(mediaState: { video: boolean; audio: boolean }): void {
    // Handle media state changes
    console.log('Media state changed:', mediaState);
  }

  onConnectionStateChange(state: RTCPeerConnectionState): void {
    switch (state) {
      case 'connected':
        this.connectionStatus = 'connected';
        break;
      case 'connecting':
        this.connectionStatus = 'connecting';
        break;
      case 'disconnected':
      case 'failed':
        this.connectionStatus = 'disconnected';
        break;
    }
  }

  onCodeChange(code: string): void {
    // Handle code changes - could sync with interviewer in real-time
    console.log('Code changed:', code);
  }

  onCursorPositionChange(position: { line: number; column: number }): void {
    // Handle cursor position changes
    console.log('Cursor position changed:', position);
  }

  getInterviewerName(): string {
    if (this.interview?.interviewer) {
      return `${this.interview.interviewer.firstName} ${this.interview.interviewer.lastName}`;
    }
    return 'Interviewer';
  }

  getConnectionStatusIcon(): string {
    switch (this.connectionStatus) {
      case 'connected':
        return 'wifi';
      case 'connecting':
        return 'wifi_protected_setup';
      case 'disconnected':
        return 'wifi_off';
      default:
        return 'wifi_protected_setup';
    }
  }

  getConnectionStatusText(): string {
    switch (this.connectionStatus) {
      case 'connected':
        return 'Connected to interview';
      case 'connecting':
        return 'Connecting to interview...';
      case 'disconnected':
        return 'Disconnected from interview';
      default:
        return 'Connecting...';
    }
  }

  leaveInterview(): void {
    const dialogRef = this.dialog.open(ConfirmLeaveDialogComponent);
    
    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.disconnectFromInterview();
        this.router.navigate(['/']);
      }
    });
  }
}

// Confirm Leave Dialog Component
@Component({
  selector: 'app-confirm-leave-dialog',
  standalone: true,
  imports: [CommonModule, MatDialogModule, MatButtonModule],
  template: `
    <h2 mat-dialog-title>Leave Interview</h2>
    <mat-dialog-content>
      <p>Are you sure you want to leave the interview? This action cannot be undone.</p>
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button mat-button mat-dialog-close="false">Cancel</button>
      <button mat-button color="warn" mat-dialog-close="true">Leave</button>
    </mat-dialog-actions>
  `
})
export class ConfirmLeaveDialogComponent {}