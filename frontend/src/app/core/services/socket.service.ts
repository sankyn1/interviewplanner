import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, Subject } from 'rxjs';
import * as signalR from '@microsoft/signalr';

import { environment } from '@environments/environment';
import { AuthService } from './auth.service';

export interface SocketMessage {
  type: string;
  data: any;
  timestamp: Date;
}

export interface TranscriptionUpdate {
  sessionId: string;
  text: string;
  isPartial: boolean;
  timestamp: Date;
  speakerId?: string;
}

export interface AIQuestionGenerated {
  sessionId: string;
  questions: any[];
  context: string;
  timestamp: Date;
}

export interface ParticipantStatus {
  sessionId: string;
  participantId: string;
  status: 'joined' | 'left' | 'reconnecting' | 'disconnected';
  role: 'interviewer' | 'candidate';
  timestamp: Date;
}

export interface RecordingNotification {
  sessionId: string;
  status: 'started' | 'stopped' | 'paused' | 'resumed' | 'error';
  timestamp: Date;
  message?: string;
}

@Injectable({
  providedIn: 'root'
})
export class SocketService {
  private connection: signalR.HubConnection | null = null;
  private connectionStateSubject = new BehaviorSubject<signalR.HubConnectionState>(
    signalR.HubConnectionState.Disconnected
  );
  private messagesSubject = new BehaviorSubject<SocketMessage[]>([]);
  
  // Real-time feature subjects
  private transcriptionSubject = new Subject<TranscriptionUpdate>();
  private aiQuestionSubject = new Subject<AIQuestionGenerated>();
  private participantStatusSubject = new Subject<ParticipantStatus>();
  private recordingNotificationSubject = new Subject<RecordingNotification>();
  
  // Reconnection tracking
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private currentInterviewId: string | null = null;

  public connectionState$ = this.connectionStateSubject.asObservable();
  public messages$ = this.messagesSubject.asObservable();
  public transcriptionUpdates$ = this.transcriptionSubject.asObservable();
  public aiQuestions$ = this.aiQuestionSubject.asObservable();
  public participantStatus$ = this.participantStatusSubject.asObservable();
  public recordingNotifications$ = this.recordingNotificationSubject.asObservable();

  constructor(private authService: AuthService) {}

