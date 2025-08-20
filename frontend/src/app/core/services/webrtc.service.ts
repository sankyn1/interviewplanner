import { Injectable } from '@angular/core';
import { BehaviorSubject, Subject, Observable, interval, timer } from 'rxjs';
import { takeUntil, switchMap, retry, catchError } from 'rxjs/operators';
import { MediaStreamConfig, PeerConnectionConfig, WebRTCMessage } from '../models/interview.models';

export interface VideoQualitySettings {
  resolution: 'low' | 'medium' | 'high' | 'auto';
  frameRate: number;
  bitrate?: number;
}

export interface ConnectionStats {
  bytesReceived: number;
  bytesSent: number;
  packetsLost: number;
  roundTripTime: number;
  jitter: number;
  bandwidth: number;
  videoResolution?: { width: number; height: number };
  frameRate?: number;
}

export interface WebRTCError {
  type: 'connection' | 'media' | 'signaling' | 'network';
  message: string;
  code?: string;
  recoverable: boolean;
}

@Injectable({
  providedIn: 'root'
})
export class WebRTCService {
  private localStream?: MediaStream;
  private remoteStream?: MediaStream;
  private peerConnection?: RTCPeerConnection;
  private screenShareStream?: MediaStream;
  private isInitiator = false;
  private isScreenSharing = false;
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 3;
  private statsInterval?: any;
  private qualityMonitorInterval?: any;
  private currentQualitySettings: VideoQualitySettings = { resolution: 'auto', frameRate: 30 };

  private localStreamSubject = new BehaviorSubject<MediaStream | null>(null);
  private remoteStreamSubject = new BehaviorSubject<MediaStream | null>(null);
  private connectionStateSubject = new BehaviorSubject<RTCPeerConnectionState>('new');
  private iceCandidatesSubject = new Subject<RTCIceCandidate>();
  private messagesSubject = new Subject<WebRTCMessage>();
  private connectionStatsSubject = new BehaviorSubject<ConnectionStats | null>(null);
  private errorSubject = new Subject<WebRTCError>();
  private screenShareSubject = new BehaviorSubject<boolean>(false);

  public localStream$ = this.localStreamSubject.asObservable();
  public remoteStream$ = this.remoteStreamSubject.asObservable();
  public connectionState$ = this.connectionStateSubject.asObservable();
  public iceCandidates$ = this.iceCandidatesSubject.asObservable();
  public messages$ = this.messagesSubject.asObservable();
  public connectionStats$ = this.connectionStatsSubject.asObservable();
  public errors$ = this.errorSubject.asObservable();
  public screenShare$ = this.screenShareSubject.asObservable();

