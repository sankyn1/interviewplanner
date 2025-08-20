import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router } from '@angular/router';
import { MatToolbarModule } from '@angular/material/toolbar';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSidenavModule } from '@angular/material/sidenav';
import { MatTabsModule } from '@angular/material/tabs';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { Subject, takeUntil } from 'rxjs';

import { InterviewService } from '../../../core/services/interview.service';
import { AuthService } from '../../../core/services/auth.service';
import { SocketService, TranscriptionUpdate, AIQuestionGenerated, ParticipantStatus, RecordingNotification } from '../../../core/services/socket.service';
import { 
  Interview, 
  InterviewContext, 
  Question, 
  Feedback,
  InterviewParticipant 
} from '../../../core/models/interview.models';

// Import all the components
import { VideoCallComponent } from '../components/video-call/video-call.component';
import { QuestionTabsComponent } from '../components/question-tabs/question-tabs.component';
import { AIAssistantPanelComponent } from '../components/ai-assistant-panel/ai-assistant-panel.component';
import { CandidateCodeEditorComponent } from '../components/candidate-code-editor/candidate-code-editor.component';
import { RecordingControlsComponent } from '../components/recording-controls/recording-controls.component';
import { FeedbackFormComponent } from '../components/feedback-form/feedback-form.component';

