import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, throwError } from 'rxjs';

import { UserManagementComponent } from './user-management.component';
import { AdminService } from '../../../core/services/admin.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { SharedModule } from '../../../shared/shared.module';
import { UserWithStats, CreateUserRequest, UpdateUserRequest } from '../../../core/models/admin.models';
import { ApiResponse, PaginatedResponse } from '../../../core/models/common.models';

describe('UserManagementComponent', () => {
  let component: UserManagementComponent;
  let fixture: ComponentFixture<UserManagementComponent>;
  let mockAdminService: jasmine.SpyObj<AdminService>;
  let mockNotificationService: jasmine.SpyObj<NotificationService>;
  let mockLoadingService: jasmine.SpyObj<LoadingService>;
  let mockDialog: jasmine.SpyObj<MatDialog>;

  const mockUsers: UserWithStats[] = [
    {
      id: '1',
      email: 'hr@test.com',
      firstName: 'John',
      lastName: 'Doe',
      role: 'HR',
      isActive: true,
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
      interviewsCount: 5,
      lastLoginAt: '2024-01-15T10:00:00Z',
      aiUsageCount: 25
    },
    {
      id: '2',
      email: 'interviewer@test.com',
      firstName: 'Jane',
      lastName: 'Smith',
      role: 'Interviewer',
      isActive: false,
      createdAt: '2024-01-01T00:00:00Z',
      updatedAt: '2024-01-01T00:00:00Z',
      interviewsCount: 10,
      lastLoginAt: '2024-01-10T14:30:00Z',
      aiUsageCount: 50
    }
  ];

  const mockPaginatedResponse: PaginatedResponse<UserWithStats> = {
    items: mockUsers,
    totalCount: 2,
    pageNumber: 1,
    pageSize: 10,
    totalPages: 1,
    hasNextPage: false,
    hasPreviousPage: false
  };

  const mockApiResponse: ApiResponse<PaginatedResponse<UserWithStats>> = {
    success: true,
    data: mockPaginatedResponse
  };

  beforeEach(async () => {
    const adminServiceSpy = jasmine.createSpyObj('AdminService', [
      'getUsers',
      'createUser',
      'updateUser',
      'deleteUser',
      'activateUser',
      'deactivateUser',
      'resetUserPassword'
    ]);
    const notificationServiceSpy = jasmine.createSpyObj('NotificationService', [
      'showSuccess',
      'showError'
    ]);
    const loadingServiceSpy = jasmine.createSpyObj('LoadingService', ['setLoading']);
    const dialogSpy = jasmine.createSpyObj('MatDialog', ['open']);

    await TestBed.configureTestingModule({
      imports: [
        UserManagementComponent,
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

    fixture = TestBed.createComponent(UserManagementComponent);
    component = fixture.componentInstance;
    mockAdminService = TestBed.inject(AdminService) as jasmine.SpyObj<AdminService>;
    mockNotificationService = TestBed.inject(NotificationService) as jasmine.SpyObj<NotificationService>;
    mockLoadingService = TestBed.inject(LoadingService) as jasmine.SpyObj<LoadingService>;
    mockDialog = TestBed.inject(MatDialog) as jasmine.SpyObj<MatDialog>;

    mockAdminService.getUsers.and.returnValue(of(mockApiResponse));
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should load users on init', () => {
    fixture.detectChanges();

    expect(mockAdminService.getUsers).toHaveBeenCalled();
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(true);
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(false);
    expect(component.users).toEqual(mockUsers);
    expect(component.totalCount).toBe(2);
  });

  it('should handle load users error', () => {
    mockAdminService.getUsers.and.returnValue(throwError(() => new Error('API Error')));

    fixture.detectChanges();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('Failed to load users');
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(false);
  });

  it('should open add user form', () => {
    fixture.detectChanges();

    component.addUser();

    expect(component.showForm).toBe(true);
    expect(component.editingUser).toBeNull();
    expect(component.userForm.get('isActive')?.value).toBe(true);
    expect(component.userForm.get('password')?.hasError('required')).toBe(true);
  });

  it('should open edit user form', () => {
    fixture.detectChanges();
    const user = mockUsers[0];

    component.editUser(user);

    expect(component.showForm).toBe(true);
    expect(component.editingUser).toBe(user);
    expect(component.userForm.get('firstName')?.value).toBe(user.firstName);
    expect(component.userForm.get('email')?.value).toBe(user.email);
    expect(component.userForm.get('password')?.hasError('required')).toBe(false);
  });

  it('should create new user', () => {
    const newUser: UserWithStats = { ...mockUsers[0], id: '3' };
    const createResponse: ApiResponse<UserWithStats> = {
      success: true,
      data: newUser
    };
    mockAdminService.createUser.and.returnValue(of(createResponse));

    fixture.detectChanges();
    component.addUser();

    // Fill form
    component.userForm.patchValue({
      firstName: 'New',
      lastName: 'User',
      email: 'new@test.com',
      role: 'HR',
      password: 'password123'
    });

    component.onSubmit();

    expect(mockAdminService.createUser).toHaveBeenCalledWith(jasmine.any(Object));
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('User created successfully');
    expect(component.showForm).toBe(false);
  });

  it('should update existing user', () => {
    const updatedUser: UserWithStats = { ...mockUsers[0], firstName: 'Updated' };
    const updateResponse: ApiResponse<UserWithStats> = {
      success: true,
      data: updatedUser
    };
    mockAdminService.updateUser.and.returnValue(of(updateResponse));

    fixture.detectChanges();
    component.editUser(mockUsers[0]);

    component.userForm.patchValue({
      firstName: 'Updated'
    });

    component.onSubmit();

    expect(mockAdminService.updateUser).toHaveBeenCalledWith(jasmine.any(Object));
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('User updated successfully');
    expect(component.showForm).toBe(false);
  });

  it('should delete user with confirmation', () => {
    const deleteResponse: ApiResponse<void> = { success: true, data: undefined };
    mockAdminService.deleteUser.and.returnValue(of(deleteResponse));
    
    const dialogRef = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRef.afterClosed.and.returnValue(of(true));
    mockDialog.open.and.returnValue(dialogRef);

    fixture.detectChanges();

    component.deleteUser(mockUsers[0]);

    expect(mockDialog.open).toHaveBeenCalled();
    expect(mockAdminService.deleteUser).toHaveBeenCalledWith(mockUsers[0].id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('User deleted successfully');
  });

  it('should activate inactive user', () => {
    const activateResponse: ApiResponse<void> = { success: true, data: undefined };
    mockAdminService.activateUser.and.returnValue(of(activateResponse));
    
    const dialogRef = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRef.afterClosed.and.returnValue(of(true));
    mockDialog.open.and.returnValue(dialogRef);

    fixture.detectChanges();
    const inactiveUser = mockUsers[1]; // Jane Smith is inactive

    component.toggleUserStatus(inactiveUser);

    expect(mockDialog.open).toHaveBeenCalled();
    expect(mockAdminService.activateUser).toHaveBeenCalledWith(inactiveUser.id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('User activated successfully');
  });

  it('should deactivate active user', () => {
    const deactivateResponse: ApiResponse<void> = { success: true, data: undefined };
    mockAdminService.deactivateUser.and.returnValue(of(deactivateResponse));
    
    const dialogRef = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRef.afterClosed.and.returnValue(of(true));
    mockDialog.open.and.returnValue(dialogRef);

    fixture.detectChanges();
    const activeUser = mockUsers[0]; // John Doe is active

    component.toggleUserStatus(activeUser);

    expect(mockDialog.open).toHaveBeenCalled();
    expect(mockAdminService.deactivateUser).toHaveBeenCalledWith(activeUser.id);
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('User deactivated successfully');
  });

  it('should reset user password', () => {
    const resetResponse: ApiResponse<{ temporaryPassword: string }> = {
      success: true,
      data: { temporaryPassword: 'temp123' }
    };
    mockAdminService.resetUserPassword.and.returnValue(of(resetResponse));
    
    const dialogRef = jasmine.createSpyObj('MatDialogRef', ['afterClosed']);
    dialogRef.afterClosed.and.returnValue(of(true));
    mockDialog.open.and.returnValue(dialogRef);

    fixture.detectChanges();

    component.resetPassword(mockUsers[0]);

    expect(mockDialog.open).toHaveBeenCalled();
    expect(mockAdminService.resetUserPassword).toHaveBeenCalledWith(mockUsers[0].id);
    expect(component.showPasswordDialog).toBe(true);
    expect(component.temporaryPassword).toBe('temp123');
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('Password reset successfully');
  });

  it('should handle search', () => {
    fixture.detectChanges();
    component.searchTerm = 'john';

    component.onSearch();

    expect(component.pageIndex).toBe(0);
    expect(mockAdminService.getUsers).toHaveBeenCalledWith(jasmine.objectContaining({
      searchTerm: 'john'
    }));
  });

  it('should handle filter changes', () => {
    fixture.detectChanges();
    component.selectedRole = 'HR';

    component.onFilterChange();

    expect(component.pageIndex).toBe(0);
    expect(mockAdminService.getUsers).toHaveBeenCalled();
  });

  it('should clear filters', () => {
    fixture.detectChanges();
    component.searchTerm = 'test';
    component.selectedRole = 'HR';
    component.selectedStatus = 'true';

    component.clearFilters();

    expect(component.searchTerm).toBe('');
    expect(component.selectedRole).toBe('');
    expect(component.selectedStatus).toBe('');
    expect(component.pageIndex).toBe(0);
  });

  it('should handle page change', () => {
    fixture.detectChanges();

    const pageEvent = { pageIndex: 1, pageSize: 20, length: 100 };
    component.onPageChange(pageEvent);

    expect(component.pageIndex).toBe(1);
    expect(component.pageSize).toBe(20);
    expect(mockAdminService.getUsers).toHaveBeenCalled();
  });

  it('should copy password to clipboard', async () => {
    // Mock clipboard API
    Object.assign(navigator, {
      clipboard: {
        writeText: jasmine.createSpy('writeText').and.returnValue(Promise.resolve())
      }
    });

    fixture.detectChanges();
    component.temporaryPassword = 'test123';

    await component.copyPassword();

    expect(navigator.clipboard.writeText).toHaveBeenCalledWith('test123');
    expect(mockNotificationService.showSuccess).toHaveBeenCalledWith('Password copied to clipboard');
  });

  it('should close form and reset', () => {
    fixture.detectChanges();
    component.addUser();
    
    expect(component.showForm).toBe(true);

    component.closeForm();

    expect(component.showForm).toBe(false);
    expect(component.editingUser).toBeNull();
  });

  it('should close password dialog', () => {
    fixture.detectChanges();
    component.showPasswordDialog = true;
    component.temporaryPassword = 'test123';
    component.selectedUser = mockUsers[0];

    component.closePasswordDialog();

    expect(component.showPasswordDialog).toBe(false);
    expect(component.temporaryPassword).toBe('');
    expect(component.selectedUser).toBeNull();
  });

  it('should validate form before submission', () => {
    fixture.detectChanges();
    component.addUser();

    // Form should be invalid initially
    expect(component.userForm.valid).toBe(false);

    component.onSubmit();

    // Should not call service if form is invalid
    expect(mockAdminService.createUser).not.toHaveBeenCalled();
  });

  it('should handle create user error', () => {
    mockAdminService.createUser.and.returnValue(throwError(() => new Error('API Error')));

    fixture.detectChanges();
    component.addUser();

    component.userForm.patchValue({
      firstName: 'Test',
      lastName: 'User',
      email: 'test@test.com',
      role: 'HR',
      password: 'password123'
    });

    component.onSubmit();

    expect(mockNotificationService.showError).toHaveBeenCalledWith('Failed to create user');
    expect(mockLoadingService.setLoading).toHaveBeenCalledWith(false);
  });
});