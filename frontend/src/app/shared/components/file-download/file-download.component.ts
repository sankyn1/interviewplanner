import { Component, OnInit, OnDestroy, Input, Output, EventEmitter } from '@angular/core';
import { CommonModule } from '@angular/common';
import { MatCardModule } from '@angular/material/card';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatProgressBarModule } from '@angular/material/progress-bar';
import { MatTooltipModule } from '@angular/material/tooltip';
import { MatMenuModule } from '@angular/material/menu';
import { MatDialogModule, MatDialog } from '@angular/material/dialog';
import { MatSnackBar, MatSnackBarModule } from '@angular/material/snack-bar';
import { MatChipsModule } from '@angular/material/chips';
import { MatListModule } from '@angular/material/list';
import { Subject, takeUntil, interval } from 'rxjs';

export interface DownloadableFile {
  id: string;
  name: string;
  type: 'recording' | 'transcription' | 'report' | 'document';
  format: string;
  size: number;
  url?: string;
  blob?: Blob;
  createdAt: Date;
  status: 'ready' | 'generating' | 'error';
  progress?: number;
  error?: string;
}

export interface DownloadOptions {
  format: string;
  quality?: string;
  includeMetadata?: boolean;
  timeRange?: { start: number; end: number };
  compressionLevel?: number;
}

