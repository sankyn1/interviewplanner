import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { PageEvent } from '@angular/material/paginator';
import { Sort } from '@angular/material/sort';
import { Subject, takeUntil } from 'rxjs';

import { SharedModule } from '../../../shared/shared.module';
import { HRService } from '../../../core/services/hr.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { 
  Candidate,
  CreateCandidateRequest,
  UpdateCandidateRequest,
  CandidateFilters
} from '../../../core/models/hr.models';
import { ExperienceLevel, PaginationParams } from '../../../core/models/common.models';
import { TableColumn, TableAction } from '../../../shared/components/data-table/data-table.component';
import { PageAction } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-candidate-manager',
  standalone: true,
  imports: [CommonModule, SharedModule, ReactiveFormsModule],
  templateUrl: './candidate-manager.component.html',
  styleUrls: ['./candidate-manager.component.scss']
})
export class CandidateManagerComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  candidates: Candidate[] = [];
  technologies: string[] = [];
  totalCount = 0;
  pageSize = 10;
  pageIndex = 0;
  searchTerm = '';
  selectedExperienceLevel = '';
  selectedTechnology = '';
  
  showForm = false;
  showDetails = false;
  editingCandidate: Candidate | null = null;
  selectedCandidate: Candidate | null = null;
  isSubmitting = false;
  
  candidateForm: FormGroup;
  selectedTechnologies: string[] = [];
  selectedResumeFile: File | null = null;
  
  readonly separatorKeysCodes = [13, 188]; // Enter and comma

  tableColumns: TableColumn[] = [
    { key: 'name', label: 'Name', sortable: true },
    { key: 'email', label: 'Email', sortable: true },
    { key: 'phone', label: 'Phone', sortable: false },
    { key: 'experienceLevel', label: 'Experience', sortable: true },
    { key: 'technologies', label: 'Technologies', type: 'array', sortable: false },
    { key: 'createdAt', label: 'Added', type: 'date', sortable: true },
    { key: 'actions', label: 'Actions', type: 'actions' }
  ];

  tableActions: TableAction[] = [
    {
      label: 'View',
      icon: 'visibility',
      color: 'primary',
      action: (candidate: Candidate) => this.viewCandidate(candidate)
    },
    {
      label: 'Edit',
      icon: 'edit',
      color: 'primary',
      action: (candidate: Candidate) => this.editCandidate(candidate)
    },
    {
      label: 'Schedule Interview',
      icon: 'schedule',
      color: 'accent',
      action: (candidate: Candidate) => this.scheduleInterview(candidate)
    },
    {
      label: 'Delete',
      icon: 'delete',
      color: 'warn',
      action: (candidate: Candidate) => this.deleteCandidate(candidate)
    }
  ];

  pageActions: PageAction[] = [
    {
      label: 'Add Candidate',
      icon: 'add',
      color: 'primary',
      action: () => this.addCandidate()
    }
  ];

  constructor(
    private fb: FormBuilder,
    private hrService: HRService,
    private notificationService: NotificationService,
    private loadingService: LoadingService,
    private dialog: MatDialog
  ) {
    this.candidateForm = this.createForm();
  }

  ngOnInit(): void {
    this.loadCandidates();
    this.loadTechnologies();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createForm(): FormGroup {
    return this.fb.group({
      name: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      phone: [''],
      experienceLevel: ['', Validators.required],
      notes: ['']
    });
  }

  private loadCandidates(): void {
    this.loadingService.setLoading(true);
    
    const params: PaginationParams & CandidateFilters = {
      pageNumber: this.pageIndex + 1,
      pageSize: this.pageSize,
      searchTerm: this.searchTerm || undefined,
      experienceLevel: this.selectedExperienceLevel as ExperienceLevel || undefined,
      technology: this.selectedTechnology || undefined
    };

    this.hrService.getCandidates(params)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.candidates = response.data.items;
            this.totalCount = response.data.totalCount;
          }
          this.loadingService.setLoading(false);
        },
        error: (error) => {
          this.notificationService.showError('Failed to load candidates');
          this.loadingService.setLoading(false);
        }
      });
  }

  private loadTechnologies(): void {
    this.hrService.getTechnologies()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.success) {
            this.technologies = response.data;
          }
        },
        error: (error) => {
          this.notificationService.showError('Failed to load technologies');
        }
      });
  }

  onSearch(): void {
    this.pageIndex = 0;
    this.loadCandidates();
  }

  onFilterChange(): void {
    this.pageIndex = 0;
    this.loadCandidates();
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.selectedExperienceLevel = '';
    this.selectedTechnology = '';
    this.pageIndex = 0;
    this.loadCandidates();
  }

  onSort(sort: Sort): void {
    // Implement sorting logic
    this.loadCandidates();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadCandidates();
  }

  addCandidate(): void {
    this.editingCandidate = null;
    this.selectedTechnologies = [];
    this.selectedResumeFile = null;
    this.candidateForm.reset();
    this.showForm = true;
  }

  viewCandidate(candidate: Candidate): void {
    this.selectedCandidate = candidate;
    this.showDetails = true;
  }

  editCandidate(candidate: Candidate): void {
    this.editingCandidate = candidate;
    this.selectedTechnologies = [...candidate.technologies];
    this.selectedResumeFile = null;
    
    this.candidateForm.patchValue({
      name: candidate.name,
      email: candidate.email,
      phone: candidate.phone,
      experienceLevel: candidate.experienceLevel,
      notes: candidate.notes
    });
    
    this.showDetails = false;
    this.showForm = true;
  }

  deleteCandidate(candidate: Candidate): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete Candidate',
        message: `Are you sure you want to delete "${candidate.name}"? This action cannot be undone.`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
        type: 'danger'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadingService.setLoading(true);
        this.hrService.deleteCandidate(candidate.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: (response) => {
              if (response.success) {
                this.notificationService.showSuccess('Candidate deleted successfully');
                this.loadCandidates();
                if (this.showDetails) {
                  this.closeDetails();
                }
              }
              this.loadingService.setLoading(false);
            },
            error: (error) => {
              this.notificationService.showError('Failed to delete candidate');
              this.loadingService.setLoading(false);
            }
          });
      }
    });
  }

  scheduleInterview(candidate: Candidate): void {
    // Navigate to interview scheduler with pre-filled candidate data
    this.notificationService.showInfo('Redirecting to interview scheduler...');
    // Implementation would navigate to scheduler with candidate data
  }

  addTechnology(event: any): void {
    const value = (event.value || '').trim();
    if (value && !this.selectedTechnologies.includes(value)) {
      this.selectedTechnologies.push(value);
    }
    event.chipInput!.clear();
  }

  removeTechnology(tech: string): void {
    const index = this.selectedTechnologies.indexOf(tech);
    if (index >= 0) {
      this.selectedTechnologies.splice(index, 1);
    }
  }

  onResumeSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.selectedResumeFile = input.files[0];
    }
  }

  onResumeRemoved(): void {
    this.selectedResumeFile = null;
  }

  viewResume(candidate: Candidate): void {
    if (candidate.resumeUrl) {
      window.open(candidate.resumeUrl, '_blank');
    }
  }

  downloadResume(candidate: Candidate): void {
    if (candidate.id) {
      this.loadingService.setLoading(true);
      this.hrService.downloadCandidateResume(candidate.id)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (blob) => {
            const url = window.URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = `${candidate.name}_resume.pdf`;
            link.click();
            window.URL.revokeObjectURL(url);
            this.loadingService.setLoading(false);
          },
          error: (error) => {
            this.notificationService.showError('Failed to download resume');
            this.loadingService.setLoading(false);
          }
        });
    }
  }

  closeForm(): void {
    this.showForm = false;
    this.editingCandidate = null;
    this.selectedTechnologies = [];
    this.selectedResumeFile = null;
    this.candidateForm.reset();
  }

  closeDetails(): void {
    this.showDetails = false;
    this.selectedCandidate = null;
  }

  onSubmit(): void {
    if (!this.candidateForm.valid || this.selectedTechnologies.length === 0) {
      this.notificationService.showError('Please fill in all required fields and add at least one technology');
      return;
    }

    if (!this.editingCandidate && !this.selectedResumeFile) {
      this.notificationService.showError('Please upload a resume');
      return;
    }

    const formValue = this.candidateForm.value;
    this.isSubmitting = true;
    this.loadingService.setLoading(true);

    if (this.editingCandidate) {
      const request: UpdateCandidateRequest = {
        id: this.editingCandidate.id,
        name: formValue.name,
        email: formValue.email,
        phone: formValue.phone,
        experienceLevel: formValue.experienceLevel as ExperienceLevel,
        technologies: this.selectedTechnologies,
        notes: formValue.notes,
        resumeFile: this.selectedResumeFile || undefined
      };

      this.hrService.updateCandidate(request)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response.success) {
              this.notificationService.showSuccess('Candidate updated successfully');
              this.closeForm();
              this.loadCandidates();
            }
            this.isSubmitting = false;
            this.loadingService.setLoading(false);
          },
          error: (error) => {
            this.notificationService.showError('Failed to update candidate');
            this.isSubmitting = false;
            this.loadingService.setLoading(false);
          }
        });
    } else {
      const request: CreateCandidateRequest = {
        name: formValue.name,
        email: formValue.email,
        phone: formValue.phone,
        experienceLevel: formValue.experienceLevel as ExperienceLevel,
        technologies: this.selectedTechnologies,
        notes: formValue.notes,
        resumeFile: this.selectedResumeFile!
      };

      this.hrService.createCandidate(request)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response.success) {
              this.notificationService.showSuccess('Candidate created successfully');
              this.closeForm();
              this.loadCandidates();
            }
            this.isSubmitting = false;
            this.loadingService.setLoading(false);
          },
          error: (error) => {
            this.notificationService.showError('Failed to create candidate');
            this.isSubmitting = false;
            this.loadingService.setLoading(false);
          }
        });
    }
  }
}