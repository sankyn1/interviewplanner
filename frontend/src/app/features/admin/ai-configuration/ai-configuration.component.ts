import { Component, OnInit, OnDestroy } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, Validators, ReactiveFormsModule } from '@angular/forms';
import { MatDialog } from '@angular/material/dialog';
import { Subject, takeUntil } from 'rxjs';

import { SharedModule } from '../../../shared/shared.module';
import { AdminService } from '../../../core/services/admin.service';
import { NotificationService } from '../../../core/services/notification.service';
import { LoadingService } from '../../../core/services/loading.service';
import { ConfirmDialogComponent } from '../../../shared/components/confirm-dialog/confirm-dialog.component';
import { AIProvider } from '../../../core/models/admin.models';
import { TableColumn, TableAction } from '../../../shared/components/data-table/data-table.component';
import { PageAction } from '../../../shared/components/page-header/page-header.component';

@Component({
  selector: 'app-ai-configuration',
  standalone: true,
  imports: [CommonModule, SharedModule, ReactiveFormsModule],
  template: `
    <app-page-header
      title="AI Configuration"
      subtitle="Manage AI provider settings and API configurations"
      [actions]="pageActions">
    </app-page-header>

    <div class="content-container">
      <!-- AI Providers Table -->
      <mat-card class="providers-card">
        <mat-card-header>
          <mat-card-title>AI Providers</mat-card-title>
          <mat-card-subtitle>Configure and manage AI service providers</mat-card-subtitle>
        </mat-card-header>
        
        <mat-card-content>
          <app-data-table
            [data]="providers"
            [columns]="tableColumns"
            [actions]="tableActions"
            [showPagination]="false">
          </app-data-table>
        </mat-card-content>
      </mat-card>

      <!-- Provider Form Dialog -->
      <div class="form-overlay" *ngIf="showForm" (click)="closeForm()">
        <div class="form-dialog" (click)="$event.stopPropagation()">
          <form [formGroup]="providerForm" (ngSubmit)="onSubmit()">
            <h2>{{ editingProvider ? 'Edit' : 'Add' }} AI Provider</h2>
            
            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Provider Name</mat-label>
              <!-- <mat-select formControlName="name" [disabled]="editingProvider"> -->
                <mat-select formControlName="name">
                <mat-option value="openai">OpenAI</mat-option>
                <mat-option value="claude">Claude (Anthropic)</mat-option>
                <mat-option value="gemini">Google Gemini</mat-option>
                <mat-option value="ollama">Ollama (Local)</mat-option>
              </mat-select>
              <mat-error *ngIf="providerForm.get('name')?.hasError('required')">
                Provider name is required
              </mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Display Name</mat-label>
              <input matInput formControlName="displayName" placeholder="e.g., OpenAI GPT-4">
              <mat-error *ngIf="providerForm.get('displayName')?.hasError('required')">
                Display name is required
              </mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>API Key</mat-label>
              <input matInput type="password" formControlName="apiKey" placeholder="Enter API key">
              <mat-error *ngIf="providerForm.get('apiKey')?.hasError('required')">
                API key is required
              </mat-error>
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Base URL (Optional)</mat-label>
              <input matInput formControlName="baseUrl" placeholder="https://api.openai.com/v1">
            </mat-form-field>

            <mat-form-field appearance="outline" class="full-width">
              <mat-label>Model</mat-label>
              <input matInput formControlName="model" placeholder="e.g., gpt-4, claude-3-opus">
              <mat-error *ngIf="providerForm.get('model')?.hasError('required')">
                Model is required
              </mat-error>
            </mat-form-field>

            <div class="form-row">
              <mat-form-field appearance="outline">
                <mat-label>Daily Limit</mat-label>
                <input matInput type="number" formControlName="dailyLimit" placeholder="1000">
                <mat-error *ngIf="providerForm.get('dailyLimit')?.hasError('required')">
                  Daily limit is required
                </mat-error>
                <mat-error *ngIf="providerForm.get('dailyLimit')?.hasError('min')">
                  Daily limit must be at least 1
                </mat-error>
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Max Tokens</mat-label>
                <input matInput type="number" formControlName="maxTokens" placeholder="4000">
              </mat-form-field>

              <mat-form-field appearance="outline">
                <mat-label>Temperature</mat-label>
                <input matInput type="number" step="0.1" min="0" max="2" formControlName="temperature" placeholder="0.7">
              </mat-form-field>
            </div>

            <mat-slide-toggle formControlName="isActive" class="full-width">
              Active
            </mat-slide-toggle>

            <div class="form-actions">
              <button type="button" mat-button (click)="closeForm()">Cancel</button>
              <button type="button" mat-button color="accent" (click)="testProvider()" [disabled]="!canTestProvider()">
                Test Connection
              </button>
              <button type="submit" mat-raised-button color="primary" [disabled]="!providerForm.valid">
                {{ editingProvider ? 'Update' : 'Create' }}
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  `,
  styles: [`
    .content-container {
      padding: 0 24px 24px;
    }

    .providers-card {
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

    .usage-info {
      font-size: 12px;
      color: #666;
    }
  `]
})
export class AIConfigurationComponent implements OnInit, OnDestroy {
  private destroy$ = new Subject<void>();
  