@Component({
  selector: 'app-file-download',
  standalone: true,
  imports: [
    CommonModule,
    MatCardModule,
    MatButtonModule,
    MatIconModule,
    MatProgressBarModule,
    MatTooltipModule,
    MatMenuModule,
    MatDialogModule,
    MatSnackBarModule,
    MatChipsModule,
    MatListModule
  ],
  template: `
    <div class="file-download-container">
      <mat-card class="download-card">
        <mat-card-header class="download-header">
          <mat-card-title class="header-title">
            <mat-icon>download</mat-icon>
            Available Downloads
            <mat-chip class="files-count" *ngIf="files.length > 0">
              {{ files.length }} files
            </mat-chip>
          </mat-card-title>
          
          <div class="header-actions">
            <button 
              mat-icon-button 
              (click)="refreshFiles()"
              matTooltip="Refresh files">
              <mat-icon>refresh</mat-icon>
            </button>
            
            <button 
              mat-icon-button 
              [matMenuTriggerFor]="actionsMenu"
              matTooltip="More actions">
              <mat-icon>more_vert</mat-icon>
            </button>
          </div>
        </mat-card-header>

        <mat-card-content class="download-content">
          <!-- Files List -->
          <mat-list class="files-list" *ngIf="files.length > 0">
            <mat-list-item 
              *ngFor="let file of files; trackBy: trackByFileId"
              class="file-item"
              [class.generating]="file.status === 'generating'"
              [class.error]="file.status === 'error'">
              
              <div class="file-info" matListItemLine>
                <div class="file-main-info">
                  <mat-icon class="file-icon" [class]="getFileTypeClass(file.type)">
                    {{ getFileIcon(file.type) }}
                  </mat-icon>
                  
                  <div class="file-details">
                    <span class="file-name">{{ file.name }}</span>
                    <div class="file-meta">
                      <mat-chip class="format-chip">{{ file.format.toUpperCase() }}</mat-chip>
                      <span class="file-size">{{ formatFileSize(file.size) }}</span>
                      <span class="file-date">{{ formatDate(file.createdAt) }}</span>
                    </div>
                  </div>
                </div>
                
                <div class="file-actions">
                  <!-- Download Button -->
                  <button 
                    mat-raised-button 
                    color="primary"
                    (click)="downloadFile(file)"
                    [disabled]="file.status !== 'ready'"
                    *ngIf="file.status === 'ready'">
                    <mat-icon>download</mat-icon>
                    Download
                  </button>
                  
                  <!-- Generating State -->
                  <div class="generating-state" *ngIf="file.status === 'generating'">
                    <mat-progress-bar 
                      mode="determinate" 
                      [value]="file.progress || 0"
                      class="progress-bar">
                    </mat-progress-bar>
                    <span class="progress-text">{{ (file.progress || 0).toFixed(0) }}%</span>
                  </div>
                  
                  <!-- Error State -->
                  <div class="error-state" *ngIf="file.status === 'error'">
                    <mat-icon color="warn">error</mat-icon>
                    <span class="error-text">{{ file.error || 'Generation failed' }}</span>
                    <button 
                      mat-button 
                      color="primary"
                      (click)="retryGeneration(file)">
                      <mat-icon>refresh</mat-icon>
                      Retry
                    </button>
                  </div>
                  
                  <!-- File Options -->
                  <button 
                    mat-icon-button 
                    [matMenuTriggerFor]="fileMenu"
                    (click)="setSelectedFile(file)"
                    matTooltip="File options">
                    <mat-icon>more_vert</mat-icon>
                  </button>
                </div>
              </div>
              
              <!-- Progress Details -->
              <div class="progress-details" *ngIf="file.status === 'generating'" matListItemLine>
                <span class="progress-label">Generating {{ file.type }}...</span>
                <span class="progress-eta" *ngIf="getEstimatedTime(file) > 0">
                  ETA: {{ formatDuration(getEstimatedTime(file)) }}
                </span>
              </div>
            </mat-list-item>
          </mat-list>
          
          <!-- Empty State -->
          <div class="empty-state" *ngIf="files.length === 0">
            <mat-icon>cloud_download</mat-icon>
            <h3>No Files Available</h3>
            <p>Files will appear here once they are ready for download</p>
            <button mat-raised-button color="primary" (click)="refreshFiles()">
              <mat-icon>refresh</mat-icon>
              Check for Files
            </button>
          </div>
          
          <!-- Generation Options -->
          <div class="generation-options" *ngIf="showGenerationOptions">
            <h4>Generate New Files</h4>
            <div class="option-buttons">
              <button 
                mat-stroked-button 
                (click)="generateRecording()"
                [disabled]="isGenerating('recording')">
                <mat-icon>videocam</mat-icon>
                Generate Recording
              </button>
              
              <button 
                mat-stroked-button 
                (click)="generateTranscription()"
                [disabled]="isGenerating('transcription')">
                <mat-icon>subtitles</mat-icon>
                Generate Transcription
              </button>
              
              <button 
                mat-stroked-button 
                (click)="generateReport()"
                [disabled]="isGenerating('report')">
                <mat-icon>description</mat-icon>
                Generate Report
              </button>
            </div>
          </div>
        </mat-card-content>
      </mat-card>

      <!-- Actions Menu -->
      <mat-menu #actionsMenu="matMenu">
        <button mat-menu-item (click)="downloadAll()" [disabled]="!hasReadyFiles()">
          <mat-icon>download</mat-icon>
          <span>Download All</span>
        </button>
        <button mat-menu-item (click)="clearCompleted()">
          <mat-icon>clear_all</mat-icon>
          <span>Clear Completed</span>
        </button>
        <button mat-menu-item (click)="toggleGenerationOptions()">
          <mat-icon>add</mat-icon>
          <span>Generate New Files</span>
        </button>
      </mat-menu>

      <!-- File Menu -->
      <mat-menu #fileMenu="matMenu">
        <button mat-menu-item (click)="downloadFile(selectedFile!)" *ngIf="selectedFile?.status === 'ready'">
          <mat-icon>download</mat-icon>
          <span>Download</span>
        </button>
        <button mat-menu-item (click)="copyDownloadLink(selectedFile!)" *ngIf="selectedFile?.url">
          <mat-icon>link</mat-icon>
          <span>Copy Link</span>
        </button>
        <button mat-menu-item (click)="shareFile(selectedFile!)" *ngIf="selectedFile?.status === 'ready'">
          <mat-icon>share</mat-icon>
          <span>Share</span>
        </button>
        <mat-divider></mat-divider>
        <button mat-menu-item (click)="deleteFile(selectedFile!)" color="warn">
          <mat-icon>delete</mat-icon>
          <span>Delete</span>
        </button>
      </mat-menu>
    </div>
  `,
  styles: [`
    .file-download-container {
      height: 100%;
      display: flex;
      flex-direction: column;
    }

    .download-card {
      flex: 1;
      display: flex;
      flex-direction: column;
      height: 100%;
    }

    .download-header {
      flex-shrink: 0;
      border-bottom: 1px solid #e0e0e0;
    }

    .header-title {
      display: flex;
      align-items: center;
      gap: 12px;
      flex: 1;
    }

    .files-count {
      font-size: 12px;
      height: 24px;
      background-color: #e3f2fd;
      color: #1976d2;
    }

    .header-actions {
      display: flex;
      gap: 8px;
    }

    .download-content {
      flex: 1;
      display: flex;
      flex-direction: column;
      padding: 16px;
      overflow: hidden;
    }

    .files-list {
      flex: 1;
      overflow-y: auto;
    }

    .file-item {
      border: 1px solid #e0e0e0;
      border-radius: 4px;
      margin-bottom: 12px;
      padding: 16px;
      background-color: white;
      transition: all 0.2s ease;
    }

    .file-item:hover {
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    }

    .file-item.generating {
      border-left: 4px solid #ff9800;
      background-color: #fff8e1;
    }

    .file-item.error {
      border-left: 4px solid #f44336;
      background-color: #ffebee;
    }

    .file-info {
      display: flex;
      justify-content: space-between;
      align-items: center;
      width: 100%;
    }

    .file-main-info {
      display: flex;
      align-items: center;
      gap: 16px;
      flex: 1;
    }

    .file-icon {
      font-size: 32px;
      width: 32px;
      height: 32px;
    }

    .file-icon.recording {
      color: #f44336;
    }

    .file-icon.transcription {
      color: #2196f3;
    }

    .file-icon.report {
      color: #4caf50;
    }

    .file-icon.document {
      color: #ff9800;
    }

    .file-details {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .file-name {
      font-weight: 500;
      font-size: 16px;
      color: #333;
    }

    .file-meta {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .format-chip {
      font-size: 10px;
      height: 20px;
      background-color: #f5f5f5;
      color: #666;
    }

    .file-size, .file-date {
      font-size: 12px;
      color: #666;
    }

    .file-actions {
      display: flex;
      align-items: center;
      gap: 12px;
    }

    .generating-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      gap: 8px;
      min-width: 120px;
    }

    .progress-bar {
      width: 100%;
      height: 4px;
    }

    .progress-text {
      font-size: 12px;
      color: #666;
    }

    .error-state {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #d32f2f;
    }

    .error-text {
      font-size: 12px;
      max-width: 150px;
      overflow: hidden;
      text-overflow: ellipsis;
      white-space: nowrap;
    }

    .progress-details {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-top: 8px;
      padding-top: 8px;
      border-top: 1px solid #e0e0e0;
      font-size: 12px;
      color: #666;
    }

    .empty-state {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 300px;
      color: #666;
      text-align: center;
    }

    .empty-state mat-icon {
      font-size: 64px;
      width: 64px;
      height: 64px;
      margin-bottom: 16px;
      opacity: 0.5;
    }

    .empty-state h3 {
      margin: 0 0 8px 0;
      font-weight: 500;
    }

    .empty-state p {
      margin: 0 0 24px 0;
      font-size: 14px;
    }

    .generation-options {
      margin-top: 24px;
      padding: 16px;
      background-color: #f9f9f9;
      border-radius: 4px;
    }

    .generation-options h4 {
      margin: 0 0 16px 0;
      color: #333;
      font-weight: 500;
    }

    .option-buttons {
      display: flex;
      gap: 12px;
      flex-wrap: wrap;
    }

    .option-buttons button {
      display: flex;
      align-items: center;
      gap: 8px;
    }

    @media (max-width: 768px) {
      .file-info {
        flex-direction: column;
        align-items: flex-start;
        gap: 12px;
      }

      .file-actions {
        align-self: stretch;
        justify-content: space-between;
      }

      .file-meta {
        flex-wrap: wrap;
      }

      .option-buttons {
        flex-direction: column;
      }

      .option-buttons button {
        justify-content: center;
      }
    }
  `]
})
export class FileDownloadComponent implements OnInit, OnDestroy {
  @Input() interviewId?: string;
  @Input() showGenerationOptions = true;
  @Output() fileDownloaded = new EventEmitter<DownloadableFile>();
  @Output() fileGenerated = new EventEmitter<{ type: string; options: DownloadOptions }>();

