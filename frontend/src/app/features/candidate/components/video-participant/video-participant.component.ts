import { Component, OnInit, OnDestroy, ViewChild, ElementRef, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { MatSelectModule } from '@angular/material/select';
import { MatFormFieldModule } from '@angular/material/form-field';
import { Subject, takeUntil } from 'rxjs';

import { WebRTCService, VideoQualitySettings, WebRTCError } from '../../../../core/services/webrtc.service';

@Component({
  selector: 'app-video-participant',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatMenuModule,
    MatSelectModule,
    MatFormFieldModule
  ],
  template: `
    <div class="video-participant-container">
      <!-- Local Video -->
      <div class="video-section local-video">
        <video 
          #localVideo 
          [srcObject]="localStream" 
          autoplay 
          muted 
          playsinline
          [class.video-off]="!mediaStates.video">
        </video>
        
        <div class="video-overlay" *ngIf="!mediaStates.video">
          <mat-icon>videocam_off</mat-icon>
          <span>Camera Off</span>
        </div>

        <div class="video-controls">
          <button 
            mat-mini-fab 
            [color]="mediaStates.video ? 'primary' : 'warn'"
            (click)="toggleVideo()"
            matTooltip="{{ mediaStates.video ? 'Turn off camera' : 'Turn on camera' }}">
            <mat-icon>{{ mediaStates.video ? 'videocam' : 'videocam_off' }}</mat-icon>
          </button>

          <button 
            mat-mini-fab 
            [color]="mediaStates.audio ? 'primary' : 'warn'"
            (click)="toggleAudio()"
            matTooltip="{{ mediaStates.audio ? 'Mute microphone' : 'Unmute microphone' }}">
            <mat-icon>{{ mediaStates.audio ? 'mic' : 'mic_off' }}</mat-icon>
          </button>

          <button 
            mat-mini-fab 
            color="accent"
            [matMenuTriggerFor]="deviceMenu"
            matTooltip="Device settings">
            <mat-icon>settings</mat-icon>
          </button>
        </div>

        <div class="participant-info">
          <span class="participant-name">You</span>
          <div class="connection-status" [class]="connectionState">
            <mat-icon>{{ getConnectionIcon() }}</mat-icon>
          </div>
        </div>
      </div>

      <!-- Remote Video -->
      <div class="video-section remote-video" *ngIf="remoteStream">
        <video 
          #remoteVideo 
          [srcObject]="remoteStream" 
          autoplay 
          playsinline>
        </video>

        <div class="participant-info">
          <span class="participant-name">{{ remoteParticipantName || 'Interviewer' }}</span>
        </div>
      </div>

      <!-- Waiting for interviewer -->
      <div class="video-section waiting-section" *ngIf="!remoteStream">
        <div class="waiting-content">
          <mat-icon>hourglass_empty</mat-icon>
          <h3>Waiting for interviewer to join...</h3>
          <p>Please ensure your camera and microphone are working properly.</p>
        </div>
      </div>

      <!-- Device Settings Menu -->
      <mat-menu #deviceMenu="matMenu">
        <div class="device-menu-content" (click)="$event.stopPropagation()">
          <h4>Camera</h4>
          <mat-form-field appearance="outline">
            <mat-select 
              [value]="selectedVideoDevice" 
              (selectionChange)="onVideoDeviceChange($event.value)">
              <mat-option *ngFor="let device of videoDevices" [value]="device.deviceId">
                {{ device.label || 'Camera ' + (device.deviceId | slice:0:8) }}
              </mat-option>
            </mat-select>
          </mat-form-field>

          <h4>Microphone</h4>
          <mat-form-field appearance="outline">
            <mat-select 
              [value]="selectedAudioDevice" 
              (selectionChange)="onAudioDeviceChange($event.value)">
              <mat-option *ngFor="let device of audioDevices" [value]="device.deviceId">
                {{ device.label || 'Microphone ' + (device.deviceId | slice:0:8) }}
              </mat-option>
            </mat-select>
          </mat-form-field>
        </div>
      </mat-menu>
    </div>
  `,
  styles: [`
    .video-participant-container {
      display: grid;
      grid-template-columns: 1fr 300px;
      gap: 16px;
      height: 100%;
      padding: 16px;
    }

    .video-section {
      position: relative;
      background: #000;
      border-radius: 8px;
      overflow: hidden;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .local-video {
      grid-column: 2;
      height: 200px;
    }

    .remote-video {
      grid-column: 1;
      grid-row: 1;
      height: 100%;
    }

    .waiting-section {
      grid-column: 1;
      grid-row: 1;
      background: #f5f5f5;
      color: #666;
    }

    video {
      width: 100%;
      height: 100%;
      object-fit: cover;
    }

    .video-off {
      display: none;
    }

    .video-overlay {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      background: #333;
      color: white;
    }

    .video-overlay mat-icon {
      font-size: 48px;
      height: 48px;
      width: 48px;
      margin-bottom: 8px;
    }

    .video-controls {
      position: absolute;
      bottom: 16px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 8px;
      z-index: 10;
    }

    .participant-info {
      position: absolute;
      top: 16px;
      left: 16px;
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(0, 0, 0, 0.7);
      color: white;
      padding: 8px 12px;
      border-radius: 16px;
      font-size: 14px;
      z-index: 10;
    }

    .connection-status mat-icon {
      font-size: 16px;
      height: 16px;
      width: 16px;
    }

    .connection-status.connected mat-icon {
      color: #4caf50;
    }

    .connection-status.connecting mat-icon {
      color: #ff9800;
    }

    .connection-status.disconnected mat-icon {
      color: #f44336;
    }

    .waiting-content {
      text-align: center;
      padding: 40px;
    }

    .waiting-content mat-icon {
      font-size: 64px;
      height: 64px;
      width: 64px;
      margin-bottom: 16px;
      color: #666;
    }

    .waiting-content h3 {
      margin: 0 0 16px 0;
      color: #333;
    }

    .waiting-content p {
      margin: 0;
      color: #666;
    }

    .device-menu-content {
      padding: 16px;
      min-width: 250px;
    }

    .device-menu-content h4 {
      margin: 0 0 8px 0;
      color: #333;
      font-size: 14px;
      font-weight: 500;
    }

    .device-menu-content h4:not(:first-child) {
      margin-top: 16px;
    }

    mat-form-field {
      width: 100%;
    }

    /* Responsive design */
    @media (max-width: 768px) {
      .video-participant-container {
        grid-template-columns: 1fr;
        grid-template-rows: 1fr 200px;
      }

      .local-video {
        grid-column: 1;
        grid-row: 2;
      }

      .remote-video,
      .waiting-section {
        grid-column: 1;
        grid-row: 1;
      }
    }
  `]
})
export class VideoParticipantComponent implements OnInit, OnDestroy {
  @ViewChild('localVideo') localVideoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('remoteVideo') remoteVideoRef!: ElementRef<HTMLVideoElement>;
  
