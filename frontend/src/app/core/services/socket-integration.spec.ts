import { TestBed } from '@angular/core/testing';
import { Component } from '@angular/core';
import { ComponentFixture } from '@angular/core/testing';
import { of, Subject } from 'rxjs';
import * as signalR from '@microsoft/signalr';

import { SocketService, TranscriptionUpdate, AIQuestionGenerated, ParticipantStatus, RecordingNotification } from './socket.service';
import { AuthService } from './auth.service';

// Mock component to test integration
@Component({
  template: `<div>Test Component</div>`
})
class TestComponent {
  transcriptionUpdates: TranscriptionUpdate[] = [];
  aiQuestions: AIQuestionGenerated[] = [];
  participantStatuses: ParticipantStatus[] = [];
  recordingNotifications: RecordingNotification[] = [];

  constructor(private socketService: SocketService) {
    this.setupSubscriptions();
  }

  private setupSubscriptions(): void {
    this.socketService.transcriptionUpdates$.subscribe(update => {
      this.transcriptionUpdates.push(update);
    });

    this.socketService.aiQuestions$.subscribe(question => {
      this.aiQuestions.push(question);
    });

    this.socketService.participantStatus$.subscribe(status => {
      this.participantStatuses.push(status);
    });

    this.socketService.recordingNotifications$.subscribe(notification => {
      this.recordingNotifications.push(notification);
    });
  }

  async connectAndJoinInterview(interviewId: string): Promise<void> {
    await this.socketService.connect();
    await this.socketService.joinInterview(interviewId, 'interviewer');
  }

  async sendTestTranscription(interviewId: string, text: string): Promise<void> {
    await this.socketService.sendTranscriptionUpdate(interviewId, text, false, 'test-speaker');
  }

  async requestTestAIQuestions(interviewId: string): Promise<void> {
    await this.socketService.requestAIQuestions(interviewId, 'JavaScript interview', ['JavaScript'], 'medium');
  }
}