  providers: any[] = [];
  showForm = false;
  editingProvider: AIProvider | null = null;
  providerForm: FormGroup;

  tableColumns: TableColumn[] = [
    { key: 'displayName', label: 'Provider', sortable: true },
    { key: 'name', label: 'Type', sortable: true },
    { key: 'isActive', label: 'Status', type: 'boolean', sortable: true },
    { key: 'usageCount', label: 'Usage', sortable: true },
    { key: 'dailyLimit', label: 'Daily Limit', sortable: true },
    { key: 'actions', label: 'Actions', type: 'actions' }
  ];

  tableActions: TableAction[] = [
    {
      label: 'Test',
      icon: 'play_arrow',
      color: 'accent',
      action: (provider: AIProvider) => this.testProvider(provider)
    },
    {
      label: 'Edit',
      icon: 'edit',
      color: 'primary',
      action: (provider: AIProvider) => this.editProvider(provider)
    },
    {
      label: 'Delete',
      icon: 'delete',
      color: 'warn',
      action: (provider: AIProvider) => this.deleteProvider(provider)
    }
  ];

  pageActions: PageAction[] = [
    {
      label: 'Add Provider',
      icon: 'add',
      color: 'primary',
      action: () => this.addProvider()
    }
  ];

  constructor(
    private fb: FormBuilder,
    private adminService: AdminService,
    private notificationService: NotificationService,
    private loadingService: LoadingService,
    private dialog: MatDialog
  ) {
    this.providerForm = this.createForm();
  }

