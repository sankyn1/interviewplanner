import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, BehaviorSubject, Subject } from 'rxjs';
import { HubConnection, HubConnectionBuilder, LogLevel } from '@microsoft/signalr';

import { environment } from '@environments/environment';
import {
  Interview,
  InterviewSession,
  Question,
  QuestionGenerationRequest,
  QuestionGenerationResponse,
  FollowUpQuestionRequest,
  Feedback,
  RecordingSession,
  TranscriptionChunk,
  InterviewContext,
  InterviewParticipant,
  InterviewRoomMessage,
  TranscriptionMessage,
  QuestionMessage,
  RecordingMessage
} from '../models/interview.models';
import { ApiResponse } from '../models/common.models';

@Injectable({
  providedIn: 'root'
})
export class InterviewService {
  private hubConnection?: HubConnection;
  private currentInterviewSubject = new BehaviorSubject<InterviewContext | null>(null);
  private participantsSubject = new BehaviorSubject<InterviewParticipant[]>([]);
  private transcriptionSubject = new Subject<TranscriptionChunk>();
  private questionsSubject = new Subject<Question>();
  private recordingStatusSubject = new BehaviorSubject<string>('stopped');

  public currentInterview$ = this.currentInterviewSubject.asObservable();
  public participants$ = this.participantsSubject.asObservable();
  public transcription$ = this.transcriptionSubject.asObservable();
  public questions$ = this.questionsSubject.asObservable();
  public recordingStatus$ = this.recordingStatusSubject.asObservable();

  constructor(private http: HttpClient) {}

  // Interview Management
  getInterview(id: string): Observable<Interview> {
    return this.http.get<Interview>(`${environment.apiUrl}/interview/${id}`);
  }

  // No session endpoint exposed; use GetInterview for details
  getInterviewSession(id: string): Observable<ApiResponse<InterviewSession>> {
    return this.http.get<ApiResponse<InterviewSession>>(`${environment.apiUrl}/interview/${id}`);
  }

  startInterviewSession(interviewId: string): Observable<ApiResponse<InterviewSession>> {
    return this.http.post<ApiResponse<InterviewSession>>(`${environment.apiUrl}/interview/${interviewId}/start`, {});
  }

  // End session maps to complete interview
  endInterview(interviewId: string): Observable<any> {
    return this.http.post<any>(`${environment.apiUrl}/interview/${interviewId}/complete`, {});
  }

  // Question Management
  generateQuestions(request: QuestionGenerationRequest): Observable<any> {
    // Map to AIController generate-questions
    const payload = {
      technologies: request.technologies,
      experienceLevel: request.experienceLevel,
      candidateResume: request.candidateResume || '',
      jobContext: request.jobContext || '',
      aiProvider: request.aiProvider || '',
      difficulty: request.difficulty,
      maxQuestions: request.questionCount || 5,
      language: 'English'
    };
    return this.http.post<any>(`${environment.apiUrl}/ai/generate-questions`, payload);
  }

  generateFollowUpQuestion(request: FollowUpQuestionRequest): Observable<any> {
    const payload = {
      interviewId: '',
      candidateResponse: request.candidateResponse || '',
      currentQuestion: request.currentQuestion?.questionText || '',
      technologies: request.technologies,
      experienceLevel: request.experienceLevel,
      conversationHistory: request.context
    };
    return this.http.post<any>(`${environment.apiUrl}/ai/generate-followup`, payload);
  }

  getDatabaseQuestions(technologies: string[], difficulty?: string, type?: string): Observable<any> {
    const body = technologies;
    const params: any = {};
    if (difficulty) params.difficulty = difficulty;
    if (type) params.type = type;
    return this.http.post<any>(`${environment.apiUrl}/question/by-technologies`, body, { params });
  }

  // Feedback Management
  submitFeedback(interviewSessionId: string, feedback: Partial<Feedback>): Observable<any> {
    return this.http.post<any>(`${environment.apiUrl}/feedback/submit/${interviewSessionId}`, feedback);
  }

  // Recording Management
  startRecording(sessionId: string): Observable<ApiResponse<RecordingSession>> {
    return this.http.post<ApiResponse<RecordingSession>>(`${environment.apiUrl}/recording/${sessionId}/start`, {});
  }

  stopRecording(sessionId: string): Observable<ApiResponse<void>> {
    return this.http.post<ApiResponse<void>>(`${environment.apiUrl}/recording/${sessionId}/stop`, {});
  }

  getRecordingStatus(sessionId: string): Observable<any> {
    return this.http.get<any>(`${environment.apiUrl}/recording/${sessionId}/status`);
  }

  // SignalR Connection Management
  async connectToInterviewRoom(interviewId: string): Promise<void> {
    if (this.hubConnection?.state === 'Connected') {
      await this.disconnectFromInterviewRoom();
    }

    this.hubConnection = new HubConnectionBuilder()
      .withUrl(`${environment.signalRUrl}/interview`, {
        withCredentials: true
      })
      .withAutomaticReconnect()
      .configureLogging(LogLevel.Information)
      .build();

    this.setupSignalRHandlers();

    try {
      await this.hubConnection.start();
      await this.hubConnection.invoke('JoinInterview', interviewId);
    } catch (error) {
      console.error('Error connecting to interview room:', error);
      throw error;
    }
  }