  files: DownloadableFile[] = [];
  selectedFile?: DownloadableFile;

  private destroy$ = new Subject<void>();

  constructor(
    private dialog: MatDialog,
    private snackBar: MatSnackBar
  ) {}

  ngOnInit(): void {
    this.loadFiles();
    this.setupProgressUpdates();
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  private setupProgressUpdates(): void {
    // Update progress for generating files
    interval(1000)
      .pipe(takeUntil(this.destroy$))
      .subscribe(() => {
        this.files.forEach(file => {
          if (file.status === 'generating' && file.progress !== undefined) {
            // Simulate progress updates
            if (file.progress < 100) {
              file.progress = Math.min(100, file.progress + Math.random() * 5);
            }
            
            if (file.progress >= 100) {
              file.status = 'ready';
              file.progress = undefined;
              this.showSuccess(`${file.name} is ready for download`);
            }
          }
        });
      });
  }

  private loadFiles(): void {
    // Load files from API or local storage
    // For demo purposes, create some sample files
    this.files = [
      {
        id: '1',
        name: 'Interview Recording.webm',
        type: 'recording',
        format: 'webm',
        size: 125000000, // 125MB
        createdAt: new Date(Date.now() - 3600000), // 1 hour ago
        status: 'ready'
      },
      {
        id: '2',
        name: 'Interview Transcription.txt',
        type: 'transcription',
        format: 'txt',
        size: 15000, // 15KB
        createdAt: new Date(Date.now() - 1800000), // 30 minutes ago
        status: 'ready'
      },
      {
        id: '3',
        name: 'Interview Report.pdf',
        type: 'report',
        format: 'pdf',
        size: 2500000, // 2.5MB
        createdAt: new Date(Date.now() - 900000), // 15 minutes ago
        status: 'generating',
        progress: 75
      }
    ];
  }

  refreshFiles(): void {
    this.loadFiles();
    this.showSuccess('Files refreshed');
  }

  downloadFile(file: DownloadableFile): void {
    if (file.status !== 'ready') return;

    try {
      if (file.blob) {
        this.downloadBlob(file.blob, file.name);
      } else if (file.url) {
        this.downloadFromUrl(file.url, file.name);
      } else {
        // Generate download URL from API
        this.generateDownloadUrl(file);
      }

      this.fileDownloaded.emit(file);
      this.showSuccess(`Downloading ${file.name}`);
    } catch (error) {
      console.error('Download failed:', error);
      this.showError('Download failed');
    }
  }

  downloadAll(): void {
    const readyFiles = this.files.filter(f => f.status === 'ready');
    
    if (readyFiles.length === 0) {
      this.showError('No files ready for download');
      return;
    }

    readyFiles.forEach(file => {
      setTimeout(() => this.downloadFile(file), 500); // Stagger downloads
    });

    this.showSuccess(`Downloading ${readyFiles.length} files`);
  }

  retryGeneration(file: DownloadableFile): void {
    file.status = 'generating';
    file.progress = 0;
    file.error = undefined;
    
    this.showSuccess(`Retrying generation for ${file.name}`);
  }

  generateRecording(): void {
    const options: DownloadOptions = {
      format: 'webm',
      quality: 'hd',
      includeMetadata: true
    };
    
    this.fileGenerated.emit({ type: 'recording', options });
    this.addGeneratingFile('recording', 'Interview Recording.webm', 'webm');
  }

  generateTranscription(): void {
    const options: DownloadOptions = {
      format: 'txt',
      includeMetadata: true
    };
    
    this.fileGenerated.emit({ type: 'transcription', options });
    this.addGeneratingFile('transcription', 'Interview Transcription.txt', 'txt');
  }

  generateReport(): void {
    const options: DownloadOptions = {
      format: 'pdf',
      includeMetadata: true
    };
    
    this.fileGenerated.emit({ type: 'report', options });
    this.addGeneratingFile('report', 'Interview Report.pdf', 'pdf');
  }

  copyDownloadLink(file: DownloadableFile): void {
    if (!file.url) return;

    navigator.clipboard.writeText(file.url).then(() => {
      this.showSuccess('Download link copied to clipboard');
    }).catch(() => {
      this.showError('Failed to copy link');
    });
  }

  shareFile(file: DownloadableFile): void {
    if (navigator.share && file.url) {
      navigator.share({
        title: file.name,
        url: file.url
      }).catch(() => {
        this.copyDownloadLink(file);
      });
    } else {
      this.copyDownloadLink(file);
    }
  }

  deleteFile(file: DownloadableFile): void {
    const index = this.files.findIndex(f => f.id === file.id);
    if (index >= 0) {
      this.files.splice(index, 1);
      this.showSuccess(`${file.name} deleted`);
    }
  }

  clearCompleted(): void {
    const completedCount = this.files.filter(f => f.status === 'ready').length;
    this.files = this.files.filter(f => f.status !== 'ready');
    
    if (completedCount > 0) {
      this.showSuccess(`${completedCount} completed files cleared`);
    }
  }

  toggleGenerationOptions(): void {
    this.showGenerationOptions = !this.showGenerationOptions;
  }

  setSelectedFile(file: DownloadableFile): void {
    this.selectedFile = file;
  }

  hasReadyFiles(): boolean {
    return this.files.some(f => f.status === 'ready');
  }

  isGenerating(type: string): boolean {
    return this.files.some(f => f.type === type && f.status === 'generating');
  }

  getFileIcon(type: string): string {
    switch (type) {
      case 'recording': return 'videocam';
      case 'transcription': return 'subtitles';
      case 'report': return 'description';
      case 'document': return 'insert_drive_file';
      default: return 'file_download';
    }
  }

  getFileTypeClass(type: string): string {
    return type;
  }

  getEstimatedTime(file: DownloadableFile): number {
    if (!file.progress || file.progress === 0) return 0;
    
    const remainingProgress = 100 - file.progress;
    const estimatedSeconds = (remainingProgress / file.progress) * 60; // Rough estimate
    
    return Math.max(0, estimatedSeconds);
  }

  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 B';
    
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
  }

