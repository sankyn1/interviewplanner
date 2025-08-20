import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { of, Subject } from 'rxjs';
import * as signalR from '@microsoft/signalr';

import { InterviewRoomComponent } from './interview-room/interview-room.component';
import { InterviewService } from '../../core/services/interview.service';
import { AuthService } from '../../core/services/auth.service';
import { SocketService, TranscriptionUpdate, AIQuestionGenerated, ParticipantStatus, RecordingNotification } from '../../core/services/socket.service';
import { Interview } from '../../core/models/interview.models';

describe('InterviewRoom Real-time Integration E2E', () => {
  let component: InterviewRoomComponent;
  let fixture: ComponentFixture<InterviewRoomComponent>;
  let socketService: jasmine.SpyObj<SocketService>;
  let interviewService: jasmine.SpyObj<InterviewService>;
  let authService: jasmine.SpyObj<AuthService>;
  let router: jasmine.SpyObj<Router>;
  let snackBar: jasmine.SpyObj<MatSnackBar>;

  // Subjects to simulate real-time events
  let transcriptionSubject: Subject<TranscriptionUpdate>;
  let aiQuestionSubject: Subject<AIQuestionGenerated>;
  let participantStatusSubject: Subject<ParticipantStatus>;
  let recordingNotificationSubject: Subject<RecordingNotification>;
  let connectionStateSubject: Subject<signalR.HubConnectionState>;

  const mockInterview: Interview = {
    id: 'test-interview-123',
    candidateName: 'John Doe',
    candidateEmail: 'john@example.com',
    requiredTechnologies: ['JavaScript', 'React'],
    experienceLevel: 'Mid',
    scheduledAt: new Date(),
    status: 'InProgress',
    hrId: 'hr-123',
    interviewerId: 'interviewer-456',
    candidateResume: 'Mock resume content',
    createdAt: new Date()
  };

  beforeEach(async () => {
    // Create subjects for real-time events
    transcriptionSubject = new Subject<TranscriptionUpdate>();
    aiQuestionSubject = new Subject<AIQuestionGenerated>();
    participantStatusSubject = new Subject<ParticipantStatus>();
    recordingNotificationSubject = new Subject<RecordingNotification>();
    connectionStateSubject = new Subject<signalR.HubConnectionState>();

    // Create spies
    const socketSpy = jasmine.createSpyObj('SocketService', [
      'connect', 'disconnect', 'joinInterview', 'leaveInterview',
      'sendTranscriptionUpdate', 'requestAIQuestions', 'broadcastAIQuestion',
      'notifyRecordingStatus', 'updateParticipantStatus', 'testConnection'
    ], {
      transcriptionUpdates$: transcriptionSubject.asObservable(),
      aiQuestions$: aiQuestionSubject.asObservable(),
      participantStatus$: participantStatusSubject.asObservable(),
      recordingNotifications$: recordingNotificationSubject.asObservable(),
      connectionState$: connectionStateSubject.asObservable(),
      isConnected: true,
      currentInterview: 'test-interview-123'
    });

    const interviewSpy = jasmine.createSpyObj('InterviewService', [
      'getInterview', 'startInterviewSession', 'connectToInterviewRoom', 'disconnectFromInterviewRoom'
    ], {
      currentInterview$: of(null),
      participants$: of([]),
      questions$: of(null)
    });

    const authSpy = jasmine.createSpyObj('AuthService', ['getCurrentUser']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    await TestBed.configureTestingModule({
      imports: [InterviewRoomComponent],
      providers: [
        { provide: SocketService, useValue: socketSpy },
        { provide: InterviewService, useValue: interviewSpy },
        { provide: AuthService, useValue: authSpy },
        { provide: Router, useValue: routerSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: MatDialog, useValue: jasmine.createSpyObj('MatDialog', ['open']) },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: { params: { id: 'test-interview-123' } }
          }
        }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(InterviewRoomComponent);
    component = fixture.componentInstance;
    
    socketService = TestBed.inject(SocketService) as jasmine.SpyObj<SocketService>;
    interviewService = TestBed.inject(InterviewService) as jasmine.SpyObj<InterviewService>;
    authService = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    router = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    snackBar = TestBed.inject(MatSnackBar) as jasmine.SpyObj<MatSnackBar>;

    // Setup default return values
    interviewService.getInterview.and.returnValue(of({ success: true, data: mockInterview }));
    interviewService.startInterviewSession.and.returnValue(of({ success: true, data: {} }));
    interviewService.connectToInterviewRoom.and.returnValue(Promise.resolve());
    authService.getCurrentUser.and.returnValue({ id: 'user-123', role: 'Interviewer', email: 'test@example.com' });
    
    socketService.connect.and.returnValue(Promise.resolve());
    socketService.joinInterview.and.returnValue(Promise.resolve());
    socketService.updateParticipantStatus.and.returnValue(Promise.resolve());
    snackBar.open.and.returnValue({ onAction: () => of(null) } as any);
  });

  describe('Complete Real-time Interview Flow', () => {
    beforeEach(async () => {
      await component.ngOnInit();
      fixture.detectChanges();
    });

    it('should initialize interview room with real-time connections', () => {
      expect(socketService.connect).toHaveBeenCalledWith('interview');
      expect(socketService.joinInterview).toHaveBeenCalledWith('test-interview-123', 'interviewer');
      expect(socketService.updateParticipantStatus).toHaveBeenCalledWith('test-interview-123', 'joined');
      expect(component.connectionState).toBe('active');
    });

    it('should handle real-time transcription updates', () => {
      const transcriptionUpdate: TranscriptionUpdate = {
        sessionId: 'test-interview-123',
        text: 'Hello, this is a test transcription',
        isPartial: false,
        timestamp: new Date(),
        speakerId: 'candidate-123'
      };

      transcriptionSubject.next(transcriptionUpdate);
      fixture.detectChanges();

      expect(component.transcriptionText).toContain('Hello, this is a test transcription');
    });

    it('should handle partial transcription updates', () => {
      const partialUpdate: TranscriptionUpdate = {
        sessionId: 'test-interview-123',
        text: 'Hello, this is...',
        isPartial: true,
        timestamp: new Date(),
        speakerId: 'candidate-123'
      };

      transcriptionSubject.next(partialUpdate);
      fixture.detectChanges();

      // Partial updates should be logged but not added to final transcription
      expect(component.transcriptionText).toBe('');
    });

    it('should handle AI question generation', () => {
      const aiQuestions: AIQuestionGenerated = {
        sessionId: 'test-interview-123',
        questions: [
          { text: 'What is closure in JavaScript?', difficulty: 'medium', technology: 'JavaScript' },
          { text: 'Explain React hooks', difficulty: 'hard', technology: 'React' }
        ],
        context: 'JavaScript and React interview',
        timestamp: new Date()
      };

      aiQuestionSubject.next(aiQuestions);
      fixture.detectChanges();

      expect(component.aiGeneratedQuestions).toHaveSize(2);
      expect(component.questionsAsked).toHaveSize(2);
      expect(snackBar.open).toHaveBeenCalledWith('2 AI question(s) generated', 'Close', jasmine.any(Object));
    });

    it('should handle participant status updates', () => {
      const participantStatus: ParticipantStatus = {
        sessionId: 'test-interview-123',
        participantId: 'candidate-123',
        status: 'joined',
        role: 'candidate',
        timestamp: new Date()
      };

      participantStatusSubject.next(participantStatus);
      fixture.detectChanges();

      expect(component.participantStatuses.get('candidate-123')).toEqual(participantStatus);
      expect(snackBar.open).toHaveBeenCalledWith('candidate joined the interview', 'Close', jasmine.any(Object));
    });

    it('should handle recording notifications', () => {
      const recordingNotification: RecordingNotification = {
        sessionId: 'test-interview-123',
        status: 'started',
        timestamp: new Date(),
        message: 'Recording started successfully'
      };

      recordingNotificationSubject.next(recordingNotification);
      fixture.detectChanges();

      expect(component.isRecording).toBeTruthy();
      expect(snackBar.open).toHaveBeenCalledWith('Recording started', 'Close', jasmine.any(Object));
    });

    it('should handle connection state changes', () => {
      // Test connecting state
      connectionStateSubject.next(signalR.HubConnectionState.Connecting);
      fixture.detectChanges();
      expect(component.connectionState).toBe('connecting');

      // Test connected state
      connectionStateSubject.next(signalR.HubConnectionState.Connected);
      fixture.detectChanges();
      expect(component.connectionState).toBe('active');

      // Test reconnecting state
      connectionStateSubject.next(signalR.HubConnectionState.Reconnecting);
      fixture.detectChanges();
      expect(component.connectionState).toBe('reconnecting');
      expect(snackBar.open).toHaveBeenCalledWith('Connection lost, attempting to reconnect...', 'Close', jasmine.any(Object));

      // Test disconnected state
      connectionStateSubject.next(signalR.HubConnectionState.Disconnected);
      fixture.detectChanges();
      expect(component.connectionState).toBe('disconnected');
    });

    it('should send real-time updates when recording starts', async () => {
      await component.onRecordingStarted();

      expect(socketService.notifyRecordingStatus).toHaveBeenCalledWith('test-interview-123', 'started');
    });

    it('should send real-time updates when recording stops', async () => {
      const mockBlob = new Blob(['test'], { type: 'video/webm' });
      await component.onRecordingStopped(mockBlob);

      expect(socketService.notifyRecordingStatus).toHaveBeenCalledWith('test-interview-123', 'stopped');
    });

    it('should request AI questions in real-time', async () => {
      await component.requestAIQuestions('JavaScript interview context');

      expect(socketService.requestAIQuestions).toHaveBeenCalledWith(
        'test-interview-123',
        'JavaScript interview context',
        ['JavaScript', 'React'],
        'Mid'
      );
    });

    it('should send transcription updates', async () => {
      await component.sendTranscriptionUpdate('Hello world', false);

      expect(socketService.sendTranscriptionUpdate).toHaveBeenCalledWith(
        'test-interview-123',
        'Hello world',
        false,
        'user-123'
      );
    });

    it('should handle interview end with real-time cleanup', async () => {
      await component.endInterview();

      expect(socketService.updateParticipantStatus).toHaveBeenCalledWith('test-interview-123', 'left');
      expect(component.connectionState).toBe('ended');
      expect(component.showFeedbackForm).toBeTruthy();
    });

    it('should filter events by interview session ID', () => {
      const wrongSessionUpdate: TranscriptionUpdate = {
        sessionId: 'different-interview-456',
        text: 'This should be ignored',
        isPartial: false,
        timestamp: new Date(),
        speakerId: 'candidate-123'
      };

      const correctSessionUpdate: TranscriptionUpdate = {
        sessionId: 'test-interview-123',
        text: 'This should be processed',
        isPartial: false,
        timestamp: new Date(),
        speakerId: 'candidate-123'
      };

      transcriptionSubject.next(wrongSessionUpdate);
      transcriptionSubject.next(correctSessionUpdate);
      fixture.detectChanges();

      expect(component.transcriptionText).toBe('This should be processed');
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle connection failures gracefully', async () => {
      socketService.connect.and.returnValue(Promise.reject(new Error('Connection failed')));

      await expectAsync(component.ngOnInit()).toBeRejected();
      expect(component.connectionState).toBe('error');
    });

    it('should handle recording errors', () => {
      const errorNotification: RecordingNotification = {
        sessionId: 'test-interview-123',
        status: 'error',
        timestamp: new Date(),
        message: 'Recording device not available'
      };

      recordingNotificationSubject.next(errorNotification);
      fixture.detectChanges();

      expect(component.isRecording).toBeFalsy();
      expect(snackBar.open).toHaveBeenCalledWith(
        'Recording error: Recording device not available',
        'Close',
        jasmine.any(Object)
      );
    });

    it('should cleanup connections on component destroy', () => {
      component.ngOnDestroy();

      expect(socketService.leaveInterview).toHaveBeenCalledWith('test-interview-123');
      expect(socketService.disconnect).toHaveBeenCalled();
    });
  });

  describe('Multi-participant Scenarios', () => {
    beforeEach(async () => {
      await component.ngOnInit();
      fixture.detectChanges();
    });

    it('should handle multiple participants joining and leaving', () => {
      // Candidate joins
      const candidateJoined: ParticipantStatus = {
        sessionId: 'test-interview-123',
        participantId: 'candidate-123',
        status: 'joined',
        role: 'candidate',
        timestamp: new Date()
      };

      participantStatusSubject.next(candidateJoined);
      fixture.detectChanges();

      expect(component.participantStatuses.size).toBe(1);

      // Another interviewer joins
      const interviewerJoined: ParticipantStatus = {
        sessionId: 'test-interview-123',
        participantId: 'interviewer-789',
        status: 'joined',
        role: 'interviewer',
        timestamp: new Date()
      };

      participantStatusSubject.next(interviewerJoined);
      fixture.detectChanges();

      expect(component.participantStatuses.size).toBe(2);

      // Candidate leaves
      const candidateLeft: ParticipantStatus = {
        sessionId: 'test-interview-123',
        participantId: 'candidate-123',
        status: 'left',
        role: 'candidate',
        timestamp: new Date()
      };

      participantStatusSubject.next(candidateLeft);
      fixture.detectChanges();

      expect(component.participantStatuses.get('candidate-123')?.status).toBe('left');
    });

    it('should handle concurrent transcription from multiple speakers', () => {
      const candidateTranscription: TranscriptionUpdate = {
        sessionId: 'test-interview-123',
        text: 'I think the answer is...',
        isPartial: false,
        timestamp: new Date(),
        speakerId: 'candidate-123'
      };

      const interviewerTranscription: TranscriptionUpdate = {
        sessionId: 'test-interview-123',
        text: 'That is correct.',
        isPartial: false,
        timestamp: new Date(),
        speakerId: 'interviewer-456'
      };

      transcriptionSubject.next(candidateTranscription);
      transcriptionSubject.next(interviewerTranscription);
      fixture.detectChanges();

      expect(component.transcriptionText).toContain('I think the answer is...');
      expect(component.transcriptionText).toContain('That is correct.');
    });
  });
});