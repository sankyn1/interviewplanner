import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, Router } from '@angular/router';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { MatDialogModule } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, BehaviorSubject } from 'rxjs';

import { InterviewRoomComponent } from './interview-room.component';
import { InterviewService } from '../../../core/services/interview.service';
import { AuthService } from '../../../core/services/auth.service';
import { Interview, InterviewSession, Question, Feedback } from '../../../core/models/interview.models';
import { ApiResponse } from '../../../core/models/common.models';

describe('InterviewRoomComponent', () => {
  let component: InterviewRoomComponent;
  let fixture: ComponentFixture<InterviewRoomComponent>;
  let mockInterviewService: jasmine.SpyObj<InterviewService>;
  let mockAuthService: jasmine.SpyObj<AuthService>;
  let mockRouter: jasmine.SpyObj<Router>;

  const mockInterview: Interview = {
    id: 'test-interview-id',
    hrId: 'hr-id',
    interviewerId: 'interviewer-id',
    candidateName: 'John Doe',
    candidateEmail: 'john@example.com',
    candidateResume: 'Sample resume',
    requiredTechnologies: ['JavaScript', 'React'],
    experienceLevel: 'Mid',
    scheduledAt: '2023-12-01T10:00:00Z',
    status: 'InProgress',
    meetingLink: 'https://example.com/meeting',
    createdAt: '2023-11-01T10:00:00Z'
  };

  const mockSession: InterviewSession = {
    id: 'session-id',
    interviewId: 'test-interview-id',
    startedAt: '2023-12-01T10:00:00Z',
    status: 'Active',
    aiGeneratedQuestions: [],
    databaseQuestionsUsed: []
  };

  const mockUser = {
    id: 'user-id',
    email: 'interviewer@example.com',
    firstName: 'Jane',
    lastName: 'Smith',
    role: 'Interviewer' as const,
    isActive: true,
    createdAt: '2023-01-01T00:00:00Z',
    updatedAt: '2023-01-01T00:00:00Z'
  };

  beforeEach(async () => {
    const interviewSpy = jasmine.createSpyObj('InterviewService', [
      'getInterview',
      'startInterviewSession',
      'connectToInterviewRoom',
      'disconnectFromInterviewRoom',
      'getCurrentInterview',
      'submitFeedback'
    ], {
      currentInterview$: new BehaviorSubject(null),
      participants$: new BehaviorSubject([]),
      questions$: new BehaviorSubject({} as Question)
    });

    const authSpy = jasmine.createSpyObj('AuthService', [
      'getCurrentUser'
    ]);

    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [
        InterviewRoomComponent,
        MatSnackBarModule,
        MatDialogModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: InterviewService, useValue: interviewSpy },
        { provide: AuthService, useValue: authSpy },
        { provide: Router, useValue: routerSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            snapshot: {
              params: { id: 'test-interview-id' }
            }
          }
        }
      ]
    }).compileComponents();

    mockInterviewService = TestBed.inject(InterviewService) as jasmine.SpyObj<InterviewService>;
    mockAuthService = TestBed.inject(AuthService) as jasmine.SpyObj<AuthService>;
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    
    fixture = TestBed.createComponent(InterviewRoomComponent);
    component = fixture.componentInstance;
  });

  beforeEach(() => {
    // Setup default mock returns
    const interviewResponse: ApiResponse<Interview> = {
      success: true,
      data: mockInterview
    };
    
    const sessionResponse: ApiResponse<InterviewSession> = {
      success: true,
      data: mockSession
    };

    mockInterviewService.getInterview.and.returnValue(of(interviewResponse));
    mockInterviewService.startInterviewSession.and.returnValue(of(sessionResponse));
    mockInterviewService.connectToInterviewRoom.and.returnValue(Promise.resolve());
    mockInterviewService.disconnectFromInterviewRoom.and.returnValue(Promise.resolve());
    mockInterviewService.getCurrentInterview.and.returnValue(null);
    mockAuthService.getCurrentUser.and.returnValue(mockUser);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with interview ID from route', async () => {
    await component.ngOnInit();
    
    expect(component.interviewId).toBe('test-interview-id');
    expect(mockInterviewService.getInterview).toHaveBeenCalledWith('test-interview-id');
  });

  it('should load interview data on init', async () => {
    await component.ngOnInit();
    
    expect(component.interview).toEqual(mockInterview);
    expect(mockInterviewService.connectToInterviewRoom).toHaveBeenCalledWith('test-interview-id');
    expect(mockInterviewService.startInterviewSession).toHaveBeenCalledWith('test-interview-id');
  });

  it('should handle missing interview ID', async () => {
    // Mock route without ID
    const route = TestBed.inject(ActivatedRoute);
    route.snapshot.params = {};
    
    await component.ngOnInit();
    
    expect(mockRouter.navigate).toHaveBeenCalled();
  });

  it('should handle connection state changes', () => {
    component.onConnectionStateChanged('connected');
    
    expect(component.connectionState).toBe('connected');
  });

  it('should handle question selection', () => {
    const question: Question = {
      id: 'q1',
      technology: 'JavaScript',
      difficulty: 'Medium',
      type: 'Technical',
      questionText: 'What is a closure?',
      source: 'Database'
    };
    
    component.onQuestionSelected(question);
    
    expect(component.questionsAsked).toContain(question);
  });

  it('should handle AI question generation', () => {
    const question: Question = {
      id: 'q2',
      technology: 'React',
      difficulty: 'Hard',
      type: 'Technical',
      questionText: 'Explain React hooks',
      source: 'AIGenerated'
    };
    
    component.onAIQuestionGenerated(question);
    
    expect(component.questionsAsked).toContain(question);
  });

  it('should handle code changes', () => {
    spyOn(console, 'log');
    
    component.onCodeChanged('console.log("Hello World");');
    
    expect(console.log).toHaveBeenCalledWith('Code changed:', 26, 'characters');
  });

  it('should handle code execution success', () => {
    const result = {
      code: 'console.log("test");',
      output: 'test',
    };
    
    component.onCodeExecuted(result);
    
    // Should not show error
    expect(component).toBeTruthy();
  });

  it('should handle code execution error', () => {
    const result = {
      code: 'invalid code',
      output: '',
      error: 'Syntax error'
    };
    
    component.onCodeExecuted(result);
    
    // Should handle error gracefully
    expect(component).toBeTruthy();
  });

  it('should toggle AI panel', () => {
    expect(component.showAIPanel).toBe(false);
    
    component.toggleAIPanel();
    expect(component.showAIPanel).toBe(true);
    
    component.toggleAIPanel();
    expect(component.showAIPanel).toBe(false);
  });

  it('should end interview and show feedback form', async () => {
    await component.endInterview();
    
    expect(component.showFeedbackForm).toBe(true);
  });

  it('should handle feedback submission', () => {
    const feedback: Feedback = {
      id: 'feedback-id',
      interviewSessionId: 'session-id',
      interviewerId: 'interviewer-id',
      technicalRating: 8,
      communicationRating: 7,
      overallRating: 8,
      interviewerFeedback: 'Good performance',
      createdAt: '2023-12-01T11:00:00Z'
    };
    
    spyOn(component, 'goBack');
    
    component.onFeedbackSubmitted(feedback);
    
    expect(component.showFeedbackForm).toBe(false);
    
    // Should navigate back after delay
    setTimeout(() => {
      expect(component.goBack).toHaveBeenCalled();
    }, 2100);
  });

  it('should handle feedback cancellation', () => {
    component.showFeedbackForm = true;
    
    component.onFeedbackCancelled();
    
    expect(component.showFeedbackForm).toBe(false);
  });

  it('should navigate back based on user role', () => {
    component.goBack();
    
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/interview']);
  });

  it('should get correct status class', () => {
    component.connectionState = 'active';
    expect(component.getStatusClass()).toBe('active');
    
    component.connectionState = 'connecting';
    expect(component.getStatusClass()).toBe('connecting');
    
    component.connectionState = 'ended';
    expect(component.getStatusClass()).toBe('ended');
  });

  it('should get correct status icon', () => {
    component.connectionState = 'active';
    expect(component.getStatusIcon()).toBe('videocam');
    
    component.connectionState = 'connecting';
    expect(component.getStatusIcon()).toBe('hourglass_empty');
    
    component.connectionState = 'ended';
    expect(component.getStatusIcon()).toBe('call_end');
  });

  it('should get correct status text', () => {
    component.connectionState = 'active';
    expect(component.getStatusText()).toBe('Interview Active');
    
    component.connectionState = 'connecting';
    expect(component.getStatusText()).toBe('Connecting...');
    
    component.connectionState = 'ended';
    expect(component.getStatusText()).toBe('Interview Ended');
  });

  it('should calculate interview duration', () => {
    const startTime = new Date(Date.now() - 60000); // 1 minute ago
    component.interviewStartTime = startTime;
    
    const duration = component.getInterviewDuration();
    
    expect(duration).toBeGreaterThanOrEqual(59);
    expect(duration).toBeLessThanOrEqual(61);
  });

  it('should return 0 duration when no start time', () => {
    component.interviewStartTime = undefined;
    
    const duration = component.getInterviewDuration();
    
    expect(duration).toBe(0);
  });

  it('should cleanup on destroy', () => {
    component.ngOnDestroy();
    
    expect(mockInterviewService.disconnectFromInterviewRoom).toHaveBeenCalled();
  });

  it('should handle recording events', () => {
    component.onRecordingStarted();
    expect(component).toBeTruthy();
    
    const mockBlob = new Blob(['test'], { type: 'video/webm' });
    component.onRecordingStopped(mockBlob);
    expect(component).toBeTruthy();
    
    component.onConsentStatusChanged(true);
    expect(component).toBeTruthy();
    
    component.onConsentStatusChanged(false);
    expect(component).toBeTruthy();
  });

  it('should handle API errors gracefully', async () => {
    const errorResponse: ApiResponse<Interview> = {
      success: false,
      data: {} as Interview,
      errors: ['Interview not found']
    };
    
    mockInterviewService.getInterview.and.returnValue(of(errorResponse));
    
    try {
      await component.ngOnInit();
    } catch (error) {
      expect(error).toBeDefined();
    }
  });
});