import { Component, OnInit, OnDestroy, ViewChild, ElementRef, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { MatDividerModule } from '@angular/material/divider';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { Subject, takeUntil } from 'rxjs';

import { WebRTCService, VideoQualitySettings, ConnectionStats, WebRTCError } from '../../../../core/services/webrtc.service';
import { InterviewService } from '../../../../core/services/interview.service';
import { InterviewParticipant } from '../../../../core/models/interview.models';

@Component({
  selector: 'app-video-call',
  standalone: true,
  imports: [
    CommonModule,
    MatButtonModule,
    MatIconModule,
    MatTooltipModule,
    MatMenuModule,
    MatDividerModule,
    MatSnackBarModule
  ],
  template: `
    <div class="video-call-container">
      <!-- Local Video -->
      <div class="local-video-container">
        <video 
          #localVideo 
          class="local-video"
          [class.mirrored]="!isScreenSharing"
          autoplay 
          muted 
          playsinline>
        </video>
        <div class="local-video-overlay">
          <span class="participant-name">You</span>
          <div class="video-status" *ngIf="!localVideoEnabled">
            <mat-icon>videocam_off</mat-icon>
          </div>
        </div>
      </div>

      <!-- Remote Video -->
      <div class="remote-video-container">
        <video 
          #remoteVideo 
          class="remote-video"
          autoplay 
          playsinline>
        </video>
        <div class="remote-video-overlay" *ngIf="remoteParticipant">
          <span class="participant-name">{{ remoteParticipant.name }}</span>
          <div class="video-status" *ngIf="!remoteParticipant.hasVideo">
            <mat-icon>videocam_off</mat-icon>
          </div>
          <div class="audio-status" *ngIf="!remoteParticipant.hasAudio">
            <mat-icon>mic_off</mat-icon>
          </div>
        </div>
        <div class="no-participant" *ngIf="!remoteParticipant">
          <mat-icon>person_off</mat-icon>
          <p>Waiting for candidate to join...</p>
        </div>
      </div>

      <!-- Video Controls -->
      <div class="video-controls">
        <button 
          mat-fab 
          color="primary"
          [class.disabled]="!localAudioEnabled"
          (click)="toggleAudio()"
          matTooltip="{{ localAudioEnabled ? 'Mute' : 'Unmute' }}">
          <mat-icon>{{ localAudioEnabled ? 'mic' : 'mic_off' }}</mat-icon>
        </button>

        <button 
          mat-fab 
          color="primary"
          [class.disabled]="!localVideoEnabled"
          (click)="toggleVideo()"
          matTooltip="{{ localVideoEnabled ? 'Turn off camera' : 'Turn on camera' }}">
          <mat-icon>{{ localVideoEnabled ? 'videocam' : 'videocam_off' }}</mat-icon>
        </button>

        <button 
          mat-fab 
          color="accent"
          [class.active]="isScreenSharing"
          (click)="toggleScreenShare()"
          matTooltip="{{ isScreenSharing ? 'Stop sharing' : 'Share screen' }}">
          <mat-icon>{{ isScreenSharing ? 'stop_screen_share' : 'screen_share' }}</mat-icon>
        </button>

        <button 
          mat-button 
          [matMenuTriggerFor]="deviceMenu"
          matTooltip="Device settings">
          <mat-icon>settings</mat-icon>
          Settings
        </button>

        <button 
          mat-button 
          [matMenuTriggerFor]="qualityMenu"
          matTooltip="Video quality">
          <mat-icon>hd</mat-icon>
          Quality
        </button>

        <button 
          mat-fab 
          color="warn"
          (click)="endCall()"
          matTooltip="End call">
          <mat-icon>call_end</mat-icon>
        </button>
      </div>

      <!-- Device Settings Menu -->
      <mat-menu #deviceMenu="matMenu">
        <div class="device-menu">
          <h4>Camera</h4>
          <button 
            mat-menu-item 
            *ngFor="let device of videoDevices"
            (click)="switchCamera(device.deviceId)"
            [class.active]="device.deviceId === selectedVideoDevice">
            {{ device.label || 'Camera ' + (device.deviceId | slice:0:8) }}
          </button>
          
          <mat-divider></mat-divider>
          
          <h4>Microphone</h4>
          <button 
            mat-menu-item 
            *ngFor="let device of audioDevices"
            (click)="switchMicrophone(device.deviceId)"
            [class.active]="device.deviceId === selectedAudioDevice">
            {{ device.label || 'Microphone ' + (device.deviceId | slice:0:8) }}
          </button>
        </div>
      </mat-menu>

      <!-- Video Quality Menu -->
      <mat-menu #qualityMenu="matMenu">
        <div class="quality-menu">
          <h4>Video Quality</h4>
          <button 
            mat-menu-item 
            (click)="setVideoQuality('auto')"
            [class.active]="currentQuality.resolution === 'auto'">
            <mat-icon>auto_awesome</mat-icon>
            Auto
          </button>
          <button 
            mat-menu-item 
            (click)="setVideoQuality('high')"
            [class.active]="currentQuality.resolution === 'high'">
            <mat-icon>hd</mat-icon>
            High (1080p)
          </button>
          <button 
            mat-menu-item 
            (click)="setVideoQuality('medium')"
            [class.active]="currentQuality.resolution === 'medium'">
            <mat-icon>sd</mat-icon>
            Medium (720p)
          </button>
          <button 
            mat-menu-item 
            (click)="setVideoQuality('low')"
            [class.active]="currentQuality.resolution === 'low'">
            <mat-icon>sd</mat-icon>
            Low (480p)
          </button>
          
          <mat-divider></mat-divider>
          
          <div class="stats-section" *ngIf="connectionStats">
            <h4>Connection Stats</h4>
            <div class="stat-item">
              <span>Bandwidth:</span>
              <span>{{ formatBandwidth(connectionStats.bandwidth) }}</span>
            </div>
            <div class="stat-item">
              <span>RTT:</span>
              <span>{{ connectionStats.roundTripTime }}ms</span>
            </div>
            <div class="stat-item">
              <span>Packet Loss:</span>
              <span>{{ connectionStats.packetsLost }}</span>
            </div>
            <div class="stat-item" *ngIf="connectionStats.videoResolution">
              <span>Resolution:</span>
              <span>{{ connectionStats.videoResolution.width }}x{{ connectionStats.videoResolution.height }}</span>
            </div>
            <div class="stat-item" *ngIf="connectionStats.frameRate">
              <span>Frame Rate:</span>
              <span>{{ connectionStats.frameRate }}fps</span>
            </div>
          </div>
        </div>
      </mat-menu>

      <!-- Connection Status -->
      <div class="connection-status" [class]="connectionState">
        <mat-icon>{{ getConnectionIcon() }}</mat-icon>
        <span>{{ getConnectionText() }}</span>
      </div>
    </div>
  `,
  styles: [`
    .video-call-container {
      position: relative;
      width: 100%;
      height: 100%;
      background: #000;
      border-radius: 8px;
      overflow: hidden;
    }

    .local-video-container {
      position: absolute;
      top: 16px;
      right: 16px;
      width: 200px;
      height: 150px;
      border-radius: 8px;
      overflow: hidden;
      border: 2px solid #fff;
      z-index: 10;
    }

    .local-video {
      width: 100%;
      height: 100%;
      object-fit: cover;
      background: #333;
    }

    .local-video.mirrored {
      transform: scaleX(-1);
    }

    .local-video-overlay {
      position: absolute;
      bottom: 0;
      left: 0;
      right: 0;
      background: linear-gradient(transparent, rgba(0,0,0,0.7));
      padding: 8px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    }

    .remote-video-container {
      width: 100%;
      height: 100%;
      position: relative;
      display: flex;
      align-items: center;
      justify-content: center;
    }

    .remote-video {
      width: 100%;
      height: 100%;
      object-fit: cover;
      background: #333;
    }

    .remote-video-overlay {
      position: absolute;
      bottom: 16px;
      left: 16px;
      background: rgba(0,0,0,0.7);
      padding: 8px 12px;
      border-radius: 4px;
      display: flex;
      align-items: center;
      gap: 8px;
    }

    .no-participant {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 16px;
      color: #666;
    }

    .no-participant mat-icon {
      font-size: 48px;
      width: 48px;
      height: 48px;
    }

    .participant-name {
      color: white;
      font-size: 12px;
      font-weight: 500;
    }

    .video-status, .audio-status {
      display: flex;
      align-items: center;
    }

    .video-status mat-icon, .audio-status mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
      color: #f44336;
    }

    .video-controls {
      position: absolute;
      bottom: 16px;
      left: 50%;
      transform: translateX(-50%);
      display: flex;
      gap: 12px;
      align-items: center;
      background: rgba(0,0,0,0.8);
      padding: 12px 16px;
      border-radius: 24px;
    }

    .video-controls button.mat-fab {
      width: 48px;
      height: 48px;
    }

    .video-controls button.mat-fab.disabled {
      background-color: #f44336;
    }

    .video-controls button.mat-fab.active {
      background-color: #4caf50;
    }

    .connection-status {
      position: absolute;
      top: 16px;
      left: 16px;
      display: flex;
      align-items: center;
      gap: 8px;
      background: rgba(0,0,0,0.7);
      padding: 8px 12px;
      border-radius: 4px;
      color: white;
      font-size: 12px;
    }

    .connection-status mat-icon {
      font-size: 16px;
      width: 16px;
      height: 16px;
    }

    .connection-status.connected {
      color: #4caf50;
    }

    .connection-status.connecting {
      color: #ff9800;
    }

    .connection-status.disconnected {
      color: #f44336;
    }

    .device-menu, .quality-menu {
      padding: 8px;
      min-width: 200px;
    }

    .device-menu h4, .quality-menu h4 {
      margin: 8px 0 4px 0;
      font-size: 14px;
      font-weight: 500;
      color: #666;
    }

    .device-menu button.active, .quality-menu button.active {
      background-color: rgba(63, 81, 181, 0.1);
      color: #3f51b5;
    }

    .stats-section {
      padding: 8px 0;
    }

    .stat-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 2px 0;
      font-size: 12px;
    }

    .stat-item span:first-child {
      color: #666;
    }

    .stat-item span:last-child {
      font-weight: 500;
    }

    mat-divider {
      margin: 8px 0;
    }
  `]
})
export class VideoCallComponent implements OnInit, OnDestroy {
  @Input() interviewId!: string;
  @ViewChild('localVideo') localVideoRef!: ElementRef<HTMLVideoElement>;
  @ViewChild('remoteVideo') remoteVideoRef!: ElementRef<HTMLVideoElement>;

  localAudioEnabled = true;
  localVideoEnabled = true;
  isScreenSharing = false;
  connectionState: RTCPeerConnectionState = 'new';
  
  remoteParticipant?: InterviewParticipant;
  videoDevices: MediaDeviceInfo[] = [];
  audioDevices: MediaDeviceInfo[] = [];
  selectedVideoDevice = '';
  selectedAudioDevice = '';
  
  currentQuality: VideoQualitySettings = { resolution: 'auto', frameRate: 30 };
  connectionStats?: ConnectionStats;

  private destroy$ = new Subject<void>();

  constructor(
    private webrtcService: WebRTCService,
    private interviewService: InterviewService,
    private snackBar: MatSnackBar
  ) {}

  async ngOnInit(): Promise<void> {
    try {
      await this.initializeWebRTC();
      this.setupSubscriptions();
      await this.loadDevices();
    } catch (error) {
      console.error('Error initializing video call:', error);
      this.showError('Failed to initialize video call');
    }
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
    this.webrtcService.closeConnection();
  }

  private async initializeWebRTC(): Promise<void> {
    if (!this.webrtcService.isWebRTCSupported()) {
      throw new Error('WebRTC is not supported in this browser');
    }

    // Initialize with auto quality detection
    await this.webrtcService.initializeWithAutoQuality();
    const stream = await this.webrtcService.getUserMedia();
    
    if (this.localVideoRef?.nativeElement) {
      this.localVideoRef.nativeElement.srcObject = stream;
    }

    // Update media states and quality settings
    const states = this.webrtcService.getMediaStates();
    this.localAudioEnabled = states.audio;
    this.localVideoEnabled = states.video;
    this.currentQuality = this.webrtcService.getCurrentVideoQuality();
  }

  private setupSubscriptions(): void {
    // Local stream updates
    this.webrtcService.localStream$
      .pipe(takeUntil(this.destroy$))
      .subscribe(stream => {
        if (this.localVideoRef?.nativeElement && stream) {
          this.localVideoRef.nativeElement.srcObject = stream;
        }
      });

    // Remote stream updates
    this.webrtcService.remoteStream$
      .pipe(takeUntil(this.destroy$))
      .subscribe(stream => {
        if (this.remoteVideoRef?.nativeElement && stream) {
          this.remoteVideoRef.nativeElement.srcObject = stream;
        }
      });

    // Connection state updates
    this.webrtcService.connectionState$
      .pipe(takeUntil(this.destroy$))
      .subscribe(state => {
        this.connectionState = state;
      });

    // Connection statistics updates
    this.webrtcService.connectionStats$
      .pipe(takeUntil(this.destroy$))
      .subscribe(stats => {
        this.connectionStats = stats;
      });

    // Screen sharing state updates
    this.webrtcService.screenShare$
      .pipe(takeUntil(this.destroy$))
      .subscribe(isSharing => {
        this.isScreenSharing = isSharing;
      });

    // Error handling
    this.webrtcService.errors$
      .pipe(takeUntil(this.destroy$))
      .subscribe(error => {
        this.handleWebRTCError(error);
      });

    // Participants updates
    this.interviewService.participants$
      .pipe(takeUntil(this.destroy$))
      .subscribe(participants => {
        this.remoteParticipant = participants.find(p => p.role === 'Candidate');
      });

    // ICE candidates
    this.webrtcService.iceCandidates$
      .pipe(takeUntil(this.destroy$))
      .subscribe(candidate => {
        // Send ICE candidate through SignalR
        this.sendWebRTCMessage('ice-candidate', candidate);
      });
  }

  async toggleAudio(): Promise<void> {
    try {
      this.localAudioEnabled = this.webrtcService.toggleAudio();
      await this.sendMediaStateUpdate();
    } catch (error) {
      this.showError('Failed to toggle audio');
    }
  }

  async toggleVideo(): Promise<void> {
    try {
      this.localVideoEnabled = this.webrtcService.toggleVideo();
      await this.sendMediaStateUpdate();
    } catch (error) {
      this.showError('Failed to toggle video');
    }
  }

  async toggleScreenShare(): Promise<void> {
    try {
      if (!this.webrtcService.isScreenShareSupported()) {
        this.showError('Screen sharing is not supported in this browser');
        return;
      }

      if (this.isScreenSharing) {
        await this.webrtcService.stopScreenShare();
      } else {
        await this.webrtcService.startScreenShare(true); // Include audio
      }
    } catch (error) {
      this.showError('Failed to toggle screen share');
    }
  }

  async switchCamera(deviceId: string): Promise<void> {
    try {
      await this.webrtcService.switchDevice(deviceId, 'videoinput');
      this.selectedVideoDevice = deviceId;
    } catch (error) {
      this.showError('Failed to switch camera');
    }
  }

  async switchMicrophone(deviceId: string): Promise<void> {
    try {
      await this.webrtcService.switchDevice(deviceId, 'audioinput');
      this.selectedAudioDevice = deviceId;
    } catch (error) {
      this.showError('Failed to switch microphone');
    }
  }

  async setVideoQuality(resolution: 'low' | 'medium' | 'high' | 'auto'): Promise<void> {
    try {
      const quality: VideoQualitySettings = {
        resolution,
        frameRate: resolution === 'low' ? 15 : resolution === 'medium' ? 24 : 30
      };
      
      await this.webrtcService.setVideoQuality(quality);
      this.currentQuality = quality;
      this.showSuccess(`Video quality set to ${resolution}`);
    } catch (error) {
      this.showError('Failed to change video quality');
    }
  }

  formatBandwidth(bandwidth: number): string {
    if (bandwidth < 1000) {
      return `${bandwidth} bps`;
    } else if (bandwidth < 1000000) {
      return `${(bandwidth / 1000).toFixed(1)} Kbps`;
    } else {
      return `${(bandwidth / 1000000).toFixed(1)} Mbps`;
    }
  }

  endCall(): void {
    this.webrtcService.closeConnection();
    // Navigate back or emit event
  }

  getConnectionIcon(): string {
    switch (this.connectionState) {
      case 'connected': return 'wifi';
      case 'connecting': return 'wifi_tethering';
      case 'disconnected': return 'wifi_off';
      case 'failed': return 'error';
      default: return 'wifi_tethering';
    }
  }

  getConnectionText(): string {
    switch (this.connectionState) {
      case 'connected': return 'Connected';
      case 'connecting': return 'Connecting...';
      case 'disconnected': return 'Disconnected';
      case 'failed': return 'Connection failed';
      default: return 'Initializing...';
    }
  }

  private async loadDevices(): Promise<void> {
    try {
      const devices = await this.webrtcService.getAvailableDevices();
      this.videoDevices = devices.filter(d => d.kind === 'videoinput');
      this.audioDevices = devices.filter(d => d.kind === 'audioinput');
      
      // Set default devices
      if (this.videoDevices.length > 0) {
        this.selectedVideoDevice = this.videoDevices[0].deviceId;
      }
      if (this.audioDevices.length > 0) {
        this.selectedAudioDevice = this.audioDevices[0].deviceId;
      }
    } catch (error) {
      console.error('Error loading devices:', error);
    }
  }

  private async sendWebRTCMessage(type: string, data: any): Promise<void> {
    // This would be implemented to send WebRTC signaling messages
    // through the SignalR connection
    console.log('Sending WebRTC message:', type, data);
  }

  private async sendMediaStateUpdate(): Promise<void> {
    const states = this.webrtcService.getMediaStates();
    await this.sendWebRTCMessage('media-state', states);
  }

  private handleWebRTCError(error: WebRTCError): void {
    let message = error.message;
    
    switch (error.type) {
      case 'connection':
        message = 'Connection issue: ' + error.message;
        break;
      case 'media':
        message = 'Media access error: ' + error.message;
        break;
      case 'network':
        message = 'Network error: ' + error.message;
        break;
      case 'signaling':
        message = 'Signaling error: ' + error.message;
        break;
    }
    
    this.showError(message);
    
    // Show recovery options for recoverable errors
    if (error.recoverable) {
      this.snackBar.open('Attempting to reconnect...', 'Dismiss', {
        duration: 3000,
        panelClass: ['info-snackbar']
      });
    }
  }

  private showError(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 5000,
      panelClass: ['error-snackbar']
    });
  }

  private showSuccess(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 3000,
      panelClass: ['success-snackbar']
    });
  }
}