  @Input() remoteParticipantName?: string;
  @Output() mediaStateChange = new EventEmitter<{ video: boolean; audio: boolean }>();
  @Output() connectionStateChange = new EventEmitter<RTCPeerConnectionState>();

  localStream: MediaStream | null = null;
  remoteStream: MediaStream | null = null;
  connectionState: RTCPeerConnectionState = 'new';
  mediaStates = { video: false, audio: false };

  videoDevices: MediaDeviceInfo[] = [];
  audioDevices: MediaDeviceInfo[] = [];
  selectedVideoDevice = '';
  selectedAudioDevice = '';

  private destroy$ = new Subject<void>();

  constructor(private webrtcService: WebRTCService) {}

  ngOnInit(): void {
    this.initializeWebRTC();
    this.loadAvailableDevices();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.webrtcService.closeConnection();
  }

  private async initializeWebRTC(): Promise<void> {
    try {
      // Initialize WebRTC connection with auto quality detection
      await this.webrtcService.initializeWithAutoQuality();

      // Subscribe to streams
      this.webrtcService.localStream$
        .pipe(takeUntil(this.destroy$))
        .subscribe(stream => {
          this.localStream = stream;
          this.updateMediaStates();
        });

      this.webrtcService.remoteStream$
        .pipe(takeUntil(this.destroy$))
        .subscribe(stream => {
          this.remoteStream = stream;
        });

      this.webrtcService.connectionState$
        .pipe(takeUntil(this.destroy$))
        .subscribe(state => {
          this.connectionState = state;
          this.connectionStateChange.emit(state);
        });

      // Subscribe to WebRTC errors
      this.webrtcService.errors$
        .pipe(takeUntil(this.destroy$))
        .subscribe(error => {
          this.handleWebRTCError(error);
        });

      // Request user media
      await this.requestUserMedia();

    } catch (error) {
      console.error('Error initializing WebRTC:', error);
    }
  }

