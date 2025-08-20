import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { InterviewSchedulerComponent } from './interview-scheduler.component';
import { SharedModule } from '../../../shared/shared.module';
import { HRService } from '../../../core/services/hr.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { 
  Interview,
  CreateInterviewRequest,
  UpdateInterviewRequest,
  TimeSlot
} from '../../../core/models/hr.models';
import { User } from '../../../core/models/auth.models';
import { ApiResponse } from '../../../core/models/common.models';

describe('InterviewSchedulerComponent', () => {
  let component: InterviewSchedulerComponent;
  let fixture: ComponentFixture<InterviewSchedulerComponent>;
  let hrService: jasmine.SpyObj<HRService>;
  let notificationService: jasmine.SpyObj<NotificationService>;
  let loadingService: jasmine.SpyObj<LoadingService>;
  let dialog: jasmine.SpyObj<MatDialog>;

  const mockInterviewers: User[] = [
    {
      id: '1',
      email: 'interviewer1@test.com',
      firstName: 'John',
      lastName: 'Doe',
      role: 'Interviewer',
      isActive: true,
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z'
    }
  ];

  const mockTechnologies = ['JavaScript', 'TypeScript', 'Angular', 'React'];

  const mockInterviews: Interview[] = [
    {
      id: '1',
      hrId: 'hr1',
      interviewerId: '1',
      candidateName: 'Jane Smith',
      candidateEmail: 'jane@test.com',
      requiredTechnologies: ['JavaScript', 'Angular'],
      experienceLevel: 'Mid',
      scheduledAt: '2024-01-15T10:00:00Z',
      status: 'Scheduled',
      meetingLink: 'https://meet.example.com/123',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z'
    }
  ];

  const mockTimeSlots: TimeSlot[] = [
    { start: '09:00', end: '10:00', available: true },
    { start: '10:00', end: '11:00', available: false, interviewerId: '1' }
  ];

  beforeEach(async () => {
    const hrServiceSpy = jasmine.createSpyObj('HRService', [
      'getInterviewers',
      'getTechnologies',
      'getInterviews',
      'createInterview',
      'updateInterview',
      'cancelInterview',
      'getInterviewerAvailability'
    ]);
    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'showSuccess',
      'showError',
      'showInfo'
    ]);
    const loadingServiceSpy = jasmine.createSpyObj('LoadingService', ['setLoading']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);

    await TestBed.configureTestingModule({
      imports: [
        InterviewSchedulerComponent,
        SharedModule,
        ReactiveFormsModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: HRService, useValue: hrServiceSpy },
        { provide: NotificationService, useValue: notificationServiceSpy },
        { provide: LoadingService, useValue: loadingServiceSpy },
        { provide: MatDialog, useValue: dialogSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(InterviewSchedulerComponent);
    component = fixture.componentInstance;
    hrService = TestBed.inject(HRService) as jasmine.SpyObj<HRService>;
    notificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    loadingService = TestBed.inject(LoadingService) as jasmine.SpyObj<LoadingService>;
    dialog = TestBed.inject(MatDialog) as jasmine.SpyObj<MatDialog>;

    // Setup default spy returns
    hrService.getInterviewers.and.returnValue(of({
      success: true,
      data: { data: mockInterviewers, totalCount: 1, pageNumber: 1, pageSize: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false }
    } as ApiResponse<any>));
    hrService.getTechnologies.and.returnValue(of({
      success: true,
      data: mockTechnologies
    } as ApiResponse<string[]>));
    hrService.getInterviews.and.returnValue(of({
      success: true,
      data: { data: mockInterviews, totalCount: 1, pageNumber: 1, pageSize: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false }
    } as ApiResponse<any>));
    hrService.getInterviewerAvailability.and.returnValue(of({
      success: true,
      data: mockTimeSlots
    } as ApiResponse<TimeSlot[]>));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load interviewers on init', () => {
    component.ngOnInit();
    expect(hrService.getInterviewers).toHaveBeenCalled();
    expect(component.interviewers).toEqual(mockInterviewers);
  });

  it('should load technologies on init', () => {
    component.ngOnInit();
    expect(hrService.getTechnologies).toHaveBeenCalled();
    expect(component.technologies).toEqual(mockTechnologies);
  });

  it('should load interviews on init', () => {
    component.ngOnInit();
    expect(hrService.getInterviews).toHaveBeenCalled();
    expect(component.interviews).toEqual(mockInterviews);
  });

  it('should navigate to previous week', () => {
    const initialWeekStart = new Date(component.currentWeekStart);
    component.previousWeek();
    expect(component.currentWeekStart.getTime()).toBeLessThan(initialWeekStart.getTime());
    expect(hrService.getInterviews).toHaveBeenCalled();
  });

  it('should navigate to next week', () => {
    const initialWeekStart = new Date(component.currentWeekStart);
    component.nextWeek();
    expect(component.currentWeekStart.getTime()).toBeGreaterThan(initialWeekStart.getTime());
    expect(hrService.getInterviews).toHaveBeenCalled();
  });

  it('should open schedule form', () => {
    component.scheduleInterview();
    expect(component.showForm).toBe(true);
    expect(component.editingInterview).toBeNull();
  });

  it('should open edit form with interview data', () => {
    const interview = mockInterviews[0];
    component.editInterview(interview);
    expect(component.showForm).toBe(true);
    expect(component.editingInterview).toBe(interview);
    expect(component.selectedTechnologies).toEqual(interview.requiredTechnologies);
  });

  it('should create interview successfully', () => {
    const createRequest: CreateInterviewRequest = {
      candidateName: 'Test Candidate',
      candidateEmail: 'test@example.com',
      interviewerId: '1',
      scheduledAt: '2024-01-15T10:00:00Z',
      experienceLevel: 'Mid',
      requiredTechnologies: ['JavaScript']
    };

    hrService.createInterview.and.returnValue(of({
      success: true,
      data: mockInterviews[0]
    } as ApiResponse<Interview>));

    component.interviewForm.patchValue({
      candidateName: createRequest.candidateName,
      candidateEmail: createRequest.candidateEmail,
      interviewerId: createRequest.interviewerId,
      interviewDate: new Date(createRequest.scheduledAt),
      interviewTime: '10:00',
      experienceLevel: createRequest.experienceLevel
    });
    component.selectedTechnologies = createRequest.requiredTechnologies;

    component.onSubmit();

    expect(hrService.createInterview).toHaveBeenCalled();
    expect(notificationService.showSuccess).toHaveBeenCalledWith('Interview scheduled successfully');
    expect(component.showForm).toBe(false);
  });

  it('should update interview successfully', () => {
    const interview = mockInterviews[0];
    component.editingInterview = interview;

    const updateRequest: UpdateInterviewRequest = {
      id: interview.id,
      candidateName: 'Updated Name',
      candidateEmail: interview.candidateEmail,
      interviewerId: interview.interviewerId,
      scheduledAt: interview.scheduledAt,
      experienceLevel: interview.experienceLevel,
      requiredTechnologies: interview.requiredTechnologies
    };

    hrService.updateInterview.and.returnValue(of({
      success: true,
      data: { ...interview, candidateName: 'Updated Name' }
    } as ApiResponse<Interview>));

    component.interviewForm.patchValue({
      candidateName: updateRequest.candidateName,
      candidateEmail: updateRequest.candidateEmail,
      interviewerId: updateRequest.interviewerId,
      interviewDate: new Date(updateRequest.scheduledAt!),
      interviewTime: '10:00',
      experienceLevel: updateRequest.experienceLevel
    });
    component.selectedTechnologies = updateRequest.requiredTechnologies!;

    component.onSubmit();

    expect(hrService.updateInterview).toHaveBeenCalled();
    expect(notificationService.showSuccess).toHaveBeenCalledWith('Interview updated successfully');
    expect(component.showForm).toBe(false);
  });

  it('should handle create interview error', () => {
    hrService.createInterview.and.returnValue(throwError('Error'));

    component.interviewForm.patchValue({
      candidateName: 'Test Candidate',
      candidateEmail: 'test@example.com',
      interviewerId: '1',
      interviewDate: new Date(),
      interviewTime: '10:00',
      experienceLevel: 'Mid'
    });
    component.selectedTechnologies = ['JavaScript'];

    component.onSubmit();

    expect(notificationService.showError).toHaveBeenCalledWith('Failed to schedule interview');
    expect(component.isSubmitting).toBe(false);
  });

  it('should cancel interview with confirmation', () => {
    const interview = mockInterviews[0];
    const dialogRef = { afterClosed: () => of(true) };
    dialog.open.and.returnValue(dialogRef as any);

    hrService.cancelInterview.and.returnValue(of({
      success: true,
      data: undefined
    } as ApiResponse<void>));

    component.cancelInterview(interview);

    expect(dialog.open).toHaveBeenCalled();
    expect(hrService.cancelInterview).toHaveBeenCalledWith(interview.id);
    expect(notificationService.showSuccess).toHaveBeenCalledWith('Interview cancelled successfully');
  });

  it('should load available time slots when interviewer and date change', () => {
    const interviewerId = '1';
    const date = new Date('2024-01-15');

    component.interviewForm.patchValue({
      interviewerId: interviewerId,
      interviewDate: date
    });

    component.onInterviewerChange();

    expect(hrService.getInterviewerAvailability).toHaveBeenCalledWith(
      interviewerId,
      date.toISOString().split('T')[0]
    );
    expect(component.availableTimeSlots).toEqual(mockTimeSlots);
  });

  it('should add and remove technologies', () => {
    const tech = 'React';
    const event = { value: tech, chipInput: { clear: jasmine.createSpy() } };

    component.addTechnology(event);
    expect(component.selectedTechnologies).toContain(tech);
    expect(event.chipInput.clear).toHaveBeenCalled();

    component.removeTechnology(tech);
    expect(component.selectedTechnologies).not.toContain(tech);
  });

  it('should handle file selection and removal', () => {
    const file = new File(['test'], 'resume.pdf', { type: 'application/pdf' });

    component.onResumeSelected(file);
    expect(component.selectedResumeFile).toBe(file);

    component.onResumeRemoved();
    expect(component.selectedResumeFile).toBeNull();
  });

  it('should validate form before submission', () => {
    component.interviewForm.patchValue({
      candidateName: '',
      candidateEmail: 'invalid-email',
      interviewerId: '',
      interviewDate: null,
      interviewTime: '',
      experienceLevel: ''
    });
    component.selectedTechnologies = [];

    component.onSubmit();

    expect(hrService.createInterview).not.toHaveBeenCalled();
    expect(notificationService.showError).toHaveBeenCalledWith(
      'Please fill in all required fields and add at least one technology'
    );
  });

  it('should close form and reset data', () => {
    component.showForm = true;
    component.editingInterview = mockInterviews[0];
    component.selectedTechnologies = ['JavaScript'];
    component.selectedResumeFile = new File(['test'], 'test.pdf');

    component.closeForm();

    expect(component.showForm).toBe(false);
    expect(component.editingInterview).toBeNull();
    expect(component.selectedTechnologies).toEqual([]);
    expect(component.selectedResumeFile).toBeNull();
  });

  it('should get interviews for specific time slot', () => {
    const date = new Date('2024-01-15');
    const hourIndex = 1; // 10:00

    const interviews = component.getInterviewsForSlot(date, hourIndex);
    expect(interviews).toEqual(mockInterviews);
  });

  it('should check if day slot is available', () => {
    const date = new Date('2024-01-15');
    const hourIndex = 1; // 10:00 (has interview)

    const isAvailable = component.isDaySlotAvailable(date, hourIndex);
    expect(isAvailable).toBe(false);
  });

  it('should handle time slot click for available slots', () => {
    const date = new Date('2024-01-16');
    const hourIndex = 0; // 09:00 (no interview)
    spyOn(component, 'isDaySlotAvailable').and.returnValue(true);
    spyOn(component, 'scheduleInterview');

    component.onTimeSlotClick(date, hourIndex);

    expect(component.scheduleInterview).toHaveBeenCalledWith(date, hourIndex);
  });
});