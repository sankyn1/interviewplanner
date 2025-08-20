import { Injectable } from '@angular/core';
import { BehaviorSubject, Subject, Observable, interval } from 'rxjs';
import { takeUntil, debounceTime, distinctUntilChanged } from 'rxjs/operators';

export interface TranscriptionConfig {
  language?: string;
  continuous?: boolean;
  interimResults?: boolean;
  maxAlternatives?: number;
}

export interface TranscriptionResult {
  text: string;
  confidence: number;
  isFinal: boolean;
  timestamp: Date;
  speakerId?: string;
}

export interface TranscriptionState {
  isActive: boolean;
  isListening: boolean;
  error?: string;
  language: string;
  totalWords: number;
  sessionDuration: number;
}

// Extend the Window interface to include webkitSpeechRecognition
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

@Injectable({
  providedIn: 'root'
})
export class TranscriptionService {
  private recognition?: any;
  private isSupported = false;
  private startTime = 0;
  private sessionTimer?: any;

  private transcriptionStateSubject = new BehaviorSubject<TranscriptionState>({
    isActive: false,
    isListening: false,
    language: 'en-US',
    totalWords: 0,
    sessionDuration: 0
  });

  private transcriptionResultSubject = new Subject<TranscriptionResult>();
  private errorSubject = new Subject<string>();
  private destroy$ = new Subject<void>();

  public transcriptionState$ = this.transcriptionStateSubject.asObservable();
  public transcriptionResult$ = this.transcriptionResultSubject.asObservable();
  public error$ = this.errorSubject.asObservable();

  private readonly defaultConfig: TranscriptionConfig = {
    language: 'en-US',
    continuous: true,
    interimResults: true,
    maxAlternatives: 1
  };

  constructor() {
    this.checkSupport();
  }

  private checkSupport(): void {
    this.isSupported = !!(
      'webkitSpeechRecognition' in window || 
      'SpeechRecognition' in window
    );
  }

  isTranscriptionSupported(): boolean {
    return this.isSupported;
  }

  getSupportedLanguages(): string[] {
    return [
      'en-US', 'en-GB', 'en-AU', 'en-CA', 'en-IN',
      'es-ES', 'es-MX', 'fr-FR', 'de-DE', 'it-IT',
      'pt-BR', 'ru-RU', 'ja-JP', 'ko-KR', 'zh-CN',
      'ar-SA', 'hi-IN', 'nl-NL', 'sv-SE', 'da-DK'
    ];
  }

  async startTranscription(config?: TranscriptionConfig): Promise<void> {
    if (!this.isSupported) {
      throw new Error('Speech recognition is not supported in this browser');
    }

    if (this.recognition && this.transcriptionStateSubject.value.isActive) {
      throw new Error('Transcription is already active');
    }

    try {
      const transcriptionConfig = { ...this.defaultConfig, ...config };
      
      // Create speech recognition instance
      const SpeechRecognition = (window as any).SpeechRecognition || 
                               (window as any).webkitSpeechRecognition;
      
      this.recognition = new SpeechRecognition();
      this.setupRecognitionHandlers(transcriptionConfig);
      
      this.recognition.lang = transcriptionConfig.language || 'en-US';
      this.recognition.continuous = transcriptionConfig.continuous || true;
      this.recognition.interimResults = transcriptionConfig.interimResults || true;
      this.recognition.maxAlternatives = transcriptionConfig.maxAlternatives || 1;

      this.recognition.start();
      this.startTime = Date.now();
      this.startSessionTimer();
      
      this.updateTranscriptionState({ 
        isActive: true, 
        isListening: true,
        language: transcriptionConfig.language || 'en-US'
      });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown transcription error';
      this.errorSubject.next(errorMessage);
      this.updateTranscriptionState({ error: errorMessage });
      throw error;
    }
  }

  stopTranscription(): void {
    if (this.recognition) {
      this.recognition.stop();
      this.stopSessionTimer();
      this.updateTranscriptionState({ 
        isActive: false, 
        isListening: false 
      });
    }
  }

