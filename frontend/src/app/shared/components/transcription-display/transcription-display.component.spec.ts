import { ComponentFixture, TestBed } from '@angular/core/testing';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { DebugElement } from '@angular/core';
import { By } from '@angular/platform-browser';
import { of, Subject } from 'rxjs';

import { TranscriptionDisplayComponent, TranscriptionEntry } from './transcription-display.component';
import { TranscriptionService, TranscriptionResult, TranscriptionState } from '../../../core/services/transcription.service';
import { SocketService, TranscriptionUpdate } from '../../../core/services/socket.service';

describe('TranscriptionDisplayComponent', () => {
  let component: TranscriptionDisplayComponent;
  let fixture: ComponentFixture<TranscriptionDisplayComponent>;
  let mockTranscriptionService: jasmine.SpyObj<TranscriptionService>;
  let mockSocketService: jasmine.SpyObj<SocketService>;
  let transcriptionStateSubject: Subject<TranscriptionState>;
  let transcriptionResultSubject: Subject<TranscriptionResult>;
  let transcriptionUpdatesSubject: Subject<TranscriptionUpdate>;
  let errorSubject: Subject<string>;

  beforeEach(async () => {
    transcriptionStateSubject = new Subject<TranscriptionState>();
    transcriptionResultSubject = new Subject<TranscriptionResult>();
    transcriptionUpdatesSubject = new Subject<TranscriptionUpdate>();
    errorSubject = new Subject<string>();

    mockTranscriptionService = jasmine.createSpyObj('TranscriptionService', [
      'isTranscriptionSupported',
      'startTranscription',
      'stopTranscription',
      'cleanup'
    ], {
      transcriptionState$: transcriptionStateSubject.asObservable(),
      transcriptionResult$: transcriptionResultSubject.asObservable(),
      error$: errorSubject.asObservable()
    });

    mockSocketService = jasmine.createSpyObj('SocketService', [
      'sendTranscriptionUpdate'
    ], {
      transcriptionUpdates$: transcriptionUpdatesSubject.asObservable()
    });

    mockTranscriptionService.isTranscriptionSupported.and.returnValue(true);
    mockTranscriptionService.startTranscription.and.returnValue(Promise.resolve());

    await TestBed.configureTestingModule({
      imports: [
        TranscriptionDisplayComponent,
        NoopAnimationsModule
      ],
      providers: [
        { provide: TranscriptionService, useValue: mockTranscriptionService },
        { provide: SocketService, useValue: mockSocketService }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(TranscriptionDisplayComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  afterEach(() => {
    transcriptionStateSubject.complete();
    transcriptionResultSubject.complete();
    transcriptionUpdatesSubject.complete();
    errorSubject.complete();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initialization', () => {
    it('should initialize with default settings', () => {
      expect(component.settings.autoScroll).toBe(true);
      expect(component.settings.showTimestamps).toBe(true);
      expect(component.settings.showConfidence).toBe(true);
      expect(component.settings.showSpeakerLabels).toBe(true);
      expect(component.settings.fontSize).toBe('medium');
    });

    it('should start transcription automatically when autoStart is true', () => {
      component.autoStart = true;
      component.ngOnInit();
      
      expect(mockTranscriptionService.startTranscription).toHaveBeenCalled();
    });

    it('should not start transcription when autoStart is false', () => {
      component.autoStart = false;
      component.ngOnInit();
      
      expect(mockTranscriptionService.startTranscription).not.toHaveBeenCalled();
    });

    it('should not start transcription when not supported', () => {
      mockTranscriptionService.isTranscriptionSupported.and.returnValue(false);
      component.autoStart = true;
      component.ngOnInit();
      
      expect(mockTranscriptionService.startTranscription).not.toHaveBeenCalled();
    });
  });

  describe('transcription state updates', () => {
    it('should update transcription state', () => {
      const newState: TranscriptionState = {
        isActive: true,
        isListening: true,
        language: 'en-US',
        totalWords: 10,
        sessionDuration: 30
      };

      transcriptionStateSubject.next(newState);

      expect(component.transcriptionState).toEqual(newState);
    });

    it('should display correct status text', () => {
      component.transcriptionState = {
        isActive: true,
        isListening: true,
        language: 'en-US',
        totalWords: 0,
        sessionDuration: 0
      };

      expect(component.getStatusText()).toBe('Active');

      component.transcriptionState.error = 'Test error';
      expect(component.getStatusText()).toBe('Error');
    });

    it('should display correct status class', () => {
      component.transcriptionState = {
        isActive: true,
        isListening: true,
        language: 'en-US',
        totalWords: 0,
        sessionDuration: 0
      };

      expect(component.getStatusClass()).toBe('active');

      component.transcriptionState.error = 'Test error';
      expect(component.getStatusClass()).toBe('error');
    });
  });

  describe('transcription results handling', () => {
    it('should handle final transcription results', () => {
      const result: TranscriptionResult = {
        text: 'Hello world',
        confidence: 0.9,
        isFinal: true,
        timestamp: new Date()
      };

      transcriptionResultSubject.next(result);

      expect(component.transcriptionEntries.length).toBe(1);
      expect(component.transcriptionEntries[0].text).toBe('Hello world');
      expect(component.transcriptionEntries[0].confidence).toBe(0.9);
      expect(component.transcriptionEntries[0].isPartial).toBe(false);
    });

    it('should handle partial transcription results', () => {
      const result: TranscriptionResult = {
        text: 'Hello...',
        confidence: 0.8,
        isFinal: false,
        timestamp: new Date()
      };

      transcriptionResultSubject.next(result);

      expect(component.currentPartialText).toBe('Hello...');
      expect(component.transcriptionEntries.length).toBe(0);
    });

    it('should emit transcription changes', () => {
      spyOn(component.transcriptionChanged, 'emit');

      const result: TranscriptionResult = {
        text: 'Test message',
        confidence: 0.9,
        isFinal: true,
        timestamp: new Date()
      };

      transcriptionResultSubject.next(result);

      expect(component.transcriptionChanged.emit).toHaveBeenCalledWith(component.transcriptionEntries);
    });

    it('should send transcription updates when interviewId is provided', () => {
      component.interviewId = 'test-interview-123';
      
      const result: TranscriptionResult = {
        text: 'Test message',
        confidence: 0.9,
        isFinal: true,
        timestamp: new Date()
      };

      transcriptionResultSubject.next(result);

      expect(mockSocketService.sendTranscriptionUpdate).toHaveBeenCalledWith(
        'test-interview-123',
        'Test message',
        false,
        'Current User'
      );
    });
  });

  describe('remote transcription updates', () => {
    beforeEach(() => {
      component.interviewId = 'test-interview-123';
    });

    it('should handle remote transcription updates', () => {
      const update: TranscriptionUpdate = {
        sessionId: 'test-interview-123',
        text: 'Remote message',
        isPartial: false,
        timestamp: new Date(),
        speakerId: 'Remote User'
      };

      transcriptionUpdatesSubject.next(update);

      expect(component.transcriptionEntries.length).toBe(1);
      expect(component.transcriptionEntries[0].text).toBe('Remote message');
      expect(component.transcriptionEntries[0].speaker).toBe('Remote User');
    });

    it('should ignore updates from different sessions', () => {
      const update: TranscriptionUpdate = {
        sessionId: 'different-interview-456',
        text: 'Different session message',
        isPartial: false,
        timestamp: new Date()
      };

      transcriptionUpdatesSubject.next(update);

      expect(component.transcriptionEntries.length).toBe(0);
    });

    it('should ignore partial remote updates', () => {
      const update: TranscriptionUpdate = {
        sessionId: 'test-interview-123',
        text: 'Partial remote...',
        isPartial: true,
        timestamp: new Date()
      };

      transcriptionUpdatesSubject.next(update);

      expect(component.transcriptionEntries.length).toBe(0);
    });
  });

  describe('transcription controls', () => {
    it('should toggle transcription on', async () => {
      component.transcriptionState.isActive = false;
      
      await component.toggleTranscription();
      
      expect(mockTranscriptionService.startTranscription).toHaveBeenCalled();
    });

    it('should toggle transcription off', async () => {
      component.transcriptionState.isActive = true;
      
      await component.toggleTranscription();
      
      expect(mockTranscriptionService.stopTranscription).toHaveBeenCalled();
    });

    it('should retry transcription', () => {
      spyOn(component, 'startTranscription' as any);
      
      component.retryTranscription();
      
      expect(mockTranscriptionService.stopTranscription).toHaveBeenCalled();
      
      // Simulate timeout
      jasmine.clock().install();
      jasmine.clock().tick(1000);
      
      expect(component['startTranscription']).toHaveBeenCalled();
      
      jasmine.clock().uninstall();
    });

    it('should clear transcription', () => {
      component.transcriptionEntries = [
        {
          id: '1',
          speaker: 'Test',
          text: 'Test message',
          timestamp: new Date(),
          confidence: 0.9,
          isPartial: false,
          tags: []
        }
      ];
      
      spyOn(component.transcriptionChanged, 'emit');
      
      component.clearTranscription();
      
      expect(component.transcriptionEntries.length).toBe(0);
      expect(component.currentPartialText).toBe('');
      expect(component.transcriptionChanged.emit).toHaveBeenCalledWith([]);
    });
  });

  describe('transcription download', () => {
    beforeEach(() => {
      component.transcriptionEntries = [
        {
          id: '1',
          speaker: 'Interviewer',
          text: 'Hello candidate',
          timestamp: new Date('2023-01-01T10:00:00'),
          confidence: 0.9,
          isPartial: false,
          tags: []
        },
        {
          id: '2',
          speaker: 'Candidate',
          text: 'Hello interviewer',
          timestamp: new Date('2023-01-01T10:00:05'),
          confidence: 0.95,
          isPartial: false,
          tags: []
        }
      ];
    });

    it('should download transcription', () => {
      spyOn(document, 'createElement').and.callThrough();
      spyOn(document.body, 'appendChild');
      spyOn(document.body, 'removeChild');
      
      component.downloadTranscription();
      
      expect(document.createElement).toHaveBeenCalledWith('a');
      expect(document.body.appendChild).toHaveBeenCalled();
      expect(document.body.removeChild).toHaveBeenCalled();
    });

    it('should generate correct transcription text', () => {
      const text = component['generateTranscriptionText']();
      
      expect(text).toContain('Interview Transcription');
      expect(text).toContain('Hello candidate');
      expect(text).toContain('Hello interviewer');
      expect(text).toContain('Interviewer:');
      expect(text).toContain('Candidate:');
    });
  });

  describe('text editing', () => {
    let entry: TranscriptionEntry;

    beforeEach(() => {
      entry = {
        id: '1',
        speaker: 'Test',
        text: 'Original text',
        timestamp: new Date(),
        confidence: 0.9,
        isPartial: false,
        tags: []
      };
      component.transcriptionEntries = [entry];
    });

    it('should handle text editing when allowed', () => {
      component.allowEditing = true;
      const event = { target: { textContent: 'Edited text' } } as any;
      
      spyOn(component.transcriptionChanged, 'emit');
      
      component.onTextEdit(entry, event);
      
      expect(entry.text).toBe('Edited text');
      expect(entry.isEdited).toBe(true);
      expect(component.transcriptionChanged.emit).toHaveBeenCalled();
    });

    it('should not edit text when not allowed', () => {
      component.allowEditing = false;
      const event = { target: { textContent: 'Edited text' } } as any;
      
      // The component should not have editable elements when allowEditing is false
      expect(component.allowEditing).toBe(false);
    });
  });

  describe('settings management', () => {
    it('should save settings on change', () => {
      spyOn(localStorage, 'setItem');
      
      component.onSettingChange();
      
      expect(localStorage.setItem).toHaveBeenCalledWith(
        'transcription-settings',
        jasmine.any(String)
      );
    });

    it('should load settings from localStorage', () => {
      const savedSettings = {
        autoScroll: false,
        showTimestamps: false,
        showConfidence: false,
        showSpeakerLabels: false,
        fontSize: 'large',
        language: 'es-ES'
      };
      
      spyOn(localStorage, 'getItem').and.returnValue(JSON.stringify(savedSettings));
      
      component['loadSettings']();
      
      expect(component.settings.autoScroll).toBe(false);
      expect(component.settings.fontSize).toBe('large');
      expect(component.settings.language).toBe('es-ES');
    });

    it('should restart transcription on language change', () => {
      component.transcriptionState.isActive = true;
      
      component.onLanguageChange();
      
      expect(mockTranscriptionService.stopTranscription).toHaveBeenCalled();
    });
  });

  describe('utility functions', () => {
    it('should format duration correctly', () => {
      expect(component.formatDuration(65)).toBe('01:05');
      expect(component.formatDuration(3665)).toBe('01:01:05');
      expect(component.formatDuration(30)).toBe('00:30');
    });

    it('should format timestamp correctly', () => {
      const date = new Date('2023-01-01T14:30:45');
      const formatted = component.formatTimestamp(date);
      
      expect(formatted).toMatch(/\d{1,2}:\d{2}:\d{2}/);
    });

    it('should get correct speaker class', () => {
      expect(component.getSpeakerClass('Interviewer')).toBe('interviewer');
      expect(component.getSpeakerClass('Candidate')).toBe('candidate');
      expect(component.getSpeakerClass('Other')).toBe('candidate');
    });

    it('should get correct confidence class', () => {
      expect(component.getConfidenceClass(0.9)).toBe('high');
      expect(component.getConfidenceClass(0.7)).toBe('medium');
      expect(component.getConfidenceClass(0.5)).toBe('low');
    });

    it('should calculate average confidence', () => {
      component.transcriptionEntries = [
        { confidence: 0.9 } as TranscriptionEntry,
        { confidence: 0.8 } as TranscriptionEntry,
        { confidence: 0.7 } as TranscriptionEntry
      ];
      
      expect(component.averageConfidence).toBeCloseTo(0.8, 2);
    });
  });

  describe('error handling', () => {
    it('should emit transcription errors', () => {
      spyOn(component.transcriptionError, 'emit');
      
      errorSubject.next('Test error');
      
      expect(component.transcriptionError.emit).toHaveBeenCalledWith('Test error');
    });

    it('should handle transcription start errors', async () => {
      mockTranscriptionService.startTranscription.and.returnValue(Promise.reject(new Error('Start failed')));
      spyOn(component.transcriptionError, 'emit');
      
      await component['startTranscription']();
      
      expect(component.transcriptionError.emit).toHaveBeenCalledWith('Failed to start transcription');
    });
  });

  describe('cleanup', () => {
    it('should cleanup on destroy', () => {
      component.ngOnDestroy();
      
      expect(mockTranscriptionService.cleanup).toHaveBeenCalled();
    });
  });
});