  private readonly defaultPeerConfig: PeerConnectionConfig = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
      // TURN servers for fallback (would need actual credentials in production)
      {
        urls: 'turn:relay.example.com:3478',
        username: 'user',
        credential: 'pass'
      }
    ],
    iceCandidatePoolSize: 10
  };

  private readonly qualityPresets = {
    low: {
      video: {
        width: { ideal: 640 },
        height: { ideal: 480 },
        frameRate: { ideal: 15 }
      },
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 16000
      }
    },
    medium: {
      video: {
        width: { ideal: 1280 },
        height: { ideal: 720 },
        frameRate: { ideal: 24 }
      },
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 44100
      }
    },
    high: {
      video: {
        width: { ideal: 1920 },
        height: { ideal: 1080 },
        frameRate: { ideal: 30 }
      },
      audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        sampleRate: 48000
      }
    }
  };

  private readonly defaultMediaConfig: MediaStreamConfig = this.qualityPresets.medium;

  constructor() {}

  // Initialize WebRTC connection with fallback mechanisms
  async initializeConnection(config?: PeerConnectionConfig): Promise<void> {
    try {
      const peerConfig = config || this.defaultPeerConfig;
      
      this.peerConnection = new RTCPeerConnection(peerConfig);
      this.setupPeerConnectionHandlers();
      this.startConnectionMonitoring();
      
      console.log('WebRTC connection initialized successfully');
    } catch (error) {
      this.handleError({
        type: 'connection',
        message: 'Failed to initialize WebRTC connection',
        recoverable: true
      }, error);
      throw error;
    }
  }

  // Initialize with automatic quality detection
  async initializeWithAutoQuality(): Promise<void> {
    try {
      // Test network conditions first
      const networkQuality = await this.detectNetworkQuality();
      const optimalQuality = this.getOptimalQualityForNetwork(networkQuality);
      
      this.currentQualitySettings = optimalQuality;
      await this.initializeConnection();
      
      console.log('WebRTC initialized with auto quality:', optimalQuality);
    } catch (error) {
      console.warn('Auto quality detection failed, using default settings');
      await this.initializeConnection();
    }
  }

  // Get user media with quality optimization
  async getUserMedia(config?: MediaStreamConfig): Promise<MediaStream> {
    try {
      const mediaConfig = config || this.getMediaConfigForQuality(this.currentQualitySettings);
      
      // Try to get media with preferred settings
      try {
        this.localStream = await navigator.mediaDevices.getUserMedia(mediaConfig);
      } catch (error) {
        // Fallback to lower quality if preferred settings fail
        console.warn('Failed to get media with preferred settings, trying fallback');
        const fallbackConfig = this.qualityPresets.low;
        this.localStream = await navigator.mediaDevices.getUserMedia(fallbackConfig);
      }
      
      this.localStreamSubject.next(this.localStream);
      
      // Add tracks to peer connection with bandwidth optimization
      if (this.peerConnection) {
        this.localStream.getTracks().forEach(track => {
          const sender = this.peerConnection!.addTrack(track, this.localStream!);
          this.optimizeTrackBandwidth(sender, track);
        });
      }
      
      // Start quality monitoring
      this.startQualityMonitoring();
      
      return this.localStream;
    } catch (error) {
      this.handleError({
        type: 'media',
        message: 'Failed to access camera or microphone',
        recoverable: true
      }, error);
      throw error;
    }
  }

  // Get user media with specific quality settings
  async getUserMediaWithQuality(quality: VideoQualitySettings): Promise<MediaStream> {
    this.currentQualitySettings = quality;
    const config = this.getMediaConfigForQuality(quality);
    return this.getUserMedia(config);
  }

  // Create offer (initiator)
  async createOffer(): Promise<RTCSessionDescriptionInit> {
    if (!this.peerConnection) {
      throw new Error('Peer connection not initialized');
    }

    this.isInitiator = true;
    const offer = await this.peerConnection.createOffer();
    await this.peerConnection.setLocalDescription(offer);
    
    return offer;
  }

  // Create answer (receiver)
  async createAnswer(offer: RTCSessionDescriptionInit): Promise<RTCSessionDescriptionInit> {
    if (!this.peerConnection) {
      throw new Error('Peer connection not initialized');
    }

    await this.peerConnection.setRemoteDescription(offer);
    const answer = await this.peerConnection.createAnswer();
    await this.peerConnection.setLocalDescription(answer);
    
    return answer;
  }

  // Set remote answer
  async setRemoteAnswer(answer: RTCSessionDescriptionInit): Promise<void> {
    if (!this.peerConnection) {
      throw new Error('Peer connection not initialized');
    }

    await this.peerConnection.setRemoteDescription(answer);
  }

  // Add ICE candidate
  async addIceCandidate(candidate: RTCIceCandidateInit): Promise<void> {
    if (!this.peerConnection) {
      throw new Error('Peer connection not initialized');
    }

    await this.peerConnection.addIceCandidate(candidate);
  }

  // Toggle video
  toggleVideo(): boolean {
    if (!this.localStream) return false;

    const videoTrack = this.localStream.getVideoTracks()[0];
    if (videoTrack) {
      videoTrack.enabled = !videoTrack.enabled;
      this.emitMediaStateChange();
      return videoTrack.enabled;
    }
    return false;
  }

  // Toggle audio
  toggleAudio(): boolean {
    if (!this.localStream) return false;

    const audioTrack = this.localStream.getAudioTracks()[0];
    if (audioTrack) {
      audioTrack.enabled = !audioTrack.enabled;
      this.emitMediaStateChange();
      return audioTrack.enabled;
    }
    return false;
  }

  // Get media states
  getMediaStates(): { video: boolean; audio: boolean } {
    if (!this.localStream) {
      return { video: false, audio: false };
    }

    const videoTrack = this.localStream.getVideoTracks()[0];
    const audioTrack = this.localStream.getAudioTracks()[0];

    return {
      video: videoTrack ? videoTrack.enabled : false,
      audio: audioTrack ? audioTrack.enabled : false
    };
  }

  // Enhanced screen sharing with audio and quality controls
  async startScreenShare(includeAudio: boolean = true): Promise<MediaStream> {
    try {
      if (this.isScreenSharing) {
        throw new Error('Screen sharing is already active');
      }

      const displayMediaOptions: any = {
        video: {
          cursor: 'always',
          displaySurface: 'monitor'
        } as MediaTrackConstraints,
        audio: includeAudio
      };

      this.screenShareStream = await navigator.mediaDevices.getDisplayMedia(displayMediaOptions);
      
      // Replace video track in peer connection
      if (this.peerConnection) {
        const screenVideoTrack = this.screenShareStream.getVideoTracks()[0];
        const videoSender = this.peerConnection.getSenders().find(s => 
          s.track && s.track.kind === 'video'
        );
        
        if (videoSender && screenVideoTrack) {
          await videoSender.replaceTrack(screenVideoTrack);
        }

        // Handle screen audio if available
        const screenAudioTrack = this.screenShareStream.getAudioTracks()[0];
        if (screenAudioTrack && includeAudio) {
          // Mix screen audio with microphone audio or replace it
          const audioSender = this.peerConnection.getSenders().find(s => 
            s.track && s.track.kind === 'audio'
          );
          
          if (audioSender) {
            // For simplicity, replace audio track. In production, you might want to mix audio
            await audioSender.replaceTrack(screenAudioTrack);
          }
        }

        // Handle screen share end
        screenVideoTrack.onended = () => {
          this.stopScreenShare();
        };
      }

      this.isScreenSharing = true;
      this.screenShareSubject.next(true);
      
      this.emitMessage({
        type: 'media-state',
        data: { screenSharing: true },
        from: 'local',
        to: 'remote'
      });

      return this.screenShareStream;
    } catch (error) {
      this.handleError({
        type: 'media',
        message: 'Failed to start screen sharing',
        recoverable: true
      }, error);
      throw error;
    }
  }

  async stopScreenShare(): Promise<void> {
    if (!this.isScreenSharing || !this.peerConnection) return;

    try {
      // Stop screen share stream
      if (this.screenShareStream) {
        this.screenShareStream.getTracks().forEach(track => track.stop());
        this.screenShareStream = undefined;
      }

      // Restore original video track
      if (this.localStream) {
        const originalVideoTrack = this.localStream.getVideoTracks()[0];
        const videoSender = this.peerConnection.getSenders().find(s => 
          s.track && s.track.kind === 'video'
        );
        
        if (videoSender && originalVideoTrack) {
          await videoSender.replaceTrack(originalVideoTrack);
        }

        // Restore original audio track
        const originalAudioTrack = this.localStream.getAudioTracks()[0];
        const audioSender = this.peerConnection.getSenders().find(s => 
          s.track && s.track.kind === 'audio'
        );
        
        if (audioSender && originalAudioTrack) {
          await audioSender.replaceTrack(originalAudioTrack);
        }
      }

      this.isScreenSharing = false;
      this.screenShareSubject.next(false);
      
      this.emitMessage({
        type: 'media-state',
        data: { screenSharing: false },
        from: 'local',
        to: 'remote'
      });
      
    } catch (error) {
      this.handleError({
        type: 'media',
        message: 'Failed to stop screen sharing',
        recoverable: true
      }, error);
    }
  }

  // Check if screen sharing is supported
  isScreenShareSupported(): boolean {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia);
  }

  // Video quality controls
  async setVideoQuality(quality: VideoQualitySettings): Promise<void> {
    if (!this.peerConnection || !this.localStream) return;

    try {
      this.currentQualitySettings = quality;
      const config = this.getMediaConfigForQuality(quality);
      
      // Get new video stream with updated quality
      const newStream = await navigator.mediaDevices.getUserMedia(config);
      const newVideoTrack = newStream.getVideoTracks()[0];
      
      // Replace video track
      const videoSender = this.peerConnection.getSenders().find(s => 
        s.track && s.track.kind === 'video'
      );
      
      if (videoSender && newVideoTrack) {
        await videoSender.replaceTrack(newVideoTrack);
        
        // Update local stream
        const oldVideoTrack = this.localStream.getVideoTracks()[0];
        if (oldVideoTrack) {
          oldVideoTrack.stop();
          this.localStream.removeTrack(oldVideoTrack);
        }
        this.localStream.addTrack(newVideoTrack);
        
        // Optimize bandwidth for new track
        this.optimizeTrackBandwidth(videoSender, newVideoTrack);
        
        this.localStreamSubject.next(this.localStream);
      }
      
      // Stop unused tracks
      newStream.getAudioTracks().forEach(track => track.stop());
      
    } catch (error) {
      this.handleError({
        type: 'media',
        message: 'Failed to change video quality',
        recoverable: true
      }, error);
    }
  }

  // Get current video quality settings
  getCurrentVideoQuality(): VideoQualitySettings {
    return { ...this.currentQualitySettings };
  }

  // Auto-adjust quality based on network conditions
  async autoAdjustQuality(): Promise<void> {
    const stats = await this.getDetailedConnectionStats();
    if (!stats) return;

    const { bandwidth, packetsLost, roundTripTime } = stats;
    
    // Determine optimal quality based on network conditions
    let newQuality: VideoQualitySettings;
    
    if (bandwidth < 500000 || packetsLost > 5 || roundTripTime > 300) {
      newQuality = { resolution: 'low', frameRate: 15 };
    } else if (bandwidth < 1500000 || packetsLost > 2 || roundTripTime > 150) {
      newQuality = { resolution: 'medium', frameRate: 24 };
    } else {
      newQuality = { resolution: 'high', frameRate: 30 };
    }

    // Only adjust if quality needs to change
    if (newQuality.resolution !== this.currentQualitySettings.resolution) {
      console.log('Auto-adjusting video quality to:', newQuality);
      await this.setVideoQuality(newQuality);
    }
  }

  // Get detailed connection statistics
  async getDetailedConnectionStats(): Promise<ConnectionStats | null> {
    if (!this.peerConnection) return null;
    
    try {
      const stats = await this.peerConnection.getStats();
      const connectionStats: ConnectionStats = {
        bytesReceived: 0,
        bytesSent: 0,
        packetsLost: 0,
        roundTripTime: 0,
        jitter: 0,
        bandwidth: 0
      };

      stats.forEach((report) => {
        if (report.type === 'inbound-rtp' && report.kind === 'video') {
          connectionStats.bytesReceived += report.bytesReceived || 0;
          connectionStats.packetsLost += report.packetsLost || 0;
          connectionStats.jitter = report.jitter || 0;
          
          if (report.frameWidth && report.frameHeight) {
            connectionStats.videoResolution = {
              width: report.frameWidth,
              height: report.frameHeight
            };
          }
          connectionStats.frameRate = report.framesPerSecond || 0;
        }
        
        if (report.type === 'outbound-rtp' && report.kind === 'video') {
          connectionStats.bytesSent += report.bytesSent || 0;
        }
        
        if (report.type === 'candidate-pair' && report.state === 'succeeded') {
          connectionStats.roundTripTime = report.currentRoundTripTime || 0;
          connectionStats.bandwidth = report.availableOutgoingBitrate || 0;
        }
      });

      this.connectionStatsSubject.next(connectionStats);
      return connectionStats;
    } catch (error) {
      console.error('Error getting detailed connection stats:', error);
      return null;
    }
  }

  // Get basic connection statistics (legacy method)
  async getConnectionStats(): Promise<RTCStatsReport | null> {
    if (!this.peerConnection) return null;
    
    try {
      return await this.peerConnection.getStats();
    } catch (error) {
      console.error('Error getting connection stats:', error);
      return null;
    }
  }

  // Connection recovery and fallback
  async attemptReconnection(): Promise<void> {
    if (this.reconnectAttempts >= this.maxReconnectAttempts) {
      this.handleError({
        type: 'connection',
        message: 'Maximum reconnection attempts reached',
        recoverable: false
      });
      return;
    }

    this.reconnectAttempts++;
    console.log(`Attempting reconnection ${this.reconnectAttempts}/${this.maxReconnectAttempts}`);

    try {
      // Close existing connection
      if (this.peerConnection) {
        this.peerConnection.close();
      }

      // Wait before reconnecting
      await new Promise(resolve => setTimeout(resolve, 1000 * this.reconnectAttempts));

      // Reinitialize connection
      await this.initializeConnection();
      
      // Restore media streams
      if (this.localStream) {
        this.localStream.getTracks().forEach(track => {
          this.peerConnection!.addTrack(track, this.localStream!);
        });
      }

      console.log('Reconnection successful');
      this.reconnectAttempts = 0;
      
    } catch (error) {
      console.error('Reconnection failed:', error);
      // Try again after a delay
      setTimeout(() => this.attemptReconnection(), 2000);
    }
  }

  // Reset reconnection counter
  resetReconnectionAttempts(): void {
    this.reconnectAttempts = 0;
  }

  // Close connection with cleanup
  closeConnection(): void {
    // Stop monitoring intervals
    if (this.statsInterval) {
      clearInterval(this.statsInterval);
      this.statsInterval = undefined;
    }
    
    if (this.qualityMonitorInterval) {
      clearInterval(this.qualityMonitorInterval);
      this.qualityMonitorInterval = undefined;
    }

    // Stop screen sharing if active
    if (this.isScreenSharing) {
      this.stopScreenShare();
    }

    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = undefined;
      this.localStreamSubject.next(null);
    }

    // Stop remote stream
    if (this.remoteStream) {
      this.remoteStream.getTracks().forEach(track => track.stop());
      this.remoteStream = undefined;
      this.remoteStreamSubject.next(null);
    }

    // Stop screen share stream
    if (this.screenShareStream) {
      this.screenShareStream.getTracks().forEach(track => track.stop());
      this.screenShareStream = undefined;
    }

    // Close peer connection
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = undefined;
      this.connectionStateSubject.next('closed');
    }

    // Reset state
    this.isScreenSharing = false;
    this.screenShareSubject.next(false);
    this.reconnectAttempts = 0;
  }

  // Check if WebRTC is supported
  isWebRTCSupported(): boolean {
    return !!(navigator.mediaDevices && 
             typeof navigator.mediaDevices.getUserMedia === 'function' && 
             window.RTCPeerConnection);
  }

  // Get available devices
  async getAvailableDevices(): Promise<MediaDeviceInfo[]> {
    try {
      return await navigator.mediaDevices.enumerateDevices();
    } catch (error) {
      console.error('Error getting available devices:', error);
      return [];
    }
  }

  // Switch camera/microphone
  async switchDevice(deviceId: string, kind: 'videoinput' | 'audioinput'): Promise<void> {
    if (!this.localStream || !this.peerConnection) return;

    try {
      const constraints: MediaStreamConstraints = {};
      
      if (kind === 'videoinput') {
        constraints.video = { deviceId: { exact: deviceId } };
      } else {
        constraints.audio = { deviceId: { exact: deviceId } };
      }

      const newStream = await navigator.mediaDevices.getUserMedia(constraints);
      const newTrack = newStream.getTracks()[0];
      
      const sender = this.peerConnection.getSenders().find(s => 
        s.track && s.track.kind === newTrack.kind
      );
      
      if (sender) {
        await sender.replaceTrack(newTrack);
        
        // Replace track in local stream
        const oldTrack = this.localStream.getTracks().find(t => t.kind === newTrack.kind);
        if (oldTrack) {
          oldTrack.stop();
          this.localStream.removeTrack(oldTrack);
        }
        this.localStream.addTrack(newTrack);
        
        this.localStreamSubject.next(this.localStream);
      }
    } catch (error) {
      console.error('Error switching device:', error);
      throw error;
    }
  }

  // Private helper methods
  private getMediaConfigForQuality(quality: VideoQualitySettings): MediaStreamConfig {
    const preset = this.qualityPresets[quality.resolution === 'auto' ? 'medium' : quality.resolution];
    
    return {
      video: {
        ...preset.video,
        frameRate: { ideal: quality.frameRate }
      },
      audio: preset.audio
    };
  }

  private async detectNetworkQuality(): Promise<number> {
    // Simple network quality detection based on connection timing
    const startTime = performance.now();
    
    try {
      // Test with a small image request
      await fetch('data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7');
      const endTime = performance.now();
      const latency = endTime - startTime;
      
      // Return quality score (0-1) based on latency
      if (latency < 50) return 1.0;
      if (latency < 100) return 0.8;
      if (latency < 200) return 0.6;
      if (latency < 400) return 0.4;
      return 0.2;
    } catch {
      return 0.5; // Default to medium quality
    }
  }

  private getOptimalQualityForNetwork(networkQuality: number): VideoQualitySettings {
    if (networkQuality > 0.8) {
      return { resolution: 'high', frameRate: 30 };
    } else if (networkQuality > 0.6) {
      return { resolution: 'medium', frameRate: 24 };
    } else {
      return { resolution: 'low', frameRate: 15 };
    }
  }

  private async optimizeTrackBandwidth(sender: RTCRtpSender, track: MediaStreamTrack): Promise<void> {
    if (!sender.getParameters || track.kind !== 'video') return;

    try {
      const params = sender.getParameters();
      
      if (params.encodings && params.encodings.length > 0) {
        const encoding = params.encodings[0];
        
        // Set bitrate based on quality settings
        switch (this.currentQualitySettings.resolution) {
          case 'low':
            encoding.maxBitrate = 300000; // 300 kbps
            break;
          case 'medium':
            encoding.maxBitrate = 1000000; // 1 Mbps
            break;
          case 'high':
            encoding.maxBitrate = 2500000; // 2.5 Mbps
            break;
        }
        
        encoding.maxFramerate = this.currentQualitySettings.frameRate;
        
        await sender.setParameters(params);
      }
    } catch (error) {
      console.warn('Failed to optimize track bandwidth:', error);
    }
  }

  private startConnectionMonitoring(): void {
    // Monitor connection stats every 5 seconds
    this.statsInterval = setInterval(async () => {
      await this.getDetailedConnectionStats();
    }, 5000);
  }

  private startQualityMonitoring(): void {
    // Auto-adjust quality every 10 seconds if enabled
    if (this.currentQualitySettings.resolution === 'auto') {
      this.qualityMonitorInterval = setInterval(async () => {
        await this.autoAdjustQuality();
      }, 10000);
    }
  }

  private handleError(error: WebRTCError, originalError?: any): void {
    console.error('WebRTC Error:', error, originalError);
    this.errorSubject.next(error);
    
    // Attempt recovery for recoverable errors
    if (error.recoverable && error.type === 'connection') {
      this.attemptReconnection();
    }
  }

  private emitMessage(message: WebRTCMessage): void {
    this.messagesSubject.next(message);
  }

  private setupPeerConnectionHandlers(): void {
    if (!this.peerConnection) return;

    // Handle ICE candidates
    this.peerConnection.onicecandidate = (event) => {
      if (event.candidate) {
        this.iceCandidatesSubject.next(event.candidate);
      }
    };

    // Handle remote stream
    this.peerConnection.ontrack = (event) => {
      this.remoteStream = event.streams[0];
      this.remoteStreamSubject.next(this.remoteStream);
    };

    // Handle connection state changes with recovery logic
    this.peerConnection.onconnectionstatechange = () => {
      if (this.peerConnection) {
        const state = this.peerConnection.connectionState;
        this.connectionStateSubject.next(state);
        
        if (state === 'connected') {
          this.resetReconnectionAttempts();
        } else if (state === 'failed' || state === 'disconnected') {
          this.handleError({
            type: 'connection',
            message: `Connection ${state}`,
            recoverable: true
          });
        }
      }
    };

    // Handle ICE connection state changes
    this.peerConnection.oniceconnectionstatechange = () => {
      if (this.peerConnection) {
        const state = this.peerConnection.iceConnectionState;
        console.log('ICE connection state:', state);
        
        if (state === 'failed') {
          this.handleError({
            type: 'network',
            message: 'ICE connection failed',
            recoverable: true
          });
        }
      }
    };

    // Handle signaling state changes
    this.peerConnection.onsignalingstatechange = () => {
      if (this.peerConnection) {
        console.log('Signaling state:', this.peerConnection.signalingState);
      }
    };

    // Handle data channel if needed
    this.peerConnection.ondatachannel = (event) => {
      console.log('Data channel received:', event.channel.label);
    };
  }

  private emitMediaStateChange(): void {
    const states = this.getMediaStates();
    const message: WebRTCMessage = {
      type: 'media-state',
      data: { ...states, screenSharing: this.isScreenSharing },
      from: 'local',
      to: 'remote'
    };
    this.messagesSubject.next(message);
  }
}