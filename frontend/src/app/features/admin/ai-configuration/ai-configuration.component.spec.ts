import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { AIConfigurationComponent } from './ai-configuration.component';
import { AdminService } from '../../../core/services/admin.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { SharedModule } from '../../../shared/shared.module';
import { AIProvider, CreateAIProviderRequest, UpdateAIProviderRequest } from '../../../core/models/admin.models';
import { ApiResponse } from '../../../core/models/common.models';

describe('AIConfigurationComponent', () => {
  let component: AIConfigurationComponent;
  let fixture: ComponentFixture<AIConfigurationComponent>;
  let mockAdminService: jasmine.SpyObj<AdminService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;
  let mockLoadingService: jasmine.SpyObj<LoadingService>;
  let mockDialog: jasmine.SpyObj<MatDialog>;

  const mockProviders: AIProvider[] = [
    {
      id: '1',
      name: 'openai',
      displayName: 'OpenAI GPT-4',
      isActive: true,
      configuration: {
        apiKey: 'test-key',
        model: 'gpt-4',
        maxTokens: 4000,
        temperature: 0.7
      },
      dailyLimit: 1000,
      usageCount: 150,
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z'
    },
    {
      id: '2',
      name: 'claude',
      displayName: 'Claude 3 Opus',
      isActive: false,
      configuration: {
        apiKey: 'test-key-2',
        model: 'claude-3-opus',
        maxTokens: 4000,
        temperature: 0.7
      },
      dailyLimit: 500,
      usageCount: 0,
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z'
    }
  ];

  const mockApiResponse: ApiResponse<{ data: AIProvider[] }> = {
    success: true,
    data: { data: mockProviders }
  };

  beforeEach(async () => {
    const adminServiceSpy = jasmine.createSpyObj('AdminService', [
      'getAIProviders',
      'createAIProvider',
      'updateAIProvider',
      'deleteAIProvider',
      'testAIProvider'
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
        AIConfigurationComponent,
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

    fixture = TestBed.createComponent(AIConfigurationComponent);
    component = fixture.componentInstance;
    mockAdminService = TestBed.inject(AdminService) as jasmine.SpyObj<AdminService>;
    mockNotificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    mockLoadingService = TestBed.inject(LoadingService) as jasmine.SpyObj<LoadingService>;
    mockDialog = TestBed.inject(MatDialog) as jasmine.SpyObj<MatDialog>;

    mockAdminService.getAIProviders.and.returnValue(of(mockApiResponse));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load providers on init', () => {
    fixture.detectChanges();

    expect(mockAdminService.getAIProviders).toHaveBeenCalled();
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(true);
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(false);
    expect(component.providers).toEqual(mockProviders);
  });

  it('should handle load providers error', () => {
    mockAdminService.getAIProviders.and.returnValue(throwError(() => new Error('API Error')));

    fixture.detectChanges();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('Failed to load AI providers');
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(false);
  });

  it('should open add provider form', () => {
    fixture.detectChanges();

    component.addProvider();

    expect(component.showForm).toBe(true);
    expect(component.editingProvider).toBeNull();
    expect(component.providerForm.get('dailyLimit')?.value).toBe(1000);
    expect(component.providerForm.get('isActive')?.value).toBe(true);
  });

  it('should open edit provider form', () => {
    fixture.detectChanges();
    const provider = mockProviders[0];

    component.editProvider(provider);

    expect(component.showForm).toBe(true);
    expect(component.editingProvider).toBe(provider);
    expect(component.providerForm.get('name')?.value).toBe(provider.name);
    expect(component.providerForm.get('displayName')?.value).toBe(provider.displayName);
  });

  it('should create new provider', () => {
    const newProvider: AIProvider = { ...mockProviders[0], id: '3' };
    const createResponse: ApiResponse<AIProvider> = {
      success: true,
      data: newProvider
    };
    mockAdminService.createAIProvider.and.returnValue(of(createResponse));

    fixture.detectChanges();
    component.addProvider();

    // Fill form
    component.providerForm.patchValue({
      name: 'openai',
      displayName: 'OpenAI GPT-4',
      apiKey: 'test-key',
      model: 'gpt-4',
      dailyLimit: 1000,
      isActive: true
    });

    component.onSubmit();

    expect(mockAdminService.createAIProvider).toHaveBeenCalledWith(jasmine.any(Object));
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('AI provider created successfully');
    expect(component.showForm).toBe(false);
  });

  it('should update existing provider', () => {
    const updatedProvider: AIProvider = { ...mockProviders[0], displayName: 'Updated Name' };
    const updateResponse: ApiResponse<AIProvider> = {
      success: true,
      data: updatedProvider
    };
    mockAdminService.updateAIProvider.and.returnValue(of(updateResponse));

    fixture.detectChanges();
    component.editProvider(mockProviders[0]);

    component.providerForm.patchValue({
      displayName: 'Updated Name'
    });

    component.onSubmit();

    expect(mockAdminService.updateAIProvider).toHaveBeenCalledWith(jasmine.any(Object));
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('AI provider updated successfully');
    expect(component.showForm).toBe(false);
  });

  it('should handle create provider error', () => {
    mockAdminService.createAIProvider.and.returnValue(throwError(() => new Error('API Error')));

    fixture.detectChanges();
    component.addProvider();

    component.providerForm.patchValue({
      name: 'openai',
      displayName: 'OpenAI GPT-4',
      apiKey: 'test-key',
      model: 'gpt-4',
      dailyLimit: 1000,
      isActive: true
    });

    component.onSubmit();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('Failed to create AI provider');
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(false);
  });

  it('should delete provider with confirmation', () => {
    const deleteResponse: ApiResponse<void> = { success: true, data: undefined };
    mockAdminService.deleteAIProvider.and.returnValue(of(deleteResponse));
    
    const dialogRef = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRef.afterClosed.and.returnValue(of(true));
    mockDialog.open.and.returnValue(dialogRef);

    fixture.detectChanges();

    component.deleteProvider(mockProviders[0]);

    expect(mockDialog.open).toHaveBeenCalled();
    expect(mockAdminService.deleteAIProvider).toHaveBeenCalledWith(mockProviders[0].id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('AI provider deleted successfully');
  });

  it('should test provider connection', () => {
    const testResponse: ApiResponse<{ isValid: boolean; message: string }> = {
      success: true,
      data: { isValid: true, message: 'Connection successful' }
    };
    mockAdminService.testAIProvider.and.returnValue(of(testResponse));

    fixture.detectChanges();

    component.testProvider(mockProviders[0]);

    expect(mockAdminService.testAIProvider).toHaveBeenCalledWith(mockProviders[0].id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('Connection test successful');
  });

  it('should handle test provider failure', () => {
    const testResponse: ApiResponse<{ isValid: boolean; message: string }> = {
      success: true,
      data: { isValid: false, message: 'Invalid API key' }
    };
    mockAdminService.testAIProvider.and.returnValue(of(testResponse));

    fixture.detectChanges();

    component.testProvider(mockProviders[0]);

    expect(mockNotificationService.showError).toHaveBeenCalledWith('Invalid API key');
  });

  it('should close form and reset', () => {
    fixture.detectChanges();
    component.addProvider();
    
    expect(component.showForm).toBe(true);

    component.closeForm();

    expect(component.showForm).toBe(false);
    expect(component.editingProvider).toBeNull();
  });

  it('should validate form before submission', () => {
    fixture.detectChanges();
    component.addProvider();

    // Form should be invalid initially
    expect(component.providerForm.valid).toBe(false);

    component.onSubmit();

    // Should not call service if form is invalid
    expect(mockAdminService.createAIProvider).not.toHaveBeenCalled();
  });

  it('should check if provider can be tested', () => {
    fixture.detectChanges();
    component.addProvider();

    // Initially should not be testable
    expect(component.canTestProvider()).toBe(false);

    // Fill required fields
    component.providerForm.patchValue({
      name: 'openai',
      displayName: 'OpenAI GPT-4',
      apiKey: 'test-key',
      model: 'gpt-4',
      dailyLimit: 1000
    });

    expect(component.canTestProvider()).toBe(true);
  });
});