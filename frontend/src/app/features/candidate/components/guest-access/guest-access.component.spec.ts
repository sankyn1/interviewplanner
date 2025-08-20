import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { ActivatedRoute } from '@angular/router';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BrowserAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { GuestAccessComponent } from './guest-access.component';
import { InterviewService } from '../../../../core/services/interview.service';
import { Interview } from '../../../../core/models/interview.models';
import { ApiResponse } from '../../../../core/models/common.models';

describe('GuestAccessComponent', () => {
  let component: GuestAccessComponent;
  let fixture: ComponentFixture<GuestAccessComponent>;
  let mockInterviewService: jasmine.SpyObj<InterviewService>;
  let mockRouter: jasmine.SpyObj<Router>;
  let mockSnackBar: jasmine.SpyObj<MatSnackBar>;

  const mockInterview: Interview = {
    id: 'interview-1',
    hrId: 'hr-1',
    interviewerId: 'interviewer-1',
    candidateName: 'John Doe',
    candidateEmail: 'john@example.com',
    requiredTechnologies: ['JavaScript', 'React'],
    experienceLevel: 'Mid',
    scheduledAt: new Date().toISOString(),
    status: 'Scheduled',
    meetingLink: 'https://example.com/interview/123',
    createdAt: new Date().toISOString(),
    interviewer: {
      id: 'interviewer-1',
      email: 'interviewer@example.com',
      firstName: 'Jane',
      lastName: 'Smith',
      role: 'Interviewer',
      isActive: true,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    }
  };

  beforeEach(async () => {
    const interviewServiceSpy = jasmine.createSpyObj('InterviewService', ['getInterview']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);
    const snackBarSpy = jasmine.createSpyObj('MatSnackBar', ['open']);

    await TestBed.configureTestingModule({
      imports: [
        BrowserAnimationsModule,
        GuestAccessComponent
      ],
      providers: [
        { provide: InterviewService, useValue: interviewServiceSpy },
        { provide: Router, useValue: routerSpy },
        { provide: MatSnackBar, useValue: snackBarSpy },
        {
          provide: ActivatedRoute,
          useValue: {
            params: of({ token: 'valid-token' })
          }
        }
      ]
    }).compileComponents();

    mockInterviewService = TestBed.inject(InterviewService) as jasmine.SpyObj<InterviewService>;
    mockRouter = TestBed.inject(Router) as jasmine.SpyObj<Router>;
    mockSnackBar = TestBed.inject(MatSnackBar) as jasmine.SpyObj<MatSnackBar>;

    fixture = TestBed.createComponent(GuestAccessComponent);
    component = fixture.componentInstance;

    // Mock session storage
    spyOn(sessionStorage, 'getItem').and.returnValue('interview-1');
    spyOn(sessionStorage, 'setItem');
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load interview details on init', () => {
    mockInterviewService.getInterview.and.returnValue(
      of({ success: true, data: mockInterview } as ApiResponse<Interview>)
    );

    fixture.detectChanges();

    expect(mockInterviewService.getInterview).toHaveBeenCalledWith('interview-1');
    expect(component.interview).toEqual(mockInterview);
    expect(component.isLoading).toBeFalse();
    expect(component.error).toBeNull();
  });

  it('should handle missing interview ID', () => {
    sessionStorage.getItem = jasmine.createSpy().and.returnValue(null);

    fixture.detectChanges();

    expect(component.error).toBe('Invalid interview access token.');
    expect(component.isLoading).toBeFalse();
  });

  it('should handle interview not found', () => {
    mockInterviewService.getInterview.and.returnValue(
      of({ success: false, data: null } as ApiResponse<Interview>)
    );

    fixture.detectChanges();

    expect(component.error).toBe('Interview not found or access denied.');
    expect(component.isLoading).toBeFalse();
  });

  it('should handle network error', () => {
    mockInterviewService.getInterview.and.returnValue(
      throwError(() => new Error('Network error'))
    );

    fixture.detectChanges();

    expect(component.error).toBe('Unable to load interview details. Please try again.');
    expect(component.isLoading).toBeFalse();
  });

  it('should validate interview timing - too early', () => {
    const futureInterview = {
      ...mockInterview,
      scheduledAt: new Date(Date.now() + 30 * 60 * 1000).toISOString() // 30 minutes from now
    };

    mockInterviewService.getInterview.and.returnValue(
      of({ success: true, data: futureInterview } as ApiResponse<Interview>)
    );

    fixture.detectChanges();

    expect(component.error).toContain('scheduled for');
  });

  it('should validate interview timing - expired', () => {
    const expiredInterview = {
      ...mockInterview,
      scheduledAt: new Date(Date.now() - 3 * 60 * 60 * 1000).toISOString() // 3 hours ago
    };

    mockInterviewService.getInterview.and.returnValue(
      of({ success: true, data: expiredInterview } as ApiResponse<Interview>)
    );

    fixture.detectChanges();

    expect(component.error).toContain('expired');
  });

  it('should validate interview status - cancelled', () => {
    const cancelledInterview = {
      ...mockInterview,
      status: 'Cancelled' as any
    };

    mockInterviewService.getInterview.and.returnValue(
      of({ success: true, data: cancelledInterview } as ApiResponse<Interview>)
    );

    fixture.detectChanges();

    expect(component.error).toContain('cancelled');
  });

  it('should validate interview status - completed', () => {
    const completedInterview = {
      ...mockInterview,
      status: 'Completed' as any
    };

    mockInterviewService.getInterview.and.returnValue(
      of({ success: true, data: completedInterview } as ApiResponse<Interview>)
    );

    fixture.detectChanges();

    expect(component.error).toContain('completed');
  });

  it('should join interview successfully', async () => {
    mockInterviewService.getInterview.and.returnValue(
      of({ success: true, data: mockInterview } as ApiResponse<Interview>)
    );
    mockRouter.navigate.and.returnValue(Promise.resolve(true));
    sessionStorage.getItem = jasmine.createSpy().and.returnValue('valid-token');

    fixture.detectChanges();

    await component.joinInterview();

    expect(component.isJoining).toBeFalse();
    expect(mockRouter.navigate).toHaveBeenCalledWith(['/candidate', 'interview'], {
      queryParams: {
        interviewId: mockInterview.id,
        token: 'valid-token'
      }
    });
  });

  it('should handle navigation error', async () => {
    mockInterviewService.getInterview.and.returnValue(
      of({ success: true, data: mockInterview } as ApiResponse<Interview>)
    );
    mockRouter.navigate.and.returnValue(Promise.reject(new Error('Navigation failed')));
    mockSnackBar.open.and.returnValue({ onAction: () => of(undefined) } as any);

    fixture.detectChanges();

    await component.joinInterview();

    expect(component.isJoining).toBeFalse();
    expect(mockSnackBar.open).toHaveBeenCalledWith(
      'Failed to join interview. Please try again.',
      'Close',
      { duration: 5000 }
    );
  });

  it('should not join interview if no interview loaded', async () => {
    component.interview = null;

    await component.joinInterview();

    expect(mockRouter.navigate).not.toHaveBeenCalled();
  });

  it('should display interview details correctly', () => {
    mockInterviewService.getInterview.and.returnValue(
      of({ success: true, data: mockInterview } as ApiResponse<Interview>)
    );

    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.textContent).toContain('Welcome to your interview!');
    expect(compiled.textContent).toContain('John Doe');
    expect(compiled.textContent).toContain('Jane Smith');
    expect(compiled.textContent).toContain('JavaScript, React');
  });

  it('should display error message when error occurs', () => {
    component.error = 'Test error message';
    component.isLoading = false;
    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.textContent).toContain('Access Denied');
    expect(compiled.textContent).toContain('Test error message');
  });

  it('should show loading spinner when loading', () => {
    component.isLoading = true;
    fixture.detectChanges();

    const compiled = fixture.nativeElement;
    expect(compiled.querySelector('app-loading-spinner')).toBeTruthy();
    expect(compiled.textContent).toContain('Validating your interview access...');
  });

  it('should cleanup on destroy', () => {
    spyOn(component['destroy$'], 'next');
    spyOn(component['destroy$'], 'complete');

    component.ngOnDestroy();

    expect(component['destroy$'].next).toHaveBeenCalled();
    expect(component['destroy$'].complete).toHaveBeenCalled();
  });
});