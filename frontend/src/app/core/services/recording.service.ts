import { Injectable } from '@angular/core';
import { BehaviorSubject, Subject, Observable } from 'rxjs';

export interface RecordingConfig {
  mimeType?: string;
  videoBitsPerSecond?: number;
  audioBitsPerSecond?: number;
  timeslice?: number;
}

export interface RecordingState {
  isRecording: boolean;
  isPaused: boolean;
  duration: number;
  size: number;
  error?: string;
}

@Injectable({
  providedIn: 'root'
})
export class RecordingService {
  private mediaRecorder?: MediaRecorder;
  private recordedChunks: Blob[] = [];
  private startTime = 0;
  private pausedTime = 0;
  private durationTimer?: any;

  private recordingStateSubject = new BehaviorSubject<RecordingState>({
    isRecording: false,
    isPaused: false,
    duration: 0,
    size: 0
  });

  private recordingDataSubject = new Subject<Blob>();
  private errorSubject = new Subject<string>();

  public recordingState$ = this.recordingStateSubject.asObservable();
  public recordingData$ = this.recordingDataSubject.asObservable();
  public error$ = this.errorSubject.asObservable();

  private readonly defaultConfig: RecordingConfig = {
    mimeType: 'video/webm;codecs=vp9,opus',
    videoBitsPerSecond: 2500000, // 2.5 Mbps
    audioBitsPerSecond: 128000,  // 128 kbps
    timeslice: 1000 // 1 second chunks
  };

  constructor() {}

  // Check if recording is supported
  isRecordingSupported(): boolean {
    return !!(navigator.mediaDevices && 
             typeof navigator.mediaDevices.getUserMedia === 'function' && 
             window.MediaRecorder);
  }

  // Get supported MIME types
  getSupportedMimeTypes(): string[] {
    const types = [
      'video/webm;codecs=vp9,opus',
      'video/webm;codecs=vp8,opus',
      'video/webm;codecs=h264,opus',
      'video/webm',
      'video/mp4;codecs=h264,aac',
      'video/mp4'
    ];

    return types.filter(type => MediaRecorder.isTypeSupported(type));
  }

  // Start recording
  async startRecording(stream: MediaStream, config?: RecordingConfig): Promise<void> {
    if (this.mediaRecorder && this.mediaRecorder.state === 'recording') {
      throw new Error('Recording is already in progress');
    }

    try {
      const recordingConfig = { ...this.defaultConfig, ...config };
      
      // Find supported MIME type
      const supportedTypes = this.getSupportedMimeTypes();
      const mimeType = supportedTypes.find(type => type === recordingConfig.mimeType) || 
                      supportedTypes[0];

      if (!mimeType) {
        throw new Error('No supported MIME type found for recording');
      }

      this.mediaRecorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: recordingConfig.videoBitsPerSecond,
        audioBitsPerSecond: recordingConfig.audioBitsPerSecond
      });

      this.setupRecorderHandlers();
      this.recordedChunks = [];
      
      this.mediaRecorder.start(recordingConfig.timeslice);
      this.startTime = Date.now();
      this.pausedTime = 0;
      
