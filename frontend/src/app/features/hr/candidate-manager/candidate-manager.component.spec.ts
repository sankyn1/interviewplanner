import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { CandidateManagerComponent } from './candidate-manager.component';
import { SharedModule } from '../../../shared/shared.module';
import { HRService } from '../../../core/services/hr.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { 
  Candidate,
  CreateCandidateRequest,
  UpdateCandidateRequest
} from '../../../core/models/hr.models';
import { ApiResponse } from '../../../core/models/common.models';

describe('CandidateManagerComponent', () => {
  let component: CandidateManagerComponent;
  let fixture: ComponentFixture<CandidateManagerComponent>;
  let hrService: jasmine.SpyObj<HRService>;
  let notificationService: jasmine.SpyObj<NotificationService>;
  let loadingService: jasmine.SpyObj<LoadingService>;
  let dialog: jasmine.SpyObj<MatDialog>;

  const mockCandidates: Candidate[] = [
    {
      id: '1',
      name: 'John Doe',
      email: 'john@test.com',
      phone: '+1234567890',
      resumeUrl: 'https://example.com/resume.pdf',
      resumeFileName: 'john_resume.pdf',
      experienceLevel: 'Mid',
      technologies: ['JavaScript', 'Angular'],
      notes: 'Great candidate',
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z'
    }
  ];

  const mockTechnologies = ['JavaScript', 'TypeScript', 'Angular', 'React'];

  beforeEach(async () => {
    const hrServiceSpy = jasmine.createSpyObj('HRService', [
      'getCandidates',
      'getTechnologies',
      'createCandidate',
      'updateCandidate',
      'deleteCandidate',
      'downloadCandidateResume'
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
        CandidateManagerComponent,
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

    fixture = TestBed.createComponent(CandidateManagerComponent);
    component = fixture.componentInstance;
    hrService = TestBed.inject(HRService) as jasmine.SpyObj<HRService>;
    notificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    loadingService = TestBed.inject(LoadingService) as jasmine.SpyObj<LoadingService>;
    dialog = TestBed.inject(MatDialog) as jasmine.SpyObj<MatDialog>;

    // Setup default spy returns
    hrService.getCandidates.and.returnValue(of({
      success: true,
      data: { data: mockCandidates, totalCount: 1, pageNumber: 1, pageSize: 10, totalPages: 1, hasNextPage: false, hasPreviousPage: false }
    } as ApiResponse<any>));
    hrService.getTechnologies.and.returnValue(of({
      success: true,
      data: mockTechnologies
    } as ApiResponse<string[]>));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load candidates on init', () => {
    component.ngOnInit();
    expect(hrService.getCandidates).toHaveBeenCalled();
    expect(component.candidates).toEqual(mockCandidates);
  });

  it('should load technologies on init', () => {
    component.ngOnInit();
    expect(hrService.getTechnologies).toHaveBeenCalled();
    expect(component.technologies).toEqual(mockTechnologies);
  });

  it('should open add candidate form', () => {
    component.addCandidate();
    expect(component.showForm).toBe(true);
    expect(component.editingCandidate).toBeNull();
    expect(component.selectedTechnologies).toEqual([]);
  });

  it('should open view candidate dialog', () => {
    const candidate = mockCandidates[0];
    component.viewCandidate(candidate);
    expect(component.showDetails).toBe(true);
    expect(component.selectedCandidate).toBe(candidate);
  });

  it('should open edit candidate form with data', () => {
    const candidate = mockCandidates[0];
    component.editCandidate(candidate);
    expect(component.showForm).toBe(true);
    expect(component.editingCandidate).toBe(candidate);
    expect(component.selectedTechnologies).toEqual(candidate.technologies);
    expect(component.candidateForm.get('name')?.value).toBe(candidate.name);
  });

  it('should create candidate successfully', () => {
    const createRequest: CreateCandidateRequest = {
      name: 'Test Candidate',
      email: 'test@example.com',
      phone: '+1234567890',
      experienceLevel: 'Mid',
      technologies: ['JavaScript'],
      resumeFile: new File(['test'], 'resume.pdf', { type: 'application/pdf' })
    };

    hrService.createCandidate.and.returnValue(of({
      success: true,
      data: mockCandidates[0]
    } as ApiResponse<Candidate>));

    component.candidateForm.patchValue({
      name: createRequest.name,
      email: createRequest.email,
      phone: createRequest.phone,
      experienceLevel: createRequest.experienceLevel
    });
    component.selectedTechnologies = createRequest.technologies;
    component.selectedResumeFile = createRequest.resumeFile!;

    component.onSubmit();

    expect(hrService.createCandidate).toHaveBeenCalled();
    expect(notificationService.showSuccess).toHaveBeenCalledWith('Candidate created successfully');
    expect(component.showForm).toBe(false);
  });

  it('should update candidate successfully', () => {
    const candidate = mockCandidates[0];
    component.editingCandidate = candidate;

    const updateRequest: UpdateCandidateRequest = {
      id: candidate.id,
      name: 'Updated Name',
      email: candidate.email,
      phone: candidate.phone,
      experienceLevel: candidate.experienceLevel,
      technologies: candidate.technologies
    };

    hrService.updateCandidate.and.returnValue(of({
      success: true,
      data: { ...candidate, name: 'Updated Name' }
    } as ApiResponse<Candidate>));

    component.candidateForm.patchValue({
      name: updateRequest.name,
      email: updateRequest.email,
      phone: updateRequest.phone,
      experienceLevel: updateRequest.experienceLevel
    });
    component.selectedTechnologies = updateRequest.technologies!;

    component.onSubmit();

    expect(hrService.updateCandidate).toHaveBeenCalled();
    expect(notificationService.showSuccess).toHaveBeenCalledWith('Candidate updated successfully');
    expect(component.showForm).toBe(false);
  });

  it('should handle create candidate error', () => {
    hrService.createCandidate.and.returnValue(throwError('Error'));

    component.candidateForm.patchValue({
      name: 'Test Candidate',
      email: 'test@example.com',
      experienceLevel: 'Mid'
    });
    component.selectedTechnologies = ['JavaScript'];
    component.selectedResumeFile = new File(['test'], 'resume.pdf');

    component.onSubmit();

    expect(notificationService.showError).toHaveBeenCalledWith('Failed to create candidate');
    expect(component.isSubmitting).toBe(false);
  });

  it('should delete candidate with confirmation', () => {
    const candidate = mockCandidates[0];
    const dialogRef = { afterClosed: () => of(true) };
    dialog.open.and.returnValue(dialogRef as any);

    hrService.deleteCandidate.and.returnValue(of({
      success: true,
      data: undefined
    } as ApiResponse<void>));

    component.deleteCandidate(candidate);

    expect(dialog.open).toHaveBeenCalled();
    expect(hrService.deleteCandidate).toHaveBeenCalledWith(candidate.id);
    expect(notificationService.showSuccess).toHaveBeenCalledWith('Candidate deleted successfully');
  });

  it('should not delete candidate when confirmation is cancelled', () => {
    const candidate = mockCandidates[0];
    const dialogRef = { afterClosed: () => of(false) };
    dialog.open.and.returnValue(dialogRef as any);

    component.deleteCandidate(candidate);

    expect(dialog.open).toHaveBeenCalled();
    expect(hrService.deleteCandidate).not.toHaveBeenCalled();
  });

  it('should add and remove technologies', () => {
    const tech = 'React';
    const event = { value: tech, chipInput: { clear: jasmine.createSpy() } };

    component.addTechnology(event);
    expect(component.selectedTechnologies).toContain(tech);
    expect(event.chipInput.clear).toHaveBeenCalled();

    // Should not add duplicate
    component.addTechnology(event);
    expect(component.selectedTechnologies.filter(t => t === tech).length).toBe(1);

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

  it('should view resume in new window', () => {
    const candidate = mockCandidates[0];
    spyOn(window, 'open');

    component.viewResume(candidate);

    expect(window.open).toHaveBeenCalledWith(candidate.resumeUrl, '_blank');
  });

  it('should download candidate resume', () => {
    const candidate = mockCandidates[0];
    const mockBlob = new Blob(['test'], { type: 'application/pdf' });
    
    hrService.downloadCandidateResume.and.returnValue(of(mockBlob));
    spyOn(window.URL, 'createObjectURL').and.returnValue('blob:url');
    spyOn(window.URL, 'revokeObjectURL');
    
    const mockLink = {
      href: '',
      download: '',
      click: jasmine.createSpy()
    };
    spyOn(document, 'createElement').and.returnValue(mockLink as any);

    component.downloadResume(candidate);

    expect(hrService.downloadCandidateResume).toHaveBeenCalledWith(candidate.id);
    expect(mockLink.download).toBe(`${candidate.name}_resume.pdf`);
    expect(mockLink.click).toHaveBeenCalled();
  });

  it('should handle search with debounce', () => {
    spyOn(component, 'loadCandidates');
    
    component.searchTerm = 'test';
    component.onSearch();

    expect(component.pageIndex).toBe(0);
    expect(component.loadCandidates).toHaveBeenCalled();
  });

  it('should apply filters', () => {
    spyOn(component, 'loadCandidates');
    
    component.selectedExperienceLevel = 'Senior';
    component.selectedTechnology = 'React';
    component.onFilterChange();

    expect(component.pageIndex).toBe(0);
    expect(component.loadCandidates).toHaveBeenCalled();
  });

  it('should clear all filters', () => {
    spyOn(component, 'loadCandidates');
    
    component.searchTerm = 'test';
    component.selectedExperienceLevel = 'Senior';
    component.selectedTechnology = 'React';
    
    component.clearFilters();

    expect(component.searchTerm).toBe('');
    expect(component.selectedExperienceLevel).toBe('');
    expect(component.selectedTechnology).toBe('');
    expect(component.pageIndex).toBe(0);
    expect(component.loadCandidates).toHaveBeenCalled();
  });

  it('should validate form before submission', () => {
    component.candidateForm.patchValue({
      name: '',
      email: 'invalid-email',
      experienceLevel: ''
    });
    component.selectedTechnologies = [];
    component.selectedResumeFile = null;

    component.onSubmit();

    expect(hrService.createCandidate).not.toHaveBeenCalled();
    expect(notificationService.showError).toHaveBeenCalledWith(
      'Please fill in all required fields and add at least one technology'
    );
  });

  it('should require resume for new candidates', () => {
    component.candidateForm.patchValue({
      name: 'Test Candidate',
      email: 'test@example.com',
      experienceLevel: 'Mid'
    });
    component.selectedTechnologies = ['JavaScript'];
    component.selectedResumeFile = null;
    component.editingCandidate = null;

    component.onSubmit();

    expect(hrService.createCandidate).not.toHaveBeenCalled();
    expect(notificationService.showError).toHaveBeenCalledWith('Please upload a resume');
  });

  it('should close form and reset data', () => {
    component.showForm = true;
    component.editingCandidate = mockCandidates[0];
    component.selectedTechnologies = ['JavaScript'];
    component.selectedResumeFile = new File(['test'], 'test.pdf');

    component.closeForm();

    expect(component.showForm).toBe(false);
    expect(component.editingCandidate).toBeNull();
    expect(component.selectedTechnologies).toEqual([]);
    expect(component.selectedResumeFile).toBeNull();
  });

  it('should close details dialog', () => {
    component.showDetails = true;
    component.selectedCandidate = mockCandidates[0];

    component.closeDetails();

    expect(component.showDetails).toBe(false);
    expect(component.selectedCandidate).toBeNull();
  });

  it('should handle pagination', () => {
    spyOn(component, 'loadCandidates');
    
    const pageEvent = { pageIndex: 1, pageSize: 20, length: 100 };
    component.onPageChange(pageEvent);

    expect(component.pageIndex).toBe(1);
    expect(component.pageSize).toBe(20);
    expect(component.loadCandidates).toHaveBeenCalled();
  });

  it('should schedule interview for candidate', () => {
    const candidate = mockCandidates[0];
    
    component.scheduleInterview(candidate);

    expect(notificationService.showInfo).toHaveBeenCalledWith('Redirecting to interview scheduler...');
  });
});