  private async requestUserMedia(): Promise<void> {
    try {
      await this.webrtcService.getUserMedia();
      this.updateMediaStates();
    } catch (error) {
      console.error('Error accessing user media:', error);
      // Handle permission denied or device not available
    }
  }

  private async loadAvailableDevices(): Promise<void> {
    try {
      const devices = await this.webrtcService.getAvailableDevices();
      
      this.videoDevices = devices.filter(device => device.kind === 'videoinput');
      this.audioDevices = devices.filter(device => device.kind === 'audioinput');

      // Set default selected devices
      if (this.videoDevices.length > 0) {
        this.selectedVideoDevice = this.videoDevices[0].deviceId;
      }
      if (this.audioDevices.length > 0) {
        this.selectedAudioDevice = this.audioDevices[0].deviceId;
      }
    } catch (error) {
      console.error('Error loading available devices:', error);
    }
  }

  toggleVideo(): void {
    const enabled = this.webrtcService.toggleVideo();
    this.mediaStates.video = enabled;
    this.mediaStateChange.emit(this.mediaStates);
  }

  toggleAudio(): void {
    const enabled = this.webrtcService.toggleAudio();
    this.mediaStates.audio = enabled;
    this.mediaStateChange.emit(this.mediaStates);
  }

  async onVideoDeviceChange(deviceId: string): Promise<void> {
    try {
      this.selectedVideoDevice = deviceId;
      await this.webrtcService.switchDevice(deviceId, 'videoinput');
    } catch (error) {
      console.error('Error switching video device:', error);
    }
  }

  async onAudioDeviceChange(deviceId: string): Promise<void> {
    try {
      this.selectedAudioDevice = deviceId;
      await this.webrtcService.switchDevice(deviceId, 'audioinput');
    } catch (error) {
      console.error('Error switching audio device:', error);
    }
  }

  getConnectionIcon(): string {
    switch (this.connectionState) {
      case 'connected':
        return 'wifi';
      case 'connecting':
        return 'wifi_protected_setup';
      case 'disconnected':
      case 'failed':
        return 'wifi_off';
      default:
        return 'wifi_protected_setup';
    }
  }

  private updateMediaStates(): void {
    this.mediaStates = this.webrtcService.getMediaStates();
    this.mediaStateChange.emit(this.mediaStates);
  }

  private handleWebRTCError(error: WebRTCError): void {
    console.error('WebRTC Error:', error);
    
    // Emit error to parent component for handling
    // You could add an @Output() errorOccurred = new EventEmitter<WebRTCError>();
    
    // For recoverable errors, show a less intrusive message
    if (error.recoverable) {
      console.log('Attempting to recover from error:', error.message);
    }
  }
}