      this.startDurationTimer();
      this.updateRecordingState({ isRecording: true, isPaused: false });

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown recording error';
      this.errorSubject.next(errorMessage);
      this.updateRecordingState({ error: errorMessage });
      throw error;
    }
  }

  // Stop recording
  stopRecording(): Promise<Blob> {
    return new Promise((resolve, reject) => {
      if (!this.mediaRecorder || this.mediaRecorder.state === 'inactive') {
        reject(new Error('No active recording to stop'));
        return;
      }

      const handleStop = () => {
        this.stopDurationTimer();
        const blob = new Blob(this.recordedChunks, { 
          type: this.mediaRecorder!.mimeType 
        });
        
        this.recordingDataSubject.next(blob);
        this.updateRecordingState({ 
          isRecording: false, 
          isPaused: false,
          size: blob.size
        });
        
        resolve(blob);
      };

      this.mediaRecorder.addEventListener('stop', handleStop, { once: true });
      this.mediaRecorder.stop();
    });
  }

  // Pause recording
  pauseRecording(): void {
    if (!this.mediaRecorder || this.mediaRecorder.state !== 'recording') {
      throw new Error('No active recording to pause');
    }

    this.mediaRecorder.pause();
    this.pausedTime = Date.now();
    this.stopDurationTimer();
    this.updateRecordingState({ isPaused: true });
  }

  // Resume recording
  resumeRecording(): void {
    if (!this.mediaRecorder || this.mediaRecorder.state !== 'paused') {
      throw new Error('No paused recording to resume');
    }

    this.mediaRecorder.resume();
    this.startTime += Date.now() - this.pausedTime;
    this.pausedTime = 0;
    this.startDurationTimer();
    this.updateRecordingState({ isPaused: false });
  }

  // Get current recording state
  getCurrentState(): RecordingState {
    return this.recordingStateSubject.value;
  }

  // Download recorded blob
  downloadRecording(blob: Blob, filename: string = 'recording.webm'): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  // Upload recording to server
  async uploadRecording(blob: Blob, sessionId: string): Promise<string> {
    const formData = new FormData();
    formData.append('recording', blob, `interview-${sessionId}.webm`);
    formData.append('sessionId', sessionId);

    try {
      const response = await fetch('/api/recordings/upload', {
        method: 'POST',
        body: formData,
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('interview_app_token')}`
        }
      });

      if (!response.ok) {
        throw new Error(`Upload failed: ${response.statusText}`);
      }

      const result = await response.json();
      return result.url;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Upload failed';
      this.errorSubject.next(errorMessage);
      throw error;
    }
  }

  // Get recording duration in seconds
  getDuration(): number {
    if (!this.startTime) return 0;
    
    const now = this.pausedTime || Date.now();
    return Math.floor((now - this.startTime) / 1000);
  }

  // Get recording size estimate
  getEstimatedSize(): number {
    const duration = this.getDuration();
    const config = this.defaultConfig;
    const bitsPerSecond = (config.videoBitsPerSecond || 0) + (config.audioBitsPerSecond || 0);
    return Math.floor((bitsPerSecond * duration) / 8); // Convert bits to bytes
  }

  // Clean up resources
  cleanup(): void {
    this.stopDurationTimer();
    
    if (this.mediaRecorder && this.mediaRecorder.state !== 'inactive') {
      this.mediaRecorder.stop();
    }
    
    this.mediaRecorder = undefined;
    this.recordedChunks = [];
    this.startTime = 0;
    this.pausedTime = 0;
    
    this.updateRecordingState({
      isRecording: false,
      isPaused: false,
      duration: 0,
      size: 0
    });
  }

  private setupRecorderHandlers(): void {
    if (!this.mediaRecorder) return;

    this.mediaRecorder.ondataavailable = (event) => {
      if (event.data && event.data.size > 0) {
        this.recordedChunks.push(event.data);
        this.updateRecordingState({ 
          size: this.recordedChunks.reduce((total, chunk) => total + chunk.size, 0)
        });
      }
    };

    this.mediaRecorder.onerror = (event) => {
      const error = 'Recording error occurred';
      this.errorSubject.next(error);
      this.updateRecordingState({ error });
    };

    this.mediaRecorder.onstart = () => {
      console.log('Recording started');
    };

    this.mediaRecorder.onstop = () => {
      console.log('Recording stopped');
    };

    this.mediaRecorder.onpause = () => {
      console.log('Recording paused');
    };

    this.mediaRecorder.onresume = () => {
      console.log('Recording resumed');
    };
  }

  private startDurationTimer(): void {
    this.stopDurationTimer();
    this.durationTimer = setInterval(() => {
      this.updateRecordingState({ duration: this.getDuration() });
    }, 1000);
  }

  private stopDurationTimer(): void {
    if (this.durationTimer) {
      clearInterval(this.durationTimer);
      this.durationTimer = undefined;
    }
  }

  private updateRecordingState(updates: Partial<RecordingState>): void {
    const currentState = this.recordingStateSubject.value;
    const newState = { ...currentState, ...updates };
    this.recordingStateSubject.next(newState);
  }
}