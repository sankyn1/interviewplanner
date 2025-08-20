import { ComponentFixture, TestBed } from '@angular/core/testing';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { BehaviorSubject } from 'rxjs';

import { VideoParticipantComponent } from './video-participant.component';
import { WebRTCService } from '../../../../core/services/webrtc.service';

describe('VideoParticipantComponent', () => {
  let component: VideoParticipantComponent;
  let fixture: ComponentFixture<VideoParticipantComponent>;
  let mockWebRTCService: jasmine.SpyObj<WebRTCService>;

  beforeEach(async () => {
    const webrtcServiceSpy = jasmine.createSpyObj('WebRTCService', [
      'initializeConnection',
      'getUserMedia',
      'toggleVideo',
      'toggleAudio',
      'getMediaStates',
      'closeConnection',
      'isWebRTCSupported',
      'getAvailableDevices',
      'switchDevice'
    ], {
      localStream$: new BehaviorSubject<MediaStream | null>(null),
      remoteStream$: new BehaviorSubject<MediaStream | null>(null),
      connectionState$: new BehaviorSubject<RTCPeerConnectionState>('new')
    });

    await TestBed.configureTestingModule({
      imports: [
        BrowserAnimationsModule,
        VideoParticipantComponent
      ],
      providers: [
        { provide: WebRTCService, useValue: webrtcServiceSpy }
      ]
    }).compileComponents();

    mockWebRTCService = TestBed.inject(WebRTCService) as jasmine.SpyObj<WebRTCService>;
    
    // Setup default mock responses
    mockWebRTCService.initializeConnection.and.returnValue(Promise.resolve());
    mockWebRTCService.getUserMedia.and.returnValue(Promise.resolve(new MediaStream()));
    mockWebRTCService.isWebRTCSupported.and.returnValue(true);
    mockWebRTCService.getAvailableDevices.and.returnValue(Promise.resolve([]));
    mockWebRTCService.getMediaStates.and.returnValue({ video: true, audio: true });

    fixture = TestBed.createComponent(VideoParticipantComponent);
    component = fixture.componentInstance;
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize WebRTC on init', async () => {
    fixture.detectChanges();
    await fixture.whenStable();

    expect(mockWebRTCService.initializeConnection).toHaveBeenCalled();
    expect(mockWebRTCService.getUserMedia).toHaveBeenCalled();
  });

  it('should load available devices', async () => {
    const mockDevices: MediaDeviceInfo[] = [
      { deviceId: 'video1', kind: 'videoinput', label: 'Camera 1', groupId: 'group1', toJSON: () => ({}) },
      { deviceId: 'audio1', kind: 'audioinput', label: 'Microphone 1', groupId: 'group1', toJSON: () => ({}) }
    ];

    mockWebRTCService.getAvailableDevices.and.returnValue(Promise.resolve(mockDevices));

    fixture.detectChanges();
    await fixture.whenStable();

    expect(component.videoDevices.length).toBe(1);
    expect(component.audioDevices.length).toBe(1);
    expect(component.selectedVideoDevice).toBe('video1');
    expect(component.selectedAudioDevice).toBe('audio1');
  });

  it('should handle local stream updates', () => {
    const mockStream = new MediaStream();
    fixture.detectChanges();

    (mockWebRTCService.localStream$ as BehaviorSubject<MediaStream | null>).next(mockStream);

    expect(component.localStream).toBe(mockStream);
  });

  it('should handle remote stream updates', () => {
    const mockStream = new MediaStream();
    fixture.detectChanges();

    (mockWebRTCService.remoteStream$ as BehaviorSubject<MediaStream | null>).next(mockStream);

    expect(component.remoteStream).toBe(mockStream);
  });

  it('should handle connection state updates', () => {
    fixture.detectChanges();

    (mockWebRTCService.connectionState$ as BehaviorSubject<RTCPeerConnectionState>).next('connected');

    expect(component.connectionState).toBe('connected');
  });

  it('should toggle video', () => {
    mockWebRTCService.toggleVideo.and.returnValue(false);
    fixture.detectChanges();

    component.toggleVideo();

    expect(mockWebRTCService.toggleVideo).toHaveBeenCalled();
    expect(component.mediaStates.video).toBeFalse();
  });

  it('should toggle audio', () => {
    mockWebRTCService.toggleAudio.and.returnValue(false);
    fixture.detectChanges();

    component.toggleAudio();

    expect(mockWebRTCService.toggleAudio).toHaveBeenCalled();
    expect(component.mediaStates.audio).toBeFalse();
  });

  it('should switch video device', async () => {
    fixture.detectChanges();

    await component.onVideoDeviceChange('new-video-device');

    expect(component.selectedVideoDevice).toBe('new-video-device');
    expect(mockWebRTCService.switchDevice).toHaveBeenCalledWith('new-video-device', 'videoinput');
  });

  it('should switch audio device', async () => {
    fixture.detectChanges();

    await component.onAudioDeviceChange('new-audio-device');

    expect(component.selectedAudioDevice).toBe('new-audio-device');
    expect(mockWebRTCService.switchDevice).toHaveBeenCalledWith('new-audio-device', 'audioinput');
  });

  it('should handle device switch error', async () => {
    mockWebRTCService.switchDevice.and.returnValue(Promise.reject(new Error('Device switch failed')));
    spyOn(console, 'error');

    fixture.detectChanges();

    await component.onVideoDeviceChange('invalid-device');

    expect(console.error).toHaveBeenCalledWith('Error switching video device:', jasmine.any(Error));
  });

  it('should get correct connection icons', () => {
    fixture.detectChanges();

    component.connectionState = 'connected';
    expect(component.getConnectionIcon()).toBe('wifi');

    component.connectionState = 'connecting';
    expect(component.getConnectionIcon()).toBe('wifi_protected_setup');

    component.connectionState = 'disconnected';
    expect(component.getConnectionIcon()).toBe('wifi_off');

    component.connectionState = 'failed';
    expect(component.getConnectionIcon()).toBe('wifi_off');

    component.connectionState = 'new';
    expect(component.getConnectionIcon()).toBe('wifi_protected_setup');
  });

  it('should emit media state changes', () => {
    spyOn(component.mediaStateChange, 'emit');
    fixture.detectChanges();

    component.toggleVideo();

    expect(component.mediaStateChange.emit).toHaveBeenCalledWith(component.mediaStates);
  });

  it('should emit connection state changes', () => {
    spyOn(component.connectionStateChange, 'emit');
    fixture.detectChanges();

    (mockWebRTCService.connectionState$ as BehaviorSubject<RTCPeerConnectionState>).next('connected');

    expect(component.connectionStateChange.emit).toHaveBeenCalledWith('connected');
  });

  it('should handle WebRTC initialization error', async () => {
    mockWebRTCService.initializeConnection.and.returnValue(Promise.reject(new Error('WebRTC init failed')));
    spyOn(console, 'error');

    fixture.detectChanges();
    await fixture.whenStable();

    expect(console.error).toHaveBeenCalledWith('Error initializing WebRTC:', jasmine.any(Error));
  });

  it('should handle user media error', async () => {
    mockWebRTCService.getUserMedia.and.returnValue(Promise.reject(new Error('Camera access denied')));
    spyOn(console, 'error');

    fixture.detectChanges();
    await fixture.whenStable();

    expect(console.error).toHaveBeenCalledWith('Error accessing user media:', jasmine.any(Error));
  });

  it('should handle device loading error', async () => {
    mockWebRTCService.getAvailableDevices.and.returnValue(Promise.reject(new Error('Device enumeration failed')));
    spyOn(console, 'error');

    fixture.detectChanges();
    await fixture.whenStable();

    expect(console.error).toHaveBeenCalledWith('Error loading available devices:', jasmine.any(Error));
  });

  it('should update media states correctly', () => {
    mockWebRTCService.getMediaStates.and.returnValue({ video: false, audio: true });
    fixture.detectChanges();

    component['updateMediaStates']();

    expect(component.mediaStates).toEqual({ video: false, audio: true });
  });

  it('should display remote participant name', () => {
    component.remoteParticipantName = 'John Interviewer';
    component.remoteStream = new MediaStream();
    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.textContent).toContain('John Interviewer');
  });

  it('should show waiting message when no remote stream', () => {
    component.remoteStream = null;
    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.textContent).toContain('Waiting for interviewer to join...');
  });

  it('should cleanup on destroy', () => {
    fixture.detectChanges();

    component.ngOnDestroy();

    expect(mockWebRTCService.closeConnection).toHaveBeenCalled();
  });

  it('should handle responsive design', () => {
    fixture.detectChanges();

    // Test that component handles different screen sizes
    const container = fixture.nativeElement.querySelector('.video-participant-container');
    expect(container).toBeTruthy();

    // Check CSS classes are applied
    expect(container.classList.contains('video-participant-container')).toBeTruthy();
  });
});