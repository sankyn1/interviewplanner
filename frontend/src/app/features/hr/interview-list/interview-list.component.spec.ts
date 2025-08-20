import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Router } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { InterviewListComponent } from './interview-list.component';
import { SharedModule } from '../../../shared/shared.module';
import { HRService } from '../../../core/services/hr.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { Interview } from '../../../core/models/hr.models';
import { User } from '../../../core/models/auth.models';
import { ApiResponse } from '../../../core/models/common.models';

describe('InterviewListComponent', () => {
  let component: InterviewListComponent;
  let fixture: ComponentFixture<InterviewListComponent>;
  let hrService: jasmine.SpyObj<HRService>;
  let notificationService: jasmine.SpyObj<NotificationService>;
  let loadingService: jasmine.SpyObj<LoadingService>;
  let dialog: jasmine.SpyObj<MatDialog>;
  let router: jasmine.SpyObj<Router>;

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
      updatedAt: '2024-01-01T00:00:00Z',
      interviewer: mockInterviewers[0]
    },
    {
      id: '2',
      hrId: 'hr1',
      interviewerId: '1',
      candidateName: 'Bob Johnson',
      candidateEmail: 'bob@test.com',
      requiredTechnologies: ['React', 'TypeScript'],
      experienceLevel: 'Senior',
      scheduledAt: '2024-01-16T14:00:00Z',
      status: 'Completed',
      meetingLink: 'https://meet.example.com/456',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
      interviewer: mockInterviewers[0]
    }
  ];

  beforeEach(async () => {
    const hrServiceSpy = jasmine.createSpyObj('HRService', [
      'getInterviews',
      'getInterviewers',
      'getTechnologies',
      'cancelInterview'
    ]);
    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'showSuccess',
      'showError',
      'showInfo'
    ]);
    const loadingServiceSpy = jasmine.createSpyObj('LoadingService', ['setLoading']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    const routerSpy = jasmine.createSpyObj('Router', ['navigate']);

    await TestBed.configureTestingModule({
      imports: [
        InterviewListComponent,
        SharedModule,
        ReactiveFormsModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: HRService, useValue: hrServiceSpy },
        { provide: NotificationService, useValue: notificationServiceSpy },
        { provide: LoadingService, useValue: loadingServiceSpy },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: Router, useValue: routerSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(InterviewListComponent);
    component = fixture.componentInstance;
    hrService = TestBed.inject(HRService) as jasmine.SpyObj<HRService>;
    notificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    loadingService = TestBed.inject(LoadingService) as jasmine.SpyObj<LoadingService>;
    dialog = TestBed.inject(MatDialog) as jasmine.SpyObj<MatDialog>;
    router = TestBed.inject(Router) as jasmine.SpyObj<Router>;

    // Setup default spy returns
    hrService.getInterviews.and.returnValue(of({
      success: true,
      data: { data: mockInterviews, totalCount: 2, pageNumber: 1, pageSize: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false }
    } as ApiResponse<any>));
    hrService.getInterviewers.and.returnValue(of({
      success: true,
      data: { data: mockInterviewers, totalCount: 1, pageNumber: 1, pageSize: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false }
    } as ApiResponse<any>));
    hrService.getTechnologies.and.returnValue(of({
      success: true,
      data: mockTechnologies
    } as ApiResponse<string[]>));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load interviews on init', () => {
    component.ngOnInit();
    expect(hrService.getInterviews).toHaveBeenCalled();
    expect(component.interviews).toEqual(mockInterviews);
    expect(component.totalCount).toBe(2);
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

  it('should calculate status counts correctly', () => {
    component.interviews = mockInterviews;
    
    expect(component.getStatusCount('Scheduled')).toBe(1);
    expect(component.getStatusCount('Completed')).toBe(1);
    expect(component.getStatusCount('InProgress')).toBe(0);
    expect(component.getStatusCount('Cancelled')).toBe(0);
  });

  it('should open interview details', () => {
    const interview = mockInterviews[0];
    component.viewInterview(interview);
    
    expect(component.showDetails).toBe(true);
    expect(component.selectedInterview).toBe(interview);
  });

  it('should navigate to edit interview', () => {
    const interview = mockInterviews[0];
    component.editInterview(interview);
    
    expect(router.navigate).toHaveBeenCalledWith(['/hr/schedule'], { 
      queryParams: { edit: interview.id } 
    });
  });

  it('should navigate to reschedule interview', () => {
    const interview = mockInterviews[0];
    component.rescheduleInterview(interview);
    
    expect(router.navigate).toHaveBeenCalledWith(['/hr/schedule'], { 
      queryParams: { reschedule: interview.id } 
    });
  });

  it('should navigate to schedule new interview', () => {
    component.scheduleInterview();
    
    expect(router.navigate).toHaveBeenCalledWith(['/hr/schedule']);
  });

  it('should navigate to view feedback', () => {
    const interview = mockInterviews[1]; // Completed interview
    component.viewFeedback(interview);
    
    expect(router.navigate).toHaveBeenCalledWith(['/hr/reports'], { 
      queryParams: { interview: interview.id } 
    });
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

  it('should not cancel interview when confirmation is declined', () => {
    const interview = mockInterviews[0];
    const dialogRef = { afterClosed: () => of(false) };
    dialog.open.and.returnValue(dialogRef as any);

    component.cancelInterview(interview);

    expect(dialog.open).toHaveBeenCalled();
    expect(hrService.cancelInterview).not.toHaveBeenCalled();
  });

  it('should join meeting when link is available', () => {
    const interview = mockInterviews[0];
    spyOn(window, 'open');

    component.joinMeeting(interview);

    expect(window.open).toHaveBeenCalledWith(interview.meetingLink, '_blank');
  });

  it('should show error when meeting link is not available', () => {
    const interview = { ...mockInterviews[0], meetingLink: '' };

    component.joinMeeting(interview);

    expect(notificationService.showError).toHaveBeenCalledWith('Meeting link not available');
  });

  it('should view resume in new window', () => {
    const interview = { ...mockInterviews[0], candidateResumeUrl: 'https://example.com/resume.pdf' };
    spyOn(window, 'open');

    component.viewResume(interview);

    expect(window.open).toHaveBeenCalledWith(interview.candidateResumeUrl, '_blank');
  });

  it('should handle search with filter reset', () => {
    spyOn(component, 'loadInterviews');
    
    component.searchTerm = 'test';
    component.pageIndex = 2;
    component.onSearch();

    expect(component.pageIndex).toBe(0);
    expect(component.loadInterviews).toHaveBeenCalled();
  });

  it('should apply filters with page reset', () => {
    spyOn(component, 'loadInterviews');
    
    component.selectedStatus = 'Completed';
    component.pageIndex = 2;
    component.onFilterChange();

    expect(component.pageIndex).toBe(0);
    expect(component.loadInterviews).toHaveBeenCalled();
  });

  it('should clear all filters', () => {
    spyOn(component, 'loadInterviews');
    
    component.searchTerm = 'test';
    component.selectedStatus = 'Completed';
    component.selectedInterviewer = '1';
    component.selectedExperienceLevel = 'Senior';
    component.selectedTechnology = 'React';
    component.dateFrom = new Date();
    component.dateTo = new Date();
    component.pageIndex = 2;
    
    component.clearFilters();

    expect(component.searchTerm).toBe('');
    expect(component.selectedStatus).toBe('');
    expect(component.selectedInterviewer).toBe('');
    expect(component.selectedExperienceLevel).toBe('');
    expect(component.selectedTechnology).toBe('');
    expect(component.dateFrom).toBeNull();
    expect(component.dateTo).toBeNull();
    expect(component.pageIndex).toBe(0);
    expect(component.loadInterviews).toHaveBeenCalled();
  });

  it('should handle pagination', () => {
    spyOn(component, 'loadInterviews');
    
    const pageEvent = { pageIndex: 1, pageSize: 20, length: 100 };
    component.onPageChange(pageEvent);

    expect(component.pageIndex).toBe(1);
    expect(component.pageSize).toBe(20);
    expect(component.loadInterviews).toHaveBeenCalled();
  });

  it('should export interviews', () => {
    component.selectedStatus = 'Completed';
    component.selectedInterviewer = '1';
    
    component.exportInterviews();

    expect(notificationService.showInfo).toHaveBeenCalledWith('Export functionality will be implemented');
  });

  it('should close details dialog', () => {
    component.showDetails = true;
    component.selectedInterview = mockInterviews[0];

    component.closeDetails();

    expect(component.showDetails).toBe(false);
    expect(component.selectedInterview).toBeNull();
  });

  it('should handle load interviews error', () => {
    hrService.getInterviews.and.returnValue(throwError('Error'));
    
    component.ngOnInit();

    expect(notificationService.showError).toHaveBeenCalledWith('Failed to load interviews');
    expect(loadingService.setLoading).toHaveBeenCalledWith(false);
  });

  it('should handle load interviewers error', () => {
    hrService.getInterviewers.and.returnValue(throwError('Error'));
    
    component.ngOnInit();

    expect(notificationService.showError).toHaveBeenCalledWith('Failed to load interviewers');
  });

  it('should handle load technologies error', () => {
    hrService.getTechnologies.and.returnValue(throwError('Error'));
    
    component.ngOnInit();

    expect(notificationService.showError).toHaveBeenCalledWith('Failed to load technologies');
  });

  it('should handle cancel interview error', () => {
    const interview = mockInterviews[0];
    const dialogRef = { afterClosed: () => of(true) };
    dialog.open.and.returnValue(dialogRef as any);

    hrService.cancelInterview.and.returnValue(throwError('Error'));

    component.cancelInterview(interview);

    expect(notificationService.showError).toHaveBeenCalledWith('Failed to cancel interview');
    expect(loadingService.setLoading).toHaveBeenCalledWith(false);
  });

  it('should load interviews with correct filters', () => {
    component.searchTerm = 'test';
    component.selectedStatus = 'Completed';
    component.selectedInterviewer = '1';
    component.selectedExperienceLevel = 'Senior';
    component.selectedTechnology = 'React';
    component.dateFrom = new Date('2024-01-01');
    component.dateTo = new Date('2024-01-31');
    component.pageIndex = 1;
    component.pageSize = 20;

    component.loadInterviews();

    expect(hrService.getInterviews).toHaveBeenCalledWith({
      pageNumber: 2,
      pageSize: 20,
      searchTerm: 'test',
      status: 'Completed',
      interviewerId: '1',
      experienceLevel: 'Senior',
      technology: 'React',
      dateFrom: '2024-01-01',
      dateTo: '2024-01-31'
    });
  });
});