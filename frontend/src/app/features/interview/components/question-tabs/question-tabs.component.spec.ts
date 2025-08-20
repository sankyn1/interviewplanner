import { ComponentFixture, TestBed } from '@angular/core/testing';
import { MatSnackBarModule } from '@angular/material/snack-bar';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, BehaviorSubject } from 'rxjs';

import { QuestionTabsComponent } from './question-tabs.component';
import { InterviewService } from '../../../../core/services/interview.service';
import { Question } from '../../../../core/models/interview.models';
import { ApiResponse } from '../../../../core/models/common.models';

describe('QuestionTabsComponent', () => {
  let component: QuestionTabsComponent;
  let fixture: ComponentFixture<QuestionTabsComponent>;
  let mockInterviewService: jasmine.SpyObj<InterviewService>;

  const mockDatabaseQuestions: Question[] = [
    {
      id: '1',
      technology: 'JavaScript',
      difficulty: 'Medium',
      type: 'Technical',
      questionText: 'What is closure in JavaScript?',
      answer: 'A closure is a function that has access to variables in its outer scope.',
      source: 'Database',
      createdAt: '2023-01-01T00:00:00Z'
    },
    {
      id: '2',
      technology: 'React',
      difficulty: 'Hard',
      type: 'Technical',
      questionText: 'Explain React hooks',
      answer: 'Hooks are functions that let you use state and lifecycle features.',
      source: 'Database',
      createdAt: '2023-01-01T00:00:00Z'
    }
  ];

  const mockAIQuestions: Question[] = [
    {
      id: '3',
      technology: 'JavaScript',
      difficulty: 'Medium',
      type: 'Technical',
      questionText: 'How would you optimize this code?',
      source: 'AIGenerated',
      metadata: {
        context: 'Performance optimization',
        hints: ['Consider time complexity', 'Look for redundant operations']
      }
    }
  ];

  beforeEach(async () => {
    const interviewSpy = jasmine.createSpyObj('InterviewService', [
      'getDatabaseQuestions',
      'generateQuestions',
      'generateFollowUpQuestion',
      'getCurrentInterview',
      'sendQuestionUpdate'
    ], {
      questions$: new BehaviorSubject(mockAIQuestions[0])
    });

    await TestBed.configureTestingModule({
      imports: [
        QuestionTabsComponent,
        MatSnackBarModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: InterviewService, useValue: interviewSpy }
      ]
    }).compileComponents();

    mockInterviewService = TestBed.inject(InterviewService) as jasmine.SpyObj<InterviewService>;
    
    fixture = TestBed.createComponent(QuestionTabsComponent);
    component = fixture.componentInstance;
    
    // Set up component inputs
    component.technologies = ['JavaScript', 'React'];
    component.experienceLevel = 'Mid';
    component.candidateResume = 'Sample resume content';
  });

  beforeEach(() => {
    // Setup default mock returns
    const successResponse: ApiResponse<Question[]> = {
      success: true,
      data: mockDatabaseQuestions
    };
    
    mockInterviewService.getDatabaseQuestions.and.returnValue(of(successResponse));
    mockInterviewService.getCurrentInterview.and.returnValue(null);
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load database questions on init', async () => {
    await component.ngOnInit();
    
    expect(mockInterviewService.getDatabaseQuestions).toHaveBeenCalledWith(['JavaScript', 'React']);
    expect(component.databaseQuestions).toEqual(mockDatabaseQuestions);
  });

  it('should group questions by technology', async () => {
    await component.loadDatabaseQuestions();
    
    expect(component.groupedDatabaseQuestions).toHaveLength(2);
    expect(component.groupedDatabaseQuestions[0].technology).toBe('JavaScript');
    expect(component.groupedDatabaseQuestions[1].technology).toBe('React');
  });

  it('should generate AI questions', async () => {
    const mockResponse: ApiResponse<any> = {
      success: true,
      data: {
        questions: mockAIQuestions,
        provider: 'OpenAI',
        tokensUsed: 100,
        cost: 0.01
      }
    };
    
    mockInterviewService.generateQuestions.and.returnValue(of(mockResponse));
    
    await component.generateAIQuestions();
    
    expect(mockInterviewService.generateQuestions).toHaveBeenCalledWith({
      technologies: ['JavaScript', 'React'],
      experienceLevel: 'Mid',
      candidateResume: 'Sample resume content',
      questionCount: 5
    });
    expect(component.aiQuestions).toEqual(mockAIQuestions);
  });

  it('should generate follow-up question', async () => {
    const baseQuestion = mockDatabaseQuestions[0];
    const followUpQuestion = { ...mockAIQuestions[0], id: '4' };
    
    const mockResponse: ApiResponse<Question> = {
      success: true,
      data: followUpQuestion
    };
    
    mockInterviewService.generateFollowUpQuestion.and.returnValue(of(mockResponse));
    
    await component.generateFollowUp(baseQuestion);
    
    expect(mockInterviewService.generateFollowUpQuestion).toHaveBeenCalledWith({
      context: baseQuestion.questionText,
      currentQuestion: baseQuestion,
      technologies: ['JavaScript', 'React'],
      experienceLevel: 'Mid'
    });
    expect(component.aiQuestions).toContain(followUpQuestion);
  });

  it('should select question and emit event', () => {
    spyOn(component.questionSelected, 'emit');
    const question = mockDatabaseQuestions[0];
    
    component.selectQuestion(question);
    
    expect(component.selectedQuestion).toBe(question);
    expect(component.questionSelected.emit).toHaveBeenCalledWith(question);
  });

  it('should clear selection', () => {
    component.selectedQuestion = mockDatabaseQuestions[0];
    
    component.clearSelection();
    
    expect(component.selectedQuestion).toBeUndefined();
  });

  it('should toggle answer visibility', () => {
    const questionId = '1';
    
    expect(component.showAnswers[questionId]).toBeFalsy();
    
    component.toggleAnswer(questionId);
    expect(component.showAnswers[questionId]).toBe(true);
    
    component.toggleAnswer(questionId);
    expect(component.showAnswers[questionId]).toBe(false);
  });

  it('should track questions by ID', () => {
    const question = mockDatabaseQuestions[0];
    const result = component.trackByQuestionId(0, question);
    
    expect(result).toBe(question.id);
  });

  it('should handle tab change', () => {
    spyOn(component, 'generateAIQuestions');
    
    // Switch to AI tab (index 1) with no existing AI questions
    component.aiQuestions = [];
    component.onTabChange({ index: 1 });
    
    expect(component.selectedTabIndex).toBe(1);
    expect(component.generateAIQuestions).toHaveBeenCalled();
  });

  it('should handle empty technologies gracefully', async () => {
    component.technologies = [];
    
    await component.loadDatabaseQuestions();
    
    expect(mockInterviewService.getDatabaseQuestions).not.toHaveBeenCalled();
  });

  it('should handle API errors gracefully', async () => {
    const errorResponse: ApiResponse<Question[]> = {
      success: false,
      data: [],
      errors: ['Database error']
    };
    
    mockInterviewService.getDatabaseQuestions.and.returnValue(of(errorResponse));
    
    await component.loadDatabaseQuestions();
    
    expect(component.databaseQuestions).toEqual([]);
  });

  it('should sort questions by difficulty', async () => {
    const unsortedQuestions: Question[] = [
      { ...mockDatabaseQuestions[0], difficulty: 'Hard' },
      { ...mockDatabaseQuestions[0], difficulty: 'Easy' },
      { ...mockDatabaseQuestions[0], difficulty: 'Medium' }
    ];
    
    const successResponse: ApiResponse<Question[]> = {
      success: true,
      data: unsortedQuestions
    };
    
    mockInterviewService.getDatabaseQuestions.and.returnValue(of(successResponse));
    
    await component.loadDatabaseQuestions();
    
    const jsGroup = component.groupedDatabaseQuestions.find(g => g.technology === 'JavaScript');
    expect(jsGroup?.questions[0].difficulty).toBe('Easy');
    expect(jsGroup?.questions[1].difficulty).toBe('Medium');
    expect(jsGroup?.questions[2].difficulty).toBe('Hard');
  });

  it('should listen for new AI questions', () => {
    const newQuestion = { ...mockAIQuestions[0], id: '5' };
    
    component.ngOnInit();
    
    // Simulate new AI question from service
    (mockInterviewService.questions$ as BehaviorSubject<Question>).next(newQuestion);
    
    expect(component.aiQuestions).toContain(newQuestion);
  });
});