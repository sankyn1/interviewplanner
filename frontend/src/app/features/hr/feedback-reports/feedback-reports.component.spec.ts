import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { ActivatedRoute } from '@angular/router';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { FeedbackReportsComponent } from './feedback-reports.component';
import { SharedModule } from '../../../shared/shared.module';
import { HRService } from '../../../core/services/hr.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { Feedback } from '../../../core/models/hr.models';
import { User } from '../../../core/models/auth.models';
import { ApiResponse } from '../../../core/models/common.models';

describe('FeedbackReportsComponent', () => {
  let component: FeedbackReportsComponent;
  let fixture: ComponentFixture<FeedbackReportsComponent>;
  let hrService: jasmine.SpyObj<HRService>;
  let notificationService: jasmine.SpyObj<NotificationService>;
  let loadingService: jasmine.SpyObj<LoadingService>;
  let dialog: jasmine.SpyObj<MatDialog>;
  let route: jasmine.SpyObj<ActivatedRoute>;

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

  const mockFeedback: Feedback[] = [
    {
      id: '1',
      interviewSessionId: 'session1',
      interviewerId: '1',
      technicalRating: 8,
      communicationRating: 7,
      overallRating: 8,
      interviewerFeedback: 'Great candidate with strong technical skills',
      createdAt: '2024-01-15T12:00:00Z',
      interviewer: mockInterviewers[0],
      aiAssessment: {
        technicalSkills: [
          {
            technology: 'JavaScript',
            proficiencyLevel: 'Advanced',
            score: 8,
            evidence: ['Solved complex problems', 'Good understanding of concepts']
          }
        ],
        communicationSkills: {
          clarity: 7,
          articulation: 8,
          responsiveness: 7,
          overallScore: 7,
          notes: 'Clear communication'
        },
        overallRecommendation: 'Hire',
        summary: 'Strong candidate with good technical and communication skills',
        strengths: ['Technical expertise', 'Problem solving'],
        areasForImprovement: ['Could improve on system design'],
        confidenceScore: 0.85
      },
      interviewSession: {
        id: 'session1',
        interviewId: 'interview1',
        startedAt: '2024-01-15T10:00:00Z',
        endedAt: '2024-01-15T11:00:00Z',
        status: 'Completed',
        interview: {
          id: 'interview1',
          hrId: 'hr1',
          interviewerId: '1',
          candidateName: 'Jane Smith',
          candidateEmail: 'jane@test.com',
          requiredTechnologies: ['JavaScript', 'Angular'],
          experienceLevel: 'Mid',
          scheduledAt: '2024-01-15T10:00:00Z',
          status: 'Completed',
          meetingLink: 'https://meet.example.com/123',
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z'
        }
      }
    },
    {
      id: '2',
      interviewSessionId: 'session2',
      interviewerId: '1',
      technicalRating: 6,
      communicationRating: 8,
      overallRating: 7,
      interviewerFeedback: 'Good communication but needs technical improvement',
      createdAt: '2024-01-16T14:00:00Z',
      interviewer: mockInterviewers[0],
      interviewSession: {
        id: 'session2',
        interviewId: 'interview2',
        startedAt: '2024-01-16T13:00:00Z',
        endedAt: '2024-01-16T14:00:00Z',
        status: 'Completed',
        interview: {
          id: 'interview2',
          hrId: 'hr1',
          interviewerId: '1',
          candidateName: 'Bob Johnson',
          candidateEmail: 'bob@test.com',
          requiredTechnologies: ['React', 'TypeScript'],
          experienceLevel: 'Junior',
          scheduledAt: '2024-01-16T13:00:00Z',
          status: 'Completed',
          meetingLink: 'https://meet.example.com/456',
          createdAt: '2024-01-01T00:00:00Z',
          updatedAt: '2024-01-01T00:00:00Z'
        }
      }
    }
  ];

  beforeEach(async () => {
    const hrServiceSpy = jasmine.createSpyObj('HRService', [
      'getFeedback',
      'getInterviewers',
      'getFeedbackByInterview',
      'exportFeedbackReport'
    ]);
    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'showSuccess',
      'showError',
      'showInfo'
    ]);
    const loadingServiceSpy = jasmine.createSpyObj('LoadingService', ['setLoading']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);
    const routeSpy = jasmine.createSpyObj('ActivatedRoute', [], {
      queryParams: of({})
    });

    await TestBed.configureTestingModule({
      imports: [
        FeedbackReportsComponent,
        SharedModule,
        ReactiveFormsModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: HRService, useValue: hrServiceSpy },
        { provide: NotificationService, useValue: notificationServiceSpy },
        { provide: LoadingService, useValue: loadingServiceSpy },
        { provide: MatDialog, useValue: dialogSpy },
        { provide: ActivatedRoute, useValue: routeSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(FeedbackReportsComponent);
    component = fixture.componentInstance;
    hrService = TestBed.inject(HRService) as jasmine.SpyObj<HRService>;
    notificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    loadingService = TestBed.inject(LoadingService) as jasmine.SpyObj<LoadingService>;
    dialog = TestBed.inject(MatDialog) as jasmine.SpyObj<MatDialog>;
    route = TestBed.inject(ActivatedRoute) as jasmine.SpyObj<ActivatedRoute>;

    // Setup default spy returns
    hrService.getFeedback.and.returnValue(of({
      success: true,
      data: { data: mockFeedback, totalCount: 2, pageNumber: 1, pageSize: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false }
    } as ApiResponse<any>));
    hrService.getInterviewers.and.returnValue(of({
      success: true,
      data: { data: mockInterviewers, totalCount: 1, pageNumber: 1, pageSize: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false }
    } as ApiResponse<any>));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load feedback on init', () => {
    component.ngOnInit();
    expect(hrService.getFeedback).toHaveBeenCalled();
    expect(component.feedbackList).toEqual(mockFeedback);
    expect(component.totalCount).toBe(2);
  });

  it('should load interviewers on init', () => {
    component.ngOnInit();
    expect(hrService.getInterviewers).toHaveBeenCalled();
    expect(component.interviewers).toEqual(mockInterviewers);
  });

  it('should calculate average rating correctly', () => {
    component.feedbackList = mockFeedback;
    const average = component.getAverageRating();
    expect(average).toBe(7.5); // (8 + 7) / 2
  });

  it('should calculate high rating count correctly', () => {
    component.feedbackList = mockFeedback;
    const highRatingCount = component.getHighRatingCount();
    expect(highRatingCount).toBe(1); // Only first feedback has rating >= 8
  });

  it('should calculate AI assessment count correctly', () => {
    component.feedbackList = mockFeedback;
    const aiAssessmentCount = component.getAIAssessmentCount();
    expect(aiAssessmentCount).toBe(1); // Only first feedback has AI assessment
  });

  it('should return 0 for average rating when no feedback', () => {
    component.feedbackList = [];
    const average = component.getAverageRating();
    expect(average).toBe(0);
  });

  it('should open feedback details', () => {
    const feedback = mockFeedback[0];
    component.viewFeedback(feedback);
    
    expect(component.showDetails).toBe(true);
    expect(component.selectedFeedback).toBe(feedback);
  });

  it('should close feedback details', () => {
    component.showDetails = true;
    component.selectedFeedback = mockFeedback[0];

    component.closeDetails();

    expect(component.showDetails).toBe(false);
    expect(component.selectedFeedback).toBeNull();
  });

  it('should format recommendation correctly', () => {
    expect(component.formatRecommendation('StrongHire')).toBe('Strong Hire');
    expect(component.formatRecommendation('NoHire')).toBe('No Hire');
    expect(component.formatRecommendation('StrongNoHire')).toBe('Strong No Hire');
    expect(component.formatRecommendation('Hire')).toBe('Hire');
  });

  it('should handle search with filter reset', () => {
    spyOn(component, 'loadFeedback');
    
    component.searchTerm = 'test';
    component.pageIndex = 2;
    component.onSearch();

    expect(component.pageIndex).toBe(0);
    expect(component.loadFeedback).toHaveBeenCalled();
  });

  it('should apply filters with page reset', () => {
    spyOn(component, 'loadFeedback');
    
    component.selectedInterviewer = '1';
    component.pageIndex = 2;
    component.onFilterChange();

    expect(component.pageIndex).toBe(0);
    expect(component.loadFeedback).toHaveBeenCalled();
  });

  it('should clear all filters', () => {
    spyOn(component, 'loadFeedback');
    
    component.searchTerm = 'test';
    component.selectedInterviewer = '1';
    component.minRating = 8;
    component.pageIndex = 2;
    
    component.clearFilters();

    expect(component.searchTerm).toBe('');
    expect(component.selectedInterviewer).toBe('');
    expect(component.minRating).toBeNull();
    expect(component.pageIndex).toBe(0);
    expect(component.loadFeedback).toHaveBeenCalled();
  });

  it('should handle pagination', () => {
    spyOn(component, 'loadFeedback');
    
    const pageEvent = { pageIndex: 1, pageSize: 20, length: 100 };
    component.onPageChange(pageEvent);

    expect(component.pageIndex).toBe(1);
    expect(component.pageSize).toBe(20);
    expect(component.loadFeedback).toHaveBeenCalled();
  });

  it('should export feedback reports', () => {
    const mockBlob = new Blob(['test'], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
    hrService.exportFeedbackReport.and.returnValue(of(mockBlob));
    
    spyOn(window.URL, 'createObjectURL').and.returnValue('blob:url');
    spyOn(window.URL, 'revokeObjectURL');
    
    const mockLink = {
      href: '',
      download: '',
      click: jasmine.createSpy()
    };
    spyOn(document, 'createElement').and.returnValue(mockLink as any);

    component.selectedInterviewer = '1';
    component.minRating = 8;
    component.searchTerm = 'test';

    component.exportReports();

    expect(hrService.exportFeedbackReport).toHaveBeenCalledWith({
      interviewerId: '1',
      minRating: 8,
      searchTerm: 'test'
    });
    expect(mockLink.click).toHaveBeenCalled();
    expect(notificationService.showSuccess).toHaveBeenCalledWith('Reports exported successfully');
  });

  it('should handle export error', () => {
    hrService.exportFeedbackReport.and.returnValue(throwError('Error'));

    component.exportReports();

    expect(notificationService.showError).toHaveBeenCalledWith('Failed to export reports');
    expect(loadingService.setLoading).toHaveBeenCalledWith(false);
  });

  it('should export individual feedback', () => {
    const feedback = mockFeedback[0];
    
    component.exportFeedback(feedback);

    expect(notificationService.showInfo).toHaveBeenCalledWith('Exporting individual feedback report...');
  });

  it('should view interview details', () => {
    const feedback = mockFeedback[0];
    
    component.viewInterview(feedback);

    expect(notificationService.showInfo).toHaveBeenCalledWith('Navigating to interview details...');
  });

  it('should load specific interview feedback from query params', () => {
    const interviewId = 'interview1';
    const feedback = mockFeedback[0];
    
    route.queryParams = of({ interview: interviewId });
    hrService.getFeedbackByInterview.and.returnValue(of({
      success: true,
      data: feedback
    } as ApiResponse<Feedback>));

    component.ngOnInit();

    expect(hrService.getFeedbackByInterview).toHaveBeenCalledWith(interviewId);
    expect(component.selectedFeedback).toBe(feedback);
    expect(component.showDetails).toBe(true);
  });

  it('should handle load feedback error', () => {
    hrService.getFeedback.and.returnValue(throwError('Error'));
    
    component.ngOnInit();

    expect(notificationService.showError).toHaveBeenCalledWith('Failed to load feedback');
    expect(loadingService.setLoading).toHaveBeenCalledWith(false);
  });

  it('should handle load interviewers error', () => {
    hrService.getInterviewers.and.returnValue(throwError('Error'));
    
    component.ngOnInit();

    expect(notificationService.showError).toHaveBeenCalledWith('Failed to load interviewers');
  });

  it('should handle load interview feedback error', () => {
    const interviewId = 'interview1';
    route.queryParams = of({ interview: interviewId });
    hrService.getFeedbackByInterview.and.returnValue(throwError('Error'));

    component.ngOnInit();

    expect(notificationService.showError).toHaveBeenCalledWith('Failed to load interview feedback');
  });

  it('should load feedback with correct filters', () => {
    component.searchTerm = 'test';
    component.selectedInterviewer = '1';
    component.minRating = 8;
    component.pageIndex = 1;
    component.pageSize = 20;

    component.loadFeedback();

    expect(hrService.getFeedback).toHaveBeenCalledWith({
      pageNumber: 2,
      pageSize: 20,
      searchTerm: 'test',
      interviewerId: '1',
      minRating: 8
    });
  });
});