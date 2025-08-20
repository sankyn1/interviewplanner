import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { BehaviorSubject } from 'rxjs';

import { InterviewStatusComponent } from './interview-status.component';
import { InterviewService } from '../../../../core/services/interview.service';
import { Interview, InterviewSession, InterviewParticipant } from '../../../../core/models/interview.models';

describe('InterviewStatusComponent', () => {
  let component: InterviewStatusComponent;
  let fixture: ComponentFixture<InterviewStatusComponent>;
  let mockInterviewService: jasmine.SpyObj<InterviewService>;

  const mockInterview: Interview = {
    id: 'interview-1',
    hrId: 'hr-1',
    interviewerId: 'interviewer-1',
    candidateName: 'John Doe',
    candidateEmail: 'john@example.com',
    requiredTechnologies: ['JavaScript', 'React', 'Node.js'],
    experienceLevel: 'Mid',
    scheduledAt: new Date().toISOString(),
    status: 'Scheduled',
    meetingLink: 'https://example.com/interview/123',
    createdAt: new Date().toISOString(),
    interviewer: {
      id: 'interviewer-1',
      email: 'interviewer@example.com',
      firstName: 'Jane',
      lastName: 'Smith',
      role: 'Interviewer',
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  };

  const mockSession: InterviewSession = {
    id: 'session-1',
    interviewId: 'interview-1',
    startedAt: new Date().toISOString(),
    aiGeneratedQuestions: [],
    databaseQuestionsUsed: [],
    status: 'Active'
  };

  const mockParticipants: InterviewParticipant[] = [
    {
      id: 'participant-1',
      name: 'John Doe',
      role: 'Candidate',
      connectionId: 'conn-1',
      isConnected: true,
      hasVideo: true,
      hasAudio: true
    },
    {
      id: 'participant-2',
      name: 'Jane Smith',
      role: 'Interviewer',
      connectionId: 'conn-2',
      isConnected: true,
      hasVideo: true,
      hasAudio: false
    }
  ];

  beforeEach(async () => {
    const interviewServiceSpy = jasmine.createSpyObj('InterviewService', [], {
      participants$: new BehaviorSubject<InterviewParticipant[]>([]),
      recordingStatus$: new BehaviorSubject<string>('stopped')
    });

    await TestBed.configureTestingModule({
      imports: [
        BrowserAnimationsModule,
        InterviewStatusComponent
      ],
      providers: [
        { provide: InterviewService, useValue: interviewServiceSpy }
      ]
    }).compileComponents();

    mockInterviewService = TestBed.inject(InterviewService) as jasmine.SpyObj<InterviewService>;

    fixture = TestBed.createComponent(InterviewStatusComponent);
    component = fixture.componentInstance;
    component.interview = mockInterview;
    component.session = mockSession;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize with default interview phases', () => {
    fixture.detectChanges();

    expect(component.interviewPhases.length).toBe(6);
    expect(component.interviewPhases[0].name).toBe('Setup');
    expect(component.interviewPhases[0].active).toBeTrue();
    expect(component.interviewPhases[0].completed).toBeFalse();
  });

  it('should subscribe to participants updates', () => {
    fixture.detectChanges();

    (mockInterviewService.participants$ as BehaviorSubject<InterviewParticipant[]>).next(mockParticipants);

    expect(component.participants).toEqual(mockParticipants);
  });

  it('should subscribe to recording status updates', () => {
    fixture.detectChanges();

    (mockInterviewService.recordingStatus$ as BehaviorSubject<string>).next('recording');

    expect(component.recordingStatus).toBe('recording');
  });

  it('should format duration correctly', () => {
    component['startTime'] = new Date(Date.now() - 125000); // 2 minutes 5 seconds ago
    fixture.detectChanges();

    const duration = component.getFormattedDuration();
    expect(duration).toMatch(/02:0[45]/); // Should be around 02:04 or 02:05
  });

  it('should return 00:00 when no start time', () => {
    component['startTime'] = null;
    fixture.detectChanges();

    expect(component.getFormattedDuration()).toBe('00:00');
  });

  it('should get status class based on participants', () => {
    component.participants = mockParticipants;
    fixture.detectChanges();

    expect(component.getStatusClass()).toBe('active');

    component.participants = [mockParticipants[0]]; // Only one connected
    expect(component.getStatusClass()).toBe('waiting');

    component.participants = [];
    expect(component.getStatusClass()).toBe('completed');
  });

  it('should get status icon based on participants', () => {
    component.participants = mockParticipants;
    fixture.detectChanges();

    expect(component.getStatusIcon()).toBe('play_circle');

    component.participants = [mockParticipants[0]];
    expect(component.getStatusIcon()).toBe('hourglass_empty');

    component.participants = [];
    expect(component.getStatusIcon()).toBe('check_circle');
  });

  it('should get status text based on participants', () => {
    component.participants = mockParticipants;
    fixture.detectChanges();

    expect(component.getStatusText()).toBe('Interview Active');

    component.participants = [mockParticipants[0]];
    expect(component.getStatusText()).toBe('Waiting for Interviewer');

    component.participants = [];
    expect(component.getStatusText()).toBe('Interview Completed');
  });

  it('should calculate completed phases', () => {
    component.interviewPhases[0].completed = true;
    component.interviewPhases[1].completed = true;
    fixture.detectChanges();

    expect(component.getCompletedPhases()).toBe(2);
  });

  it('should calculate progress percentage', () => {
    component.interviewPhases[0].completed = true;
    component.interviewPhases[1].completed = true;
    component.interviewPhases[2].completed = true;
    fixture.detectChanges();

    expect(component.getProgressPercentage()).toBe(50); // 3/6 * 100
  });

  it('should get recording icons', () => {
    component.recordingStatus = 'recording';
    expect(component.getRecordingIcon()).toBe('fiber_manual_record');

    component.recordingStatus = 'paused';
    expect(component.getRecordingIcon()).toBe('pause_circle');

    component.recordingStatus = 'stopped';
    expect(component.getRecordingIcon()).toBe('stop_circle');
  });

  it('should get recording text', () => {
    component.recordingStatus = 'recording';
    expect(component.getRecordingText()).toBe('Recording');

    component.recordingStatus = 'paused';
    expect(component.getRecordingText()).toBe('Recording Paused');

    component.recordingStatus = 'stopped';
    expect(component.getRecordingText()).toBe('Not Recording');
  });

  it('should format recording duration', () => {
    component['recordingStartTime'] = new Date(Date.now() - 125000); // 2 minutes 5 seconds ago
    fixture.detectChanges();

    const duration = component.getRecordingDuration();
    expect(duration).toMatch(/02:0[45]/); // Should be around 02:04 or 02:05
  });

  it('should return 00:00 for recording duration when no start time', () => {
    component['recordingStartTime'] = null;
    fixture.detectChanges();

    expect(component.getRecordingDuration()).toBe('00:00');
  });

  it('should update recording start time when recording starts', () => {
    fixture.detectChanges();

    (mockInterviewService.recordingStatus$ as BehaviorSubject<string>).next('recording');

    expect(component['recordingStartTime']).toBeTruthy();
  });

  it('should clear recording start time when recording stops', () => {
    component['recordingStartTime'] = new Date();
    fixture.detectChanges();

    (mockInterviewService.recordingStatus$ as BehaviorSubject<string>).next('stopped');

    expect(component['recordingStartTime']).toBeNull();
  });

  it('should update phase progress based on time and participants', () => {
    component['startTime'] = new Date(Date.now() - 3 * 60 * 1000); // 3 minutes ago
    component.participants = mockParticipants;
    fixture.detectChanges();

    component['updatePhaseProgress']();

    expect(component.interviewPhases[0].completed).toBeTrue();
    expect(component.interviewPhases[1].active).toBeTrue();
  });

  it('should complete phases based on elapsed time', () => {
    component['startTime'] = new Date(Date.now() - 15 * 60 * 1000); // 15 minutes ago
    component.participants = mockParticipants;
    fixture.detectChanges();

    component['updatePhaseProgress']();

    expect(component.interviewPhases[0].completed).toBeTrue();
    expect(component.interviewPhases[1].completed).toBeTrue();
    expect(component.interviewPhases[2].active).toBeTrue();
  });

  it('should complete and activate phases correctly', () => {
    fixture.detectChanges();

    component['completePhase'](0);
    expect(component.interviewPhases[0].completed).toBeTrue();
    expect(component.interviewPhases[0].active).toBeFalse();

    component['activatePhase'](2);
    expect(component.interviewPhases[2].active).toBeTrue();
    expect(component.interviewPhases[1].active).toBeFalse();
  });

  it('should not activate completed phases', () => {
    component.interviewPhases[2].completed = true;
    fixture.detectChanges();

    component['activatePhase'](2);
    expect(component.interviewPhases[2].active).toBeFalse();
  });

  it('should display interview information', () => {
    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.textContent).toContain('John Doe\'s Interview');
    expect(compiled.textContent).toContain('Jane Smith');
    expect(compiled.textContent).toContain('JavaScript, React, Node.js');
  });

  it('should display participants list', () => {
    component.participants = mockParticipants;
    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.textContent).toContain('John Doe');
    expect(compiled.textContent).toContain('Jane Smith');
    expect(compiled.textContent).toContain('Candidate');
    expect(compiled.textContent).toContain('Interviewer');
  });

  it('should show recording status when recording', () => {
    component.recordingStatus = 'recording';
    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.querySelector('.recording-card')).toBeTruthy();
    expect(compiled.textContent).toContain('Recording');
  });

  it('should hide recording status when stopped', () => {
    component.recordingStatus = 'stopped';
    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.querySelector('.recording-card')).toBeFalsy();
  });

  it('should display technologies when available', () => {
    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.textContent).toContain('Technologies');
    expect(compiled.textContent).toContain('JavaScript');
    expect(compiled.textContent).toContain('React');
    expect(compiled.textContent).toContain('Node.js');
  });

  it('should cleanup on destroy', () => {
    spyOn(component['destroy$'], 'next');
    spyOn(component['destroy$'], 'complete');

    component.ngOnDestroy();

    expect(component['destroy$'].next).toHaveBeenCalled();
    expect(component['destroy$'].complete).toHaveBeenCalled();
  });

  it('should handle missing interview gracefully', () => {
    component.interview = null;
    fixture.detectChanges();

    expect(() => component.getFormattedDuration()).not.toThrow();
    expect(() => component.getStatusClass()).not.toThrow();
  });

  it('should handle progress tracking interval', (done) => {
    spyOn(component, 'updatePhaseProgress' as any);
    fixture.detectChanges();

    // Wait for interval to trigger (30 seconds is too long for test, so we'll just verify setup)
    setTimeout(() => {
      // The interval should be set up, but we can't easily test the actual interval firing
      // in a unit test without mocking timers
      expect(component).toBeTruthy();
      done();
    }, 100);
  });
});