import { TestBed } from '@angular/core/testing';
import { TranscriptionService, TranscriptionResult, TranscriptionState } from './transcription.service';

// Mock SpeechRecognition
class MockSpeechRecognition implements SpeechRecognition {
  continuous = true;
  interimResults = true;
  lang = 'en-US';
  maxAlternatives = 1;
  serviceURI = '';
  grammars = {} as SpeechGrammarList;
  
  onstart: ((this: SpeechRecognition, ev: Event) => any) | null = null;
  onend: ((this: SpeechRecognition, ev: Event) => any) | null = null;
  onresult: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => any) | null = null;
  onerror: ((this: SpeechRecognition, ev: SpeechRecognitionErrorEvent) => any) | null = null;
  onnomatch: ((this: SpeechRecognition, ev: SpeechRecognitionEvent) => any) | null = null;
  onspeechstart: ((this: SpeechRecognition, ev: Event) => any) | null = null;
  onspeechend: ((this: SpeechRecognition, ev: Event) => any) | null = null;
  onsoundstart: ((this: SpeechRecognition, ev: Event) => any) | null = null;
  onsoundend: ((this: SpeechRecognition, ev: Event) => any) | null = null;
  onaudiostart: ((this: SpeechRecognition, ev: Event) => any) | null = null;
  onaudioend: ((this: SpeechRecognition, ev: Event) => any) | null = null;

  start(): void {
    setTimeout(() => {
      if (this.onstart) {
        this.onstart.call(this, new Event('start'));
      }
    }, 10);
  }

  stop(): void {
    setTimeout(() => {
      if (this.onend) {
        this.onend.call(this, new Event('end'));
      }
    }, 10);
  }

  abort(): void {
    this.stop();
  }

  addEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    // Mock implementation
  }

  removeEventListener(type: string, listener: EventListenerOrEventListenerObject): void {
    // Mock implementation
  }

  dispatchEvent(event: Event): boolean {
    return true;
  }

  // Helper method to simulate recognition results
  simulateResult(text: string, isFinal: boolean = true, confidence: number = 0.9): void {
    if (this.onresult) {
      const mockResult = {
        results: [{
          0: { transcript: text, confidence },
          isFinal,
          length: 1
        }],
        resultIndex: 0,
        interpretation: null,
        emma: null
      } as SpeechRecognitionEvent;
      
      this.onresult.call(this, mockResult);
    }
  }

  // Helper method to simulate errors
  simulateError(error: SpeechRecognitionErrorCode): void {
    if (this.onerror) {
      const mockError = {
        error,
        message: `Mock error: ${error}`
      } as SpeechRecognitionErrorEvent;
      
      this.onerror.call(this, mockError);
    }
  }
}