@Component({
  selector: 'app-interview-room',
  standalone: true,
  imports: [
    CommonModule,
    MatToolbarModule,
    MatButtonModule,
    MatIconModule,
    MatSidenavModule,
    MatTabsModule,
    MatSnackBarModule,
    MatDialogModule,
    VideoCallComponent,
    QuestionTabsComponent,
    AIAssistantPanelComponent,
    CandidateCodeEditorComponent,
    RecordingControlsComponent,
    FeedbackFormComponent
  ],
  template: `
    <div class="interview-room-container">
      <!-- Header Toolbar -->
      <mat-toolbar class="interview-toolbar">
        <div class="toolbar-left">
          <button mat-icon-button (click)="goBack()">
            <mat-icon>arrow_back</mat-icon>
          </button>
          <span class="interview-title">
            Interview with {{ interview?.candidateName || 'Candidate' }}
          </span>
        </div>
        
        <div class="toolbar-center">
          <div class="interview-status" [class]="getStatusClass()">
            <mat-icon>{{ getStatusIcon() }}</mat-icon>
            <span>{{ getStatusText() }}</span>
          </div>
        </div>

        <div class="toolbar-right">
          <button 
            mat-button 
            (click)="toggleAIPanel()"
            [class.active]="showAIPanel">
            <mat-icon>auto_awesome</mat-icon>
            AI Assistant
          </button>
          
          <button 
            mat-button 
            (click)="endInterview()"
            color="warn">
            <mat-icon>call_end</mat-icon>
            End Interview
          </button>
        </div>
      </mat-toolbar>

      <!-- Main Content -->
      <div class="interview-content">
        <!-- Left Panel - Video and Questions -->
        <div class="left-panel">
          <!-- Video Call Section -->
          <div class="video-section">
            <app-video-call 
              [interviewId]="interviewId"
              (connectionStateChanged)="onConnectionStateChanged($event)">
            </app-video-call>
          </div>

          <!-- Questions Section -->
          <div class="questions-section">
            <app-question-tabs
              [technologies]="interview?.requiredTechnologies || []"
              [experienceLevel]="interview?.experienceLevel || 'Mid'"
              [candidateResume]="interview?.candidateResume"
              (questionSelected)="onQuestionSelected($event)">
            </app-question-tabs>
          </div>
        </div>

        <!-- Center Panel - Code Editor -->
        <div class="center-panel">
          <app-candidate-code-editor
            [interviewId]="interviewId"
            [readOnly]="false"
            [showCollaboration]="true"
            [canExecute]="true"
            (codeChanged)="onCodeChanged($event)"
            (codeExecuted)="onCodeExecuted($event)">
          </app-candidate-code-editor>
        </div>

        <!-- Right Panel - AI Assistant and Recording -->
        <mat-sidenav-container class="right-panel">
          <mat-sidenav 
            #aiSidenav 
            mode="side" 
            position="end" 
            [opened]="showAIPanel"
            class="ai-sidenav">
            <app-ai-assistant-panel
              [technologies]="interview?.requiredTechnologies || []"
              [experienceLevel]="interview?.experienceLevel || 'Mid'"
              [candidateResume]="interview?.candidateResume"
              (questionGenerated)="onAIQuestionGenerated($event)">
            </app-ai-assistant-panel>
          </mat-sidenav>

          <mat-sidenav-content class="recording-panel">
            <app-recording-controls
              [interviewId]="interviewId"
              [showAdvancedSettings]="false"
              [showParticipantStatus]="true"
              (recordingStarted)="onRecordingStarted()"
              (recordingStopped)="onRecordingStopped($event)"
              (consentStatusChanged)="onConsentStatusChanged($event)">
            </app-recording-controls>
          </mat-sidenav-content>
        </mat-sidenav-container>
      </div>

      <!-- Feedback Modal -->
      <div class="feedback-overlay" *ngIf="showFeedbackForm">
        <div class="feedback-modal">
          <app-feedback-form
            [interviewId]="interviewId"
            [candidateName]="interview?.candidateName || 'Candidate'"
            [technologies]="interview?.requiredTechnologies || []"
            [questionsAsked]="questionsAsked"
            [interviewDuration]="getInterviewDuration()"
            (feedbackSubmitted)="onFeedbackSubmitted($event)"
            (cancelled)="onFeedbackCancelled()">
          </app-feedback-form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .interview-room-container {
      height: 100vh;
      display: flex;
      flex-direction: column;
      overflow: hidden;
    }

    .interview-toolbar {
      background: #1976d2;
      color: white;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 0 16px;
      min-height: 64px;
      z-index: 10;
    }

    .toolbar-left {
      display: flex;
      align-items: center;
      gap: 16px;
    }

    .interview-title {
      font-size: 18px;
      font-weight: 500;
    }

    .toolbar-center {
      flex: 1;
      display: flex;
      justify-content: center;
    }

    .interview-status {
      display: flex;
      align-items: center;
      gap: 8px;
      padding: 8px 16px;
      border-radius: 20px;
      background: rgba(255, 255, 255, 0.1);
      font-weight: 500;
    }

    .interview-status.active {
      background: rgba(76, 175, 80, 0.2);
      color: #4caf50;
    }

    .interview-status.connecting {
      background: rgba(255, 152, 0, 0.2);
      color: #ff9800;
    }

    .interview-status.ended {
      background: rgba(244, 67, 54, 0.2);
      color: #f44336;
    }

    .toolbar-right {
      display: flex;
      gap: 8px;
      align-items: center;
    }

    .toolbar-right button.active {
      background: rgba(255, 255, 255, 0.1);
    }

    .interview-content {
      flex: 1;
      display: grid;
      grid-template-columns: 1fr 1fr 300px;
      gap: 0;
      overflow: hidden;
    }

    .left-panel {
      display: flex;
      flex-direction: column;
      border-right: 1px solid #e0e0e0;
    }

    .video-section {
      height: 50%;
      min-height: 300px;
      border-bottom: 1px solid #e0e0e0;
    }

    .questions-section {
      height: 50%;
      overflow: hidden;
    }

    .center-panel {
      border-right: 1px solid #e0e0e0;
      overflow: hidden;
    }

    .right-panel {
      height: 100%;
    }

    .ai-sidenav {
      width: 400px;
      border-left: 1px solid #e0e0e0;
    }

    .recording-panel {
      height: 100%;
      overflow-y: auto;
    }

    .feedback-overlay {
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

    .feedback-modal {
      background: white;
      border-radius: 8px;
      max-width: 90vw;
      max-height: 90vh;
      overflow-y: auto;
      box-shadow: 0 8px 32px rgba(0, 0, 0, 0.3);
    }

    /* Responsive Design */
    @media (max-width: 1200px) {
      .interview-content {
        grid-template-columns: 1fr 1fr 250px;
      }
      
      .ai-sidenav {
        width: 350px;
      }
    }

    @media (max-width: 768px) {
      .interview-content {
        grid-template-columns: 1fr;
        grid-template-rows: 300px 1fr 200px;
      }
      
      .left-panel {
        flex-direction: row;
        border-right: none;
        border-bottom: 1px solid #e0e0e0;
      }
      
      .video-section {
        width: 50%;
        height: 100%;
        border-bottom: none;
        border-right: 1px solid #e0e0e0;
      }
      
      .questions-section {
        width: 50%;
        height: 100%;
      }
      
      .center-panel {
        border-right: none;
        border-bottom: 1px solid #e0e0e0;
      }
      
      .ai-sidenav {
        width: 100%;
      }
      
      .toolbar-left .interview-title {
        display: none;
      }
    }
  `]
})
export class InterviewRoomComponent implements OnInit, OnDestroy {
  interviewId!: string;
  interview?: Interview;
  interviewContext?: InterviewContext;
  participants: InterviewParticipant[] = [];
  questionsAsked: Question[] = [];
  
