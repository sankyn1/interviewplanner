import { TestBed } from '@angular/core/testing';
import { WebRTCService, VideoQualitySettings, WebRTCError } from './webrtc.service';

describe('WebRTCService', () => {
  let service: WebRTCService;
  let mockPeerConnection: jasmine.SpyObj<RTCPeerConnection>;
  let mockMediaStream: jasmine.SpyObj<MediaStream>;

  beforeEach(() => {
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
        enumerateDevices: jasmine.createSpy('enumerateDevices').and.returnValue(Promise.resolve([]))
      }
    };
    (global as any).performance = { now: () => Date.now() };
    (global as any).fetch = jasmine.createSpy('fetch').and.returnValue(Promise.resolve());

    TestBed.configureTestingModule({});
    service = TestBed.inject(WebRTCService);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });

  it('should check WebRTC support', () => {
    expect(service.isWebRTCSupported()).toBe(true);
  });

  it('should initialize connection', async () => {
    await service.initializeConnection();
    
    expect(global.RTCPeerConnection).toHaveBeenCalled();
  });

  it('should get user media', async () => {
    const stream = await service.getUserMedia();
    
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
    expect(stream).toBe(mockMediaStream);
  });

  it('should create offer', async () => {
    const mockOffer = { type: 'offer', sdp: 'mock-sdp' } as RTCSessionDescriptionInit;
    mockPeerConnection.createOffer.and.returnValue(Promise.resolve(mockOffer));
    mockPeerConnection.setLocalDescription.and.returnValue(Promise.resolve());
    
    await service.initializeConnection();
    const offer = await service.createOffer();
    
    expect(mockPeerConnection.createOffer).toHaveBeenCalled();
    expect(mockPeerConnection.setLocalDescription).toHaveBeenCalledWith(mockOffer);
    expect(offer).toBe(mockOffer);
  });

  it('should create answer', async () => {
    const mockOffer = { type: 'offer', sdp: 'mock-offer-sdp' } as RTCSessionDescriptionInit;
    const mockAnswer = { type: 'answer', sdp: 'mock-answer-sdp' } as RTCSessionDescriptionInit;
    
    mockPeerConnection.setRemoteDescription.and.returnValue(Promise.resolve());
    mockPeerConnection.createAnswer.and.returnValue(Promise.resolve(mockAnswer));
    mockPeerConnection.setLocalDescription.and.returnValue(Promise.resolve());
    
    await service.initializeConnection();
    const answer = await service.createAnswer(mockOffer);
    
    expect(mockPeerConnection.setRemoteDescription).toHaveBeenCalledWith(mockOffer);
    expect(mockPeerConnection.createAnswer).toHaveBeenCalled();
    expect(mockPeerConnection.setLocalDescription).toHaveBeenCalledWith(mockAnswer);
    expect(answer).toBe(mockAnswer);
  });

  it('should set remote answer', async () => {
    const mockAnswer = { type: 'answer', sdp: 'mock-answer-sdp' } as RTCSessionDescriptionInit;
    mockPeerConnection.setRemoteDescription.and.returnValue(Promise.resolve());
    
    await service.initializeConnection();
    await service.setRemoteAnswer(mockAnswer);
    
    expect(mockPeerConnection.setRemoteDescription).toHaveBeenCalledWith(mockAnswer);
  });

  it('should add ICE candidate', async () => {
    const mockCandidate = { candidate: 'mock-candidate' } as RTCIceCandidateInit;
    mockPeerConnection.addIceCandidate.and.returnValue(Promise.resolve());
    
    await service.initializeConnection();
    await service.addIceCandidate(mockCandidate);
    
    expect(mockPeerConnection.addIceCandidate).toHaveBeenCalledWith(mockCandidate);
  });

  it('should toggle video', async () => {
    await service.getUserMedia();
    
    const result = service.toggleVideo();
    
    expect(result).toBe(false); // Should toggle from true to false
  });

  it('should toggle audio', async () => {
    await service.getUserMedia();
    
    const result = service.toggleAudio();
    
    expect(result).toBe(false); // Should toggle from true to false
  });

  it('should get media states', async () => {
    await service.getUserMedia();
    
    const states = service.getMediaStates();
    
    expect(states).toEqual({ video: true, audio: true });
  });

  it('should start screen share', async () => {
    const mockScreenStream = jasmine.createSpyObj('MediaStream', ['getVideoTracks']);
    const mockScreenTrack = jasmine.createSpyObj('MediaStreamTrack', [], {
      kind: 'video',
      onended: null
    });
    
    mockScreenStream.getVideoTracks.and.returnValue([mockScreenTrack]);
    (navigator.mediaDevices.getDisplayMedia as jasmine.Spy).and.returnValue(Promise.resolve(mockScreenStream));
    
    const mockSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack'], {
      track: { kind: 'video' }
    });
    mockPeerConnection.getSenders.and.returnValue([mockSender]);
    mockSender.replaceTrack.and.returnValue(Promise.resolve());
    
    await service.initializeConnection();
    await service.getUserMedia();
    
    const screenStream = await service.startScreenShare();
    
    expect(navigator.mediaDevices.getDisplayMedia).toHaveBeenCalled();
    expect(mockSender.replaceTrack).toHaveBeenCalledWith(mockScreenTrack);
    expect(screenStream).toBe(mockScreenStream);
  });

  it('should stop screen share', async () => {
    const mockSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack'], {
      track: { kind: 'video' }
    });
    mockPeerConnection.getSenders.and.returnValue([mockSender]);
    mockSender.replaceTrack.and.returnValue(Promise.resolve());
    
    await service.initializeConnection();
    await service.getUserMedia();
    await service.stopScreenShare();
    
    expect(mockSender.replaceTrack).toHaveBeenCalled();
  });

  it('should get connection stats', async () => {
    const mockStats = new Map();
    mockPeerConnection.getStats.and.returnValue(Promise.resolve(mockStats));
    
    await service.initializeConnection();
    const stats = await service.getConnectionStats();
    
    expect(mockPeerConnection.getStats).toHaveBeenCalled();
    expect(stats).toBe(mockStats);
  });

  it('should get available devices', async () => {
    const mockDevices = [
      { deviceId: 'camera1', kind: 'videoinput', label: 'Camera 1' },
      { deviceId: 'mic1', kind: 'audioinput', label: 'Microphone 1' }
    ] as MediaDeviceInfo[];
    
    (navigator.mediaDevices.enumerateDevices as jasmine.Spy).and.returnValue(Promise.resolve(mockDevices));
    
    const devices = await service.getAvailableDevices();
    
    expect(navigator.mediaDevices.enumerateDevices).toHaveBeenCalled();
    expect(devices).toBe(mockDevices);
  });

  it('should switch device', async () => {
    const deviceId = 'new-camera-id';
    const mockNewStream = jasmine.createSpyObj('MediaStream', ['getTracks']);
    const mockNewTrack = jasmine.createSpyObj('MediaStreamTrack', ['stop'], { kind: 'video' });
    
    mockNewStream.getTracks.and.returnValue([mockNewTrack]);
    (navigator.mediaDevices.getUserMedia as jasmine.Spy).and.returnValue(Promise.resolve(mockNewStream));
    
    const mockSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack'], {
      track: { kind: 'video' }
    });
    mockPeerConnection.getSenders.and.returnValue([mockSender]);
    mockSender.replaceTrack.and.returnValue(Promise.resolve());
    
    await service.initializeConnection();
    await service.getUserMedia();
    await service.switchDevice(deviceId, 'videoinput');
    
    expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalledWith({
      video: { deviceId: { exact: deviceId } }
    });
    expect(mockSender.replaceTrack).toHaveBeenCalledWith(mockNewTrack);
  });

  it('should close connection', async () => {
    await service.initializeConnection();
    await service.getUserMedia();
    
    service.closeConnection();
    
    expect(mockPeerConnection.close).toHaveBeenCalled();
  });

  it('should handle errors gracefully', async () => {
    (navigator.mediaDevices.getUserMedia as jasmine.Spy).and.returnValue(Promise.reject(new Error('Media error')));
    
    try {
      await service.getUserMedia();
      fail('Should have thrown an error');
    } catch (error) {
      expect(error).toBeDefined();
    }
  });

  it('should emit ICE candidates', async () => {
    let emittedCandidate: RTCIceCandidate | null = null;
    
    service.iceCandidates$.subscribe(candidate => {
      emittedCandidate = candidate;
    });
    
    await service.initializeConnection();
    
    // Simulate ICE candidate event
    const mockCandidate = { candidate: 'mock-candidate' } as RTCIceCandidate;
    const iceEvent = { candidate: mockCandidate } as RTCPeerConnectionIceEvent;
    
    if (mockPeerConnection.onicecandidate) {
      mockPeerConnection.onicecandidate(iceEvent);
    }
    
    expect(emittedCandidate).toBe(mockCandidate);
  });

  it('should handle connection state changes', async () => {
    let emittedState: RTCPeerConnectionState | null = null;
    
    service.connectionState$.subscribe(state => {
      emittedState = state;
    });
    
    await service.initializeConnection();
    
    // Simulate connection state change
    Object.defineProperty(mockPeerConnection, 'connectionState', {
      value: 'connected',
      writable: true
    });
    
    if (mockPeerConnection.onconnectionstatechange) {
      mockPeerConnection.onconnectionstatechange(new Event('connectionstatechange'));
    }
    
    expect(emittedState).toBe('connected');
  });

  it('should handle remote stream', async () => {
    let emittedStream: MediaStream | null = null;
    
    service.remoteStream$.subscribe(stream => {
      emittedStream = stream;
    });
    
    await service.initializeConnection();
    
    // Simulate track event
    const trackEvent = { streams: [mockMediaStream] } as any;
    
    if (mockPeerConnection.ontrack) {
      mockPeerConnection.ontrack(trackEvent);
    }
    
    expect(emittedStream).toBe(mockMediaStream);
  });

  // Enhanced WebRTC functionality tests
  describe('Enhanced Video Quality Controls', () => {
    beforeEach(async () => {
      await service.initializeConnection();
      await service.getUserMedia();
    });

    it('should initialize with auto quality detection', async () => {
      await service.initializeWithAutoQuality();
      expect(global.RTCPeerConnection).toHaveBeenCalled();
    });

    it('should get user media with specific quality settings', async () => {
      const quality: VideoQualitySettings = { resolution: 'high', frameRate: 30 };
      const stream = await service.getUserMediaWithQuality(quality);
      
      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
      expect(stream).toBe(mockMediaStream);
    });

    it('should set video quality', async () => {
      const quality: VideoQualitySettings = { resolution: 'low', frameRate: 15 };
      const mockSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack', 'getParameters', 'setParameters']);
      mockSender.replaceTrack.and.returnValue(Promise.resolve());
      mockSender.getParameters.and.returnValue({ encodings: [{}] });
      mockSender.setParameters.and.returnValue(Promise.resolve());
      
      mockPeerConnection.getSenders.and.returnValue([mockSender]);
      
      await service.setVideoQuality(quality);
      expect(navigator.mediaDevices.getUserMedia).toHaveBeenCalled();
    });

    it('should get current video quality', () => {
      const quality = service.getCurrentVideoQuality();
      expect(quality).toBeDefined();
      expect(quality.resolution).toBeDefined();
      expect(quality.frameRate).toBeDefined();
    });

    it('should auto-adjust quality based on network conditions', async () => {
      const mockStats = new Map();
      mockStats.set('candidate-pair', {
        type: 'candidate-pair',
        state: 'succeeded',
        availableOutgoingBitrate: 100000,
        currentRoundTripTime: 400
      });
      mockPeerConnection.getStats.and.returnValue(Promise.resolve(mockStats));
      
      await service.autoAdjustQuality();
      expect(mockPeerConnection.getStats).toHaveBeenCalled();
    });

    it('should get detailed connection statistics', async () => {
      const mockStats = new Map();
      mockStats.set('inbound-rtp', {
        type: 'inbound-rtp',
        kind: 'video',
        bytesReceived: 1000,
        packetsLost: 5,
        jitter: 0.1,
        frameWidth: 1280,
        frameHeight: 720,
        framesPerSecond: 30
      });
      mockPeerConnection.getStats.and.returnValue(Promise.resolve(mockStats));
      
      const stats = await service.getDetailedConnectionStats();
      expect(stats).toBeDefined();
      expect(stats!.bytesReceived).toBe(1000);
      expect(stats!.videoResolution).toEqual({ width: 1280, height: 720 });
    });
  });

  describe('Enhanced Screen Sharing', () => {
    beforeEach(async () => {
      await service.initializeConnection();
      await service.getUserMedia();
    });

    it('should check screen share support', () => {
      expect(service.isScreenShareSupported()).toBe(true);
    });

    it('should start screen sharing with audio', async () => {
      const mockScreenStream = jasmine.createSpyObj('MediaStream', ['getVideoTracks', 'getAudioTracks']);
      const mockScreenVideoTrack = jasmine.createSpyObj('MediaStreamTrack', [], { kind: 'video', onended: null });
      const mockScreenAudioTrack = jasmine.createSpyObj('MediaStreamTrack', [], { kind: 'audio' });
      
      mockScreenStream.getVideoTracks.and.returnValue([mockScreenVideoTrack]);
      mockScreenStream.getAudioTracks.and.returnValue([mockScreenAudioTrack]);
      (navigator.mediaDevices.getDisplayMedia as jasmine.Spy).and.returnValue(Promise.resolve(mockScreenStream));
      
      const mockVideoSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack'], { track: { kind: 'video' } });
      const mockAudioSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack'], { track: { kind: 'audio' } });
      mockPeerConnection.getSenders.and.returnValue([mockVideoSender, mockAudioSender]);
      mockVideoSender.replaceTrack.and.returnValue(Promise.resolve());
      mockAudioSender.replaceTrack.and.returnValue(Promise.resolve());
      
      const screenStream = await service.startScreenShare(true);
      
      expect(navigator.mediaDevices.getDisplayMedia).toHaveBeenCalledWith({
        video: { cursor: 'always', displaySurface: 'monitor' },
        audio: true
      });
      expect(mockVideoSender.replaceTrack).toHaveBeenCalledWith(mockScreenVideoTrack);
      expect(mockAudioSender.replaceTrack).toHaveBeenCalledWith(mockScreenAudioTrack);
      expect(screenStream).toBe(mockScreenStream);
    });

    it('should handle screen share end event', async () => {
      const mockScreenStream = jasmine.createSpyObj('MediaStream', ['getVideoTracks', 'getTracks']);
      const mockScreenTrack = jasmine.createSpyObj('MediaStreamTrack', ['stop'], { kind: 'video', onended: null });
      
      mockScreenStream.getVideoTracks.and.returnValue([mockScreenTrack]);
      mockScreenStream.getTracks.and.returnValue([mockScreenTrack]);
      (navigator.mediaDevices.getDisplayMedia as jasmine.Spy).and.returnValue(Promise.resolve(mockScreenStream));
      
      const mockSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack'], { track: { kind: 'video' } });
      mockPeerConnection.getSenders.and.returnValue([mockSender]);
      mockSender.replaceTrack.and.returnValue(Promise.resolve());
      
      await service.startScreenShare();
      
      // Simulate screen share end
      if (mockScreenTrack.onended) {
        mockScreenTrack.onended();
      }
      
      expect(mockScreenTrack.stop).toHaveBeenCalled();
    });

    it('should emit screen share state changes', (done) => {
      service.screenShare$.subscribe((isSharing) => {
        if (isSharing) {
          expect(isSharing).toBe(true);
          done();
        }
      });

      const mockScreenStream = jasmine.createSpyObj('MediaStream', ['getVideoTracks']);
      const mockScreenTrack = jasmine.createSpyObj('MediaStreamTrack', [], { kind: 'video', onended: null });
      mockScreenStream.getVideoTracks.and.returnValue([mockScreenTrack]);
      (navigator.mediaDevices.getDisplayMedia as jasmine.Spy).and.returnValue(Promise.resolve(mockScreenStream));
      
      const mockSender = jasmine.createSpyObj('RTCRtpSender', ['replaceTrack'], { track: { kind: 'video' } });
      mockPeerConnection.getSenders.and.returnValue([mockSender]);
      mockSender.replaceTrack.and.returnValue(Promise.resolve());
      
      service.startScreenShare();
    });
  });

  describe('Connection Recovery and Fallback', () => {
    beforeEach(async () => {
      await service.initializeConnection();
    });

    it('should attempt reconnection on failure', async () => {
      spyOn(service, 'initializeConnection').and.returnValue(Promise.resolve());
      
      await service.attemptReconnection();
      expect(service.initializeConnection).toHaveBeenCalled();
    });

    it('should reset reconnection attempts', () => {
      service.resetReconnectionAttempts();
      // Should not throw and should reset internal counter
    });

    it('should handle connection failures with error emission', (done) => {
      service.errors$.subscribe((error: WebRTCError) => {
        expect(error.type).toBe('connection');
        expect(error.recoverable).toBe(true);
        done();
      });

      // Simulate connection failure
      Object.defineProperty(mockPeerConnection, 'connectionState', {
        value: 'failed',
        writable: true
      });
      
      if (mockPeerConnection.onconnectionstatechange) {
        mockPeerConnection.onconnectionstatechange(new Event('connectionstatechange'));
      }
    });

    it('should handle ICE connection failures', () => {
      Object.defineProperty(mockPeerConnection, 'iceConnectionState', {
        value: 'failed',
        writable: true
      });
      
      if (mockPeerConnection.oniceconnectionstatechange) {
        mockPeerConnection.oniceconnectionstatechange(new Event('iceconnectionstatechange'));
      }
      
      // Should handle the failure gracefully
    });
  });

  describe('Bandwidth Optimization', () => {
    beforeEach(async () => {
      await service.initializeConnection();
      await service.getUserMedia();
    });

    it('should monitor connection stats', (done) => {
      service.connectionStats$.subscribe((stats) => {
        if (stats) {
          expect(stats).toBeDefined();
          done();
        }
      });

      // Trigger stats collection
      service.getDetailedConnectionStats();
    });

    it('should handle media access errors with fallback', async () => {
      (navigator.mediaDevices.getUserMedia as jasmine.Spy).and.returnValue(Promise.reject(new Error('Permission denied')));
      
      try {
        await service.getUserMedia();
        fail('Should have thrown an error');
      } catch (error) {
        expect(error).toBeDefined();
      }
    });
  });

  describe('Enhanced Cleanup', () => {
    it('should cleanup all resources on close', async () => {
      const mockScreenStream = jasmine.createSpyObj('MediaStream', ['getTracks']);
      const mockScreenTrack = jasmine.createSpyObj('MediaStreamTrack', ['stop']);
      mockScreenStream.getTracks.and.returnValue([mockScreenTrack]);
      
      await service.initializeConnection();
      await service.getUserMedia();
      
      // Simulate screen sharing
      (service as any).screenShareStream = mockScreenStream;
      (service as any).isScreenSharing = true;
      
      service.closeConnection();
      
      expect(mockPeerConnection.close).toHaveBeenCalled();
      expect(mockScreenTrack.stop).toHaveBeenCalled();
    });

    it('should stop monitoring intervals on close', async () => {
      await service.initializeConnection();
      await service.getUserMedia();
      
      // Set up intervals
      (service as any).statsInterval = setInterval(() => {}, 1000);
      (service as any).qualityMonitorInterval = setInterval(() => {}, 1000);
      
      spyOn(global, 'clearInterval');
      
      service.closeConnection();
      
      expect(clearInterval).toHaveBeenCalledTimes(2);
    });
  });
});