describe('TranscriptionService', () => {
  let service: TranscriptionService;
  let mockRecognition: MockSpeechRecognition;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    
    // Mock the global SpeechRecognition
    mockRecognition = new MockSpeechRecognition();
    (window as any).SpeechRecognition = jasmine.createSpy('SpeechRecognition').and.returnValue(mockRecognition);
    (window as any).webkitSpeechRecognition = jasmine.createSpy('webkitSpeechRecognition').and.returnValue(mockRecognition);
    
    service = TestBed.inject(TranscriptionService);
  });

  afterEach(() => {
    service.cleanup();
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  describe('isTranscriptionSupported', () => {
    it('should return true when SpeechRecognition is available', () => {
      expect(service.isTranscriptionSupported()).toBe(true);
    });

    it('should return false when SpeechRecognition is not available', () => {
      delete (window as any).SpeechRecognition;
      delete (window as any).webkitSpeechRecognition;
      
      const newService = TestBed.inject(TranscriptionService);
      expect(newService.isTranscriptionSupported()).toBe(false);
    });
  });

  describe('getSupportedLanguages', () => {
    it('should return array of supported languages', () => {
      const languages = service.getSupportedLanguages();
      expect(languages).toBeInstanceOf(Array);
      expect(languages.length).toBeGreaterThan(0);
      expect(languages).toContain('en-US');
      expect(languages).toContain('es-ES');
    });
  });

  describe('startTranscription', () => {
    it('should start transcription with default config', async () => {
      await service.startTranscription();
      
      const state = service.getCurrentState();
      expect(state.isActive).toBe(true);
      expect(state.language).toBe('en-US');
    });

    it('should start transcription with custom config', async () => {
      const config = {
        language: 'es-ES',
        continuous: false,
        interimResults: false
      };
      
      await service.startTranscription(config);
      
      const state = service.getCurrentState();
      expect(state.isActive).toBe(true);
      expect(state.language).toBe('es-ES');
    });

    it('should throw error if transcription is not supported', async () => {
      delete (window as any).SpeechRecognition;
      delete (window as any).webkitSpeechRecognition;
      
      const newService = TestBed.inject(TranscriptionService);
      
      await expectAsync(newService.startTranscription()).toBeRejectedWithError(
        'Speech recognition is not supported in this browser'
      );
    });

    it('should throw error if transcription is already active', async () => {
      await service.startTranscription();
      
      await expectAsync(service.startTranscription()).toBeRejectedWithError(
        'Transcription is already active'
      );
    });
  });

  describe('stopTranscription', () => {
    it('should stop active transcription', async () => {
      await service.startTranscription();
      service.stopTranscription();
      
      const state = service.getCurrentState();
      expect(state.isActive).toBe(false);
      expect(state.isListening).toBe(false);
    });

    it('should handle stopping when not active', () => {
      expect(() => service.stopTranscription()).not.toThrow();
    });
  });

  describe('pauseTranscription', () => {
    it('should pause active transcription', async () => {
      await service.startTranscription();
      service.pauseTranscription();
      
      const state = service.getCurrentState();
      expect(state.isActive).toBe(true);
      expect(state.isListening).toBe(false);
    });
  });

  describe('resumeTranscription', () => {
    it('should resume paused transcription', async () => {
      await service.startTranscription();
      service.pauseTranscription();
      service.resumeTranscription();
      
      const state = service.getCurrentState();
      expect(state.isActive).toBe(true);
      expect(state.isListening).toBe(true);
    });
  });

  describe('transcription results', () => {
    it('should emit transcription results', async () => {
      let receivedResult: TranscriptionResult | null = null;
      
      service.transcriptionResult$.subscribe(result => {
        receivedResult = result;
      });
      
      await service.startTranscription();
      mockRecognition.simulateResult('Hello world', true, 0.95);
      
      expect(receivedResult).toBeTruthy();
      expect(receivedResult!.text).toBe('Hello world');
      expect(receivedResult!.isFinal).toBe(true);
      expect(receivedResult!.confidence).toBe(0.95);
    });

    it('should emit partial results', async () => {
      let receivedResult: TranscriptionResult | null = null;
      
      service.transcriptionResult$.subscribe(result => {
        receivedResult = result;
      });
      
      await service.startTranscription();
      mockRecognition.simulateResult('Hello...', false, 0.8);
      
      expect(receivedResult).toBeTruthy();
      expect(receivedResult!.text).toBe('Hello...');
      expect(receivedResult!.isFinal).toBe(false);
      expect(receivedResult!.confidence).toBe(0.8);
    });

    it('should update word count for final results', async () => {
      await service.startTranscription();
      mockRecognition.simulateResult('Hello world test', true, 0.9);
      
      const state = service.getCurrentState();
      expect(state.totalWords).toBe(3);
    });
  });

  describe('error handling', () => {
    it('should emit errors', async () => {
      let receivedError: string | null = null;
      
      service.error$.subscribe(error => {
        receivedError = error;
      });
      
      await service.startTranscription();
      mockRecognition.simulateError('no-speech');
      
      expect(receivedError).toBe('No speech detected');
    });

    it('should handle different error types', async () => {
      const errorMappings = [
        { code: 'audio-capture' as SpeechRecognitionErrorCode, message: 'Audio capture failed' },
        { code: 'not-allowed' as SpeechRecognitionErrorCode, message: 'Microphone access denied' },
        { code: 'network' as SpeechRecognitionErrorCode, message: 'Network error occurred' },
        { code: 'service-not-allowed' as SpeechRecognitionErrorCode, message: 'Speech recognition service not allowed' }
      ];
      
      for (const mapping of errorMappings) {
        let receivedError: string | null = null;
        
        service.error$.subscribe(error => {
          receivedError = error;
        });
        
        await service.startTranscription();
        mockRecognition.simulateError(mapping.code);
        
        expect(receivedError).toBe(mapping.message);
        
        service.stopTranscription();
      }
    });
  });

  describe('session duration', () => {
    it('should track session duration', async () => {
      jasmine.clock().install();
      
      await service.startTranscription();
      jasmine.clock().tick(5000); // 5 seconds
      
      const duration = service.getSessionDuration();
      expect(duration).toBe(5);
      
      jasmine.clock().uninstall();
    });

    it('should update duration in state', async () => {
      jasmine.clock().install();
      
      let currentState: TranscriptionState | null = null;
      service.transcriptionState$.subscribe(state => {
        currentState = state;
      });
      
      await service.startTranscription();
      jasmine.clock().tick(3000); // 3 seconds
      
      expect(currentState!.sessionDuration).toBe(3);
      
      jasmine.clock().uninstall();
    });
  });

  describe('cleanup', () => {
    it('should cleanup resources', async () => {
      await service.startTranscription();
      service.cleanup();
      
      const state = service.getCurrentState();
      expect(state.isActive).toBe(false);
      expect(state.isListening).toBe(false);
      expect(state.totalWords).toBe(0);
      expect(state.sessionDuration).toBe(0);
    });
  });

  describe('state management', () => {
    it('should emit state changes', async () => {
      let stateChanges: TranscriptionState[] = [];
      
      service.transcriptionState$.subscribe(state => {
        stateChanges.push({ ...state });
      });
      
      await service.startTranscription();
      service.pauseTranscription();
      service.resumeTranscription();
      service.stopTranscription();
      
      expect(stateChanges.length).toBeGreaterThan(1);
      expect(stateChanges[stateChanges.length - 1].isActive).toBe(false);
    });

    it('should maintain correct state during lifecycle', async () => {
      const initialState = service.getCurrentState();
      expect(initialState.isActive).toBe(false);
      expect(initialState.isListening).toBe(false);
      
      await service.startTranscription();
      const activeState = service.getCurrentState();
      expect(activeState.isActive).toBe(true);
      expect(activeState.isListening).toBe(true);
      
      service.pauseTranscription();
      const pausedState = service.getCurrentState();
      expect(pausedState.isActive).toBe(true);
      expect(pausedState.isListening).toBe(false);
      
      service.stopTranscription();
      const stoppedState = service.getCurrentState();
      expect(stoppedState.isActive).toBe(false);
      expect(stoppedState.isListening).toBe(false);
    });
  });
});