import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { QuestionBankComponent } from './question-bank.component';
import { AdminService } from '../../../core/services/admin.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { SharedModule } from '../../../shared/shared.module';
import { Question, CreateQuestionRequest, UpdateQuestionRequest } from '../../../core/models/admin.models';
import { ApiResponse, PaginatedResponse } from '../../../core/models/common.models';

describe('QuestionBankComponent', () => {
  let component: QuestionBankComponent;
  let fixture: ComponentFixture<QuestionBankComponent>;
  let mockAdminService: jasmine.SpyObj<AdminService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;
  let mockLoadingService: jasmine.SpyObj<LoadingService>;
  let mockDialog: jasmine.SpyObj<MatDialog>;

  const mockQuestions: Question[] = [
    {
      id: '1',
      technology: 'JavaScript',
      difficulty: 'Medium',
      type: 'Technical',
      questionText: 'What is closure in JavaScript?',
      answer: 'A closure is a function that has access to variables in its outer scope...',
      metadata: {
        tags: ['closure', 'scope'],
        estimatedTime: 15,
        hints: ['Think about lexical scoping'],
        followUpQuestions: ['Can you give an example?']
      },
      createdBy: '1',
      createdByName: 'John Doe',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z'
    },
    {
      id: '2',
      technology: 'Python',
      difficulty: 'Hard',
      type: 'Coding',
      questionText: 'Implement a binary search algorithm',
      answer: 'def binary_search(arr, target): ...',
      metadata: {
        tags: ['algorithms', 'search'],
        estimatedTime: 30
      },
      createdBy: '2',
      createdByName: 'Jane Smith',
      createdAt: '2024-01-02T00:00:00Z',
      updatedAt: '2024-01-02T00:00:00Z'
    }
  ];

  const mockTechnologies = ['JavaScript', 'Python', 'Java', 'React', 'Node.js'];

  const mockPaginatedResponse: PaginatedResponse<Question> = {
    data: mockQuestions,
    totalCount: 2,
    pageNumber: 1,
    pageSize: 10,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false
  };

  beforeEach(async () => {
    const adminServiceSpy = jasmine.createSpyObj('AdminService', [
      'getQuestions',
      'getTechnologies',
      'createQuestion',
      'updateQuestion',
      'deleteQuestion',
      'bulkDeleteQuestions'
    ]);
    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'showSuccess',
      'showError'
    ]);
    const loadingServiceSpy = jasmine.createSpyObj('LoadingService', ['setLoading']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);

    await TestBed.configureTestingModule({
      imports: [
        QuestionBankComponent,
        SharedModule,
        ReactiveFormsModule,
        NoopAnimationsModule
      ],
      providers: [
        { provide: AdminService, useValue: adminServiceSpy },
        { provide: NotificationService, useValue: notificationServiceSpy },
        { provide: LoadingService, useValue: loadingServiceSpy },
        { provide: MatDialog, useValue: dialogSpy }
      ]
    }).compileComponents();

    fixture = TestBed.createComponent(QuestionBankComponent);
    component = fixture.componentInstance;
    mockAdminService = TestBed.inject(AdminService) as jasmine.SpyObj<AdminService>;
    mockNotificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    mockLoadingService = TestBed.inject(LoadingService) as jasmine.SpyObj<LoadingService>;
    mockDialog = TestBed.inject(MatDialog) as jasmine.SpyObj<MatDialog>;

    mockAdminService.getQuestions.and.returnValue(of({ success: true, data: mockPaginatedResponse }));
    mockAdminService.getTechnologies.and.returnValue(of({ success: true, data: mockTechnologies }));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load questions and technologies on init', () => {
    fixture.detectChanges();

    expect(mockAdminService.getQuestions).toHaveBeenCalled();
    expect(mockAdminService.getTechnologies).toHaveBeenCalled();
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(true);
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(false);
    expect(component.questions).toEqual(mockQuestions);
    expect(component.technologies).toEqual(mockTechnologies);
    expect(component.totalCount).toBe(2);
  });

  it('should handle load questions error', () => {
    mockAdminService.getQuestions.and.returnValue(throwError(() => new Error('API Error')));

    fixture.detectChanges();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('Failed to load questions');
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(false);
  });

  it('should handle load technologies error', () => {
    mockAdminService.getTechnologies.and.returnValue(throwError(() => new Error('API Error')));

    fixture.detectChanges();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('Failed to load technologies');
  });

  it('should open add question form', () => {
    fixture.detectChanges();

    component.addQuestion();

    expect(component.showForm).toBe(true);
    expect(component.editingQuestion).toBeNull();
    expect(component.questionForm.get('technology')?.value).toBe('');
  });

  it('should open edit question form', () => {
    fixture.detectChanges();
    const question = mockQuestions[0];

    component.editQuestion(question);

    expect(component.showForm).toBe(true);
    expect(component.editingQuestion).toBe(question);
    expect(component.questionForm.get('technology')?.value).toBe(question.technology);
    expect(component.questionForm.get('questionText')?.value).toBe(question.questionText);
    expect(component.questionForm.get('tags')?.value).toBe('closure, scope');
  });

  it('should open question preview', () => {
    fixture.detectChanges();
    const question = mockQuestions[0];

    component.previewQuestion(question);

    expect(component.showPreview).toBe(true);
    expect(component.previewQuestion).toBe(question);
  });

  it('should create new question', () => {
    const newQuestion: Question = { ...mockQuestions[0], id: '3' };
    const createResponse: ApiResponse<Question> = {
      success: true,
      data: newQuestion
    };
    mockAdminService.createQuestion.and.returnValue(of(createResponse));

    fixture.detectChanges();
    component.addQuestion();

    // Fill form
    component.questionForm.patchValue({
      technology: 'JavaScript',
      difficulty: 'Medium',
      type: 'Technical',
      questionText: 'What is a promise?',
      answer: 'A promise is an object representing...',
      tags: 'promise, async',
      estimatedTime: '20'
    });

    component.onSubmit();

    expect(mockAdminService.createQuestion).toHaveBeenCalledWith(jasmine.objectContaining({
      technology: 'JavaScript',
      difficulty: 'Medium',
      type: 'Technical',
      questionText: 'What is a promise?',
      answer: 'A promise is an object representing...',
      metadata: jasmine.objectContaining({
        tags: ['promise', 'async'],
        estimatedTime: 20
      })
    }));
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('Question created successfully');
    expect(component.showForm).toBe(false);
  });

  it('should update existing question', () => {
    const updatedQuestion: Question = { ...mockQuestions[0], questionText: 'Updated question' };
    const updateResponse: ApiResponse<Question> = {
      success: true,
      data: updatedQuestion
    };
    mockAdminService.updateQuestion.and.returnValue(of(updateResponse));

    fixture.detectChanges();
    component.editQuestion(mockQuestions[0]);

    component.questionForm.patchValue({
      questionText: 'Updated question'
    });

    component.onSubmit();

    expect(mockAdminService.updateQuestion).toHaveBeenCalledWith(jasmine.objectContaining({
      id: mockQuestions[0].id,
      questionText: 'Updated question'
    }));
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('Question updated successfully');
    expect(component.showForm).toBe(false);
  });

  it('should delete question with confirmation', () => {
    const deleteResponse: ApiResponse<void> = { success: true, data: undefined };
    mockAdminService.deleteQuestion.and.returnValue(of(deleteResponse));
    
    const dialogRef = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRef.afterClosed.and.returnValue(of(true));
    mockDialog.open.and.returnValue(dialogRef);

    fixture.detectChanges();

    component.deleteQuestion(mockQuestions[0]);

    expect(mockDialog.open).toHaveBeenCalled();
    expect(mockAdminService.deleteQuestion).toHaveBeenCalledWith(mockQuestions[0].id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('Question deleted successfully');
  });

  it('should bulk delete questions', () => {
    const deleteResponse: ApiResponse<void> = { success: true, data: undefined };
    mockAdminService.bulkDeleteQuestions.and.returnValue(of(deleteResponse));
    
    const dialogRef = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRef.afterClosed.and.returnValue(of(true));
    mockDialog.open.and.returnValue(dialogRef);

    fixture.detectChanges();
    component.selectedQuestions = ['1', '2'];

    component.bulkDelete();

    expect(mockDialog.open).toHaveBeenCalled();
    expect(mockAdminService.bulkDeleteQuestions).toHaveBeenCalledWith(['1', '2']);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('2 questions deleted successfully');
    expect(component.selectedQuestions).toEqual([]);
  });

  it('should handle search', () => {
    fixture.detectChanges();
    component.searchTerm = 'closure';

    component.onSearch();

    expect(component.pageIndex).toBe(0);
    expect(mockAdminService.getQuestions).toHaveBeenCalledWith(jasmine.objectContaining({
      searchTerm: 'closure'
    }));
  });

  it('should handle filter changes', () => {
    fixture.detectChanges();
    component.selectedTechnology = 'JavaScript';
    component.selectedDifficulty = 'Medium';

    component.onFilterChange();

    expect(component.pageIndex).toBe(0);
    expect(mockAdminService.getQuestions).toHaveBeenCalledWith(jasmine.objectContaining({
      technology: 'JavaScript',
      difficulty: 'Medium'
    }));
  });

  it('should clear filters', () => {
    fixture.detectChanges();
    component.searchTerm = 'test';
    component.selectedTechnology = 'JavaScript';
    component.selectedDifficulty = 'Medium';
    component.selectedType = 'Technical';

    component.clearFilters();

    expect(component.searchTerm).toBe('');
    expect(component.selectedTechnology).toBe('');
    expect(component.selectedDifficulty).toBe('');
    expect(component.selectedType).toBe('');
    expect(component.pageIndex).toBe(0);
  });

  it('should handle page change', () => {
    fixture.detectChanges();

    const pageEvent = { pageIndex: 1, pageSize: 20, length: 100 };
    component.onPageChange(pageEvent);

    expect(component.pageIndex).toBe(1);
    expect(component.pageSize).toBe(20);
    expect(mockAdminService.getQuestions).toHaveBeenCalled();
  });

  it('should parse metadata correctly when creating question', () => {
    const createResponse: ApiResponse<Question> = {
      success: true,
      data: mockQuestions[0]
    };
    mockAdminService.createQuestion.and.returnValue(of(createResponse));

    fixture.detectChanges();
    component.addQuestion();

    component.questionForm.patchValue({
      technology: 'JavaScript',
      difficulty: 'Medium',
      type: 'Technical',
      questionText: 'Test question',
      answer: 'Test answer',
      tags: 'tag1, tag2, tag3',
      estimatedTime: '25',
      hints: 'Hint 1\nHint 2\nHint 3',
      followUpQuestions: 'Follow up 1\nFollow up 2'
    });

    component.onSubmit();

    expect(mockAdminService.createQuestion).toHaveBeenCalledWith(jasmine.objectContaining({
      metadata: {
        tags: ['tag1', 'tag2', 'tag3'],
        estimatedTime: 25,
        hints: ['Hint 1', 'Hint 2', 'Hint 3'],
        followUpQuestions: ['Follow up 1', 'Follow up 2']
      }
    }));
  });

  it('should handle empty metadata fields', () => {
    const createResponse: ApiResponse<Question> = {
      success: true,
      data: mockQuestions[0]
    };
    mockAdminService.createQuestion.and.returnValue(of(createResponse));

    fixture.detectChanges();
    component.addQuestion();

    component.questionForm.patchValue({
      technology: 'JavaScript',
      difficulty: 'Medium',
      type: 'Technical',
      questionText: 'Test question',
      answer: 'Test answer',
      tags: '',
      estimatedTime: '',
      hints: '',
      followUpQuestions: ''
    });

    component.onSubmit();

    expect(mockAdminService.createQuestion).toHaveBeenCalledWith(jasmine.objectContaining({
      metadata: undefined
    }));
  });

  it('should close form and reset', () => {
    fixture.detectChanges();
    component.addQuestion();
    
    expect(component.showForm).toBe(true);

    component.closeForm();

    expect(component.showForm).toBe(false);
    expect(component.editingQuestion).toBeNull();
  });

  it('should close preview', () => {
    fixture.detectChanges();
    component.previewQuestion(mockQuestions[0]);
    
    expect(component.showPreview).toBe(true);

    component.closePreview();

    expect(component.showPreview).toBe(false);
    expect(component.previewQuestion).toBeNull();
  });

  it('should validate form before submission', () => {
    fixture.detectChanges();
    component.addQuestion();

    // Form should be invalid initially
    expect(component.questionForm.valid).toBe(false);

    component.onSubmit();

    // Should not call service if form is invalid
    expect(mockAdminService.createQuestion).not.toHaveBeenCalled();
  });

  it('should handle create question error', () => {
    mockAdminService.createQuestion.and.returnValue(throwError(() => new Error('API Error')));

    fixture.detectChanges();
    component.addQuestion();

    component.questionForm.patchValue({
      technology: 'JavaScript',
      difficulty: 'Medium',
      type: 'Technical',
      questionText: 'Test question',
      answer: 'Test answer'
    });

    component.onSubmit();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('Failed to create question');
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(false);
  });

  it('should not allow bulk delete when no questions selected', () => {
    fixture.detectChanges();
    component.selectedQuestions = [];

    component.bulkDelete();

    expect(mockDialog.open).not.toHaveBeenCalled();
    expect(mockAdminService.bulkDeleteQuestions).not.toHaveBeenCalled();
  });

  it('should display question metadata in preview', () => {
    fixture.detectChanges();
    const questionWithMetadata = mockQuestions[0]; // Has metadata
    
    component.previewQuestion(questionWithMetadata);
    fixture.detectChanges();

    const compiled = fixture.nativeElement as HTMLElement;
    
    expect(compiled.textContent).toContain('closure');
    expect(compiled.textContent).toContain('scope');
    expect(compiled.textContent).toContain('15 minutes');
    expect(compiled.textContent).toContain('Think about lexical scoping');
    expect(compiled.textContent).toContain('Can you give an example?');
  });
});