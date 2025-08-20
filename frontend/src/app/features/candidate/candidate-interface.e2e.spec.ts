import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { MatDialog } from '@angular/material/dialog';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError, BehaviorSubject } from 'rxjs';

import { CandidateInterfaceComponent } from './candidate-interface/candidate-interface.component';
import { GuestAccessComponent } from './components/guest-access/guest-access.component';
import { VideoParticipantComponent } from './components/video-participant/video-participant.component';
import { CodeEditorComponent } from './components/code-editor/code-editor.component';
import { InterviewStatusComponent } from './components/interview-status/interview-status.component';
import { InterviewService } from '../../core/services/interview.service';
import { WebRTCService } from '../../core/services/webrtc.service';
import { Interview, InterviewSession, InterviewParticipant } from '../../core/models/interview.models';
import { ApiResponse } from '../../core/models/common.models';

describe('Candidate Interface E2E Tests', () => {
  let mockInterviewService: jasmine.SpyObj<InterviewService>;
  let mockWebRTCService: jasmine.SpyObj<WebRTCService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockSnackBar: jasmine.SpyObj<MatSnackBar>;
  let mockDialog: jasmine.SpyObj<MatDialog>;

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

  beforeEach(() => {
    const interviewServiceSpy = jasmine.createSpyObj('InterviewService', [
      'getInterview',
      'getInterviewSession',
      'connectToInterviewRoom',
      'disconnectFromInterviewRoom'
    ], {
      participants$: new BehaviorSubject<InterviewParticipant[]>([]),
      recordingStatus$: new BehaviorSubject<string>('stopped')
    });

    const webrtcServiceSpy = jasmine.createSpyObj('WebRTCService', [
      'initializeConnection',
      'getUserMedia',
      'toggleVideo',
      'toggleAudio',
      'getMediaStates',
      'closeConnection',
      'isWebRTCSupported',
      'getAvailableDevices',
      'switchDevice'
    ], {
      localStream$: new BehaviorSubject<MediaStream | null>(null),
      remoteStream$: new BehaviorSubject<MediaStream | null>(null),
      connectionState$: new BehaviorSubject<RTCPeerConnectionState>('new')
    });

    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);

    TestBed.configureTestingModule({
      imports: [
        BrowserAnimationsModule,
        CandidateInterfaceComponent,
        GuestAccessComponent,
        VideoParticipantComponent,
        CodeEditorComponent,
        InterviewStatusComponent
      ],
      providers: [
        { provide: InterviewService, useValue: interviewServiceSpy },
        { provide: WebRTCService, useValue: webrtcServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        { provide: MatDialog, useValue: dialogSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            params: of({ token: 'valid-token' }),
            queryParams: of({ interviewId: 'interview-1', token: 'valid-token' })
          }
        }
      ]
    });

    mockInterviewService = TestBed.inject(InterviewService) as jasmine.SpyObj<InterviewService>;
    mockWebRTCService = TestBed.inject(WebRTCService) as jasmine.SpyObj<WebRTCService>;
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    mockSnackBar = TestBed.inject(MatSnackBar) as jasmine.SpyObj<MatSnackBar>;
    mockDialog = TestBed.inject(MatDialog) as jasmine.SpyObj<MatDialog>;

    // Setup default mock responses
    mockInterviewService.getInterview.and.returnValue(
      of({ success: true, data: mockInterview } as ApiResponse<Interview>)
    );
    mockInterviewService.getInterviewSession.and.returnValue(
      of({ success: true, data: mockSession } as ApiResponse<InterviewSession>)
    );
    mockInterviewService.connectToInterviewRoom.and.returnValue(Promise.resolve());
    mockInterviewService.disconnectFromInterviewRoom.and.returnValue(Promise.resolve());

    mockWebRTCService.initializeConnection.and.returnValue(Promise.resolve());
    mockWebRTCService.getUserMedia.and.returnValue(Promise.resolve(new MediaStream()));
    mockWebRTCService.isWebRTCSupported.and.returnValue(true);
    mockWebRTCService.getAvailableDevices.and.returnValue(Promise.resolve([]));
    mockWebRTCService.getMediaStates.and.returnValue({ video: true, audio: true });

    mockSnackBar.open.and.returnValue({
      onAction: () => of(undefined)
    } as any);
  });

  describe('GuestAccessComponent', () => {
    let component: GuestAccessComponent;
    let fixture: ComponentFixture<GuestAccessComponent>;

    beforeEach(() => {
      // Mock session storage
      spyOn(sessionStorage, 'getItem').and.returnValue('interview-1');
      
      fixture = TestBed.createComponent(GuestAccessComponent);
      component = fixture.componentInstance;
    });

    it('should create and load interview details', () => {
      fixture.detectChanges();
      
      expect(component).toBeTruthy();
      expect(mockInterviewService.getInterview).toHaveBeenCalledWith('interview-1');
      expect(component.interview).toEqual(mockInterview);
      expect(component.isLoading).toBeFalse();
    });

    it('should validate interview timing', () => {
      // Set interview time to 30 minutes from now
      const futureInterview = {
        ...mockInterview,
        scheduledAt: new Date(Date.now() + 30 * 60 * 1000).toISOString()
      };
      
      mockInterviewService.getInterview.and.returnValue(
        of({ success: true, data: futureInterview } as ApiResponse<Interview>)
      );

      fixture.detectChanges();

      expect(component.error).toContain('scheduled for');
    });

    it('should handle expired interviews', () => {
      // Set interview time to 3 hours ago
      const expiredInterview = {
        ...mockInterview,
        scheduledAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString()
      };
      
      mockInterviewService.getInterview.and.returnValue(
        of({ success: true, data: expiredInterview } as ApiResponse<Interview>)
      );

      fixture.detectChanges();

      expect(component.error).toContain('expired');
    });

    it('should handle cancelled interviews', () => {
      const cancelledInterview = {
        ...mockInterview,
        status: 'Cancelled' as any
      };
      
      mockInterviewService.getInterview.and.returnValue(
        of({ success: true, data: cancelledInterview } as ApiResponse<Interview>)
      );

      fixture.detectChanges();

      expect(component.error).toContain('cancelled');
    });

    it('should navigate to interview on join', async () => {
      spyOn(sessionStorage, 'getItem').and.returnValue('valid-token');
      fixture.detectChanges();

      await component.joinInterview();

      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ['/candidate', 'interview'],
        {
          queryParams: {
            interviewId: mockInterview.id,
            token: 'valid-token'
          }
        }
      );
    });

    it('should handle interview loading errors', () => {
      mockInterviewService.getInterview.and.returnValue(
        throwError(() => new Error('Network error'))
      );

      fixture.detectChanges();

      expect(component.error).toContain('Unable to load interview details');
      expect(component.isLoading).toBeFalse();
    });
  });

  describe('CandidateInterfaceComponent', () => {
    let component: CandidateInterfaceComponent;
    let fixture: ComponentFixture<CandidateInterfaceComponent>;

    beforeEach(() => {
      fixture = TestBed.createComponent(CandidateInterfaceComponent);
      component = fixture.componentInstance;
    });

    it('should create and initialize interview', () => {
      fixture.detectChanges();

      expect(component).toBeTruthy();
      expect(mockInterviewService.getInterview).toHaveBeenCalledWith('interview-1');
      expect(mockInterviewService.connectToInterviewRoom).toHaveBeenCalledWith('interview-1');
      expect(component.interview).toEqual(mockInterview);
      expect(component.isLoading).toBeFalse();
    });

    it('should handle connection success', async () => {
      fixture.detectChanges();
      await fixture.whenStable();

      expect(component.connectionStatus).toBe('connected');
      expect(mockSnackBar.open).toHaveBeenCalledWith(
        'Connected to interview room',
        'Close',
        { duration: 3000 }
      );
    });

    it('should handle connection failure', async () => {
      mockInterviewService.connectToInterviewRoom.and.returnValue(
        Promise.reject(new Error('Connection failed'))
      );

      fixture.detectChanges();
      await fixture.whenStable();

      expect(component.connectionStatus).toBe('disconnected');
      expect(mockSnackBar.open).toHaveBeenCalledWith(
        'Failed to connect to interview room',
        'Retry',
        { duration: 5000 }
      );
    });

    it('should toggle status panel', () => {
      fixture.detectChanges();

      expect(component.showStatusPanel).toBeTrue();
      
      component.toggleStatusPanel();
      expect(component.showStatusPanel).toBeFalse();
      
      component.toggleStatusPanel();
      expect(component.showStatusPanel).toBeTrue();
    });

    it('should toggle code editor', () => {
      fixture.detectChanges();

      expect(component.showCodeEditor).toBeFalse();
      
      component.toggleCodeEditor();
      expect(component.showCodeEditor).toBeTrue();
      expect(component.codeEditorHeight).toBeGreaterThan(0);
      
      component.toggleCodeEditor();
      expect(component.showCodeEditor).toBeFalse();
    });

    it('should handle media state changes', () => {
      fixture.detectChanges();

      const mediaState = { video: true, audio: false };
      spyOn(console, 'log');
      
      component.onMediaStateChange(mediaState);
      
      expect(console.log).toHaveBeenCalledWith('Media state changed:', mediaState);
    });

    it('should handle connection state changes', () => {
      fixture.detectChanges();

      component.onConnectionStateChange('connected');
      expect(component.connectionStatus).toBe('connected');

      component.onConnectionStateChange('connecting');
      expect(component.connectionStatus).toBe('connecting');

      component.onConnectionStateChange('disconnected');
      expect(component.connectionStatus).toBe('disconnected');

      component.onConnectionStateChange('failed');
      expect(component.connectionStatus).toBe('disconnected');
    });

    it('should handle code changes', () => {
      fixture.detectChanges();

      const code = 'console.log("Hello, World!");';
      spyOn(console, 'log');
      
      component.onCodeChange(code);
      
      expect(console.log).toHaveBeenCalledWith('Code changed:', code);
    });

    it('should get interviewer name', () => {
      fixture.detectChanges();

      expect(component.getInterviewerName()).toBe('Jane Smith');
    });

    it('should get connection status icons and text', () => {
      fixture.detectChanges();

      component.connectionStatus = 'connected';
      expect(component.getConnectionStatusIcon()).toBe('wifi');
      expect(component.getConnectionStatusText()).toBe('Connected to interview');

      component.connectionStatus = 'connecting';
      expect(component.getConnectionStatusIcon()).toBe('wifi_protected_setup');
      expect(component.getConnectionStatusText()).toBe('Connecting to interview...');

      component.connectionStatus = 'disconnected';
      expect(component.getConnectionStatusIcon()).toBe('wifi_off');
      expect(component.getConnectionStatusText()).toBe('Disconnected from interview');
    });

    it('should handle leave interview', () => {
      const dialogRef = {
        afterClosed: () => of(true)
      };
      mockDialog.open.and.returnValue(dialogRef as any);

      fixture.detectChanges();
      component.leaveInterview();

      expect(mockDialog.open).toHaveBeenCalled();
      expect(mockRouter.navigate).toHaveBeenCalledWith(['/']);
    });

    it('should handle interview loading error', () => {
      mockInterviewService.getInterview.and.returnValue(
        throwError(() => new Error('Network error'))
      );

      fixture.detectChanges();

      expect(component.isLoading).toBeFalse();
      expect(mockSnackBar.open).toHaveBeenCalledWith(
        'Failed to load interview',
        'Close',
        { duration: 5000 }
      );
    });

    it('should cleanup on destroy', () => {
      fixture.detectChanges();
      
      spyOn(component, 'disconnectFromInterview' as any);
      
      component.ngOnDestroy();
      
      expect(component['disconnectFromInterview']).toHaveBeenCalled();
    });
  });

  describe('VideoParticipantComponent', () => {
    let component: VideoParticipantComponent;
    let fixture: ComponentFixture<VideoParticipantComponent>;

    beforeEach(() => {
      fixture = TestBed.createComponent(VideoParticipantComponent);
      component = fixture.componentInstance;
    });

    it('should create and initialize WebRTC', () => {
      fixture.detectChanges();

      expect(component).toBeTruthy();
      expect(mockWebRTCService.initializeConnection).toHaveBeenCalled();
      expect(mockWebRTCService.getUserMedia).toHaveBeenCalled();
    });

    it('should toggle video', () => {
      mockWebRTCService.toggleVideo.and.returnValue(false);
      fixture.detectChanges();

      component.toggleVideo();

      expect(mockWebRTCService.toggleVideo).toHaveBeenCalled();
      expect(component.mediaStates.video).toBeFalse();
    });

    it('should toggle audio', () => {
      mockWebRTCService.toggleAudio.and.returnValue(false);
      fixture.detectChanges();

      component.toggleAudio();

      expect(mockWebRTCService.toggleAudio).toHaveBeenCalled();
      expect(component.mediaStates.audio).toBeFalse();
    });

    it('should switch video device', async () => {
      fixture.detectChanges();

      await component.onVideoDeviceChange('device-123');

      expect(component.selectedVideoDevice).toBe('device-123');
      expect(mockWebRTCService.switchDevice).toHaveBeenCalledWith('device-123', 'videoinput');
    });

    it('should switch audio device', async () => {
      fixture.detectChanges();

      await component.onAudioDeviceChange('device-456');

      expect(component.selectedAudioDevice).toBe('device-456');
      expect(mockWebRTCService.switchDevice).toHaveBeenCalledWith('device-456', 'audioinput');
    });

    it('should get connection icons', () => {
      fixture.detectChanges();

      component.connectionState = 'connected';
      expect(component.getConnectionIcon()).toBe('wifi');

      component.connectionState = 'connecting';
      expect(component.getConnectionIcon()).toBe('wifi_protected_setup');

      component.connectionState = 'disconnected';
      expect(component.getConnectionIcon()).toBe('wifi_off');
    });

    it('should handle WebRTC initialization error', async () => {
      mockWebRTCService.initializeConnection.and.returnValue(
        Promise.reject(new Error('WebRTC not supported'))
      );

      spyOn(console, 'error');
      fixture.detectChanges();
      await fixture.whenStable();

      expect(console.error).toHaveBeenCalledWith(
        'Error initializing WebRTC:',
        jasmine.any(Error)
      );
    });

    it('should cleanup on destroy', () => {
      fixture.detectChanges();
      
      component.ngOnDestroy();
      
      expect(mockWebRTCService.closeConnection).toHaveBeenCalled();
    });
  });

  describe('CodeEditorComponent', () => {
    let component: CodeEditorComponent;
    let fixture: ComponentFixture<CodeEditorComponent>;

    beforeEach(() => {
      fixture = TestBed.createComponent(CodeEditorComponent);
      component = fixture.componentInstance;
    });

    it('should create and initialize editor', () => {
      fixture.detectChanges();

      expect(component).toBeTruthy();
      expect(component.config.language).toBe('javascript');
      expect(component.config.theme).toBe('vs-dark');
    });

    it('should change language', () => {
      fixture.detectChanges();

      component.onLanguageChange('python');

      expect(component.config.language).toBe('python');
    });

    it('should change theme', () => {
      fixture.detectChanges();

      component.onThemeChange('vs-light');

      expect(component.config.theme).toBe('vs-light');
    });

    it('should change font size', () => {
      fixture.detectChanges();

      component.onFontSizeChange(16);

      expect(component.config.fontSize).toBe(16);
    });

    it('should change word wrap', () => {
      fixture.detectChanges();

      component.onWordWrapChange('off');

      expect(component.config.wordWrap).toBe('off');
    });

    it('should get sync icons', () => {
      fixture.detectChanges();

      component.syncStatus = 'synced';
      expect(component.getSyncIcon()).toBe('check_circle');

      component.syncStatus = 'syncing';
      expect(component.getSyncIcon()).toBe('sync');

      component.syncStatus = 'error';
      expect(component.getSyncIcon()).toBe('error');
    });

    it('should handle code changes with debounce', (done) => {
      fixture.detectChanges();

      spyOn(component.codeChange, 'emit');

      // Simulate code change
      component['codeChangeSubject'].next('new code');

      // Wait for debounce
      setTimeout(() => {
        expect(component.codeChange.emit).toHaveBeenCalledWith('new code');
        expect(component.syncStatus).toBe('synced');
        done();
      }, 350);
    });

    it('should cleanup on destroy', () => {
      fixture.detectChanges();
      
      spyOn(component['destroy$'], 'next');
      spyOn(component['destroy$'], 'complete');
      
      component.ngOnDestroy();
      
      expect(component['destroy$'].next).toHaveBeenCalled();
      expect(component['destroy$'].complete).toHaveBeenCalled();
    });
  });

  describe('InterviewStatusComponent', () => {
    let component: InterviewStatusComponent;
    let fixture: ComponentFixture<InterviewStatusComponent>;

    beforeEach(() => {
      fixture = TestBed.createComponent(InterviewStatusComponent);
      component = fixture.componentInstance;
      component.interview = mockInterview;
      component.session = mockSession;
    });

    it('should create and initialize', () => {
      fixture.detectChanges();

      expect(component).toBeTruthy();
      expect(component.interviewPhases.length).toBe(6);
      expect(component.interviewPhases[0].active).toBeTrue();
    });

    it('should format duration', () => {
      component['startTime'] = new Date(Date.now() - 65000); // 1 minute 5 seconds ago
      fixture.detectChanges();

      const duration = component.getFormattedDuration();
      expect(duration).toMatch(/01:0[45]/); // Should be around 01:04 or 01:05
    });

    it('should get status based on participants', () => {
      component.participants = [
        { id: '1', name: 'Candidate', role: 'Candidate', connectionId: '1', isConnected: true, hasVideo: true, hasAudio: true },
        { id: '2', name: 'Interviewer', role: 'Interviewer', connectionId: '2', isConnected: true, hasVideo: true, hasAudio: true }
      ];
      fixture.detectChanges();

      expect(component.getStatusClass()).toBe('active');
      expect(component.getStatusIcon()).toBe('play_circle');
      expect(component.getStatusText()).toBe('Interview Active');
    });

    it('should calculate progress percentage', () => {
      // Complete first 3 phases
      component.interviewPhases[0].completed = true;
      component.interviewPhases[1].completed = true;
      component.interviewPhases[2].completed = true;
      fixture.detectChanges();

      expect(component.getCompletedPhases()).toBe(3);
      expect(component.getProgressPercentage()).toBe(50); // 3/6 * 100
    });

    it('should get recording status', () => {
      component.recordingStatus = 'recording';
      expect(component.getRecordingIcon()).toBe('fiber_manual_record');
      expect(component.getRecordingText()).toBe('Recording');

      component.recordingStatus = 'paused';
      expect(component.getRecordingIcon()).toBe('pause_circle');
      expect(component.getRecordingText()).toBe('Recording Paused');

      component.recordingStatus = 'stopped';
      expect(component.getRecordingIcon()).toBe('stop_circle');
      expect(component.getRecordingText()).toBe('Not Recording');
    });

    it('should format recording duration', () => {
      component['recordingStartTime'] = new Date(Date.now() - 125000); // 2 minutes 5 seconds ago
      fixture.detectChanges();

      const duration = component.getRecordingDuration();
      expect(duration).toMatch(/02:0[45]/); // Should be around 02:04 or 02:05
    });

    it('should update phase progress over time', () => {
      component['startTime'] = new Date(Date.now() - 3 * 60 * 1000); // 3 minutes ago
      component.participants = [
        { id: '1', name: 'Candidate', role: 'Candidate', connectionId: '1', isConnected: true, hasVideo: true, hasAudio: true },
        { id: '2', name: 'Interviewer', role: 'Interviewer', connectionId: '2', isConnected: true, hasVideo: true, hasAudio: true }
      ];
      
      component['updatePhaseProgress']();

      expect(component.interviewPhases[0].completed).toBeTrue();
      expect(component.interviewPhases[1].active).toBeTrue();
    });

    it('should cleanup on destroy', () => {
      fixture.detectChanges();
      
      spyOn(component['destroy$'], 'next');
      spyOn(component['destroy$'], 'complete');
      
      component.ngOnDestroy();
      
      expect(component['destroy$'].next).toHaveBeenCalled();
      expect(component['destroy$'].complete).toHaveBeenCalled();
    });
  });

  describe('Integration Tests', () => {
    it('should handle complete candidate interview flow', async () => {
      // Setup session storage for guest access
      spyOn(sessionStorage, 'getItem').and.callFake((key: string) => {
        if (key === 'interview_id') return 'interview-1';
        if (key === 'guest_token') return 'valid-token';
        return null;
      });

      // Test guest access component
      const guestFixture = TestBed.createComponent(GuestAccessComponent);
      const guestComponent = guestFixture.componentInstance;
      
      guestFixture.detectChanges();
      await guestFixture.whenStable();

      expect(guestComponent.interview).toEqual(mockInterview);
      expect(guestComponent.isLoading).toBeFalse();
      expect(guestComponent.error).toBeNull();

      // Test joining interview
      await guestComponent.joinInterview();
      expect(mockRouter.navigate).toHaveBeenCalledWith(
        ['/candidate', 'interview'],
        {
          queryParams: {
            interviewId: mockInterview.id,
            token: 'valid-token'
          }
        }
      );

      // Test candidate interface
      const candidateFixture = TestBed.createComponent(CandidateInterfaceComponent);
      const candidateComponent = candidateFixture.componentInstance;
      
      candidateFixture.detectChanges();
      await candidateFixture.whenStable();

      expect(candidateComponent.interview).toEqual(mockInterview);
      expect(candidateComponent.connectionStatus).toBe('connected');
      expect(candidateComponent.isLoading).toBeFalse();

      // Test video participant initialization
      const videoFixture = TestBed.createComponent(VideoParticipantComponent);
      const videoComponent = videoFixture.componentInstance;
      
      videoFixture.detectChanges();
      await videoFixture.whenStable();

      expect(mockWebRTCService.initializeConnection).toHaveBeenCalled();
      expect(mockWebRTCService.getUserMedia).toHaveBeenCalled();

      // Test code editor initialization
      const codeFixture = TestBed.createComponent(CodeEditorComponent);
      const codeComponent = codeFixture.componentInstance;
      
      codeFixture.detectChanges();
      await codeFixture.whenStable();

      expect(codeComponent.config.language).toBe('javascript');
      expect(codeComponent.config.theme).toBe('vs-dark');

      // Test interview status
      const statusFixture = TestBed.createComponent(InterviewStatusComponent);
      const statusComponent = statusFixture.componentInstance;
      statusComponent.interview = mockInterview;
      statusComponent.session = mockSession;
      
      statusFixture.detectChanges();

      expect(statusComponent.interviewPhases.length).toBe(6);
      expect(statusComponent.interviewPhases[0].active).toBeTrue();
    });

    it('should handle error scenarios gracefully', async () => {
      // Test interview loading error
      mockInterviewService.getInterview.and.returnValue(
        throwError(() => new Error('Network error'))
      );

      const guestFixture = TestBed.createComponent(GuestAccessComponent);
      spyOn(sessionStorage, 'getItem').and.returnValue('interview-1');
      
      guestFixture.detectChanges();
      await guestFixture.whenStable();

      expect(guestFixture.componentInstance.error).toContain('Unable to load interview details');

      // Test connection error
      mockInterviewService.connectToInterviewRoom.and.returnValue(
        Promise.reject(new Error('Connection failed'))
      );

      const candidateFixture = TestBed.createComponent(CandidateInterfaceComponent);
      candidateFixture.detectChanges();
      await candidateFixture.whenStable();

      expect(candidateFixture.componentInstance.connectionStatus).toBe('disconnected');

      // Test WebRTC error
      mockWebRTCService.getUserMedia.and.returnValue(
        Promise.reject(new Error('Camera access denied'))
      );

      const videoFixture = TestBed.createComponent(VideoParticipantComponent);
      spyOn(console, 'error');
      
      videoFixture.detectChanges();
      await videoFixture.whenStable();

      expect(console.error).toHaveBeenCalledWith(
        'Error accessing user media:',
        jasmine.any(Error)
      );
    });
  });
});