  formatDate(date: Date): string {
    return date.toLocaleString([], { 
      month: 'short', 
      day: 'numeric', 
      hour: '2-digit', 
      minute: '2-digit' 
    });
  }

  formatDuration(seconds: number): string {
    const minutes = Math.floor(seconds / 60);
    const secs = Math.floor(seconds % 60);
    
    if (minutes > 0) {
      return `${minutes}m ${secs}s`;
    } else {
      return `${secs}s`;
    }
  }

  trackByFileId(index: number, file: DownloadableFile): string {
    return file.id;
  }

  private addGeneratingFile(type: string, name: string, format: string): void {
    const file: DownloadableFile = {
      id: this.generateFileId(),
      name,
      type: type as any,
      format,
      size: 0,
      createdAt: new Date(),
      status: 'generating',
      progress: 0
    };
    
    this.files.unshift(file);
  }

  private generateFileId(): string {
    return `file-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
  }

  private downloadBlob(blob: Blob, filename: string): void {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  private downloadFromUrl(url: string, filename: string): void {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.target = '_blank';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  }

  private async generateDownloadUrl(file: DownloadableFile): Promise<void> {
    // Simulate API call to generate download URL
    try {
      const response = await fetch(`/api/files/${file.id}/download-url`, {
        headers: {
          'Authorization': `Bearer ${localStorage.getItem('interview_app_token')}`
        }
      });
      
      if (response.ok) {
        const data = await response.json();
        file.url = data.url;
        this.downloadFromUrl(file.url!, file.name);
      } else {
        throw new Error('Failed to generate download URL');
      }
    } catch (error) {
      console.error('Failed to generate download URL:', error);
      this.showError('Failed to generate download URL');
    }
  }

  private showSuccess(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 3000,
      panelClass: ['success-snackbar']
    });
  }

  private showError(message: string): void {
    this.snackBar.open(message, 'Close', {
      duration: 5000,
      panelClass: ['error-snackbar']
    });
  }
}