  showAIPanel = false;
  showFeedbackForm = false;
  connectionState = 'connecting';
  interviewStartTime?: Date;
  
  // Real-time features
  transcriptionText = '';
  isRecording = false;
  participantStatuses = new Map<string, ParticipantStatus>();
  aiGeneratedQuestions: Question[] = [];

  private destroy$ = new Subject<void>();

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private interviewService: InterviewService,
    private authService: AuthService,
    private socketService: SocketService,
    private snackBar: MatSnackBar,
    private dialog: MatDialog
  ) {}

  async ngOnInit(): Promise<void> {
    this.interviewId = this.route.snapshot.params['id'];
    
    if (!this.interviewId) {
      this.showError('Invalid interview ID');
      this.goBack();
      return;
    }

    try {
      await this.loadInterview();
      await this.initializeInterviewRoom();
      this.setupSubscriptions();
    } catch (error) {
      console.error('Error initializing interview room:', error);
      this.showError('Failed to initialize interview room');
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    
    // Disconnect from SignalR
    if (this.socketService.isConnected) {
      this.socketService.leaveInterview(this.interviewId);
      this.socketService.disconnect();
    }
    
    this.interviewService.disconnectFromInterviewRoom();
  }

  private async loadInterview(): Promise<void> {
    const response = await this.interviewService.getInterview(this.interviewId).toPromise();
    
    if (response) {
      this.interview = response;
    } else {
      throw new Error('Failed to load interview');
    }
  }

  private async initializeInterviewRoom(): Promise<void> {
    try {
      // Connect to SignalR hub
      await this.socketService.connect('interview');
      
      // Join interview room
      const currentUser = this.authService.getCurrentUser();
      const role = currentUser?.role === 'Interviewer' ? 'interviewer' : 'candidate';
      await this.socketService.joinInterview(this.interviewId, role);
      
      // Start interview session if not already started
      const sessionResponse = await this.interviewService.startInterviewSession(this.interviewId).toPromise();
      
      if (sessionResponse?.success && sessionResponse.data) {
        this.interviewStartTime = new Date();
        this.connectionState = 'active';
        this.showSuccess('Interview session started');
        
        // Notify other participants that we joined
        await this.socketService.updateParticipantStatus(this.interviewId, 'joined');
      }
    } catch (error) {
      console.error('Failed to initialize interview room:', error);
      this.connectionState = 'error';
      throw error;
    }
  }

  private setupSubscriptions(): void {
    // Interview context updates
    this.interviewService.currentInterview$
      .pipe(takeUntil(this.destroy$))
      .subscribe(context => {
        this.interviewContext = context || undefined;
      });

    // Participants updates
    this.interviewService.participants$
      .pipe(takeUntil(this.destroy$))
      .subscribe(participants => {
        this.participants = participants;
      });

    // Questions updates
    this.interviewService.questions$
      .pipe(takeUntil(this.destroy$))
      .subscribe(question => {
        // Add to questions asked list if not already present
        if (!this.questionsAsked.find(q => q.id === question.id)) {
          this.questionsAsked.push(question);
        }
      });

    // Real-time SignalR subscriptions
    this.setupSignalRSubscriptions();
  }

  private setupSignalRSubscriptions(): void {
    // Connection state updates
    this.socketService.connectionState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        switch (state) {
          case 'Disconnected':
            this.connectionState = 'disconnected';
            break;
          case 'Connected':
            this.connectionState = 'active';
            break;
          case 'Connecting':
            this.connectionState = 'connecting';
            break;
          case 'Reconnecting':
            this.connectionState = 'reconnecting';
            this.showError('Connection lost, attempting to reconnect...');
            break;
        }
      });

    // Real-time transcription updates
    this.socketService.transcriptionUpdates$
      .pipe(takeUntil(this.destroy$))
      .subscribe((update: TranscriptionUpdate) => {
        if (update.sessionId === this.interviewId) {
          this.handleTranscriptionUpdate(update);
        }
      });

    // AI question generation
    this.socketService.aiQuestions$
      .pipe(takeUntil(this.destroy$))
      .subscribe((aiQuestion: AIQuestionGenerated) => {
        if (aiQuestion.sessionId === this.interviewId) {
          this.handleAIQuestionGenerated(aiQuestion);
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
  }

  private handleTranscriptionUpdate(update: TranscriptionUpdate): void {
    if (update.isPartial) {
      // Update partial transcription (could show in real-time)
      console.log('Partial transcription:', update.text);
    } else {
      // Final transcription text
      this.transcriptionText += (this.transcriptionText ? ' ' : '') + update.text;
      console.log('Final transcription updated:', update.text);
    }
  }

  private handleAIQuestionGenerated(aiQuestion: AIQuestionGenerated): void {
    // Add AI generated questions to the list
    aiQuestion.questions.forEach(q => {
      const question: Question = {
        id: `ai-${Date.now()}-${Math.random()}`,
        questionText: q.text || q.question || q,
        technology: q.technology || 'General',
        difficulty: q.difficulty || 'Medium',
        type: 'Technical',
        source: 'AIGenerated',
        answer: q.answer || '',
        metadata: JSON.parse(JSON.stringify(q))
      };
      
      this.aiGeneratedQuestions.push(question);
      
      if (!this.questionsAsked.find(existing => existing.questionText === question.questionText)) {
        this.questionsAsked.push(question);
      }
    });

    this.showSuccess(`${aiQuestion.questions.length} AI question(s) generated`);
  }

  private handleParticipantStatusUpdate(status: ParticipantStatus): void {
    this.participantStatuses.set(status.participantId, status);
    
    const statusText = status.status === 'joined' ? 'joined' : 
                      status.status === 'left' ? 'left' : 
                      status.status === 'reconnecting' ? 'reconnecting' : 'disconnected';
    
    this.showSuccess(`${status.role} ${statusText} the interview`);
  }

  private handleRecordingNotification(notification: RecordingNotification): void {
    switch (notification.status) {
      case 'started':
        this.isRecording = true;
        this.showSuccess('Recording started');
        break;
      case 'stopped':
        this.isRecording = false;
        this.showSuccess('Recording stopped');
        break;
      case 'paused':
        this.showSuccess('Recording paused');
        break;
      case 'resumed':
        this.showSuccess('Recording resumed');
        break;
      case 'error':
        this.isRecording = false;
        this.showError(`Recording error: ${notification.message || 'Unknown error'}`);
        break;
    }
  }

  onConnectionStateChanged(state: any): void {
    this.connectionState = state;
  }

  onQuestionSelected(question: Question): void {
    if (!this.questionsAsked.find(q => q.id === question.id)) {
      this.questionsAsked.push(question);
    }
    this.showSuccess(`Question selected: ${question.questionText.substring(0, 50)}...`);
  }

  onAIQuestionGenerated(question: Question): void {
    this.questionsAsked.push(question);
    this.showSuccess('AI question generated and added');
  }

  onCodeChanged(code: string): void {
    // Handle code changes - could sync with other participants
    console.log('Code changed:', code.length, 'characters');
  }

  onCodeExecuted(result: { code: string; output: string; error?: string }): void {
    if (result.error) {
      this.showError('Code execution failed');
    } else {
      this.showSuccess('Code executed successfully');
    }
  }

  onRecordingStarted(): void {
    this.socketService.notifyRecordingStatus(this.interviewId, 'started');
    this.showSuccess('Recording started');
  }

  onRecordingStopped(blob: Blob): void {
    this.socketService.notifyRecordingStatus(this.interviewId, 'stopped');
    this.showSuccess(`Recording stopped. Size: ${this.formatFileSize(blob.size)}`);
  }

  onConsentStatusChanged(consentGiven: boolean): void {
    if (consentGiven) {
      this.showSuccess('Recording consent granted');
    } else {
      this.showError('Recording consent denied');
    }
  }

  toggleAIPanel(): void {
    this.showAIPanel = !this.showAIPanel;
  }

  async endInterview(): Promise<void> {
    try {
      // Notify participants that interview is ending
      await this.socketService.updateParticipantStatus(this.interviewId, 'left');
      
      // Stop recording if active
      if (this.isRecording) {
        await this.socketService.notifyRecordingStatus(this.interviewId, 'stopped');
      }
      
      // Show feedback form
      this.showFeedbackForm = true;
      this.connectionState = 'ended';
    } catch (error) {
      console.error('Error ending interview:', error);
      this.showError('Failed to end interview');
    }
  }

  // Method to request AI questions in real-time
  async requestAIQuestions(context: string): Promise<void> {
    if (!this.interview) return;
    
    try {
      await this.socketService.requestAIQuestions(
        this.interviewId,
        context,
        this.interview.requiredTechnologies || [],
        this.interview.experienceLevel || 'Mid'
      );
      
      this.showSuccess('AI questions requested...');
    } catch (error) {
      console.error('Error requesting AI questions:', error);
      this.showError('Failed to request AI questions');
    }
  }

  // Method to send transcription updates
  async sendTranscriptionUpdate(text: string, isPartial: boolean = false): Promise<void> {
    try {
      const currentUser = this.authService.getCurrentUser();
      const speakerId = currentUser?.id || 'unknown';
      
      await this.socketService.sendTranscriptionUpdate(
        this.interviewId,
        text,
        isPartial,
        speakerId
      );
    } catch (error) {
      console.error('Error sending transcription update:', error);
    }
  }

  onFeedbackSubmitted(feedback: Feedback): void {
    this.showFeedbackForm = false;
    this.showSuccess('Feedback submitted successfully');
    
    // Navigate back to dashboard
    setTimeout(() => {
      this.goBack();
    }, 2000);
  }

  onFeedbackCancelled(): void {
    this.showFeedbackForm = false;
  }

  goBack(): void {
    const user = this.authService.getCurrentUser();
    if (user?.role === 'Interviewer') {
      this.router.navigate(['/interview']);
    } else {
      this.router.navigate(['/']);
    }
  }

  getStatusClass(): string {
    switch (this.connectionState) {
      case 'active': return 'active';
      case 'connecting': return 'connecting';
      case 'ended': return 'ended';
      default: return 'connecting';
    }
  }

  getStatusIcon(): string {
    switch (this.connectionState) {
      case 'active': return 'videocam';
      case 'connecting': return 'hourglass_empty';
      case 'ended': return 'call_end';
      default: return 'hourglass_empty';
    }
  }

  getStatusText(): string {
    switch (this.connectionState) {
      case 'active': return 'Interview Active';
      case 'connecting': return 'Connecting...';
      case 'ended': return 'Interview Ended';
      default: return 'Initializing...';
    }
  }

  getInterviewDuration(): number {
    if (!this.interviewStartTime) return 0;
    return Math.floor((Date.now() - this.interviewStartTime.getTime()) / 1000);
  }

  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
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