  async connect(hubName: string = 'interview'): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      return;
    }

    const token = this.authService.getToken();
    if (!token) {
      throw new Error('No authentication token available');
    }

    this.connection = new signalR.HubConnectionBuilder()
      .withUrl(`${environment.signalRUrl}/${hubName}`, {
        accessTokenFactory: () => token
      })
      .withAutomaticReconnect([0, 2000, 5000, 10000, 30000])
      .configureLogging(environment.production ? signalR.LogLevel.Warning : signalR.LogLevel.Information)
      .build();

    this.setupEventHandlers();

    try {
      await this.connection.start();
      this.connectionStateSubject.next(this.connection.state);
      this.reconnectAttempts = 0;
      
      // Rejoin interview room if we were previously connected
      if (this.currentInterviewId) {
        await this.joinInterview(this.currentInterviewId);
      }
    } catch (error) {
      console.error('SignalR connection failed:', error);
      this.reconnectAttempts++;
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (this.connection) {
      // Leave current interview room before disconnecting
      if (this.currentInterviewId) {
        await this.leaveInterview(this.currentInterviewId);
      }
      
      await this.connection.stop();
      this.connection = null;
      this.currentInterviewId = null;
      this.connectionStateSubject.next(signalR.HubConnectionState.Disconnected);
    }
  }

  async joinGroup(groupName: string): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('JoinGroup', groupName);
    }
  }

  async leaveGroup(groupName: string): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('LeaveGroup', groupName);
    }
  }

  // Interview-specific methods
  async joinInterview(interviewId: string, role: 'interviewer' | 'candidate' = 'interviewer'): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      this.currentInterviewId = interviewId;
      await this.connection.invoke('JoinInterview', interviewId, role);
    }
  }

  async leaveInterview(interviewId: string): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('LeaveInterview', interviewId);
      if (this.currentInterviewId === interviewId) {
        this.currentInterviewId = null;
      }
    }
  }

  // Transcription methods
  async sendTranscriptionUpdate(interviewId: string, text: string, isPartial: boolean, speakerId?: string): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('UpdateTranscription', interviewId, text, isPartial, speakerId);
    }
  }

  // AI question generation methods
  async requestAIQuestions(interviewId: string, context: string, technologies: string[], difficulty: string): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('GenerateAIQuestions', interviewId, context, technologies, difficulty);
    }
  }

  async broadcastAIQuestion(interviewId: string, question: any): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('BroadcastAIQuestion', interviewId, question);
    }
  }

  // Recording methods
  async notifyRecordingStatus(interviewId: string, status: string, message?: string): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('NotifyRecordingStatus', interviewId, status, message);
    }
  }

  // Participant status methods
  async updateParticipantStatus(interviewId: string, status: string): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke('UpdateParticipantStatus', interviewId, status);
    }
  }

  async sendMessage(methodName: string, ...args: any[]): Promise<void> {
    if (this.connection?.state === signalR.HubConnectionState.Connected) {
      await this.connection.invoke(methodName, ...args);
    }
  }

  onMessage(methodName: string): Observable<any> {
    return new Observable(observer => {
      if (this.connection) {
        this.connection.on(methodName, (data) => {
          observer.next(data);
        });
      }

      return () => {
        if (this.connection) {
          this.connection.off(methodName);
        }
      };
    });
  }

  get isConnected(): boolean {
    return this.connection?.state === signalR.HubConnectionState.Connected;
  }

  get connectionState(): signalR.HubConnectionState {
    return this.connection?.state ?? signalR.HubConnectionState.Disconnected;
  }

  get currentInterview(): string | null {
    return this.currentInterviewId;
  }

  get reconnectionAttempts(): number {
    return this.reconnectAttempts;
  }

  // Utility methods for connection health
  async testConnection(): Promise<boolean> {
    if (!this.isConnected) {
      return false;
    }

    try {
      await this.connection!.invoke('Ping');
      return true;
    } catch (error) {
      console.error('Connection test failed:', error);
      return false;
    }
  }

  // Clear all subjects when service is destroyed
  destroy(): void {
    this.transcriptionSubject.complete();
    this.aiQuestionSubject.complete();
    this.participantStatusSubject.complete();
    this.recordingNotificationSubject.complete();
    this.messagesSubject.complete();
    this.connectionStateSubject.complete();
  }

  private setupEventHandlers(): void {
    if (!this.connection) return;

    // Connection state handlers
    this.connection.onreconnecting(() => {
      this.connectionStateSubject.next(signalR.HubConnectionState.Reconnecting);
      console.log('SignalR reconnecting...');
    });

    this.connection.onreconnected(async (connectionId) => {
      this.connectionStateSubject.next(signalR.HubConnectionState.Connected);
      this.reconnectAttempts = 0;
      console.log('SignalR reconnected with connection ID:', connectionId);
      
      // Rejoin interview room after reconnection
      if (this.currentInterviewId) {
        try {
          await this.joinInterview(this.currentInterviewId);
        } catch (error) {
          console.error('Failed to rejoin interview after reconnection:', error);
        }
      }
    });

    this.connection.onclose((error) => {
      this.connectionStateSubject.next(signalR.HubConnectionState.Disconnected);
      console.log('SignalR connection closed:', error);
      
      // Attempt manual reconnection if automatic reconnection fails
      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        setTimeout(() => {
          this.attemptReconnection();
        }, 5000);
      }
    });

    // Generic message handler
    this.connection.on('ReceiveMessage', (message: SocketMessage) => {
      const currentMessages = this.messagesSubject.value;
      this.messagesSubject.next([...currentMessages, message]);
    });

    // Real-time transcription updates
    this.connection.on('TranscriptionUpdate', (sessionId: string, text: string, isPartial: boolean, speakerId?: string) => {
      const update: TranscriptionUpdate = {
        sessionId,
        text,
        isPartial,
        timestamp: new Date(),
        speakerId
      };
      this.transcriptionSubject.next(update);
    });

    // AI question generation notifications
    this.connection.on('AIQuestionsGenerated', (sessionId: string, questions: any[], context: string) => {
      const aiQuestion: AIQuestionGenerated = {
        sessionId,
        questions,
        context,
        timestamp: new Date()
      };
      this.aiQuestionSubject.next(aiQuestion);
    });

    this.connection.on('AIQuestionBroadcast', (sessionId: string, question: any) => {
      const aiQuestion: AIQuestionGenerated = {
        sessionId,
        questions: [question],
        context: 'broadcast',
        timestamp: new Date()
      };
      this.aiQuestionSubject.next(aiQuestion);
    });

    // Participant status updates
    this.connection.on('ParticipantStatusUpdate', (sessionId: string, participantId: string, status: string, role: string) => {
      const participantStatus: ParticipantStatus = {
        sessionId,
        participantId,
        status: status as any,
        role: role as any,
        timestamp: new Date()
      };
      this.participantStatusSubject.next(participantStatus);
    });

    // Recording notifications
    this.connection.on('RecordingStatusUpdate', (sessionId: string, status: string, message?: string) => {
      const notification: RecordingNotification = {
        sessionId,
        status: status as any,
        timestamp: new Date(),
        message
      };
      this.recordingNotificationSubject.next(notification);
    });

    // Interview room events
    this.connection.on('ParticipantJoined', (sessionId: string, participantId: string, role: string) => {
      this.participantStatusSubject.next({
        sessionId,
        participantId,
        status: 'joined',
        role: role as any,
        timestamp: new Date()
      });
    });

    this.connection.on('ParticipantLeft', (sessionId: string, participantId: string, role: string) => {
      this.participantStatusSubject.next({
        sessionId,
        participantId,
        status: 'left',
        role: role as any,
        timestamp: new Date()
      });
    });
  }

  private async attemptReconnection(): Promise<void> {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      console.error('Max reconnection attempts reached');
      return;
    }

    try {
      this.reconnectAttempts++;
      console.log(`Attempting manual reconnection (${this.reconnectAttempts}/${this.maxReconnectAttempts})`);
      await this.connect();
    } catch (error) {
      console.error('Manual reconnection failed:', error);
      if (this.reconnectAttempts < this.maxReconnectAttempts) {
        setTimeout(() => {
          this.attemptReconnection();
        }, 10000 * this.reconnectAttempts); // Exponential backoff
      }
    }
  }
}