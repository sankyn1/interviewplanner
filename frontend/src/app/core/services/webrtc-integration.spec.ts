import { TestBed } from '@angular/core/testing';
import { WebRTCService, VideoQualitySettings } from './webrtc.service';
import { SocketService } from './socket.service';
import { of, Subject } from 'rxjs';

describe('WebRTC Integration Tests', () => {
  let webrtcService: WebRTCService;
  let socketService: jasmine.SpyObj<SocketService>;
  let mockPeerConnection: jasmine.SpyObj<RTCPeerConnection>;
  let mockMediaStream: jasmine.SpyObj<MediaStream>;

  beforeEach(() => {
    const socketSpy = jasmine.createSpyObj('SocketService', ['emit', 'on', 'connect', 'disconnect']);
    
    // Mock RTCPeerConnection
    mockPeerConnection = jasmine.createSpyObj('RTCPeerConnection', [
      'createOffer',
      'createAnswer',
      'setLocalDescription',
      'setRemoteDescription',
      'addIceCandidate',
      'addTrack',
      'getSenders',
      'getStats',
      'close'
    ], {
      connectionState: 'new',
      signalingState: 'stable',
      iceConnectionState: 'new'
    });

    // Mock MediaStream
    mockMediaStream = jasmine.createSpyObj('MediaStream', [
      'getTracks',
      'getVideoTracks',
      'getAudioTracks',
      'addTrack',
      'removeTrack'
    ]);

    const mockVideoTrack = jasmine.createSpyObj('MediaStreamTrack', ['stop'], {
      kind: 'video',
      enabled: true
    });

    const mockAudioTrack = jasmine.createSpyObj('MediaStreamTrack', ['stop'], {
      kind: 'audio',
      enabled: true
    });

    mockMediaStream.getTracks.and.returnValue([mockVideoTrack, mockAudioTrack]);
    mockMediaStream.getVideoTracks.and.returnValue([mockVideoTrack]);
    mockMediaStream.getAudioTracks.and.returnValue([mockAudioTrack]);

    // Mock global objects
    (global as any).RTCPeerConnection = jasmine.createSpy('RTCPeerConnection').and.returnValue(mockPeerConnection);
    (global as any).navigator = {
      mediaDevices: {
        getUserMedia: jasmine.createSpy('getUserMedia').and.returnValue(Promise.resolve(mockMediaStream)),
        getDisplayMedia: jasmine.createSpy('getDisplayMedia').and.returnValue(Promise.resolve(mockMediaStream)),
        enumerateDevices: jasmine.createSpy('enumerateDevices').and.returnValue(Promise.resolve([
          { deviceId: 'camera1', kind: 'videoinput', label: 'Camera 1' },
          { deviceId: 'camera2', kind: 'videoinput', label: 'Camera 2' },
          { deviceId: 'mic1', kind: 'audioinput', label: 'Microphone 1' },
          { deviceId: 'mic2', kind: 'audioinput', label: 'Microphone 2' }
        ]))
      }
    };
    (global as any).performance = { now: () => Date.now() };
    (global as any).fetch = jasmine.createSpy('fetch').and.returnValue(Promise.resolve());

    TestBed.configureTestingModule({
      providers: [
        { provide: SocketService, useValue: socketSpy }
      ]
    });

    webrtcService = TestBed.inject(WebRTCService);
    socketService = TestBed.inject(SocketService) as jasmine.SpyObj<SocketService>;
  });

  afterEach(() => {
    webrtcService.closeConnection();
  });

  describe('Complete Video Call Setup', () => {
    it('should establish a complete peer-to-peer connection', async () => {
      // Setup mock responses
      const mockOffer = { type: 'offer', sdp: 'mock-offer-sdp' } as RTCSessionDescriptionInit;
      const mockAnswer = { type: 'answer', sdp: 'mock-answer-sdp' } as RTCSessionDescriptionInit;
      
      mockPeerConnection.createOffer.and.returnValue(Promise.resolve(mockOffer));
      mockPeerConnection.createAnswer.and.returnValue(Promise.resolve(mockAnswer));
      mockPeerConnection.setLocalDescription.and.returnValue(Promise.resolve());
      mockPeerConnection.setRemoteDescription.and.returnValue(Promise.resolve());

      // Initialize connection
      await webrtcService.initializeConnection();
      
      // Get user media
      const localStream = await webrtcService.getUserMedia();
      expect(localStream).toBe(mockMediaStream);
      
      // Create offer (initiator side)
      const offer = await webrtcService.createOffer();
      expect(offer).toBe(mockOffer);
      
      // Create answer (receiver side)
      const answer = await webrtcService.createAnswer(mockOffer);
      expect(answer).toBe(mockAnswer);
      
      // Set remote answer (initiator side)
      await webrtcService.setRemoteAnswer(mockAnswer);
      
      // Verify all steps completed
      expect(mockPeerConnection.createOffer).toHaveBeenCalled();
      expect(mockPeerConnection.createAnswer).toHaveBeenCalled();
      expect(mockPeerConnection.setLocalDescription).toHaveBeenCalledTimes(2);
      expect(mockPeerConnection.setRemoteDescription).toHaveBeenCalledTimes(2);
    });

    it('should handle ICE candidate exchange', async () => {
      const mockCandidate = { candidate: 'mock-candidate', sdpMid: '0', sdpMLineIndex: 0 } as RTCIceCandidateInit;
      let receivedCandidate: RTCIceCandidate | null = null;

      // Subscribe to ICE candidates
      webrtcService.iceCandidates$.subscribe(candidate => {
        receivedCandidate = candidate;
      });

      await webrtcService.initializeConnection();

      // Simulate ICE candidate generation
      const iceEvent = { candidate: mockCandidate } as any;
      if (mockPeerConnection.onicecandidate) {
        mockPeerConnection.onicecandidate(iceEvent);
      }

      // Add received ICE candidate
      mockPeerConnection.addIceCandidate.and.returnValue(Promise.resolve());
      await webrtcService.addIceCandidate(mockCandidate);

      expect(receivedCandidate).toBe(mockCandidate);
      expect(mockPeerConnection.addIceCandidate).toHaveBeenCalledWith(mockCandidate);
    });
  });

  describe('Video Quality Adaptation', () => {
    beforeEach(async () => {
      await webrtcService.initializeConnection();
      await webrtcService.getUserMedia();
    });

    it('should adapt video quality based on network conditions', async () => {
      // Mock poor network conditions
      const mockStats = new Map();
      mockStats.set('candidate-pair', {
        type: 'candidate-pair',
        state: 'succeeded',
        availableOutgoingBitrate: 200000, // Low bandwidth
        currentRoundTripTime: 500 // High RTT
      });
      mockStats.set('inbound-rtp', {
        type: 'inbound-rtp',
        kind: 'video',
        packetsLost: 10 // High packet loss
      });

      mockPeerConnection.getStats.and.returnValue(Promise.resolve(mockStats));

      // Mock sender for quality adjustment
      const mockSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack', 'getParameters', 'setParameters']);
      mockSender.getParameters.and.returnValue({ encodings: [{}] });
      mockSender.setParameters.and.returnValue(Promise.resolve());
      mockSender.replaceTrack.and.returnValue(Promise.resolve());
      mockPeerConnection.getSenders.and.returnValue([mockSender]);

      // Trigger auto quality adjustment
      await webrtcService.autoAdjustQuality();

      // Should have attempted to get new media with lower quality
      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
    });

    it('should manually set video quality', async () => {
      const lowQuality: VideoQualitySettings = { resolution: 'low', frameRate: 15 };
      
      const mockSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack', 'getParameters', 'setParameters']);
      mockSender.getParameters.and.returnValue({ encodings: [{ maxBitrate: 1000000 }] });
      mockSender.setParameters.and.returnValue(Promise.resolve());
      mockSender.replaceTrack.and.returnValue(Promise.resolve());
      mockPeerConnection.getSenders.and.returnValue([mockSender]);

      await webrtcService.setVideoQuality(lowQuality);

      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
      expect(mockSender.replaceTrack).toHaveBeenCalled();
    });
  });

  describe('Screen Sharing Integration', () => {
    beforeEach(async () => {
      await webrtcService.initializeConnection();
      await webrtcService.getUserMedia();
    });

    it('should seamlessly switch between camera and screen sharing', async () => {
      // Setup screen sharing mock
      const mockScreenStream = jasmine.createSpyObj('MediaStream', ['getVideoTracks', 'getAudioTracks']);
      const mockScreenVideoTrack = jasmine.createSpyObj('MediaStreamTrack', [], { 
        kind: 'video', 
        onended: null 
      });
      const mockScreenAudioTrack = jasmine.createSpyObj('MediaStreamTrack', [], { kind: 'audio' });
      
      mockScreenStream.getVideoTracks.and.returnValue([mockScreenVideoTrack]);
      mockScreenStream.getAudioTracks.and.returnValue([mockScreenAudioTrack]);
      (navigator.mediaDevices.getDisplayMedia as jasmine.Spy).and.returnValue(Promise.resolve(mockScreenStream));

      const mockSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack'], { track: { kind: 'video' } });
      mockSender.replaceTrack.and.returnValue(Promise.resolve());
      mockPeerConnection.getSenders.and.returnValue([mockSender]);

      // Start screen sharing
      const screenStream = await webrtcService.startScreenShare(true);
      expect(screenStream).toBe(mockScreenStream);
      expect(mockSender.replaceTrack).toHaveBeenCalledWith(mockScreenVideoTrack);

      // Stop screen sharing (should restore camera)
      await webrtcService.stopScreenShare();
      expect(mockSender.replaceTrack).toHaveBeenCalledTimes(2); // Start and stop
    });

    it('should handle screen sharing end event automatically', async () => {
      const mockScreenStream = jasmine.createSpyObj('MediaStream', ['getVideoTracks', 'getTracks']);
      const mockScreenTrack = jasmine.createSpyObj('MediaStreamTrack', ['stop'], { 
        kind: 'video', 
        onended: null 
      });
      
      mockScreenStream.getVideoTracks.and.returnValue([mockScreenTrack]);
      mockScreenStream.getTracks.and.returnValue([mockScreenTrack]);
      (navigator.mediaDevices.getDisplayMedia as jasmine.Spy).and.returnValue(Promise.resolve(mockScreenStream));

      const mockSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack'], { track: { kind: 'video' } });
      mockSender.replaceTrack.and.returnValue(Promise.resolve());
      mockPeerConnection.getSenders.and.returnValue([mockSender]);

      await webrtcService.startScreenShare();

      // Simulate user ending screen share from browser UI
      if (mockScreenTrack.onended) {
        mockScreenTrack.onended();
      }

      // Should automatically restore camera
      expect(mockSender.replaceTrack).toHaveBeenCalledTimes(2);
    });
  });

  describe('Connection Recovery Scenarios', () => {
    beforeEach(async () => {
      await webrtcService.initializeConnection();
      await webrtcService.getUserMedia();
    });

    it('should recover from ICE connection failure', async () => {
      let errorEmitted = false;
      
      webrtcService.errors$.subscribe(error => {
        if (error.type === 'network') {
          errorEmitted = true;
        }
      });

      // Simulate ICE connection failure
      Object.defineProperty(mockPeerConnection, 'iceConnectionState', {
        value: 'failed',
        writable: true
      });

      if (mockPeerConnection.oniceconnectionstatechange) {
        mockPeerConnection.oniceconnectionstatechange(new Event('iceconnectionstatechange'));
      }

      expect(errorEmitted).toBe(true);
    });

    it('should attempt reconnection with exponential backoff', async () => {
      spyOn(webrtcService, 'initializeConnection').and.returnValue(Promise.resolve());
      spyOn(global, 'setTimeout').and.callFake((callback: Function) => {
        callback();
        return 1 as any;
      });

      // First reconnection attempt
      await webrtcService.attemptReconnection();
      expect(webrtcService.initializeConnection).toHaveBeenCalledTimes(1);

      // Second reconnection attempt (should have longer delay)
      await webrtcService.attemptReconnection();
      expect(webrtcService.initializeConnection).toHaveBeenCalledTimes(2);
    });

    it('should stop reconnection attempts after maximum retries', async () => {
      let maxRetriesErrorEmitted = false;
      
      webrtcService.errors$.subscribe(error => {
        if (error.message.includes('Maximum reconnection attempts')) {
          maxRetriesErrorEmitted = true;
        }
      });

      // Simulate multiple failed reconnection attempts
      for (let i = 0; i < 4; i++) {
        await webrtcService.attemptReconnection();
      }

      expect(maxRetriesErrorEmitted).toBe(true);
    });
  });

  describe('Device Management Integration', () => {
    beforeEach(async () => {
      await webrtcService.initializeConnection();
      await webrtcService.getUserMedia();
    });

    it('should enumerate and switch between available devices', async () => {
      // Get available devices
      const devices = await webrtcService.getAvailableDevices();
      expect(devices.length).toBe(4); // 2 cameras + 2 microphones

      // Switch to second camera
      const mockSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack'], { track: { kind: 'video' } });
      mockSender.replaceTrack.and.returnValue(Promise.resolve());
      mockPeerConnection.getSenders.and.returnValue([mockSender]);

      await webrtcService.switchDevice('camera2', 'videoinput');
      
      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
        video: { deviceId: { exact: 'camera2' } }
      });
      expect(mockSender.replaceTrack).toHaveBeenCalled();
    });

    it('should handle device switching errors gracefully', async () => {
      (navigator.mediaDevices.getUserMedia as jasmine.Spy).and.returnValue(
        Promise.reject(new Error('Device not found'))
      );

      try {
        await webrtcService.switchDevice('invalid-device', 'videoinput');
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.message).toBe('Device not found');
      }
    });
  });

  describe('Statistics and Monitoring', () => {
    beforeEach(async () => {
      await webrtcService.initializeConnection();
      await webrtcService.getUserMedia();
    });

    it('should continuously monitor connection statistics', (done) => {
      const mockStats = new Map();
      mockStats.set('inbound-rtp', {
        type: 'inbound-rtp',
        kind: 'video',
        bytesReceived: 1000,
        packetsLost: 2,
        jitter: 0.05,
        frameWidth: 1280,
        frameHeight: 720,
        framesPerSecond: 30
      });
      mockStats.set('outbound-rtp', {
        type: 'outbound-rtp',
        kind: 'video',
        bytesSent: 2000
      });
      mockStats.set('candidate-pair', {
        type: 'candidate-pair',
        state: 'succeeded',
        currentRoundTripTime: 0.1,
        availableOutgoingBitrate: 1500000
      });

      mockPeerConnection.getStats.and.returnValue(Promise.resolve(mockStats));

      webrtcService.connectionStats$.subscribe(stats => {
        if (stats) {
          expect(stats.bytesReceived).toBe(1000);
          expect(stats.bytesSent).toBe(2000);
          expect(stats.packetsLost).toBe(2);
          expect(stats.roundTripTime).toBe(0.1);
          expect(stats.bandwidth).toBe(1500000);
          expect(stats.videoResolution).toEqual({ width: 1280, height: 720 });
          expect(stats.frameRate).toBe(30);
          done();
        }
      });

      // Trigger stats collection
      webrtcService.getDetailedConnectionStats();
    });

    it('should detect network quality changes', async () => {
      // Mock network quality detection
      (global.fetch as jasmine.Spy).and.returnValue(
        new Promise(resolve => {
          setTimeout(() => resolve({}), 100); // 100ms latency
        })
      );

      await webrtcService.initializeWithAutoQuality();
      
      // Should have detected medium quality network
      const currentQuality = webrtcService.getCurrentVideoQuality();
      expect(currentQuality.resolution).toBeDefined();
    });
  });

  describe('Error Handling and Recovery', () => {
    it('should handle getUserMedia permission denied', async () => {
      (navigator.mediaDevices.getUserMedia as jasmine.Spy).and.returnValue(
        Promise.reject(new Error('Permission denied'))
      );

      let errorEmitted = false;
      webrtcService.errors$.subscribe(error => {
        if (error.type === 'media') {
          errorEmitted = true;
        }
      });

      try {
        await webrtcService.getUserMedia();
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.message).toBe('Permission denied');
        expect(errorEmitted).toBe(true);
      }
    });

    it('should handle screen sharing permission denied', async () => {
      (navigator.mediaDevices.getDisplayMedia as jasmine.Spy).and.returnValue(
        Promise.reject(new Error('Permission denied'))
      );

      await webrtcService.initializeConnection();
      await webrtcService.getUserMedia();

      let errorEmitted = false;
      webrtcService.errors$.subscribe(error => {
        if (error.type === 'media') {
          errorEmitted = true;
        }
      });

      try {
        await webrtcService.startScreenShare();
        fail('Should have thrown an error');
      } catch (error) {
        expect(error.message).toBe('Permission denied');
        expect(errorEmitted).toBe(true);
      }
    });

    it('should handle connection state transitions', async () => {
      const connectionStates: RTCPeerConnectionState[] = [];
      
      webrtcService.connectionState$.subscribe(state => {
        connectionStates.push(state);
      });

      await webrtcService.initializeConnection();

      // Simulate connection state changes
      const states: RTCPeerConnectionState[] = ['connecting', 'connected', 'disconnected', 'failed'];
      
      states.forEach(state => {
        Object.defineProperty(mockPeerConnection, 'connectionState', {
          value: state,
          writable: true
        });
        
        if (mockPeerConnection.onconnectionstatechange) {
          mockPeerConnection.onconnectionstatechange(new Event('connectionstatechange'));
        }
      });

      expect(connectionStates).toContain('connecting');
      expect(connectionStates).toContain('connected');
      expect(connectionStates).toContain('disconnected');
      expect(connectionStates).toContain('failed');
    });
  });

  describe('Complete Cleanup', () => {
    it('should properly cleanup all resources', async () => {
      await webrtcService.initializeConnection();
      await webrtcService.getUserMedia();
      
      // Start screen sharing
      const mockScreenStream = jasmine.createSpyObj('MediaStream', ['getVideoTracks', 'getTracks']);
      const mockScreenTrack = jasmine.createSpyObj('MediaStreamTrack', ['stop']);
      mockScreenStream.getVideoTracks.and.returnValue([mockScreenTrack]);
      mockScreenStream.getTracks.and.returnValue([mockScreenTrack]);
      (navigator.mediaDevices.getDisplayMedia as jasmine.Spy).and.returnValue(Promise.resolve(mockScreenStream));
      
      const mockSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack'], { track: { kind: 'video' } });
      mockSender.replaceTrack.and.returnValue(Promise.resolve());
      mockPeerConnection.getSenders.and.returnValue([mockSender]);
      
      await webrtcService.startScreenShare();

      // Close connection
      webrtcService.closeConnection();

      // Verify cleanup
      expect(mockPeerConnection.close).toHaveBeenCalled();
      expect(mockScreenTrack.stop).toHaveBeenCalled();
      
      // Verify observables emit null/closed states
      webrtcService.localStream$.subscribe(stream => {
        expect(stream).toBeNull();
      });
      
      webrtcService.connectionState$.subscribe(state => {
        expect(state).toBe('closed');
      });
    });
  });
});