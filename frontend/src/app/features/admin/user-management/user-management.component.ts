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
  UserWithStats, 
  CreateUserRequest, 
  UpdateUserRequest 
} from '../../../core/models/admin.models';
import { UserRole } from '../../../core/models/auth.models';
import { PaginationParams } from '../../../core/models/common.models';
import { TableColumn, TableAction } from '../../../shared/components/data-table/data-table.component';
import { PageAction } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-user-management',
  standalone: true,
  imports: [CommonModule, SharedModule, ReactiveFormsModule],
  template: `
    <app-page-header
      title="User Management"
      subtitle="Manage HR professionals and Interviewers"
      [actions]="pageActions">
    </app-page-header>

    <div class="content-container">
      <!-- Filters -->
      <mat-card class="filters-card">
        <mat-card-content>
          <div class="filters-row">
            <mat-form-field appearance="outline">
              <mat-label>Search</mat-label>
              <input matInput [(ngModel)]="searchTerm" (input)="onSearch()" placeholder="Search by name or email">
              <mat-icon matSuffix>search</mat-icon>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Role</mat-label>
              <mat-select [(ngModel)]="selectedRole" (selectionChange)="onFilterChange()">
                <mat-option value="">All Roles</mat-option>
                <mat-option value="1">HR</mat-option>
                <mat-option value="2">Interviewer</mat-option>
              </mat-select>
            </mat-form-field>

            <mat-form-field appearance="outline">
              <mat-label>Status</mat-label>
              <mat-select [(ngModel)]="selectedStatus" (selectionChange)="onFilterChange()">
                <mat-option value="">All Status</mat-option>
                <mat-option value="true">Active</mat-option>
                <mat-option value="false">Inactive</mat-option>
              </mat-select>
            </mat-form-field>

            <button mat-raised-button color="primary" (click)="clearFilters()">
              <mat-icon>clear</mat-icon>
              Clear Filters
            </button>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Users Table -->
      <mat-card class="users-card">
        <mat-card-header>
          <mat-card-title>Users ({{ totalCount }})</mat-card-title>
        </mat-card-header>
        
        <mat-card-content>
          <app-data-table
            [data]="users"
            [columns]="tableColumns"
            [actions]="tableActions"
            [totalCount]="totalCount"
            [pageSize]="pageSize"
            [pageIndex]="pageIndex"
            (sortChange)="onSort($event)"
            (pageChange)="onPageChange($event)">
          </app-data-table>
        </mat-card-content>
      </mat-card>

      <!-- User Form Dialog -->
      <div class="form-overlay" *ngIf="showForm" (click)="closeForm()">
        <div class="form-dialog" (click)="$event.stopPropagation()">
          <form [formGroup]="userForm" (ngSubmit)="onSubmit()">
            <h2>{{ editingUser ? 'Edit' : 'Add' }} User</h2>
            
            <div class="form-row">
              <mat-form-field appearance="outline">
                <mat-label>First Name</mat-label>
                <input matInput formControlName="firstName" placeholder="Enter first name">
                <mat-error *ngIf="userForm.get('firstName')?.hasError('required')">
                  First name is required
                </mat-error>
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Last Name</mat-label>
                <input matInput formControlName="lastName" placeholder="Enter last name">
                <mat-error *ngIf="userForm.get('lastName')?.hasError('required')">
                  Last name is required
                </mat-error>
              </mat-form-field>
            </div>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Email</mat-label>
              <input matInput type="email" formControlName="email" placeholder="Enter email address">
              <mat-error *ngIf="userForm.get('email')?.hasError('required')">
                Email is required
              </mat-error>
              <mat-error *ngIf="userForm.get('email')?.hasError('email')">
                Please enter a valid email address
              </mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Role</mat-label>
              <mat-select formControlName="role">
                <mat-option value="1">HR Professional</mat-option>
                <mat-option value="2">Interviewer</mat-option>
              </mat-select>
              <mat-error *ngIf="userForm.get('role')?.hasError('required')">
                Role is required
              </mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width" *ngIf="!editingUser">
              <mat-label>Password</mat-label>
              <input matInput type="password" formControlName="password" placeholder="Enter password">
              <mat-error *ngIf="userForm.get('password')?.hasError('required')">
                Password is required
              </mat-error>
              <mat-error *ngIf="userForm.get('password')?.hasError('minlength')">
                Password must be at least 8 characters long
              </mat-error>
            </mat-form-field>

            <mat-slide-toggle formControlName="isActive" class="full-width" *ngIf="editingUser">
              Active
            </mat-slide-toggle>

            <div class="form-actions">
              <button type="button" mat-button (click)="closeForm()">Cancel</button>
              <button type="submit" mat-raised-button color="primary" [disabled]="!userForm.valid">
                {{ editingUser ? 'Update' : 'Create' }}
              </button>
            </div>
          </form>
        </div>
      </div>

      <!-- Password Reset Dialog -->
      <div class="form-overlay" *ngIf="showPasswordDialog" (click)="closePasswordDialog()">
        <div class="form-dialog small" (click)="$event.stopPropagation()">
          <h2>Password Reset</h2>
          <p>A temporary password has been generated for <strong>{{ selectedUser?.firstName }} {{ selectedUser?.lastName }}</strong>:</p>
          
          <mat-form-field appearance="outline" class="full-width">
            <mat-label>Temporary Password</mat-label>
            <input matInput [value]="temporaryPassword" readonly>
            <button matSuffix mat-icon-button (click)="copyPassword()" matTooltip="Copy to clipboard">
              <mat-icon>content_copy</mat-icon>
            </button>
          </mat-form-field>

          <p class="warning-text">
            <mat-icon>warning</mat-icon>
            Please share this password securely with the user. They will be required to change it on first login.
          </p>

          <div class="form-actions">
            <button mat-raised-button color="primary" (click)="closePasswordDialog()">Close</button>
          </div>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .content-container {
      padding: 0 24px 24px;
    }

    .filters-card {
      margin-bottom: 24px;
    }

    .filters-row {
      display: flex;
      gap: 16px;
      align-items: center;
      flex-wrap: wrap;
    }

    .filters-row mat-form-field {
      min-width: 200px;
    }

    .users-card {
      margin-bottom: 24px;
    }

    .form-overlay {
      position: fixed;
      top: 0;
      left: 0;
      right: 0;
      bottom: 0;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    }

    .form-dialog {
      background: white;
      border-radius: 8px;
      padding: 24px;
      width: 90%;
      max-width: 600px;
      max-height: 90vh;
      overflow-y: auto;
    }

    .form-dialog.small {
      max-width: 400px;
    }

    .form-dialog h2 {
      margin: 0 0 24px 0;
      color: #333;
    }

    .full-width {
      width: 100%;
      margin-bottom: 16px;
    }

    .form-row {
      display: flex;
      gap: 16px;
      margin-bottom: 16px;
    }

    .form-row mat-form-field {
      flex: 1;
      margin-bottom: 0;
    }

    .form-actions {
      display: flex;
      gap: 12px;
      justify-content: flex-end;
      margin-top: 24px;
      padding-top: 16px;
      border-top: 1px solid #e0e0e0;
    }

    .warning-text {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #f57c00;
      font-size: 14px;
      margin: 16px 0;
      padding: 12px;
      background: #fff8e1;
      border-radius: 4px;
    }

    .status-chip {
      padding: 4px 8px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 500;
    }

    .status-active {
      background: #e8f5e8;
      color: #2e7d32;
    }

    .status-inactive {
      background: #ffebee;
      color: #c62828;
    }

    .role-chip {
      padding: 4px 8px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 500;
      background: #e3f2fd;
      color: #1565c0;
    }

    .stats-text {
      font-size: 12px;
      color: #666;
    }
  `]
})
export class UserManagementComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  users: UserWithStats[] = [];
  totalCount = 0;
  pageSize = 10;
  pageIndex = 0;
  searchTerm = '';
  selectedRole = '';
  selectedStatus = '';
  
  showForm = false;
  showPasswordDialog = false;
  editingUser: UserWithStats | null = null;
  selectedUser: UserWithStats | null = null;
  temporaryPassword = '';
  userForm: FormGroup;

  tableColumns: TableColumn[] = [
    { key: 'firstName', label: 'Name', sortable: true },
    { key: 'email', label: 'Email', sortable: true },
    { key: 'role', label: 'Role', sortable: true },
    { key: 'isActive', label: 'Status', type: 'boolean', sortable: true },
    { key: 'interviewsCount', label: 'Interviews', sortable: true },
    { key: 'lastLoginAt', label: 'Last Login', type: 'date', sortable: true },
    { key: 'actions', label: 'Actions', type: 'actions' }
  ];

  tableActions: TableAction[] = [
    {
      label: 'Edit',
      icon: 'edit',
      color: 'primary',
      action: (user: UserWithStats) => this.editUser(user)
    },
    {
      label: 'Reset Password',
      icon: 'lock_reset',
      color: 'accent',
      action: (user: UserWithStats) => this.resetPassword(user)
    },
    {
      label: 'Toggle Status',
      icon: 'toggle_on',
      color: 'accent',
      action: (user: UserWithStats) => this.toggleUserStatus(user)
    },
    {
      label: 'Delete',
      icon: 'delete',
      color: 'warn',
      action: (user: UserWithStats) => this.deleteUser(user)
    }
  ];

  pageActions: PageAction[] = [
    {
      label: 'Add User',
      icon: 'add',
      color: 'primary',
      action: () => this.addUser()
    }
  ];

  constructor(
    private fb: FormBuilder,
    private adminService: AdminService,
    private notificationService: NotificationService,
    private loadingService: LoadingService,
    private dialog: MatDialog
  ) {
    this.userForm = this.createForm();
  }

  ngOnInit(): void {
    this.loadUsers();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createForm(): FormGroup {
    return this.fb.group({
      firstName: ['', Validators.required],
      lastName: ['', Validators.required],
      email: ['', [Validators.required, Validators.email]],
      role: ['', Validators.required],
      password: ['', [Validators.required, Validators.minLength(8)]],
      isActive: [true]
    });
  }

  private loadUsers(): void {
    this.loadingService.setLoading(true);
    
    const params: PaginationParams = {
      pageNumber: this.pageIndex + 1,
      pageSize: this.pageSize,
      searchTerm: this.searchTerm || undefined
    };

    this.adminService.getUsers(params)
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response) {
            this.users = response.items;
            this.totalCount = response.totalCount;
          }
          this.loadingService.setLoading(false);
        },
        error: (error) => {
          this.notificationService.showError('Failed to load users');
          this.loadingService.setLoading(false);
        }
      });
  }

  onSearch(): void {
    this.pageIndex = 0;
    this.loadUsers();
  }

  onFilterChange(): void {
    this.pageIndex = 0;
    this.loadUsers();
  }

  clearFilters(): void {
    this.searchTerm = '';
    this.selectedRole = '';
    this.selectedStatus = '';
    this.pageIndex = 0;
    this.loadUsers();
  }

  onSort(sort: Sort): void {
    // Implement sorting logic
    this.loadUsers();
  }

  onPageChange(event: PageEvent): void {
    this.pageIndex = event.pageIndex;
    this.pageSize = event.pageSize;
    this.loadUsers();
  }

  addUser(): void {
    this.editingUser = null;
    this.userForm.reset({
      isActive: true
    });
    this.userForm.get('password')?.setValidators([Validators.required, Validators.minLength(8)]);
    this.userForm.get('password')?.updateValueAndValidity();
    this.showForm = true;
  }

  editUser(user: UserWithStats): void {
    this.editingUser = user;
    this.userForm.patchValue({
      firstName: user.firstName,
      lastName: user.lastName,
      email: user.email,
      role: user.role,
      isActive: user.isActive
    });
    this.userForm.get('password')?.clearValidators();
    this.userForm.get('password')?.updateValueAndValidity();
    this.showForm = true;
  }

  deleteUser(user: UserWithStats): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete User',
        message: `Are you sure you want to delete "${user.firstName} ${user.lastName}"? This action cannot be undone.`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
        type: 'danger'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadingService.setLoading(true);
        this.adminService.deleteUser(user.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: (response) => {
              if (response.success) {
                this.notificationService.showSuccess('User deleted successfully');
                this.loadUsers();
              }
              this.loadingService.setLoading(false);
            },
            error: (error) => {
              this.notificationService.showError('Failed to delete user');
              this.loadingService.setLoading(false);
            }
          });
      }
    });
  }

  toggleUserStatus(user: UserWithStats): void {
    const action = user.isActive ? 'deactivate' : 'activate';
    const actionText = user.isActive ? 'Deactivate' : 'Activate';
    
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: `${actionText} User`,
        message: `Are you sure you want to ${action} "${user.firstName} ${user.lastName}"?`,
        confirmText: actionText,
        cancelText: 'Cancel',
        type: user.isActive ? 'warning' : 'info'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadingService.setLoading(true);
        const request$ = user.isActive 
          ? this.adminService.deactivateUser(user.id)
          : this.adminService.activateUser(user.id);

        request$.pipe(takeUntil(this.destroy$))
          .subscribe({
            next: (response) => {
              if (response) {
                this.notificationService.showSuccess(`User ${action}d successfully`);
                this.loadUsers();
              }
              this.loadingService.setLoading(false);
            },
            error: (error) => {
              this.notificationService.showError(`Failed to ${action} user`);
              this.loadingService.setLoading(false);
            }
          });
      }
    });
  }

  resetPassword(user: UserWithStats): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Reset Password',
        message: `Are you sure you want to reset the password for "${user.firstName} ${user.lastName}"? A temporary password will be generated.`,
        confirmText: 'Reset Password',
        cancelText: 'Cancel',
        type: 'warning'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadingService.setLoading(true);
        this.adminService.resetUserPassword(user.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: (response) => {
              if (response) {
                this.selectedUser = user;
                //this.temporaryPassword = response.temporaryPassword;
                this.showPasswordDialog = true;
                this.notificationService.showSuccess('Password reset successfully');
              }
              this.loadingService.setLoading(false);
            },
            error: (error) => {
              this.notificationService.showError('Failed to reset password');
              this.loadingService.setLoading(false);
            }
          });
      }
    });
  }

  closeForm(): void {
    this.showForm = false;
    this.editingUser = null;
    this.userForm.reset();
  }

  closePasswordDialog(): void {
    this.showPasswordDialog = false;
    this.selectedUser = null;
    this.temporaryPassword = '';
  }

  copyPassword(): void {
    navigator.clipboard.writeText(this.temporaryPassword).then(() => {
      this.notificationService.showSuccess('Password copied to clipboard');
    });
  }

  onSubmit(): void {
    if (!this.userForm.valid) {
      return;
    }

    const formValue = this.userForm.value;
    this.loadingService.setLoading(true);

    if (this.editingUser) {
      const request: UpdateUserRequest = {
        id: this.editingUser.id,
        firstName: formValue.firstName,
        lastName: formValue.lastName,
        email: formValue.email,
        role: formValue.role as UserRole,
        isActive: formValue.isActive
      };

      this.adminService.updateUser(request)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response) {
              this.notificationService.showSuccess('User updated successfully');
              this.closeForm();
              this.loadUsers();
            }
            this.loadingService.setLoading(false);
          },
          error: (error) => {
            this.notificationService.showError('Failed to update user');
            this.loadingService.setLoading(false);
          }
        });
    } else {
      const request: CreateUserRequest = {
        firstName: formValue.firstName,
        lastName: formValue.lastName,
        email: formValue.email,
        role: formValue.role as UserRole,
        password: formValue.password
      };

      this.adminService.createUser(request)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            if (response) {
              this.notificationService.showSuccess('User created successfully');
              this.closeForm();
              this.loadUsers();
            }
            this.loadingService.setLoading(false);
          },
          error: (error) => {
            this.notificationService.showError('Failed to create user');
            this.loadingService.setLoading(false);
          }
        });
    }
  }
}