describe('SocketService Integration Tests', () => {
  let component: TestComponent;
  let fixture: ComponentFixture<TestComponent>;
  let socketService: SocketService;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let mockConnection: jasmine.SpyObj<signalR.HubConnection>;
  let eventHandlers: Map<string, Function> = new Map();

  beforeEach(async () => {
    const authSpy = jasmine.createSpyObj('AuthService', ['getToken']);
    mockConnection = jasmine.createSpyObj('HubConnection', [
      'start', 'stop', 'invoke', 'on', 'off', 'onreconnecting', 'onreconnected', 'onclose'
    ]);

    // Mock the 'on' method to capture event handlers
    mockConnection.on.and.callFake((eventName: string, handler: Function) => {
      eventHandlers.set(eventName, handler);
    });

    await TestBed.configureTestingModule({
      declarations: [TestComponent],
      providers: [
        SocketService,
        { provide: AuthService, useValue: authSpy }
      ]
    }).compileComponents();

    // Mock HubConnectionBuilder
    spyOn(signalR, 'HubConnectionBuilder').and.returnValue({
      withUrl: jasmine.createSpy().and.returnValue({
        withAutomaticReconnect: jasmine.createSpy().and.returnValue({
          configureLogging: jasmine.createSpy().and.returnValue({
            build: jasmine.createSpy().and.returnValue(mockConnection)
          })
        })
      })
    } as any);

    fixture = TestBed.createComponent(TestComponent);
    component = fixture.componentInstance;
    socketService = TestBed.inject(SocketService);
    authServiceSpy = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;

    // Setup default mocks
    authServiceSpy.getToken.and.returnValue('mock-token');
    mockConnection.start.and.returnValue(Promise.resolve());
    mockConnection.invoke.and.returnValue(Promise.resolve());
    Object.defineProperty(mockConnection, 'state', {
      get: () => signalR.HubConnectionState.Connected
    });
  });

  describe('Real-time Interview Flow', () => {
    const interviewId = 'test-interview-123';

    beforeEach(async () => {
      await component.connectAndJoinInterview(interviewId);
      fixture.detectChanges();
    });

    it('should handle complete interview workflow with real-time features', async () => {
      // 1. Simulate participant joining
      const participantJoinedHandler = eventHandlers.get('ParticipantJoined');
      expect(participantJoinedHandler).toBeDefined();
      
      participantJoinedHandler!(interviewId, 'candidate-123', 'candidate');
      
      expect(component.participantStatuses).toHaveSize(1);
      expect(component.participantStatuses[0]).toEqual(jasmine.objectContaining({
        sessionId: interviewId,
        participantId: 'candidate-123',
        status: 'joined',
        role: 'candidate'
      }));

      // 2. Simulate recording start
      const recordingHandler = eventHandlers.get('RecordingStatusUpdate');
      expect(recordingHandler).toBeDefined();
      
      recordingHandler!(interviewId, 'started', 'Recording started successfully');
      
      expect(component.recordingNotifications).toHaveSize(1);
      expect(component.recordingNotifications[0]).toEqual(jasmine.objectContaining({
        sessionId: interviewId,
        status: 'started',
        message: 'Recording started successfully'
      }));

      // 3. Simulate AI questions generation
      const aiQuestionsHandler = eventHandlers.get('AIQuestionsGenerated');
      expect(aiQuestionsHandler).toBeDefined();
      
      const mockQuestions = [
        { text: 'What is closure in JavaScript?', difficulty: 'medium' },
        { text: 'Explain event loop', difficulty: 'hard' }
      ];
      
      aiQuestionsHandler!(interviewId, mockQuestions, 'JavaScript interview');
      
      expect(component.aiQuestions).toHaveSize(1);
      expect(component.aiQuestions[0]).toEqual(jasmine.objectContaining({
        sessionId: interviewId,
        questions: mockQuestions,
        context: 'JavaScript interview'
      }));

      // 4. Simulate transcription updates
      const transcriptionHandler = eventHandlers.get('TranscriptionUpdate');
      expect(transcriptionHandler).toBeDefined();
      
      // Partial transcription
      transcriptionHandler!(interviewId, 'Hello, my name is...', true, 'candidate-123');
      
      expect(component.transcriptionUpdates).toHaveSize(1);
      expect(component.transcriptionUpdates[0]).toEqual(jasmine.objectContaining({
        sessionId: interviewId,
        text: 'Hello, my name is...',
        isPartial: true,
        speakerId: 'candidate-123'
      }));

      // Final transcription
      transcriptionHandler!(interviewId, 'Hello, my name is John Doe', false, 'candidate-123');
      
      expect(component.transcriptionUpdates).toHaveSize(2);
      expect(component.transcriptionUpdates[1]).toEqual(jasmine.objectContaining({
        sessionId: interviewId,
        text: 'Hello, my name is John Doe',
        isPartial: false,
        speakerId: 'candidate-123'
      }));

      // 5. Simulate participant leaving
      const participantLeftHandler = eventHandlers.get('ParticipantLeft');
      expect(participantLeftHandler).toBeDefined();
      
      participantLeftHandler!(interviewId, 'candidate-123', 'candidate');
      
      expect(component.participantStatuses).toHaveSize(2);
      expect(component.participantStatuses[1]).toEqual(jasmine.objectContaining({
        sessionId: interviewId,
        participantId: 'candidate-123',
        status: 'left',
        role: 'candidate'
      }));

      // 6. Simulate recording stop
      recordingHandler!(interviewId, 'stopped', 'Recording stopped successfully');
      
      expect(component.recordingNotifications).toHaveSize(2);
      expect(component.recordingNotifications[1]).toEqual(jasmine.objectContaining({
        sessionId: interviewId,
        status: 'stopped',
        message: 'Recording stopped successfully'
      }));
    });

    it('should handle AI question broadcasting', async () => {
      const aiQuestionBroadcastHandler = eventHandlers.get('AIQuestionBroadcast');
      expect(aiQuestionBroadcastHandler).toBeDefined();
      
      const broadcastQuestion = { text: 'Can you explain promises?', difficulty: 'medium' };
      
      aiQuestionBroadcastHandler!(interviewId, broadcastQuestion);
      
      expect(component.aiQuestions).toHaveSize(1);
      expect(component.aiQuestions[0]).toEqual(jasmine.objectContaining({
        sessionId: interviewId,
        questions: [broadcastQuestion],
        context: 'broadcast'
      }));
    });

    it('should handle participant status updates', async () => {
      const participantStatusHandler = eventHandlers.get('ParticipantStatusUpdate');
      expect(participantStatusHandler).toBeDefined();
      
      participantStatusHandler!(interviewId, 'interviewer-456', 'reconnecting', 'interviewer');
      
      expect(component.participantStatuses).toHaveSize(1);
      expect(component.participantStatuses[0]).toEqual(jasmine.objectContaining({
        sessionId: interviewId,
        participantId: 'interviewer-456',
        status: 'reconnecting',
        role: 'interviewer'
      }));
    });

    it('should send real-time updates to server', async () => {
      // Test sending transcription update
      await component.sendTestTranscription(interviewId, 'Test transcription');
      
      expect(mockConnection.invoke).toHaveBeenCalledWith(
        'UpdateTranscription',
        interviewId,
        'Test transcription',
        false,
        'test-speaker'
      );

      // Test requesting AI questions
      await component.requestTestAIQuestions(interviewId);
      
      expect(mockConnection.invoke).toHaveBeenCalledWith(
        'GenerateAIQuestions',
        interviewId,
        'JavaScript interview',
        ['JavaScript'],
        'medium'
      );
    });
  });

  describe('Connection Recovery', () => {
    const interviewId = 'test-interview-recovery';

    it('should handle connection loss and recovery', async () => {
      await component.connectAndJoinInterview(interviewId);
      
      // Simulate connection loss
      const onCloseHandler = mockConnection.onclose.calls.mostRecent().args[0];
      onCloseHandler(new Error('Connection lost'));
      
      // Verify connection state is updated
      expect(socketService.connectionState).toBe(signalR.HubConnectionState.Disconnected);
      
      // Simulate reconnection
      const onReconnectedHandler = mockConnection.onreconnected.calls.mostRecent().args[0];
      onReconnectedHandler('new-connection-id');
      
      // Verify reconnection behavior
      expect(mockConnection.invoke).toHaveBeenCalledWith('JoinInterview', interviewId, 'interviewer');
    });

    it('should handle reconnecting state', async () => {
      await component.connectAndJoinInterview(interviewId);
      
      // Simulate reconnecting state
      const onReconnectingHandler = mockConnection.onreconnecting.calls.mostRecent().args[0];
      onReconnectingHandler();
      
      expect(socketService.connectionState).toBe(signalR.HubConnectionState.Reconnecting);
    });
  });

  describe('Error Handling', () => {
    it('should handle connection failures gracefully', async () => {
      mockConnection.start.and.returnValue(Promise.reject(new Error('Connection failed')));
      
      await expectAsync(component.connectAndJoinInterview('test-interview')).toBeRejected();
      
      expect(socketService.reconnectionAttempts).toBeGreaterThan(0);
    });

    it('should handle invoke failures gracefully', async () => {
      await component.connectAndJoinInterview('test-interview');
      
      mockConnection.invoke.and.returnValue(Promise.reject(new Error('Invoke failed')));
      
      // Should not throw error, but log it
      await expectAsync(component.sendTestTranscription('test-interview', 'test')).toBeRejected();
    });
  });

  describe('Multiple Interview Sessions', () => {
    it('should filter events by interview session ID', async () => {
      const interviewId1 = 'interview-1';
      const interviewId2 = 'interview-2';
      
      await component.connectAndJoinInterview(interviewId1);
      
      // Simulate events for different interview sessions
      const transcriptionHandler = eventHandlers.get('TranscriptionUpdate');
      
      // Event for current interview - should be received
      transcriptionHandler!(interviewId1, 'Current interview text', false, 'speaker-1');
      
      // Event for different interview - should be ignored
      transcriptionHandler!(interviewId2, 'Other interview text', false, 'speaker-2');
      
      expect(component.transcriptionUpdates).toHaveSize(1);
      expect(component.transcriptionUpdates[0].sessionId).toBe(interviewId1);
    });
  });
});