import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { AnalyticsComponent } from './analytics.component';
import { AdminService } from '../../../core/services/admin.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { SharedModule } from '../../../shared/shared.module';
import { 
  AnalyticsSummary,
  InterviewAnalytics,
  AIUsageAnalytics,
  UserAnalytics
} from '../../../core/models/admin.models';
import { ApiResponse } from '../../../core/models/common.models';

describe('AnalyticsComponent', () => {
  let component: AnalyticsComponent;
  let fixture: ComponentFixture<AnalyticsComponent>;
  let mockAdminService: jasmine.SpyObj<AdminService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;
  let mockLoadingService: jasmine.SpyObj<LoadingService>;

  const mockSummary: AnalyticsSummary = {
    totalUsers: 25,
    totalInterviews: 150,
    totalQuestions: 500,
    aiUsageCount: 1200,
    aiCostTotal: 45.67,
    activeUsersCount: 20
  };

  const mockInterviewAnalytics: InterviewAnalytics = {
    totalInterviews: 150,
    completedInterviews: 140,
    averageRating: 7.5,
    interviewsByMonth: [
      { month: '2024-01', count: 45 },
      { month: '2024-02', count: 55 },
      { month: '2024-03', count: 50 }
    ],
    interviewsByRole: [
      { role: 'HR', count: 75 },
      { role: 'Interviewer', count: 75 }
    ],
    topTechnologies: [
      { technology: 'JavaScript', count: 60 },
      { technology: 'Python', count: 45 },
      { technology: 'Java', count: 30 },
      { technology: 'React', count: 25 },
      { technology: 'Node.js', count: 20 }
    ]
  };

  const mockAIUsageAnalytics: AIUsageAnalytics = {
    totalRequests: 1200,
    totalCost: 45.67,
    requestsByProvider: [
      { provider: 'OpenAI', requests: 800, successRate: 98.5 },
      { provider: 'Claude', requests: 300, successRate: 96.2 },
      { provider: 'Gemini', requests: 100, successRate: 94.8 }
    ],
    costByProvider: [
      { provider: 'OpenAI', cost: 30.45, percentage: 66.7 },
      { provider: 'Claude', cost: 12.22, percentage: 26.8 },
      { provider: 'Gemini', cost: 3.00, percentage: 6.5 }
    ],
    usageByMonth: [
      { month: '2024-01', requests: 350, cost: 12.45 },
      { month: '2024-02', requests: 420, cost: 15.67 },
      { month: '2024-03', requests: 430, cost: 17.55 }
    ],
    topUsers: [
      { userId: '1', userName: 'John Doe', requests: 150, cost: 8.50 },
      { userId: '2', userName: 'Jane Smith', requests: 120, cost: 6.75 },
      { userId: '3', userName: 'Bob Johnson', requests: 100, cost: 5.25 }
    ]
  };

  const mockUserAnalytics: UserAnalytics = {
    totalUsers: 25,
    activeUsers: 20,
    usersByRole: [
      { role: 'HR', count: 8 },
      { role: 'Interviewer', count: 15 },
      { role: 'SuperAdmin', count: 2 }
    ],
    newUsersByMonth: [
      { month: '2024-01', count: 5 },
      { month: '2024-02', count: 8 },
      { month: '2024-03', count: 3 }
    ],
    userActivity: [
      { userId: '1', userName: 'John Doe', lastLoginAt: '2024-03-15T10:00:00Z', interviewsCount: 25, questionsCreated: 15 },
      { userId: '2', userName: 'Jane Smith', lastLoginAt: '2024-03-14T14:30:00Z', interviewsCount: 30, questionsCreated: 20 }
    ]
  };

  beforeEach(async () => {
    const adminServiceSpy = jasmine.createSpyObj('AdminService', [
      'getAnalyticsSummary',
      'getInterviewAnalytics',
      'getAIUsageAnalytics',
      'getUserAnalytics'
    ]);
    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'showError'
    ]);
    const loadingServiceSpy = jasmine.createSpyObj('LoadingService', ['setLoading']);

    await TestBed.configureTestingModule({
      imports: [
        AnalyticsComponent,
        SharedModule,
        ReactiveFormsModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: AdminService, useValue: adminServiceSpy },
        { provide: NotificationService, useValue: notificationServiceSpy },
        { provide: LoadingService, useValue: loadingServiceSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(AnalyticsComponent);
    component = fixture.componentInstance;
    mockAdminService = TestBed.inject(AdminService) as jasmine.SpyObj<AdminService>;
    mockNotificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    mockLoadingService = TestBed.inject(LoadingService) as jasmine.SpyObj<LoadingService>;

    // Setup default successful responses
    mockAdminService.getAnalyticsSummary.and.returnValue(of({ success: true, data: mockSummary }));
    mockAdminService.getInterviewAnalytics.and.returnValue(of({ success: true, data: mockInterviewAnalytics }));
    mockAdminService.getAIUsageAnalytics.and.returnValue(of({ success: true, data: mockAIUsageAnalytics }));
    mockAdminService.getUserAnalytics.and.returnValue(of({ success: true, data: mockUserAnalytics }));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize filter form with default date range', () => {
    fixture.detectChanges();

    const startDate = component.filterForm.get('startDate')?.value;
    const endDate = component.filterForm.get('endDate')?.value;

    expect(startDate).toBeInstanceOf(Date);
    expect(endDate).toBeInstanceOf(Date);
    expect(endDate.getTime()).toBeGreaterThan(startDate.getTime());
  });

  it('should load all analytics on init', () => {
    fixture.detectChanges();

    expect(mockAdminService.getAnalyticsSummary).toHaveBeenCalled();
    expect(mockAdminService.getInterviewAnalytics).toHaveBeenCalled();
    expect(mockAdminService.getAIUsageAnalytics).toHaveBeenCalled();
    expect(mockAdminService.getUserAnalytics).toHaveBeenCalled();
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(true);
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(false);

    expect(component.summary).toEqual(mockSummary);
    expect(component.interviewAnalytics).toEqual(mockInterviewAnalytics);
    expect(component.aiUsageAnalytics).toEqual(mockAIUsageAnalytics);
    expect(component.userAnalytics).toEqual(mockUserAnalytics);
  });

  it('should handle analytics loading error', () => {
    mockAdminService.getAnalyticsSummary.and.returnValue(throwError(() => new Error('API Error')));

    fixture.detectChanges();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('Failed to load analytics data');
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(false);
  });

  it('should apply date filter', () => {
    fixture.detectChanges();

    const startDate = new Date('2024-01-01');
    const endDate = new Date('2024-03-31');
    
    component.filterForm.patchValue({
      startDate,
      endDate
    });

    component.applyFilter();

    expect(mockAdminService.getInterviewAnalytics).toHaveBeenCalledWith('2024-01-01', '2024-03-31');
    expect(mockAdminService.getAIUsageAnalytics).toHaveBeenCalledWith('2024-01-01', '2024-03-31');
    expect(mockAdminService.getUserAnalytics).toHaveBeenCalledWith('2024-01-01', '2024-03-31');
  });

  it('should reset filter to default range', () => {
    fixture.detectChanges();

    // Change the dates first
    component.filterForm.patchValue({
      startDate: new Date('2024-01-01'),
      endDate: new Date('2024-01-31')
    });

    component.resetFilter();

    const startDate = component.filterForm.get('startDate')?.value;
    const endDate = component.filterForm.get('endDate')?.value;

    expect(startDate).toBeInstanceOf(Date);
    expect(endDate).toBeInstanceOf(Date);
    
    // Should be approximately 3 months difference
    const monthsDiff = (endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24 * 30);
    expect(monthsDiff).toBeCloseTo(3, 0);
  });

  it('should handle partial success responses', () => {
    // Mock some services to fail
    mockAdminService.getInterviewAnalytics.and.returnValue(of({ success: false, data: null }));
    mockAdminService.getAIUsageAnalytics.and.returnValue(throwError(() => new Error('API Error')));

    fixture.detectChanges();

    // Should still load successful responses
    expect(component.summary).toEqual(mockSummary);
    expect(component.userAnalytics).toEqual(mockUserAnalytics);
    
    // Failed responses should be null
    expect(component.interviewAnalytics).toBeNull();
    expect(component.aiUsageAnalytics).toBeNull();
  });

  it('should display summary statistics correctly', () => {
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    
    // Check if summary cards are rendered with correct values
    expect(compiled.textContent).toContain('25'); // Total users
    expect(compiled.textContent).toContain('150'); // Total interviews
    expect(compiled.textContent).toContain('500'); // Total questions
    expect(compiled.textContent).toContain('1,200'); // AI usage count
    expect(compiled.textContent).toContain('$45.67'); // AI cost total
    expect(compiled.textContent).toContain('20 active'); // Active users
  });

  it('should display interview analytics correctly', () => {
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    
    expect(compiled.textContent).toContain('140'); // Completed interviews
    expect(compiled.textContent).toContain('7.5/10'); // Average rating
    expect(compiled.textContent).toContain('JavaScript'); // Top technology
    expect(compiled.textContent).toContain('Python'); // Second technology
  });

  it('should display AI usage analytics correctly', () => {
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    
    expect(compiled.textContent).toContain('1,200'); // Total requests
    expect(compiled.textContent).toContain('$45.67'); // Total cost
    expect(compiled.textContent).toContain('OpenAI'); // Provider name
    expect(compiled.textContent).toContain('98.5% success'); // Success rate
  });

  it('should display user analytics correctly', () => {
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    
    expect(compiled.textContent).toContain('20'); // Active users
    expect(compiled.textContent).toContain('HR'); // Role
    expect(compiled.textContent).toContain('Interviewer'); // Role
    expect(compiled.textContent).toContain('John Doe'); // User name
    expect(compiled.textContent).toContain('Jane Smith'); // User name
  });

  it('should display top AI users correctly', () => {
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    
    expect(compiled.textContent).toContain('John Doe'); // Top user
    expect(compiled.textContent).toContain('150 requests'); // User requests
    expect(compiled.textContent).toContain('$8.50'); // User cost
  });

  it('should handle empty analytics data gracefully', () => {
    // Mock empty responses
    mockAdminService.getAnalyticsSummary.and.returnValue(of({ 
      success: true, 
      data: { ...mockSummary, totalUsers: 0, totalInterviews: 0 } 
    }));
    mockAdminService.getInterviewAnalytics.and.returnValue(of({ 
      success: true, 
      data: { ...mockInterviewAnalytics, topTechnologies: [] } 
    }));

    fixture.detectChanges();

    expect(component.summary?.totalUsers).toBe(0);
    expect(component.interviewAnalytics?.topTechnologies).toEqual([]);
    
    // Component should not crash with empty data
    expect(component).toBeTruthy();
  });

  it('should format dates correctly for API calls', () => {
    fixture.detectChanges();

    const testDate = new Date('2024-03-15T10:30:00Z');
    component.filterForm.patchValue({
      startDate: testDate,
      endDate: testDate
    });

    component.applyFilter();

    expect(mockAdminService.getInterviewAnalytics).toHaveBeenCalledWith('2024-03-15', '2024-03-15');
  });
});