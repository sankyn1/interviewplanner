import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { Sort } from '@angular/material/sort';
import { Subject, takeUntil } from 'rxjs';

import { SharedModule } from '../../../shared/shared.module';
import { AdminService } from '../../../core/services/admin.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { 
  Question, 
  CreateQuestionRequest, 
  UpdateQuestionRequest,
  QuestionFilters
} from '../../../core/models/admin.models';
import { DifficultyLevel, QuestionType, PaginationParams } from '../../../core/models/common.models';
import { TableColumn, TableAction } from '../../../shared/components/data-table/data-table.component';
import { PageAction } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-question-bank',
  standalone: true,
  imports: [CommonModule, SharedModule, ReactiveFormsModule],
  templateUrl:'./question-bank.component.html',
  styleUrls: ['question-bank.component.scss'],
})
export class QuestionBankComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  questions: Question[] = [];
  technologies: any;
  totalCount = 0;
  pageSize = 10;
  pageIndex = 0;
  searchTerm = '';
  selectedTechnology = '';
  selectedDifficulty = '';
  selectedType = '';
  selectedQuestions: string[] = [];
  
  showForm = false;
  showPreview = false;
  editingQuestion: Question | null = null;
  previewQuestion: Question | null = null;
  questionForm: FormGroup;

  tableColumns: TableColumn[] = [
    { key: 'technology', label: 'Technology', sortable: true },
    { key: 'type', label: 'Type', sortable: true },
    { key: 'difficulty', label: 'Difficulty', sortable: true },
    { key: 'questionText', label: 'Question', sortable: false },
    { key: 'createdByName', label: 'Created By', sortable: true },
    { key: 'createdAt', label: 'Created', type: 'date', sortable: true },
    { key: 'actions', label: 'Actions', type: 'actions' }
  ];

  tableActions: TableAction[] = [
    {
      label: 'Preview',
      icon: 'visibility',
      color: 'primary',
      action: (question: Question) => this.showQuestionPreview(question)
    },
    {
      label: 'Edit',
      icon: 'edit',
      color: 'primary',
      action: (question: Question) => this.editQuestion(question)
    },
    {
      label: 'Delete',
      icon: 'delete',
      color: 'warn',
      action: (question: Question) => this.deleteQuestion(question)
    }
  ];

  pageActions: PageAction[] = [
    {
      label: 'Add Question',
      icon: 'add',
      color: 'primary',
      action: () => this.addQuestion()
    }
  ];

  constructor(
    private fb: FormBuilder,
    private adminService: AdminService,
    private notificationService: NotificationService,
    private loadingService: LoadingService,
    private dialog: MatDialog
  ) {
    this.questionForm = this.createForm();
  }

  ngOnInit(): void {
    debugger;
    this.loadTechnologies();
    this.loadQuestions();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createForm(): FormGroup {
    return this.fb.group({
      technology: ['', Validators.required],
      difficulty: ['', Validators.required],
      type: ['', Validators.required],
      questionText: ['', Validators.required],
      answer: ['', Validators.required],
      tags: [''],
      estimatedTime: [''],
      hints: [''],
      followUpQuestions: ['']
    });
  }

  private loadTechnologies(): void {
    this.adminService.getTechnologies()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response) {
            this.technologies = response;
          }
        },
        error: (error) => {
          this.notificationService.showError('Failed to load technologies');
        }
      });
  }

  private loadQuestions(): void {
    this.loadingService.setLoading(true);
    
    const params: PaginationParams & QuestionFilters = {
      pageNumber: this.pageIndex + 1,
      pageSize: this.pageSize,
      searchTerm: this.searchTerm || undefined,
      technology: this.selectedTechnology || undefined,
      difficulty: this.selectedDifficulty as DifficultyLevel || undefined,
      type: this.selectedType as QuestionType || undefined
    };

    this.adminService.getQuestions(params)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response) {
            this.questions = response.items;
            this.totalCount = response.totalCount;
          }
          this.loadingService.setLoading(false);
        },
        error: (error) => {
          this.notificationService.showError('Failed to load questions');
          this.loadingService.setLoading(false);
        }
      });
  }

  onSearch(): void {
    this.pageIndex = 0;
    this.loadQuestions();
  }

  onFilterChange(): void {
    this.pageIndex = 0;
    this.loadQuestions();
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.selectedTechnology = '';
    this.selectedDifficulty = '';
    this.selectedType = '';
    this.pageIndex = 0;
    this.loadQuestions();
  }

  onSort(sort: Sort): void {
    // Implement sorting logic
    this.loadQuestions();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadQuestions();
  }

  addQuestion(): void {
    this.editingQuestion = null;
    this.questionForm.reset();
    this.showForm = true;
  }

  editQuestion(question: Question): void {
    this.editingQuestion = question;
    this.questionForm.patchValue({
      technology: question.technology,
      difficulty: question.difficulty,
      type: question.type,
      questionText: question.questionText,
      answer: question.answer,
      tags: question.metadata?.tags?.join(', ') || '',
      estimatedTime: question.metadata?.estimatedTime || '',
      hints: question.metadata?.hints?.join('\n') || '',
      followUpQuestions: question.metadata?.followUpQuestions?.join('\n') || ''
    });
    this.showForm = true;
  }

  showQuestionPreview(question: Question): void {
    this.previewQuestion = question;
    this.showPreview = true;
  }

  deleteQuestion(question: Question): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Question',
        message: `Are you sure you want to delete this question? This action cannot be undone.`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
        type: 'danger'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadingService.setLoading(true);
        this.adminService.deleteQuestion(question.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: (response) => {
              if (response.success) {
                this.notificationService.showSuccess('Question deleted successfully');
                this.loadQuestions();
              }
              this.loadingService.setLoading(false);
            },
            error: (error) => {
              this.notificationService.showError('Failed to delete question');
              this.loadingService.setLoading(false);
            }
          });
      }
    });
  }

  bulkDelete(): void {
    if (this.selectedQuestions.length === 0) {
      return;
    }

    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Questions',
        message: `Are you sure you want to delete ${this.selectedQuestions.length} selected questions? This action cannot be undone.`,
        confirmText: 'Delete All',
        cancelText: 'Cancel',
        type: 'danger'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadingService.setLoading(true);
        this.adminService.bulkDeleteQuestions(this.selectedQuestions)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: (response) => {
              if (response) {
                this.notificationService.showSuccess(`${this.selectedQuestions.length} questions deleted successfully`);
                this.selectedQuestions = [];
                this.loadQuestions();
              }
              this.loadingService.setLoading(false);
            },
            error: (error) => {
              this.notificationService.showError('Failed to delete questions');
              this.loadingService.setLoading(false);
            }
          });
      }
    });
  }

  closeForm(): void {
    this.showForm = false;
    this.editingQuestion = null;
    this.questionForm.reset();
  }

  closePreview(): void {
    this.showPreview = false;
    this.previewQuestion = null;
  }

  onSubmit(): void {
    if (!this.questionForm.valid) {
      return;
    }

    const formValue = this.questionForm.value;
    
    // Parse metadata
    const metadata = {
      tags: formValue.tags ? formValue.tags.split(',').map((tag: string) => tag.trim()).filter((tag: string) => tag) : undefined,
      estimatedTime: formValue.estimatedTime ? parseInt(formValue.estimatedTime) : undefined,
      hints: formValue.hints ? formValue.hints.split('\n').map((hint: string) => hint.trim()).filter((hint: string) => hint) : undefined,
      followUpQuestions: formValue.followUpQuestions ? formValue.followUpQuestions.split('\n').map((q: string) => q.trim()).filter((q: string) => q) : undefined
    };

    // Remove undefined properties
    Object.keys(metadata).forEach(key => {
      if (metadata[key as keyof typeof metadata] === undefined) {
        delete metadata[key as keyof typeof metadata];
      }
    });

    this.loadingService.setLoading(true);

    if (this.editingQuestion) {
      const request: UpdateQuestionRequest = {
        id: this.editingQuestion.id,
        technology: formValue.technology,
        difficulty: formValue.difficulty as DifficultyLevel,
        type: formValue.type as QuestionType,
        questionText: formValue.questionText,
        answer: formValue.answer,
        metadata: Object.keys(metadata).length > 0 ? metadata : undefined
      };

      this.adminService.updateQuestion(request)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response) {
              this.notificationService.showSuccess('Question updated successfully');
              this.closeForm();
              this.loadQuestions();
            }
            this.loadingService.setLoading(false);
          },
          error: (error) => {
            this.notificationService.showError('Failed to update question');
            this.loadingService.setLoading(false);
          }
        });
    } else {
      const request: CreateQuestionRequest = {
        technology: formValue.technology,
        difficulty: formValue.difficulty as DifficultyLevel,
        type: formValue.type as QuestionType,
        questionText: formValue.questionText,
        answer: formValue.answer,
        metadata: Object.keys(metadata).length > 0 ? metadata : undefined
      };

      this.adminService.createQuestion(request)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response) {
              this.notificationService.showSuccess('Question created successfully');
              this.closeForm();
              this.loadQuestions();
            }
            this.loadingService.setLoading(false);
          },
          error: (error) => {
            this.notificationService.showError('Failed to create question');
            this.loadingService.setLoading(false);
          }
        });
    }
  }
}