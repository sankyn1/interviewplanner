import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatDialogRef, MAT_DIALOG_DATA } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { DebugElement } from '@angular/core';
import { By } from '@angular/platform-browser';

import { RecordingConsentDialogComponent, ConsentDialogData, ConsentResult } from './recording-consent-dialog.component';

describe('RecordingConsentDialogComponent', () => {
  let component: RecordingConsentDialogComponent;
  let fixture: ComponentFixture<RecordingConsentDialogComponent>;
  let mockDialogRef: jasmine.SpyObj<MatDialogRef<RecordingConsentDialogComponent>>;
  let mockDialogData: ConsentDialogData;

  beforeEach(async () => {
    mockDialogRef = jasmine.createSpyObj('MatDialogRef', ['close']);
    mockDialogData = {
      participantName: 'John Doe',
      interviewTitle: 'Software Engineer Interview',
      recordingTypes: ['Video and audio', 'Screen sharing'],
      retentionPeriod: '90 days',
      contactEmail: 'privacy@company.com'
    };

    await TestBed.configureTestingModule({
      imports: [
        RecordingConsentDialogComponent,
        NoopAnimationsModule
      ],
      providers: [
        { provide: MatDialogRef, useValue: mockDialogRef },
        { provide: MAT_DIALOG_DATA, useValue: mockDialogData }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(RecordingConsentDialogComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  describe('initialization', () => {
    it('should display participant name in intro text', () => {
      const introText = fixture.debugElement.query(By.css('.intro-text'));
      expect(introText.nativeElement.textContent).toContain('John Doe');
    });

    it('should display interview title', () => {
      const interviewInfo = fixture.debugElement.query(By.css('.interview-info span'));
      expect(interviewInfo.nativeElement.textContent).toContain('Software Engineer Interview');
    });

    it('should display custom recording types', () => {
      const recordingTypes = fixture.debugElement.queryAll(By.css('.detail-section ul li'));
      expect(recordingTypes.length).toBeGreaterThan(0);
      expect(recordingTypes[0].nativeElement.textContent).toContain('Video and audio');
    });

    it('should display retention period', () => {
      const retentionText = fixture.debugElement.query(By.css('.recording-details'));
      expect(retentionText.nativeElement.textContent).toContain('90 days');
    });

    it('should display contact email', () => {
      const contactEmail = fixture.debugElement.query(By.css('.contact-info a'));
      expect(contactEmail.nativeElement.href).toContain('privacy@company.com');
    });

    it('should use default recording types when none provided', () => {
      component.data.recordingTypes = [];
      component.ngOnInit?.();
      fixture.detectChanges();
      
      expect(component.recordingTypes.length).toBeGreaterThan(0);
      expect(component.recordingTypes[0]).toContain('Video and audio from all participants');
    });
  });

  describe('consent checkbox', () => {
    let consentCheckbox: DebugElement;
    let consentButton: DebugElement;

    beforeEach(() => {
      consentCheckbox = fixture.debugElement.query(By.css('mat-checkbox input'));
      consentButton = fixture.debugElement.query(By.css('.consent-button'));
    });

    it('should disable consent button initially', () => {
      expect(consentButton.nativeElement.disabled).toBe(true);
    });

    it('should enable consent button when checkbox is checked', () => {
      component.acknowledgedTerms = true;
      fixture.detectChanges();
      
      expect(consentButton.nativeElement.disabled).toBe(false);
    });

    it('should update acknowledgedTerms when checkbox is clicked', () => {
      consentCheckbox.nativeElement.click();
      fixture.detectChanges();
      
      expect(component.acknowledgedTerms).toBe(true);
    });
  });

  describe('consent actions', () => {
    beforeEach(() => {
      component.acknowledgedTerms = true;
      fixture.detectChanges();
    });

    it('should close dialog with consent result when consent is given', () => {
      const consentButton = fixture.debugElement.query(By.css('.consent-button'));
      consentButton.nativeElement.click();
      
      expect(mockDialogRef.close).toHaveBeenCalledWith(jasmine.objectContaining({
        consented: true,
        acknowledgedTerms: true,
        timestamp: jasmine.any(Date)
      }));
    });

    it('should close dialog with decline result when consent is declined', () => {
      const declineButton = fixture.debugElement.query(By.css('.decline-button'));
      declineButton.nativeElement.click();
      
      expect(mockDialogRef.close).toHaveBeenCalledWith(jasmine.objectContaining({
        consented: false,
        acknowledgedTerms: true,
        timestamp: jasmine.any(Date)
      }));
    });

    it('should call onConsent when consent button is clicked', () => {
      spyOn(component, 'onConsent');
      const consentButton = fixture.debugElement.query(By.css('.consent-button'));
      consentButton.nativeElement.click();
      
      expect(component.onConsent).toHaveBeenCalled();
    });

    it('should call onDecline when decline button is clicked', () => {
      spyOn(component, 'onDecline');
      const declineButton = fixture.debugElement.query(By.css('.decline-button'));
      declineButton.nativeElement.click();
      
      expect(component.onDecline).toHaveBeenCalled();
    });
  });

  describe('expansion panel', () => {
    it('should show recording details in expansion panel', () => {
      const expansionPanel = fixture.debugElement.query(By.css('mat-expansion-panel'));
      expect(expansionPanel).toBeTruthy();
    });

    it('should display all detail sections', () => {
      const detailSections = fixture.debugElement.queryAll(By.css('.detail-section'));
      expect(detailSections.length).toBeGreaterThanOrEqual(4); // What, How, Data protection, Rights
    });

    it('should show contact information when email is provided', () => {
      const contactInfo = fixture.debugElement.query(By.css('.contact-info'));
      expect(contactInfo).toBeTruthy();
    });

    it('should hide contact information when email is not provided', () => {
      component.data.contactEmail = undefined;
      fixture.detectChanges();
      
      const contactInfo = fixture.debugElement.query(By.css('.contact-info'));
      expect(contactInfo).toBeFalsy();
    });
  });

  describe('responsive design', () => {
    it('should have appropriate CSS classes for mobile', () => {
      const dialog = fixture.debugElement.query(By.css('.consent-dialog'));
      expect(dialog.nativeElement.classList).toContain('consent-dialog');
    });

    it('should handle long participant names gracefully', () => {
      component.data.participantName = 'Very Long Participant Name That Might Overflow';
      fixture.detectChanges();
      
      const introText = fixture.debugElement.query(By.css('.intro-text'));
      expect(introText.nativeElement.textContent).toContain('Very Long Participant Name');
    });
  });

  describe('accessibility', () => {
    it('should have proper ARIA labels', () => {
      const consentButton = fixture.debugElement.query(By.css('.consent-button'));
      const declineButton = fixture.debugElement.query(By.css('.decline-button'));
      
      expect(consentButton.nativeElement.textContent.trim()).toContain('I Consent to Recording');
      expect(declineButton.nativeElement.textContent.trim()).toContain('I Do Not Consent');
    });

    it('should have proper dialog title', () => {
      const dialogTitle = fixture.debugElement.query(By.css('[mat-dialog-title]'));
      expect(dialogTitle.nativeElement.textContent.trim()).toBe('Recording Consent Required');
    });

    it('should have proper button icons', () => {
      const consentIcon = fixture.debugElement.query(By.css('.consent-button mat-icon'));
      const declineIcon = fixture.debugElement.query(By.css('.decline-button mat-icon'));
      
      expect(consentIcon.nativeElement.textContent.trim()).toBe('check_circle');
      expect(declineIcon.nativeElement.textContent.trim()).toBe('cancel');
    });
  });

  describe('data validation', () => {
    it('should handle missing dialog data gracefully', () => {
      component.data = {} as ConsentDialogData;
      fixture.detectChanges();
      
      expect(component).toBeTruthy();
      expect(component.recordingTypes.length).toBeGreaterThan(0);
    });

    it('should use default values for missing properties', () => {
      component.data = {
        participantName: undefined,
        interviewTitle: undefined,
        recordingTypes: undefined,
        retentionPeriod: undefined,
        contactEmail: undefined
      };
      fixture.detectChanges();
      
      const introText = fixture.debugElement.query(By.css('.intro-text'));
      expect(introText.nativeElement.textContent).toContain('Participant');
    });
  });

  describe('consent result', () => {
    it('should create proper consent result object', () => {
      component.acknowledgedTerms = true;
      const result = component.onConsent();
      
      // Since onConsent calls dialogRef.close, we check the call arguments
      const callArgs = mockDialogRef.close.calls.mostRecent().args[0] as ConsentResult;
      expect(callArgs.consented).toBe(true);
      expect(callArgs.acknowledgedTerms).toBe(true);
      expect(callArgs.timestamp).toBeInstanceOf(Date);
    });

    it('should create proper decline result object', () => {
      component.acknowledgedTerms = false;
      const result = component.onDecline();
      
      const callArgs = mockDialogRef.close.calls.mostRecent().args[0] as ConsentResult;
      expect(callArgs.consented).toBe(false);
      expect(callArgs.acknowledgedTerms).toBe(false);
      expect(callArgs.timestamp).toBeInstanceOf(Date);
    });
  });

  describe('edge cases', () => {
    it('should handle empty recording types array', () => {
      component.data.recordingTypes = [];
      component.ngOnInit?.();
      fixture.detectChanges();
      
      const recordingTypesList = fixture.debugElement.queryAll(By.css('.detail-section ul li'));
      expect(recordingTypesList.length).toBeGreaterThan(0);
    });

    it('should handle very long interview titles', () => {
      component.data.interviewTitle = 'A'.repeat(200);
      fixture.detectChanges();
      
      const interviewInfo = fixture.debugElement.query(By.css('.interview-info'));
      expect(interviewInfo).toBeTruthy();
    });

    it('should handle special characters in email', () => {
      component.data.contactEmail = 'test+privacy@company-name.co.uk';
      fixture.detectChanges();
      
      const emailLink = fixture.debugElement.query(By.css('.contact-info a'));
      expect(emailLink.nativeElement.href).toContain('test+privacy@company-name.co.uk');
    });
  });
});