  ngOnInit(): void {
    this.loadProviders();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private createForm(): FormGroup {
    return this.fb.group({
      name: ['', Validators.required],
      displayName: ['', Validators.required],
      apiKey: ['', Validators.required],
      baseUrl: [''],
      model: ['', Validators.required],
      dailyLimit: [1000, [Validators.required, Validators.min(1)]],
      maxTokens: [4000],
      temperature: [0.7],
      isActive: [true]
    });
  }

  private loadProviders(): void {
    this.loadingService.setLoading(true);
    this.adminService.getAIProviders()
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          this.providers = response;
          this.loadingService.setLoading(false);
        },
        error: (error) => {
          this.notificationService.showError('Failed to load AI providers');
          this.loadingService.setLoading(false);
        }
      });
  }

  addProvider(): void {
    this.editingProvider = null;
    this.providerForm.reset({
      dailyLimit: 1000,
      maxTokens: 4000,
      temperature: 0.7,
      isActive: true
    });
    this.showForm = true;
  }

  editProvider(provider: AIProvider): void {
    this.editingProvider = provider;
    this.providerForm.patchValue({
      name: provider.name,
      displayName: provider.displayName,
      apiKey: '', // Don't populate for security
      baseUrl: provider.configuration.baseUrl || '',
      model: provider.configuration.model || '',
      dailyLimit: provider.dailyLimit,
      maxTokens: provider.configuration.maxTokens || 4000,
      temperature: provider.configuration.temperature || 0.7,
      isActive: provider.isActive
    });
    this.showForm = true;
  }

  deleteProvider(provider: AIProvider): void {
    const dialogRef = this.dialog.open(ConfirmDialogComponent, {
      data: {
        title: 'Delete AI Provider',
        message: `Are you sure you want to delete "${provider.displayName}"? This action cannot be undone.`,
        confirmText: 'Delete',
        cancelText: 'Cancel',
        type: 'danger'
      }
    });

    dialogRef.afterClosed().subscribe(result => {
      if (result) {
        this.loadingService.setLoading(true);
        this.adminService.deleteAIProvider(provider.id)
          .pipe(takeUntil(this.destroy$))
          .subscribe({
            next: (response) => {
              if (response) {
                this.notificationService.showSuccess('AI provider deleted successfully');
                this.loadProviders();
              }
              this.loadingService.setLoading(false);
            },
            error: (error) => {
              this.notificationService.showError('Failed to delete AI provider');
              this.loadingService.setLoading(false);
            }
          });
      }
    });
  }

  testProvider(provider?: AIProvider): void {
    const targetProvider = provider || this.editingProvider;
    if (!targetProvider && !this.canTestProvider()) {
      return;
    }

    let testId: string;
    if (targetProvider) {
      testId = targetProvider.id;
    } else {
      // For new providers, we'd need to create a temporary test
      this.notificationService.showInfo('Save the provider first to test the connection');
      return;
    }

    this.loadingService.setLoading(true);
    this.adminService.validateAIKey('', '')
      .pipe(takeUntil(this.destroy$))
      .subscribe({
        next: (response) => {
          if (response.isValid) this.notificationService.showSuccess('Connection test successful');
          else this.notificationService.showError('Connection test failed');
          this.loadingService.setLoading(false);
        },
        error: (error) => {
          this.notificationService.showError('Connection test failed');
          this.loadingService.setLoading(false);
        }
      });
  }

  canTestProvider(): boolean {
    return this.providerForm.valid && !!this.providerForm.get('apiKey')?.value;
  }

  closeForm(): void {
    this.showForm = false;
    this.editingProvider = null;
    this.providerForm.reset();
  }

  onSubmit(): void {
    if (!this.providerForm.valid) {
      return;
    }

    const formValue = this.providerForm.value;
    const configuration = {
      apiKey: formValue.apiKey,
      baseUrl: formValue.baseUrl,
      model: formValue.model,
      maxTokens: formValue.maxTokens,
      temperature: formValue.temperature
    };

    this.loadingService.setLoading(true);

    if (this.editingProvider) {
      const request: any = {
        id: this.editingProvider.id,
        providerName: formValue.name,
        apiKey: formValue.apiKey,
        configuration,
        dailyLimit: formValue.dailyLimit,
        isActive: formValue.isActive
      };

      this.adminService.configureAIProvider(request)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            this.notificationService.showSuccess('AI provider updated successfully');
            this.closeForm();
            this.loadProviders();
            this.loadingService.setLoading(false);
          },
          error: (error) => {
            this.notificationService.showError('Failed to update AI provider');
            this.loadingService.setLoading(false);
          }
        });
    } else {
      const request: any = {
        providerName: formValue.name,
        apiKey: formValue.apiKey,
        configuration,
        dailyLimit: formValue.dailyLimit,
        isActive: formValue.isActive
      };

      this.adminService.configureAIProvider(request)
        .pipe(takeUntil(this.destroy$))
        .subscribe({
          next: (response) => {
            this.notificationService.showSuccess('AI provider created successfully');
            this.closeForm();
            this.loadProviders();
            this.loadingService.setLoading(false);
          },
          error: (error) => {
            this.notificationService.showError('Failed to create AI provider');
            this.loadingService.setLoading(false);
          }
        });
    }
  }
}