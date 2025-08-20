import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, BehaviorSubject } from 'rxjs';

import { VideoCallComponent } from './video-call.component';
import { WebRTCService } from '../../../../core/services/webrtc.service';
import { InterviewService } from '../../../../core/services/interview.service';

describe('VideoCallComponent', () => {
  let component: VideoCallComponent;
  let fixture: ComponentFixture<VideoCallComponent>;
  let mockWebRTCService: jasmine.SpyObj<WebRTCService>;
  let mockInterviewService: jasmine.SpyObj<InterviewService>;

  const mockMediaStream = {
    getTracks: () => [
      { kind: 'video', enabled: true, stop: jasmine.createSpy() },
      { kind: 'audio', enabled: true, stop: jasmine.createSpy() }
    ]
  } as any;

  beforeEach(async () => {
    const webrtcSpy = jasmine.createSpyObj('WebRTCService', [
      'isWebRTCSupported',
      'initializeConnection',
      'getUserMedia',
      'toggleAudio',
      'toggleVideo',
      'startScreenShare',
      'stopScreenShare',
      'switchDevice',
      'closeConnection',
      'getMediaStates',
      'getAvailableDevices'
    ], {
      localStream$: new BehaviorSubject(mockMediaStream),
      remoteStream$: new BehaviorSubject(null),
      connectionState$: new BehaviorSubject('new' as RTCPeerConnectionState),
      iceCandidates$: of(),
      messages$: of()
    });

    const interviewSpy = jasmine.createSpyObj('InterviewService', [
      'sendMessage'
    ], {
      participants$: new BehaviorSubject([])
    });

    await TestBed.configureTestingModule({
      imports: [
        VideoCallComponent,
        MatSnackBarModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: WebRTCService, useValue: webrtcSpy },
        { provide: InterviewService, useValue: interviewSpy }
      ]
    }).compileComponents();

    mockWebRTCService = TestBed.inject(WebRTCService) as jasmine.SpyObj<WebRTCService>;
    mockInterviewService = TestBed.inject(InterviewService) as jasmine.SpyObj<InterviewService>;
    
    fixture = TestBed.createComponent(VideoCallComponent);
    component = fixture.componentInstance;
    component.interviewId = 'test-interview-id';
  });

  beforeEach(() => {
    // Setup default mock returns
    mockWebRTCService.isWebRTCSupported.and.returnValue(true);
    mockWebRTCService.initializeConnection.and.returnValue(Promise.resolve());
    mockWebRTCService.getUserMedia.and.returnValue(Promise.resolve(mockMediaStream));
    mockWebRTCService.getMediaStates.and.returnValue({ video: true, audio: true });
    mockWebRTCService.getAvailableDevices.and.returnValue(Promise.resolve([]));
    mockWebRTCService.toggleAudio.and.returnValue(false);
    mockWebRTCService.toggleVideo.and.returnValue(false);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize WebRTC on init', async () => {
    await component.ngOnInit();
    
    expect(mockWebRTCService.isWebRTCSupported).toHaveBeenCalled();
    expect(mockWebRTCService.initializeConnection).toHaveBeenCalled();
    expect(mockWebRTCService.getUserMedia).toHaveBeenCalled();
  });

  it('should handle WebRTC not supported', async () => {
    mockWebRTCService.isWebRTCSupported.and.returnValue(false);
    
    try {
      await component.ngOnInit();
      fail('Should have thrown an error');
    } catch (error) {
      expect(error).toBeDefined();
    }
  });

  it('should toggle audio', async () => {
    mockWebRTCService.toggleAudio.and.returnValue(false);
    
    await component.toggleAudio();
    
    expect(mockWebRTCService.toggleAudio).toHaveBeenCalled();
    expect(component.localAudioEnabled).toBe(false);
  });

  it('should toggle video', async () => {
    mockWebRTCService.toggleVideo.and.returnValue(false);
    
    await component.toggleVideo();
    
    expect(mockWebRTCService.toggleVideo).toHaveBeenCalled();
    expect(component.localVideoEnabled).toBe(false);
  });

  it('should start screen sharing', async () => {
    mockWebRTCService.startScreenShare.and.returnValue(Promise.resolve(mockMediaStream));
    
    await component.toggleScreenShare();
    
    expect(mockWebRTCService.startScreenShare).toHaveBeenCalled();
    expect(component.isScreenSharing).toBe(true);
  });

  it('should stop screen sharing', async () => {
    component.isScreenSharing = true;
    mockWebRTCService.stopScreenShare.and.returnValue(Promise.resolve());
    
    await component.toggleScreenShare();
    
    expect(mockWebRTCService.stopScreenShare).toHaveBeenCalled();
    expect(component.isScreenSharing).toBe(false);
  });

  it('should switch camera device', async () => {
    const deviceId = 'test-device-id';
    mockWebRTCService.switchDevice.and.returnValue(Promise.resolve());
    
    await component.switchCamera(deviceId);
    
    expect(mockWebRTCService.switchDevice).toHaveBeenCalledWith(deviceId, 'videoinput');
    expect(component.selectedVideoDevice).toBe(deviceId);
  });

  it('should switch microphone device', async () => {
    const deviceId = 'test-device-id';
    mockWebRTCService.switchDevice.and.returnValue(Promise.resolve());
    
    await component.switchMicrophone(deviceId);
    
    expect(mockWebRTCService.switchDevice).toHaveBeenCalledWith(deviceId, 'audioinput');
    expect(component.selectedAudioDevice).toBe(deviceId);
  });

  it('should end call', () => {
    component.endCall();
    
    expect(mockWebRTCService.closeConnection).toHaveBeenCalled();
  });

  it('should get correct connection icon', () => {
    component.connectionState = 'connected';
    expect(component.getConnectionIcon()).toBe('wifi');
    
    component.connectionState = 'connecting';
    expect(component.getConnectionIcon()).toBe('wifi_tethering');
    
    component.connectionState = 'disconnected';
    expect(component.getConnectionIcon()).toBe('wifi_off');
    
    component.connectionState = 'failed';
    expect(component.getConnectionIcon()).toBe('error');
  });

  it('should get correct connection text', () => {
    component.connectionState = 'connected';
    expect(component.getConnectionText()).toBe('Connected');
    
    component.connectionState = 'connecting';
    expect(component.getConnectionText()).toBe('Connecting...');
    
    component.connectionState = 'disconnected';
    expect(component.getConnectionText()).toBe('Disconnected');
    
    component.connectionState = 'failed';
    expect(component.getConnectionText()).toBe('Connection failed');
  });

  it('should cleanup on destroy', () => {
    component.ngOnDestroy();
    
    expect(mockWebRTCService.closeConnection).toHaveBeenCalled();
  });

  it('should handle errors gracefully', async () => {
    mockWebRTCService.toggleAudio.and.throwError('Audio error');
    
    await component.toggleAudio();
    
    // Should not throw, error should be handled internally
    expect(component).toBeTruthy();
  });
});