  async disconnectFromInterviewRoom(): Promise<void> {
    if (this.hubConnection) {
      try {
        await this.hubConnection.stop();
      } catch (error) {
        console.error('Error disconnecting from interview room:', error);
      }
      this.hubConnection = undefined;
    }
  }

  // SignalR Message Sending
  async sendMessage(message: InterviewRoomMessage): Promise<void> {
    if (this.hubConnection?.state === 'Connected') {
      await this.hubConnection.invoke('SendMessage', message);
    }
  }

  async sendTranscriptionUpdate(interviewId: string, chunk: TranscriptionChunk): Promise<void> {
    const message: TranscriptionMessage = {
      type: 'transcription-update',
      data: { chunk, isPartial: false },
      timestamp: new Date().toISOString(),
      from: 'interviewer',
      interviewId
    };
    await this.sendMessage(message);
  }

  async sendQuestionUpdate(interviewId: string, question: Question, source: 'ai' | 'database'): Promise<void> {
    const message: QuestionMessage = {
      type: 'question-selected',
      data: { question, source },
      timestamp: new Date().toISOString(),
      from: 'interviewer',
      interviewId
    };
    await this.sendMessage(message);
  }

  async sendRecordingUpdate(interviewId: string, status: string, consentGiven?: boolean): Promise<void> {
    const message: RecordingMessage = {
      type: status === 'started' ? 'recording-started' : 'recording-stopped',
      data: { status, consentGiven },
      timestamp: new Date().toISOString(),
      from: 'interviewer',
      interviewId
    };
    await this.sendMessage(message);
  }

  // State Management
  setCurrentInterview(context: InterviewContext): void {
    this.currentInterviewSubject.next(context);
  }

  getCurrentInterview(): InterviewContext | null {
    return this.currentInterviewSubject.value;
  }

  updateParticipants(participants: InterviewParticipant[]): void {
    this.participantsSubject.next(participants);
  }

  addTranscriptionChunk(chunk: TranscriptionChunk): void {
    this.transcriptionSubject.next(chunk);
  }

  addQuestion(question: Question): void {
    this.questionsSubject.next(question);
  }

  updateRecordingStatus(status: string): void {
    this.recordingStatusSubject.next(status);
  }

  private setupSignalRHandlers(): void {
    if (!this.hubConnection) return;

    // Handle incoming messages
    this.hubConnection.on('ReceiveMessage', (message: InterviewRoomMessage) => {
      this.handleIncomingMessage(message);
    });

    // Handle transcription updates
    this.hubConnection.on('TranscriptionUpdate', (message: TranscriptionMessage) => {
      this.transcriptionSubject.next(message.data.chunk);
    });

    // Handle question updates
    this.hubConnection.on('QuestionGenerated', (message: QuestionMessage) => {
      this.questionsSubject.next(message.data.question);
    });

    // Handle recording status updates
    this.hubConnection.on('RecordingStatusUpdate', (message: RecordingMessage) => {
      this.recordingStatusSubject.next(message.data.status);
    });

    // Handle participant updates
    this.hubConnection.on('ParticipantJoined', (participant: InterviewParticipant) => {
      const current = this.participantsSubject.value;
      this.participantsSubject.next([...current, participant]);
    });

    this.hubConnection.on('ParticipantLeft', (participantId: string) => {
      const current = this.participantsSubject.value;
      this.participantsSubject.next(current.filter(p => p.id !== participantId));
    });

    this.hubConnection.on('ParticipantUpdated', (participant: InterviewParticipant) => {
      const current = this.participantsSubject.value;
      const index = current.findIndex(p => p.id === participant.id);
      if (index >= 0) {
        current[index] = participant;
        this.participantsSubject.next([...current]);
      }
    });

    // Handle connection events
    this.hubConnection.onreconnecting(() => {
      console.log('SignalR reconnecting...');
    });

    this.hubConnection.onreconnected(() => {
      console.log('SignalR reconnected');
    });

    this.hubConnection.onclose(() => {
      console.log('SignalR connection closed');
    });
  }

  private handleIncomingMessage(message: InterviewRoomMessage): void {
    switch (message.type) {
      case 'transcription-update':
        const transcriptionMsg = message as TranscriptionMessage;
        this.transcriptionSubject.next(transcriptionMsg.data.chunk);
        break;
      case 'question-generated':
      case 'question-selected':
        const questionMsg = message as QuestionMessage;
        this.questionsSubject.next(questionMsg.data.question);
        break;
      case 'recording-started':
      case 'recording-stopped':
        const recordingMsg = message as RecordingMessage;
        this.recordingStatusSubject.next(recordingMsg.data.status);
        break;
      default:
        console.log('Unhandled message type:', message.type);
    }
  }

  // Cleanup
  ngOnDestroy(): void {
    this.disconnectFromInterviewRoom();
  }
}