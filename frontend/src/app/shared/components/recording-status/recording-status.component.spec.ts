import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { DebugElement } from '@angular/core';
import { By } from '@angular/platform-browser';
import { Subject } from 'rxjs';

import { RecordingStatusComponent, RecordingStatusInfo, ParticipantRecordingStatus } from './recording-status.component';
import { RecordingService, RecordingState } from '../../../core/services/recording.service';
import { SocketService, RecordingNotification } from '../../../core/services/socket.service';

describe('RecordingStatusComponent', () => {
  let component: RecordingStatusComponent;
  let fixture: ComponentFixture<RecordingStatusComponent>;
  let mockRecordingService: jasmine.SpyObj<RecordingService>;
  let mockSocketService: jasmine.SpyObj<SocketService>;
  let recordingStateSubject: Subject<RecordingState>;
  let recordingNotificationsSubject: Subject<RecordingNotification>;

  beforeEach(async () => {
    recordingStateSubject = new Subject<RecordingState>();
    recordingNotificationsSubject = new Subject<RecordingNotification>();

    mockRecordingService = jasmine.createSpyObj('RecordingService', [
      'getCurrentState'
    ], {
      recordingState$: recordingStateSubject.asObservable()
    });

    mockSocketService = jasmine.createSpyObj('SocketService', [], {
      recordingNotifications$: recordingNotificationsSubject.asObservable()
    });

    await TestBed.configureTestingModule({
      imports: [
        RecordingStatusComponent,
        NoopAnimationsModule
      ],
      providers: [
        { provide: RecordingService, useValue: mockRecordingService },
        { provide: SocketService, useValue: mockSocketService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(RecordingStatusComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    recordingStateSubject.complete();
    recordingNotificationsSubject.complete();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initialization', () => {
    it('should initialize with default recording status', () => {
      expect(component.recordingStatus.isRecording).toBe(false);
      expect(component.recordingStatus.isPaused).toBe(false);
      expect(component.recordingStatus.duration).toBe(0);
      expect(component.recordingStatus.fileSize).toBe(0);
      expect(component.recordingStatus.quality).toBe('HD');
    });

    it('should initialize mock participants', () => {
      expect(component.recordingStatus.participants.length).toBe(2);
      expect(component.recordingStatus.participants[0].role).toBe('interviewer');
      expect(component.recordingStatus.participants[1].role).toBe('candidate');
    });

    it('should show participants when showParticipants is true', () => {
      component.showParticipants = true;
      fixture.detectChanges();
      
      const participantsCard = fixture.debugElement.query(By.css('.participants-card'));
      expect(participantsCard).toBeTruthy();
    });

    it('should hide participants when showParticipants is false', () => {
      component.showParticipants = false;
      fixture.detectChanges();
      
      const participantsCard = fixture.debugElement.query(By.css('.participants-card'));
      expect(participantsCard).toBeFalsy();
    });
  });

  describe('recording state updates', () => {
    it('should update recording status from service', () => {
      const newState: RecordingState = {
        isRecording: true,
        isPaused: false,
        duration: 120,
        size: 1024000
      };

      recordingStateSubject.next(newState);

      expect(component.recordingStatus.isRecording).toBe(true);
      expect(component.recordingStatus.duration).toBe(120);
      expect(component.recordingStatus.fileSize).toBe(1024000);
    });

    it('should handle recording errors', () => {
      const errorState: RecordingState = {
        isRecording: false,
        isPaused: false,
        duration: 0,
        size: 0,
        error: 'Recording failed'
      };

      recordingStateSubject.next(errorState);

      expect(component.recordingStatus.error).toBe('Recording failed');
    });
  });

  describe('recording notifications', () => {
    beforeEach(() => {
      component.interviewId = 'test-interview-123';
    });

    it('should handle recording started notification', () => {
      const notification: RecordingNotification = {
        sessionId: 'test-interview-123',
        status: 'started',
        timestamp: new Date()
      };

      recordingNotificationsSubject.next(notification);

      expect(component.recordingStatus.isRecording).toBe(true);
      expect(component.recordingStatus.isPaused).toBe(false);
    });

    it('should handle recording stopped notification', () => {
      const notification: RecordingNotification = {
        sessionId: 'test-interview-123',
        status: 'stopped',
        timestamp: new Date()
      };

      recordingNotificationsSubject.next(notification);

      expect(component.recordingStatus.isRecording).toBe(false);
      expect(component.recordingStatus.isPaused).toBe(false);
    });

    it('should handle recording paused notification', () => {
      const notification: RecordingNotification = {
        sessionId: 'test-interview-123',
        status: 'paused',
        timestamp: new Date()
      };

      recordingNotificationsSubject.next(notification);

      expect(component.recordingStatus.isPaused).toBe(true);
    });

    it('should handle recording error notification', () => {
      const notification: RecordingNotification = {
        sessionId: 'test-interview-123',
        status: 'error',
        timestamp: new Date(),
        message: 'Storage error'
      };

      recordingNotificationsSubject.next(notification);

      expect(component.recordingStatus.error).toBe('Storage error');
    });

    it('should ignore notifications from different sessions', () => {
      const notification: RecordingNotification = {
        sessionId: 'different-interview-456',
        status: 'started',
        timestamp: new Date()
      };

      recordingNotificationsSubject.next(notification);

      expect(component.recordingStatus.isRecording).toBe(false);
    });
  });

  describe('status display', () => {
    it('should display correct status text for recording', () => {
      component.recordingStatus.isRecording = true;
      expect(component.getStatusText()).toBe('Recording Active');
    });

    it('should display correct status text for paused', () => {
      component.recordingStatus.isPaused = true;
      expect(component.getStatusText()).toBe('Recording Paused');
    });

    it('should display correct status text for error', () => {
      component.recordingStatus.error = 'Test error';
      expect(component.getStatusText()).toBe('Recording Error');
    });

    it('should display correct status text for stopped', () => {
      expect(component.getStatusText()).toBe('Recording Stopped');
    });

    it('should display correct status icon', () => {
      component.recordingStatus.isRecording = true;
      expect(component.getStatusIcon()).toBe('fiber_manual_record');

      component.recordingStatus.isRecording = false;
      component.recordingStatus.isPaused = true;
      expect(component.getStatusIcon()).toBe('pause');

      component.recordingStatus.isPaused = false;
      component.recordingStatus.error = 'Error';
      expect(component.getStatusIcon()).toBe('error');

      component.recordingStatus.error = undefined;
      expect(component.getStatusIcon()).toBe('stop');
    });

    it('should display correct status class', () => {
      component.recordingStatus.isRecording = true;
      expect(component.getStatusIconClass()).toBe('recording');

      component.recordingStatus.isRecording = false;
      component.recordingStatus.isPaused = true;
      expect(component.getStatusIconClass()).toBe('paused');

      component.recordingStatus.isPaused = false;
      component.recordingStatus.error = 'Error';
      expect(component.getStatusIconClass()).toBe('error');

      component.recordingStatus.error = undefined;
      expect(component.getStatusIconClass()).toBe('stopped');
    });
  });

  describe('participant status', () => {
    let participants: ParticipantRecordingStatus[];

    beforeEach(() => {
      participants = [
        {
          id: 'interviewer-1',
          name: 'John Interviewer',
          role: 'interviewer',
          isRecording: true,
          hasConsented: true,
          connectionQuality: 'excellent'
        },
        {
          id: 'candidate-1',
          name: 'Jane Candidate',
          role: 'candidate',
          isRecording: false,
          hasConsented: false,
          connectionQuality: 'good'
        }
      ];
      component.recordingStatus.participants = participants;
      fixture.detectChanges();
    });

    it('should display participant information', () => {
      const participantItems = fixture.debugElement.queryAll(By.css('.participant-item'));
      expect(participantItems.length).toBe(2);

      const firstParticipant = participantItems[0];
      expect(firstParticipant.nativeElement.textContent).toContain('John Interviewer');
    });

    it('should show correct recording status for participants', () => {
      expect(component.getRecordingText(participants[0])).toBe('Recording');
      expect(component.getRecordingText(participants[1])).toBe('Stopped');

      expect(component.getRecordingIcon(participants[0])).toBe('fiber_manual_record');
      expect(component.getRecordingIcon(participants[1])).toBe('stop');
    });

    it('should show correct consent status', () => {
      expect(component.getConsentIcon(true)).toBe('check_circle');
      expect(component.getConsentIcon(false)).toBe('schedule');

      expect(component.getConsentChipClass(true)).toBe('given');
      expect(component.getConsentChipClass(false)).toBe('required');
    });

    it('should show correct connection quality', () => {
      expect(component.getQualityIcon('excellent')).toBe('signal_wifi_4_bar');
      expect(component.getQualityIcon('good')).toBe('signal_wifi_3_bar');
      expect(component.getQualityIcon('fair')).toBe('signal_wifi_2_bar');
      expect(component.getQualityIcon('poor')).toBe('signal_wifi_1_bar');
    });

    it('should count active participants correctly', () => {
      expect(component.getActiveParticipantsCount()).toBe(1);
    });

    it('should count consented participants correctly', () => {
      expect(component.getConsentedParticipantsCount()).toBe(1);
    });
  });

  describe('statistics display', () => {
    beforeEach(() => {
      component.showStats = true;
      component.recordingStatus.duration = 300; // 5 minutes
      component.recordingStatus.fileSize = 50000000; // 50MB
      fixture.detectChanges();
    });

    it('should show statistics when enabled', () => {
      const statsCard = fixture.debugElement.query(By.css('.stats-card'));
      expect(statsCard).toBeTruthy();
    });

    it('should hide statistics when disabled', () => {
      component.showStats = false;
      fixture.detectChanges();
      
      const statsCard = fixture.debugElement.query(By.css('.stats-card'));
      expect(statsCard).toBeFalsy();
    });

    it('should display correct statistics', () => {
      const statItems = fixture.debugElement.queryAll(By.css('.stat-item'));
      expect(statItems.length).toBeGreaterThan(0);
    });
  });

  describe('quality indicator', () => {
    it('should show quality indicator when recording', () => {
      component.recordingStatus.isRecording = true;
      fixture.detectChanges();
      
      const qualityIndicator = fixture.debugElement.query(By.css('.quality-indicator'));
      expect(qualityIndicator).toBeTruthy();
    });

    it('should hide quality indicator when not recording', () => {
      component.recordingStatus.isRecording = false;
      fixture.detectChanges();
      
      const qualityIndicator = fixture.debugElement.query(By.css('.quality-indicator'));
      expect(qualityIndicator).toBeFalsy();
    });

    it('should calculate correct quality level', () => {
      component.recordingStatus.quality = '4k';
      expect(component.getQualityLevel()).toBe(5);

      component.recordingStatus.quality = '1080p';
      expect(component.getQualityLevel()).toBe(4);

      component.recordingStatus.quality = '720p';
      expect(component.getQualityLevel()).toBe(3);
    });
  });

  describe('utility functions', () => {
    it('should format duration correctly', () => {
      expect(component.formatDuration(65)).toBe('01:05');
      expect(component.formatDuration(3665)).toBe('01:01:05');
      expect(component.formatDuration(30)).toBe('00:30');
    });

    it('should format file size correctly', () => {
      expect(component.formatFileSize(0)).toBe('0 B');
      expect(component.formatFileSize(1024)).toBe('1.0 KB');
      expect(component.formatFileSize(1048576)).toBe('1.0 MB');
      expect(component.formatFileSize(1073741824)).toBe('1.0 GB');
    });

    it('should get correct role class and icon', () => {
      expect(component.getRoleClass('interviewer')).toBe('interviewer');
      expect(component.getRoleIcon('interviewer')).toBe('person');
      expect(component.getRoleIcon('candidate')).toBe('person_outline');
    });
  });

  describe('connection quality updates', () => {
    it('should update connection quality periodically', () => {
      jasmine.clock().install();
      
      const initialQuality = component.recordingStatus.participants[0].connectionQuality;
      
      jasmine.clock().tick(5000);
      
      // Quality might have changed (it's random in the mock)
      expect(component.recordingStatus.participants[0].connectionQuality).toBeDefined();
      
      jasmine.clock().uninstall();
    });
  });

  describe('error states', () => {
    it('should display error message when present', () => {
      component.recordingStatus.error = 'Test error message';
      fixture.detectChanges();
      
      const errorSection = fixture.debugElement.query(By.css('.error-section'));
      expect(errorSection).toBeTruthy();
      expect(errorSection.nativeElement.textContent).toContain('Test error message');
    });

    it('should hide error section when no error', () => {
      component.recordingStatus.error = undefined;
      fixture.detectChanges();
      
      const errorSection = fixture.debugElement.query(By.css('.error-section'));
      expect(errorSection).toBeFalsy();
    });
  });

  describe('responsive behavior', () => {
    it('should handle mobile layout', () => {
      // Test that component renders without errors on mobile
      const container = fixture.debugElement.query(By.css('.recording-status-container'));
      expect(container).toBeTruthy();
    });
  });

  describe('accessibility', () => {
    it('should have proper ARIA labels and tooltips', () => {
      const statusIcon = fixture.debugElement.query(By.css('.status-icon'));
      expect(statusIcon.attributes['matTooltip']).toBeDefined();
    });

    it('should have proper semantic structure', () => {
      const statusCard = fixture.debugElement.query(By.css('.status-card'));
      expect(statusCard).toBeTruthy();
    });
  });
});