  pauseTranscription(): void {
    if (this.recognition && this.transcriptionStateSubject.value.isActive) {
      this.recognition.stop();
      this.updateTranscriptionState({ isListening: false });
    }
  }

  resumeTranscription(): void {
    if (this.recognition && this.transcriptionStateSubject.value.isActive) {
      this.recognition.start();
      this.updateTranscriptionState({ isListening: true });
    }
  }

  getCurrentState(): TranscriptionState {
    return this.transcriptionStateSubject.value;
  }

  getSessionDuration(): number {
    if (!this.startTime) return 0;
    return Math.floor((Date.now() - this.startTime) / 1000);
  }

  cleanup(): void {
    this.stopSessionTimer();
    
    if (this.recognition) {
      this.recognition.stop();
      this.recognition = undefined;
    }
    
    this.updateTranscriptionState({
      isActive: false,
      isListening: false,
      totalWords: 0,
      sessionDuration: 0
    });

    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupRecognitionHandlers(config: TranscriptionConfig): void {
    if (!this.recognition) return;

    this.recognition.onstart = () => {
      console.log('Speech recognition started');
      this.updateTranscriptionState({ isListening: true });
    };

    this.recognition.onend = () => {
      console.log('Speech recognition ended');
      this.updateTranscriptionState({ isListening: false });
      
      // Auto-restart if continuous and still active
      if (config.continuous && this.transcriptionStateSubject.value.isActive) {
        setTimeout(() => {
          if (this.recognition && this.transcriptionStateSubject.value.isActive) {
            this.recognition.start();
          }
        }, 100);
      }
    };

    this.recognition.onresult = (event: any) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const result = event.results[i];
        const transcript = result[0].transcript;
        const confidence = result[0].confidence;
        
        const transcriptionResult: TranscriptionResult = {
          text: transcript,
          confidence: confidence || 0.9,
          isFinal: result.isFinal,
          timestamp: new Date()
        };

        this.transcriptionResultSubject.next(transcriptionResult);

        // Update word count for final results
        if (result.isFinal) {
          const wordCount = transcript.trim().split(/\s+/).length;
          const currentState = this.transcriptionStateSubject.value;
          this.updateTranscriptionState({ 
            totalWords: currentState.totalWords + wordCount 
          });
        }
      }
    };

    this.recognition.onerror = (event: any) => {
      console.error('Speech recognition error:', event.error);
      
      let errorMessage = 'Speech recognition error';
      switch (event.error) {
        case 'no-speech':
          errorMessage = 'No speech detected';
          break;
        case 'audio-capture':
          errorMessage = 'Audio capture failed';
          break;
        case 'not-allowed':
          errorMessage = 'Microphone access denied';
          break;
        case 'network':
          errorMessage = 'Network error occurred';
          break;
        case 'service-not-allowed':
          errorMessage = 'Speech recognition service not allowed';
          break;
        default:
          errorMessage = `Speech recognition error: ${event.error}`;
      }

      this.errorSubject.next(errorMessage);
      this.updateTranscriptionState({ error: errorMessage });
    };

    this.recognition.onnomatch = () => {
      console.log('No speech recognition match');
    };

    this.recognition.onspeechstart = () => {
      console.log('Speech started');
    };

    this.recognition.onspeechend = () => {
      console.log('Speech ended');
    };

    this.recognition.onsoundstart = () => {
      console.log('Sound started');
    };

    this.recognition.onsoundend = () => {
      console.log('Sound ended');
    };
  }

  private startSessionTimer(): void {
    this.stopSessionTimer();
    this.sessionTimer = setInterval(() => {
      this.updateTranscriptionState({ 
        sessionDuration: this.getSessionDuration() 
      });
    }, 1000);
  }

  private stopSessionTimer(): void {
    if (this.sessionTimer) {
      clearInterval(this.sessionTimer);
      this.sessionTimer = undefined;
    }
  }

  private updateTranscriptionState(updates: Partial<TranscriptionState>): void {
    const currentState = this.transcriptionStateSubject.value;
    const newState = { ...currentState, ...updates };
    this.transcriptionStateSubject.next(newState);
  }
}