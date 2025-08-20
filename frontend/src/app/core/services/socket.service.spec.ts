import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import * as signalR from '@microsoft/signalr';

import { SocketService, TranscriptionUpdate, AIQuestionGenerated, ParticipantStatus, RecordingNotification } from './socket.service';
import { AuthService } from './auth.service';

describe('SocketService', () => {
  let service: SocketService;
  let authServiceSpy: jasmine.SpyObj<AuthService>;
  let mockConnection: jasmine.SpyObj<signalR.HubConnection>;

  beforeEach(() => {
    const authSpy = jasmine.createSpyObj('AuthService', ['getToken']);
    mockConnection = jasmine.createSpyObj('HubConnection', [
      'start', 'stop', 'invoke', 'on', 'off', 'onreconnecting', 'onreconnected', 'onclose'
    ]);

    TestBed.configureTestingModule({
      providers: [
        SocketService,
        { provide: AuthService, useValue: authSpy }
      ]
    });

    service = TestBed.inject(SocketService);
    authServiceSpy = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;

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
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('connect', () => {
    beforeEach(() => {
      authServiceSpy.getToken.and.returnValue('mock-token');
      mockConnection.start.and.returnValue(Promise.resolve());
      Object.defineProperty(mockConnection, 'state', {
        get: () => signalR.HubConnectionState.Connected
      });
    });

    it('should connect successfully with valid token', async () => {
      await service.connect();

      expect(mockConnection.start).toHaveBeenCalled();
      expect(service.isConnected).toBeTruthy();
    });

    it('should throw error when no token available', async () => {
      authServiceSpy.getToken.and.returnValue(null);

      await expectAsync(service.connect()).toBeRejectedWithError('No authentication token available');
    });

    it('should not reconnect if already connected', async () => {
      // First connection
      await service.connect();
      mockConnection.start.calls.reset();

      // Second connection attempt
      await service.connect();

      expect(mockConnection.start).not.toHaveBeenCalled();
    });

    it('should rejoin interview after reconnection', async () => {
      const interviewId = 'test-interview-id';
      
      // First connect and join interview
      await service.connect();
      await service.joinInterview(interviewId);
      
      // Simulate reconnection
      mockConnection.start.calls.reset();
      mockConnection.invoke.calls.reset();
      
      await service.connect();
      
      expect(mockConnection.invoke).toHaveBeenCalledWith('JoinInterview', interviewId, 'interviewer');
    });
  });

  describe('disconnect', () => {
    beforeEach(async () => {
      authServiceSpy.getToken.and.returnValue('mock-token');
      mockConnection.start.and.returnValue(Promise.resolve());
      mockConnection.stop.and.returnValue(Promise.resolve());
      Object.defineProperty(mockConnection, 'state', {
        get: () => signalR.HubConnectionState.Connected
      });
      
      await service.connect();
    });

    it('should disconnect and clean up', async () => {
      await service.disconnect();

      expect(mockConnection.stop).toHaveBeenCalled();
      expect(service.currentInterview).toBeNull();
    });

    it('should leave interview before disconnecting', async () => {
      const interviewId = 'test-interview-id';
      await service.joinInterview(interviewId);

      await service.disconnect();

      expect(mockConnection.invoke).toHaveBeenCalledWith('LeaveInterview', interviewId);
    });
  });

  describe('interview methods', () => {
    beforeEach(async () => {
      authServiceSpy.getToken.and.returnValue('mock-token');
      mockConnection.start.and.returnValue(Promise.resolve());
      mockConnection.invoke.and.returnValue(Promise.resolve());
      Object.defineProperty(mockConnection, 'state', {
        get: () => signalR.HubConnectionState.Connected
      });
      
      await service.connect();
    });

    it('should join interview', async () => {
      const interviewId = 'test-interview-id';
      
      await service.joinInterview(interviewId, 'candidate');

      expect(mockConnection.invoke).toHaveBeenCalledWith('JoinInterview', interviewId, 'candidate');
      expect(service.currentInterview).toBe(interviewId);
    });

    it('should leave interview', async () => {
      const interviewId = 'test-interview-id';
      await service.joinInterview(interviewId);

      await service.leaveInterview(interviewId);

      expect(mockConnection.invoke).toHaveBeenCalledWith('LeaveInterview', interviewId);
      expect(service.currentInterview).toBeNull();
    });

    it('should send transcription update', async () => {
      const interviewId = 'test-interview-id';
      const text = 'Hello world';
      const isPartial = false;
      const speakerId = 'speaker-1';

      await service.sendTranscriptionUpdate(interviewId, text, isPartial, speakerId);

      expect(mockConnection.invoke).toHaveBeenCalledWith('UpdateTranscription', interviewId, text, isPartial, speakerId);
    });

    it('should request AI questions', async () => {
      const interviewId = 'test-interview-id';
      const context = 'JavaScript interview';
      const technologies = ['JavaScript', 'React'];
      const difficulty = 'medium';

      await service.requestAIQuestions(interviewId, context, technologies, difficulty);

      expect(mockConnection.invoke).toHaveBeenCalledWith('GenerateAIQuestions', interviewId, context, technologies, difficulty);
    });

    it('should broadcast AI question', async () => {
      const interviewId = 'test-interview-id';
      const question = { text: 'What is closure?', difficulty: 'medium' };

      await service.broadcastAIQuestion(interviewId, question);

      expect(mockConnection.invoke).toHaveBeenCalledWith('BroadcastAIQuestion', interviewId, question);
    });

    it('should notify recording status', async () => {
      const interviewId = 'test-interview-id';
      const status = 'started';
      const message = 'Recording started successfully';

      await service.notifyRecordingStatus(interviewId, status, message);

      expect(mockConnection.invoke).toHaveBeenCalledWith('NotifyRecordingStatus', interviewId, status, message);
    });

    it('should update participant status', async () => {
      const interviewId = 'test-interview-id';
      const status = 'joined';

      await service.updateParticipantStatus(interviewId, status);

      expect(mockConnection.invoke).toHaveBeenCalledWith('UpdateParticipantStatus', interviewId, status);
    });
  });

  describe('real-time events', () => {
    let transcriptionUpdates: TranscriptionUpdate[] = [];
    let aiQuestions: AIQuestionGenerated[] = [];
    let participantStatuses: ParticipantStatus[] = [];
    let recordingNotifications: RecordingNotification[] = [];

    beforeEach(async () => {
      authServiceSpy.getToken.and.returnValue('mock-token');
      mockConnection.start.and.returnValue(Promise.resolve());
      Object.defineProperty(mockConnection, 'state', {
        get: () => signalR.HubConnectionState.Connected
      });

      // Subscribe to observables
      service.transcriptionUpdates$.subscribe(update => transcriptionUpdates.push(update));
      service.aiQuestions$.subscribe(question => aiQuestions.push(question));
      service.participantStatus$.subscribe(status => participantStatuses.push(status));
      service.recordingNotifications$.subscribe(notification => recordingNotifications.push(notification));

      await service.connect();
    });

    it('should handle transcription updates', () => {
      const sessionId = 'session-1';
      const text = 'Hello world';
      const isPartial = false;
      const speakerId = 'speaker-1';

      // Simulate receiving transcription update
      const onCallback = mockConnection.on.calls.all().find(call => call.args[0] === 'TranscriptionUpdate');
      expect(onCallback).toBeDefined();
      
      onCallback!.args[1](sessionId, text, isPartial, speakerId);

      expect(transcriptionUpdates).toHaveSize(1);
      expect(transcriptionUpdates[0]).toEqual(jasmine.objectContaining({
        sessionId,
        text,
        isPartial,
        speakerId
      }));
    });

    it('should handle AI questions generated', () => {
      const sessionId = 'session-1';
      const questions = [{ text: 'What is closure?', difficulty: 'medium' }];
      const context = 'JavaScript interview';

      // Simulate receiving AI questions
      const onCallback = mockConnection.on.calls.all().find(call => call.args[0] === 'AIQuestionsGenerated');
      expect(onCallback).toBeDefined();
      
      onCallback!.args[1](sessionId, questions, context);

      expect(aiQuestions).toHaveSize(1);
      expect(aiQuestions[0]).toEqual(jasmine.objectContaining({
        sessionId,
        questions,
        context
      }));
    });

    it('should handle participant status updates', () => {
      const sessionId = 'session-1';
      const participantId = 'participant-1';
      const status = 'joined';
      const role = 'candidate';

      // Simulate participant status update
      const onCallback = mockConnection.on.calls.all().find(call => call.args[0] === 'ParticipantStatusUpdate');
      expect(onCallback).toBeDefined();
      
      onCallback!.args[1](sessionId, participantId, status, role);

      expect(participantStatuses).toHaveSize(1);
      expect(participantStatuses[0]).toEqual(jasmine.objectContaining({
        sessionId,
        participantId,
        status,
        role
      }));
    });

    it('should handle recording notifications', () => {
      const sessionId = 'session-1';
      const status = 'started';
      const message = 'Recording started successfully';

      // Simulate recording status update
      const onCallback = mockConnection.on.calls.all().find(call => call.args[0] === 'RecordingStatusUpdate');
      expect(onCallback).toBeDefined();
      
      onCallback!.args[1](sessionId, status, message);

      expect(recordingNotifications).toHaveSize(1);
      expect(recordingNotifications[0]).toEqual(jasmine.objectContaining({
        sessionId,
        status,
        message
      }));
    });
  });

  describe('connection health', () => {
    beforeEach(async () => {
      authServiceSpy.getToken.and.returnValue('mock-token');
      mockConnection.start.and.returnValue(Promise.resolve());
      Object.defineProperty(mockConnection, 'state', {
        get: () => signalR.HubConnectionState.Connected
      });
      
      await service.connect();
    });

    it('should test connection successfully', async () => {
      mockConnection.invoke.and.returnValue(Promise.resolve());

      const result = await service.testConnection();

      expect(result).toBeTruthy();
      expect(mockConnection.invoke).toHaveBeenCalledWith('Ping');
    });

    it('should return false when connection test fails', async () => {
      mockConnection.invoke.and.returnValue(Promise.reject('Connection failed'));

      const result = await service.testConnection();

      expect(result).toBeFalsy();
    });

    it('should return false when not connected', async () => {
      Object.defineProperty(mockConnection, 'state', {
        get: () => signalR.HubConnectionState.Disconnected
      });

      const result = await service.testConnection();

      expect(result).toBeFalsy();
    });
  });

  describe('cleanup', () => {
    it('should complete all subjects on destroy', () => {
      spyOn(service['transcriptionSubject'], 'complete');
      spyOn(service['aiQuestionSubject'], 'complete');
      spyOn(service['participantStatusSubject'], 'complete');
      spyOn(service['recordingNotificationSubject'], 'complete');

      service.destroy();

      expect(service['transcriptionSubject'].complete).toHaveBeenCalled();
      expect(service['aiQuestionSubject'].complete).toHaveBeenCalled();
      expect(service['participantStatusSubject'].complete).toHaveBeenCalled();
      expect(service['recordingNotificationSubject'].complete).toHaveBeenCalled();
    });
  });
});